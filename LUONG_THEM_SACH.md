# Bài trình bày luồng hoạt động chức năng thêm sách

Chức năng thêm sách trong dự án bắt đầu từ phía giao diện React, cụ thể là file `frontend/src/pages/Sach.jsx`. Đây là trang quản lý sách — nơi hiển thị toàn bộ danh sách sách hiện có trong hệ thống, đồng thời là nơi người dùng thao tác để thêm một cuốn sách mới. Để hiểu được chức năng này hoạt động như thế nào, chúng ta cần đi theo đúng thứ tự mà máy tính thực hiện, từ lúc trang web mở ra cho đến khi sách mới xuất hiện trên bảng.

---

## Bước 1 — Trang quản lý sách mở ra, dữ liệu được chuẩn bị sẵn

Ngay từ khi component `Sach` được render lần đầu tiên, chương trình bắt đầu chuẩn bị dữ liệu ở hậu trường mà không cần đợi người dùng làm gì. Điều này được thực hiện thông qua hai khối `useEffect` — một cơ chế của React cho phép chạy code sau khi giao diện được vẽ lên màn hình.

Trước tiên, ngay đầu file `Sach.jsx`, chương trình khai báo một object tên là `initForm` ở dòng 5:

```js
const initForm = {
  TenSach: '',
  TacGia: '',
  NhaXuatBan: '',
  NamXuatBan: '',
  MaTheLoai: '',
  SoLuong: 1,
  GiaTri: ''
};
```

Object này đóng vai trò là bản mẫu của form thêm sách khi còn trống. Tất cả các trường chữ để rỗng, riêng `SoLuong` được đặt mặc định là `1` — nghĩa là nếu người dùng không chỉnh, hệ thống hiểu là nhập vào một cuốn. `initForm` được khai báo **bên ngoài** component chứ không phải bên trong, vì đây là giá trị hằng — không bao giờ thay đổi — nên không cần React theo dõi lại mỗi lần render.

Bên trong component `Sach`, chương trình khai báo nhiều biến state để quản lý trạng thái của trang. Trong số đó có ba state đặc biệt quan trọng với chức năng thêm sách:

- `form` — lưu toàn bộ dữ liệu người dùng đang nhập trong form, được khởi tạo bằng `useState(initForm)` tức là ban đầu form rỗng.
- `modal` — lưu trạng thái của cửa sổ popup (gọi là modal): `null` nghĩa là đang đóng, `'add'` nghĩa là đang mở để thêm sách, `'edit'` nghĩa là đang mở để sửa sách.
- `theLoai` — lưu danh sách thể loại sách dùng để điền vào dropdown trong form.

**Tải danh sách sách đang có:**

```js
// frontend/src/pages/Sach.jsx — dòng 19 đến 36

const load = useCallback(async () => {
  setLoading(true);
  try {
    const res = await sachAPI.getAll({ page, limit: LIMIT });
    setSach(res.data);
    setTotal(res.total);
    setError('');
  } catch (e) {
    setError(e.message);
  } finally {
    setLoading(false);
  }
}, [page, isAuthenticated]);

useEffect(() => { load(); }, [load]);
```

Hàm `load` được bọc trong `useCallback` để React không tạo ra một hàm mới mỗi lần render — chỉ tạo lại khi `page` hoặc `isAuthenticated` thay đổi. Nếu không làm vậy, `useEffect` bên dưới sẽ gọi `load()` liên tục không ngừng. `setLoading(true)` bật trạng thái loading để hiển thị chữ "Đang tải…" trên bảng trong khi chờ server. Sau khi nhận được dữ liệu, `setSach(res.data)` lưu mảng sách vào state và `setTotal(res.total)` lưu tổng số sách để tính phân trang. Từ khóa `finally` đảm bảo `setLoading(false)` luôn được gọi dù thành công hay lỗi — tránh màn hình bị kẹt ở trạng thái loading mãi mãi.

**Tải danh sách thể loại:**

```js
// frontend/src/pages/Sach.jsx — dòng 38 đến 47

useEffect(() => {
  if (!isAuthenticated) {
    setTheLoai([]);
    return;
  }
  theLoaiAPI.getAll()
    .then(setTheLoai)
    .catch(e => setError(e.message));
}, [isAuthenticated]);
```

Song song với việc tải danh sách sách, `useEffect` thứ hai tải danh sách thể loại — dữ liệu cần thiết để điền vào dropdown "Thể loại" bên trong form. Lý do tải sẵn từ đầu thay vì đợi người dùng mở form mới tải là để khi form mở ra, dropdown đã có dữ liệu ngay lập tức, không cần chờ thêm. `.then(setTheLoai)` là cách viết tắt — thay vì viết `.then(data => setTheLoai(data))`, ta có thể truyền hàm `setTheLoai` trực tiếp vì nó nhận đúng một tham số.

