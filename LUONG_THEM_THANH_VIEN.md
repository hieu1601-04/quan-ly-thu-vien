# Bài trình bày luồng hoạt động chức năng thêm thành viên

Chức năng thêm thành viên trong dự án bắt đầu từ phía giao diện React, cụ thể là file `frontend/src/pages/ThanhVien.jsx`. Đây là trang quản lý thành viên — nơi hiển thị toàn bộ danh sách thành viên đã đăng ký trong hệ thống thư viện, đồng thời là nơi người dùng thao tác để thêm một thành viên mới. Để hiểu được chức năng này hoạt động ra sao, chúng ta cần đi theo đúng thứ tự mà máy tính thực hiện, từ lúc trang web mở ra cho đến khi thành viên mới xuất hiện trên bảng.

---

## Bước 1 — Trang quản lý thành viên mở ra, dữ liệu được chuẩn bị sẵn

Ngay từ khi component `ThanhVien` được render lần đầu tiên, chương trình bắt đầu chuẩn bị dữ liệu ở hậu trường mà không cần đợi người dùng làm gì. Trước tiên, ở ngay đầu file `ThanhVien.jsx`, chương trình khai báo một object tên là `initForm`:

```js
// frontend/src/pages/ThanhVien.jsx — dòng 4

const initForm = {
  HoTen: '',
  Email: '',
  SoDienThoai: '',
  DiaChi: '',
  NgayHetHan: '',
  TrangThai: 'Hoạt động'
};
```

Object này đóng vai trò là bản mẫu của form thêm thành viên khi còn trống. Tất cả các trường văn bản để rỗng, riêng `TrangThai` được đặt mặc định là `'Hoạt động'`. Lý do `TrangThai` có giá trị mặc định ngay từ đầu là vì một thành viên vừa đăng ký thì luôn ở trạng thái hoạt động — hệ thống không cho phép thêm mới một thành viên đã bị khóa hay đã hết hạn. `initForm` được khai báo **bên ngoài** component chứ không phải bên trong, vì đây là giá trị hằng — không bao giờ thay đổi — nên không cần React theo dõi lại mỗi lần render, tránh cấp phát bộ nhớ không cần thiết.

Bên trong component `ThanhVien`, chương trình khai báo nhiều biến state để quản lý trạng thái của trang. Trong số đó có ba state đặc biệt quan trọng với chức năng thêm thành viên: `form` — lưu toàn bộ dữ liệu người dùng đang nhập, được khởi tạo bằng `useState(initForm)` tức là ban đầu form rỗng (trừ `TrangThai`); `modal` — lưu trạng thái của cửa sổ popup: `null` là đóng, `'add'` là đang thêm mới, `'edit'` là đang sửa; và `error` — lưu thông báo lỗi validation hoặc lỗi từ server để hiển thị ngay trong modal.

**Tải danh sách thành viên khi trang mở:**

```js
// frontend/src/pages/ThanhVien.jsx — dòng 24 đến 37

const load = useCallback(async () => {
  if (!isAuthenticated) {
    setData([]); setTotal(0); setError(''); setLoading(false);
    return;
  }
  setLoading(true);
  try {
    const res = await thanhVienAPI.getAll({ page, limit: LIMIT });
    setData(res.data); setTotal(res.total);
    setError('');
  } catch (e) { setError(e.message); }
  finally { setLoading(false); }
}, [page, isAuthenticated]);

useEffect(() => { load(); }, [load]);
```

Hàm `load` được bọc trong `useCallback` để React không tạo ra một hàm mới mỗi lần render — chỉ tạo lại khi `page` hoặc `isAuthenticated` thay đổi. Nếu không làm vậy, `useEffect` bên dưới sẽ gọi `load()` liên tục không ngừng do phụ thuộc vào tham chiếu hàm luôn thay đổi. Điều kiện `if (!isAuthenticated)` ở đầu hàm xử lý trường hợp người dùng chưa đăng nhập — lúc đó dọn sạch dữ liệu và thoát ngay, không cố gắng gọi API rồi nhận lỗi 401. `setLoading(true)` bật trạng thái loading để hiển thị spinner trên bảng trong khi chờ server. Từ khóa `finally` đảm bảo `setLoading(false)` luôn được gọi dù thành công hay lỗi — tránh màn hình bị kẹt ở trạng thái loading mãi mãi.

