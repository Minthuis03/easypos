// Quản lý trạng thái đăng nhập bằng React Context: mọi component đọc được người dùng hiện tại qua useAuth().

import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

const Ctx = createContext(null);
/** Hook lấy { user, ready, login, logout, isAdmin } ở bất kỳ component nào. */
export const useAuth = () => useContext(Ctx);

/**
 * Bọc toàn bộ ứng dụng, giữ thông tin người đang đăng nhập.
 * - user: tài khoản hiện tại (null nếu chưa đăng nhập)
 * - ready: đã kiểm tra xong token lúc mở trang hay chưa (chưa xong thì App chưa vẽ gì)
 * - isAdmin: true nếu vai trò là ADMIN, dùng để ẩn/hiện menu và trang quản lý
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Mở trang mà còn token: hỏi máy chủ token còn hợp lệ không để lấy lại người dùng (giữ đăng nhập khi nhấn F5)
  useEffect(() => {
    if (!localStorage.getItem('token')) return setReady(true);
    api('/auth/me').then(setUser).catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, []);

  // Đăng nhập: gọi API, lưu token vào localStorage, lưu người dùng vào state
  const login = async (tenDangNhap, matKhau) => {
    const r = await api('/auth/login', { method: 'POST', body: { tenDangNhap, matKhau } });
    localStorage.setItem('token', r.token);
    setUser(r.user);
  };
  // Đăng xuất: xóa token; user = null nên App tự chuyển về trang đăng nhập
  const logout = () => { localStorage.removeItem('token'); setUser(null); };

  return <Ctx.Provider value={{ user, ready, login, logout, isAdmin: user?.VaiTro === 'ADMIN' }}>{children}</Ctx.Provider>;
}
