// Trang Tài khoản (chỉ Admin): thêm, sửa, đặt lại mật khẩu, khóa / mở khóa tài khoản nhân viên.

import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Field, Modal, PageHead, guard } from '../ui';

export default function TaiKhoan() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(null);

  // Tải danh sách tài khoản
  const load = () => api('/tai-khoan').then(setList);
  useEffect(() => { load(); }, []);

  // Lưu form: có id là sửa (không đổi được tên đăng nhập), không có là thêm mới
  const save = async (e) => {
    e.preventDefault();
    const d = form;
    const editing = !!d.id;
    const body = { hoTen: d.hoTen, tenDangNhap: d.tenDangNhap, vaiTro: d.vaiTro, matKhau: d.matKhau };
    const ok = await guard(() => api(editing ? `/tai-khoan/${d.id}` : '/tai-khoan', { method: editing ? 'PUT' : 'POST', body }), 'Đã lưu');
    if (ok) { setForm(null); load(); }
  };
  // Khóa tài khoản đang hoạt động hoặc mở khóa tài khoản bị khóa
  const khoa = async (t) => {
    await guard(() => api(`/tai-khoan/${t.MaTK}/khoa`, { method: 'PUT', body: { khoa: !!t.TrangThai } }), t.TrangThai ? 'Đã khóa tài khoản' : 'Đã mở khóa');
    load();
  };
  // Cập nhật một trường trong form
  const set = (k, v) => setForm({ ...form, [k]: v });

  return (
    <div>
      <PageHead title="Tài khoản" sub="Quản lý tài khoản nhân viên và phân quyền">
        <button className="btn btn-primary" onClick={() => setForm({ hoTen: '', tenDangNhap: '', vaiTro: 'NHANVIEN', matKhau: '' })}>+ Thêm tài khoản</button>
      </PageHead>
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-slate-200"><tr><th className="th">Họ tên</th><th className="th">Tên đăng nhập</th><th className="th">Vai trò</th><th className="th">Trạng thái</th><th className="th" /></tr></thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.MaTK} className="border-b border-slate-100">
                <td className="td font-medium">{t.HoTen}</td>
                <td className="td">{t.TenDangNhap}</td>
                <td className="td">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.VaiTro === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'}`}>
                    {t.VaiTro === 'ADMIN' ? 'Admin' : 'Nhân viên'}
                  </span>
                </td>
                <td className="td">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.TrangThai ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                    {t.TrangThai ? 'Hoạt động' : 'Bị khóa'}
                  </span>
                </td>
                <td className="td whitespace-nowrap text-right">
                  <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => setForm({ id: t.MaTK, hoTen: t.HoTen, tenDangNhap: t.TenDangNhap, vaiTro: t.VaiTro, matKhau: '' })}>Sửa</button>
                  {t.MaTK !== user.MaTK && (
                    <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => khoa(t)}>{t.TrangThai ? 'Khóa' : 'Mở khóa'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Popup thêm/sửa tài khoản */}
      {form && (
        <Modal title={form.id ? 'Sửa tài khoản' : 'Thêm tài khoản'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Field label="Họ tên"><input className="input" autoFocus value={form.hoTen} onChange={(e) => set('hoTen', e.target.value)} /></Field>
            <Field label="Tên đăng nhập"><input className="input disabled:bg-slate-100" disabled={!!form.id} value={form.tenDangNhap} onChange={(e) => set('tenDangNhap', e.target.value)} /></Field>
            <Field label="Vai trò">
              <select className="input" value={form.vaiTro} onChange={(e) => set('vaiTro', e.target.value)}>
                <option value="NHANVIEN">Nhân viên</option>
                <option value="ADMIN">Admin</option>
              </select>
            </Field>
            <Field label={form.id ? 'Mật khẩu mới (bỏ trống nếu không đổi)' : 'Mật khẩu (tối thiểu 6 ký tự)'}>
              <input type="password" className="input" value={form.matKhau} onChange={(e) => set('matKhau', e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Hủy</button><button className="btn btn-primary">Lưu</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