---

## Bước 2 — Người dùng nhấn nút "+ Thêm thành viên"

Trên giao diện trang quản lý thành viên, nút thêm thành viên chỉ hiển thị khi `isAuthenticated` là `true`. Đây là lớp bảo vệ đầu tiên ở giao diện — người dùng chưa đăng nhập không thể nhìn thấy nút thêm, chứ chưa nói đến việc thao tác.

Khi người dùng nhấn nút, React gọi hàm `openAdd`:

```js
// frontend/src/pages/ThanhVien.jsx — dòng 39

const openAdd = () => {
  setForm(initForm);  // (1) reset form về trạng thái trống
  setModal('add');    // (2) bật modal ở chế độ thêm mới
  setError('');       // (3) xóa thông báo lỗi cũ nếu có
};
```

Ba việc diễn ra theo thứ tự trong cùng một lần nhấn. Đầu tiên, `setForm(initForm)` reset toàn bộ dữ liệu form về giá trị mặc định. Điều này rất quan trọng vì `form` là state dùng chung cho cả thêm lẫn sửa thành viên — nếu trước đó người dùng vừa sửa một thành viên nào đó, state `form` vẫn còn thông tin của người đó. Gọi `setForm(initForm)` đảm bảo form thêm mới luôn bắt đầu sạch, với `TrangThai` đã được set sẵn là `'Hoạt động'`.

Tiếp theo, `setModal('add')` cập nhật state `modal` từ `null` thành chuỗi `'add'`. Ngay khi state này thay đổi, React tự động render lại component và điều kiện hiển thị modal trở thành `true`, form thêm thành viên bật lên trên màn hình. Cuối cùng, `setError('')` xóa bất kỳ thông báo lỗi nào đang hiển thị từ thao tác trước đó — ví dụ nếu trước đó người dùng vừa bị lỗi validation khi sửa thành viên, thông báo lỗi đó sẽ được dọn sạch trước khi form mới mở ra.

---

## Bước 3 — Modal form hiện ra trên màn hình

Sau khi `modal` được set thành `'add'`, React render lại phần JSX điều kiện trong `ThanhVien.jsx`:

```jsx
// frontend/src/pages/ThanhVien.jsx — phần render modal

{isAuthenticated && modal && (
  <Modal
    title={modal === 'add' ? 'Thêm thành viên' : 'Chỉnh sửa thành viên'}
    onClose={closeModal}
  >
    {error && <div className="error-message">{error}</div>}
    ...các input...
  </Modal>
)}
```

Điều kiện kép `isAuthenticated && modal && (...)` đảm bảo hai điều: người dùng phải đăng nhập (`isAuthenticated`) và modal phải đang ở trạng thái mở (`modal` không phải `null`). Biểu thức ba ngôi `modal === 'add' ? 'Thêm thành viên' : 'Chỉnh sửa thành viên'` quyết định tiêu đề của modal — cùng một đoạn code nhưng hiển thị khác nhau tùy theo ngữ cảnh. Dòng `{error && <div className="error-message">{error}</div>}` có nghĩa là thông báo lỗi chỉ hiển thị khi `error` không rỗng — nếu `error = ''` thì không render gì cả.

Component `Modal` nhận `onClose={closeModal}` để biết phải làm gì khi người dùng đóng:

```js
// frontend/src/pages/ThanhVien.jsx — dòng 48

const closeModal = () => {
  setModal(null);  // ẩn modal
  setError('');    // xóa lỗi để không rò ra ngoài trang
};
```

---

## Bước 4 — Người dùng điền thông tin vào form

