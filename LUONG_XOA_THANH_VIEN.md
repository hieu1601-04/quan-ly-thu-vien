# Bài trình bày luồng hoạt động chức năng xóa thành viên

Chức năng xóa thành viên có vẻ đơn giản nhất trong ba chức năng quản lý thành viên — không cần form, không cần nhập liệu. Tuy nhiên, đây lại là chức năng có logic backend phức tạp nhất, đòi hỏi nhiều bước kiểm tra và xử lý cẩn thận trước khi thực sự xóa dữ liệu. Lý do là thành viên trong hệ thống thư viện có quan hệ với nhiều bảng dữ liệu khác — mượn sách, phạt tiền — và xóa sai cách có thể để lại "dữ liệu mồ côi" hoặc vi phạm ràng buộc khóa ngoại của database. Hãy đi theo đúng thứ tự mà máy tính thực hiện để hiểu tại sao mỗi bước đều cần thiết.

---

## Bước 1 — Người dùng nhấn nút "Xóa" trên một hàng

Trên giao diện bảng danh sách thành viên của trang `frontend/src/pages/ThanhVien.jsx`, mỗi hàng có một nút "Xóa". Khi người dùng nhấn, React gọi hàm `handleDelete` với ID của thành viên đó:

```js
// frontend/src/pages/ThanhVien.jsx — hàm handleDelete

const handleDelete = async (id) => {
  if (!window.confirm('Xóa thành viên này?')) return;
  try {
    await thanhVienAPI.delete(id);
    load();
  } catch (e) {
    setError(e.message);
  }
};
```

Dòng đầu tiên trong hàm là `window.confirm('Xóa thành viên này?')` — đây là hộp thoại xác nhận do trình duyệt cung cấp, hiển thị hai nút "OK" và "Cancel". Nếu người dùng nhấn "Cancel", `window.confirm` trả về `false`, điều kiện `!false` là `true`, và lệnh `return` kết thúc hàm ngay lập tức — không có gì xảy ra. Chỉ khi người dùng nhấn "OK" thì code mới tiếp tục chạy xuống dưới.

Đây là lớp bảo vệ quan trọng ở giao diện: xóa là hành động không thể hoàn tác dễ dàng. Một cái nhấn vô tình vào nút "Xóa" mà không có bước xác nhận sẽ gây mất dữ liệu ngay lập tức. `window.confirm` là cách nhanh nhất để tạo checkpoint này mà không cần xây dựng thêm một modal riêng cho xóa. Cũng cần lưu ý rằng hộp thoại `confirm` là **synchronous** — JavaScript dừng hoàn toàn tại dòng đó và chờ người dùng phản hồi, không chạy code nào khác trong lúc chờ.

---

## Bước 2 — Gọi API xóa thành viên

Sau khi người dùng xác nhận, code gọi:

```js
await thanhVienAPI.delete(id);
```

Hàm `delete` được định nghĩa trong `frontend/src/api.js`:

```js
// frontend/src/api.js — thanhVienAPI.delete

export const thanhVienAPI = {
  getAll: (params)   => api.get('/thanhvien', { params }),
  create: (data)     => api.post('/thanhvien', data),
  update: (id, data) => api.put(`/thanhvien/${id}`, data),
  delete: (id)       => api.delete(`/thanhvien/${id}`),
};
```

`api.delete('/thanhvien/15')` (giả sử `id = 15`) gửi HTTP request `DELETE` đến đường dẫn `/api/thanhvien/15`. Phương thức `DELETE` theo ngữ nghĩa REST có nghĩa là xóa tài nguyên có ID đó. ID được nhúng thẳng vào URL — không cần body JSON vì không có dữ liệu nào cần gửi kèm, chỉ cần biết xóa cái gì.

Trước khi request rời trình duyệt, request interceptor tự động gắn token JWT vào header:

