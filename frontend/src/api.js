import axios from 'axios';

const api = axios.create({ baseURL: '/api' });
const AUTH_KEY = 'thuVienAuth';

export const getStoredAuth = () => {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
  } catch {
    return null;
  }
};

export const saveAuth = (auth) => {
  localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
};

export const clearAuth = () => {
  localStorage.removeItem(AUTH_KEY);
};

api.interceptors.request.use(config => {
  const token = getStoredAuth()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Interceptor xử lý lỗi chung
api.interceptors.response.use(
  res => res.data,
  err => {
    let msg;
    if (!err.response) {
      msg = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.';
    } else {
      msg = err.response.data?.error || 'Có lỗi xảy ra, vui lòng thử lại.';
    }
    if (err.response?.status === 401 && !err.config?.url?.startsWith('/auth')) {
      clearAuth();
      window.dispatchEvent(new Event('auth-expired'));
    }
    return Promise.reject(new Error(msg));
  }
);

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

export const sachAPI = {
  getAll: (params) => api.get('/sach', { params }),
  getById: (id)    => api.get(`/sach/${id}`),
  create: (data)   => api.post('/sach', data),
  update: (id, data) => api.put(`/sach/${id}`, data),
  delete: (id)     => api.delete(`/sach/${id}`),
};

export const thanhVienAPI = {
  getAll: (params) => api.get('/thanhvien', { params }),
  create: (data)   => api.post('/thanhvien', data),
  update: (id, data) => api.put(`/thanhvien/${id}`, data),
  delete: (id)     => api.delete(`/thanhvien/${id}`),
};

export const muonAPI = {
  getAll: (params) => api.get('/muon', { params }),
  create: (data)   => api.post('/muon', data),
  traSach: (id)    => api.put(`/muon/${id}/tra`),
  thongKe: ()      => api.get('/muon/thongke'),
};

export const theLoaiAPI = {
  getAll: () => api.get('/theloai'),
  create: (data) => api.post('/theloai', data),
};

export default api;