Mỗi ô nhập liệu trong form là một **controlled input** — khái niệm quan trọng trong React. Điều này có nghĩa là giá trị hiển thị trong ô input luôn phản ánh chính xác state `form`, không phải giá trị DOM độc lập. Khi state thay đổi, React cập nhật ô input; khi người dùng gõ, code cập nhật lại state.

**Trường họ tên — bắt buộc:**

```jsx
// frontend/src/pages/ThanhVien.jsx — phần form

<Field label="Họ tên *">
  <input
    className="form-input"
    value={form.HoTen}
    onChange={e => setForm({ ...form, HoTen: e.target.value })}
  />
</Field>
```

`value={form.HoTen}` nối ô input với state — React kiểm soát hoàn toàn những gì hiển thị. Mỗi lần người dùng gõ một ký tự, sự kiện `onChange` kích hoạt và chạy `setForm({ ...form, HoTen: e.target.value })`. Dấu `...form` là **spread operator** — sao chép toàn bộ các trường đang có trong `form` sang object mới, sau đó chỉ ghi đè riêng `HoTen` bằng giá trị người dùng vừa gõ. Cách này đảm bảo khi cập nhật một trường, các trường khác như `Email`, `SoDienThoai`... không bị xóa mất.

**Trường email — bắt buộc:**

```jsx
<Field label="Email *">
  <input
    className="form-input"
    type="email"
    value={form.Email}
    onChange={e => setForm({ ...form, Email: e.target.value })}
  />
</Field>
```

`type="email"` trên input gợi ý cho trình duyệt mobile hiển thị bàn phím phù hợp, nhưng validation thực sự không dựa vào thuộc tính HTML này — mà được thực hiện bằng regex trong JavaScript ở bước 5, đảm bảo nhất quán trên mọi trình duyệt.

**Trường số điện thoại và ngày hết hạn — đặt cạnh nhau bằng grid:**

```jsx
<div className="form-grid">
  <Field label="Số điện thoại">
    <input
      className="form-input"
      value={form.SoDienThoai}
      onChange={e => setForm({ ...form, SoDienThoai: e.target.value })}
    />
  </Field>
  <Field label="Ngày hết hạn *">
    <input
      className="form-input"
      type="date"
      value={form.NgayHetHan}
      onChange={e => setForm({ ...form, NgayHetHan: e.target.value })}
    />
  </Field>
</div>
```

Trường số điện thoại là **tùy chọn** — không có dấu `*` trong nhãn và không bị chặn khi để trống. `type="date"` trên trường ngày hết hạn khiến trình duyệt hiển thị widget date picker tích hợp sẵn, giúp người dùng chọn ngày mà không cần gõ tay. Khi người dùng chọn một ngày, `e.target.value` trả về chuỗi theo định dạng `YYYY-MM-DD` — đây là định dạng chuẩn HTML5 cho input kiểu date.

**Trường địa chỉ — tùy chọn:**

```jsx
<Field label="Địa chỉ">
  <input
    className="form-input"
    value={form.DiaChi}
    onChange={e => setForm({ ...form, DiaChi: e.target.value })}
  />
</Field>
```

Địa chỉ cũng là trường tùy chọn, không bắt buộc.

**Trường trạng thái — KHÔNG hiển thị khi thêm mới:**

```jsx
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
```

Đây là điểm thiết kế quan trọng cần hiểu rõ: trường `TrangThai` bị ẩn hoàn toàn khi modal đang ở chế độ `'add'`. Lý do là một thành viên vừa được đăng ký thì chắc chắn đang ở trạng thái hoạt động — không có nghĩa gì khi cho người dùng chọn "Tạm khóa" hay "Hết hạn" ngay từ lúc tạo mới. Hơn nữa, phía backend cũng không nhận `TrangThai` trong câu INSERT — database tự gán giá trị mặc định `'Hoạt động'` cho cột này. Điều kiện `{modal === 'edit' && (...)}` đảm bảo dropdown trạng thái chỉ xuất hiện khi người dùng đang **sửa** thành viên đã tồn tại, tức là lúc có ý nghĩa thực sự để thay đổi trạng thái.

---

## Bước 5 — Người dùng nhấn nút "Thêm"

