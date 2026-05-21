import React from 'react';
import { NavLink } from 'react-router-dom';

const menu = [
  { path: '/',           label: 'Tổng quan' },
  { path: '/sach',       label: 'Quản lý Sách' },
  { path: '/thanhvien',  label: 'Thành viên' },
  { path: '/muon',       label: 'Mượn / Trả' },
];

export default function Sidebar({ user, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div>
          <div className="sidebar-logo-title">THƯ VIỆN</div>
          <div className="sidebar-logo-sub">Hệ thống quản lý</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {menu.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              isActive ? 'sidebar-link sidebar-link--active' : 'sidebar-link'
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {user ? (
        <div className="sidebar-account">
          <div className="sidebar-account-name">{user.HoTen}</div>
          <div className="sidebar-account-email">{user.Email}</div>
          <button className="btn-secondary sidebar-logout" onClick={onLogout}>
            Đăng xuất
          </button>
        </div>
      ) : (
        <div className="sidebar-account">
          <NavLink to="/login" className="btn-secondary sidebar-login">
            Đăng nhập
          </NavLink>
        </div>
      )}
    </aside>
  );
}
