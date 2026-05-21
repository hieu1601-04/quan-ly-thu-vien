const express = require('express');
const router = express.Router();
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');

router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT * FROM THE_LOAI ORDER BY TenTheLoai');
    res.json(result.recordset);
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

router.post('/', async (req, res) => {
  try {
    const { TenTheLoai, MoTa } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('TenTheLoai', sql.NVarChar, TenTheLoai)
      .input('MoTa', sql.NVarChar, MoTa)
      .query(`
        INSERT INTO THE_LOAI (TenTheLoai, MoTa) VALUES (@TenTheLoai, @MoTa);
        SELECT SCOPE_IDENTITY() AS MaTheLoai;
      `);
    res.json({ MaTheLoai: result.recordset[0].MaTheLoai, message: 'Thêm thành công' });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

module.exports = router;
