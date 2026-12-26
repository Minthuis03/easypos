// Trang Bán hàng (mọi người dùng): sơ đồ bàn – thực đơn – hóa đơn của bàn đang chọn.
// Luồng: chọn bàn trống → "Đặt bàn / Mở bàn" → bấm món để gọi → nút +/− đổi số lượng → Thanh toán (hoặc Hủy HĐ).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, gio, ngayGio, vnd } from '../api';
import { Confirm, Modal, guard } from '../ui';
import { useAuth } from '../auth';

/** Hóa đơn khổ 80 mm để xem và in (CSS @media print chỉ in vùng #print-area). Dùng chung cho trang Báo cáo. */
export function InvoiceView({ hd, onClose }) {
  const status = { DA_THANH_TOAN: 'ĐÃ THANH TOÁN', DA_HUY: 'ĐÃ HỦY', DANG_PHUC_VU: 'ĐANG PHỤC VỤ' }[hd.TrangThai];
  return (
    <Modal title={`Hóa đơn #${hd.MaHD}`} onClose={onClose} width="max-w-sm">
      <div id="print-area" className="bg-white font-mono text-[13px] text-black">
        <div className="text-center">
          <div className="text-lg font-extrabold">EASYPOS</div>
          <div className="text-xs">HÓA ĐƠN BÁN HÀNG</div>
        </div>
        <div className="my-2 border-t border-dashed border-slate-400" />
        <div>Số HĐ: #{hd.MaHD}</div>
        <div>Bàn: {hd.TenBan} ({hd.TenKV})</div>
        <div>Thu ngân: {hd.NguoiLap}</div>
        <div>Giờ vào: {ngayGio(hd.ThoiGianTao)}</div>
        {hd.ThoiGianThanhToan && <div>Thanh toán: {ngayGio(hd.ThoiGianThanhToan)}</div>}
        <div className="my-2 border-t border-dashed border-slate-400" />
        {hd.ChiTiet.map((c) => (
          <div key={c.MaMon} className="mb-1">
            <div>{c.TenMon}</div>
            <div className="flex justify-between pl-3"><span>{c.SoLuong} x {vnd(c.DonGia)}</span><span>{vnd(c.ThanhTien)}</span></div>
          </div>
        ))}
        <div className="my-2 border-t border-dashed border-slate-400" />
        <div className="flex justify-between text-base font-bold"><span>TỔNG CỘNG</span><span>{vnd(hd.TongTien)}</span></div>
        <div className="mt-3 text-center text-xs">[{status}]<br />Cảm ơn quý khách – Hẹn gặp lại!</div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>Đóng</button>
        <button className="btn btn-primary" onClick={() => window.print()}>🖨 In hóa đơn</button>
      </div>
    </Modal>
  );
}

