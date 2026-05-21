-- =============================================
-- TẠO DATABASE VÀ CÁC BẢNG CHO HỆ THỐNG THƯ VIỆN
-- Chạy script này trong SQL Server Management Studio
-- =============================================

-- Tạo database nếu chưa có
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'QuanLyThuVien')
BEGIN
    CREATE DATABASE QuanLyThuVien;
END
GO

USE QuanLyThuVien;
GO

-- Bảng THỂ LOẠI
IF OBJECT_ID(N'dbo.THE_LOAI', N'U') IS NULL
CREATE TABLE dbo.THE_LOAI (
    MaTheLoai   INT IDENTITY(1,1) PRIMARY KEY,
    TenTheLoai  NVARCHAR(100) NOT NULL,
    MoTa        NVARCHAR(255)
);
GO

-- Bảng SÁCH
IF OBJECT_ID(N'dbo.SACH', N'U') IS NULL
CREATE TABLE dbo.SACH (
    MaSach          INT IDENTITY(1,1) PRIMARY KEY,
    TenSach         NVARCHAR(255) NOT NULL,
    TacGia          NVARCHAR(150),
    NhaXuatBan      NVARCHAR(150),
    NamXuatBan      INT,
    MaTheLoai       INT NOT NULL REFERENCES dbo.THE_LOAI(MaTheLoai),
    SoLuong         INT NOT NULL DEFAULT 1,
    SoLuongConLai   INT NOT NULL DEFAULT 1,
    GiaTri          DECIMAL(12,0)
);
GO

-- Bảng THÀNH VIÊN
IF OBJECT_ID(N'dbo.THANH_VIEN', N'U') IS NULL
CREATE TABLE dbo.THANH_VIEN (
    MaTV        INT IDENTITY(1,1) PRIMARY KEY,
    HoTen       NVARCHAR(100) NOT NULL,
    Email       VARCHAR(255),
    SoDienThoai VARCHAR(20),
    DiaChi      NVARCHAR(255),
    NgayHetHan  DATE,
    TrangThai   NVARCHAR(30) NOT NULL DEFAULT N'Hoạt động'
);
GO

-- Bảng PHIẾU MƯỢN SÁCH
IF OBJECT_ID(N'dbo.MUON_SACH', N'U') IS NULL
CREATE TABLE dbo.MUON_SACH (
    MaMuon      INT IDENTITY(1,1) PRIMARY KEY,
    MaTV        INT NOT NULL REFERENCES dbo.THANH_VIEN(MaTV),
    MaSach      INT NOT NULL REFERENCES dbo.SACH(MaSach),
    MaNV        INT,
    NgayMuon    DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    NgayHenTra  DATE NOT NULL,
    NgayTraThuc DATE,
    TrangThai   NVARCHAR(30) NOT NULL DEFAULT N'Đang mượn'
);
GO

-- Bảng PHẠT
IF OBJECT_ID(N'dbo.PHAT', N'U') IS NULL
CREATE TABLE dbo.PHAT (
    MaPhat              INT IDENTITY(1,1) PRIMARY KEY,
    MaMuon              INT NOT NULL REFERENCES dbo.MUON_SACH(MaMuon),
    SoTienPhat          DECIMAL(12,0) NOT NULL DEFAULT 0,
    TrangThaiThanhToan  NVARCHAR(30) NOT NULL DEFAULT N'Chưa thanh toán',
    NgayPhat            DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE)
);
GO

-- =============================================
-- STORED PROCEDURE: Mượn sách
-- =============================================
IF OBJECT_ID(N'dbo.sp_MuonSach', N'P') IS NOT NULL DROP PROCEDURE dbo.sp_MuonSach;
GO
CREATE PROCEDURE dbo.sp_MuonSach
    @MaTV       INT,
    @MaSach     INT,
    @MaNV       INT = 1,
    @SoNgayMuon INT = 14