```jsx
<div className="form-actions">
  <button className="btn-secondary" onClick={closeModal}>Hủy</button>
  <button className="btn-primary" onClick={handleSubmit}>
    {modal === 'add' ? 'Thêm' : 'Lưu'}
  </button>
</div>
```

Nút xác nhận dùng chung cho cả thêm lẫn sửa, nên tên thay đổi theo `modal`: khi thêm mới hiện chữ "Thêm", khi sửa hiện chữ "Lưu". Khi nhấn, hàm `handleSubmit` chạy — đây là hàm trung tâm quyết định dữ liệu có được gửi đi hay không.

### 5.1 — Kiểm tra dữ liệu trước khi gửi (Validation)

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
    else await thanhVienAPI.update(selected.MaTV, form);
    closeModal(); load();
  } catch (e) { setError(e.message); }
};
```

Trước khi gửi bất cứ dữ liệu nào lên server, code kiểm tra từng trường theo thứ tự ưu tiên. Đây gọi là **client-side validation** — kiểm tra ngay tại trình duyệt của người dùng, không cần đợi server phản hồi. Lợi ích là phản hồi ngay tức thì và tiết kiệm tài nguyên mạng. Mỗi kiểm tra đều kết thúc bằng `return setError(...)` — nghĩa là nếu điều kiện sai, hàm hiển thị lỗi rồi **dừng lại ngay**, không chạy xuống các dòng tiếp theo và không gọi API.

**Kiểm tra 1 — Họ tên không được rỗng:** `!form.HoTen.trim()` — `.trim()` loại bỏ khoảng trắng ở đầu và cuối trước khi kiểm tra. Nếu không có `.trim()`, người dùng gõ toàn dấu cách vẫn qua được kiểm tra.

**Kiểm tra 2 — Email không được rỗng:** Tương tự như họ tên, kiểm tra email có được nhập hay chưa trước khi kiểm tra định dạng.

**Kiểm tra 3 — Định dạng email hợp lệ bằng regex:** Biểu thức `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` có thể trông phức tạp, nhưng hãy đọc từng phần: `^` là bắt đầu chuỗi; `[^\s@]+` nghĩa là "một hoặc nhiều ký tự, không phải khoảng trắng và không phải @" — đây là phần tên người dùng trước dấu @; `@` là ký tự @ bắt buộc; `[^\s@]+` tiếp theo là tên miền (ví dụ `gmail`); `\.` là dấu chấm phân cách (phải escape vì trong regex dấu chấm có nghĩa đặc biệt); `[^\s@]+` cuối là phần đuôi tên miền (ví dụ `com`, `vn`); `$` là kết thúc chuỗi. Tóm lại, regex này kiểm tra email có đúng dạng `something@domain.tld` không. Ví dụ `nguyen@gmail.com` hợp lệ, `nguyengmail.com` hoặc `nguyen@` không hợp lệ.

**Kiểm tra 4 — Số điện thoại (nếu có nhập):** `form.SoDienThoai && !/^[0-9]{9,11}$/.test(...)` — điều kiện `form.SoDienThoai &&` có nghĩa là chỉ kiểm tra khi người dùng có nhập giá trị, vì số điện thoại là trường tùy chọn. Nếu để trống thì bỏ qua hoàn toàn. Khi có nhập, regex `/^[0-9]{9,11}$/` kiểm tra xem chuỗi có đúng từ 9 đến 11 chữ số không — số điện thoại Việt Nam thường 10 số (như `0912345678`) hoặc đôi khi 9-11 tùy định dạng.

**Kiểm tra 5 — Ngày hết hạn bắt buộc:** `!form.NgayHetHan` — một thành viên phải có ngày hết hạn thẻ. Đây là trường bắt buộc vì nó ảnh hưởng trực tiếp đến quyền mượn sách của thành viên.

### 5.2 — Gọi API gửi dữ liệu lên server

Sau khi vượt qua tất cả năm kiểm tra, code mới thực sự gửi dữ liệu:

```js
if (modal === 'add') await thanhVienAPI.create(form);
```

`await` là từ khóa quan trọng — nó khiến JavaScript tạm dừng tại dòng này và chờ server xử lý xong mới tiếp tục. Trong thời gian chờ, trình duyệt không bị đơ — người dùng vẫn có thể tương tác với các phần khác của trang. Đây là tính năng của **async/await** — xử lý bất đồng bộ theo kiểu đồng bộ cho dễ đọc code.

---

## Bước 6 — Dữ liệu đi qua tầng API

`thanhVienAPI.create(form)` được gọi. Hàm này được định nghĩa trong `frontend/src/api.js`:

```js
// frontend/src/api.js — phần thanhVienAPI

