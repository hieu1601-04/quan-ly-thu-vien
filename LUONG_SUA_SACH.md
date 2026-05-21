# Bài trình bày luồng hoạt động chức năng sửa sách

Chức năng sửa sách trong dự án được xây dựng để người dùng có thể chỉnh lại thông tin của một cuốn sách đã tồn tại trong hệ thống — từ tên sách, tác giả, thể loại cho đến số lượng kho. Khác với thêm sách (bắt đầu từ form trắng), sửa sách đòi hỏi hệ thống phải **tải sẵn dữ liệu cũ vào form** để người dùng không phải gõ lại từ đầu mà chỉ cần chỉnh phần cần thay đổi. Hành trình này bắt đầu khi người dùng nhấn nút "Sửa" trên một hàng trong bảng, và kết thúc khi bảng được làm mới với thông tin đã cập nhật.

---

## Bước 1 — Người dùng nhấn nút "Sửa" trên một hàng trong bảng

Trong bảng danh sách sách ở `frontend/src/pages/Sach.jsx`, mỗi hàng đều có hai nút thao tác nằm ở cột cuối cùng:

```jsx
// frontend/src/pages/Sach.jsx — phần render bảng

<button className="btn-edit" onClick={() => openEdit(s)}>Sửa</button>
<button className="btn-delete" onClick={() => handleDelete(s.MaSach)}>Xóa</button>
```

Biến `s` ở đây là object đại diện cho một cuốn sách trong mảng `sach` đang được duyệt qua bằng `.map()`. Khi người dùng nhấn "Sửa", React gọi ngay hàm `openEdit(s)` với toàn bộ thông tin của cuốn sách đó — bao gồm `MaSach`, `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `MaTheLoai`, `SoLuong`, `GiaTri`. Việc truyền cả object `s` vào thay vì chỉ truyền `s.MaSach` là có chủ đích — hàm cần đủ thông tin để điền sẵn vào form, không phải chỉ biết ID để tra cứu thêm.

---

## Bước 2 — Hàm `openEdit` chạy: điền sẵn form và mở modal

Đây là hàm trung tâm của toàn bộ bước khởi động chức năng sửa:

```js
// frontend/src/pages/Sach.jsx — dòng 50

