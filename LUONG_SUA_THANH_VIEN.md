# Bài trình bày luồng hoạt động chức năng sửa thành viên

Chức năng sửa thành viên bắt đầu từ một nút "Sửa" nhỏ nằm trên từng hàng trong bảng danh sách thành viên của trang `frontend/src/pages/ThanhVien.jsx`. Về mặt giao diện, người dùng chỉ thấy một form quen thuộc bật lên với dữ liệu sẵn có — nhưng bên dưới có khá nhiều chi tiết kỹ thuật quan trọng cần hiểu để biết tại sao form được điền đúng, tại sao có thêm trường trạng thái so với khi thêm mới, và tại sao dữ liệu được gửi lên đúng định dạng mà SQL Server mong đợi. Hãy theo dõi toàn bộ hành trình từ lúc người dùng nhấn nút "Sửa" cho đến khi bảng cập nhật lại.

---

## Bước 1 — Người dùng nhấn nút "Sửa" trên một hàng

Trên giao diện bảng danh sách thành viên, mỗi hàng có một nút "Sửa". Khi người dùng nhấn vào đó, React gọi hàm `openEdit` và truyền vào toàn bộ object thành viên của hàng đó — đây là dữ liệu đã được tải về từ server trong lần gọi `load()` gần nhất, nằm trong state `data` của component.

```js
// frontend/src/pages/ThanhVien.jsx — dòng 41

const openEdit = (tv) => {
  setSelected(tv);
  setForm({
    HoTen:       tv.HoTen || '',
    Email:       tv.Email || '',
    SoDienThoai: tv.SoDienThoai ?? '',
    DiaChi:      tv.DiaChi ?? '',
    NgayHetHan:  tv.NgayHetHan?.slice(0, 10) ?? '',
    TrangThai:   tv.TrangThai || 'Hoạt động',
  });
  setModal('edit');
  setError('');
};
```

Hàm `openEdit` làm bốn việc theo thứ tự, mỗi việc đều có mục đích rõ ràng.

---

## Bước 2 — setSelected lưu thành viên đang sửa

```js
setSelected(tv);
```

`selected` là state riêng dùng để nhớ thành viên nào đang được sửa. Khi người dùng nhấn "Lưu" sau đó, hàm `handleSubmit` cần biết phải gọi `PUT /api/thanhvien/:id` với ID nào — đó chính là `selected.MaTV`. Nếu không lưu vào state mà chỉ dùng biến cục bộ trong `openEdit`, thì khi `handleSubmit` chạy sau đó (ở một lần render khác), biến đó đã mất — React không nhớ biến cục bộ giữa các lần render. Vì vậy `selected` phải là state.

---

## Bước 3 — setForm điền dữ liệu vào form, xử lý giá trị null từ database

```js
setForm({
  HoTen:       tv.HoTen || '',
  Email:       tv.Email || '',
  SoDienThoai: tv.SoDienThoai ?? '',
  DiaChi:      tv.DiaChi ?? '',
  NgayHetHan:  tv.NgayHetHan?.slice(0, 10) ?? '',
  TrangThai:   tv.TrangThai || 'Hoạt động',
});
```

Đây là phần kỹ thuật quan trọng nhất của `openEdit`. Không phải lúc nào cũng có thể viết đơn giản là `setForm(tv)` — có ba vấn đề cần xử lý cẩn thận.

### 3.1 — Tại sao dùng `??` cho SoDienThoai và DiaChi, không dùng `||`

Cả hai toán tử `||` (OR) và `??` (nullish coalescing) đều có thể dùng để cung cấp giá trị mặc định, nhưng chúng khác nhau ở điểm quan trọng: `||` trả về giá trị bên phải khi bên trái là **falsy** (gồm `null`, `undefined`, `0`, `''`, `false`, `NaN`); còn `??` chỉ trả về giá trị bên phải khi bên trái là **nullish** (chỉ gồm `null` và `undefined`).

