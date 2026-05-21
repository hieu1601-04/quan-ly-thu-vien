# Bài trình bày luồng hoạt động chức năng trả sách

Chức năng trả sách trong dự án được thực hiện ngay trên trang `frontend/src/pages/MuonSach.jsx` — người dùng không cần chuyển sang trang khác, mà nhấn trực tiếp nút "Trả sách" trên từng hàng trong bảng phiếu mượn. Đây là một luồng ngắn hơn so với tạo phiếu mượn, nhưng phức tạp hơn ở phía database do cần tính toán phạt và cập nhật nhiều bảng cùng lúc. Hãy đi theo đúng thứ tự mà hệ thống thực hiện.

---

## Bước 1 — Nút "Trả sách" chỉ hiển thị với đúng trạng thái phiếu

Sau khi `load()` hoàn thành và `setData(res.data)` cập nhật state, React render lại bảng phiếu mượn. Mỗi hàng trong bảng được render bởi đoạn JSX sau:

```jsx
// frontend/src/pages/MuonSach.jsx — phần render bảng

{data.map(m => (
  <tr key={m.MaMuon}>
    <td><span className="borrow-code">#{m.MaMuon}</span></td>
    <td>
      <div className="entity-title">{m.TenThanhVien}</div>
      <div className="entity-subtitle">{m.Email}</div>
    </td>
    <td>
      <div>{m.TenSach}</div>
      <div className="entity-subtitle">{m.TacGia}</div>
    </td>
    <td>{new Date(m.NgayMuon).toLocaleDateString('vi-VN')}</td>
    <td>
      <div>{new Date(m.NgayHenTra).toLocaleDateString('vi-VN')}</div>
      {m.SoNgayTre > 0 && m.TrangThai === 'Đang mượn' && (
        <div className="fine-danger">Trễ {m.SoNgayTre} ngày</div>
      )}
    </td>
    <td><span className={getStatusClass(m.TrangThai)}>{m.TrangThai}</span></td>
    <td>
      {(m.TrangThai === 'Đang mượn' || m.TrangThai === 'Quá hạn') && (
        <button className="btn-return" onClick={() => handleTra(m.MaMuon)}>Trả sách</button>
      )}
    </td>
  </tr>
))}
```

Điều kiện hiển thị nút "Trả sách" là `m.TrangThai === 'Đang mượn' || m.TrangThai === 'Quá hạn'`. Tại sao bao gồm cả hai trạng thái này mà không chỉ một? Vì logic nghiệp vụ rất rõ ràng: cả hai trạng thái đều có nghĩa là cuốn sách **vẫn đang ở tay người mượn** và cần được trả lại. Phân biệt giữa "Đang mượn" (chưa đến hạn) và "Quá hạn" (đã qua ngày hẹn trả) chỉ ảnh hưởng đến việc có tính phạt không — không ảnh hưởng đến quyền được trả sách. Ngược lại, phiếu có trạng thái "Đã trả" hoặc "Mất sách" không có nút — sách đã được xử lý xong, không cần thao tác gì thêm.

Logic này đúng cả từ góc độ UX: người dùng nhìn vào bảng và thấy ngay hành động nào có thể làm với từng phiếu. Phiếu có nút "Trả sách" là phiếu đang mở, cần xử lý. Phiếu không có nút là phiếu đã xong.

---

## Bước 2 — Cột SoNgayTre và cảnh báo "Trễ X ngày" màu đỏ

Nhìn vào cột ngày hẹn trả, có đoạn JSX đặc biệt:

```jsx
// frontend/src/pages/MuonSach.jsx — cột NgayHenTra

<td>
  <div>{new Date(m.NgayHenTra).toLocaleDateString('vi-VN')}</div>
  {m.SoNgayTre > 0 && m.TrangThai === 'Đang mượn' && (
    <div className="fine-danger">Trễ {m.SoNgayTre} ngày</div>
  )}
</td>
```