AS
BEGIN
    SET NOCOUNT ON;

    -- Kiểm tra thành viên
    IF NOT EXISTS (SELECT 1 FROM THANH_VIEN WHERE MaTV = @MaTV AND TrangThai = N'Hoạt động')
    BEGIN
        RAISERROR(N'Thành viên không tồn tại hoặc đã bị khóa.', 16, 1);
        RETURN;
    END

    -- Kiểm tra hạn thẻ
    IF EXISTS (SELECT 1 FROM THANH_VIEN WHERE MaTV = @MaTV AND NgayHetHan < CAST(GETDATE() AS DATE))
    BEGIN
        RAISERROR(N'Thẻ thành viên đã hết hạn. Vui lòng gia hạn trước khi mượn sách.', 16, 1);
        RETURN;
    END

    -- Kiểm tra sách còn
    IF NOT EXISTS (SELECT 1 FROM SACH WHERE MaSach = @MaSach AND SoLuongConLai > 0)
    BEGIN
        RAISERROR(N'Sách không còn trong kho hoặc đã hết.', 16, 1);
        RETURN;
    END

    DECLARE @NgayMuon    DATE = CAST(GETDATE() AS DATE);
    DECLARE @NgayHenTra  DATE = DATEADD(DAY, @SoNgayMuon, @NgayMuon);

    BEGIN TRANSACTION;
    BEGIN TRY
        INSERT INTO MUON_SACH (MaTV, MaSach, MaNV, NgayMuon, NgayHenTra, TrangThai)
        VALUES (@MaTV, @MaSach, @MaNV, @NgayMuon, @NgayHenTra, N'Đang mượn');

        UPDATE SACH SET SoLuongConLai = SoLuongConLai - 1 WHERE MaSach = @MaSach;

        SELECT TOP 1 MaMuon, NgayMuon, NgayHenTra, TrangThai
        FROM MUON_SACH ORDER BY MaMuon DESC;

        COMMIT;
    END TRY
    BEGIN CATCH
        ROLLBACK;
        THROW;
    END CATCH
END
GO

-- =============================================
-- STORED PROCEDURE: Trả sách
-- =============================================
IF OBJECT_ID(N'dbo.sp_TraSach', N'P') IS NOT NULL DROP PROCEDURE dbo.sp_TraSach;
GO
CREATE PROCEDURE dbo.sp_TraSach
    @MaMuon INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @MaSach     INT;
    DECLARE @NgayHenTra DATE;
    DECLARE @TrangThai  NVARCHAR(30);

    SELECT @MaSach = MaSach, @NgayHenTra = NgayHenTra, @TrangThai = TrangThai
    FROM MUON_SACH WHERE MaMuon = @MaMuon;

    IF @MaSach IS NULL
    BEGIN
        RAISERROR(N'Không tìm thấy phiếu mượn.', 16, 1);
        RETURN;
    END

    IF @TrangThai = N'Đã trả'
    BEGIN
        RAISERROR(N'Phiếu mượn này đã được trả rồi.', 16, 1);
        RETURN;
    END

    DECLARE @NgayTra    DATE = CAST(GETDATE() AS DATE);
    DECLARE @SoNgayTre  INT  = DATEDIFF(DAY, @NgayHenTra, @NgayTra);
    DECLARE @SoTienPhat DECIMAL(12,0) = 0;

    IF @SoNgayTre > 0
        SET @SoTienPhat = @SoNgayTre * 5000; -- 5.000đ/ngày trễ

    BEGIN TRANSACTION;
    BEGIN TRY
        UPDATE MUON_SACH
        SET NgayTraThuc = @NgayTra,
            TrangThai   = N'Đã trả'
        WHERE MaMuon = @MaMuon;

        UPDATE SACH SET SoLuongConLai = SoLuongConLai + 1 WHERE MaSach = @MaSach;

        IF @SoTienPhat > 0
            INSERT INTO PHAT (MaMuon, SoTienPhat, TrangThaiThanhToan)
            VALUES (@MaMuon, @SoTienPhat, N'Chưa thanh toán');

        SELECT @NgayTra AS NgayTraThuc,
               @SoNgayTre  AS SoNgayTre,
               @SoTienPhat AS SoTienPhat;

        COMMIT;
    END TRY
    BEGIN CATCH
        ROLLBACK;
        THROW;
    END CATCH
END
GO

-- =============================================
-- DỮ LIỆU MẪU (tùy chọn - xóa nếu không cần)
-- =============================================
INSERT INTO THE_LOAI (TenTheLoai, MoTa) VALUES
(N'Văn học', N'Tiểu thuyết, truyện ngắn, thơ ca'),
(N'Khoa học kỹ thuật', N'Sách về công nghệ, khoa học'),
(N'Lịch sử', N'Sách lịch sử Việt Nam và thế giới'),
(N'Kinh tế', N'Kinh doanh, tài chính, quản trị'),
(N'Thiếu nhi', N'Truyện tranh, sách giáo dục thiếu nhi');
GO

PRINT N'✅ Database QuanLyThuVien đã được tạo thành công!';
GO
