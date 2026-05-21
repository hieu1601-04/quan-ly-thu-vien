# 📚 Hệ Thống Quản Lý Thư Viện

Web động React + Node.js + SQL Server

---

## Cấu trúc project

```
thuvien/
├── backend/
│   ├── index.js          ← Server Express chính
│   ├── db.js             ← Kết nối SQL Server
│   ├── .env              ← Cấu hình (sửa thông tin DB)
│   ├── package.json
│   └── routes/
│       ├── sach.js       ← API sách
│       ├── thanhvien.js  ← API thành viên
│       ├── muon.js       ← API mượn/trả + thống kê
│       └── theloai.js    ← API thể loại
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── index.js
    │   ├── App.jsx        ← Router chính
    │   ├── api.js         ← Gọi API helper
    │   ├── components/
    │   │   ├── Sidebar.jsx
    │   │   └── Modal.jsx
    │   └── pages/
    │       ├── Dashboard.jsx  ← Tổng quan + thống kê
    │       ├── Sach.jsx       ← CRUD sách
    │       ├── ThanhVien.jsx  ← CRUD thành viên
    │       └── MuonSach.jsx   ← Mượn / Trả sách
    └── package.json
```

---

## Hướng dẫn cài đặt & chạy

### Bước 1 – Cài đặt Backend

```bash
cd backend
npm install
```

Mở file `.env` và sửa thông tin kết nối SQL Server:

```env
DB_SERVER=localhost         # hoặc tên máy chủ SQL Server
DB_USER=sa                  # tài khoản SQL Server
DB_PASSWORD=matkhau_cua_ban # mật khẩu
DB_DATABASE=QuanLyThuVien
DB_PORT=1433
```

Chạy server:
```bash
npm run dev    # development (tự restart khi sửa code)
npm start      # production
```

> Server chạy tại: http://localhost:5000

---

### Bước 2 – Cài đặt Frontend

```bash
cd frontend
npm install
npm start
```

> Giao diện chạy tại: http://localhost:3000

---

### Bước 3 – Kiểm tra kết nối

Mở trình duyệt → http://localhost:5000/api/health

Nếu thấy `{ "status": "OK" }` là backend đang chạy tốt.

---

## Danh sách API

| Method | Endpoint                  | Mô tả                  |
|--------|---------------------------|------------------------|
| GET    | /api/sach                 | Lấy danh sách sách     |
| POST   | /api/sach                 | Thêm sách mới          |
| PUT    | /api/sach/:id             | Cập nhật sách          |
| DELETE | /api/sach/:id             | Xóa sách               |
| GET    | /api/thanhvien            | Lấy danh sách thành viên |
| POST   | /api/thanhvien            | Thêm thành viên        |
| PUT    | /api/thanhvien/:id        | Cập nhật thành viên    |
| DELETE | /api/thanhvien/:id        | Xóa thành viên         |
| GET    | /api/muon                 | Danh sách phiếu mượn   |
| POST   | /api/muon                 | Tạo phiếu mượn         |
| PUT    | /api/muon/:id/tra         | Trả sách               |
| GET    | /api/muon/thongke         | Thống kê dashboard     |
| GET    | /api/theloai              | Lấy danh sách thể loại |

---

## Lỗi thường gặp

| Lỗi | Nguyên nhân | Cách xử lý |
|-----|-------------|------------|
| `ConnectionError` | Sai thông tin DB | Kiểm tra lại file `.env` |
| `CORS error` | Frontend/Backend sai port | Đảm bảo backend chạy port 5000 |
| `Cannot find module` | Chưa cài thư viện | Chạy lại `npm install` |
| `Login failed for user 'sa'` | Sai mật khẩu / chưa bật SQL Auth | Bật SQL Server Authentication trong SSMS |
