const crypto = require('crypto');

const TOKEN_TTL_SECONDS = 60 * 60 * 24;
const SECRET = process.env.AUTH_SECRET || 'thuvien-dev-secret';

const base64url = (value) =>
  Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const decodeBase64url = (value) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
};

const sign = (value) =>
  crypto
    .createHmac('sha256', SECRET)
    .update(value)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash = '') => {
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;

  const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  if (hash.length !== originalHash.length) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
};

const createToken = (user) => {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    sub: user.MaTaiKhoan,
    email: user.Email,
    name: user.HoTen,
    role: user.VaiTro,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  }));
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${sign(unsigned)}`;
};

const verifyToken = (token) => {
  try {
    const parts = token?.split('.');
    if (parts?.length !== 3) return null;

    const [header, payload, signature] = parts;
    const unsigned = `${header}.${payload}`;
    if (sign(unsigned) !== signature) return null;

    const data = JSON.parse(decodeBase64url(payload));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;

    return data;
  } catch {
    return null;
  }
};

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user = verifyToken(token);

  if (!user) {
    return res.status(401).json({ error: 'Bạn cần đăng nhập để sử dụng chức năng này' });
  }

  req.user = user;
  next();
};

module.exports = {
  createToken,
  hashPassword,
  requireAuth,
  verifyPassword,
  verifyToken,
};
