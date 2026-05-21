const express = require('express');
const router = express.Router();
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');

const toPositiveInt = (value, fallback, max) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) return fallback;
  return Math.min(number, max);
};

// GET /api/thanhvien
router.get('/', async (req, res) => {
  try {
    const { search = '' } = req.query;
    const page = toPositiveInt(req.query.page, 1, 10000);
    const limit = toPositiveInt(req.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const pool = await getPool();

    const conditions = ['1=1'];
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limit);

    const keyword = String(search).trim();
    if (keyword) {
      conditions.push('(HoTen LIKE @search OR Email LIKE @search)');
      request.input('search', sql.NVarChar, `%${keyword}%`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const result = await request.query(`
      SELECT * FROM THANH_VIEN ${whereClause}
      ORDER BY MaTV DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;

      SELECT COUNT(*) AS Total FROM THANH_VIEN ${whereClause};
    `);

    res.json({
      data: result.recordsets[0],
      total: result.recordsets[1][0].Total,
      page,
      limit,
    });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// POST /api/thanhvien
router.post('/', async (req, res) => {
  try {
    const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('HoTen', sql.NVarChar, HoTen)
      .input('Email', sql.VarChar, Email)
      .input('SoDienThoai', sql.VarChar, SoDienThoai)
      .input('DiaChi', sql.NVarChar, DiaChi)
      .input('NgayHetHan', sql.Date, NgayHetHan)
      .query(`
        INSERT INTO THANH_VIEN (HoTen, Email, SoDienThoai, DiaChi, NgayHetHan)
        VALUES (@HoTen, @Email, @SoDienThoai, @DiaChi, @NgayHetHan);
        SELECT SCOPE_IDENTITY() AS MaTV;
      `);
    res.json({ MaTV: result.recordset[0].MaTV, message: 'Thêm thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// PUT /api/thanhvien/:id
router.put('/:id', async (req, res) => {
  try {
    const { HoTen, Email, SoDienThoai, DiaChi, NgayHetHan, TrangThai } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('HoTen', sql.NVarChar, HoTen)
      .input('Email', sql.VarChar, Email)
      .input('SoDienThoai', sql.VarChar, SoDienThoai)
      .input('DiaChi', sql.NVarChar, DiaChi)
      .input('NgayHetHan', sql.Date, NgayHetHan)
      .input('TrangThai', sql.NVarChar, TrangThai)
      .query(`
        UPDATE THANH_VIEN
        SET HoTen=@HoTen, Email=@Email, SoDienThoai=@SoDienThoai,
            DiaChi=@DiaChi, NgayHetHan=@NgayHetHan, TrangThai=@TrangThai
        WHERE MaTV=@id
      `);
    res.json({ message: 'Cập nhật thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// DELETE /api/thanhvien/:id
router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();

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

module.exports = router;