```js
// frontend/src/api.js — request interceptor

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

Request DELETE cũng cần token như mọi request khác — đây là bảo vệ phía mạng, đảm bảo chỉ người dùng đã đăng nhập mới gửi được lệnh xóa đến server.

---

## Bước 3 — Backend nhận request DELETE, qua requireAuth

Request đến server Express, qua middleware `cors` và `requireAuth` như mọi route khác được đăng ký trong `backend/index.js`:

```js
// backend/index.js

app.use('/api/thanhvien', requireAuth, require('./routes/thanhvien'));
```

`requireAuth` kiểm tra token JWT: xác thực chữ ký, kiểm tra hạn dùng. Nếu token không hợp lệ hoặc đã hết hạn, server trả về 401 ngay tại đây — request không bao giờ đến được route xóa. Đây là lớp bảo vệ thứ hai ở phía server, bổ sung cho lớp bảo vệ giao diện đã có từ trước.

---

## Bước 4 — Route xóa thành viên bắt đầu xử lý

Request hợp lệ đến route `DELETE /:id` trong `backend/routes/thanhvien.js`:

```js
// backend/routes/thanhvien.js — dòng 99

router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    // Bước 4.1: Kiểm tra còn mượn chưa trả
    const check = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT SUM(CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END) AS DangMuon
        FROM MUON_SACH WHERE MaTV = @id
      `);

    const DangMuon = check.recordset[0].DangMuon;
    if (DangMuon > 0) {
      return res.status(400).json({
        error: `Thành viên đang mượn ${DangMuon} cuốn sách chưa trả. Vui lòng hoàn tất trả sách trước khi xóa.`,
      });
    }

    // Bước 4.2: Xóa cascade trong transaction
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        BEGIN TRANSACTION;
        DELETE FROM PHAT    WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id);
        DELETE FROM MUON_SACH WHERE MaTV = @id;
        DELETE FROM THANH_VIEN WHERE MaTV = @id;
        COMMIT;
      `);
    res.json({ message: 'Xóa thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});
```

Route này chia thành hai giai đoạn hoàn toàn khác nhau: trước tiên **kiểm tra điều kiện**, sau đó mới **thực hiện xóa**. Hai giai đoạn này không thể đảo ngược thứ tự.

---

## Bước 5 — Kiểm tra điều kiện: thành viên có đang mượn sách không

```js
const check = await pool.request()
  .input('id', sql.Int, req.params.id)
  .query(`
    SELECT SUM(CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END) AS DangMuon
    FROM MUON_SACH WHERE MaTV = @id
  `);
```

Câu truy vấn này đếm số phiếu mượn **đang còn hiệu lực** của thành viên. Hiểu rõ logic SQL ở đây rất quan trọng:

`CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END` — với mỗi hàng trong bảng `MUON_SACH` của thành viên, nếu trạng thái là `'Đang mượn'` hoặc `'Quá hạn'` thì tính là 1, ngược lại là 0. `SUM(...)` cộng tất cả các số đó lại. Kết quả là tổng số phiếu mượn chưa trả.

### Tại sao chỉ đếm 'Đang mượn' và 'Quá hạn' — cho phép xóa nếu chỉ có lịch sử đã trả

Đây là điểm thiết kế quan trọng cần suy nghĩ kỹ. Bảng `MUON_SACH` lưu **toàn bộ lịch sử** mượn sách — bao gồm cả các lần đã trả xong. Nếu điều kiện là "không được có bất kỳ bản ghi nào trong MUON_SACH", thì thành viên đã từng mượn sách dù đã trả hết cũng không thể xóa được — đây là quá nghiêm ngặt và không hợp lý về nghiệp vụ.

Logic đúng là: nếu thành viên còn đang giữ sách của thư viện chưa trả (trạng thái `'Đang mượn'` hoặc đã quá hạn nhưng chưa trả `'Quá hạn'`), thì không được phép xóa — vì thành viên còn trách nhiệm chưa hoàn thành với thư viện. Nhưng nếu mọi lần mượn đều đã kết thúc (trạng thái `'Đã trả'`), thì dù có bao nhiêu lịch sử mượn cũng không cản trở việc xóa — thành viên không còn nợ gì thư viện.

Cách này khác với logic xóa sách: khi xóa sách, hệ thống có thể kiểm tra toàn bộ bất kỳ bản ghi mượn nào để đảm bảo sách không vướng bận gì. Còn với thành viên, ranh giới rõ ràng hơn: sách đang mượn là vật chất thực tế chưa được hoàn trả — đây mới là điều kiện ngăn cản.

### Nếu DangMuon > 0: trả lỗi 400 với thông báo cụ thể

```js
const DangMuon = check.recordset[0].DangMuon;
if (DangMuon > 0) {
  return res.status(400).json({
    error: `Thành viên đang mượn ${DangMuon} cuốn sách chưa trả. Vui lòng hoàn tất trả sách trước khi xóa.`,
  });
}
```

`check.recordset[0].DangMuon` lấy giá trị tổng từ câu query. Lưu ý rằng `SUM()` trong SQL luôn trả về một giá trị số (có thể là 0 nếu không có hàng nào thỏa điều kiện, hoặc `NULL` nếu bảng rỗng với điều kiện WHERE không khớp hàng nào — nhưng `SUM` của tập rỗng là `NULL`). Code cần xử lý trường hợp này nhưng trong thực tế nếu thành viên không có phiếu mượn nào, `SUM` trả về `NULL`, và `NULL > 0` là `false` trong JavaScript nên điều kiện không kích hoạt — an toàn.

Khi `DangMuon > 0`, server trả về HTTP status 400 (Bad Request) — không phải 500, vì đây không phải lỗi hệ thống mà là lỗi nghiệp vụ do dữ liệu không thỏa điều kiện. Thông báo lỗi được viết rõ ràng với số lượng cụ thể: `"Thành viên đang mượn 3 cuốn sách chưa trả. Vui lòng hoàn tất trả sách trước khi xóa."` — người quản lý biết chính xác vấn đề là gì và cần làm gì tiếp theo.

---

## Bước 6 — Xóa cascade trong transaction

Nếu `DangMuon === 0` (hoặc `null`), code tiếp tục đến bước xóa thực sự:

```js
await pool.request()
  .input('id', sql.Int, req.params.id)
  .query(`
    BEGIN TRANSACTION;
    DELETE FROM PHAT      WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id);
    DELETE FROM MUON_SACH WHERE MaTV = @id;
    DELETE FROM THANH_VIEN WHERE MaTV = @id;
    COMMIT;
  `);
```

Đây là bốn câu lệnh SQL chạy trong một khối duy nhất, theo thứ tự cụ thể và trong một transaction. Cần hiểu rõ cả hai khía cạnh: **tại sao thứ tự xóa phải như vậy** và **tại sao cần transaction**.

### Tại sao xóa theo thứ tự PHAT → MUON_SACH → THANH_VIEN

Trong database, các bảng có quan hệ khóa ngoại (foreign key) tạo thành chuỗi phụ thuộc:

- Bảng `PHAT` (phạt tiền) có khóa ngoại `MaMuon` trỏ đến bảng `MUON_SACH`.
- Bảng `MUON_SACH` (phiếu mượn) có khóa ngoại `MaTV` trỏ đến bảng `THANH_VIEN`.

Ràng buộc khóa ngoại trong SQL Server có nghĩa là: **không thể xóa một hàng cha nếu còn hàng con trỏ đến nó**. Nếu cố xóa thành viên trong khi bảng `MUON_SACH` còn hàng có `MaTV` bằng ID đó, SQL Server sẽ báo lỗi vi phạm ràng buộc khóa ngoại (FK constraint violation) và từ chối.

Vì vậy phải xóa từ con đến cha — từ đầu cuối của chuỗi phụ thuộc ngược trở về gốc:

**Bước đầu tiên — xóa PHAT:** Bảng phạt phụ thuộc vào `MUON_SACH`. Câu `DELETE FROM PHAT WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id)` xóa tất cả bản ghi phạt tiền liên quan đến các phiếu mượn của thành viên. Subquery `SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id` tìm toàn bộ mã phiếu mượn của thành viên, rồi `DELETE FROM PHAT WHERE MaMuon IN (...)` xóa các bản ghi phạt tương ứng.

**Bước hai — xóa MUON_SACH:** Sau khi bảng `PHAT` đã không còn hàng nào trỏ vào các phiếu mượn của thành viên, `DELETE FROM MUON_SACH WHERE MaTV = @id` có thể xóa an toàn tất cả lịch sử mượn sách của thành viên.

**Bước ba — xóa THANH_VIEN:** Sau khi bảng `MUON_SACH` đã không còn hàng nào trỏ vào thành viên, `DELETE FROM THANH_VIEN WHERE MaTV = @id` xóa chính hàng thành viên đó.

Nếu đảo ngược thứ tự — ví dụ xóa `THANH_VIEN` trước — SQL Server sẽ báo lỗi vì còn hàng trong `MUON_SACH` đang tham chiếu đến thành viên đó qua khóa ngoại. Database bảo vệ tính toàn vẹn dữ liệu bằng cách không cho phép vi phạm ràng buộc này.

### Tại sao cần TRANSACTION

```sql
BEGIN TRANSACTION;
  DELETE FROM PHAT      WHERE ...;
  DELETE FROM MUON_SACH WHERE ...;
  DELETE FROM THANH_VIEN WHERE ...;
COMMIT;
```

`BEGIN TRANSACTION` và `COMMIT` bao bọc ba câu DELETE thành một đơn vị công việc nguyên tử (atomic unit). Điều này giải quyết một vấn đề thực tế quan trọng: **điều gì xảy ra nếu lỗi xảy ra giữa chừng?**

Hãy tưởng tượng câu DELETE đầu tiên (`PHAT`) thành công, câu thứ hai (`MUON_SACH`) thành công, nhưng câu thứ ba (`THANH_VIEN`) thất bại vì lý do nào đó — chẳng hạn mất kết nối tạm thời hoặc lỗi deadlock. Nếu không có transaction, database sẽ ở trạng thái dở dang: dữ liệu phạt và lịch sử mượn sách đã bị xóa, nhưng bản ghi thành viên vẫn còn. Đây là tình trạng dữ liệu không nhất quán — thành viên tồn tại nhưng mất toàn bộ lịch sử.

Với transaction, SQL Server đảm bảo một trong hai điều: hoặc là **tất cả thành công** (cả ba DELETE đều hoàn thành, gọi `COMMIT` để xác nhận vĩnh viễn) hoặc là **tất cả thất bại** (nếu bất kỳ câu nào lỗi, SQL Server tự động `ROLLBACK` — hoàn tác mọi thay đổi về trạng thái ban đầu, như chưa có gì xảy ra). Đây là tính chất **ACID** (Atomicity, Consistency, Isolation, Durability) của hệ quản trị cơ sở dữ liệu — đảm bảo dữ liệu luôn ở trạng thái nhất quán dù có lỗi xảy ra.

Cần lưu ý rằng trong code trên, phần `ROLLBACK` không được viết tường minh trong câu query. Nếu bất kỳ câu DELETE nào trong transaction báo lỗi, SQL Server sẽ throw exception, khối `catch (err)` của JavaScript bắt lại, và vì chưa có `COMMIT` nên SQL Server tự động rollback toàn bộ transaction đang dở. Đây là hành vi mặc định an toàn của SQL Server với transaction chưa được commit.

---

## Bước 7 — Trả kết quả về frontend

```js
res.json({ message: 'Xóa thành công' });
```

Nếu cả ba DELETE đều thành công và `COMMIT` hoàn thành, server trả về HTTP 200 với thông báo đơn giản. Không cần trả về dữ liệu gì thêm — frontend chỉ cần biết thao tác thành công hay không.

---

## Bước 8 — Xử lý lỗi tổng thể

```js
} catch (err) {
  res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
}
```

Khối `catch` bắt mọi lỗi có thể xảy ra trong toàn bộ route: mất kết nối database khi `getPool()`, lỗi kiểm tra `DangMuon`, lỗi trong transaction, lỗi SQL không ngờ tới. `getSqlErrorStatus(err)` quyết định mã HTTP: 503 nếu mất kết nối SQL Server, 500 cho các lỗi server khác. `getSqlErrorMessage(err)` dịch thông báo lỗi kỹ thuật sang tiếng Việt. Tuy nhiên lỗi `DangMuon > 0` được xử lý sớm hơn bằng `return res.status(400)...` riêng — vì đây là lỗi nghiệp vụ đã lường trước, không phải lỗi ngoài ý muốn.

---

## Bước 9 — Response về đến Frontend, Axios xử lý

Axios bắt response và chạy qua response interceptor:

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

**Khi thành công (HTTP 200)** — `res => res.data` trả về `{ message: 'Xóa thành công' }`. Trong `handleDelete`, `await thanhVienAPI.delete(id)` resolve thành công, code chạy xuống dòng tiếp theo.

**Khi thất bại (HTTP 400 — DangMuon > 0)** — interceptor đọc `err.response.data?.error` và lấy được thông báo `"Thành viên đang mượn 3 cuốn sách chưa trả..."`. Interceptor tạo `new Error(msg)` với thông báo đó và `return Promise.reject(...)`. Trong `handleDelete`, khối `catch (e)` bắt lỗi này và gọi `setError(e.message)`.

**Khi thất bại (HTTP 500 — lỗi server)** — tương tự, nhưng thông báo là lỗi hệ thống.

---

## Bước 10 — Hiển thị lỗi hoặc làm mới danh sách

```js
// frontend/src/pages/ThanhVien.jsx — handleDelete