Vậy tại sao `SoDienThoai` và `DiaChi` cần `??` thay vì `||`? Trong database, khi thành viên không cung cấp số điện thoại hoặc địa chỉ, SQL Server lưu giá trị `NULL`. Khi backend đọc và trả về JSON, `NULL` từ database được chuyển thành `null` trong JavaScript. Vấn đề xuất hiện ở đây: nếu dùng `tv.SoDienThoai || ''`, thì mọi giá trị falsy — kể cả chuỗi rỗng `''` (trường hợp thành viên cố tình nhập trống) — đều bị thay bằng `''`. Về mặt này cũng không khác gì. Nhưng vấn đề thực sự là **uncontrolled input**: nếu `tv.SoDienThoai` là `null` và ta viết `value={null}` cho input, React sẽ phàn nàn rằng component đang chuyển từ uncontrolled (không có `value`) sang controlled (có `value`), gây ra lỗi ẩn và hành vi không dự đoán được. Dùng `?? ''` đảm bảo giá trị truyền vào `value` luôn là chuỗi, không bao giờ là `null` hay `undefined`.

Ngược lại, `HoTen` và `Email` dùng `||` vì chúng là trường bắt buộc — trong database không thể `NULL`, luôn có giá trị chuỗi. Dùng `|| ''` là thêm lớp bảo vệ phòng trường hợp bất ngờ nhưng thực tế ít khi xảy ra.

### 3.2 — Tại sao NgayHetHan cần slice(0, 10)

```js
NgayHetHan: tv.NgayHetHan?.slice(0, 10) ?? '',
```

Đây là vấn đề định dạng ngày tháng giữa SQL Server và HTML input. Khi SQL Server lưu kiểu `DATE` và backend trả về JSON, ngày được serialized thành chuỗi ISO 8601 đầy đủ, có dạng: `"2026-12-31T00:00:00.000Z"`. Chuỗi này dài 24 ký tự, bao gồm cả phần giờ phút giây và múi giờ.

Nhưng input HTML với `type="date"` chỉ nhận giá trị đúng dạng `YYYY-MM-DD` — tức là 10 ký tự đầu tiên. Nếu truyền cả chuỗi `"2026-12-31T00:00:00.000Z"` vào `value` của input date, trình duyệt không nhận ra đây là ngày hợp lệ và để trống input — người dùng nhìn vào tưởng chưa có ngày, nhấn "Lưu" thì bị báo lỗi "Vui lòng chọn ngày hết hạn" mặc dù dữ liệu trong database có sẵn từ trước.

`.slice(0, 10)` cắt lấy đúng 10 ký tự đầu — `"2026-12-31"` — là định dạng mà `type="date"` hiểu được. Dấu `?.` trước `.slice` là optional chaining để phòng trường hợp `tv.NgayHetHan` là `null` hay `undefined` — lúc đó `?.slice(...)` trả về `undefined` và `?? ''` tiếp theo cho giá trị rỗng an toàn.

---

## Bước 4 — setModal('edit') và setError('')

```js
setModal('edit');
setError('');
```

`setModal('edit')` chuyển state `modal` sang giá trị `'edit'`, khiến React render lại và hiện modal lên màn hình. `setError('')` dọn sạch lỗi cũ — ví dụ nếu trước đó người dùng vừa thất bại khi sửa một thành viên khác, thông báo lỗi đó không được mang sang form mới.

---

## Bước 5 — Modal form hiện ra với đầy đủ dữ liệu và có thêm trường TrangThai

Sau khi `modal` được set thành `'edit'`, React render lại và Modal xuất hiện:

```jsx
// frontend/src/pages/ThanhVien.jsx — phần render modal

{isAuthenticated && modal && (
  <Modal
    title={modal === 'add' ? 'Thêm thành viên' : 'Chỉnh sửa thành viên'}
    onClose={closeModal}
  >
    {error && <div className="error-message">{error}</div>}

    <Field label="Họ tên *">
      <input className="form-input" value={form.HoTen}
        onChange={e => setForm({ ...form, HoTen: e.target.value })} />
    </Field>
    <Field label="Email *">
      <input className="form-input" type="email" value={form.Email}
        onChange={e => setForm({ ...form, Email: e.target.value })} />
    </Field>
    <div className="form-grid">
      <Field label="Số điện thoại">
        <input className="form-input" value={form.SoDienThoai}
          onChange={e => setForm({ ...form, SoDienThoai: e.target.value })} />
      </Field>
      <Field label="Ngày hết hạn *">
        <input className="form-input" type="date" value={form.NgayHetHan}
          onChange={e => setForm({ ...form, NgayHetHan: e.target.value })} />
      </Field>
    </div>
    <Field label="Địa chỉ">
      <input className="form-input" value={form.DiaChi}
        onChange={e => setForm({ ...form, DiaChi: e.target.value })} />
    </Field>

    {modal === 'edit' && (
      <Field label="Trạng thái">
        <select className="form-input" value={form.TrangThai}
          onChange={e => setForm({ ...form, TrangThai: e.target.value })}>
          <option>Hoạt động</option>
          <option>Tạm khóa</option>
          <option>Hết hạn</option>
        </select>
      </Field>
    )}

    <div className="form-actions">
      <button className="btn-secondary" onClick={closeModal}>Hủy</button>
      <button className="btn-primary" onClick={handleSubmit}>
        {modal === 'add' ? 'Thêm' : 'Lưu'}
      </button>
    </div>
  </Modal>
)}
```

