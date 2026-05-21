# Bài trình bày luồng hoạt động chức năng xóa sách

Chức năng xóa sách là thao tác không thể hoàn tác — một khi sách bị xóa khỏi cơ sở dữ liệu, toàn bộ lịch sử mượn trả và thông tin liên quan cũng biến mất cùng. Vì tính nghiêm trọng đó, hệ thống được thiết kế với nhiều tầng kiểm tra: từ hộp thoại xác nhận ở giao diện người dùng, đến kiểm tra nghiệp vụ trong SQL, đến xóa cascade theo đúng thứ tự để không vi phạm ràng buộc khóa ngoại. Luồng này bắt đầu khi người dùng nhấn nút "Xóa" và kết thúc khi bảng được làm mới không còn sách đó nữa.

---

## Bước 1 — Người dùng nhấn nút "Xóa" trên một hàng trong bảng

Trong bảng danh sách sách ở `frontend/src/pages/Sach.jsx`, mỗi hàng có hai nút thao tác:

```jsx
// frontend/src/pages/Sach.jsx — phần render bảng

<button className="btn-edit"   onClick={() => openEdit(s)}>Sửa</button>
<button className="btn-delete" onClick={() => handleDelete(s.MaSach)}>Xóa</button>
```

Khác với nút "Sửa" truyền cả object `s`, nút "Xóa" chỉ truyền `s.MaSach` — tức là chỉ cần ID của cuốn sách là đủ để thực hiện thao tác. Không cần điền form hay biết tên sách gì, thao tác xóa chỉ cần định danh duy nhất của bản ghi. Khi người dùng nhấn nút, React gọi `handleDelete(s.MaSach)`.

---

## Bước 2 — Hộp thoại xác nhận `window.confirm` xuất hiện

Việc đầu tiên `handleDelete` làm không phải gửi request đến server mà là hỏi lại người dùng:

```js
// frontend/src/pages/Sach.jsx — dòng 81

const handleDelete = async (id) => {
  if (!window.confirm('Xóa sách này?')) return;
  try { await sachAPI.delete(id); load(); }
  catch (e) { setError(e.message); }
};
```

`window.confirm('Xóa sách này?')` là hàm JavaScript tích hợp sẵn của trình duyệt — nó hiện một hộp thoại modal **của hệ thống** (không phải component React) với hai nút "OK" và "Hủy". Nếu người dùng nhấn "Hủy", hàm trả về `false`. `!false` là `true`, nên `return` chạy ngay — `handleDelete` kết thúc tại đây, không có bất kỳ request nào được gửi đi. Chỉ khi người dùng xác nhận bằng "OK" (`window.confirm` trả về `true`, `!true` là `false`), điều kiện `if` không thỏa và code tiếp tục chạy xuống.

**Tại sao cần bước xác nhận này?** Vì xóa là thao tác không thể hoàn tác. Không có "Thùng rác" hay "Undo" trong hệ thống này — một khi record bị xóa khỏi SQL Server, dữ liệu mất vĩnh viễn. Nút "Xóa" nằm ngay cạnh "Sửa" trong bảng, người dùng có thể nhấn nhầm. Bước xác nhận tạo ra một "rào cản" nhỏ — buộc người dùng phải có hành động chủ động thứ hai để tiếp tục, giảm thiểu xóa nhầm do nhấn nhầm.

---

## Bước 3 — Dữ liệu đi qua tầng API

Sau khi người dùng xác nhận, `sachAPI.delete(id)` được gọi. Hàm này được định nghĩa trong `frontend/src/api.js`:

```js
// frontend/src/api.js

const api = axios.create({ baseURL: '/api' });

export const sachAPI = {
  getAll: (params) => api.get('/sach', { params }),
  update: (id, data) => api.put(`/sach/${id}`, data),
  delete: (id)     => api.delete(`/sach/${id}`),   // <-- XÓA
};
```

`delete: (id) => api.delete('/sach/${id}')` nhận ID của sách, rồi dùng Axios gửi request HTTP `DELETE` đến đường dẫn `/sach/:id`. Theo chuẩn REST, phương thức `DELETE` có ngữ nghĩa rõ ràng: "xóa tài nguyên tại địa chỉ này". Request `DELETE` không có body — toàn bộ thông tin cần thiết chỉ là ID nằm trên URL. Template string `` `/sach/${id}` `` nhúng ID vào: nếu `id = 12` thì request gửi đến `/sach/12`.

`baseURL: '/api'` của Axios instance khiến đường dẫn thực tế là `/api/sach/12`. Dev server React proxy sang `http://localhost:5000/api/sach/12`.