export const thanhVienAPI = {
  getAll: (params)   => api.get('/thanhvien', { params }),
  create: (data)     => api.post('/thanhvien', data),
  update: (id, data) => api.put(`/thanhvien/${id}`, data),
  delete: (id)       => api.delete(`/thanhvien/${id}`),
};
```

`thanhVienAPI` là một object tập hợp tất cả các thao tác liên quan đến thành viên. `create: (data) => api.post('/thanhvien', data)` nhận vào `data` là object `form` từ `ThanhVien.jsx`, rồi dùng axios gửi request `POST` đến đường dẫn `/thanhvien`. `api` là một instance Axios được tạo với `baseURL: '/api'`, nên thực ra gửi đến `/api/thanhvien`, rồi qua proxy chuyển tiếp đến `http://localhost:5000/api/thanhvien` — địa chỉ của backend.

### 6.1 — Request Interceptor tự động gắn token xác thực

Trước khi request thực sự rời khỏi trình duyệt, Axios chạy qua **request interceptor** đã đăng ký:

```js
// frontend/src/api.js — interceptor

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

Interceptor này giống như một trạm kiểm soát — mọi request đều đi qua đây trước khi gửi đi. Nó đọc token JWT từ `localStorage` thông qua `getStoredAuth()?.token`. Dấu `?.` là optional chaining — nếu `getStoredAuth()` trả về `null` thì biểu thức không bị lỗi mà chỉ trả về `undefined`. Nếu có token, dòng tiếp theo gắn token vào header `Authorization` theo chuẩn Bearer. Nhờ interceptor này, mọi request đều tự động mang token mà không cần lập trình viên nhớ gắn thủ công ở từng chỗ gọi API.

Request cuối cùng gửi đi trông như sau:

```
POST http://localhost:5000/api/thanhvien
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{
  "HoTen": "Nguyễn Văn A",
  "Email": "nguyenvana@gmail.com",
  "SoDienThoai": "0912345678",
  "DiaChi": "123 Lê Lợi, TP.HCM",
  "NgayHetHan": "2026-12-31",
  "TrangThai": "Hoạt động"
}
```

---

## Bước 7 — Backend nhận request

Request bay qua mạng đến server Express. File `backend/index.js` là điểm vào của toàn bộ backend:

```js
// backend/index.js

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());
app.use('/api/thanhvien', requireAuth, require('./routes/thanhvien'));
```

**`app.use(cors(...))`** — cấu hình CORS cho phép trình duyệt gửi request từ `http://localhost:3000` sang `http://localhost:5000`. Trình duyệt mặc định chặn request giữa hai địa chỉ khác nhau vì lý do bảo mật — middleware này mở khóa điều đó.

**`app.use(express.json())`** — middleware đọc body của request và chuyển từ chuỗi JSON thành object JavaScript. Nếu không có dòng này, `req.body` sẽ là `undefined` và backend không thể đọc được `HoTen`, `Email`... mà frontend gửi lên.

**`app.use('/api/thanhvien', requireAuth, require('./routes/thanhvien'))`** — dòng này khai báo rằng mọi request có đường dẫn bắt đầu bằng `/api/thanhvien` sẽ đi qua `requireAuth` trước, rồi mới vào file `routes/thanhvien.js`. `requireAuth` là middleware xác thực — không có token hợp lệ thì request bị chặn tại đây, không bao giờ đến được route xử lý.

