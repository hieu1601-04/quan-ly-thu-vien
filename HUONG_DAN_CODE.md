# Hướng Dẫn Đọc Hiểu Code — Dự Án Quản Lý Thư Viện

---

## 1. TỔNG QUAN KIẾN TRÚC

Dự án được chia làm 2 phần tách biệt, giao tiếp với nhau qua HTTP:

```
Người dùng (Trình duyệt)
        |
        | http://localhost:3000
        v
  ┌─────────────────┐
  │   FRONTEND      │  React — hiển thị giao diện, nhận thao tác từ người dùng
  │  (cổng 3000)    │
  └────────┬────────┘
           │  HTTP Request (axios) → /api/...
           │  HTTP Response (JSON) ←
  ┌────────▼────────┐
  │   BACKEND       │  Node.js + Express — xử lý nghiệp vụ, gọi database
  │  (cổng 5000)    │
  └────────┬────────┘
           │  SQL Query / Stored Procedure
  ┌────────▼────────┐
  │  SQL SERVER DB  │  Lưu trữ toàn bộ dữ liệu
  │ QuanLyThuVien   │
  └─────────────────┘
```

### Luồng hoạt động tổng quát

```
1. Người dùng mở trình duyệt → React app tải lên
2. React gọi API backend (qua axios)
3. Backend nhận request → truy vấn SQL Server
4. SQL Server trả kết quả → Backend đóng gói JSON
5. Frontend nhận JSON → hiển thị ra màn hình
```

---

## 2. CẤU TRÚC FILE VÀ Ý NGHĨA TỪNG FILE

```
thuvien/
├── backend/
│   ├── index.js              ← Điểm khởi động server
│   ├── db.js                 ← Kết nối database
│   ├── .env                  ← Thông tin bí mật (mật khẩu DB)
│   └── routes/
│       ├── sach.js           ← API quản lý sách
│       ├── thanhvien.js      ← API quản lý thành viên
│       ├── muon.js           ← API mượn/trả sách + thống kê
│       └── theloai.js        ← API quản lý thể loại
└── frontend/
    └── src/
        ├── index.js          ← Điểm khởi động React
        ├── App.jsx           ← Cấu hình điều hướng (router)
        ├── api.js            ← Tập trung các lời gọi HTTP
        ├── styles.css        ← Toàn bộ CSS của app
        ├── pages/
        │   ├── Dashboard.jsx ← Trang tổng quan
        │   ├── Sach.jsx      ← Trang quản lý sách
        │   ├── ThanhVien.jsx ← Trang quản lý thành viên
        │   └── MuonSach.jsx  ← Trang mượn/trả sách
        └── components/
            ├── Sidebar.jsx   ← Thanh menu bên trái
            └── Modal.jsx     ← Hộp thoại dùng chung
```

---

## 3. GIẢI THÍCH CHI TIẾT TỪNG FILE

---

### 3.1 `backend/index.js` — Khởi động server

```js
const express = require('express');       // Framework tạo web server
const cors    = require('cors');          // Cho phép frontend gọi backend khác cổng
require('dotenv').config();               // Đọc file .env vào process.env

const app = express();

// Middleware: chạy trước mọi request
app.use(cors({ origin: 'http://localhost:3000' })); // Chỉ cho phép frontend ở cổng 3000
app.use(express.json());                            // Tự động parse body dạng JSON

// Gắn các nhóm route vào đường dẫn
app.use('/api/sach',       require('./routes/sach'));
app.use('/api/thanhvien',  require('./routes/thanhvien'));
app.use('/api/muon',       require('./routes/muon'));
app.use('/api/theloai',    require('./routes/theloai'));

// Khởi động server, lắng nghe ở cổng 5000
app.listen(5000, () => console.log('Server chạy tại http://localhost:5000'));
```

**Tóm tắt:** File này là "cổng chính" của backend. Nó khởi tạo server, thiết lập các cài đặt chung, rồi phân phát request đến từng file route xử lý.

---

### 3.2 `backend/db.js` — Kết nối Database

