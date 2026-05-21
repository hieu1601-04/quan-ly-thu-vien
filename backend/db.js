const sql = require('mssql');
require('dotenv').config();

const toBool = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return ['true', '1', 'yes', 'y'].includes(String(value).toLowerCase());
};

const parseServer = (serverValue) => {
  const rawServer = serverValue || 'localhost';
  const [server, instanceName] = rawServer.split('\\');
  return {
    server,
    instanceName,
  };
};

const getSqlErrorMessage = (err) => {
  const message = err?.message || '';
  const errNumber = err?.number ?? err?.originalError?.number;

  if (err?.code === 'ELOGIN' || /Login failed/i.test(message)) {
    return 'Không đăng nhập được SQL Server. Kiểm tra DB_USER, DB_PASSWORD trong backend/.env và bật SQL Server Authentication.';
  }

  if (err?.code === 'ESOCKET' || /Failed to connect|Could not connect|Connection lost/i.test(message)) {
    return 'Không kết nối được SQL Server. Kiểm tra DB_SERVER, DB_PORT và service SQL Server.';
  }

  if (err?.code === 'EINSTLOOKUP' || /Port for .* not found/i.test(message)) {
    return 'Không tìm được SQL Server instance. Nếu đã dùng DB_PORT thì DB_SERVER chỉ nên là tên máy hoặc localhost, không kèm \\INSTANCE.';
  }

  // Lỗi SQL Server theo mã lỗi (trả về tiếng Anh mặc định → dịch sang tiếng Việt)
  if (errNumber === 2627 || errNumber === 2601) {
    return 'Dữ liệu đã tồn tại, không thể thêm trùng lặp.';
  }
  if (errNumber === 547) {
    return 'Không thể xóa vì dữ liệu này đang được sử dụng ở nơi khác trong hệ thống.';
  }
  if (errNumber === 515) {
    return 'Vui lòng điền đầy đủ các trường bắt buộc.';
  }
  if (errNumber === 8152) {
    return 'Nội dung nhập vào quá dài, vui lòng rút ngắn lại.';
  }
  if (errNumber === 245 || errNumber === 8114) {
    return 'Dữ liệu nhập vào không đúng định dạng số.';
  }

  return message || 'Có lỗi khi làm việc với cơ sở dữ liệu.';
};

const getSqlErrorStatus = (err, fallbackStatus = 500) => {
  if (['ELOGIN', 'ESOCKET', 'EINSTLOOKUP'].includes(err?.code)) return 503;
  return fallbackStatus;
};

const serverInfo = parseServer(process.env.DB_SERVER);
const port = parseInt(process.env.DB_PORT, 10);

const config = {
  server: serverInfo.server,
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE || 'QuanLyThuVien',
  port: port || undefined,
  options: {
    encrypt: toBool(process.env.DB_ENCRYPT, false),
    trustServerCertificate: true,
    enableArithAbort: true,
    ...(port ? {} : { instanceName: serverInfo.instanceName }),
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool;

const getPool = async () => {
  if (!pool) {
    pool = await sql.connect(config);
    console.log('✅ Kết nối SQL Server thành công!');
  }
  return pool;
};

module.exports = { getPool, sql, getSqlErrorMessage, getSqlErrorStatus };