---

## Bước 8 — Route thêm thành viên xử lý

Request hợp lệ đến file `backend/routes/thanhvien.js`, khớp với route POST:

```js
// backend/routes/thanhvien.js — dòng 52

router.post('/', async (req, res) => {
  try {
    const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('HoTen',       sql.NVarChar, HoTen)
      .input('Email',       sql.VarChar,  Email)
      .input('SoDienThoai', sql.VarChar,  SoDienThoai)
      .input('DiaChi',      sql.NVarChar, DiaChi)
      .input('NgayHetHan',  sql.Date,     NgayHetHan)
      .query(`
        INSERT INTO THANH_VIEN (HoTen, Email, SoDienThoai, DiaChi, NgayHetHan)
        VALUES (@HoTen, @Email, @SoDienThoai, @DiaChi, @NgayHetHan);
        SELECT SCOPE_IDENTITY() AS MaTV;
      `);
    res.json({ MaTV: result.recordset[0].MaTV, message: 'Thêm thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

### 8.1 — Lấy dữ liệu từ request body — chú ý TrangThai bị bỏ qua

```js
const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan } = req.body;
```

Dùng **destructuring** để lấy từng trường từ `req.body`. Hãy để ý kỹ: mặc dù frontend gửi lên cả `TrangThai: 'Hoạt động'`, nhưng backend **không destructure `TrangThai`** và cũng **không đưa `TrangThai` vào câu INSERT**. Lý do là cột `TrangThai` trong bảng `THANH_VIEN` đã được định nghĩa với giá trị mặc định `'Hoạt động'` ngay trong schema của SQL Server. Khi không cung cấp giá trị cho cột này trong lệnh INSERT, database tự động gán `'Hoạt động'`. Đây là thiết kế đúng đắn: ràng buộc nghiệp vụ "thành viên mới luôn hoạt động" được đặt tại tầng database — nơi bền vững nhất — thay vì chỉ tin tưởng vào dữ liệu từ client.

### 8.2 — Khai báo tham số SQL — chú ý các kiểu dữ liệu

```js
pool.request()
  .input('HoTen',       sql.NVarChar, HoTen)
  .input('Email',       sql.VarChar,  Email)
  .input('SoDienThoai', sql.VarChar,  SoDienThoai)
  .input('DiaChi',      sql.NVarChar, DiaChi)
  .input('NgayHetHan',  sql.Date,     NgayHetHan)