export default function BanHang() {
  const { isAdmin } = useAuth();
  const [tables, setTables] = useState([]);
  const [cats, setCats] = useState([]);
  const [menu, setMenu] = useState([]);
  const [sel, setSel] = useState(null); // MaBan đang chọn
  const [hd, setHd] = useState(null); // hóa đơn đang phục vụ của bàn
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const [dlg, setDlg] = useState(null); // 'pay' | 'cancel'
  const [receipt, setReceipt] = useState(null);

  // Tải danh sách bàn (kèm hóa đơn đang mở); lần đầu tải thêm danh mục và các món đang bán
  const loadTables = useCallback(() => api('/ban').then(setTables), []);
  useEffect(() => {
    loadTables();
    api('/danh-muc').then(setCats);
    api('/mon').then((m) => setMenu(m.filter((x) => x.TrangThai)));
  }, [loadTables]);

  // Tải hóa đơn đang phục vụ của một bàn
  const loadHd = useCallback(async (maBan) => {
    setHd(await api(`/hoa-don/ban/${maBan}`));
  }, []);

  // Chọn bàn trên sơ đồ: bàn đang có khách thì tải hóa đơn của bàn đó
  const pick = (b) => { setSel(b.MaBan); setHd(null); if (b.TrangThai !== 'TRONG') loadHd(b.MaBan); };
  const table = tables.find((t) => t.MaBan === sel);

  // Gọi API thay đổi dữ liệu rồi tải lại sơ đồ bàn để màu và tổng tiền luôn đúng
  const mutate = async (fn, msg) => {
    const r = await guard(fn, msg);
    await loadTables();
    return r;
  };

  // Mở bàn trống: tạo hóa đơn mới (POST /api/hoa-don)
  const datBan = async () => {
    const r = await mutate(() => api('/hoa-don', { method: 'POST', body: { maBan: sel } }), `Đã mở ${table.TenBan}`);
    if (r) setHd(r);
  };
  // Gọi thêm 1 phần món (POST /api/hoa-don/:id/mon)
  const themMon = async (m) => {
    const r = await mutate(() => api(`/hoa-don/${hd.MaHD}/mon`, { method: 'POST', body: { maMon: m.MaMon, soLuong: 1 } }));
    if (r) setHd(r);
  };
  // Đổi số lượng bằng nút +/−; về 0 thì máy chủ xóa món khỏi hóa đơn
  const doiSL = async (c, sl) => {
    const r = await mutate(() => api(`/hoa-don/${hd.MaHD}/mon/${c.MaMon}`, { method: 'PUT', body: { soLuong: sl } }));
    if (r) setHd(r);
  };
  // Thanh toán xong thì hiện hóa đơn để in
  const thanhToan = async () => {
    const r = await mutate(() => api(`/hoa-don/${hd.MaHD}/thanh-toan`, { method: 'POST' }), 'Thanh toán thành công');
    if (r) { setHd(null); setReceipt(r); }
  };
  // Hủy hóa đơn đang phục vụ, bàn trở về trống
  const huy = async () => {
    const r = await mutate(() => api(`/hoa-don/${hd.MaHD}/huy`, { method: 'POST' }), 'Đã hủy hóa đơn');
    if (r) setHd(null);
  };

  // Gom bàn theo khu vực để hiển thị theo từng nhóm
  const areas = useMemo(() => {
    const m = new Map();
    tables.forEach((t) => { if (!m.has(t.TenKV)) m.set(t.TenKV, []); m.get(t.TenKV).push(t); });
    return [...m];
  }, [tables]);
  // Lọc món theo danh mục đang chọn và ô tìm kiếm (không phân biệt chữ hoa, chữ thường)
  const shown = menu.filter((m) => (!cat || m.MaDM === cat) && m.TenMon.toLowerCase().includes(q.trim().toLowerCase()));
  const busy = tables.filter((t) => t.TrangThai !== 'TRONG').length;

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_1fr_380px]">
      {/* Sơ đồ bàn */}
      <section className="card p-4 xl:max-h-[calc(100vh-110px)] xl:overflow-auto">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Sơ đồ bàn</h2>
          <span className="text-xs text-slate-500">{busy}/{tables.length} bàn có khách</span>
        </div>
        {areas.map(([kv, list]) => (
          <div key={kv} className="mb-4">
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{kv}</div>
            <div className="grid grid-cols-3 gap-2 xl:grid-cols-2">
              {list.map((t) => {
                const on = t.TrangThai !== 'TRONG';
                return (
                  <button key={t.MaBan} onClick={() => pick(t)}
                    className={`cursor-pointer rounded-lg border-2 p-2 text-left transition ${sel === t.MaBan ? 'ring-2 ring-brand-500 ring-offset-1' : ''} ${on ? 'border-brand-500 bg-brand-50' : 'border-emerald-300 bg-emerald-50'}`}>
                    <div className="text-sm font-bold">{t.TenBan}</div>
                    <div className={`text-xs ${on ? 'font-semibold text-brand-700' : 'text-emerald-700'}`}>{on ? vnd(t.TongTien) : 'Trống'}</div>
                    {on && <div className="text-[11px] text-slate-500">từ {gio(t.ThoiGianTao)}</div>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="mt-2 flex gap-3 text-xs text-slate-500">
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-emerald-300" />Trống</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-brand-500" />Đang phục vụ</span>
        </div>
      </section>

      {/* Thực đơn */}
      <section className="card p-4 xl:max-h-[calc(100vh-110px)] xl:overflow-auto">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-2 font-bold">Thực đơn</h2>
          <input className="input !w-56" placeholder="Tìm món…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {[{ MaDM: 0, TenDM: 'Tất cả' }, ...cats].map((c) => (
            <button key={c.MaDM} onClick={() => setCat(c.MaDM)}
              className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium ${cat === c.MaDM ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {c.TenDM}
            </button>
          ))}
        </div>
        {!hd && <div className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Chọn một bàn đang phục vụ (hoặc mở bàn trống) để gọi món.</div>}
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
          {shown.map((m) => (
            <button key={m.MaMon} disabled={!hd} onClick={() => themMon(m)}
              className="cursor-pointer rounded-lg border border-slate-200 p-3 text-left transition hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-slate-200 disabled:hover:bg-white">
              <div className="text-xs text-slate-400">{m.TenDM}</div>
              <div className="font-semibold leading-snug">{m.TenMon}</div>
              <div className="mt-1 font-bold text-brand-700">{vnd(m.Gia)}</div>
            </button>
          ))}
          {!shown.length && <div className="col-span-full py-8 text-center text-sm text-slate-400">Không có món phù hợp</div>}
        </div>
      </section>

      {/* Hóa đơn */}
      <section className="card flex flex-col p-4 xl:max-h-[calc(100vh-110px)]">
        {!table && <div className="m-auto text-center text-slate-400">← Chọn bàn để bắt đầu</div>}
        {table && (
          <>
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-lg font-bold">{table.TenBan}</div>
                <div className="text-xs text-slate-500">{table.TenKV}{hd && ` · HĐ #${hd.MaHD} · ${gio(hd.ThoiGianTao)}`}</div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${hd ? 'bg-brand-100 text-brand-700' : 'bg-emerald-100 text-emerald-700'}`}>
                {hd ? 'Đang phục vụ' : 'Trống'}
              </span>
            </div>

            {!hd && table.TrangThai === 'TRONG' && (
              <div className="m-auto text-center">
                <p className="mb-3 text-sm text-slate-500">Bàn đang trống</p>
                <button className="btn btn-primary" onClick={datBan}>Đặt bàn / Mở bàn</button>
              </div>
            )}

            {hd && (
              <>
                <div className="-mx-1 flex-1 overflow-auto px-1">
                  {!hd.ChiTiet.length && <div className="py-10 text-center text-sm text-slate-400">Chưa có món nào. Bấm vào món bên trái để thêm.</div>}
                  {hd.ChiTiet.map((c) => (
                    <div key={c.MaMon} className="flex items-center gap-2 border-b border-slate-100 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{c.TenMon}</div>
                        <div className="text-xs text-slate-500">{vnd(c.DonGia)}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button className="h-7 w-7 cursor-pointer rounded-md bg-slate-100 font-bold hover:bg-slate-200" onClick={() => doiSL(c, c.SoLuong - 1)}>−</button>
                        <span className="w-6 text-center text-sm font-semibold">{c.SoLuong}</span>
                        <button className="h-7 w-7 cursor-pointer rounded-md bg-slate-100 font-bold hover:bg-slate-200" onClick={() => doiSL(c, c.SoLuong + 1)}>+</button>
                      </div>
                      <div className="w-24 text-right text-sm font-semibold">{vnd(c.ThanhTien)}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <div className="mb-3 flex items-end justify-between">
                    <span className="text-sm text-slate-500">Tổng tiền</span>
                    <span className="text-2xl font-extrabold text-brand-700">{vnd(hd.TongTien)}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button className="btn btn-ghost" onClick={() => setReceipt(hd)}>🖨 Tạm tính</button>
                    <button className="btn btn-ghost !text-red-600" onClick={() => setDlg('cancel')}>Hủy HĐ</button>
                    <button className="btn btn-success" disabled={!hd.ChiTiet.length} onClick={() => setDlg('pay')}>Thanh toán</button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {/* Hộp xác nhận thanh toán, hủy hóa đơn và popup in hóa đơn */}
      {dlg === 'pay' && (
        <Confirm danger={false} yesText="Thanh toán" title="Xác nhận thanh toán"
          message={`Thanh toán ${vnd(hd.TongTien)} cho ${table.TenBan}? Bàn sẽ được trả về trạng thái trống.`}
          onYes={thanhToan} onClose={() => setDlg(null)} />
      )}
      {dlg === 'cancel' && (
        <Confirm title="Hủy hóa đơn" yesText="Hủy hóa đơn"
          message={`Hủy hóa đơn #${hd.MaHD} của ${table.TenBan}? Hóa đơn chuyển sang "Đã hủy" và không tính vào doanh thu.`}
          onYes={huy} onClose={() => setDlg(null)} />
      )}
      {receipt && <InvoiceView hd={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