const handleDelete = async (id) => {
  if (!window.confirm('Xóa thành viên này?')) return;
  try {
    await thanhVienAPI.delete(id);
    load(); // ✅ thành công → tải lại danh sách
  } catch (e) {
    setError(e.message); // ❌ thất bại → hiện lỗi inline trên trang
  }
};
```

Có hai nhánh kết quả hoàn toàn khác nhau:

**Nhánh thành công:** `load()` được gọi — hàm tải lại danh sách thành viên từ server. Lần này server trả về danh sách không còn thành viên vừa xóa. `setData(res.data)` cập nhật state, React render lại bảng, hàng thành viên biến mất khỏi danh sách. Không có thông báo "xóa thành công" hiện ra — sự biến mất của hàng trên bảng là xác nhận trực quan đủ rõ.

**Nhánh thất bại:** `setError(e.message)` lưu thông báo lỗi vào state `error`. Ở phần render của component, thông báo lỗi được hiển thị ngay trên trang (không phải trong modal vì xóa không có modal):

```jsx
{error && <div className="error-message">{error}</div>}
```

Người dùng thấy thông báo đỏ trực tiếp trên trang, ví dụ: `"Thành viên đang mượn 3 cuốn sách chưa trả. Vui lòng hoàn tất trả sách trước khi xóa."` — đây là thông báo được backend tạo ra với số lượng cụ thể, rất rõ ràng về nguyên nhân và hành động cần làm tiếp theo.

Thông báo lỗi này sẽ tồn tại cho đến khi người dùng thực hiện thao tác khác (mở form thêm, mở form sửa, hay xóa thành viên khác) vì `setError('')` chỉ được gọi trong `openAdd`, `openEdit`, hoặc `closeModal`. Điều này cho phép người dùng đọc và hiểu thông báo lỗi trước khi thực hiện bước tiếp theo.

---

## Tóm tắt toàn bộ luồng

```
[1] Nhấn "Xóa" trên hàng thành viên X → handleDelete(id) chạy
        ↓
