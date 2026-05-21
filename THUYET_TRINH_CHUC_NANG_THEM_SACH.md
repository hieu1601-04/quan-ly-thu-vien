# Bài trình bày luồng hoạt động chức năng thêm sách

Chức năng thêm sách trong dự án của em bắt đầu từ phía giao diện React, cụ thể là file `frontend/src/pages/Sach.jsx`. Đây là trang quản lý sách, nơi hiển thị danh sách sách hiện có và cũng là nơi người dùng thao tác để thêm một cuốn sách mới vào hệ thống.

Khi trang quản lý sách được mở, component `Sach` sẽ được render. Ngay từ đầu file, chương trình khai báo một object tên là `initForm` ở dòng 5. Object này đóng vai trò là dữ liệu mặc định của form thêm sách. Trong đó có các trường như `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `MaTheLoai`, `SoLuong` và `GiaTri`. Đây chính là những thông tin mà người dùng sẽ nhập khi thêm một cuốn sách mới. Ban đầu các trường chữ để rỗng, riêng `SoLuong` được đặt mặc định là `1`, nghĩa là nếu người dùng không sửa thì hệ thống hiểu số lượng sách nhập vào là một cuốn.

Trong component `Sach`, chương trình dùng nhiều state để quản lý dữ liệu. State `sach` dùng để lưu danh sách sách đang hiển thị trên bảng. State `theLoai` dùng để lưu danh sách thể loại, phục vụ cho combobox chọn thể loại khi thêm sách. State `modal` dùng để xác định modal đang đóng hay mở, và nếu mở thì đang ở chế độ thêm hay sửa. State quan trọng nhất trong chức năng thêm sách là `form`, được khai báo bằng `useState(initForm)`. State này lưu toàn bộ dữ liệu người dùng đang nhập trong form.

Trước khi người dùng thêm sách, chương trình cần lấy danh sách thể loại để đưa vào ô chọn thể loại. Việc này được xử lý bằng `useEffect` ở dòng 39 đến dòng 48 trong `Sach.jsx`. Nếu người dùng chưa đăng nhập thì chương trình không tải thể loại. Nếu đã đăng nhập, dòng 45 gọi `theLoaiAPI.getAll()`, sau đó dòng 46 lưu kết quả vào state `theLoai`. Nhờ vậy, khi mở form thêm sách, combobox thể loại sẽ có dữ liệu để người dùng chọn.

Trên giao diện trang quản lý sách, nút thêm sách nằm ở dòng 77 trong `Sach.jsx`. Nút này chỉ hiển thị khi biến `isAuthenticated` là đúng, tức là người dùng đã đăng nhập. Khi người dùng bấm vào nút `+ Thêm sách`, sự kiện `onClick` sẽ gọi hàm `openAdd`.

Hàm `openAdd` nằm ở dòng 50. Khi hàm này chạy, nó thực hiện ba việc. Thứ nhất, `setForm(initForm)` đưa form về trạng thái ban đầu để đảm bảo form thêm sách đang trống, không bị dính dữ liệu cũ. Thứ hai, `setModal('add')` chuyển trạng thái modal sang chế độ thêm sách. Thứ ba, `setError('')` xóa lỗi cũ nếu trước đó có lỗi. Sau khi `modal` được set thành `'add'`, React render lại component và điều kiện hiển thị modal ở dòng 142 trở thành đúng, nên form thêm sách xuất hiện trên màn hình.

Phần modal thêm sách nằm từ dòng 142 đến dòng 179 trong `Sach.jsx`. Dòng 143 truyền tiêu đề cho modal. Nếu `modal === 'add'` thì tiêu đề là thêm sách mới. Bên trong modal là các input để nhập thông tin sách. Các input này đều là controlled input, nghĩa là giá trị hiển thị trên input được lấy từ state `form`, và mỗi khi người dùng nhập thì state `form` được cập nhật lại.

Ví dụ, trường tên sách nằm ở dòng 145 đến dòng 147. Input ở dòng 146 có `value={form.TenSach}`, nghĩa là giá trị của ô nhập lấy từ `form.TenSach`. Khi người dùng gõ vào ô này, sự kiện `onChange` chạy và gọi `setForm({ ...form, TenSach: e.target.value })`. Câu lệnh này tạo một object form mới, giữ nguyên các trường cũ bằng `...form`, sau đó cập nhật riêng trường `TenSach` bằng giá trị người dùng vừa nhập.

Trường tác giả hoạt động tương tự ở dòng 148 đến dòng 150. Khi người dùng nhập tác giả, chương trình cập nhật `form.TacGia`. Trường nhà xuất bản ở dòng 152 đến dòng 154 cập nhật `form.NhaXuatBan`. Trường năm xuất bản ở dòng 155 đến dòng 157 là input kiểu `number`, cập nhật `form.NamXuatBan`.

Đến phần thể loại, dòng 159 đến dòng 164 hiển thị một thẻ `select`. Giá trị được chọn lưu trong `form.MaTheLoai`. Danh sách option được tạo từ state `theLoai` ở dòng 162 bằng cách dùng `theLoai.map(...)`. Người dùng nhìn thấy tên thể loại, nhưng giá trị thật được lưu và gửi đi là `MaTheLoai`. Đây là mã thể loại, sau này backend sẽ lưu vào cột `MaTheLoai` trong bảng `SACH`.

Trường số lượng nằm ở dòng 166 đến dòng 168. Đây là input kiểu `number`, có `min="1"` để phía giao diện không cho nhập số nhỏ hơn 1. Khi người dùng nhập số lượng, chương trình cập nhật `form.SoLuong`. Trường giá trị nằm ở dòng 169 đến dòng 171, cũng là input kiểu `number`, dùng để cập nhật `form.GiaTri`.

Sau khi người dùng nhập xong thông tin sách, người dùng bấm nút `Thêm sách` ở dòng 175 đến dòng 177. Nút này có sự kiện `onClick={handleSubmit}`, nên khi bấm vào, hàm `handleSubmit` được gọi.

Hàm `handleSubmit` nằm ở dòng 54 đến dòng 60 trong `Sach.jsx`. Đây là hàm quyết định dữ liệu form sẽ được gửi đi để thêm mới hay cập nhật. Ở dòng 56, chương trình kiểm tra nếu `modal === 'add'` thì gọi `sachAPI.create(form)`. Đây là dòng quan trọng nhất ở frontend đối với chức năng thêm sách, vì tại đây dữ liệu trong state `form` bắt đầu được chuyển từ giao diện sang tầng gọi API. Nếu modal không phải chế độ thêm thì chương trình sẽ gọi API cập nhật ở dòng 57, nhưng trong chức năng đang trình bày thì trường hợp chạy là dòng 56.

Khi `sachAPI.create(form)` được gọi, chương trình chuyển sang file `frontend/src/api.js`. Trong file này, dòng 3 tạo một axios instance với `baseURL` là `/api`. Điều đó có nghĩa là mọi request gọi qua instance này đều bắt đầu bằng `/api`. Vì vậy, khi gọi `/sach`, đường dẫn thực tế sẽ là `/api/sach`.

Trong `api.js`, object `sachAPI` được khai báo từ dòng 46 đến dòng 52. Riêng chức năng thêm sách nằm ở dòng 49: `create: (data) => api.post('/sach', data)`. Dòng này nhận dữ liệu `form` từ `Sach.jsx`, đặt tên tham số là `data`, rồi dùng axios gửi request `POST` đến đường dẫn `/sach`. Do axios instance đã có `baseURL: '/api'`, request thực tế gửi đi là `POST /api/sach`. Phần `data` chính là body JSON của request, chứa các trường như `TenSach`, `TacGia`, `MaTheLoai`, `SoLuong` và `GiaTri`.

Trước khi request được gửi đi, axios interceptor ở dòng 22 đến dòng 26 trong `api.js` sẽ chạy. Interceptor này lấy token đăng nhập từ localStorage bằng `getStoredAuth()?.token`. Nếu có token, dòng 24 gắn token vào header `Authorization` theo dạng `Bearer <token>`. Việc này cần thiết vì backend đang yêu cầu người dùng phải đăng nhập mới được thao tác với API sách. Nếu request không có token hợp lệ, backend sẽ chặn và không cho thêm sách.

Sau khi axios gửi request `POST /api/sach`, request đi sang backend Node.js Express. Backend được khởi tạo trong file `backend/index.js`. Ở dòng 10, backend cấu hình CORS để cho phép frontend ở `http://localhost:3000` gọi sang. Ở dòng 11, backend dùng `express.json()`. Dòng này rất quan trọng vì nó giúp Express đọc được body JSON mà frontend gửi lên. Nếu không có `express.json()`, dữ liệu gửi từ form có thể không đọc được trong `req.body`.