```

Thay vì ghép chuỗi trực tiếp vào SQL — cách nguy hiểm vì dễ bị tấn công **SQL Injection** — code dùng `.input()` để khai báo tham số. Mỗi `.input(tên, kiểuDữLiệu, giáTrị)` đăng ký một tham số với kiểu SQL cụ thể, thư viện `mssql` tự lo việc escape an toàn.

Các kiểu dữ liệu được chọn có lý do: `sql.NVarChar` cho `HoTen` và `DiaChi` vì đây là chuỗi Unicode cần hỗ trợ tiếng Việt đầy đủ (N = National Character); `sql.VarChar` cho `Email` và `SoDienThoai` vì đây là chuỗi ASCII thuần — email và số điện thoại không bao giờ chứa ký tự tiếng Việt, dùng `VarChar` tiết kiệm bộ nhớ hơn; `sql.Date` cho `NgayHetHan` — thư viện `mssql` tự chuyển đổi chuỗi `'2026-12-31'` từ frontend thành kiểu ngày tháng của SQL Server, đảm bảo so sánh và tính toán ngày tháng sau này chính xác.

### 8.3 — Câu lệnh SQL ghi dữ liệu vào database

```sql
INSERT INTO THANH_VIEN (HoTen, Email, SoDienThoai, DiaChi, NgayHetHan)
VALUES (@HoTen, @Email, @SoDienThoai, @DiaChi, @NgayHetHan);
SELECT SCOPE_IDENTITY() AS MaTV;
```

Lệnh `INSERT INTO THANH_VIEN` ghi một hàng mới. Các cột trong ngoặc là tên cột cần ghi — không có `TrangThai` vì để database tự gán mặc định, không có `MaTV` vì đó là khóa chính tự tăng (IDENTITY) do SQL Server tự sinh. `@HoTen`, `@Email`... là các tham số đã khai báo ở bước trên.

Ngay sau lệnh INSERT, `SELECT SCOPE_IDENTITY() AS MaTV` lấy mã ID của hàng vừa được thêm vào. `SCOPE_IDENTITY()` là hàm SQL Server trả về giá trị auto-increment được tạo ra bởi lệnh INSERT **ngay trước đó trong cùng phạm vi**, tránh nhầm lẫn với các INSERT từ các kết nối khác đang chạy đồng thời. Backend dùng ID này để trả về cho frontend — sau này frontend có thể dùng ID này để thao tác tiếp mà không cần truy vấn lại.

### 8.4 — Trả kết quả về frontend

```js
res.json({ MaTV: result.recordset[0].MaTV, message: 'Thêm thành công' });
```

`result.recordset[0]` là hàng đầu tiên (và duy nhất) trong kết quả trả về từ `SELECT SCOPE_IDENTITY()`. `.MaTV` lấy giá trị của cột được đặt tên alias là `MaTV`. `res.json(...)` gửi HTTP response với status 200 và body JSON về cho frontend.

---

## Bước 9 — Xử lý lỗi từ backend

Nếu bất kỳ bước nào xảy ra lỗi — mất kết nối database, email đã tồn tại (vi phạm unique constraint), kiểu dữ liệu sai — khối `catch` bắt lại:

```js
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

`getSqlErrorStatus(err)` quyết định mã HTTP phù hợp: 503 khi mất kết nối SQL Server, 400 khi vi phạm ràng buộc dữ liệu, 500 cho các lỗi còn lại. `getSqlErrorMessage(err)` dịch lỗi kỹ thuật sang thông báo dễ hiểu — ví dụ lỗi SQL Server mã 2627 (vi phạm unique constraint khi trùng email) được dịch thành thông báo tiếng Việt thay vì để nguyên chuỗi lỗi tiếng Anh của SQL Server.

---

## Bước 10 — Response về đến Frontend, Axios xử lý

HTTP response từ server trở về trình duyệt. Axios bắt và chạy qua **response interceptor**:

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

**Khi thành công** — hàm `res => res.data` chạy. Thay vì trả về toàn bộ object Axios, interceptor chỉ lấy phần `res.data` — tức là đúng JSON mà server gửi về: `{ MaTV: 15, message: 'Thêm thành công' }`. Nhờ đó code ở `ThanhVien.jsx` nhận được kết quả gọn gàng.

**Khi thất bại** — interceptor phân biệt hai tình huống: không nhận được phản hồi gì từ server thì báo lỗi kết nối; có phản hồi nhưng với mã lỗi thì đọc trường `error` trong body JSON mà backend luôn trả về. Trường hợp đặc biệt: lỗi 401 kích hoạt `auth-expired`, xóa token và đẩy người dùng về trang đăng nhập.

---

## Bước 11 — Quay lại handleSubmit, đóng modal và làm mới danh sách

```js
// frontend/src/pages/ThanhVien.jsx — cuối handleSubmit

try {
  if (modal === 'add') await thanhVienAPI.create(form); // ✅ server xác nhận thành công
  else await thanhVienAPI.update(selected.MaTV, form);
  closeModal(); // đóng modal
  load();       // tải lại danh sách
} catch (e) {
  setError(e.message); // hiện lỗi trong modal
}
```

`await thanhVienAPI.create(form)` đã resolve thành công. Code tiếp tục chạy xuống: `closeModal()` set `modal` về `null` và xóa lỗi — React phát hiện state thay đổi, render lại, điều kiện `{modal && <Modal...>}` trở thành `false`, modal biến mất khỏi màn hình. Sau đó `load()` gọi lại hàm tải danh sách thành viên. Lần này server trả về danh sách đã bao gồm thành viên vừa thêm. Câu query trong backend sắp xếp theo `ORDER BY MaTV DESC` nên thành viên mới nhất luôn hiện ở đầu bảng. State `data` được cập nhật, React render lại bảng — người dùng thấy thành viên mới xuất hiện ngay mà không cần reload trang.