### Bước 3.1 — Request Interceptor tự động gắn token xác thực

Trước khi request rời khỏi trình duyệt, Axios chạy request interceptor đã đăng ký:

```js
// frontend/src/api.js

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

Interceptor đọc JWT từ `localStorage` và gắn vào header. Dấu `?.` (optional chaining) đảm bảo nếu `getStoredAuth()` trả về `null`, toàn biểu thức không báo lỗi mà chỉ trả về `undefined`. Nhờ đó mọi request — bao gồm cả `DELETE` — đều tự động mang token mà không cần lập trình viên nhớ gắn thủ công.

Request `DELETE` cuối cùng gửi đi trông như sau:

```
DELETE http://localhost:5000/api/sach/12
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

Không có body, không có Content-Type — đây là đặc trưng của HTTP `DELETE`.

---

## Bước 4 — Backend nhận request, đi qua middleware

Request bay đến Express server. File `backend/index.js` điều phối cách request được xử lý:

```js
// backend/index.js

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());
app.use('/api/sach', requireAuth, require('./routes/sach'));
```

`requireAuth` được đặt trước handler route — mọi request đến `/api/sach` (bao gồm `DELETE`) đều phải qua xác thực trước. Nếu token không hợp lệ hoặc hết hạn, request bị chặn ngay tại đây và không bao giờ chạm đến logic xóa sách.

### Bước 4.1 — Middleware `requireAuth` kiểm tra token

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

Middleware cắt bỏ tiền tố `'Bearer '` bằng `.slice(7)` để lấy token thuần, rồi gọi `verifyToken`:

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

Ba kiểm tra diễn ra theo thứ tự: định dạng JWT có đúng 3 phần không, chữ ký có hợp lệ không (nếu ai sửa payload thì chữ ký không khớp), và token có còn trong hạn không. Cả ba qua thì thông tin người dùng được gắn vào `req.user`, `next()` chuyển request xuống route xử lý.

---

## Bước 5 — Route DELETE xử lý nghiệp vụ xóa sách

Request hợp lệ đến file `backend/routes/sach.js`, khớp với route `DELETE /:id`:

```js
// backend/routes/sach.js — dòng 151

router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    // Bước 1: Kiểm tra còn sách đang mượn không
    const check = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT SUM(CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END) AS DangMuon
        FROM MUON_SACH WHERE MaSach = @id
      `);

    const DangMuon = check.recordset[0].DangMuon;
    if (DangMuon > 0) {
      return res.status(400).json({
        error: `Sách đang được mượn (${DangMuon} phiếu chưa trả). Vui lòng hoàn tất trả sách trước khi xóa.`,
      });
    }

    // Bước 2: Xóa cascade trong transaction
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        BEGIN TRANSACTION;
        DELETE FROM PHAT     WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaSach = @id);
        DELETE FROM MUON_SACH WHERE MaSach = @id;
        DELETE FROM SACH      WHERE MaSach = @id;
        COMMIT;
      `);
    res.json({ message: 'Xóa thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

Route xử lý theo hai bước tách biệt và rõ ràng. Bước đầu tiên kiểm tra điều kiện tiên quyết — nếu điều kiện không thỏa, dừng lại và báo lỗi. Bước thứ hai mới thực hiện xóa. Thiết kế hai bước tách biệt giúp thông báo lỗi cụ thể và logic dễ đọc.

### Bước 5.1 — Kiểm tra sách có đang được mượn không

```sql
-- backend/routes/sach.js — dòng 151 (phần query kiểm tra)