[2] window.confirm('Xóa thành viên này?') → hộp thoại xác nhận
        ↓ (nhấn "Cancel" → return, không làm gì)
        ↓ (nhấn "OK" → tiếp tục)
[3] thanhVienAPI.delete(id) → api.delete('/thanhvien/15')  [api.js]
        ↓
[4] Request interceptor gắn Authorization: Bearer <token>  [api.js]
        ↓
[5] HTTP DELETE /api/thanhvien/15 bay đến Express server
        ↓
[6] express.json() (không cần đọc body DELETE nhưng middleware vẫn chạy)  [index.js]
        ↓
[7] requireAuth kiểm tra token  [auth.js]
        ↓ (nếu sai → 401, interceptor xóa token, auth-expired)
        ↓ (nếu đúng → next())
[8] router.delete('/:id') bắt đầu xử lý  [routes/thanhvien.js — dòng 99]
        ↓
[9] getPool() lấy connection pool SQL Server  [db.js]
        ↓
[10] Truy vấn kiểm tra DangMuon:
        SELECT SUM(CASE WHEN TrangThai IN ('Đang mượn','Quá hạn') THEN 1 ELSE 0 END)
        FROM MUON_SACH WHERE MaTV = @id
        Chỉ đếm 2 trạng thái chưa trả — cho phép xóa nếu chỉ có lịch sử đã trả
        ↓