**Trường TrangThai CHỈ hiển thị khi `modal === 'edit'`:**

```jsx
{modal === 'edit' && (
  <Field label="Trạng thái">
    <select ...>
      <option>Hoạt động</option>
      <option>Tạm khóa</option>
      <option>Hết hạn</option>
    </select>
  </Field>
)}
```

Điều kiện `{modal === 'edit' && (...)}` là thiết kế có chủ đích. Khi thêm mới, trạng thái luôn là `'Hoạt động'` — không có lý do gì để cho người quản lý chọn trạng thái ngay lúc tạo thành viên. Nhưng khi sửa, người quản lý cần có khả năng thay đổi trạng thái: ví dụ khóa tài khoản thành viên vi phạm nội quy (`'Tạm khóa'`), hoặc cập nhật lại trạng thái sau khi thành viên gia hạn thẻ (`'Hoạt động'` từ `'Hết hạn'`). Ba lựa chọn trong dropdown — `'Hoạt động'`, `'Tạm khóa'`, `'Hết hạn'` — phản ánh đủ các trạng thái có thể của một thành viên trong hệ thống.

Hàm `getStatusClass` được dùng ở nơi khác trong file để render badge màu tương ứng với mỗi trạng thái:

```js
// frontend/src/pages/ThanhVien.jsx — dòng 6

const getStatusClass = (status) => {
  if (status === 'Hoạt động') return 'status-badge status-badge--success';
  if (status === 'Tạm khóa') return 'status-badge status-badge--warning';
  if (status === 'Hết hạn')  return 'status-badge status-badge--danger';
  return 'status-badge status-badge--muted';
};
```

Xanh lá cho hoạt động, vàng cho tạm khóa, đỏ cho hết hạn — nhất quán giữa badge hiển thị trên bảng và lựa chọn trong form sửa.

---

## Bước 6 — Người dùng chỉnh sửa và nhấn "Lưu"

Mỗi lần người dùng thay đổi giá trị trong bất kỳ ô nào, `onChange` cập nhật state `form` qua spread operator:

```js
onChange={e => setForm({ ...form, HoTen: e.target.value })}
```

`...form` sao chép toàn bộ các trường đang có, rồi ghi đè riêng trường đang thay đổi. Cách này đảm bảo khi người dùng sửa họ tên, các trường email, số điện thoại, ngày hết hạn, trạng thái không bị mất dữ liệu.

Khi nhấn "Lưu", hàm `handleSubmit` chạy — cùng hàm với khi thêm mới, nhưng rẽ nhánh khác:

```js
// frontend/src/pages/ThanhVien.jsx — hàm handleSubmit

const handleSubmit = async () => {
  if (!form.HoTen.trim())
    return setError('Vui lòng nhập họ tên.');

  if (!form.Email.trim())
    return setError('Vui lòng nhập email.');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.Email))
    return setError('Email không hợp lệ.');

  if (form.SoDienThoai && !/^[0-9]{9,11}$/.test(form.SoDienThoai.trim()))
    return setError('Số điện thoại không hợp lệ (9–11 chữ số).');

  if (!form.NgayHetHan)
    return setError('Vui lòng chọn ngày hết hạn.');

  try {
    if (modal === 'add') await thanhVienAPI.create(form);
    else await thanhVienAPI.update(selected.MaTV, form); // ← nhánh sửa
    closeModal();
    load();
  } catch (e) { setError(e.message); }
};
```

