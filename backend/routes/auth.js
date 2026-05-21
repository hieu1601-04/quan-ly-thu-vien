const express = require('express');
const router = express.Router();
const { getPool, sql, getSqlErrorMessage, getSqlErrorStatus } = require('../db');
const { createToken, requireAuth, verifyPassword } = require('../auth');
const { ensureAuthTable } = require('../accountSetup');

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const publicUser = (user) => ({
  MaTaiKhoan: user.MaTaiKhoan,
  HoTen: user.HoTen,
  Email: user.Email,
  VaiTro: user.VaiTro,
});

router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.Email);
    const matKhau = String(req.body.MatKhau || '');

    if (!email || !matKhau) {
      return res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu' });
    }

    const pool = await getPool();
    await ensureAuthTable(pool);

    const result = await pool.request()
      .input('Email', sql.VarChar, email)
      .query(`
        SELECT MaTaiKhoan, HoTen, Email, MatKhauHash, VaiTro, TrangThai
        FROM dbo.TAI_KHOAN
        WHERE Email = @Email
      `);

    const user = result.recordset[0];
    if (!user || !verifyPassword(matKhau, user.MatKhauHash)) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }

    if (user.TrangThai !== 'Hoạt động') {
      return res.status(403).json({ error: 'Tài khoản đang bị khóa' });
    }

    res.json({ token: createToken(user), user: publicUser(user) });
  } catch (err) {
    res.status(getSqlErrorStatus(err)).json({ error: getSqlErrorMessage(err) });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: {
    MaTaiKhoan: req.user.sub,
    HoTen: req.user.name,
    Email: req.user.email,
    VaiTro: req.user.role,
  }});
});

module.exports = router;