```js
const getPool = async () => {
  if (!pool) {
    pool = await sql.connect(config);   // Chỉ kết nối 1 lần duy nhất
  }
  return pool;                          // Lần sau tái sử dụng kết nối cũ
};
```

**Điểm quan trọng:**
- **Connection Pool** (`pool.max: 10`): Mở tối đa 10 kết nối đồng thời đến DB, tránh quá tải
- **Lazy connect**: Không kết nối ngay khi server khởi động, chỉ kết nối khi có request đầu tiên
- **Hàm `getSqlErrorMessage`**: Dịch lỗi kỹ thuật của SQL Server thành thông báo tiếng Việt dễ hiểu
- **Hàm `getSqlErrorStatus`**: Lỗi kết nối DB → HTTP 503 (Service Unavailable), lỗi khác → 500

**Cách dùng ở route khác:**
```js
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');
const pool = await getPool();  // Lấy connection pool
await pool.request()
  .input('id', sql.Int, 1)    // Bind tham số (chống SQL Injection)
  .query('SELECT * FROM SACH WHERE MaSach = @id');
```

---

### 3.3 `backend/routes/sach.js` — API Quản lý Sách

Mỗi hàm trong file này tương ứng với 1 hành động CRUD:

| Method | Đường dẫn     | Hàm xử lý      | Mô tả                  |
|--------|---------------|-----------------|------------------------|
| GET    | /api/sach     | `router.get('/')` | Lấy danh sách có phân trang |
| GET    | /api/sach/:id | `router.get('/:id')` | Lấy chi tiết 1 cuốn |
| POST   | /api/sach     | `router.post('/')` | Thêm sách mới        |
| PUT    | /api/sach/:id | `router.put('/:id')` | Sửa thông tin sách   |
| DELETE | /api/sach/:id | `router.delete('/:id')` | Xóa sách          |

**Đoạn code phân trang (GET danh sách):**
```js
const page  = toPositiveInt(req.query.page, 1, 10000);  // Trang hiện tại (mặc định 1)
const limit = toPositiveInt(req.query.limit, 10, 100);  // Số bản ghi mỗi trang (mặc định 10)
const offset = (page - 1) * limit;                      // Bỏ qua bao nhiêu bản ghi

// Trong SQL:
OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
// Ví dụ: trang 2, limit 10 → offset=10, lấy bản ghi thứ 11→20
```

**Đoạn code cập nhật sách (logic nghiệp vụ quan trọng):**
```sql
-- Trước khi UPDATE, kiểm tra có vi phạm không
DECLARE @DangMuon INT;
SELECT @DangMuon = SoLuong - SoLuongConLai FROM SACH WHERE MaSach = @id;

IF @SoLuong < @DangMuon
  RAISERROR(N'Số lượng mới không được nhỏ hơn số sách đang được mượn', 16, 1);

-- Cập nhật SoLuongConLai = SoLuong mới - số đang mượn
UPDATE SACH SET SoLuongConLai = @SoLuong - @DangMuon ...
```
→ Tránh trường hợp nhập số lượng 2 nhưng đang có 5 cuốn đang mượn.

---

### 3.4 `backend/routes/muon.js` — API Mượn/Trả Sách

**Tạo phiếu mượn (dùng Stored Procedure):**
```js
// Thay vì viết SQL trong code, gọi thẳng stored procedure trong DB
await pool.request()
  .input('MaTV',      sql.Int, MaTV)
  .input('MaSach',    sql.Int, MaSach)
  .input('SoNgayMuon', sql.Int, SoNgayMuon)  // Mặc định 14 ngày
  .execute('sp_MuonSach');  // Gọi stored procedure
```

**Thống kê Dashboard (1 query lấy nhiều bảng cùng lúc):**
```js
const result = await pool.request().query(`
  SELECT
    (SELECT COUNT(*) FROM SACH) AS TongSoSach,
    (SELECT COUNT(*) FROM THANH_VIEN WHERE TrangThai = N'Hoạt động') AS ThanhVienHoatDong,
    (SELECT COUNT(*) FROM MUON_SACH WHERE TrangThai = N'Đang mượn') AS DangMuon,
    (SELECT COUNT(*) FROM MUON_SACH
      WHERE TrangThai = N'Đang mượn'
        AND NgayHenTra < CAST(GETDATE() AS DATE)) AS QuaHan;

  SELECT TOP 5 s.TenSach, COUNT(m.MaMuon) AS SoLanMuon
  FROM SACH s JOIN MUON_SACH m ON m.MaSach = s.MaSach
  GROUP BY s.MaSach, s.TenSach ORDER BY SoLanMuon DESC;
