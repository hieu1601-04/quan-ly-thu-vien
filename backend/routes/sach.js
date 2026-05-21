const express = require('express');
const router = express.Router();
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');

const toPositiveInt = (value, fallback, max) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) return fallback;
  return Math.min(number, max);
};

// GET /api/sach - Lấy danh sách sách (có tìm kiếm & phân trang)
router.get('/', async (req, res) => {
  try {
    const { search = '', theloai = '' } = req.query;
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
      conditions.push('(s.TenSach LIKE @search OR s.TacGia LIKE @search)');
      request.input('search', sql.NVarChar, `%${keyword}%`);
    }

    if (theloai) {
      const maTheLoai = Number(theloai);
      if (!Number.isInteger(maTheLoai) || maTheLoai < 1) {
        return res.status(400).json({ error: 'Thể loại không hợp lệ' });
      }
      conditions.push('s.MaTheLoai = @MaTheLoai');
      request.input('MaTheLoai', sql.Int, maTheLoai);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const result = await request.query(`
      SELECT s.MaSach, s.TenSach, s.TacGia, s.NhaXuatBan, s.NamXuatBan,
             s.MaTheLoai, s.SoLuong, s.SoLuongConLai, s.GiaTri,
             tl.TenTheLoai
      FROM SACH s
      JOIN THE_LOAI tl ON tl.MaTheLoai = s.MaTheLoai
      ${whereClause}
      ORDER BY s.MaSach DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;

      SELECT COUNT(*) AS Total FROM SACH s ${whereClause};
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

// GET /api/sach/:id - Chi tiết sách
router.get('/:id', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT s.*, tl.TenTheLoai FROM SACH s
        JOIN THE_LOAI tl ON tl.MaTheLoai = s.MaTheLoai
        WHERE s.MaSach = @id
      `);
    if (!result.recordset[0]) return res.status(404).json({ error: 'Không tìm thấy sách' });
    res.json(result.recordset[0]);
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// POST /api/sach - Thêm sách mới
router.post('/', async (req, res) => {
  try {
    const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('TenSach', sql.NVarChar, TenSach)
      .input('TacGia', sql.NVarChar, TacGia)
      .input('NhaXuatBan', sql.NVarChar, NhaXuatBan)
      .input('NamXuatBan', sql.Int, NamXuatBan)
      .input('MaTheLoai', sql.Int, MaTheLoai)
      .input('SoLuong', sql.Int, SoLuong)
      .input('GiaTri', sql.Decimal(12, 0), GiaTri)
      .query(`
        INSERT INTO SACH (TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, SoLuongConLai, GiaTri)
        VALUES (@TenSach, @TacGia, @NhaXuatBan, @NamXuatBan, @MaTheLoai, @SoLuong, @SoLuong, @GiaTri);
        SELECT SCOPE_IDENTITY() AS MaSach;
      `);
    res.json({ MaSach: result.recordset[0].MaSach, message: 'Thêm sách thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// PUT /api/sach/:id - Cập nhật sách
router.put('/:id', async (req, res) => {
  try {
    const { TenSach, TacGia, NhaXuatBan, NamXuatBan, MaTheLoai, SoLuong, GiaTri } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('TenSach', sql.NVarChar, TenSach)
      .input('TacGia', sql.NVarChar, TacGia)
      .input('NhaXuatBan', sql.NVarChar, NhaXuatBan)
      .input('NamXuatBan', sql.Int, NamXuatBan)
      .input('MaTheLoai', sql.Int, MaTheLoai)
      .input('SoLuong', sql.Int, SoLuong)
      .input('GiaTri', sql.Decimal(12, 0), GiaTri)
      .query(`
        DECLARE @DangMuon INT;
        SELECT @DangMuon = SoLuong - SoLuongConLai FROM SACH WHERE MaSach = @id;

        IF @DangMuon IS NULL
        BEGIN
          RAISERROR(N'Không tìm thấy sách', 16, 1);
          RETURN;
        END;

        IF @SoLuong < @DangMuon
        BEGIN
          RAISERROR(N'Số lượng mới không được nhỏ hơn số sách đang được mượn', 16, 1);
          RETURN;
        END;

        UPDATE SACH
        SET TenSach=@TenSach, TacGia=@TacGia, NhaXuatBan=@NhaXuatBan,
            NamXuatBan=@NamXuatBan, MaTheLoai=@MaTheLoai, SoLuong=@SoLuong,
            SoLuongConLai=@SoLuong - @DangMuon, GiaTri=@GiaTri
        WHERE MaSach=@id
      `);
    res.json({ message: 'Cập nhật thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

// DELETE /api/sach/:id - Xóa sách
router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    const check = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT SUM(CASE WHEN TrangThai IN (N'Đang mượn', N'Quá hạn') THEN 1 ELSE 0 END) AS DangMuon
        FROM MUON_SACH WHERE MaSach = @id
      `);

    const DangMuon = check.recordset[0].DangMuon;
    if (DangMuon > 0) {
      return res.status(400).json({
        error: `Sách đang được mượn (${DangMuon} phiếu chưa trả). Vui lòng hoàn tất trả sách trước khi xóa.`,
      });
    }

    await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        BEGIN TRANSACTION;
        DELETE FROM PHAT    WHERE MaMuon IN (SELECT MaMuon FROM MUON_SACH WHERE MaSach = @id);
        DELETE FROM MUON_SACH WHERE MaSach = @id;
        DELETE FROM SACH WHERE MaSach = @id;
        COMMIT;
      `);
    res.json({ message: 'Xóa thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

module.exports = router;