---

## Tóm tắt toàn bộ luồng

```
[1] Trang mở → useEffect chạy load() tải danh sách thành viên
        ↓
[2] Nhấn "+ Thêm thành viên" → openAdd(): setForm(initForm), setModal('add'), setError('')
        ↓
[3] React render Modal với tiêu đề "Thêm thành viên"
        TrangThai KHÔNG hiển thị (chỉ hiện khi modal === 'edit')
        ↓
[4] Gõ từng trường → onChange cập nhật state form bằng spread operator
        ↓
[5] Nhấn "Thêm" → handleSubmit() chạy 5 kiểm tra client-side:
        · HoTen.trim() không rỗng
        · Email.trim() không rỗng
        · Email khớp regex /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        · SoDienThoai (nếu có) khớp /^[0-9]{9,11}$/
        · NgayHetHan không rỗng
        ↓ (nếu sai → setError → dừng, hiện lỗi trong modal)
        ↓ (nếu đúng → tiếp tục)
[6] thanhVienAPI.create(form) → api.post('/thanhvien', data)  [api.js]
        ↓
[7] Request interceptor gắn Authorization: Bearer <token>  [api.js]
        ↓
[8] HTTP POST /api/thanhvien bay đến Express server
        ↓
[9] express.json() đọc body JSON  [index.js]
        ↓
[10] requireAuth kiểm tra chữ ký + hạn token  [auth.js]
        ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
        ↓ (nếu đúng → next())
[11] router.post('/') destructure 5 trường (KHÔNG lấy TrangThai)  [routes/thanhvien.js]
        ↓
[12] getPool() lấy connection pool SQL Server  [db.js]
        ↓
[13] pool.request().input(...) khai báo 5 tham số với kiểu SQL
        NVarChar cho HoTen/DiaChi, VarChar cho Email/SoDienThoai, Date cho NgayHetHan
        ↓
[14] INSERT INTO THANH_VIEN (...5 cột...) VALUES (...)
        TrangThai tự gán 'Hoạt động' từ DEFAULT trong database  [SQL Server]
        ↓
[15] SELECT SCOPE_IDENTITY() AS MaTV — lấy ID vừa tạo
        ↓
[16] res.json({ MaTV, message: 'Thêm thành công' }) — HTTP 200
        ↓
[17] Response interceptor unwrap res.data  [api.js]
        ↓ (nếu lỗi → đọc error từ server, reject Promise → catch → setError)
        ↓ (nếu thành công → trả data)
[18] closeModal() ẩn form  [ThanhVien.jsx]
        ↓
[19] load() gọi GET /api/thanhvien tải danh sách mới
        ↓
[20] setData(res.data) → React render lại bảng
        ↓
[21] Thành viên mới xuất hiện đầu bảng ✅
```

---

## Dòng code cốt lõi của chức năng

Dòng code quan trọng nhất thể hiện việc thêm thành viên vào cơ sở dữ liệu nằm trong `backend/routes/thanhvien.js`:

```sql
INSERT INTO THANH_VIEN (HoTen, Email, SoDienThoai, DiaChi, NgayHetHan)
VALUES (@HoTen, @Email, @SoDienThoai, @DiaChi, @NgayHetHan);
SELECT SCOPE_IDENTITY() AS MaTV;
```

Đây là điểm cuối của toàn bộ hành trình. Mọi thứ từ thao tác người dùng trên giao diện, qua validation, qua state React, qua Axios, qua Express, qua middleware xác thực, cuối cùng đều hội tụ về hai dòng SQL này — nơi dữ liệu được ghi thành một hàng mới trong bảng `THANH_VIEN` của SQL Server, với `TrangThai` được tự động gán `'Hoạt động'` bởi ràng buộc mặc định của database.
