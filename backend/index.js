const express = require('express');
const cors    = require('cors');
require('dotenv').config();
const { requireAuth } = require('./auth');
const { setupCodeAdmin } = require('./accountSetup');

const app = express();

// Middleware
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// Routes
app.use('/api/auth',       require('./routes/auth'));
app.use('/api/sach',       requireAuth, require('./routes/sach'));
app.use('/api/thanhvien',  requireAuth, require('./routes/thanhvien'));
app.use('/api/muon',       requireAuth, require('./routes/muon'));
app.use('/api/theloai',    requireAuth, require('./routes/theloai'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', time: new Date().toISOString() });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Lỗi máy chủ nội bộ' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server đang chạy tại http://localhost:${PORT}`);
  setupCodeAdmin().catch(err => {
    console.error('Không thể tạo tài khoản admin trong code:', err.message);
  });
});