Validation ở đây là **giống hệt** khi thêm mới — năm kiểm tra theo thứ tự: họ tên không rỗng, email không rỗng, định dạng email hợp lệ qua regex, số điện thoại hợp lệ nếu có nhập, ngày hết hạn không rỗng. Lý do validation giống nhau là các ràng buộc dữ liệu không thay đổi dù thêm mới hay cập nhật — một email sai định dạng vẫn là sai dù đang làm gì.

Dòng then chốt khác biệt so với thêm mới là:

```js
else await thanhVienAPI.update(selected.MaTV, form);
```

Thay vì `create`, code gọi `update` và truyền vào `selected.MaTV` — ID của thành viên đang sửa đã được lưu vào state `selected` từ bước 2. Đây là lý do `selected` cần tồn tại: hàm `handleSubmit` không tự biết đang sửa thành viên nào, nó chỉ biết thông qua state.

---

## Bước 7 — Dữ liệu đi qua tầng API

```js
// frontend/src/api.js — thanhVienAPI.update

update: (id, data) => api.put(`/thanhvien/${id}`, data),
```

`api.put('/thanhvien/15', data)` (giả sử `MaTV = 15`) gửi HTTP request `PUT` đến đường dẫn `/api/thanhvien/15`. Phương thức `PUT` theo ngữ nghĩa REST có nghĩa là "thay thế toàn bộ tài nguyên" — toàn bộ các trường của thành viên sẽ được cập nhật, không chỉ trường thay đổi. Request interceptor tự động gắn token JWT vào header `Authorization: Bearer ...` giống hệt như luồng thêm mới.

Request gửi đi trông như sau:

```
PUT http://localhost:5000/api/thanhvien/15
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{
  "HoTen": "Nguyễn Văn A",
  "Email": "nguyenvana@gmail.com",
  "SoDienThoai": "0912345678",
  "DiaChi": "456 Nguyễn Huệ, TP.HCM",
  "NgayHetHan": "2027-06-30",
  "TrangThai": "Tạm khóa"
}
```

---

## Bước 8 — Backend nhận request, qua requireAuth, vào route PUT

Sau khi qua middleware `requireAuth` xác thực token hợp lệ (giống luồng thêm mới), request đến route `PUT /:id` trong `backend/routes/thanhvien.js`:

```js
// backend/routes/thanhvien.js — dòng 74

router.put('/:id', async (req, res) => {
  try {
    const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan, TrangThai } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id',          sql.Int,      req.params.id)
      .input('HoTen',       sql.NVarChar, HoTen)
      .input('Email',       sql.VarChar,  Email)
      .input('SoDienThoai', sql.VarChar,  SoDienThoai)
      .input('DiaChi',      sql.NVarChar, DiaChi)
      .input('NgayHetHan',  sql.Date,     NgayHetHan)
      .input('TrangThai',   sql.NVarChar, TrangThai)
      .query(`
        UPDATE THANH_VIEN
        SET HoTen=@HoTen, Email=@Email, SoDienThoai=@SoDienThoai,
            DiaChi=@DiaChi, NgayHetHan=@NgayHetHan, TrangThai=@TrangThai
        WHERE MaTV=@id
      `);
    res.json({ message: 'Cập nhật thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

### 8.1 — Destructure đầy đủ 6 trường, bao gồm TrangThai

```js
const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan, TrangThai } = req.body;
```

Khác với route POST chỉ lấy 5 trường và bỏ qua `TrangThai`, route PUT lấy đủ 6 trường và truyền thẳng `TrangThai` vào câu UPDATE. Lý do rõ ràng: khi sửa, người quản lý có thể đổi trạng thái thành viên — đây là chức năng cốt lõi của form sửa. Backend không được tự ý bỏ qua `TrangThai` mà phải chấp nhận và ghi vào database.

### 8.2 — ID lấy từ params, không phải body

```js
.input('id', sql.Int, req.params.id)
```

ID của thành viên cần sửa không nằm trong body JSON mà nằm trong URL — `req.params.id` đọc phần `:id` từ đường dẫn `/api/thanhvien/15`. Đây là nguyên tắc thiết kế REST: tài nguyên được xác định qua URL, dữ liệu cập nhật nằm trong body. `sql.Int` tự chuyển chuỗi `'15'` (từ URL luôn là chuỗi) thành số nguyên SQL Server.

### 8.3 — sql.Date tự xử lý chuyển đổi định dạng

```js
.input('NgayHetHan', sql.Date, NgayHetHan)
```

Frontend gửi lên chuỗi `'2027-06-30'` (định dạng `YYYY-MM-DD` từ HTML date input). Thư viện `mssql` với kiểu `sql.Date` tự động chuyển đổi chuỗi này thành kiểu ngày tháng mà SQL Server hiểu — không cần code thủ công parse hay format ngày. Đây là lý do việc khai báo đúng kiểu SQL quan trọng: để thư viện làm phần chuyển đổi phức tạp thay cho lập trình viên.

### 8.4 — Câu UPDATE ghi đè toàn bộ 6 trường

```sql
UPDATE THANH_VIEN
SET HoTen=@HoTen, Email=@Email, SoDienThoai=@SoDienThoai,
    DiaChi=@DiaChi, NgayHetHan=@NgayHetHan, TrangThai=@TrangThai
