// Khung ứng dụng: định tuyến các trang theo vai trò, thanh menu và popup đổi mật khẩu.

import { useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { api } from './api';
import { Field, Modal, Toaster, guard } from './ui';
import Login from './pages/Login';
import BanHang from './pages/BanHang';
import QuanLyBan from './pages/QuanLyBan';
import ThucDon from './pages/ThucDon';
import TaiKhoan from './pages/TaiKhoan';
import BaoCao from './pages/BaoCao';

/** Popup đổi mật khẩu của người đang đăng nhập (POST /api/auth/doi-mat-khau). */
function ChangePassword({ onClose }) {
  const [f, setF] = useState({ matKhauCu: '', matKhauMoi: '' });
  const submit = async (e) => {
    e.preventDefault();
    if (await guard(() => api('/auth/doi-mat-khau', { method: 'POST', body: f }), 'Đã đổi mật khẩu')) onClose();
  };
  return (
    <Modal title="Đổi mật khẩu" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Mật khẩu hiện tại"><input type="password" className="input" value={f.matKhauCu} onChange={(e) => setF({ ...f, matKhauCu: e.target.value })} autoFocus /></Field>
        <Field label="Mật khẩu mới (tối thiểu 6 ký tự)"><input type="password" className="input" value={f.matKhauMoi} onChange={(e) => setF({ ...f, matKhauMoi: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button><button className="btn btn-primary">Lưu</button></div>
      </form>
    </Modal>
  );
}

/** Khung chung sau khi đăng nhập: thanh menu trên cùng (lọc mục theo vai trò), tên người dùng, nút đổi mật khẩu và đăng xuất. */
function Shell({ children }) {
  const { user, logout, isAdmin } = useAuth();
  const [pw, setPw] = useState(false);
  // Mỗi mục: [đường dẫn, nhãn, có hiển thị không]. Nhân viên chỉ thấy mục Bán hàng
  const links = [
    ['/', 'Bán hàng', true],
    ['/ban', 'Bàn & Khu vực', isAdmin],
    ['/thuc-don', 'Thực đơn', isAdmin],
    ['/tai-khoan', 'Tài khoản', isAdmin],
    ['/bao-cao', 'Báo cáo', isAdmin],
  ].filter((l) => l[2]);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 bg-slate-900 px-5 py-2.5 text-white">
        <div className="text-xl font-extrabold tracking-tight"><span className="text-brand-500">Easy</span>Pos</div>
        <nav className="flex flex-1 flex-wrap gap-1">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <div className="text-right leading-tight">
            <div className="font-semibold">{user.HoTen}</div>
            <div className="text-xs text-slate-400">{isAdmin ? 'Admin (chủ cửa hàng)' : 'Nhân viên'}</div>
          </div>
          <button className="cursor-pointer rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs hover:bg-slate-800" onClick={() => setPw(true)}>Đổi mật khẩu</button>
          <button className="cursor-pointer rounded-lg bg-slate-700 px-2.5 py-1.5 text-xs hover:bg-slate-600" onClick={logout}>Đăng xuất</button>
        </div>
      </header>
      <main className="flex-1 p-4 md:p-6">{children}</main>
      {pw && <ChangePassword onClose={() => setPw(false)} />}
    </div>
  );
}

/**
 * Định tuyến chính.
 * Chưa đăng nhập: chỉ có trang /login, mọi đường dẫn khác chuyển về /login.
 * Đã đăng nhập: các trang quản lý chỉ được khai báo khi là Admin, nên nhân viên gõ URL cũng không vào được
 * (máy chủ vẫn kiểm tra quyền thêm một lần ở từng API).
 */
export default function App() {
  const { user, ready, isAdmin } = useAuth();
  // Chờ kiểm tra token xong mới vẽ, tránh nháy trang đăng nhập khi nhấn F5
  if (!ready) return null;
  return (
    <>
      <Toaster />
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <Shell>
          <Routes>
            <Route path="/" element={<BanHang />} />
            {isAdmin && <Route path="/ban" element={<QuanLyBan />} />}
            {isAdmin && <Route path="/thuc-don" element={<ThucDon />} />}
            {isAdmin && <Route path="/tai-khoan" element={<TaiKhoan />} />}
            {isAdmin && <Route path="/bao-cao" element={<BaoCao />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
      )}
    </>
  );
}
