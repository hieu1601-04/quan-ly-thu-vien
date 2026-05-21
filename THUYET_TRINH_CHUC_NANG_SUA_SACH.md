# Bài trình bày luồng hoạt động chức năng sửa sách

Chức năng sửa sách trong dự án của em cũng bắt đầu từ trang quản lý sách ở file `frontend/src/pages/Sach.jsx`. Khác với chức năng thêm sách là người dùng nhập một form rỗng, chức năng sửa sách sẽ lấy dữ liệu của một cuốn sách đã có trên bảng, đưa dữ liệu đó vào form, sau đó gửi dữ liệu đã chỉnh sửa sang backend để cập nhật lại trong SQL Server.

Khi trang quản lý sách được render, dữ liệu sách được lưu trong state `sach`. Mỗi phần tử trong mảng `sach` là một cuốn sách lấy từ backend, có các trường như `MaSach`, `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `TenTheLoai`, `SoLuong`, `SoLuongConLai` và `GiaTri`. Khi danh sách sách được hiển thị ra bảng, mỗi dòng sách có các nút thao tác, trong đó có nút `Sửa`.

Nút sửa nằm ở dòng 122 trong file `Sach.jsx`. Code là `onClick={() => openEdit(s)}`. Ở đây, `s` chính là object của cuốn sách đang nằm trên dòng đó. Khi người dùng bấm nút sửa, frontend gọi hàm `openEdit` và truyền toàn bộ thông tin cuốn sách hiện tại vào hàm này.

Hàm `openEdit` nằm ở dòng 51 trong `Sach.jsx`. Khi chạy, hàm này thực hiện bốn việc. Thứ nhất, `setSelected(s)` lưu cuốn sách đang được chọn vào state `selected`. Việc này rất quan trọng vì sau này khi gửi request cập nhật, chương trình cần biết `MaSach` của cuốn sách nào đang được sửa. Thứ hai, `setForm({ ...s })` đưa dữ liệu của cuốn sách đó vào state `form`. Nhờ vậy, khi modal sửa sách mở ra, các input không bị rỗng mà hiển thị sẵn dữ liệu cũ của sách. Thứ ba, `setModal('edit')` chuyển modal sang chế độ sửa. Thứ tư, `setError('')` xóa lỗi cũ nếu có.

Sau khi `modal` được set thành `'edit'`, React render lại giao diện. Điều kiện hiển thị modal ở dòng 142 trở thành đúng vì `modal` đang có giá trị. Dòng 143 kiểm tra nếu `modal === 'add'` thì tiêu đề là thêm sách mới, còn nếu không thì tiêu đề là chỉnh sửa sách. Vì hiện tại `modal` bằng `'edit'`, nên modal được mở ở chế độ sửa sách.

Trong modal, các input ở dòng 145 đến dòng 170 vẫn dùng chung state `form`. Điểm khác so với thêm sách là lúc này `form` không phải dữ liệu rỗng từ `initForm`, mà là dữ liệu của cuốn sách đã chọn từ hàm `openEdit`. Vì vậy, ô tên sách hiển thị `form.TenSach`, ô tác giả hiển thị `form.TacGia`, ô nhà xuất bản hiển thị `form.NhaXuatBan`, ô năm xuất bản hiển thị `form.NamXuatBan`, ô thể loại hiển thị `form.MaTheLoai`, ô số lượng hiển thị `form.SoLuong`, và ô giá trị hiển thị `form.GiaTri`.

Khi người dùng chỉnh sửa một trường bất kỳ, ví dụ tên sách, input ở dòng 146 gọi `setForm({ ...form, TenSach: e.target.value })`. Câu lệnh này giữ lại toàn bộ dữ liệu cũ trong form, chỉ thay đổi trường `TenSach`. Các trường khác cũng hoạt động tương tự. Tác giả cập nhật `form.TacGia`, nhà xuất bản cập nhật `form.NhaXuatBan`, năm xuất bản cập nhật `form.NamXuatBan`, thể loại cập nhật `form.MaTheLoai`, số lượng cập nhật `form.SoLuong`, và giá trị cập nhật `form.GiaTri`.

Sau khi chỉnh sửa xong, người dùng bấm nút lưu ở dòng 175. Nút này gọi hàm `handleSubmit`. Text của nút được render ở dòng 176. Vì modal đang ở chế độ sửa, điều kiện `modal === 'add'` là sai, nên nút sẽ hiển thị là `Lưu thay đổi`.

Hàm `handleSubmit` nằm từ dòng 54 đến dòng 60 trong `Sach.jsx`. Khi hàm chạy, dòng 56 kiểm tra nếu `modal === 'add'` thì gọi API thêm sách. Nhưng trong trường hợp sửa sách, `modal` đang bằng `'edit'`, nên dòng 56 không chạy nhánh thêm. Chương trình đi xuống dòng 57 và gọi `sachAPI.update(selected.MaSach, form)`.

Dòng 57 là điểm quan trọng nhất ở frontend đối với chức năng sửa sách. Ở đây, frontend gửi đi hai thông tin. Thông tin thứ nhất là `selected.MaSach`, tức mã của cuốn sách đang được sửa. Mã này được dùng để xác định dòng nào trong bảng `SACH` cần cập nhật. Thông tin thứ hai là `form`, tức dữ liệu mới sau khi người dùng chỉnh sửa.

Khi `sachAPI.update(selected.MaSach, form)` được gọi, chương trình chuyển sang file `frontend/src/api.js`. Trong file này, axios instance được tạo ở dòng 3 với `baseURL: '/api'`. Object `sachAPI` nằm ở dòng 46 đến dòng 52. Riêng chức năng sửa sách nằm ở dòng 50: `update: (id, data) => api.put(`/sach/${id}`, data)`.

Dòng 50 nhận vào `id` và `data`. Trong trường hợp này, `id` chính là `selected.MaSach`, còn `data` chính là object `form`. Axios sẽ gửi request bằng phương thức `PUT` đến đường dẫn `/sach/${id}`. Vì axios instance có `baseURL` là `/api`, request thực tế sẽ là `PUT /api/sach/:id`. Ví dụ nếu sửa sách có `MaSach` là 15, request sẽ là `PUT /api/sach/15`.

Trước khi request được gửi đi, interceptor ở dòng 22 đến dòng 26 trong `api.js` tự động lấy token đăng nhập từ localStorage. Nếu có token, dòng 24 gắn token vào header `Authorization` theo dạng `Bearer <token>`. Điều này cần thiết vì backend bảo vệ API sách bằng middleware đăng nhập. Nếu không có token hợp lệ, request sửa sách sẽ bị backend từ chối.

Request sau đó đi sang backend Express trong file `backend/index.js`. Ở dòng 10, backend cho phép frontend ở `http://localhost:3000` gọi sang bằng CORS. Ở dòng 11, backend dùng `express.json()` để đọc body JSON. Dòng này rất quan trọng trong chức năng sửa sách vì frontend gửi dữ liệu mới của sách trong body request. Nếu không có `express.json()`, backend sẽ không đọc được `req.body`.