Route sách được gắn ở dòng 15 của `backend/index.js`: `app.use('/api/sach', requireAuth, require('./routes/sach'))`. Dòng này có ba ý chính. Phần `'/api/sach'` nói rằng mọi request bắt đầu bằng `/api/sach` sẽ đi vào route này. Middleware `requireAuth` kiểm tra token đăng nhập trước khi cho request đi tiếp. Nếu token hợp lệ, Express mới chuyển request sang file `backend/routes/sach.js`.

Vì frontend gửi request `POST /api/sach`, Express khớp với dòng 15 trong `index.js`, chạy `requireAuth`, sau đó chuyển sang router trong `routes/sach.js`. Trong file `routes/sach.js`, route xử lý thêm sách nằm ở dòng 85 với câu lệnh `router.post('/', async (req, res) => { ... })`. Dấu `/` ở đây kết hợp với prefix `/api/sach` từ `index.js`, nên route đầy đủ là `POST /api/sach`.

Khi request đi vào route thêm sách, dòng 87 lấy dữ liệu từ `req.body` bằng cú pháp destructuring: `const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;`. Đây là chỗ backend nhận lại đúng các trường mà frontend đã gửi trong object `form`. Ví dụ `form.TenSach` ở frontend sang backend trở thành `req.body.TenSach`, rồi được gán vào biến `TenSach`. Tương tự, `form.MaTheLoai` trở thành biến `MaTheLoai`, `form.SoLuong` trở thành biến `SoLuong`.