SELECT SUM(CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END) AS DangMuon
FROM MUON_SACH WHERE MaSach = @id
```

Câu SQL này đếm số phiếu mượn của cuốn sách đang ở trạng thái **chưa hoàn trả** — cụ thể là `'Đang mượn'` hoặc `'Quá hạn'`. `SUM(CASE WHEN ...)` là cách viết "đếm có điều kiện" trong SQL: với mỗi hàng trong `MUON_SACH` có `MaSach = @id`, nếu `TrangThai` thuộc một trong hai giá trị đó thì đóng góp `1` vào tổng, ngược lại đóng góp `0`. Kết quả trả về một số nguyên đại diện cho số phiếu mượn chưa hoàn trả.

**Tại sao chỉ kiểm tra "Đang mượn" và "Quá hạn", không kiểm tra "Đã trả"?**

Đây là quyết định thiết kế nghiệp vụ quan trọng. Các phiếu mượn có trạng thái `'Đã trả'` là lịch sử — sách đã được trả về kho, không còn ai đang giữ cuốn sách đó nữa. Xóa sách khi tất cả các phiếu đã ở trạng thái "Đã trả" là hoàn toàn an toàn về mặt vật lý (không ai đang mượn sách thật). Ngược lại, nếu còn phiếu "Đang mượn" hoặc "Quá hạn", nghĩa là đang có người cầm cuốn sách đó bên ngoài — xóa bản ghi trong database trong khi sách vật lý vẫn đang ở tay ai đó sẽ gây mất nhất quán giữa thực tế và hệ thống, không thể theo dõi được khi nào sách được trả.

Nếu kiểm tra cả "Đã trả" thì sẽ không bao giờ xóa được sách nào từng có người mượn — điều đó quá hạn chế và không phản ánh đúng logic thực tế.

**Kết quả từ câu SQL:**

```js
const DangMuon = check.recordset[0].DangMuon;
if (DangMuon > 0) {
  return res.status(400).json({
    error: `Sách đang được mượn (${DangMuon} phiếu chưa trả). Vui lòng hoàn tất trả sách trước khi xóa.`,
  });
}
```

`check.recordset[0].DangMuon` lấy giá trị số từ cột `DangMuon` trong kết quả. Nếu lớn hơn 0, server trả về HTTP 400 (Bad Request) kèm thông báo lỗi cụ thể — bao gồm cả số phiếu chưa trả. Thông báo này được nhúng trực tiếp vào template string bằng `${DangMuon}`, giúp người dùng biết còn bao nhiêu phiếu cần xử lý. `return` ngay sau đó dừng hàm — không chạy đến phần xóa.

---

### Bước 5.2 — Xóa cascade theo thứ tự: PHAT → MUON_SACH → SACH

Nếu `DangMuon = 0`, nghĩa là tất cả các phiếu mượn đã được hoàn trả. Code thực hiện xóa:

```sql
-- backend/routes/sach.js — dòng 151 (phần query xóa)

BEGIN TRANSACTION;
DELETE FROM PHAT      WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaSach = @id);
DELETE FROM MUON_SACH WHERE MaSach = @id;
DELETE FROM SACH      WHERE MaSach = @id;
COMMIT;
```

Có hai khái niệm quan trọng cần hiểu rõ ở đây: **tại sao cần transaction** và **tại sao phải xóa theo đúng thứ tự này**.

**Tại sao cần `BEGIN TRANSACTION ... COMMIT`?**

`BEGIN TRANSACTION` nói với SQL Server: "Những gì xảy ra từ đây cho đến `COMMIT` là một đơn vị công việc duy nhất — hoặc tất cả thành công, hoặc tất cả thất bại." Giả sử không có transaction: lệnh `DELETE FROM PHAT` chạy thành công (xóa các bản ghi phạt), nhưng ngay lúc đó server bị mất điện hoặc xảy ra lỗi. Lúc này `MUON_SACH` và `SACH` vẫn còn nguyên, nhưng `PHAT` đã bị xóa một phần. Database ở trạng thái không nhất quán — có những phiếu mượn không còn bản ghi phạt tương ứng dù đáng ra phải có. Transaction ngăn tình huống này: nếu bất kỳ lệnh nào trong khối thất bại, SQL Server tự động **rollback** — hoàn tác tất cả các thay đổi trước đó trong cùng transaction, trả database về trạng thái ban đầu. Chỉ khi cả ba lệnh DELETE đều thành công, `COMMIT` mới được thực thi và thay đổi mới được ghi vĩnh viễn.

**Tại sao phải xóa theo thứ tự PHAT → MUON_SACH → SACH, không được đảo ngược?**

Đây là yêu cầu bắt buộc do **ràng buộc khóa ngoại (Foreign Key Constraint)** trong database. Ba bảng liên quan có cấu trúc phụ thuộc như sau:

- Bảng `PHAT` có cột `MaMuon` tham chiếu đến cột `MaMuon` trong bảng `MUON_SACH`. Mỗi bản ghi phạt phải thuộc về một phiếu mượn — không thể tồn tại bản ghi phạt lơ lửng không có phiếu mượn cha.
- Bảng `MUON_SACH` có cột `MaSach` tham chiếu đến cột `MaSach` trong bảng `SACH`. Mỗi phiếu mượn phải gắn với một cuốn sách cụ thể — không thể tồn tại phiếu mượn cho một cuốn sách không tồn tại.

SQL Server luôn kiểm tra tính toàn vẹn tham chiếu trước khi thực hiện thay đổi. Nếu cố xóa `SACH` trước khi xóa `MUON_SACH`, SQL Server sẽ từ chối với lỗi vi phạm khóa ngoại — vì vẫn còn các bản ghi trong `MUON_SACH` đang trỏ đến `MaSach` đó. Tương tự, nếu cố xóa `MUON_SACH` trước khi xóa `PHAT`, SQL Server từ chối vì còn bản ghi trong `PHAT` đang trỏ đến `MaMuon` trong `MUON_SACH`.

Quy tắc là: **luôn xóa từ bảng con trước, bảng cha sau**. `PHAT` là con của `MUON_SACH`, xóa trước. `MUON_SACH` là con của `SACH`, xóa sau. `SACH` là bảng cha cuối cùng, xóa cuối. Đây là thứ tự bắt buộc để không vi phạm ràng buộc khóa ngoại.

**Dòng xóa đặc biệt trong `PHAT`:**

```sql
DELETE FROM PHAT WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaSach = @id);
```

Bảng `PHAT` không có cột `MaSach` trực tiếp — nó chỉ biết `MaMuon`. Vì vậy không thể viết `DELETE FROM PHAT WHERE MaSach = @id`. Thay vào đó, dùng subquery để tìm tất cả `MaMuon` trong `MUON_SACH` thuộc về `MaSach = @id`, rồi xóa tất cả bản ghi phạt có `MaMuon` nằm trong tập hợp đó. Đây là cách xóa gián tiếp qua bảng trung gian.

---

### Bước 5.3 — Xử lý lỗi từ SQL và `getSqlErrorMessage`

Nếu bất kỳ bước nào trong transaction thất bại, khối `catch` bắt lại lỗi:

```js
// backend/routes/sach.js

} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

