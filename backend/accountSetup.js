const { getPool, sql } = require('./db');
const { hashPassword } = require('./auth');
const adminAccount = require('./adminAccount');

const ensureAuthTable = async (pool) => {
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.TAI_KHOAN', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.TAI_KHOAN (
        MaTaiKhoan INT IDENTITY(1,1) PRIMARY KEY,
        HoTen NVARCHAR(100) NOT NULL,
        Email VARCHAR(255) NOT NULL,
        MatKhauHash VARCHAR(255) NOT NULL,
        VaiTro NVARCHAR(30) NOT NULL CONSTRAINT DF_TAI_KHOAN_VaiTro DEFAULT N'Nhân viên',
        TrangThai NVARCHAR(30) NOT NULL CONSTRAINT DF_TAI_KHOAN_TrangThai DEFAULT N'Hoạt động',
        NgayTao DATETIME2 NOT NULL CONSTRAINT DF_TAI_KHOAN_NgayTao DEFAULT SYSUTCDATETIME()
      );

      CREATE UNIQUE INDEX UX_TAI_KHOAN_Email ON dbo.TAI_KHOAN(Email);
    END
  `);
};

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const setupCodeAdmin = async () => {
  if (!adminAccount.enabled) return;

  const hoTen = String(adminAccount.hoTen || '').trim();
  const email = normalizeEmail(adminAccount.email);
  const password = String(adminAccount.password || '');
  const vaiTro = String(adminAccount.vaiTro || 'Admin').trim();

  if (!hoTen || !email || !password) {
    console.warn('⚠️ Bỏ qua tạo admin: thiếu hoTen, email hoặc password trong backend/adminAccount.js');
    return;
  }

  const pool = await getPool();
  await ensureAuthTable(pool);

  const passwordHash = hashPassword(password);
  const existing = await pool.request()
    .input('Email', sql.VarChar, email)
    .query('SELECT MaTaiKhoan FROM dbo.TAI_KHOAN WHERE Email = @Email');

  if (existing.recordset[0]) {
    await pool.request()
      .input('HoTen', sql.NVarChar, hoTen)
      .input('Email', sql.VarChar, email)
      .input('MatKhauHash', sql.VarChar, passwordHash)
      .input('VaiTro', sql.NVarChar, vaiTro)
      .query(`
        UPDATE dbo.TAI_KHOAN
        SET HoTen = @HoTen,
            MatKhauHash = @MatKhauHash,
            VaiTro = @VaiTro,
            TrangThai = N'Hoạt động'
        WHERE Email = @Email
      `);
  } else {
    await pool.request()
      .input('HoTen', sql.NVarChar, hoTen)
      .input('Email', sql.VarChar, email)
      .input('MatKhauHash', sql.VarChar, passwordHash)
      .input('VaiTro', sql.NVarChar, vaiTro)
      .query(`
        INSERT INTO dbo.TAI_KHOAN (HoTen, Email, MatKhauHash, VaiTro, TrangThai)
        VALUES (@HoTen, @Email, @MatKhauHash, @VaiTro, N'Hoạt động')
      `);
  }

  console.log(`✅ Tài khoản admin trong code đã sẵn sàng: ${email}`);
};

module.exports = {
  ensureAuthTable,
  setupCodeAdmin,
};