---

## Bước 2 — Người dùng nhấn nút "+ Thêm sách"

Trên giao diện trang quản lý sách, nút thêm sách nằm ở dòng 96 trong `Sach.jsx`:

```jsx
{isAuthenticated && (
  <button className="btn-primary" onClick={openAdd}>+ Thêm sách</button>
)}
```

Nút này chỉ hiển thị khi `isAuthenticated` là `true` — tức là người dùng đã đăng nhập. Nếu chưa đăng nhập mà vào trang sách, nút sẽ ẩn hoàn toàn. Đây là lớp bảo vệ đầu tiên ở giao diện.

Khi người dùng nhấn nút, React gọi hàm `openAdd`:

```js
// frontend/src/pages/Sach.jsx — dòng 49

const openAdd = () => {
  setForm(initForm);  // (1) reset form về trạng thái trống
  setModal('add');    // (2) bật modal ở chế độ thêm mới
  setError('');       // (3) xóa thông báo lỗi cũ nếu có
};
```

Ba việc diễn ra theo thứ tự trong cùng một lần nhấn:

**(1)** `setForm(initForm)` — reset toàn bộ dữ liệu form về giá trị mặc định. Điều này rất quan trọng vì `form` là state dùng chung cho cả thêm lẫn sửa sách. Nếu trước đó người dùng vừa sửa một cuốn sách, state `form` vẫn còn thông tin của cuốn đó. Gọi `setForm(initForm)` đảm bảo form thêm mới luôn bắt đầu sạch.

**(2)** `setModal('add')` — cập nhật state `modal` từ `null` thành chuỗi `'add'`. Ngay khi state này thay đổi, React tự động render lại component và điều kiện hiển thị modal ở dòng 151 trở thành `true`, form thêm sách bật lên trên màn hình.

**(3)** `setError('')` — xóa bất kỳ thông báo lỗi nào đang hiển thị. Ví dụ nếu trước đó người dùng tải trang bị lỗi kết nối, thông báo lỗi đó sẽ được dọn sạch trước khi form mở ra.

---

## Bước 3 — Modal form hiện ra trên màn hình

Sau khi `modal` được set thành `'add'`, React render lại phần JSX từ dòng 151 của `Sach.jsx`:

```jsx
{isAuthenticated && modal && (
  <Modal
    title={modal === 'add' ? 'Thêm sách mới' : 'Chỉnh sửa sách'}
    onClose={closeModal}
  >
    {error && <div className="error-message">{error}</div>}
    ...các input...
  </Modal>
)}
```

Điều kiện `modal && (...)` đảm bảo Modal chỉ được tạo ra trong DOM khi `modal` không phải `null`. Biểu thức ba ngôi `modal === 'add' ? 'Thêm sách mới' : 'Chỉnh sửa sách'` quyết định tiêu đề của modal — cùng một đoạn code nhưng hiển thị khác nhau tùy theo ngữ cảnh thêm mới hay sửa. Dòng `{error && <div className="error-message">{error}</div>}` có nghĩa là thông báo lỗi chỉ hiển thị khi `error` không rỗng — nếu `error = ''` thì không render gì cả.

Component `Modal` nhận `onClose={closeModal}` để biết phải làm gì khi người dùng đóng:

```js
// frontend/src/pages/Sach.jsx — dòng 64

const closeModal = () => {
  setModal(null);  // ẩn modal
  setError('');    // xóa lỗi để không hiện ra ngoài trang
};
```

Bên trong `Modal.jsx`, component được thiết kế cho phép đóng theo hai cách: nhấn nút X hoặc click vào phần nền tối bên ngoài:

```js
// frontend/src/components/Modal.jsx

export default function Modal({ title, onClose, children }) {
  return (
    <div
      className="modal-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="modal">
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
```

Phần `onClick={e => e.target === e.currentTarget && onClose()}` trên `modal-overlay` kiểm tra điều kiện trước khi đóng. `e.target` là phần tử người dùng thực sự click vào, `e.currentTarget` là phần tử đang gắn event (tức là `modal-overlay`). Nếu hai cái bằng nhau nghĩa là người dùng click đúng vào nền tối chứ không phải vào nội dung bên trong — lúc đó mới đóng modal. Nếu không có kiểm tra này, click vào bất kỳ chỗ nào trong modal (kể cả nhập liệu) cũng làm modal đóng lại.