`getSqlErrorMessage` trong `backend/db.js` dịch lỗi kỹ thuật sang thông báo tiếng Việt:

```js
// backend/db.js

const getSqlErrorMessage = (err) => {
  const message  = err?.message || '';
  const errNumber = err?.number ?? err?.originalError?.number;

  if (err?.code === 'ELOGIN' || /Login failed/i.test(message))
    return 'Không đăng nhập được SQL Server...';
  if (err?.code === 'ESOCKET' || /Failed to connect/i.test(message))
    return 'Không kết nối được SQL Server...';
  if (errNumber === 2627 || errNumber === 2601)
    return 'Dữ liệu đã tồn tại, không thể thêm trùng lặp.';
  if (errNumber === 547)
    return 'Không thể xóa vì dữ liệu này đang được sử dụng ở nơi khác trong hệ thống.';
  if (errNumber === 515)
    return 'Vui lòng điền đầy đủ các trường bắt buộc.';
  if (errNumber === 8152)
    return 'Nội dung nhập vào quá dài, vui lòng rút ngắn lại.';
  return message || 'Có lỗi khi làm việc với cơ sở dữ liệu.';
};
```

Trong ngữ cảnh xóa sách, mã lỗi đặc biệt quan trọng là `547`. Mã này là lỗi SQL Server khi vi phạm ràng buộc khóa ngoại — ví dụ nếu còn bảng nào khác trong database tham chiếu đến `MaSach` mà code chưa xử lý xóa trước. Thông báo `'Không thể xóa vì dữ liệu này đang được sử dụng ở nơi khác trong hệ thống.'` giải thích rõ vấn đề mà không lộ chi tiết kỹ thuật ra ngoài.

---

## Bước 6 — Response về đến Frontend, Axios xử lý

Sau khi `COMMIT` thành công, Express trả về:

```js
res.json({ message: 'Xóa thành công' });
```

HTTP response với status 200 bay về trình duyệt. Axios bắt và chạy qua response interceptor:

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

**Khi thành công** — interceptor chạy `res => res.data`, trả về `{ message: 'Xóa thành công' }` — phần JSON gọn gàng. `await sachAPI.delete(id)` trong `handleDelete` nhận được kết quả này và tiếp tục.

**Khi thất bại** — nếu backend trả về lỗi 400 (sách đang được mượn), interceptor đọc `err.response.data?.error`, lấy chuỗi tiếng Việt như `"Sách đang được mượn (3 phiếu chưa trả)..."`, bọc vào `new Error(msg)` và `reject`. Điều này khiến `await sachAPI.delete(id)` throw, khối `catch` trong `handleDelete` bắt lại:

```js
// frontend/src/pages/Sach.jsx — dòng 81

catch (e) { setError(e.message); }
```

`setError(e.message)` gán thông báo lỗi vào state `error`. React render lại, và thông báo lỗi xuất hiện **trên trang**, không phải trong một hộp thoại riêng:

```jsx
// frontend/src/pages/Sach.jsx — phần render thông báo lỗi trang

{error && <div className="error-message">{error}</div>}
```

