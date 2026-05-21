# Bài trình bày luồng hoạt động chức năng xóa sách

Chức năng xóa sách trong dự án của em bắt đầu từ trang quản lý sách ở file `frontend/src/pages/Sach.jsx`. Đây là chức năng dùng để xóa một cuốn sách khỏi hệ thống. Khác với thêm và sửa sách, chức năng xóa không cần gửi toàn bộ dữ liệu sách lên backend. Frontend chỉ cần gửi mã sách, tức `MaSach`, để backend biết cần xóa bản ghi nào trong bảng `SACH`.

Khi danh sách sách được hiển thị trên bảng, mỗi dòng sách có một nút xóa. Nút này nằm ở dòng 123 trong file `Sach.jsx`: `onClick={() => handleDelete(s.MaSach)}`. Ở đây, `s` là object của cuốn sách đang được render trên dòng đó, còn `s.MaSach` là mã sách trong database. Khi người dùng bấm nút xóa, frontend gọi hàm `handleDelete` và truyền vào mã sách cần xóa.

Hàm `handleDelete` nằm từ dòng 62 đến dòng 66 trong `Sach.jsx`. Khi hàm này chạy, dòng 63 gọi `window.confirm('Xóa sách này?')` để hỏi người dùng có chắc chắn muốn xóa hay không. Đây là bước xác nhận để tránh trường hợp người dùng bấm nhầm. Nếu người dùng chọn hủy, điều kiện `if (!window.confirm(...)) return;` sẽ dừng hàm ngay và không gửi request lên backend.

Nếu người dùng xác nhận xóa, chương trình đi tiếp vào khối `try` ở dòng 64. Tại đây frontend gọi `await sachAPI.delete(id)`. Biến `id` chính là `MaSach` được truyền từ nút xóa ở dòng 123. Đây là dòng quan trọng nhất ở frontend đối với chức năng xóa sách, vì từ đây frontend bắt đầu gửi yêu cầu xóa sang backend.

Khi `sachAPI.delete(id)` được gọi, chương trình chuyển sang file `frontend/src/api.js`. Trong file này, axios instance được tạo ở dòng 3 với `baseURL: '/api'`. Object `sachAPI` được khai báo từ dòng 46 đến dòng 52. Riêng chức năng xóa sách nằm ở dòng 51: `delete: (id) => api.delete(`/sach/${id}`)`.

Dòng 51 nhận vào `id`, sau đó gửi request bằng phương thức `DELETE` đến đường dẫn `/sach/${id}`. Vì axios instance có `baseURL` là `/api`, request thực tế sẽ là `DELETE /api/sach/:id`. Ví dụ nếu người dùng xóa sách có `MaSach` là 20, frontend sẽ gửi request `DELETE /api/sach/20`.

Điểm cần chú ý là chức năng xóa không gửi body JSON giống như thêm hoặc sửa. Dữ liệu quan trọng nhất là mã sách, và mã này được đặt trực tiếp trên URL. Vì vậy backend sẽ lấy mã sách từ `req.params.id`, không lấy từ `req.body`.

Trước khi request xóa được gửi đi, axios interceptor ở dòng 22 đến dòng 26 trong `api.js` vẫn chạy. Interceptor này lấy token đăng nhập từ localStorage. Nếu có token, dòng 24 gắn token vào header `Authorization` theo dạng `Bearer <token>`. Việc này cần thiết vì API sách được backend bảo vệ bằng middleware đăng nhập. Nếu không có token hợp lệ, backend sẽ không cho phép xóa sách.

Request sau đó đi sang backend Express trong file `backend/index.js`. Ở dòng 10, backend cấu hình CORS để cho phép frontend ở `http://localhost:3000` gọi sang. Với chức năng xóa, dòng 11 `express.json()` không quan trọng bằng thêm và sửa vì request xóa không gửi body, nhưng middleware này vẫn được cấu hình chung cho toàn bộ API.

Route sách được gắn ở dòng 15 trong `backend/index.js`: `app.use('/api/sach', requireAuth, require('./routes/sach'))`. Khi request `DELETE /api/sach/20` đi vào backend, Express khớp với prefix `/api/sach`, chạy middleware `requireAuth` để kiểm tra token đăng nhập, rồi chuyển request sang file `backend/routes/sach.js`. Phần `/20` phía sau URL sẽ trở thành tham số `id` trong router.

Trong file `backend/routes/sach.js`, route xử lý xóa sách nằm ở dòng 151: `router.delete('/:id', async (req, res) => { ... })`. Phần `:id` nghĩa là route này nhận mã sách từ URL. Ví dụ request là `DELETE /api/sach/20`, thì `req.params.id` sẽ bằng `20`.

