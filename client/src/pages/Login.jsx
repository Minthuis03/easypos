// Trang đăng nhập: form tên đăng nhập, mật khẩu và nút điền nhanh tài khoản demo.

import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { guard } from '../ui';

export default function Login() {
  const { user, login } = useAuth();
  const [f, setF] = useState({ u: '', p: '' });
  const [busy, setBusy] = useState(false);
  // Đã đăng nhập thì chuyển thẳng về trang Bán hàng
  if (user) return <Navigate to="/" replace />;

  // Gửi form: gọi login() của AuthProvider; sai mật khẩu thì guard hiện thông báo lỗi
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await guard(() => login(f.u, f.p));
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-brand-700 p-4">
      <div className="card w-full max-w-sm p-7">
        <div className="mb-1 text-center text-3xl font-extrabold tracking-tight"><span className="text-brand-600">Easy</span>Pos</div>
        <p className="mb-6 text-center text-sm text-slate-500">Quản lý bán hàng cho cửa hàng F&amp;B</p>
        <form onSubmit={submit}>
          <label className="mb-3 block text-sm font-medium">Tên đăng nhập
            <input className="input mt-1" value={f.u} onChange={(e) => setF({ ...f, u: e.target.value })} autoFocus />
          </label>
          <label className="mb-5 block text-sm font-medium">Mật khẩu
            <input type="password" className="input mt-1" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} />
          </label>
          <button className="btn btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
        </form>
        <div className="mt-5 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          <div className="mb-1.5 font-semibold text-slate-600">Tài khoản demo (mật khẩu 123456)</div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost !py-1 !text-xs" onClick={() => setF({ u: 'admin', p: '123456' })}>admin</button>
            <button type="button" className="btn btn-ghost !py-1 !text-xs" onClick={() => setF({ u: 'nhanvien', p: '123456' })}>nhanvien</button>
          </div>
        </div>
      </div>
    </div>
  );
}