const openEdit = (s) => {
  setSelected(s);
  setForm({
    TenSach:    s.TenSach    || '',
    TacGia:     s.TacGia     || '',
    NhaXuatBan: s.NhaXuatBan || '',
    NamXuatBan: s.NamXuatBan ?? '',
    MaTheLoai:  s.MaTheLoai != null ? String(s.MaTheLoai) : '',
    SoLuong:    s.SoLuong    ?? 1,
    GiaTri:     s.GiaTri     ?? '',
  });
  setModal('edit');
  setError('');
};
```

Có bốn việc diễn ra theo thứ tự trong hàm này, mỗi việc đều có lý do rõ ràng.

**`setSelected(s)`** — lưu lại toàn bộ object sách đang được sửa vào state `selected`. Tại sao cần bước này? Vì khi người dùng nhấn "Lưu thay đổi" sau đó, hàm `handleSubmit` cần biết ID của cuốn sách để gửi đúng request `PUT /api/sach/:id`. Nếu không lưu `selected`, hàm `handleSubmit` sẽ không biết đang sửa cuốn nào. State `form` chỉ lưu các trường có thể chỉnh sửa — nó không bao gồm `MaSach` vì người dùng không được phép thay đổi khóa chính.

**`setForm({...})`** — đây là bước điền sẵn dữ liệu vào form. Mỗi trường trong form được gán bằng giá trị tương ứng từ object `s`. Tuy nhiên, có hai kỹ thuật đáng chú ý ở đây mà nếu dùng sai sẽ gây ra lỗi tinh vi:

**Tại sao `NamXuatBan` và `SoLuong` dùng `??` thay vì `||`?**

Toán tử `||` (OR logic) trả về vế phải khi vế trái là **falsy** — tức là bất kỳ giá trị nào được JavaScript coi là "sai": `false`, `0`, `null`, `undefined`, `''`, `NaN`. Điều này gây ra vấn đề với số: nếu `s.SoLuong = 0` hoặc `s.NamXuatBan = 0`, biểu thức `s.SoLuong || 1` sẽ trả về `1` thay vì `0`, vì `0` là falsy. Trong trường hợp số lượng sách, con số `0` tuy không hợp lý về mặt nghiệp vụ nhưng vẫn có thể xảy ra trong dữ liệu. Quan trọng hơn, `NamXuatBan` hoàn toàn có thể có giá trị hợp lệ mà `||` lại xử lý sai.

Toán tử `??` (nullish coalescing) chỉ trả về vế phải khi vế trái là **`null` hoặc `undefined`** — cụ thể hơn rất nhiều so với `||`. Nếu `s.NamXuatBan = 2020`, biểu thức `s.NamXuatBan ?? ''` giữ nguyên `2020`. Nếu `s.NamXuatBan = null` hoặc `undefined`, nó trả về `''`. Với các trường dạng số như `SoLuong` và `GiaTri`, dùng `??` là cách đúng đắn để tránh mất dữ liệu.

Ngược lại, các trường chuỗi như `TenSach`, `TacGia`, `NhaXuatBan` dùng `||` vì chuỗi rỗng `''` là falsy và đây là kết quả mong muốn khi trường đó không có giá trị — trả về `''` để form hiển thị trống.

**Tại sao `MaTheLoai` phải convert sang String bằng `String(s.MaTheLoai)`?**

Đây là điểm tinh tế nhất trong hàm `openEdit`. `MaTheLoai` trong database là kiểu `INT` — ví dụ giá trị `3`. Khi dữ liệu được trả về từ server qua JSON, JavaScript giữ nguyên kiểu số: `s.MaTheLoai = 3` (number, không phải string). Tuy nhiên, `<select>` trong HTML hoạt động với **chuỗi**: khi người dùng chọn một option, giá trị nhận được từ `e.target.value` luôn là chuỗi, dù option có `value={3}` (number) thì sau khi chọn vẫn trả về `"3"` (string). Vì vậy `form.MaTheLoai` được khởi tạo và quản lý dưới dạng chuỗi xuyên suốt component. Nếu điền `MaTheLoai = 3` (number) vào form khi mở modal sửa, React so sánh `value={form.MaTheLoai}` với `value={tl.MaTheLoai}` của từng option — hai kiểu khác nhau sẽ không khớp, dropdown không chọn đúng thể loại hiện tại của sách. Bằng cách gọi `String(s.MaTheLoai)`, ta chuyển số thành chuỗi ngay từ đầu, đảm bảo dropdown hiển thị đúng thể loại đang được gán cho cuốn sách.

Điều kiện `s.MaTheLoai != null` (dùng `!=` không phải `!==`) kiểm tra cả `null` lẫn `undefined` cùng một lúc — nếu trường này chưa có giá trị thì gán chuỗi rỗng `''`, tương ứng với option "-- Chọn thể loại --" trong dropdown.

**`setModal('edit')`** — cập nhật state `modal` sang giá trị `'edit'`. React phát hiện thay đổi state và render lại phần JSX hiển thị modal. Vì `modal` không còn là `null`, điều kiện `{isAuthenticated && modal && (...)}` trở thành `true` và modal xuất hiện trên màn hình.

**`setError('')`** — xóa thông báo lỗi cũ. Quan trọng vì nếu người dùng vừa thử sửa một sách khác và gặp lỗi, thông báo lỗi đó không nên hiện ra khi mở form sửa sách mới.

---

## Bước 3 — Modal form hiện ra với dữ liệu điền sẵn

Ngay sau khi `openEdit` chạy xong và các state được cập nhật, React render lại component và phần JSX của modal xuất hiện:

```jsx
// frontend/src/pages/Sach.jsx — phần modal