`);

// result.recordsets[0] → bảng thống kê tổng quan
// result.recordsets[1] → top 5 sách hot
```

---

### 3.5 `frontend/src/api.js` — Trung tâm gọi HTTP

```js
const api = axios.create({ baseURL: '/api' });
// Mọi request đều tự thêm prefix /api
// Ví dụ: api.get('/sach') → thực ra gọi GET http://localhost:5000/api/sach

// Interceptor: bắt lỗi từ mọi response
api.interceptors.response.use(
  res => res.data,            // Thành công → tự unwrap, trả về data luôn (không cần .data)
  err => {
    const msg = err.response?.data?.error || 'Có lỗi xảy ra';
    return Promise.reject(new Error(msg));  // Thất bại → ném lỗi với message tiếng Việt
  }
);

// Các object API được export ra để page dùng
export const sachAPI = {
  getAll:  (params) => api.get('/sach', { params }),    // ?search=...&page=...
  create:  (data)   => api.post('/sach', data),
  update:  (id, data) => api.put(`/sach/${id}`, data),
  delete:  (id)     => api.delete(`/sach/${id}`),
};
```

**Lý do tập trung API ở đây:** Nếu sau này đổi URL backend, chỉ cần sửa file này thay vì tìm trong hàng chục component.

---

### 3.6 `frontend/src/App.jsx` — Cấu hình Điều Hướng

```jsx
<BrowserRouter>        {/* Bao ngoài toàn app, kích hoạt React Router */}
  <div className="app-shell">
    <Sidebar />        {/* Luôn hiển thị, không phụ thuộc URL */}
    <main>
      <Routes>
        <Route path="/"          element={<Dashboard />} />   {/* / → trang tổng quan */}
        <Route path="/sach"      element={<Sach />} />        {/* /sach → quản lý sách */}
        <Route path="/thanhvien" element={<ThanhVien />} />
        <Route path="/muon"      element={<MuonSach />} />
      </Routes>
    </main>
  </div>
</BrowserRouter>
```

Khi người dùng click menu bên trái, URL thay đổi, React Router render đúng component tương ứng mà **không tải lại trang**.

---

### 3.7 `frontend/src/pages/Sach.jsx` — Trang Quản Lý Sách

**Khai báo state (bộ nhớ của component):**
```js
const [sach, setSach]       = useState([]);    // Danh sách sách đang hiển thị
const [total, setTotal]     = useState(0);     // Tổng số sách (để tính phân trang)
const [page, setPage]       = useState(1);     // Trang hiện tại
const [search, setSearch]   = useState('');    // Từ khóa tìm kiếm
const [loading, setLoading] = useState(true);  // Đang tải hay không
const [modal, setModal]     = useState(null);  // null | 'add' | 'edit' — modal nào đang mở
const [form, setForm]       = useState(initForm); // Dữ liệu trong form nhập
```

**Hàm tải dữ liệu:**
```js
const load = useCallback(async () => {
  setLoading(true);
  try {
    const res = await sachAPI.getAll({ search, page, limit: LIMIT });
    setSach(res.data);    // Cập nhật danh sách
    setTotal(res.total);  // Cập nhật tổng số
  } catch (e) { setError(e.message); }
  finally { setLoading(false); }
}, [search, page]);  // Chạy lại khi search hoặc page thay đổi

useEffect(() => { load(); }, [load]);  // Tự động gọi load khi cần
```

**Luồng thêm sách:**
```
Click "+ Thêm sách"
  → openAdd() → setModal('add'), setForm(initForm)
  → Modal hiện ra với form trống
  → Người dùng điền form
  → Click "Thêm sách" → handleSubmit()
  → sachAPI.create(form) → gọi POST /api/sach
  → Thành công → đóng modal, gọi load() để refresh danh sách
```