Khi route xóa sách chạy, dòng 153 gọi `const pool = await getPool();` để lấy connection pool SQL Server. Hàm `getPool` được định nghĩa trong file `backend/db.js`. Trong file này, cấu hình kết nối SQL Server nằm từ dòng 44 đến dòng 61, gồm server, user, password, database, port và cấu hình pool. Hàm `getPool` nằm từ dòng 65 đến dòng 71. Nếu chưa có pool thì dòng 67 gọi `sql.connect(config)` để kết nối database. Nếu đã có pool thì trả lại pool đang dùng.

Sau khi có kết nối database, dòng 154 tạo một SQL request mới bằng `pool.request()`. Dòng 155 bind tham số `id` với kiểu `sql.Int` và lấy giá trị từ `req.params.id`. Việc bind tham số này giúp backend truyền mã sách vào SQL một cách rõ ràng và an toàn hơn so với nối chuỗi SQL trực tiếp.

Phần xóa thật sự trong database nằm ở dòng 156: `DELETE FROM SACH WHERE MaSach = @id`. Câu SQL này xóa bản ghi trong bảng `SACH` có cột `MaSach` bằng với tham số `@id`. Tham số `@id` chính là mã sách được truyền từ frontend qua URL và được bind ở dòng 155.

Ví dụ, nếu người dùng bấm xóa sách có `MaSach = 20`, frontend gửi `DELETE /api/sach/20`. Backend nhận `req.params.id = 20`, bind vào tham số SQL `@id`, sau đó chạy:

```sql
DELETE FROM SACH WHERE MaSach = @id
```

Khi đó SQL Server sẽ tìm trong bảng `SACH` dòng nào có `MaSach = 20` và xóa dòng đó.

Sau khi câu lệnh `DELETE` chạy thành công, dòng 157 trả JSON về frontend với message xóa thành công. Lúc này backend đã hoàn tất thao tác xóa trong database.

Nếu trong quá trình xóa có lỗi, chương trình đi vào khối `catch` ở dòng 158 đến dòng 160. Một lỗi thường gặp là sách đang có dữ liệu liên quan trong bảng mượn sách, ví dụ bảng `MUON_SACH` đang tham chiếu đến `MaSach` này. Khi đó SQL Server có thể báo lỗi khóa ngoại và không cho xóa để tránh mất toàn vẹn dữ liệu. Backend bắt lỗi này và trả message lỗi về frontend.

Ở frontend, nếu xóa thành công, dòng 64 trong `handleDelete` sẽ chạy tiếp `load()`. Hàm `load()` nằm từ dòng 20 đến dòng 36 trong `Sach.jsx`. Hàm này gọi `sachAPI.getAll(...)` để tải lại danh sách sách mới nhất từ backend. Sau khi backend trả dữ liệu, dòng 32 cập nhật state `sach` bằng `setSach(res.data)` và cập nhật tổng số sách bằng `setTotal(res.total)`. Vì state thay đổi, React render lại bảng và cuốn sách vừa xóa sẽ không còn xuất hiện trên giao diện.

Nếu xóa thất bại, ví dụ backend trả lỗi do ràng buộc khóa ngoại, dòng 65 trong `handleDelete` bắt lỗi và hiển thị thông báo bằng `alert(e.message)`. Khi đó bảng sách không thay đổi vì dữ liệu trong database chưa bị xóa.

Tóm lại, luồng chạy của chức năng xóa sách là: người dùng bấm nút xóa trên một dòng sách, frontend gọi `handleDelete(s.MaSach)`, chương trình hỏi xác nhận bằng `window.confirm`. Nếu người dùng đồng ý, frontend gọi `sachAPI.delete(id)`. Trong `api.js`, request được gửi bằng phương thức `DELETE` đến `/api/sach/:id`, kèm token đăng nhập trong header. Backend ở `index.js` nhận request, kiểm tra đăng nhập bằng `requireAuth`, rồi chuyển sang `routes/sach.js`. Route `router.delete('/:id')` lấy mã sách từ `req.params.id`, lấy kết nối SQL Server bằng `getPool`, bind mã sách vào tham số `@id`, sau đó chạy `DELETE FROM SACH WHERE MaSach = @id`. Nếu xóa thành công, backend trả message về frontend, frontend gọi lại `load()` để tải danh sách mới.

Dòng code quan trọng nhất thể hiện việc xóa sách khỏi cơ sở dữ liệu nằm ở `backend/routes/sach.js`, dòng 156:

```sql
DELETE FROM SACH WHERE MaSach = @id
```

Đây là điểm cuối của luồng xóa sách. Mã sách được truyền từ frontend qua URL, backend dùng mã đó để xóa đúng bản ghi trong bảng `SACH`.