{isAuthenticated && modal && (
  <Modal
    title={modal === 'add' ? 'Thêm sách mới' : 'Chỉnh sửa sách'}
    onClose={closeModal}
  >
    {error && <div className="error-message">{error}</div>}

    <Field label="Tên sách *">
      <input className="form-input" value={form.TenSach}
        onChange={e => setForm({ ...form, TenSach: e.target.value })} />
    </Field>
    <Field label="Tác giả *">
      <input className="form-input" value={form.TacGia}
        onChange={e => setForm({ ...form, TacGia: e.target.value })} />
    </Field>
    <div className="form-grid">
      <Field label="Nhà xuất bản">
        <input className="form-input" value={form.NhaXuatBan}
          onChange={e => setForm({ ...form, NhaXuatBan: e.target.value })} />
      </Field>
      <Field label="Năm xuất bản">
        <input className="form-input" type="number" value={form.NamXuatBan}
          onChange={e => setForm({ ...form, NamXuatBan: e.target.value })} />
      </Field>
    </div>
    <Field label="Thể loại *">
      <select className="form-input" value={form.MaTheLoai}
        onChange={e => setForm({ ...form, MaTheLoai: e.target.value })}>
        <option value="">-- Chọn thể loại --</option>
        {theLoai.map(tl =>
          <option key={tl.MaTheLoai} value={tl.MaTheLoai}>{tl.TenTheLoai}</option>
        )}
      </select>
    </Field>
    <div className="form-grid">
      <Field label="Số lượng">
        <input className="form-input" type="number" min="1" value={form.SoLuong}
          onChange={e => setForm({ ...form, SoLuong: e.target.value })} />
      </Field>
      <Field label="Giá trị (₫)">
        <input className="form-input" type="number" value={form.GiaTri}
          onChange={e => setForm({ ...form, GiaTri: e.target.value })} />
      </Field>
    </div>
    <div className="form-actions">
      <button className="btn-secondary" onClick={closeModal}>Hủy</button>
      <button className="btn-primary" onClick={handleSubmit}>
        {modal === 'add' ? 'Thêm sách' : 'Lưu thay đổi'}
      </button>
    </div>
  </Modal>
)}
```

Vì `modal === 'edit'`, tiêu đề hiển thị là `'Chỉnh sửa sách'` thay vì `'Thêm sách mới'`. Nút cuối cùng hiển thị chữ `'Lưu thay đổi'` thay vì `'Thêm sách'`. Đây là cùng một đoạn JSX dùng chung cho cả hai chức năng — chỉ khác nhau về nhãn, không khác về cấu trúc.

Điều quan trọng là tất cả các input đều là **controlled input**: `value={form.TenSach}`, `value={form.TacGia}`... React kiểm soát hoàn toàn những gì hiển thị trong ô nhập liệu thông qua state `form`. Vì `openEdit` vừa điền đầy đủ giá trị vào `form` ở bước trên, người dùng mở form ra sẽ thấy ngay tên sách, tác giả, thể loại... của cuốn sách đó đã được điền sẵn — không cần nhập lại từ đầu.

Khi người dùng chỉnh sửa bất kỳ trường nào, `onChange` cập nhật state `form` bằng spread operator `{ ...form, TenSach: e.target.value }` — sao chép toàn bộ các trường hiện tại, chỉ ghi đè trường vừa thay đổi. Các trường khác không bị ảnh hưởng.

---

## Bước 4 — Người dùng chỉnh sửa xong và nhấn "Lưu thay đổi"

Sau khi chỉnh sửa các thông tin cần thay đổi, người dùng nhấn nút "Lưu thay đổi". React gọi hàm `handleSubmit`, đây là hàm dùng chung cho cả thêm lẫn sửa:

```js
// frontend/src/pages/Sach.jsx — dòng 66