Sau khi lấy dữ liệu từ request, dòng 88 gọi `const pool = await getPool();`. Hàm `getPool` được định nghĩa trong file `backend/db.js`. Trong `db.js`, cấu hình kết nối SQL Server nằm ở dòng 44 đến dòng 61, gồm server, user, password, database, port và cấu hình pool. Hàm `getPool` nằm ở dòng 65 đến dòng 71. Nếu chưa có connection pool thì dòng 67 gọi `sql.connect(config)` để kết nối tới SQL Server. Nếu đã có pool rồi thì hàm trả lại pool cũ để tái sử dụng. Nhờ vậy backend không phải tạo kết nối mới cho mỗi request.

Sau khi có `pool`, dòng 89 trong `routes/sach.js` tạo một SQL request mới bằng `pool.request()`. Từ dòng 90 đến dòng 96, backend bind từng tham số trước khi chạy câu SQL. Ví dụ dòng 90 bind `TenSach` với kiểu `sql.NVarChar`, dòng 91 bind `TacGia`, dòng 94 bind `MaTheLoai` với kiểu `sql.Int`, dòng 95 bind `SoLuong` với kiểu `sql.Int`, và dòng 96 bind `GiaTri` với kiểu `sql.Decimal(12, 0)`.

Việc bind tham số bằng `.input(...)` có ý nghĩa quan trọng. Thay vì nối chuỗi SQL trực tiếp, backend truyền dữ liệu vào SQL thông qua tham số như `@TenSach`, `@TacGia`, `@SoLuong`. Cách này giúp dữ liệu rõ ràng theo kiểu dữ liệu SQL và hạn chế lỗi cũng như nguy cơ SQL Injection.