**Luồng sửa sách:**
```
Click "Sửa" trên 1 dòng
  → openEdit(s) → setSelected(s), setForm({...s}), setModal('edit')
  → Modal hiện ra với form đã điền sẵn dữ liệu cũ
  → Người dùng chỉnh sửa
  → Click "Lưu thay đổi" → handleSubmit()
  → sachAPI.update(selected.MaSach, form) → gọi PUT /api/sach/:id
  → Thành công → đóng modal, refresh danh sách
```

---

### 3.8 `frontend/src/pages/MuonSach.jsx` — Trang Mượn/Trả

**Điểm đặc biệt khi mở form mượn:**
```js
const openModal = async () => {
  setModal(true);
  // Tải song song 2 danh sách cùng lúc (nhanh hơn gọi tuần tự)
  const [s, tv] = await Promise.all([
    sachAPI.getAll({ limit: 100 }),       // Danh sách sách
    thanhVienAPI.getAll({ limit: 100 }),  // Danh sách thành viên
  ]);
  // Lọc: chỉ hiện sách còn sách để mượn
  setSachList(s.data.filter(x => x.SoLuongConLai > 0));
  // Lọc: chỉ hiện thành viên đang hoạt động
  setTvList(tv.data.filter(x => x.TrangThai === 'Hoạt động'));
};
```

**Xử lý trả sách (có tính tiền phạt):**
```js
const handleTra = async (id) => {
  const res = await muonAPI.traSach(id);  // PUT /api/muon/:id/tra
  const d = res.data;
  if (d.SoNgayTre > 0)
    alert(`Trễ ${d.SoNgayTre} ngày — Phạt: ${d.TienPhat} ₫`);
  // Stored procedure sp_TraSach tự tính và lưu tiền phạt vào bảng PHAT
};
```

---

### 3.9 `frontend/src/components/Modal.jsx` — Hộp Thoại Dùng Chung

```jsx
export default function Modal({ title, onClose, children }) {
  return (
    // Click vào vùng tối ngoài modal → đóng lại
    <div className="modal-overlay"
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{title}</h3>
          <button onClick={onClose}>✕</button>  {/* Nút X */}
        </div>
        <div className="modal-body">{children}</div>  {/* Nội dung tùy biến */}
      </div>
    </div>
  );
}

// Component phụ: bọc nhãn và input lại thành 1 khối
export function Field({ label, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}  {/* Nhận vào bất kỳ input nào */}
    </div>
  );
}
```

**Cách dùng trong Sach.jsx:**
```jsx
<Modal title="Thêm sách mới" onClose={closeModal}>
  <Field label="Tên sách *">
    <input value={form.TenSach} onChange={...} />
  </Field>
</Modal>
```

---

### 3.10 `frontend/src/components/Sidebar.jsx` — Thanh Menu

```jsx
const menu = [
  { path: '/',          icon: '◈', label: 'Tổng quan'    },
  { path: '/sach',      icon: '▣', label: 'Quản lý Sách' },
  { path: '/thanhvien', icon: '◉', label: 'Thành viên'   },
  { path: '/muon',      icon: '◎', label: 'Mượn / Trả'   },
];

// NavLink tự thêm class "active" khi URL khớp với path
<NavLink
  to={item.path}
  className={({ isActive }) =>
    isActive ? 'sidebar-link sidebar-link--active' : 'sidebar-link'
  }
>
```

---

## 4. WORKFLOW ĐẦY ĐỦ — VÍ DỤ THÊM SÁCH

Dưới đây là toàn bộ luồng từ click đến database:

```
[Người dùng] Click "+ Thêm sách"
      |
      v
[Sach.jsx] openAdd() → setModal('add')
      |
      v
[Sach.jsx] Render <Modal> với form trống
      |
[Người dùng] Điền Tên sách, Tác giả, ... → Click "Thêm sách"
      |
      v
[Sach.jsx] handleSubmit() → sachAPI.create(form)
      |
      v
[api.js] api.post('/sach', form)
  → axios gửi: POST http://localhost:5000/api/sach
  → Body JSON: { TenSach: "...", TacGia: "...", ... }
      |
      v
[index.js] Nhận request, chuyển đến routes/sach.js
      |
      v
[routes/sach.js] router.post('/')
  → pool.request()
    .input('TenSach', sql.NVarChar, TenSach)  ← bind an toàn
    .query('INSERT INTO SACH ...')
      |
      v
[SQL Server] Thực thi INSERT, trả về MaSach mới
      |
      v
[routes/sach.js] res.json({ MaSach: 42, message: 'Thêm sách thành công' })
      |
      v
[api.js] Interceptor unwrap → trả về { MaSach: 42, message: '...' }
      |
      v
[Sach.jsx] handleSubmit() thành công → closeModal() + load()
      |
      v
[Sach.jsx] load() → sachAPI.getAll() → danh sách sách refresh
      |
      v
[Người dùng] Thấy sách mới xuất hiện trong bảng
```

---

## 5. HƯỚNG DẪN THAO TÁC CƠ BẢN

---

### 5.1 Thêm mới (Create)

#### Thêm sách mới
1. Vào menu **Quản lý Sách** (`/sach`)
2. Click nút **"+ Thêm sách"** góc trên phải
3. Điền các trường (dấu `*` là bắt buộc):
   - **Tên sách** *
   - **Tác giả** *
   - Nhà xuất bản, Năm xuất bản
   - **Thể loại** * — chọn từ danh sách thả xuống
   - **Số lượng** — số cuốn nhập vào (mặc định 1)
   - Giá trị (₫)
4. Click **"Thêm sách"**

> **Lưu ý:** Khi thêm mới, `SoLuongConLai` tự động bằng `SoLuong` (chưa có ai mượn).

#### Thêm thành viên mới
1. Vào menu **Thành viên** (`/thanhvien`)
2. Click **"+ Thêm thành viên"**
3. Điền:
   - **Họ tên** * và **Email** *
   - Số điện thoại, Địa chỉ
   - **Ngày hết hạn** * — ngày thẻ thư viện hết hạn
4. Click **"Thêm"**

> **Lưu ý:** Khi thêm mới, trạng thái mặc định là `Hoạt động`. Thành viên `Tạm khóa` hoặc `Hết hạn` **không thể mượn sách**.

#### Tạo phiếu mượn sách
1. Vào menu **Mượn / Trả** (`/muon`)
2. Click **"+ Tạo phiếu mượn"**
3. Chọn:
   - **Thành viên** — danh sách chỉ hiện thành viên đang `Hoạt động`
   - **Sách muốn mượn** — danh sách chỉ hiện sách còn ít nhất 1 cuốn
   - **Số ngày mượn** — mặc định 14 ngày (tối đa 90)
4. Click **"Xác nhận mượn"**

> **Lưu ý:** Hệ thống tự tính `NgayHenTra = NgayMuon + SoNgayMuon` và tự giảm `SoLuongConLai` của sách.

---

### 5.2 Chỉnh sửa (Update)

#### Sửa thông tin sách
1. Vào trang **Quản lý Sách**
2. Tìm sách cần sửa (dùng ô tìm kiếm nếu cần)
3. Click **"Sửa"** ở cuối dòng
4. Form hiện ra với dữ liệu hiện tại đã điền sẵn
5. Chỉnh sửa các trường cần thay đổi
6. Click **"Lưu thay đổi"**

> **Lưu ý quan trọng về Số lượng:** Nếu hiện có 3 cuốn đang mượn, bạn **không thể** nhập Số lượng < 3. Hệ thống sẽ báo lỗi.

#### Sửa thông tin thành viên
1. Vào trang **Thành viên**
2. Click **"Sửa"** trên dòng cần chỉnh
3. Có thể thay đổi thêm **Trạng thái**: `Hoạt động` / `Tạm khóa` / `Hết hạn`
4. Click **"Lưu"**

---

### 5.3 Xóa (Delete)

#### Xóa sách
1. Tìm sách trên trang **Quản lý Sách**
2. Click **"Xóa"** ở cuối dòng
3. Hộp thoại xác nhận hiện ra → Click **OK**