const handleSubmit = async () => {
  if (!form.TenSach.trim())   return setError('Vui lòng nhập tên sách.');
  if (!form.TacGia.trim())    return setError('Vui lòng nhập tác giả.');
  if (!form.MaTheLoai)        return setError('Vui lòng chọn thể loại.');
  if (!form.SoLuong || Number(form.SoLuong) < 1)
                              return setError('Số lượng phải ít nhất là 1.');
  if (form.NamXuatBan !== '' &&
      (Number(form.NamXuatBan) < 1000 || Number(form.NamXuatBan) > new Date().getFullYear()))
                              return setError(`Năm xuất bản phải từ 1000 đến ${new Date().getFullYear()}.`);
  if (form.GiaTri !== '' && Number(form.GiaTri) < 0)
                              return setError('Giá trị không được âm.');
  try {
    if (modal === 'add') await sachAPI.create(form);
    else await sachAPI.update(selected.MaSach, form);   // <-- nhánh SỬA
    closeModal();
    load();
  } catch (e) { setError(e.message); }
};
```

Sáu kiểm tra validation chạy lần lượt theo thứ tự ưu tiên, giống hệt như khi thêm sách. Mỗi kiểm tra đều kết thúc bằng `return setError(...)` — nếu điều kiện vi phạm, hàm hiển thị thông báo lỗi trong modal rồi dừng ngay, không gửi dữ liệu đi. `.trim()` loại bỏ khoảng trắng thừa ở đầu cuối trước khi kiểm tra rỗng, tránh trường hợp người dùng nhập toàn dấu cách mà vẫn qua được kiểm tra. Năm xuất bản và giá trị được kiểm tra có điều kiện — chỉ kiểm tra khi người dùng có nhập, vì đây là các trường tùy chọn.

Sau khi vượt qua toàn bộ sáu kiểm tra, hàm rẽ nhánh dựa trên `modal`:

```js
if (modal === 'add') await sachAPI.create(form);
else await sachAPI.update(selected.MaSach, form);
```

Vì `modal === 'edit'`, nhánh `else` chạy. `selected.MaSach` là ID của cuốn sách đang sửa — chính là giá trị đã được lưu vào state `selected` ở bước 2 khi người dùng nhấn "Sửa". `form` là object chứa toàn bộ thông tin đã chỉnh sửa. Cả hai được truyền vào `sachAPI.update`.

---

## Bước 5 — Dữ liệu đi qua tầng API

`sachAPI.update(selected.MaSach, form)` được gọi. Hàm này được định nghĩa trong `frontend/src/api.js`:

```js
// frontend/src/api.js

export const sachAPI = {
  getAll: (params) => api.get('/sach', { params }),
  update: (id, data) => api.put(`/sach/${id}`, data),   // <-- SỬA
  delete: (id)     => api.delete(`/sach/${id}`),
};
```

`update: (id, data) => api.put('/sach/${id}', data)` nhận ID của sách và object form, rồi dùng Axios gửi request HTTP `PUT` đến đường dẫn `/sach/:id`. Phương thức `PUT` theo chuẩn REST có nghĩa là "thay thế toàn bộ tài nguyên với dữ liệu mới" — phù hợp vì chúng ta đang cập nhật đầy đủ tất cả các trường của sách, không phải chỉ một trường. Template string `` `/sach/${id}` `` nhúng `id` vào URL: nếu `id = 7` thì request gửi đến `/sach/7`.

`api` là Axios instance với `baseURL: '/api'`, nên đường dẫn thực tế là `/api/sach/7`. Dev server React proxy sang `http://localhost:5000/api/sach/7`.

### Bước 5.1 — Request Interceptor tự động gắn token xác thực

Trước khi request thực sự gửi đi, Axios chạy request interceptor đã được đăng ký:

```js
// frontend/src/api.js

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

Interceptor này đọc JWT từ `localStorage` thông qua `getStoredAuth()?.token`. Dấu `?.` là optional chaining — nếu `getStoredAuth()` trả về `null` thì cả biểu thức không bị lỗi, chỉ trả về `undefined`. Nếu có token, nó được gắn vào header `Authorization: Bearer <token>`. Nhờ cơ chế interceptor, mọi request đều tự động có token mà không cần lập trình viên nhớ gắn thủ công ở từng nơi gọi API.

Request `PUT` cuối cùng gửi đi trông như sau:

```
PUT http://localhost:5000/api/sach/7
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{
  "TenSach": "Lập trình Node.js nâng cao",
  "TacGia": "Nguyễn Văn A",
  "NhaXuatBan": "NXB Trẻ",
  "NamXuatBan": "2023",
  "MaTheLoai": "2",
  "SoLuong": "8",
  "GiaTri": "150000"
}
```

---

## Bước 6 — Backend nhận request, đi qua middleware

Request bay đến Express server. File `backend/index.js` định nghĩa cách request được xử lý:

```js
// backend/index.js

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());
app.use('/api/sach', requireAuth, require('./routes/sach'));
```

`app.use(express.json())` đọc body của request và chuyển chuỗi JSON thành object JavaScript, gán vào `req.body`. Không có middleware này, `req.body` sẽ là `undefined` và backend không đọc được dữ liệu sách.

Dòng khai báo route `/api/sach` đặt `requireAuth` trước `require('./routes/sach')` — nghĩa là mọi request đến `/api/sach` (kể cả PUT) đều phải qua xác thực trước. Nếu token không hợp lệ, request bị chặn ngay tại đây và không bao giờ đến được route xử lý nghiệp vụ.

### Bước 6.1 — Middleware `requireAuth` kiểm tra token

```js
// backend/auth.js

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user   = verifyToken(token);
  if (!user) return res.status(401).json({ error: 'Bạn cần đăng nhập để sử dụng chức năng này' });
  req.user = user;
  next();
};
```

Middleware đọc header `Authorization`, cắt bỏ 7 ký tự đầu `'Bearer '` bằng `.slice(7)` để lấy chuỗi token thuần, sau đó gọi `verifyToken(token)`.

```js
// backend/auth.js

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
  } catch { return null; }
};
```

JWT có cấu trúc ba phần phân cách bằng dấu chấm: `header.payload.signature`. Hàm kiểm tra định dạng trước, sau đó tính lại chữ ký từ `header.payload` và so sánh với `signature` trong token — nếu ai sửa payload, chữ ký sẽ không khớp. Cuối cùng kiểm tra thời hạn: `data.exp` là timestamp hết hạn, so sánh với `Date.now() / 1000` (thời điểm hiện tại tính bằng giây). Nếu mọi thứ hợp lệ, thông tin người dùng được gắn vào `req.user` và `next()` chuyển request xuống route xử lý.

---

## Bước 7 — Route PUT xử lý nghiệp vụ cập nhật sách

Request hợp lệ đến file `backend/routes/sach.js`, khớp với route `PUT /:id`:

```js
// backend/routes/sach.js — dòng 109

