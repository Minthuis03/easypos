// Trang Bàn & Khu vực (chỉ Admin): thêm, sửa, xóa khu vực và bàn.

import { useEffect, useState } from 'react';
import { api } from '../api';
import { Confirm, Field, Modal, PageHead, guard } from '../ui';

export default function QuanLyBan() {
  const [areas, setAreas] = useState([]);
  const [tables, setTables] = useState([]);
  const [filter, setFilter] = useState(0);
  const [form, setForm] = useState(null); // { kind: 'kv'|'ban', data }
  const [del, setDel] = useState(null);

  // Tải song song danh sách khu vực và bàn
  const load = async () => {
    const [k, b] = await Promise.all([api('/khu-vuc'), api('/ban')]);
    setAreas(k); setTables(b);
  };
  useEffect(() => { load(); }, []);

  // Lưu form: một form dùng cho cả khu vực và bàn; có id là sửa (PUT), không có là thêm (POST)
  const save = async (e) => {
    e.preventDefault();
    const { kind, data } = form;
    const editing = !!data.id;
    const path = kind === 'kv' ? '/khu-vuc' : '/ban';
    const body = kind === 'kv' ? { tenKV: data.ten } : { tenBan: data.ten, maKV: Number(data.maKV) };
    const ok = await guard(() => api(editing ? `${path}/${data.id}` : path, { method: editing ? 'PUT' : 'POST', body }), 'Đã lưu');
    if (ok) { setForm(null); load(); }
  };
  // Xóa sau khi người dùng xác nhận; máy chủ từ chối nếu khu vực còn bàn hoặc bàn đã có hóa đơn
  const remove = async () => {
    const path = del.kind === 'kv' ? '/khu-vuc' : '/ban';
    await guard(() => api(`${path}/${del.id}`, { method: 'DELETE' }), 'Đã xóa');
    load();
  };

  // Lọc bàn theo khu vực đang chọn (0 = tất cả)
  const rows = tables.filter((t) => !filter || t.MaKV === filter);

  return (
    <div>
      <PageHead title="Bàn & Khu vực" sub="Quản lý sơ đồ bàn của cửa hàng" />
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* Danh sách khu vực */}
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Khu vực</h2>
            <button className="btn btn-primary !py-1.5" onClick={() => setForm({ kind: 'kv', data: { ten: '' } })}>+ Thêm</button>
          </div>
          <div className="space-y-2">
            {areas.map((k) => (
              <div key={k.MaKV} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div><div className="font-medium">{k.TenKV}</div><div className="text-xs text-slate-500">{k.SoBan} bàn</div></div>
                <div className="flex gap-1 text-sm">
                  <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => setForm({ kind: 'kv', data: { id: k.MaKV, ten: k.TenKV } })}>Sửa</button>
                  <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => setDel({ kind: 'kv', id: k.MaKV, name: k.TenKV })}>Xóa</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Danh sách bàn, lọc theo khu vực */}
        <section className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Danh sách bàn ({rows.length})</h2>
            <div className="flex gap-2">
              <select className="input !w-auto" value={filter} onChange={(e) => setFilter(Number(e.target.value))}>
                <option value={0}>Tất cả khu vực</option>
                {areas.map((k) => <option key={k.MaKV} value={k.MaKV}>{k.TenKV}</option>)}
              </select>
              <button className="btn btn-primary" disabled={!areas.length} onClick={() => setForm({ kind: 'ban', data: { ten: '', maKV: filter || areas[0]?.MaKV } })}>+ Thêm bàn</button>
            </div>
          </div>
          <table className="w-full">
            <thead className="border-b border-slate-200"><tr><th className="th">Tên bàn</th><th className="th">Khu vực</th><th className="th">Trạng thái</th><th className="th" /></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.MaBan} className="border-b border-slate-100">
                  <td className="td font-medium">{t.TenBan}</td>
                  <td className="td">{t.TenKV}</td>
                  <td className="td">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.TrangThai === 'TRONG' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'}`}>
                      {t.TrangThai === 'TRONG' ? 'Trống' : 'Đang phục vụ'}
                    </span>
                  </td>
                  <td className="td text-right">
                    <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => setForm({ kind: 'ban', data: { id: t.MaBan, ten: t.TenBan, maKV: t.MaKV } })}>Sửa</button>
                    <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => setDel({ kind: 'ban', id: t.MaBan, name: t.TenBan })}>Xóa</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* Popup thêm/sửa và hộp xác nhận xóa */}
      {form && (
        <Modal title={`${form.data.id ? 'Sửa' : 'Thêm'} ${form.kind === 'kv' ? 'khu vực' : 'bàn'}`} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Field label={form.kind === 'kv' ? 'Tên khu vực' : 'Tên bàn'}>
              <input className="input" autoFocus value={form.data.ten} onChange={(e) => setForm({ ...form, data: { ...form.data, ten: e.target.value } })} />
            </Field>
            {form.kind === 'ban' && (
              <Field label="Khu vực">
                <select className="input" value={form.data.maKV} onChange={(e) => setForm({ ...form, data: { ...form.data, maKV: e.target.value } })}>
                  {areas.map((k) => <option key={k.MaKV} value={k.MaKV}>{k.TenKV}</option>)}
                </select>
              </Field>
            )}
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Hủy</button><button className="btn btn-primary">Lưu</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm title="Xác nhận xóa" message={`Xóa "${del.name}"?`} onYes={remove} onClose={() => setDel(null)} />}
    </div>
  );
}