WHERE MaTV=@id
```

Câu UPDATE ghi đè tất cả 6 trường, kể cả trường nào người dùng không thay đổi. Đây là thiết kế "full replace" đặc trưng của phương thức `PUT`: toàn bộ giá trị trong form — dù có sửa hay không — đều được gửi lên và ghi vào database. Điều kiện `WHERE MaTV=@id` đảm bảo chỉ hàng đúng thành viên đó bị ảnh hưởng, không chạm vào bất kỳ thành viên nào khác.

Điều cần chú ý: route PUT không có `SELECT SCOPE_IDENTITY()` ở cuối như route POST — vì UPDATE không tạo ra hàng mới, không có ID mới để lấy. Kết quả trả về chỉ đơn giản là thông báo thành công.

### 8.5 — Trả kết quả về frontend

```js
res.json({ message: 'Cập nhật thành công' });
```

HTTP response status 200 với body JSON đơn giản. Không cần trả về dữ liệu thành viên sau khi sửa vì frontend sẽ gọi lại `load()` để tải toàn bộ danh sách mới — dữ liệu cập nhật sẽ xuất hiện trong lần tải đó.

---

## Bước 9 — Xử lý lỗi từ backend

Nếu bất kỳ bước nào xảy ra lỗi:

```js
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

Các lỗi có thể xảy ra: email mới trùng với email của thành viên khác (vi phạm unique constraint), `req.params.id` không tồn tại trong database (UPDATE không tìm thấy hàng nào — lỗi logic), mất kết nối SQL Server giữa chừng. `getSqlErrorMessage` dịch lỗi kỹ thuật thành thông báo tiếng Việt và gửi về frontend. Frontend bắt lỗi trong khối `catch` của `handleSubmit` và gọi `setError(e.message)` để hiển thị thông báo ngay trong modal — người dùng thấy lỗi mà không bị đóng form, có thể sửa lại và thử lại.

---

## Bước 10 — Response về đến Frontend

Axios chạy qua response interceptor:

```js
// frontend/src/api.js — response interceptor

api.interceptors.response.use(
  res => res.data,
  err => {
    let msg;
    if (!err.response)
      msg = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.';
    else
      msg = err.response.data?.error || 'Có lỗi xảy ra, vui lòng thử lại.';
    if (err.response?.status === 401 && !err.config?.url?.startsWith('/auth')) {
      clearAuth();
      window.dispatchEvent(new Event('auth-expired'));
    }
    return Promise.reject(new Error(msg));
  }
);
```

**Khi thành công** — `res => res.data` trả về `{ message: 'Cập nhật thành công' }`. Code trong `handleSubmit` nhận được object này và tiếp tục chạy xuống `closeModal()` và `load()`. **Khi thất bại** — interceptor tạo lỗi với thông báo từ server, `catch (e) { setError(e.message) }` trong `handleSubmit` bắt lỗi và hiển thị trong modal.

---

## Bước 11 — Đóng modal và làm mới danh sách

```js
// frontend/src/pages/ThanhVien.jsx — cuối handleSubmit (nhánh thành công)

closeModal(); // ẩn modal, xóa lỗi
load();       // tải lại danh sách thành viên
```

`closeModal()` set `modal` về `null` — React render lại, modal biến mất. `load()` gọi lại `thanhVienAPI.getAll({ page, limit: LIMIT })`, server trả về danh sách thành viên mới nhất với dữ liệu đã cập nhật. `setData(res.data)` cập nhật state và React render lại bảng — người dùng thấy thông tin thành viên vừa sửa (họ tên, email, trạng thái...) đã được cập nhật ngay trên bảng mà không cần reload trang.