router.put('/:id', async (req, res) => {
  try {
    const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id',        sql.Int,           req.params.id)
      .input('TenSach',   sql.NVarChar,      TenSach)
      .input('TacGia',    sql.NVarChar,      TacGia)
      .input('NhaXuatBan',sql.NVarChar,      NhaXuatBan)
      .input('NamXuatBan',sql.Int,           NamXuatBan)
      .input('MaTheLoai', sql.Int,           MaTheLoai)
      .input('SoLuong',   sql.Int,           SoLuong)
      .input('GiaTri',    sql.Decimal(12, 0),GiaTri)
      .query(`...`);
    res.json({ message: 'Cập nhật thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

Đầu tiên, destructuring lấy bảy trường từ `req.body` — chính là dữ liệu form mà frontend gửi lên. `req.params.id` lấy phần `:id` từ URL, tức là `'7'` trong đường dẫn `/api/sach/7`. Sau đó `getPool()` lấy connection pool đến SQL Server — do dùng singleton pattern, kết nối đã mở từ trước được tái sử dụng, không tốn thời gian kết nối lại.

Tiếp theo, `.input()` khai báo tất cả tham số với kiểu dữ liệu SQL tương ứng. Đây là **parameterized query** — dữ liệu người dùng không bao giờ được ghép trực tiếp vào chuỗi SQL, mà luôn được truyền qua tham số, ngăn chặn tấn công SQL Injection. `sql.NVarChar` hỗ trợ Unicode đầy đủ cho tiếng Việt. `sql.Decimal(12, 0)` cho phép lưu giá tiền lớn đến 12 chữ số mà không mất phần thập phân.

### Bước 7.1 — Logic SQL đặc biệt: kiểm tra số sách đang mượn trước khi cập nhật

Phần quan trọng nhất và đặc thù nhất của chức năng sửa sách nằm trong câu SQL:

```sql
-- backend/routes/sach.js — dòng 109 (phần query)

DECLARE @DangMuon INT;
SELECT @DangMuon = SoLuong - SoLuongConLai FROM SACH WHERE MaSach = @id;

IF @DangMuon IS NULL
BEGIN
  RAISERROR(N'Không tìm thấy sách', 16, 1);
  RETURN;
END;

IF @SoLuong < @DangMuon
BEGIN
  RAISERROR(N'Số lượng mới không được nhỏ hơn số sách đang được mượn', 16, 1);
  RETURN;
END;

UPDATE SACH
SET TenSach=@TenSach, TacGia=@TacGia, NhaXuatBan=@NhaXuatBan,
    NamXuatBan=@NamXuatBan, MaTheLoai=@MaTheLoai, SoLuong=@SoLuong,
    SoLuongConLai=@SoLuong - @DangMuon, GiaTri=@GiaTri
WHERE MaSach=@id
```

Câu SQL này làm nhiều hơn một lệnh `UPDATE` đơn giản — nó chứa logic nghiệp vụ quan trọng để bảo toàn tính nhất quán của dữ liệu. Hãy đi từng phần.

**Tính số sách đang được mượn:**

```sql
DECLARE @DangMuon INT;
SELECT @DangMuon = SoLuong - SoLuongConLai FROM SACH WHERE MaSach = @id;
```

Bảng `SACH` lưu hai cột liên quan đến số lượng: `SoLuong` là tổng số cuốn trong kho (bao gồm cả đang mượn), `SoLuongConLai` là số cuốn hiện còn sẵn sàng cho mượn. Hiệu số `SoLuong - SoLuongConLai` chính là số cuốn đang được mượn ra ngoài tại thời điểm này. Ví dụ: kho có 10 cuốn, còn lại 7, vậy đang mượn 3. Con số này được lưu vào biến SQL `@DangMuon` để dùng ở bước sau.

Lý do phải tính `@DangMuon` ngay trong SQL Server thay vì để frontend tính: đây là dữ liệu **thời gian thực** — giữa lúc người dùng mở form và lúc nhấn "Lưu thay đổi", có thể có ai đó vừa mượn thêm sách. Tính toán trong SQL đảm bảo lấy giá trị chính xác nhất tại đúng thời điểm ghi.

**Kiểm tra sách có tồn tại không:**

```sql
IF @DangMuon IS NULL
BEGIN
  RAISERROR(N'Không tìm thấy sách', 16, 1);
  RETURN;
END;
```

Nếu câu `SELECT` trên không tìm thấy hàng nào khớp với `MaSach = @id`, biến `@DangMuon` vẫn là `NULL` (giá trị mặc định khi khai báo). Kiểm tra này phát hiện trường hợp sách đã bị xóa bởi người dùng khác trong khoảng thời gian giữa lúc trang được tải và lúc lưu.

**Tại sao cần kiểm tra `@SoLuong < @DangMuon` — logic bảo toàn dữ liệu mượn:**

```sql
IF @SoLuong < @DangMuon
BEGIN
  RAISERROR(N'Số lượng mới không được nhỏ hơn số sách đang được mượn', 16, 1);
  RETURN;
END;
```

Đây là kiểm tra nghiệp vụ cốt lõi. Giả sử kho hiện có 10 cuốn, đang cho mượn 7 cuốn. Nếu quản lý cố tình giảm `SoLuong` xuống còn 5, thì `SoLuongConLai` sẽ trở thành `5 - 7 = -2` — một con số vô nghĩa và vi phạm ràng buộc logic của hệ thống. Database sẽ có dữ liệu mâu thuẫn: số sách còn lại âm trong khi thực tế vẫn đang có 7 cuốn bên ngoài. Kiểm tra này ngăn chặn tình huống đó bằng cách từ chối mọi yêu cầu giảm số lượng xuống thấp hơn số sách đang cho mượn.

**`RAISERROR` hoạt động như thế nào:**

`RAISERROR(N'Thông báo lỗi', 16, 1)` là lệnh SQL Server để ném ra một lỗi tùy chỉnh. Tham số đầu tiên là thông báo lỗi — tiền tố `N` cho biết đây là chuỗi Unicode, cần thiết để hiển thị tiếng Việt có dấu đúng. Tham số thứ hai (`16`) là mức độ nghiêm trọng — mức 16 tương ứng với lỗi do người dùng/dữ liệu, không phải lỗi hệ thống. Mức từ 11 trở lên khiến thư viện `mssql` của Node.js bắt lỗi và throw nó như một JavaScript Error, kích hoạt khối `catch` ở backend.

Sau khi `RAISERROR` được gọi, `RETURN` dừng thực thi các câu SQL tiếp theo — lệnh `UPDATE` bên dưới sẽ không chạy. Lỗi nổi lên, `mssql` bắt và throw, khối `catch` của route handler chạy:

```js
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

`getSqlErrorMessage(err)` trong `backend/db.js` kiểm tra mã lỗi SQL. Với lỗi do `RAISERROR` — không có `errNumber` đặc biệt nào khớp — hàm rơi vào nhánh cuối:

```js
// backend/db.js

return message || 'Có lỗi khi làm việc với cơ sở dữ liệu.';
```

`err.message` chứa đúng chuỗi tiếng Việt từ `RAISERROR`, nên thông báo này được trả thẳng về frontend: `"Số lượng mới không được nhỏ hơn số sách đang được mượn"`.

**Câu lệnh UPDATE với công thức tính `SoLuongConLai`:**

```sql
UPDATE SACH
SET TenSach=@TenSach, TacGia=@TacGia, NhaXuatBan=@NhaXuatBan,
    NamXuatBan=@NamXuatBan, MaTheLoai=@MaTheLoai, SoLuong=@SoLuong,
    SoLuongConLai=@SoLuong - @DangMuon, GiaTri=@GiaTri
WHERE MaSach=@id
```

Nếu qua được cả hai kiểm tra, lệnh `UPDATE` mới chạy. Đáng chú ý là cột `SoLuongConLai` không lấy trực tiếp từ request của người dùng mà được **tính toán lại** bằng công thức `@SoLuong - @DangMuon`. Điều này có nghĩa là dù người dùng thay đổi `SoLuong` (tổng kho) bao nhiêu, số sách đang cho mượn (`@DangMuon`) vẫn được bảo toàn trong phép tính. Ví dụ: tăng từ 10 lên 15 cuốn trong khi đang có 7 cuốn bên ngoài, thì `SoLuongConLai = 15 - 7 = 8` — đúng với thực tế.

Cột `SoLuongConLai` không bao giờ được gán trực tiếp từ dữ liệu frontend — đây là cột **được tính suy ra** từ trạng thái hiện tại của hệ thống, không phải trường người dùng nhập vào. Thiết kế này ngăn chặn việc ai đó tự ý tăng `SoLuongConLai` lên vô hạn bằng cách gửi request giả.

---

## Bước 8 — Response về đến Frontend, Axios xử lý

SQL Server thực thi thành công, Express trả về:

```js
res.json({ message: 'Cập nhật thành công' });
```

HTTP response với status 200 và body JSON bay về trình duyệt. Axios bắt và chạy qua response interceptor:

```js
// frontend/src/api.js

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

**Khi thành công** — interceptor chạy `res => res.data`, chỉ trả về phần JSON `{ message: 'Cập nhật thành công' }` thay vì toàn bộ object Axios. `await sachAPI.update(...)` trong `handleSubmit` nhận được object này và tiếp tục chạy.

**Khi thất bại** — nếu backend trả về lỗi 400 (số lượng không hợp lệ), interceptor đọc `err.response.data?.error` — chính là chuỗi tiếng Việt từ `getSqlErrorMessage` — rồi bọc vào `new Error(msg)` và `reject`. Điều này khiến `await sachAPI.update(...)` throw, khối `catch` trong `handleSubmit` bắt lại và gọi `setError(e.message)` để hiển thị thông báo lỗi trong modal.

Trường hợp đặc biệt: nếu nhận lỗi 401, interceptor xóa token và kích hoạt sự kiện `auth-expired` — trang tự động chuyển về đăng nhập mà không cần người dùng làm gì.

---

## Bước 9 — Đóng modal và làm mới bảng

```js
// frontend/src/pages/Sach.jsx — dòng 74

try {
  if (modal === 'add') await sachAPI.create(form);
  else await sachAPI.update(selected.MaSach, form);  // đã resolve thành công
  closeModal();
  load();
} catch (e) { setError(e.message); }
```

`await sachAPI.update(...)` đã resolve thành công, không có lỗi throw. Code tiếp tục chạy xuống hai dòng quan trọng:

**`closeModal()`** — gọi hàm:

```js
// frontend/src/pages/Sach.jsx — dòng 64

const closeModal = () => { setModal(null); setError(''); };
```

Set `modal` về `null` khiến React render lại, điều kiện `{modal && <Modal...>}` trở thành `false`, modal biến khỏi màn hình. `setError('')` đồng thời xóa thông báo lỗi, sẵn sàng cho lần mở modal tiếp theo.

**`load()`** — gọi lại hàm tải danh sách sách từ server. Lần này server trả về dữ liệu đã được cập nhật — cuốn sách vừa sửa có tên mới, tác giả mới, số lượng mới. State `sach` được cập nhật, React render lại bảng — người dùng nhìn thấy thay đổi ngay lập tức trên giao diện mà không cần reload trang.

---

## Tóm tắt toàn bộ luồng

```
[1] Người dùng nhấn nút "Sửa" trên hàng sách trong bảng
         ↓
[2] openEdit(s) chạy:
     setSelected(s) → lưu ID để dùng khi update
     setForm({...}) → điền dữ liệu cũ vào form
       - NamXuatBan, SoLuong, GiaTri dùng ?? để giữ đúng giá trị số
       - MaTheLoai convert sang String() để khớp với <select>
     setModal('edit') → bật modal chế độ sửa
     setError('')     → xóa lỗi cũ
         ↓
[3] React render Modal với tiêu đề "Chỉnh sửa sách"
     form đã có sẵn dữ liệu → tất cả input hiển thị đúng giá trị cũ
         ↓
[4] Người dùng chỉnh sửa các trường cần thay đổi
     onChange → setForm({ ...form, trường: giá_trị_mới })
         ↓
[5] Nhấn "Lưu thay đổi" → handleSubmit() chạy 6 kiểm tra validation
         ↓ (nếu sai → setError → dừng, hiển thị lỗi trong modal)
         ↓ (nếu đúng → tiếp tục)
[6] modal === 'edit' → sachAPI.update(selected.MaSach, form)  [Sach.jsx]
         ↓
[7] api.put('/sach/${id}', data)  [api.js]
         ↓
[8] Request interceptor gắn Authorization: Bearer <token>  [api.js]
         ↓
[9] HTTP PUT /api/sach/:id bay đến Express server  [mạng]
         ↓
[10] express.json() đọc body JSON  [index.js]
         ↓
[11] requireAuth: kiểm tra chữ ký JWT + hạn token  [auth.js]
         ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
         ↓ (nếu đúng → next())
[12] router.put('/:id') nhận req.body + req.params.id  [routes/sach.js]
         ↓
[13] getPool() lấy connection pool SQL Server  [db.js]
         ↓
[14] DECLARE @DangMuon: tính số sách đang mượn = SoLuong - SoLuongConLai
         ↓
[15] IF @DangMuon IS NULL → RAISERROR "Không tìm thấy sách"
     IF @SoLuong < @DangMuon → RAISERROR "Số lượng không hợp lệ"
         ↓ (nếu lỗi → catch → getSqlErrorMessage → res 400 → setError trong modal)
         ↓ (nếu qua → tiếp tục)
[16] UPDATE SACH SET ... SoLuongConLai = @SoLuong - @DangMuon WHERE MaSach = @id
         ↓
[17] res.json({ message: 'Cập nhật thành công' })  [routes/sach.js]
         ↓
[18] Response interceptor unwrap res.data  [api.js]
         ↓
[19] closeModal() → setModal(null) → modal ẩn  [Sach.jsx]
         ↓
[20] load() → GET /api/sach → setSach(res.data) → React render lại bảng
         ↓
[21] Thông tin sách đã được cập nhật hiển thị trên bảng
```
