// Trang Thực đơn (chỉ Admin): quản lý danh mục, món, giá bán và trạng thái Đang bán / Ngừng bán.

import { useEffect, useState } from 'react';
import { api, vnd } from '../api';
import { Confirm, Field, Modal, PageHead, guard } from '../ui';

export default function ThucDon() {
  const [cats, setCats] = useState([]);
  const [mons, setMons] = useState([]);
  const [filter, setFilter] = useState(0);
  const [form, setForm] = useState(null); // { kind: 'dm'|'mon', data }
  const [del, setDel] = useState(null);

  // Tải song song danh mục và món
  const load = async () => {
    const [d, m] = await Promise.all([api('/danh-muc'), api('/mon')]);
    setCats(d); setMons(m);
  };
  useEffect(() => { load(); }, []);

  // Lưu form thêm/sửa danh mục hoặc món; có id là sửa (PUT), không có là thêm (POST)
  const save = async (e) => {
    e.preventDefault();
    const { kind, data } = form;
    const editing = !!data.id;
    const path = kind === 'dm' ? '/danh-muc' : '/mon';
    const body = kind === 'dm' ? { tenDM: data.ten } : { tenMon: data.ten, gia: Number(data.gia), maDM: Number(data.maDM), trangThai: data.trangThai };
    const ok = await guard(() => api(editing ? `${path}/${data.id}` : path, { method: editing ? 'PUT' : 'POST', body }), 'Đã lưu');
    if (ok) { setForm(null); load(); }
  };
  // Xóa; máy chủ từ chối nếu danh mục còn món hoặc món đã từng bán
  const remove = async () => {
    await guard(() => api(`${del.kind === 'dm' ? '/danh-muc' : '/mon'}/${del.id}`, { method: 'DELETE' }), 'Đã xóa');
    load();
  };
  // Bấm nhãn trạng thái để chuyển nhanh Đang bán / Ngừng bán
  const toggle = async (m) => {
    await guard(() => api(`/mon/${m.MaMon}`, { method: 'PUT', body: { tenMon: m.TenMon, gia: m.Gia, maDM: m.MaDM, trangThai: !m.TrangThai } }));
    load();
  };

  // Lọc món theo danh mục đang chọn (0 = tất cả)
  const rows = mons.filter((m) => !filter || m.MaDM === filter);
  // Cập nhật một trường trong form đang mở
  const set = (k, v) => setForm({ ...form, data: { ...form.data, [k]: v } });

  return (
    <div>
      <PageHead title="Thực đơn" sub="Quản lý danh mục, món và giá bán" />
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* Danh sách danh mục */}
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Danh mục</h2>
            <button className="btn btn-primary !py-1.5" onClick={() => setForm({ kind: 'dm', data: { ten: '' } })}>+ Thêm</button>
          </div>
          <div className="space-y-2">
            {cats.map((d) => (
              <div key={d.MaDM} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div><div className="font-medium">{d.TenDM}</div><div className="text-xs text-slate-500">{d.SoMon} món</div></div>
                <div className="flex gap-1 text-sm">
                  <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => setForm({ kind: 'dm', data: { id: d.MaDM, ten: d.TenDM } })}>Sửa</button>
                  <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => setDel({ kind: 'dm', id: d.MaDM, name: d.TenDM })}>Xóa</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bảng món, lọc theo danh mục */}
        <section className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Món ({rows.length})</h2>
            <div className="flex gap-2">
              <select className="input !w-auto" value={filter} onChange={(e) => setFilter(Number(e.target.value))}>
                <option value={0}>Tất cả danh mục</option>
                {cats.map((d) => <option key={d.MaDM} value={d.MaDM}>{d.TenDM}</option>)}
              </select>
              <button className="btn btn-primary" disabled={!cats.length} onClick={() => setForm({ kind: 'mon', data: { ten: '', gia: '', maDM: filter || cats[0]?.MaDM, trangThai: true } })}>+ Thêm món</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-200"><tr><th className="th">Tên món</th><th className="th">Danh mục</th><th className="th text-right">Giá bán</th><th className="th">Trạng thái</th><th className="th" /></tr></thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.MaMon} className="border-b border-slate-100">
                    <td className="td font-medium">{m.TenMon}</td>
                    <td className="td">{m.TenDM}</td>
                    <td className="td text-right font-semibold">{vnd(m.Gia)}</td>
                    <td className="td">
                      <button onClick={() => toggle(m)} title="Bấm để đổi trạng thái"
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.TrangThai ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                        {m.TrangThai ? 'Đang bán' : 'Ngừng bán'}
                      </button>
                    </td>
                    <td className="td whitespace-nowrap text-right">
                      <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => setForm({ kind: 'mon', data: { id: m.MaMon, ten: m.TenMon, gia: m.Gia, maDM: m.MaDM, trangThai: !!m.TrangThai } })}>Sửa / Đặt giá</button>
                      <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => setDel({ kind: 'mon', id: m.MaMon, name: m.TenMon })}>Xóa</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Popup thêm/sửa và hộp xác nhận xóa */}
      {form && (
        <Modal title={`${form.data.id ? 'Sửa' : 'Thêm'} ${form.kind === 'dm' ? 'danh mục' : 'món'}`} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Field label={form.kind === 'dm' ? 'Tên danh mục' : 'Tên món'}>
              <input className="input" autoFocus value={form.data.ten} onChange={(e) => set('ten', e.target.value)} />
            </Field>
            {form.kind === 'mon' && (
              <>
                <Field label="Giá bán (VNĐ)"><input type="number" min="0" step="1000" className="input" value={form.data.gia} onChange={(e) => set('gia', e.target.value)} /></Field>
                <Field label="Danh mục">
                  <select className="input" value={form.data.maDM} onChange={(e) => set('maDM', e.target.value)}>
                    {cats.map((d) => <option key={d.MaDM} value={d.MaDM}>{d.TenDM}</option>)}
                  </select>
                </Field>
                <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.data.trangThai} onChange={(e) => set('trangThai', e.target.checked)} /> Đang bán</label>
                {form.data.id && <p className="mb-3 text-xs text-slate-500">Đổi giá chỉ áp dụng cho hóa đơn mới; hóa đơn cũ giữ nguyên đơn giá tại thời điểm bán.</p>}
              </>
            )}
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Hủy</button><button className="btn btn-primary">Lưu</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm title="Xác nhận xóa" message={`Xóa "${del.name}"?`} onYes={remove} onClose={() => setDel(null)} />}
    </div>
  );
}