---

## Bước 4 — Người dùng điền thông tin vào form

Mỗi ô nhập liệu trong form là một **controlled input** — khái niệm quan trọng trong React. Điều này có nghĩa là giá trị hiển thị trong ô input luôn phản ánh chính xác state `form`, không phải giá trị DOM độc lập. Khi state thay đổi, React cập nhật ô input; khi người dùng gõ, code cập nhật lại state.

**Trường tên sách:**

```jsx
<Field label="Tên sách *">
  <input
    className="form-input"
    value={form.TenSach}
    onChange={e => setForm({ ...form, TenSach: e.target.value })}
  />
</Field>
```

`value={form.TenSach}` nối ô input với state — React kiểm soát hoàn toàn những gì hiển thị. Mỗi lần người dùng gõ một ký tự, sự kiện `onChange` kích hoạt và chạy `setForm({ ...form, TenSach: e.target.value })`. Dấu `...form` là **spread operator** — sao chép toàn bộ các trường đang có trong `form` (TacGia, NhaXuatBan, MaTheLoai...) sang object mới, sau đó chỉ ghi đè riêng `TenSach` bằng giá trị người dùng vừa gõ. Cách này đảm bảo khi cập nhật một trường, các trường khác không bị xóa.

Tương tự với các trường còn lại: `TacGia`, `NhaXuatBan`, `NamXuatBan`, `SoLuong`, `GiaTri` — tất cả hoạt động theo cùng nguyên lý.

**Dropdown thể loại:**

```jsx
<Field label="Thể loại *">
  <select
    className="form-input"
    value={form.MaTheLoai}
    onChange={e => setForm({ ...form, MaTheLoai: e.target.value })}
  >
    <option value="">-- Chọn thể loại --</option>
    {theLoai.map(tl => (
      <option key={tl.MaTheLoai} value={tl.MaTheLoai}>
        {tl.TenTheLoai}
      </option>
    ))}
  </select>
</Field>
```

`theLoai.map(...)` duyệt qua mảng thể loại đã tải sẵn từ bước 1, tạo ra từng `<option>`. Người dùng nhìn thấy tên thể loại (`tl.TenTheLoai`) nhưng giá trị thực sự được lưu vào `form.MaTheLoai` là mã số (`tl.MaTheLoai`). Mã số này là khóa ngoại — backend sẽ dùng nó để liên kết sách với thể loại trong database. `key={tl.MaTheLoai}` là bắt buộc trong React khi render danh sách — giúp React phân biệt từng phần tử để cập nhật hiệu quả hơn.

---

## Bước 5 — Người dùng nhấn nút "Thêm sách"

```jsx
<button className="btn-primary" onClick={handleSubmit}>
  {modal === 'add' ? 'Thêm sách' : 'Lưu thay đổi'}
</button>
```

Nút này dùng chung cho cả thêm lẫn sửa, nên tên nút thay đổi theo `modal`. Khi nhấn, hàm `handleSubmit` chạy — đây là hàm trung tâm quyết định dữ liệu có được gửi đi hay không.

### 5.1 — Kiểm tra dữ liệu trước khi gửi (Validation)

```js
// frontend/src/pages/Sach.jsx — dòng 66 đến 79

const handleSubmit = async () => {
  if (!form.TenSach.trim())
    return setError('Vui lòng nhập tên sách.');

  if (!form.TacGia.trim())
    return setError('Vui lòng nhập tác giả.');

  if (!form.MaTheLoai)
    return setError('Vui lòng chọn thể loại.');

  if (!form.SoLuong || Number(form.SoLuong) < 1)
    return setError('Số lượng phải ít nhất là 1.');

  if (form.NamXuatBan !== '' &&
      (Number(form.NamXuatBan) < 1000 || Number(form.NamXuatBan) > new Date().getFullYear()))
    return setError(`Năm xuất bản phải từ 1000 đến ${new Date().getFullYear()}.`);

  if (form.GiaTri !== '' && Number(form.GiaTri) < 0)
    return setError('Giá trị không được âm.');

  // --- qua hết kiểm tra mới gửi lên server ---
  try {
    if (modal === 'add') await sachAPI.create(form);
    else await sachAPI.update(selected.MaSach, form);
    closeModal();
    load();
  } catch (e) {
    setError(e.message);
  }
};
```