[11a] DangMuon > 0 → res.status(400).json({ error: 'Đang mượn N cuốn...' })
        ↓ interceptor đọc error → catch(e) → setError(e.message)
        ↓ Thông báo lỗi hiển thị inline trên trang ThanhVien ❌
        
[11b] DangMuon = 0 → tiếp tục xóa cascade trong TRANSACTION:
        ↓
[12] BEGIN TRANSACTION  [SQL Server]
        ↓
[13] DELETE FROM PHAT WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id)
        Xóa dữ liệu con của con trước — phạt phụ thuộc vào phiếu mượn
        ↓
[14] DELETE FROM MUON_SACH WHERE MaTV = @id
        Xóa dữ liệu con tiếp theo — phiếu mượn phụ thuộc vào thành viên
        ↓
[15] DELETE FROM THANH_VIEN WHERE MaTV = @id
        Xóa chính thành viên — bảng cha, xóa sau cùng
        ↓
[16] COMMIT — xác nhận toàn bộ 3 DELETE vĩnh viễn
        (nếu bất kỳ bước nào lỗi → tự động ROLLBACK, không mất dữ liệu)
        ↓
[17] res.json({ message: 'Xóa thành công' }) — HTTP 200
        ↓
[18] Response interceptor unwrap res.data  [api.js]
        ↓