**Tại sao hiển thị lỗi trên trang thay vì dùng `alert()`?** Hộp thoại `alert()` của trình duyệt chặn hoàn toàn tương tác với trang cho đến khi người dùng đóng lại, và có giao diện xấu không thể tùy chỉnh style. Hiển thị thông báo trực tiếp trên trang cho phép tùy chỉnh màu sắc, font chữ, vị trí — phù hợp với thiết kế tổng thể của ứng dụng. Người dùng có thể đọc thông báo trong khi vẫn tương tác với các phần khác của trang.

Trường hợp lỗi 401 (token hết hạn) được xử lý đặc biệt: interceptor xóa token bằng `clearAuth()` và kích hoạt sự kiện `auth-expired`. `App.jsx` lắng nghe sự kiện này và tự động chuyển người dùng về trang đăng nhập.

---

## Bước 7 — Làm mới bảng sau khi xóa thành công

```js
// frontend/src/pages/Sach.jsx — dòng 81

const handleDelete = async (id) => {
  if (!window.confirm('Xóa sách này?')) return;
  try { await sachAPI.delete(id); load(); }   // <-- load() làm mới bảng
  catch (e) { setError(e.message); }
};
```

`await sachAPI.delete(id)` đã resolve thành công. Code tiếp tục và gọi `load()` — hàm tải lại toàn bộ danh sách sách từ server:

```js
// frontend/src/pages/Sach.jsx — dòng 19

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
```

`setLoading(true)` bật trạng thái loading trong khi chờ server. Sau khi nhận danh sách mới, `setSach(res.data)` cập nhật mảng sách trong state — lần này danh sách không còn cuốn vừa bị xóa. React phát hiện state thay đổi, render lại bảng — người dùng thấy cuốn sách đó biến mất mà không cần reload trang. `setError('')` đồng thời xóa bất kỳ thông báo lỗi nào đang hiển thị, vì thao tác đã thành công.

---

## Tóm tắt toàn bộ luồng

```
[1] Người dùng nhấn nút "Xóa" trên hàng sách trong bảng
         ↓
[2] handleDelete(s.MaSach) chạy
         ↓
[3] window.confirm('Xóa sách này?') hiện hộp thoại xác nhận
         ↓ (nhấn "Hủy" → return, kết thúc, không gửi request)
         ↓ (nhấn "OK" → tiếp tục)
[4] sachAPI.delete(id) → api.delete('/sach/${id}')  [api.js]
         ↓
[5] Request interceptor gắn Authorization: Bearer <token>  [api.js]
         ↓
[6] HTTP DELETE /api/sach/:id bay đến Express server  [mạng]
         ↓
[7] express.json() xử lý request (không có body)  [index.js]
         ↓
[8] requireAuth: kiểm tra chữ ký JWT + hạn token  [auth.js]
         ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
         ↓ (nếu đúng → next())
[9] router.delete('/:id') nhận req.params.id  [routes/sach.js]
         ↓
[10] getPool() lấy connection pool SQL Server  [db.js]
         ↓
[11] SELECT SUM(CASE WHEN TrangThai IN ('Đang mượn','Quá hạn') THEN 1 ELSE 0 END)
     → đếm số phiếu mượn chưa trả
         ↓ (nếu DangMuon > 0 → res 400 + thông báo cụ thể)
         ↓     → response interceptor đọc error
         ↓     → setError(e.message) hiển thị lỗi trên trang
         ↓ (nếu DangMuon = 0 → tiếp tục)
[12] BEGIN TRANSACTION
         ↓
[13] DELETE FROM PHAT WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaSach = @id)
     → xóa bản ghi phạt (bảng con của MUON_SACH)
         ↓
[14] DELETE FROM MUON_SACH WHERE MaSach = @id
     → xóa phiếu mượn đã trả (bảng con của SACH)
         ↓
[15] DELETE FROM SACH WHERE MaSach = @id
     → xóa bản ghi sách (bảng cha)
         ↓
[16] COMMIT → ghi vĩnh viễn, mọi thứ hoặc thành công toàn bộ hoặc rollback
         ↓ (nếu lỗi FK hoặc lỗi khác → catch → getSqlErrorMessage → res 500)
         ↓ (nếu thành công → tiếp tục)
[17] res.json({ message: 'Xóa thành công' })  [routes/sach.js]
         ↓
[18] Response interceptor unwrap res.data  [api.js]
         ↓
[19] load() → GET /api/sach → setSach(res.data) → React render lại bảng
         ↓
[20] Sách đã xóa không còn xuất hiện trong bảng
```