Trước khi gửi bất cứ dữ liệu nào lên server, code kiểm tra từng trường theo thứ tự ưu tiên. Đây gọi là **client-side validation** — kiểm tra ngay tại trình duyệt của người dùng, không cần đợi server phản hồi. Lợi ích là phản hồi ngay tức thì và tiết kiệm tài nguyên mạng.

Mỗi kiểm tra đều kết thúc bằng `return setError(...)` — nghĩa là nếu điều kiện sai, hàm hiển thị lỗi rồi **dừng lại ngay**, không chạy xuống các dòng tiếp theo và không gọi API.

- `.trim()` loại bỏ khoảng trắng ở đầu và cuối chuỗi trước khi kiểm tra rỗng không. Nếu không có `.trim()`, người dùng gõ toàn dấu cách vẫn qua được kiểm tra.
- `Number(form.SoLuong) < 1` chuyển chuỗi từ input thành số rồi so sánh. Input HTML luôn trả về chuỗi kể cả khi type là `number`, nên phải chuyển đổi thủ công.
- `form.NamXuatBan !== ''` — năm xuất bản là trường tùy chọn, nên chỉ kiểm tra khi người dùng có nhập giá trị. Nếu để trống thì bỏ qua.
- `new Date().getFullYear()` lấy năm hiện tại động, không hardcode — năm sau chạy vẫn đúng.

### 5.2 — Gọi API gửi dữ liệu lên server

Sau khi vượt qua tất cả sáu kiểm tra, code mới thực sự gửi dữ liệu:

```js
if (modal === 'add') await 

```

`await` là từ khóa quan trọng — nó khiến JavaScript tạm dừng tại dòng này và chờ server xử lý xong mới tiếp tục. Trong thời gian chờ, trình duyệt không bị đơ — người dùng vẫn có thể tương tác với các phần khác của trang. Đây là tính năng của **async/await** — xử lý bất đồng bộ theo kiểu đồng bộ cho dễ đọc code.

---

## Bước 6 — Dữ liệu đi qua tầng API

`sachAPI.create(form)` được gọi. Hàm này được định nghĩa trong `frontend/src/api.js`:

```js
// frontend/src/api.js — dòng 51 đến 57

export const sachAPI = {
  getAll:  (params)     => api.get('/sach', { params }),
  getById: (id)         => api.get(`/sach/${id}`),
  create:  (data)       => api.post('/sach', data),
  update:  (id, data)   => api.put(`/sach/${id}`, data),
  delete:  (id)         => api.delete(`/sach/${id}`),
};
```

`sachAPI` là một object tập hợp tất cả các thao tác liên quan đến sách. Mỗi hàm tương ứng với một HTTP method: `get` để đọc, `post` để tạo mới, `put` để cập nhật, `delete` để xóa. Cách tổ chức này giúp code ở các trang như `Sach.jsx` gọi API gọn gàng mà không cần quan tâm đến chi tiết HTTP.

`create: (data) => api.post('/sach', data)` nhận vào `data` là object `form` từ `Sach.jsx`, rồi dùng axios gửi request `POST` đến đường dẫn `/sach`.

`api` là một instance Axios được tạo ở đầu file:

```js
// frontend/src/api.js — dòng 3

const api = axios.create({ baseURL: '/api' });
```

`baseURL: '/api'` là tiền tố tự động gắn vào mọi request — vì vậy `api.post('/sach', data)` thực ra gửi đến `/api/sach`. Do React dev server có cấu hình proxy trong `package.json` (`"proxy": "http://localhost:5000"`), request `/api/sach` từ trình duyệt sẽ tự động được chuyển tiếp đến `http://localhost:5000/api/sach` — địa chỉ của backend.

### 6.1 — Request Interceptor tự động gắn token xác thực

Trước khi request thực sự rời khỏi trình duyệt, Axios chạy qua **request interceptor** đã đăng ký:

```js
// frontend/src/api.js — dòng 22 đến 26

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

Interceptor này giống như một trạm kiểm soát — mọi request đều đi qua đây trước khi gửi đi. Nó đọc token JWT từ `localStorage` thông qua `getStoredAuth()?.token`. Dấu `?.` là optional chaining — nếu `getStoredAuth()` trả về `null` thì biểu thức không bị lỗi mà chỉ trả về `undefined`. Nếu có token, dòng tiếp theo gắn token vào header `Authorization` theo chuẩn Bearer: `Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...`. Nhờ interceptor này, mọi request đều tự động mang token mà không cần lập trình viên nhớ gắn thủ công.

Request cuối cùng gửi đi trông như sau:

```
POST http://localhost:5000/api/sach
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{
  "TenSach": "Lập trình Node.js từ cơ bản",
  "TacGia": "Nguyễn Văn A",
  "NhaXuatBan": "NXB Trẻ",
  "NamXuatBan": "2023",
  "MaTheLoai": "2",
  "SoLuong": "5",
  "GiaTri": "120000"
}
```

---

## Bước 7 — Backend nhận request

Request bay qua mạng đến server Express. File `backend/index.js` là điểm vào của toàn bộ backend:

```js
// backend/index.js — dòng 10 đến 18

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

