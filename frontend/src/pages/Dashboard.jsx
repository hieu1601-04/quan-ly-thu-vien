import React, { useEffect, useState } from 'react';
import { muonAPI } from '../api';

const StatCard = ({ label, value, sub }) => (
  <div className="stat-card">
    <div className="stat-value">{value ?? '-'}</div>
    <div className="stat-label">{label}</div>
    {sub && <div className="stat-sub">{sub}</div>}
  </div>
);

const rankClassName = (index) => {
  if (index === 0) return 'rank rank--first';
  if (index === 1) return 'rank rank--second';
  return 'rank';
};

export default function Dashboard({ isAuthenticated }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(isAuthenticated);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setData(null);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    muonAPI.thongKe()
      .then(res => {
        setData(res);
        setError('');
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  if (loading) return <div className="loading">Đang tải...</div>;

  const tk = data?.tongQuan || {};

  return (
    <div className="page page--narrow">
      <div className="dashboard-heading">
        <h1 className="page-title">Tổng quan</h1>
        <div className="dashboard-date">
          {new Date().toLocaleDateString('vi-VN', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="dashboard-grid">
        <StatCard label="Tổng số sách" value={tk.TongSoSach} />
        <StatCard label="Thành viên hoạt động" value={tk.ThanhVienHoatDong} />
        <StatCard label="Đang được mượn" value={tk.DangMuon} />
        <StatCard
          label="Quá hạn chưa trả"
          value={tk.QuaHan}
          sub={tk.QuaHan > 0 ? 'Cần xử lý ngay' : null}
        />
      </div>

      <div className="dashboard-section">
        <h2 className="section-title">Top 5 sách được mượn nhiều nhất</h2>
        <div className="table-scroll">
          <table className="data-table data-table--dashboard">
            <thead>
              <tr>
                <th>#</th>
                <th>Tên sách</th>
                <th>Số lần mượn</th>
              </tr>
            </thead>
            <tbody>
              {data?.sachHot?.length ? data.sachHot.map((s, i) => (
                <tr key={i}>
                  <td>
                    <span className={rankClassName(i)}>{i + 1}</span>
                  </td>
                  <td>{s.TenSach}</td>
                  <td>
                    <span className="badge">{s.SoLanMuon} lần</span>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={3} className="table-empty">Chưa có dữ liệu</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {tk.TienPhatChuaThu > 0 && (
        <div className="money-alert">
          Tổng tiền phạt chưa thu:{' '}
          <strong>{tk.TienPhatChuaThu.toLocaleString('vi-VN')} ₫</strong>
        </div>
      )}
    </div>
  );
}