Cảnh báo "Trễ X ngày" màu đỏ chỉ hiển thị khi **hai điều kiện đồng thời đúng**: `m.SoNgayTre > 0` (đã qua hạn) VÀ `m.TrangThai === 'Đang mượn'`. Tại sao phải thêm điều kiện `TrangThai === 'Đang mượn'`? Vì `SoNgayTre` là kết quả của hàm `DATEDIFF(DAY, NgayHenTra, GETDATE())` — hàm này so sánh ngày hẹn trả với ngày **hôm nay**, không phải với ngày trả thực tế. Một phiếu đã trả từ tháng trước nhưng đã trễ hạn khi trả sẽ có `SoNgayTre > 0` — nhưng hiển thị "Trễ X ngày" trên phiếu đó là sai, vì sách đã được trả rồi. Điều kiện `TrangThai === 'Đang mượn'` lọc ra đúng những phiếu vẫn đang mở và đang trễ hạn — đây mới là những phiếu cần cảnh báo.

Đáng chú ý là cảnh báo không hiện với `TrangThai === 'Quá hạn'` dù trạng thái đó cũng ngụ ý đã trễ. Lý do là trạng thái "Quá hạn" bản thân nó đã là cảnh báo rõ ràng — ô trạng thái hiển thị badge màu đỏ "Quá hạn" nhờ hàm `getStatusClass`:

```js
// frontend/src/pages/MuonSach.jsx — dòng 5 đến 10

const getStatusClass = (status) => {
  if (status === 'Đang mượn') return 'status-badge status-badge--info';
  if (status === 'Đã trả') return 'status-badge status-badge--success';
  if (status === 'Quá hạn') return 'status-badge status-badge--danger';
  if (status === 'Mất sách') return 'status-badge status-badge--warning';
  return 'status-badge status-badge--muted';
};
```

Hàm này nhận chuỗi trạng thái và trả về tên CSS class tương ứng. `status-badge--danger` cho "Quá hạn" sẽ hiển thị badge màu đỏ — đủ để người dùng nhận ra. Thêm dòng "Trễ X ngày" vào phiếu "Quá hạn" sẽ dư thừa và lộn xộn về mặt thông tin. Chỉ phiếu "Đang mượn" nhưng đã qua hạn mới cần dòng cảnh báo phụ này vì badge trạng thái của nó vẫn là màu xanh.

---

## Bước 3 — window.confirm xác nhận và handleTra(id) được gọi

Khi người dùng nhấn nút "Trả sách" trên một hàng, sự kiện `onClick={() => handleTra(m.MaMuon)}` kích hoạt, truyền `m.MaMuon` là mã phiếu mượn cụ thể vào hàm:

```js
// frontend/src/pages/MuonSach.jsx — dòng 87 đến 97

const handleTra = async (id) => {
  if (!window.confirm('Xác nhận trả sách này?')) return;
  try {
    const res = await muonAPI.traSach(id);
    const d = res.data;
    if (d.SoNgayTre > 0) alert(`Trả thành công.\nTrễ ${d.SoNgayTre} ngày - Phạt: ${d.TienPhat.toLocaleString('vi-VN')} ₫`);
    else alert('Trả sách thành công.');
    load();
  } catch (e) { setError(e.message); }
};
```

Dòng đầu tiên trong hàm là `window.confirm('Xác nhận trả sách này?')` — hiển thị hộp thoại xác nhận của trình duyệt với hai nút OK và Cancel. Đây là một bước bảo vệ quan trọng. Nhấn nhầm nút "Trả sách" có thể là lỗi tay (fat finger) — đặc biệt trên màn hình di động hoặc khi thao tác nhanh. Hành động trả sách không thể hoàn tác dễ dàng: nó cập nhật trạng thái phiếu, tính phạt, và tăng số sách trong kho. Một lần confirm đơn giản ngăn được hầu hết các lỗi ngẫu nhiên. Nếu người dùng nhấn Cancel, `window.confirm` trả về `false`, điều kiện `!false` là `true`, hàm `return` ngay và không làm gì thêm.

Sau khi xác nhận, `muonAPI.traSach(id)` được gọi:

```js
// frontend/src/api.js — phần muonAPI

export const muonAPI = {
  traSach:  (id) => api.put(`/muon/${id}/tra`),
};
```

`api.put('/muon/${id}/tra')` gửi request HTTP PUT đến đường dẫn động, ví dụ `/api/muon/42/tra` nếu `id` là 42. Phương thức PUT được dùng thay vì POST vì đây là thao tác **cập nhật** một tài nguyên đã tồn tại (phiếu mượn số 42), không phải tạo mới. Không có body gửi kèm — toàn bộ thông tin cần thiết đã có trong đường dẫn URL.

---

## Bước 4 — Backend nhận request PUT, route trả sách xử lý

Request đến server Express và vào route:

```js
// backend/routes/muon.js — dòng 79 đến 89

router.put('/:id/tra', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('MaMuon', sql.Int, req.params.id)
      .execute('sp_TraSach');

    res.json({ message: 'Trả sách thành công', data: result.recordset[0] });
  } catch (err) {
    res.status(getSqlErrorStatus(err, 400)).json({ error: getSqlErrorMessage(err) });
  }
});
```

Route `/:id/tra` khớp với đường dẫn `/muon/42/tra` — Express tự động gán `42` vào `req.params.id`. Không có destructuring phức tạp như route tạo phiếu, vì route này chỉ cần một thông tin duy nhất: mã phiếu mượn. `pool.request().input('MaMuon', sql.Int, req.params.id).execute('sp_TraSach')` truyền mã phiếu vào stored procedure `sp_TraSach` dưới dạng số nguyên (`sql.Int`) và chờ kết quả.

---

## Bước 5 — Stored Procedure sp_TraSach: tính phạt và cập nhật nhiều bảng

`sp_TraSach` là stored procedure phức tạp nhất trong hệ thống vì nó cần thực hiện nhiều việc trong một transaction. Nhận tham số `@MaMuon`, nó thực hiện theo thứ tự:

**Bước đầu tiên** là lấy thông tin phiếu mượn và tính số ngày trễ:

```sql
-- Suy luận từ context — sp_TraSach (lưu trong SQL Server)
DECLARE @NgayHenTra DATE, @TrangThai NVARCHAR(50), @MaSach INT;
DECLARE @SoNgayTre INT = 0, @TienPhat DECIMAL(12,0) = 0;

SELECT @NgayHenTra = NgayHenTra, @TrangThai = TrangThai, @MaSach = MaSach
FROM MUON_SACH WHERE MaMuon = @MaMuon;

SET @SoNgayTre = DATEDIFF(DAY, @NgayHenTra, CAST(GETDATE() AS DATE));
IF @SoNgayTre < 0 SET @SoNgayTre = 0;
```

Stored procedure đọc thông tin phiếu, tính số ngày trễ. Nếu `DATEDIFF` trả về số âm (nghĩa là trả trước hạn), giá trị được đặt lại về 0 — không có phạt cho việc trả sớm.

**Bước thứ hai** là tính tiền phạt nếu có trễ:

```sql
-- Suy luận từ context
IF @SoNgayTre > 0
    SET @TienPhat = @SoNgayTre * 1000;  -- 1000 đồng mỗi ngày trễ
```

Đây là quy định nghiệp vụ: 1.000 đồng cho mỗi ngày trễ hạn. Giá trị này có thể khác nhau tùy theo cấu hình thực tế của thư viện, nhưng logic nhân số ngày với đơn giá là cố định.

**Bước thứ ba** là cập nhật trạng thái phiếu mượn:

```sql
-- Suy luận từ context
UPDATE MUON_SACH
SET TrangThai = N'Đã trả',
    NgayTraThuc = CAST(GETDATE() AS DATE)
WHERE MaMuon = @MaMuon;
```

`TrangThai` chuyển từ `'Đang mượn'` hoặc `'Quá hạn'` sang `'Đã trả'`. `NgayTraThuc` được ghi lại là ngày hôm nay — cột này trong database là `NULL` khi sách chưa trả, và có giá trị khi sách được trả. Lịch sử ngày trả thực tế quan trọng cho báo cáo và kiểm tra sau này.