Phần thật sự ghi dữ liệu vào cơ sở dữ liệu nằm ở dòng 98 và dòng 99 trong `routes/sach.js`. Dòng 98 là câu `INSERT INTO SACH`, liệt kê các cột sẽ được thêm dữ liệu gồm `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `MaTheLoai`, `SoLuong`, `SoLuongConLai` và `GiaTri`. Dòng 99 là phần `VALUES`, truyền các tham số đã bind vào các cột tương ứng.

Cụ thể, `@TenSach` được ghi vào cột `TenSach`, `@TacGia` được ghi vào cột `TacGia`, `@NhaXuatBan` được ghi vào cột `NhaXuatBan`, `@NamXuatBan` được ghi vào cột `NamXuatBan`, `@MaTheLoai` được ghi vào cột `MaTheLoai`, `@SoLuong` được ghi vào cột `SoLuong`, `@GiaTri` được ghi vào cột `GiaTri`. Riêng cột `SoLuongConLai` cũng được gán bằng `@SoLuong`. Lý do là khi vừa thêm sách mới, chưa có ai mượn cuốn sách đó, nên số lượng còn lại phải bằng tổng số lượng ban đầu.

Sau khi insert xong, dòng 100 chạy `SELECT SCOPE_IDENTITY() AS MaSach;`. Câu lệnh này lấy mã tự tăng của bản ghi vừa được thêm vào bảng `SACH`. Kết quả được đặt tên là `MaSach`, để backend biết cuốn sách vừa thêm có mã là bao nhiêu.

Khi SQL chạy thành công, kết quả được lưu trong biến `result`. Sau đó dòng 102 trả response về frontend bằng `res.json(...)`. Response này gồm `MaSach: result.recordset[0].MaSach` và một message thông báo thêm sách thành công. Như vậy, backend đã hoàn thành việc nhận dữ liệu từ frontend, ghi vào SQL Server, rồi trả kết quả lại cho frontend.

Nếu trong quá trình thêm sách có lỗi, ví dụ lỗi kết nối database, lỗi kiểu dữ liệu, hoặc lỗi khóa ngoại do `MaTheLoai` không tồn tại, chương trình sẽ nhảy vào khối `catch` ở dòng 103. Dòng 104 trả lỗi về frontend với status và message đã được xử lý qua các hàm `getSqlErrorStatus` và `getSqlErrorMessage`. Ở frontend, lỗi này sẽ được bắt lại trong `catch` của hàm `handleSubmit` ở dòng 59 và hiển thị lên giao diện bằng state `error`.

Khi request thêm sách thành công, frontend quay lại dòng 58 trong `handleSubmit` của `Sach.jsx`. Dòng này chạy `closeModal(); load();`. Hàm `closeModal()` đóng modal thêm sách bằng cách set `modal` về `null`. Sau đó `load()` được gọi để tải lại danh sách sách từ backend. Việc gọi lại `load()` giúp bảng sách cập nhật ngay dữ liệu mới mà không cần người dùng reload trang.

Hàm `load` trong `Sach.jsx` nằm từ dòng 20 đến dòng 36. Khi chạy, nó bật trạng thái loading ở dòng 29, sau đó dòng 31 gọi `sachAPI.getAll({ search, page, limit: LIMIT })` để lấy danh sách sách mới nhất. API này trong `api.js` là `GET /api/sach`. Backend xử lý bằng route GET trong `routes/sach.js`, select dữ liệu từ bảng `SACH`, join với bảng `THE_LOAI` để lấy tên thể loại, sắp xếp theo `MaSach DESC`, rồi trả danh sách về frontend. Sau khi nhận kết quả, dòng 32 trong `Sach.jsx` cập nhật `setSach(res.data)` và `setTotal(res.total)`. Vì state `sach` thay đổi, React render lại bảng và cuốn sách vừa thêm sẽ xuất hiện trên giao diện.

Tóm lại, luồng chạy của chức năng thêm sách là: người dùng bấm nút thêm sách trong `Sach.jsx`, hàm `openAdd` mở modal, người dùng nhập dữ liệu vào các input và dữ liệu được lưu trong state `form`. Khi bấm nút thêm, `handleSubmit` gọi `sachAPI.create(form)`. Hàm này trong `api.js` gửi request `POST /api/sach` kèm token đăng nhập. Backend ở `index.js` nhận request, kiểm tra đăng nhập bằng `requireAuth`, rồi chuyển sang `routes/sach.js`. Route `router.post('/')` lấy dữ liệu từ `req.body`, lấy kết nối SQL Server bằng `getPool`, bind tham số bằng `.input(...)`, sau đó chạy câu `INSERT INTO SACH` để thêm bản ghi mới vào database. Sau khi thêm xong, backend lấy `MaSach` mới bằng `SCOPE_IDENTITY()`, trả kết quả về frontend, frontend đóng modal và tải lại danh sách sách.

Dòng code quan trọng nhất thể hiện việc thêm sách vào cơ sở dữ liệu là trong `backend/routes/sach.js`, dòng 98 đến dòng 99:

```sql
INSERT INTO SACH (TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, SoLuongConLai, GiaTri)
VALUES (@TenSach, @TacGia, @NhaXuatBan, @NamXuatBan, @MaTheLoai, @SoLuong, @SoLuong, @GiaTri);
```

Đây là điểm cuối của luồng xử lý. Tất cả dữ liệu người dùng nhập ở frontend cuối cùng được chuyển thành các tham số SQL và được ghi thành một dòng mới trong bảng `SACH`.