---

## Tóm tắt toàn bộ luồng

```
[1] Trang đang hiển thị danh sách thành viên (đã tải từ load())
        ↓
[2] Nhấn "Sửa" trên hàng thành viên X → openEdit(tv) chạy
        ↓
[3] setSelected(tv) — lưu object thành viên X vào state selected
        ↓
[4] setForm({...}) — ánh xạ dữ liệu từ db sang form:
        · HoTen, Email: dùng || '' (trường bắt buộc, không null)
        · SoDienThoai, DiaChi: dùng ?? '' (nullable, tránh uncontrolled input)
        · NgayHetHan: .slice(0, 10) ?? '' (cắt ISO string → YYYY-MM-DD cho date input)
        · TrangThai: dùng || 'Hoạt động' (fallback an toàn)
        ↓
[5] setModal('edit') — React render lại, Modal hiện với tiêu đề "Chỉnh sửa thành viên"
        Trường TrangThai XUẤT HIỆN (vì modal === 'edit')
        ↓
[6] Người dùng chỉnh sửa các trường → onChange + spread operator cập nhật form
        ↓
[7] Nhấn "Lưu" → handleSubmit() chạy 5 kiểm tra validation (giống thêm mới)
        ↓ (nếu sai → setError → dừng, hiện lỗi trong modal)
        ↓ (nếu đúng → tiếp tục)
[8] thanhVienAPI.update(selected.MaTV, form) → api.put('/thanhvien/15', data)  [api.js]
        ↓
[9] Request interceptor gắn Authorization: Bearer <token>  [api.js]
        ↓
[10] HTTP PUT /api/thanhvien/15 bay đến Express server
        ↓
[11] express.json() đọc body JSON  [index.js]
        ↓
[12] requireAuth kiểm tra token  [auth.js]
        ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
        ↓ (nếu đúng → next())
[13] router.put('/:id') destructure 6 trường kể cả TrangThai  [routes/thanhvien.js]
        req.params.id = 15 (từ URL), req.body = { HoTen, Email, ..., TrangThai }
        ↓
[14] getPool() lấy connection pool SQL Server  [db.js]
        ↓
[15] pool.request().input(...) khai báo 7 tham số:
        sql.Int cho id, NVarChar cho HoTen/DiaChi/TrangThai,
        VarChar cho Email/SoDienThoai, sql.Date cho NgayHetHan (tự chuyển đổi)
        ↓
[16] UPDATE THANH_VIEN SET ... WHERE MaTV=@id  [SQL Server]
        6 trường được ghi đè toàn bộ
        ↓
[17] res.json({ message: 'Cập nhật thành công' }) — HTTP 200
        ↓
[18] Response interceptor unwrap res.data  [api.js]
        ↓ (nếu lỗi → setError trong modal)
        ↓ (nếu thành công → trả data)
[19] closeModal() ẩn form  [ThanhVien.jsx]
        ↓
[20] load() gọi GET /api/thanhvien tải danh sách mới
        ↓
[21] setData(res.data) → React render lại bảng
        ↓
[22] Thông tin thành viên cập nhật hiển thị trên bảng ✅
```

---

## Dòng code cốt lõi của chức năng

Dòng code quan trọng nhất thể hiện việc cập nhật thành viên nằm trong `backend/routes/thanhvien.js`:

```sql
UPDATE THANH_VIEN
SET HoTen=@HoTen, Email=@Email, SoDienThoai=@SoDienThoai,
    DiaChi=@DiaChi, NgayHetHan=@NgayHetHan, TrangThai=@TrangThai
WHERE MaTV=@id
```

Và dòng code quan trọng nhất ở frontend là trong `openEdit` — cách ánh xạ dữ liệu từ database sang form:

```js
NgayHetHan: tv.NgayHetHan?.slice(0, 10) ?? '',
SoDienThoai: tv.SoDienThoai ?? '',
```

Hai dòng này giải quyết hai vấn đề thực tế: định dạng ngày ISO string không tương thích với HTML date input, và giá trị `null` từ database có thể làm hỏng controlled input trong React. Hiểu rõ hai vấn đề này là hiểu được phần tinh tế nhất của luồng sửa thành viên.
