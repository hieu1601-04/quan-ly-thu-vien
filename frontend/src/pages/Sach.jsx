import React, { useEffect, useState, useCallback } from 'react';
import { sachAPI, theLoaiAPI } from '../api';
import Modal, { Field } from '../components/Modal';

const initForm = { TenSach: '', TacGia: '', NhaXuatBan: '', NamXuatBan: '', MaTheLoai: '', SoLuong: 1, GiaTri: '' };

export default function Sach({ isAuthenticated }) {
  const [sach, setSach]         = useState([]);
  const [theLoai, setTheLoai]   = useState([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(isAuthenticated);
  const [modal, setModal]       = useState(null); // null | 'add' | 'edit'
  const [selected, setSelected] = useState(null);
  const [form, setForm]         = useState(initForm);
  const [error, setError]       = useState('');
  const LIMIT = 10;

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setSach([]);
      setTotal(0);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await sachAPI.getAll({ page, limit: LIMIT });
      setSach(res.data); setTotal(res.total);
      setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [page, isAuthenticated]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!isAuthenticated) {
      setTheLoai([]);
      return;
    }

    theLoaiAPI.getAll()
      .then(setTheLoai)
      .catch(e => setError(e.message));
  }, [isAuthenticated]);

  const openAdd  = () => { setForm(initForm); setModal('add'); setError(''); };
  const openEdit = (s) => {
    setSelected(s);
    setForm({
      TenSach: s.TenSach || '',
      TacGia: s.TacGia || '',
      NhaXuatBan: s.NhaXuatBan || '',
      NamXuatBan: s.NamXuatBan ?? '',
      MaTheLoai: s.MaTheLoai != null ? String(s.MaTheLoai) : '',
      SoLuong: s.SoLuong ?? 1,
      GiaTri: s.GiaTri ?? '',
    });
    setModal('edit');
    setError('');
  };
  const closeModal = () => { setModal(null); setError(''); };

  const handleSubmit = async () => {
    if (!form.TenSach.trim()) return setError('Vui lòng nhập tên sách.');
    if (!form.TacGia.trim()) return setError('Vui lòng nhập tác giả.');
    if (!form.MaTheLoai) return setError('Vui lòng chọn thể loại.');
    if (!form.SoLuong || Number(form.SoLuong) < 1) return setError('Số lượng phải ít nhất là 1.');
    if (form.NamXuatBan !== '' && (Number(form.NamXuatBan) < 1000 || Number(form.NamXuatBan) > new Date().getFullYear()))
      return setError(`Năm xuất bản phải từ 1000 đến ${new Date().getFullYear()}.`);
    if (form.GiaTri !== '' && Number(form.GiaTri) < 0) return setError('Giá trị không được âm.');
    try {
      if (modal === 'add') await sachAPI.create(form);
      else await sachAPI.update(selected.MaSach, form);
      closeModal(); load();
    } catch (e) { setError(e.message); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Xóa sách này?')) return;
    try { await sachAPI.delete(id); load(); }
    catch (e) { setError(e.message); }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý Sách</h1>
          <div className="page-subtitle">{total} cuốn sách trong hệ thống</div>
        </div>
        {isAuthenticated && <button className="btn-primary" onClick={openAdd}>+ Thêm sách</button>}
      </div>

      {error && !modal && <div className="error-message">{error}</div>}

      <div className="table-wrap">
        {loading ? <div className="loading">Đang tải...</div> : (
          <table className="data-table">
            <thead>
              <tr>
                {['Tên sách', 'Tác giả', 'Thể loại', 'Còn lại / Tổng', 'Giá trị', ...(isAuthenticated ? ['Thao tác'] : [])].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sach.length === 0 ? (
                <tr><td colSpan={isAuthenticated ? 6 : 5} className="table-empty">Không có dữ liệu</td></tr>
              ) : sach.map(s => (
                <tr key={s.MaSach}>
                  <td>
                    <div className="entity-title">{s.TenSach}</div>
                    <div className="entity-subtitle">{s.NhaXuatBan} {s.NamXuatBan ? `- ${s.NamXuatBan}` : ''}</div>
                  </td>
                  <td>{s.TacGia}</td>
                  <td><span className="tag">{s.TenTheLoai}</span></td>
                  <td>
                    <span className={`stock-count ${s.SoLuongConLai === 0 ? 'stock-count--empty' : 'stock-count--available'}`}>
                      {s.SoLuongConLai}
                    </span>
                    <span className="muted"> / {s.SoLuong}</span>
                  </td>
                  <td>{s.GiaTri ? s.GiaTri.toLocaleString('vi-VN') + ' ₫' : '-'}</td>
                  {isAuthenticated && (
                    <td>
                      <button className="btn-edit" onClick={() => openEdit(s)}>Sửa</button>
                      <button className="btn-delete" onClick={() => handleDelete(s.MaSach)}>Xóa</button>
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
        <Modal title={modal === 'add' ? 'Thêm sách mới' : 'Chỉnh sửa sách'} onClose={closeModal}>
          {error && <div className="error-message">{error}</div>}
          <Field label="Tên sách *">
            <input className="form-input" value={form.TenSach} onChange={e => setForm({ ...form, TenSach: e.target.value })} />
          </Field>
          <Field label="Tác giả *">
            <input className="form-input" value={form.TacGia} onChange={e => setForm({ ...form, TacGia: e.target.value })} />
          </Field>
          <div className="form-grid">
            <Field label="Nhà xuất bản">
              <input className="form-input" value={form.NhaXuatBan} onChange={e => setForm({ ...form, NhaXuatBan: e.target.value })} />
            </Field>
            <Field label="Năm xuất bản">
              <input className="form-input" type="number" value={form.NamXuatBan} onChange={e => setForm({ ...form, NamXuatBan: e.target.value })} />
            </Field>
          </div>
          <Field label="Thể loại *">
            <select className="form-input" value={form.MaTheLoai} onChange={e => setForm({ ...form, MaTheLoai: e.target.value })}>
              <option value="">-- Chọn thể loại --</option>
              {theLoai.map(tl => <option key={tl.MaTheLoai} value={tl.MaTheLoai}>{tl.TenTheLoai}</option>)}
            </select>
          </Field>
          <div className="form-grid">
            <Field label="Số lượng">
              <input className="form-input" type="number" min="1" value={form.SoLuong} onChange={e => setForm({ ...form, SoLuong: e.target.value })} />
            </Field>
            <Field label="Giá trị (₫)">
              <input className="form-input" type="number" value={form.GiaTri} onChange={e => setForm({ ...form, GiaTri: e.target.value })} />
            </Field>
          </div>
          <div className="form-actions">
            <button className="btn-secondary" onClick={closeModal}>Hủy</button>
            <button className="btn-primary" onClick={handleSubmit}>
              {modal === 'add' ? 'Thêm sách' : 'Lưu thay đổi'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