Route sách được gắn ở dòng 15 của `backend/index.js`: `app.use('/api/sach', requireAuth, require('./routes/sach'))`. Khi request `PUT /api/sach/15` đi vào backend, Express khớp với prefix `/api/sach`, chạy middleware `requireAuth` để kiểm tra token, rồi chuyển request sang file `backend/routes/sach.js`. Phần `/15` sẽ trở thành tham số route `req.params.id` trong file `sach.js`.

Trong file `backend/routes/sach.js`, route xử lý sửa sách bắt đầu ở dòng 109: `router.put('/:id', async (req, res) => { ... })`. Dấu `:id` trong route nghĩa là backend nhận mã sách từ URL. Ví dụ request là `PUT /api/sach/15`, thì `req.params.id` sẽ có giá trị là `15`.

Ở dòng 111, backend lấy dữ liệu mới từ `req.body`: `const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;`. Đây là dữ liệu mà frontend gửi từ state `form`. Sau đó dòng 112 gọi `getPool()` để lấy kết nối SQL Server.

Dòng 113 tạo một SQL request mới bằng `pool.request()`. Từ dòng 114 đến dòng 121, backend bind các tham số cho câu SQL. Dòng 114 bind `id` từ `req.params.id` với kiểu `sql.Int`. Đây là mã sách cần cập nhật. Các dòng 115 đến 121 bind dữ liệu mới của sách, gồm `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `MaTheLoai`, `SoLuong` và `GiaTri`.

Sau khi bind tham số, backend chạy khối SQL từ dòng 122 đến dòng 143. Trước khi cập nhật, backend không update ngay mà kiểm tra số lượng sách đang được mượn. Dòng 123 khai báo biến SQL `@DangMuon`. Dòng 124 tính số sách đang mượn bằng công thức `SoLuong - SoLuongConLai` từ bảng `SACH` theo `MaSach = @id`. Ví dụ tổng số lượng đang là 10, số còn lại là 7, thì số đang mượn là 3.

Sau đó dòng 126 đến dòng 130 kiểm tra nếu `@DangMuon IS NULL`. Trường hợp này xảy ra khi không tìm thấy sách có mã tương ứng trong database. Nếu không tìm thấy, SQL dùng `RAISERROR` để báo lỗi `Không tìm thấy sách` và dừng xử lý bằng `RETURN`.

Tiếp theo, dòng 132 đến dòng 136 kiểm tra nghiệp vụ số lượng. Nếu số lượng mới người dùng nhập vào nhỏ hơn số sách đang được mượn thì hệ thống không cho cập nhật. Ví dụ đang có 3 cuốn được mượn, người dùng sửa tổng số lượng xuống 2 thì không hợp lệ, vì không thể có tổng 2 cuốn trong khi đã có 3 cuốn đang ở ngoài. Khi đó SQL báo lỗi và dừng lại.

Nếu qua được các bước kiểm tra, câu lệnh update thật sự chạy ở dòng 138 đến dòng 142. Dòng 138 là `UPDATE SACH`, nghĩa là cập nhật bảng `SACH`. Dòng 139 và dòng 140 set lại các cột như `TenSach`, `TacGia`, `NhaXuatBan`, `NamXuatBan`, `MaTheLoai` và `SoLuong` bằng các tham số mới. Dòng 141 cập nhật `SoLuongConLai` bằng công thức `@SoLuong - @DangMuon`. Công thức này giúp giữ đúng số lượng sách đang được mượn sau khi thay đổi tổng số lượng. Dòng 142 giới hạn bản ghi được cập nhật bằng `WHERE MaSach=@id`, nghĩa là chỉ sửa đúng cuốn sách có mã được truyền trên URL.

Ví dụ trước khi sửa, sách có tổng số lượng là 10, còn lại 7, tức đang mượn 3. Nếu người dùng sửa tổng số lượng thành 12, backend sẽ tính `SoLuongConLai = 12 - 3 = 9`. Như vậy hệ thống vẫn giữ đúng thực tế là đang có 3 cuốn được mượn, chỉ cập nhật lại tổng và số còn lại cho hợp lý.

Sau khi câu `UPDATE` chạy thành công, dòng 144 trả JSON về frontend với message cập nhật thành công. Nếu có lỗi trong quá trình xử lý, ví dụ lỗi database hoặc lỗi nghiệp vụ số lượng, khối `catch` ở dòng 145 đến dòng 147 sẽ trả lỗi về frontend. Ở frontend, lỗi đó được bắt ở dòng 59 trong `handleSubmit` và lưu vào state `error` để hiển thị trên modal.

Khi backend trả thành công, frontend quay lại dòng 58 trong `handleSubmit`: `closeModal(); load();`. Hàm `closeModal()` đóng modal sửa sách bằng cách set `modal` về `null`. Sau đó `load()` được gọi để tải lại danh sách sách mới nhất từ backend. Hàm `load` gọi `sachAPI.getAll(...)`, backend select lại bảng `SACH`, rồi frontend cập nhật state `sach` bằng dữ liệu mới. Vì state thay đổi, React render lại bảng và thông tin sách sau khi sửa sẽ được hiển thị ngay.

Tóm lại, luồng chạy của chức năng sửa sách là: người dùng bấm nút sửa ở dòng sách cần chỉnh, `openEdit(s)` lưu sách được chọn vào `selected`, đưa dữ liệu cũ vào `form` và mở modal sửa. Người dùng chỉnh sửa dữ liệu trong form, sau đó bấm lưu. `handleSubmit` gọi `sachAPI.update(selected.MaSach, form)`. Trong `api.js`, request được gửi bằng phương thức `PUT` đến `/api/sach/:id`. Backend nhận request ở `index.js`, kiểm tra đăng nhập bằng `requireAuth`, rồi chuyển sang `routes/sach.js`. Route `router.put('/:id')` lấy mã sách từ `req.params.id`, lấy dữ liệu mới từ `req.body`, bind tham số, kiểm tra số lượng đang mượn, rồi chạy `UPDATE SACH` để cập nhật database. Sau khi thành công, frontend đóng modal và tải lại danh sách.

Dòng code quan trọng nhất thể hiện việc cập nhật sách trong cơ sở dữ liệu nằm ở `backend/routes/sach.js`, dòng 138 đến dòng 142:

```sql
UPDATE SACH
SET TenSach=@TenSach, TacGia=@TacGia, NhaXuatBan=@NhaXuatBan,
    NamXuatBan=@NamXuatBan, MaTheLoai=@MaTheLoai, SoLuong=@SoLuong,
    SoLuongConLai=@SoLuong - @DangMuon, GiaTri=@GiaTri
WHERE MaSach=@id
```

Đây là điểm cuối của luồng sửa sách. Dữ liệu người dùng chỉnh sửa ở frontend được gửi sang backend và được ghi đè vào đúng bản ghi trong bảng `SACH` dựa trên `MaSach`.