**Bước thứ tư** là tăng lại số sách trong kho:

```sql
-- Suy luận từ context
UPDATE SACH SET SoLuongConLai = SoLuongConLai + 1
WHERE MaSach = @MaSach;
```

Khi tạo phiếu mượn, `SoLuongConLai` giảm đi 1. Khi trả sách, `SoLuongConLai` tăng lại 1. Cột `SoLuong` (tổng số lượng ban đầu) không bao giờ thay đổi — nó là dữ liệu lịch sử. Chỉ `SoLuongConLai` phản ánh số sách thực tế còn trong kho tại bất kỳ thời điểm nào.

**Bước thứ năm**, nếu có tiền phạt, ghi vào bảng phạt:

```sql
-- Suy luận từ context
IF @TienPhat > 0
    INSERT INTO PHAT (MaMuon, SoNgayTre, TienPhat, NgayPhat)
    VALUES (@MaMuon, @SoNgayTre, @TienPhat, GETDATE());
```

Bảng `PHAT` lưu lịch sử phạt — quan trọng cho việc kế toán, báo cáo thu phạt, và theo dõi thành viên thường xuyên trả trễ. Không ghi vào đây nếu `TienPhat = 0` để bảng không có các hàng rỗng vô nghĩa.

Toàn bộ năm bước trên — SELECT thông tin, tính phạt, UPDATE phiếu mượn, UPDATE kho sách, INSERT phạt — nằm trong một transaction. Nếu bất kỳ bước nào thất bại (ví dụ lỗi kết nối giữa chừng), toàn bộ được rollback về trạng thái ban đầu. Đây là lý do cốt lõi để dùng stored procedure thay vì thực hiện từng câu SQL riêng lẻ từ Node.js.

**Bước cuối cùng** của stored procedure là trả về dữ liệu cho backend:

```sql
-- Suy luận từ context
SELECT @SoNgayTre AS SoNgayTre, @TienPhat AS TienPhat;
```

Hai giá trị này — số ngày trễ và tiền phạt — là thông tin backend cần để trả lời frontend. Không cần trả về toàn bộ phiếu vì frontend sẽ gọi `load()` để tải lại bảng ngay sau đó.

---

## Bước 6 — Response trả về: { SoNgayTre, TienPhat } trong res.data

Backend nhận kết quả từ stored procedure và gửi về:

```js
// backend/routes/muon.js — dòng 86

res.json({ message: 'Trả sách thành công', data: result.recordset[0] });
```

`result.recordset[0]` là hàng đầu tiên trong kết quả SELECT cuối cùng của stored procedure — object có dạng `{ SoNgayTre: 3, TienPhat: 3000 }` nếu trễ 3 ngày, hoặc `{ SoNgayTre: 0, TienPhat: 0 }` nếu trả đúng hạn. Response HTTP 200 này bay qua mạng trở về trình duyệt.

Axios response interceptor (định nghĩa trong `api.js`) nhận HTTP 200 và chạy hàm `res => res.data`, unwrap body JSON từ response object Axios thành `{ message: '...', data: { SoNgayTre, TienPhat } }`. Giá trị này là kết quả của `await muonAPI.traSach(id)` trong `handleTra`.

---

## Bước 7 — Frontend nhận response: thông báo phạt bằng alert

Trở lại trong `handleTra`:

```js
// frontend/src/pages/MuonSach.jsx — dòng 89 đến 95

const res = await muonAPI.traSach(id);
const d = res.data;
if (d.SoNgayTre > 0) alert(`Trả thành công.\nTrễ ${d.SoNgayTre} ngày - Phạt: ${d.TienPhat.toLocaleString('vi-VN')} ₫`);
else alert('Trả sách thành công.');
load();
```

`const d = res.data` lấy object `{ SoNgayTre, TienPhat }` từ response. Sau đó code kiểm tra `d.SoNgayTre > 0` để quyết định thông báo nào sẽ hiển thị.