app.use('/api/auth',      require('./routes/auth'));
app.use('/api/sach',      requireAuth, require('./routes/sach'));
app.use('/api/thanhvien', requireAuth, require('./routes/thanhvien'));
app.use('/api/muon',      requireAuth, require('./routes/muon'));
app.use('/api/theloai',   requireAuth, require('./routes/theloai'));
```

**`app.use(cors(...))`** — cấu hình CORS (Cross-Origin Resource Sharing), cho phép trình duyệt gửi request từ `http://localhost:3000` (frontend) sang `http://localhost:5000` (backend). Trình duyệt mặc định chặn request giữa hai địa chỉ khác nhau vì lý do bảo mật — middleware này mở khóa điều đó.

**`app.use(express.json())`** — middleware đọc body của request và chuyển từ chuỗi JSON thành object JavaScript. Nếu không có dòng này, `req.body` sẽ là `undefined` và backend không thể đọc được dữ liệu `TenSach`, `TacGia`... mà frontend gửi lên.

**`app.use('/api/sach', requireAuth, require('./routes/sach'))`** — dòng này khai báo rằng mọi request có đường dẫn bắt đầu bằng `/api/sach` sẽ đi qua `requireAuth` trước, rồi mới vào file `routes/sach.js`. `requireAuth` là middleware xác thực — không có token hợp lệ thì request bị chặn tại đây, không bao giờ đến được route xử lý.

### 7.1 — Middleware requireAuth kiểm tra token

```js
// backend/auth.js — dòng 73 đến 84

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user   = verifyToken(token);

  if (!user) {
    return res.status(401).json({ error: 'Bạn cần đăng nhập để sử dụng chức năng này' });
  }

  req.user = user;
  next();
};
```

Middleware đọc header `Authorization` từ request, cắt bỏ 7 ký tự đầu `'Bearer '` bằng `.slice(7)` để lấy chuỗi token thuần túy, sau đó gọi `verifyToken(token)` để xác thực.

```js
// backend/auth.js — dòng 55 đến 71

const verifyToken = (token) => {
  try {
    const parts = token?.split('.');
    if (parts?.length !== 3) return null;

    const [header, payload, signature] = parts;
    const unsigned = `${header}.${payload}`;
    if (sign(unsigned) !== signature) return null;

    const data = JSON.parse(decodeBase64url(payload));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;

    return data;
  } catch {
    return null;
  }
};
```

Hàm `verifyToken` kiểm tra ba điều theo thứ tự:

**Kiểm tra định dạng** — JWT có cấu trúc gồm đúng 3 phần phân cách bằng dấu chấm: `header.payload.signature`. Nếu token bị cắt bớt, giả mạo hay không đúng định dạng, ngay bước này đã trả về `null`.

**Kiểm tra chữ ký** — Phần `signature` của JWT được tạo ra bằng cách ký `header.payload` bằng `AUTH_SECRET` — một chuỗi bí mật chỉ server biết. `sign(unsigned)` tính lại chữ ký từ `header.payload` và so sánh với chữ ký trong token. Nếu ai đó sửa nội dung payload (ví dụ tự nâng quyền admin), chữ ký sẽ không khớp và bị từ chối.

**Kiểm tra hết hạn** — `data.exp` là thời điểm token hết hạn (tính bằng giây từ epoch). So sánh với `Date.now() / 1000` (thời điểm hiện tại). Nếu token đã quá hạn 24 giờ, trả về `null`.

Nếu cả ba kiểm tra đều qua, thông tin người dùng từ token (mã tài khoản, email, tên, vai trò) được gắn vào `req.user` và `next()` được gọi để chuyển tiếp request xuống route xử lý bên dưới.

---

## Bước 8 — Route thêm sách xử lý

Request hợp lệ đến file `backend/routes/sach.js`, khớp với route:

```js
// backend/routes/sach.js — dòng 85 đến 106

router.post('/', async (req, res) => {
  try {
    const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;

    const pool = await getPool();

    const result = await pool.request()
      .input('TenSach',    sql.NVarChar,      TenSach)
      .input('TacGia',     sql.NVarChar,      TacGia)
      .input('NhaXuatBan', sql.NVarChar,      NhaXuatBan)
      .input('NamXuatBan', sql.Int,           NamXuatBan)
      .input('MaTheLoai',  sql.Int,           MaTheLoai)
      .input('SoLuong',    sql.Int,           SoLuong)
      .input('GiaTri',     sql.Decimal(12,0), GiaTri)
      .query(`
        INSERT INTO SACH (TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, SoLuongConLai, GiaTri)
        VALUES (@TenSach, @TacGia, @NhaXuatBan, @NamXuatBan, @MaTheLoai, @SoLuong, @SoLuong, @GiaTri);
        SELECT SCOPE_IDENTITY() AS MaSach;
      `);

    res.json({ MaSach: result.recordset[0].MaSach, message: 'Thêm sách thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

### 8.1 — Lấy dữ liệu từ request body

```js
const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;
```

Dùng **destructuring** để lấy từng trường từ `req.body` — chính là object JSON mà frontend gửi lên. `form.TenSach` ở frontend trở thành `req.body.TenSach` ở backend, rồi được gán vào biến `TenSach`. Destructuring giúp code gọn hơn so với viết `const TenSach = req.body.TenSach; const TacGia = req.body.TacGia;...` từng dòng.

### 8.2 — Lấy kết nối cơ sở dữ liệu

```js
const pool = await getPool();
```

`getPool()` được định nghĩa trong `backend/db.js`:

```js
// backend/db.js — dòng 65 đến 71

let pool;

const getPool = async () => {
  if (!pool) {
    pool = await sql.connect(config);
    console.log('✅ Kết nối SQL Server thành công!');
  }
  return pool;
};
```

Biến `pool` được khai báo ở phạm vi module — tồn tại suốt vòng đời của server. Lần đầu tiên `getPool()` được gọi, `pool` là `undefined` nên code kết nối tới SQL Server bằng `sql.connect(config)`. Từ lần thứ hai trở đi, `pool` đã có giá trị nên trả về ngay mà không kết nối lại. Kỹ thuật này gọi là **lazy initialization with singleton** — chỉ tạo kết nối một lần, tái sử dụng mãi mãi, giúp tránh tốn thời gian mở kết nối mới cho mỗi request.

### 8.3 — Khai báo tham số SQL (Parameterized Query)

```js
pool.request()
  .input('TenSach',    sql.NVarChar,      TenSach)
  .input('TacGia',     sql.NVarChar,      TacGia)
  .input('MaTheLoai',  sql.Int,           MaTheLoai)
  .input('SoLuong',    sql.Int,           SoLuong)
  .input('GiaTri',     sql.Decimal(12,0), GiaTri)
```

Thay vì ghép chuỗi trực tiếp vào SQL như `"INSERT INTO SACH VALUES ('" + TenSach + "', ...)"` — cách này cực kỳ nguy hiểm vì dễ bị tấn công **SQL Injection** (ví dụ người dùng nhập tên sách là `'; DROP TABLE SACH; --` sẽ xóa toàn bộ bảng sách) — code dùng `.input()` để khai báo tham số. Mỗi `.input(tên, kiểuDữLiệu, giáTrị)` đăng ký một tham số với kiểu SQL cụ thể. Thư viện `mssql` tự lo việc escape và truyền giá trị an toàn.

Kiểu dữ liệu được khai báo rõ ràng theo cột trong database:
- `sql.NVarChar` — chuỗi Unicode hỗ trợ tiếng Việt đầy đủ.
- `sql.Int` — số nguyên cho mã thể loại và số lượng.
- `sql.Decimal(12, 0)` — số thập phân với tối đa 12 chữ số và 0 số sau dấu phẩy, dùng cho giá tiền lớn.

### 8.4 — Câu lệnh SQL ghi dữ liệu vào database

```sql
INSERT INTO SACH (TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, SoLuongConLai, GiaTri)
VALUES (@TenSach, @TacGia, @NhaXuatBan, @NamXuatBan, @MaTheLoai, @SoLuong, @SoLuong, @GiaTri);
SELECT SCOPE_IDENTITY() AS MaSach;
```

Lệnh `INSERT INTO SACH` ghi một hàng mới vào bảng `SACH`. Các cột trong ngoặc đầu là tên cột cần ghi, còn `@TenSach`, `@TacGia`... là các tham số đã khai báo ở bước trên.

