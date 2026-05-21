import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { authAPI, clearAuth, getStoredAuth, saveAuth } from './api';
import Sidebar    from './components/Sidebar';
import Dashboard  from './pages/Dashboard';
import Sach       from './pages/Sach';
import ThanhVien  from './pages/ThanhVien';
import MuonSach   from './pages/MuonSach';
import Auth       from './pages/Auth';

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [checking, setChecking] = useState(Boolean(getStoredAuth()?.token));

  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored?.token) {
      setChecking(false);
      return;
    }

    authAPI.me()
      .then(res => {
        const nextAuth = { token: stored.token, user: res.user };
        saveAuth(nextAuth);
        setAuth(nextAuth);
      })
      .catch(() => {
        clearAuth();
        setAuth(null);
      })
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const handleExpired = () => setAuth(null);
    window.addEventListener('auth-expired', handleExpired);
    return () => window.removeEventListener('auth-expired', handleExpired);
  }, []);

  const handleAuth = (nextAuth) => {
    saveAuth(nextAuth);
    setAuth(nextAuth);
  };

  const handleLogout = () => {
    clearAuth();
    setAuth(null);
  };

  if (checking) return <div className="loading">Đang kiểm tra đăng nhập...</div>;

  const isAuthenticated = Boolean(auth?.token);

  return (
    <BrowserRouter>
      <div className="app-shell">
        <Sidebar user={auth?.user} onLogout={handleLogout} />
        <main className="app-main">
          <Routes>
            <Route path="/"           element={<Dashboard isAuthenticated={isAuthenticated} />} />
            <Route path="/sach"       element={<Sach isAuthenticated={isAuthenticated} />} />
            <Route path="/thanhvien"  element={<ThanhVien isAuthenticated={isAuthenticated} />} />
            <Route path="/muon"       element={<MuonSach isAuthenticated={isAuthenticated} />} />
            <Route path="/login"      element={isAuthenticated ? <Navigate to="/" replace /> : <Auth onAuth={handleAuth} />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
