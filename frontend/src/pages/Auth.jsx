import React, { useState } from 'react';
import { authAPI } from '../api';

const initForm = { Email: '', MatKhau: '' };

export default function Auth({ onAuth }) {
  const [form, setForm] = useState(initForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.Email.trim()) return setError('Vui lòng nhập email.');
    if (!form.MatKhau) return setError('Vui lòng nhập mật khẩu.');
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.login(form);
      onAuth(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-box" onSubmit={handleSubmit}>
        <div className="auth-title">THƯ VIỆN</div>
        <div className="auth-subtitle">Đăng nhập hệ thống</div>

        {error && <div className="error-message">{error}</div>}

        <label className="auth-field">
          <span>Email</span>
          <input
            className="form-input"
            type="email"
            value={form.Email}
            onChange={e => setForm({ ...form, Email: e.target.value })}
          />
        </label>

        <label className="auth-field">
          <span>Mật khẩu</span>
          <input
            className="form-input"
            type="password"
            value={form.MatKhau}
            onChange={e => setForm({ ...form, MatKhau: e.target.value })}
          />
        </label>

        <button className="btn-primary auth-submit" disabled={loading}>
          {loading ? 'Đang xử lý...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}