Đáng chú ý là cột `SoLuongConLai` — cột này không có trong form người dùng nhập nhưng vẫn được ghi. Giá trị của nó được gán bằng `@SoLuong` (giống số lượng tổng). Lý do là sách vừa nhập vào kho, chưa ai mượn, nên số lượng còn lại phải bằng tổng số lượng ban đầu. Hai cột này sẽ tách ra khi có người mượn: `SoLuong` giữ nguyên, `SoLuongConLai` giảm dần.

Ngay sau lệnh INSERT, `SELECT SCOPE_IDENTITY() AS MaSach` lấy mã ID (`MaSach`) của hàng vừa được thêm vào. `SCOPE_IDENTITY()` là hàm SQL Server trả về giá trị auto-increment được tạo ra bởi lệnh INSERT **ngay trước đó trong cùng phạm vi**, tránh nhầm lẫn với các INSERT từ các kết nối khác đang chạy đồng thời.

### 8.5 — Trả kết quả về frontend

```js
res.json({ MaSach: result.recordset[0].MaSach, message: 'Thêm sách thành công' });
```

`result.recordset[0]` là hàng đầu tiên (và duy nhất) trong kết quả trả về từ `SELECT SCOPE_IDENTITY()`. `.MaSach` lấy giá trị của cột được đặt tên alias là `MaSach`. `res.json(...)` gửi HTTP response với status 200 và body JSON về cho frontend.

---

## Bước 9 — Xử lý lỗi từ backend

Nếu bất kỳ bước nào từ 8.1 đến 8.5 xảy ra lỗi — mất kết nối database, `MaTheLoai` không tồn tại trong bảng `THE_LOAI`, kiểu dữ liệu sai — khối `catch` bắt lại:

```js
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

`getSqlErrorStatus(err)` quyết định mã HTTP phù hợp: 503 khi mất kết nối SQL Server, 500 cho các lỗi còn lại. `getSqlErrorMessage(err)` dịch lỗi kỹ thuật sang tiếng Việt dễ hiểu — ví dụ lỗi SQL Server mã 2627 (vi phạm unique constraint khi trùng dữ liệu) được dịch thành "Dữ liệu đã tồn tại, không thể thêm trùng lặp." thay vì để nguyên thông báo tiếng Anh của SQL Server.

---

## Bước 10 — Response về đến Frontend, Axios xử lý

HTTP response từ server trở về trình duyệt. Axios bắt và chạy qua **response interceptor**:

```js
// frontend/src/api.js — dòng 29 đến 44

api.interceptors.response.use(
  res => res.data,
  err => {
    let msg;
    if (!err.response) {
      msg = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.';
    } else {
      msg = err.response.data?.error || 'Có lỗi xảy ra, vui lòng thử lại.';
    }
    if (err.response?.status === 401 && !err.config?.url?.startsWith('/auth')) {
      clearAuth();
      window.dispatchEvent(new Event('auth-expired'));
    }
    return Promise.reject(new Error(msg));
  }
);
```

**Khi thành công** — hàm `res => res.data` chạy. Thay vì trả về toàn bộ object Axios `{ data: {...}, status: 200, headers: {...}, config: {...} }`, interceptor chỉ lấy phần `res.data` — tức là đúng JSON mà server gửi về: `{ MaSach: 42, message: 'Thêm sách thành công' }`. Nhờ đó code ở `Sach.jsx` nhận được kết quả gọn gàng, không cần viết `.data` thêm một lần nữa.

**Khi thất bại** — interceptor phân biệt hai tình huống:
- `!err.response` — không nhận được phản hồi gì từ server, khả năng server đang tắt hoặc mất mạng, báo lỗi kết nối bằng tiếng Việt.
- Có `err.response` — server đã phản hồi nhưng với mã lỗi (400, 401, 500...), đọc trường `error` trong body JSON mà backend luôn trả về.

Trường hợp đặc biệt: nếu nhận được lỗi 401 (token hết hạn hoặc không hợp lệ) từ bất kỳ request nào ngoài đăng nhập, interceptor xóa token khỏi localStorage bằng `clearAuth()` và kích hoạt sự kiện tùy chỉnh `auth-expired`. `App.jsx` lắng nghe sự kiện này và tự động đẩy người dùng về trang đăng nhập — người dùng không cần thao tác gì thêm.

---

## Bước 11 — Quay lại handleSubmit, đóng modal và làm mới danh sách

```js
// frontend/src/pages/Sach.jsx — dòng 74 đến 79