> **Cảnh báo:** Nếu sách đang có phiếu mượn (có bản ghi trong `MUON_SACH`), SQL Server sẽ báo lỗi khóa ngoại. Cần trả hết sách trước khi xóa.

#### Xóa thành viên
1. Tìm thành viên trên trang **Thành viên**
2. Click **"Xóa"** → xác nhận OK

> **Cảnh báo:** Tương tự, thành viên đang có phiếu mượn chưa trả sẽ không xóa được.

---

### 5.4 Trả sách
1. Vào trang **Mượn / Trả**
2. Có thể lọc tab **"Đang mượn"** để tìm nhanh
3. Tìm phiếu cần trả, click **"Trả sách"**
4. Xác nhận → hệ thống xử lý:
   - Nếu **đúng hạn**: thông báo trả thành công
   - Nếu **quá hạn**: hiện số ngày trễ và số tiền phạt

---

## 6. CÁC PATTERN CODE HAY DÙNG

### Pattern 1 — Tìm kiếm realtime
```jsx
// Khi người dùng gõ vào ô search, tự động reset về trang 1 và tải lại
<input
  value={search}
  onChange={e => { setSearch(e.target.value); setPage(1); }}
/>

// useCallback đảm bảo hàm load chỉ tạo lại khi search/page đổi
const load = useCallback(async () => { ... }, [search, page]);
useEffect(() => { load(); }, [load]);
```

### Pattern 2 — Xử lý lỗi nhất quán
```js
// Backend
try {
  // ... code nghiệp vụ
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}

// Frontend
try {
  await sachAPI.create(form);
} catch (e) {
  setError(e.message);  // Hiển thị lỗi trong modal
}
```

### Pattern 3 — Parameterized Query (chống SQL Injection)
```js
// SAI — dễ bị tấn công
.query(`SELECT * FROM SACH WHERE TenSach = '${search}'`)

// ĐÚNG — an toàn
.input('search', sql.NVarChar, `%${keyword}%`)
.query('SELECT * FROM SACH WHERE TenSach LIKE @search')
```

### Pattern 4 — Spread operator để cập nhật form
```js
// Cập nhật 1 trường mà không làm mất các trường khác
onChange={e => setForm({ ...form, TenSach: e.target.value })}
// { ...form } sao chép toàn bộ form cũ
// TenSach: e.target.value ghi đè chỉ trường TenSach
```

---

## 7. CẤU TRÚC DATABASE (bảng chính)

```
THE_LOAI               SACH                    THANH_VIEN
-----------            ----------------        ---------------
MaTheLoai (PK)    ←─   MaTheLoai (FK)          MaTV (PK)
TenTheLoai             MaSach (PK)              HoTen
MoTa                   TenSach                  Email
                       TacGia                   SoDienThoai
                       NhaXuatBan               DiaChi
                       NamXuatBan               NgayHetHan
                       SoLuong                  TrangThai
                       SoLuongConLai
                       GiaTri

MUON_SACH                               PHAT
----------------------------------      --------------------
MaMuon (PK)                             MaPhat (PK)
MaTV (FK) ──────────────────────┐       MaMuon (FK)
MaSach (FK) ──────────────────┐ │       SoTienPhat
MaNV                          │ │       TrangThaiThanhToan
NgayMuon                      │ │
NgayHenTra                    v v
NgayTraThuc               (references THANH_VIEN, SACH)
TrangThai (Đang mượn/Đã trả/Quá hạn/Mất sách)
```

---

## 8. CHẠY DỰ ÁN

```bash
# Terminal 1 — Khởi động Backend
cd thuvien/backend
npm install
# Tạo file .env với nội dung:
# DB_SERVER=localhost\SQLEXPRESS
# DB_USER=sa
# DB_PASSWORD=matkhau_cua_ban
# DB_DATABASE=QuanLyThuVien
npm run dev       # Có tự reload khi sửa code

# Terminal 2 — Khởi động Frontend
cd thuvien/frontend
npm install
npm start         # Tự mở trình duyệt tại http://localhost:3000
```

Kiểm tra backend còn sống: mở trình duyệt vào `http://localhost:5000/api/health` → phải thấy `{"status":"OK"}`
