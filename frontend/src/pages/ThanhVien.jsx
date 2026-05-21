import React, { useEffect, useState, useCallback } from 'react';
import { thanhVienAPI } from '../api';
import Modal, { Field } from '../components/Modal';

const initForm = { HoTen: '', Email: '', SoDienThoai: '', DiaChi: '', NgayHetHan: '', TrangThai: 'Hoạt động' };

const getStatusClass = (status) => {
  if (status === 'Hoạt động') return 'status-badge status-badge--success';
  if (status === 'Tạm khóa') return 'status-badge status-badge--warning';
  if (status === 'Hết hạn') return 'status-badge status-badge--danger';
  return 'status-badge status-badge--muted';
};

export default function ThanhVien({ isAuthenticated }) {
  const [data, setData]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(isAuthenticated);
  const [modal, setModal]       = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm]         = useState(initForm);
  const [error, setError]       = useState('');
  const LIMIT = 10;

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setData([]);
      setTotal(0);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await thanhVienAPI.getAll({ page, limit: LIMIT });
      setData(res.data); setTotal(res.total);
      setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [page, isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const openAdd  = () => { setForm(initForm); setModal('add'); setError(''); };
  const openEdit = (tv) => {
    setSelected(tv);
    setForm({
      HoTen: tv.HoTen || '',
      Email: tv.Email || '',
      SoDienThoai: tv.SoDienThoai ?? '',
      DiaChi: tv.DiaChi ?? '',
      NgayHetHan: tv.NgayHetHan?.slice(0, 10) ?? '',
      TrangThai: tv.TrangThai || 'Hoạt động',
    });
    setModal('edit');
    setError('');
  };

  const closeModal = () => { setModal(null); setError(''); };

  const handleSubmit = async () => {
    if (!form.HoTen.trim()) return setError('Vui lòng nhập họ tên.');
    if (!form.Email.trim()) return setError('Vui lòng nhập email.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.Email)) return setError('Email không hợp lệ.');
    if (form.SoDienThoai && !/^[0-9]{9,11}$/.test(form.SoDienThoai.trim()))
      return setError('Số điện thoại không hợp lệ (9–11 chữ số).');
    if (!form.NgayHetHan) return setError('Vui lòng chọn ngày hết hạn.');
    try {
      if (modal === 'add') await thanhVienAPI.create(form);
      else await thanhVienAPI.update(selected.MaTV, form);
      closeModal(); load();
    } catch (e) { setError(e.message); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Xóa thành viên này?')) return;
    try { await thanhVienAPI.delete(id); load(); }
    catch (e) { setError(e.message); }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý Thành viên</h1>
          <div className="page-subtitle">{total} thành viên</div>
        </div>
        {isAuthenticated && <button className="btn-primary" onClick={openAdd}>+ Thêm thành viên</button>}
      </div>

      {error && !modal && <div className="error-message">{error}</div>}

      <div className="table-wrap">
        {loading ? <div className="loading">Đang tải...</div> : (
          <table className="data-table">
            <thead>
              <tr>{['Họ tên', 'Email', 'Số điện thoại', 'Ngày hết hạn', 'Trạng thái', ...(isAuthenticated ? ['Thao tác'] : [])].map(h =>
                <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr><td colSpan={isAuthenticated ? 6 : 5} className="table-empty">Không có dữ liệu</td></tr>
              ) : data.map(tv => (
                <tr key={tv.MaTV}>
                  <td>
                    <div className="avatar">{tv.HoTen[0]}</div>
                    <span className="entity-title entity-title--inline">{tv.HoTen}</span>
                  </td>
                  <td>{tv.Email}</td>
                  <td>{tv.SoDienThoai || '-'}</td>
                  <td>{tv.NgayHetHan ? new Date(tv.NgayHetHan).toLocaleDateString('vi-VN') : '-'}</td>
                  <td>
                    <span className={getStatusClass(tv.TrangThai)}>{tv.TrangThai}</span>
                  </td>
                  {isAuthenticated && (
                    <td>
                      <button className="btn-edit" onClick={() => openEdit(tv)}>Sửa</button>
                      <button className="btn-delete" onClick={() => handleDelete(tv.MaTV)}>Xóa</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isAuthenticated && totalPages > 1 && (
        <div className="pagination">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
            <button key={p} className={`page-btn ${p === page ? 'page-btn--active' : ''}`}
              onClick={() => setPage(p)}>{p}</button>
          ))}
        </div>
      )}

      {isAuthenticated && modal && (
        <Modal title={modal === 'add' ? 'Thêm thành viên' : 'Chỉnh sửa thành viên'} onClose={closeModal}>
          {error && <div className="error-message">{error}</div>}
          <Field label="Họ tên *">
            <input className="form-input" value={form.HoTen} onChange={e => setForm({ ...form, HoTen: e.target.value })} />
          </Field>
          <Field label="Email *">
            <input className="form-input" type="email" value={form.Email} onChange={e => setForm({ ...form, Email: e.target.value })} />
          </Field>
          <div className="form-grid">
            <Field label="Số điện thoại">
              <input className="form-input" value={form.SoDienThoai} onChange={e => setForm({ ...form, SoDienThoai: e.target.value })} />
            </Field>
            <Field label="Ngày hết hạn *">
              <input className="form-input" type="date" value={form.NgayHetHan} onChange={e => setForm({ ...form, NgayHetHan: e.target.value })} />
            </Field>
          </div>
          <Field label="Địa chỉ">
            <input className="form-input" value={form.DiaChi} onChange={e => setForm({ ...form, DiaChi: e.target.value })} />
          </Field>
          {modal === 'edit' && (
            <Field label="Trạng thái">
              <select className="form-input" value={form.TrangThai} onChange={e => setForm({ ...form, TrangThai: e.target.value })}>
                <option>Hoạt động</option>
                <option>Tạm khóa</option>
                <option>Hết hạn</option>
              </select>
            </Field>
          )}
          <div className="form-actions">
            <button className="btn-secondary" onClick={closeModal}>Hủy</button>
            <button className="btn-primary" onClick={handleSubmit}>
              {modal === 'add' ? 'Thêm' : 'Lưu'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