try {
  if (modal === 'add') await sachAPI.create(form); // ✅ server đã xác nhận thành công
  else await sachAPI.update(selected.MaSach, form);
  closeModal(); // đóng modal
  load();       // tải lại danh sách
} catch (e) {
  setError(e.message); // hiện lỗi trong modal
}
```

`await sachAPI.create(form)` đã resolve thành công — không có lỗi nào bị throw. Code tiếp tục chạy xuống:

**`closeModal()`** — set `modal` về `null` và xóa lỗi. React phát hiện state thay đổi, render lại, điều kiện `{modal && <Modal...>}` trở thành `false`, modal biến mất khỏi màn hình.

**`load()`** — gọi lại hàm tải danh sách sách từ bước 1. Lần này server trả về danh sách đã bao gồm cuốn sách vừa thêm. Câu query trong backend sắp xếp theo `ORDER BY MaSach DESC` nên sách mới nhất luôn hiện ở đầu bảng. State `sach` được cập nhật, React render lại bảng — người dùng thấy cuốn sách mới xuất hiện ngay mà không cần reload trang.

---

## Bước 12 — Kết quả hiển thị, chức năng hoàn tất

Toàn bộ vòng đời của chức năng thêm sách kết thúc. Từ góc nhìn người dùng, mọi thứ diễn ra rất nhanh:

- Nhấn "+ Thêm sách" → form hiện ngay (không cần mạng vì chỉ là đổi state).
- Điền thông tin → mỗi ký tự cập nhật tức thì (controlled input).
- Điền sai hoặc thiếu → thông báo lỗi đỏ hiện trong modal ngay lập tức (validation client).
- Điền đúng, nhấn "Thêm sách" → modal đóng, sách mới xuất hiện đầu bảng.

---

## Tóm tắt toàn bộ luồng

```
[1] Trang mở → useEffect tải danh sách sách + thể loại từ server
        ↓
[2] Nhấn "+ Thêm sách" → openAdd(): reset form, setModal('add'), xóa lỗi
        ↓
[3] React render Modal với tiêu đề "Thêm sách mới", dropdown thể loại có sẵn
        ↓
[4] Gõ từng trường → onChange cập nhật state form bằng spread operator
        ↓
[5] Nhấn "Thêm sách" → handleSubmit() chạy 6 kiểm tra client-side
        ↓ (nếu sai → setError → dừng, hiện lỗi trong modal)
        ↓ (nếu đúng → tiếp tục)
[6] sachAPI.create(form) → api.post('/sach', data)  [api.js]
        ↓
[7] Request interceptor gắn Authorization: Bearer <token>  [api.js]
        ↓
[8] HTTP POST /api/sach bay đến Express server  [mạng]
        ↓
[9] express.json() đọc body JSON  [index.js]
        ↓
[10] requireAuth kiểm tra chữ ký + hạn token  [auth.js]
        ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
        ↓ (nếu đúng → next())
[11] router.post('/') nhận req.body, destructuring 7 trường  [routes/sach.js]
        ↓
[12] getPool() lấy connection pool SQL Server  [db.js]
        ↓
[13] pool.request().input(...) khai báo tham số theo kiểu dữ liệu SQL
        ↓
[14] INSERT INTO SACH ... VALUES ... ghi hàng mới vào database  [SQL Server]
        ↓
[15] SELECT SCOPE_IDENTITY() lấy MaSach mới tạo
        ↓
[16] res.json({ MaSach, message }) trả HTTP 200  [routes/sach.js]
        ↓
[17] Response interceptor unwrap res.data  [api.js]
        ↓ (nếu lỗi → đọc error từ server, reject Promise)
        ↓ (nếu thành công → trả data)
[18] closeModal() ẩn form  [Sach.jsx]
        ↓
[19] load() gọi GET /api/sach lấy danh sách mới
        ↓
[20] setSach(res.data) → React render lại bảng
        ↓
[21] Sách mới xuất hiện đầu bảng ✅
```

---

## Dòng code cốt lõi của chức năng

Dòng code quan trọng nhất thể hiện việc thêm sách vào cơ sở dữ liệu nằm trong `backend/routes/sach.js`:

```sql
INSERT INTO SACH (TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, SoLuongConLai, GiaTri)
VALUES (@TenSach, @TacGia, @NhaXuatBan, @NamXuatBan, @MaTheLoai, @SoLuong, @SoLuong, @GiaTri);
SELECT SCOPE_IDENTITY() AS MaSach;
```

Đây là điểm cuối của toàn bộ hành trình. Mọi thứ từ thao tác người dùng trên giao diện, qua state React, qua Axios, qua Express, qua middleware xác thực, cuối cùng đều hội tụ về hai dòng SQL này — nơi dữ liệu được ghi thành một hàng mới trong bảng `SACH` của SQL Server.