[19] load() gọi GET /api/thanhvien tải danh sách mới  [ThanhVien.jsx]
        ↓
[20] setData(res.data) → React render lại bảng
        ↓
[21] Hàng thành viên biến mất khỏi danh sách ✅
```

---

## Dòng code cốt lõi của chức năng

Dòng code quan trọng nhất của chức năng xóa thành viên nằm trong `backend/routes/thanhvien.js` — là toàn bộ khối cascade delete trong transaction:

```sql
BEGIN TRANSACTION;
DELETE FROM PHAT      WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaTV = @id);
DELETE FROM MUON_SACH WHERE MaTV = @id;
DELETE FROM THANH_VIEN WHERE MaTV = @id;
COMMIT;
```

Bốn dòng SQL này thể hiện hai nguyên tắc thiết yếu khi xóa dữ liệu có quan hệ trong database: **xóa theo đúng thứ tự FK chain** (con trước, cha sau) để không vi phạm ràng buộc khóa ngoại, và **bọc trong transaction** để đảm bảo tính nguyên tử — hoặc tất cả thành công hoặc tất cả thất bại, không bao giờ để database ở trạng thái dở dang. Trước khi chạy đến bốn dòng này, điều kiện kiểm tra `DangMuon` đảm bảo tài sản của thư viện (sách đang được mượn) không bị bỏ lại không có chủ sau khi thành viên bị xóa.