Tại sao dùng `alert()` ở đây thay vì hiển thị thông báo inline trên trang như các chức năng khác? Đây là một quyết định thiết kế UX có chủ đích. Thông báo phạt tiền là thông tin **quan trọng, không thể bỏ qua** — người thủ thư cần đọc kỹ số tiền phạt trước khi đóng thông báo để thu tiền từ thành viên. Nếu dùng thông báo inline (hiển thị trong một `div` màu xanh hay màu vàng), người dùng có thể dễ dàng bỏ qua hoặc không nhìn thấy nếu trang đang cuộn. `alert()` của trình duyệt yêu cầu người dùng **nhấn OK** để đóng — đảm bảo thông báo được đọc. Hơn nữa, đây là thông báo **thành công** kèm thông tin, không phải lỗi. `alert()` truyền đạt cảm giác hoàn thành (action done) khác với thông báo lỗi inline.

`d.TienPhat.toLocaleString('vi-VN')` định dạng số tiền theo chuẩn Việt Nam: 3000 thành `3.000`, 15000 thành `15.000`. Ký tự `\n` trong template string tạo xuống dòng trong hộp thoại alert — thông báo hiển thị trên hai dòng: "Trả thành công." và "Trễ 3 ngày - Phạt: 3.000 ₫".

Nếu không có phạt (`SoNgayTre === 0`), một alert đơn giản hơn "Trả sách thành công." được hiển thị. Luôn có alert trong cả hai trường hợp — người dùng luôn biết thao tác đã hoàn thành, không bao giờ thao tác xong mà không có phản hồi gì.

---

## Bước 8 — Xử lý khi có lỗi từ server

Nếu stored procedure `sp_TraSach` phát sinh lỗi — ví dụ mã phiếu không tồn tại, phiếu đã ở trạng thái "Đã trả" (không thể trả hai lần), hoặc lỗi kết nối database — backend trả về response lỗi:

```js
// backend/routes/muon.js — phần catch

} catch (err) {
  res.status(getSqlErrorStatus(err, 400)).json({ error: getSqlErrorMessage(err) });
}
```

`getSqlErrorStatus(err, 400)` quyết định HTTP status code: tham số thứ hai `400` là giá trị mặc định cho lỗi nghiệp vụ (như phiếu không hợp lệ), trong khi lỗi mất kết nối database trả về 503. `getSqlErrorMessage(err)` dịch lỗi kỹ thuật sang tiếng Việt.

Phía Axios response interceptor nhận HTTP 4xx hoặc 5xx, đọc `err.response.data?.error` (chuỗi lỗi từ backend), và `return Promise.reject(new Error(msg))` — ném ra một Error với message tiếng Việt. Promise bị reject này được bắt trong khối `catch` của `handleTra`:

```js
// frontend/src/pages/MuonSach.jsx — trong handleTra()

} catch (e) { setError(e.message); }
```

`setError(e.message)` cập nhật state `error` với thông báo lỗi. React render lại và hiển thị thông báo lỗi trên trang (không phải trong modal, vì không có modal nào đang mở trong luồng trả sách). Không có `alert()` cho lỗi — lỗi được hiển thị inline để người dùng thấy trong ngữ cảnh của bảng phiếu mượn, đọc xong và xử lý, không bị chặn bởi hộp thoại bắt buộc phải đóng.

---

## Bước 9 — load() làm mới bảng, phiếu chuyển sang tab "Đã trả"

Dù có phạt hay không, ngay sau khi alert được đóng (người dùng nhấn OK), `load()` được gọi:

```js
// frontend/src/pages/MuonSach.jsx — cuối handleTra()

load();
```

`load()` gọi lại `muonAPI.getAll({ trangthai: filter, page, limit: LIMIT })` với cùng bộ lọc và trang hiện tại. Phiếu vừa trả đã thay đổi trạng thái trong database từ `'Đang mượn'` (hoặc `'Quá hạn'`) sang `'Đã trả'`. Điều gì xảy ra với phiếu này trên bảng phụ thuộc vào tab đang được chọn:

- Nếu đang ở tab "Tất cả" (`filter = ''`): phiếu vẫn hiển thị nhưng trạng thái đổi sang badge màu xanh lá "Đã trả", và nút "Trả sách" biến mất vì điều kiện `TrangThai === 'Đang mượn' || TrangThai === 'Quá hạn'` không còn đúng.
- Nếu đang ở tab "Đang mượn" (`filter = 'Đang mượn'`): phiếu vừa trả hoàn toàn biến khỏi bảng, vì câu query SQL `WHERE m.TrangThai = 'Đang mượn'` không còn khớp nữa. Đây là hành vi trực quan — người dùng thấy ngay phiếu đã được xử lý xong.
- Nếu đang ở tab "Quá hạn": tương tự, phiếu biến mất khỏi danh sách quá hạn sau khi trả.
- Nếu sau đó người dùng chuyển sang tab "Đã trả": phiếu vừa trả xuất hiện ở đây, cùng với `NgayTraThuc` được điền đầy đủ.

`setData(res.data)` cập nhật state với dữ liệu mới, React render lại bảng — người dùng thấy kết quả ngay tức thì mà không cần reload trang.

---

## Tóm tắt toàn bộ luồng

```
[1] Bảng phiếu mượn hiển thị → mỗi hàng kiểm tra TrangThai
        ↓
[2] TrangThai === 'Đang mượn' || 'Quá hạn' → hiển thị nút "Trả sách"
        ↓
[3] TrangThai === 'Đang mượn' && SoNgayTre > 0 → hiển thị "Trễ X ngày" màu đỏ
        ↓
[4] Người dùng nhấn "Trả sách" → handleTra(m.MaMuon)
        ↓
[5] window.confirm('Xác nhận trả sách này?')
        ↓ (Cancel → return, không làm gì)
        ↓ (OK → tiếp tục)
[6] muonAPI.traSach(id) → api.put('/muon/42/tra')  [api.js]
        ↓
[7] Axios gắn Bearer token qua request interceptor  [api.js]
        ↓
[8] PUT /api/muon/42/tra đến Express  [mạng]
        ↓
[9] requireAuth kiểm tra JWT token  [auth.js]
        ↓
[10] router.put('/:id/tra') lấy req.params.id = 42  [routes/muon.js]
        ↓
[11] pool.request().input('MaMuon', 42).execute('sp_TraSach')  [SQL Server]
        ↓
[12] sp_TraSach: SELECT thông tin phiếu + tính SoNgayTre
        ↓
[13] IF SoNgayTre > 0 → TienPhat = SoNgayTre × 1000
        ↓
[14] UPDATE MUON_SACH SET TrangThai='Đã trả', NgayTraThuc=GETDATE()
        ↓ (cùng transaction với bước tiếp theo)
[15] UPDATE SACH SET SoLuongConLai = SoLuongConLai + 1
        ↓
[16] IF TienPhat > 0 → INSERT INTO PHAT (MaMuon, SoNgayTre, TienPhat)
        ↓ (tất cả 3 bước trên atomic — rollback nếu lỗi)
[17] SELECT SoNgayTre, TienPhat → trả về cho backend
        ↓
[18] res.json({ message, data: { SoNgayTre, TienPhat } }) → HTTP 200
        ↓ (nếu lỗi: catch → getSqlErrorMessage → 400 + error JSON → setError)
[19] Axios response interceptor unwrap res.data  [api.js]
        ↓
[20] const d = res.data = { SoNgayTre, TienPhat }  [handleTra]
        ↓
[21] d.SoNgayTre > 0?
        ↓ Có → alert('Trả thành công.\nTrễ X ngày - Phạt: Y ₫')
        ↓ Không → alert('Trả sách thành công.')
        ↓
[22] Người dùng nhấn OK đóng alert
        ↓
[23] load() → GET /api/muon → bảng cập nhật
        ↓
[24] Phiếu vừa trả: badge đổi sang "Đã trả", nút "Trả sách" biến mất ✅
     (hoặc biến hẳn khỏi bảng nếu đang lọc theo tab "Đang mượn"/"Quá hạn")
```
