import React, { useEffect, useState, useCallback } from 'react';
import { muonAPI, sachAPI, thanhVienAPI } from '../api';
import Modal, { Field } from '../components/Modal';

const getStatusClass = (status) => {
  if (status === 'Đang mượn') return 'status-badge status-badge--info';
  if (status === 'Đã trả') return 'status-badge status-badge--success';
  if (status === 'Quá hạn') return 'status-badge status-badge--danger';
  if (status === 'Mất sách') return 'status-badge status-badge--warning';
  return 'status-badge status-badge--muted';
};

export default function MuonSach({ isAuthenticated }) {
  const [data, setData]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [filter, setFilter]     = useState('');
  const [loading, setLoading]   = useState(isAuthenticated);
  const [modal, setModal]       = useState(false);
  const [sachList, setSachList] = useState([]);
  const [tvList, setTvList]     = useState([]);
  const [form, setForm]         = useState({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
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
      const res = await muonAPI.getAll({ trangthai: filter, page, limit: LIMIT });
      setData(res.data); setTotal(res.total);
      setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [filter, page, isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const closeModal = () => {
    setModal(false);
    setError('');
    setForm({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
  };

  const openModal = async () => {
    if (!isAuthenticated) return;
    setForm({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
    setModal(true); setError('');
    try {
      const [s, tv] = await Promise.all([
        sachAPI.getAll({ limit: 100 }),
        thanhVienAPI.getAll({ limit: 100 }),
      ]);
      setSachList(s.data.filter(x => x.SoLuongConLai > 0));
      setTvList(tv.data.filter(x => x.TrangThai === 'Hoạt động'));
    } catch (e) {
      setError(e.message);
    }
  };

  const handleMuon = async () => {
    if (!form.MaTV) return setError('Vui lòng chọn thành viên.');
    if (!form.MaSach) return setError('Vui lòng chọn sách.');
    if (!form.SoNgayMuon || Number(form.SoNgayMuon) < 1) return setError('Số ngày mượn phải ít nhất là 1.');
    if (Number(form.SoNgayMuon) > 90) return setError('Số ngày mượn tối đa là 90 ngày.');
    try {
      await muonAPI.create(form);
      closeModal(); load();
    } catch (e) { setError(e.message); }
  };

  const handleTra = async (id) => {
    if (!window.confirm('Xác nhận trả sách này?')) return;
    try {
      const res = await muonAPI.traSach(id);
      const d = res.data;
      if (d.SoNgayTre > 0) alert(`Trả thành công.\nTrễ ${d.SoNgayTre} ngày - Phạt: ${d.TienPhat.toLocaleString('vi-VN')} ₫`);
      else alert('Trả sách thành công.');
      load();
    } catch (e) { setError(e.message); }
  };

  const totalPages = Math.ceil(total / LIMIT);
  const TABS = ['', 'Đang mượn', 'Quá hạn', 'Đã trả'];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Mượn / Trả Sách</h1>
          <div className="page-subtitle">{total} phiếu</div>
        </div>
        {isAuthenticated && <button className="btn-primary" onClick={openModal}>+ Tạo phiếu mượn</button>}
      </div>

      <div className="tabs">
        {TABS.map(t => (
          <button key={t} className={`tab ${filter === t ? 'tab--active' : ''}`}
            disabled={!isAuthenticated}
            onClick={() => { setFilter(t); setPage(1); }}>
            {t || 'Tất cả'}
          </button>
        ))}
      </div>

      {error && !modal && <div className="error-message">{error}</div>}

      <div className="table-wrap">
        {loading ? <div className="loading">Đang tải...</div> : (
          <table className="data-table">
            <thead>
              <tr>{['#', 'Thành viên', 'Sách', 'Ngày mượn', 'Hạn trả', 'Trạng thái', ...(isAuthenticated ? ['Thao tác'] : [])].map(h =>
                <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr><td colSpan={isAuthenticated ? 7 : 6} className="table-empty">Không có dữ liệu</td></tr>
              ) : data.map(m => (
                <tr key={m.MaMuon}>
                  <td><span className="borrow-code">#{m.MaMuon}</span></td>
                  <td>
                    <div className="entity-title">{m.TenThanhVien}</div>
                    <div className="entity-subtitle">{m.Email}</div>
                  </td>
                  <td>
                    <div>{m.TenSach}</div>
                    <div className="entity-subtitle">{m.TacGia}</div>
                  </td>
                  <td>{new Date(m.NgayMuon).toLocaleDateString('vi-VN')}</td>
                  <td>
                    <div>{new Date(m.NgayHenTra).toLocaleDateString('vi-VN')}</div>
                    {m.SoNgayTre > 0 && m.TrangThai === 'Đang mượn' && (
                      <div className="fine-danger">Trễ {m.SoNgayTre} ngày</div>
                    )}
                  </td>
                  <td>
                    <span className={getStatusClass(m.TrangThai)}>{m.TrangThai}</span>
                  </td>
                  {isAuthenticated && (
                    <td>
                      {(m.TrangThai === 'Đang mượn' || m.TrangThai === 'Quá hạn') && (
                        <button className="btn-return" onClick={() => handleTra(m.MaMuon)}>Trả sách</button>
                      )}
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
        <Modal title="Tạo phiếu mượn sách" onClose={closeModal}>
          {error && <div className="error-message">{error}</div>}
          <Field label="Thành viên *">
            <select className="form-input" value={form.MaTV} onChange={e => setForm({ ...form, MaTV: e.target.value })}>
              <option value="">-- Chọn thành viên --</option>
              {tvList.map(tv => <option key={tv.MaTV} value={tv.MaTV}>{tv.HoTen} - {tv.Email}</option>)}
            </select>
          </Field>
          <Field label="Sách muốn mượn *">
            <select className="form-input" value={form.MaSach} onChange={e => setForm({ ...form, MaSach: e.target.value })}>
              <option value="">-- Chọn sách (còn {sachList.length} cuốn) --</option>
              {sachList.map(s => <option key={s.MaSach} value={s.MaSach}>{s.TenSach} - còn {s.SoLuongConLai}</option>)}
            </select>
          </Field>
          <Field label="Số ngày mượn">
            <input className="form-input" type="number" min="1" max="90" value={form.SoNgayMuon}
              onChange={e => setForm({ ...form, SoNgayMuon: e.target.value })} />
          </Field>
          <div className="form-actions">
            <button className="btn-secondary" onClick={closeModal}>Hủy</button>
            <button className="btn-primary" onClick={handleMuon}>Xác nhận mượn</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
