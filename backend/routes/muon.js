const express = require('express');
const router = express.Router();
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');

const toPositiveInt = (value, fallback, max) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) return fallback;
  return Math.min(number, max);
};

// GET /api/muon - Danh sách mượn
router.get('/', async (req, res) => {
  try {
    const { trangthai = '' } = req.query;
    const page = toPositiveInt(req.query.page, 1, 10000);
    const limit = toPositiveInt(req.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const pool = await getPool();

    const conditions = ['1=1'];
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limit);

    const trangThai = String(trangthai).trim();
    if (trangThai) {
      conditions.push('m.TrangThai = @TrangThai');
      request.input('TrangThai', sql.NVarChar, trangThai);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const result = await request.query(`
      SELECT m.MaMuon, m.NgayMuon, m.NgayHenTra, m.NgayTraThuc, m.TrangThai,
             tv.HoTen AS TenThanhVien, tv.Email,
             s.TenSach, s.TacGia,
             DATEDIFF(DAY, m.NgayHenTra, CAST(GETDATE() AS DATE)) AS SoNgayTre
      FROM MUON_SACH m
      JOIN THANH_VIEN tv ON tv.MaTV   = m.MaTV
      JOIN SACH       s  ON s.MaSach  = m.MaSach
      ${whereClause}
      ORDER BY m.MaMuon DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;

      SELECT COUNT(*) AS Total
      FROM MUON_SACH m ${whereClause};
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

// POST /api/muon - Tạo phiếu mượn
router.post('/', async (req, res) => {
  try {
    const { MaTV, MaSach, MaNV, SoNgayMuon = 14 } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('MaTV', sql.Int, MaTV)
      .input('MaSach', sql.Int, MaSach)
      .input('MaNV', sql.Int, MaNV || 1)
      .input('SoNgayMuon', sql.Int, SoNgayMuon)
      .execute('sp_MuonSach');

    res.json({ message: 'Mượn sách thành công', data: result.recordset[0] });
  } catch (err) {
    res.status(getSqlErrorStatus(err, 400)).json({ error: getSqlErrorMessage(err) });
  }
});

// PUT /api/muon/:id/tra - Trả sách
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

// GET /api/muon/thongke - Thống kê dashboard
router.get('/thongke', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM SACH)                                           AS TongSoSach,
        (SELECT COUNT(*) FROM THANH_VIEN WHERE TrangThai = N'Hoạt động')      AS ThanhVienHoatDong,
        (SELECT COUNT(*) FROM MUON_SACH WHERE TrangThai = N'Đang mượn')       AS DangMuon,
        (SELECT COUNT(*) FROM MUON_SACH
          WHERE TrangThai = N'Đang mượn'
            AND NgayHenTra < CAST(GETDATE() AS DATE))                         AS QuaHan,
        (SELECT ISNULL(SUM(SoTienPhat),0) FROM PHAT
          WHERE TrangThaiThanhToan = N'Chưa thanh toán')                      AS TienPhatChuaThu;

      SELECT TOP 5 s.TenSach, COUNT(m.MaMuon) AS SoLanMuon
      FROM SACH s JOIN MUON_SACH m ON m.MaSach = s.MaSach
      GROUP BY s.MaSach, s.TenSach ORDER BY SoLanMuon DESC;
    `);

    res.json({
      tongQuan: result.recordsets[0][0],
      sachHot: result.recordsets[1],
    });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

module.exports = router;
