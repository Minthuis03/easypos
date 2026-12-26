// Trang Báo cáo (chỉ Admin): doanh thu, biểu đồ theo ngày, món bán chạy và danh sách hóa đơn trong khoảng ngày.

import { useCallback, useEffect, useState } from 'react';
import { api, isoDay, ngay, ngayGio, vnd } from '../api';
import { PageHead, guard } from '../ui';
import { InvoiceView } from './BanHang';

/** Ngày cách hôm nay n ngày, dạng "YYYY-MM-DD". */
const daysAgo = (n) => isoDay(new Date(Date.now() - n * 864e5));
// Nhãn và màu cho từng trạng thái hóa đơn
const STATUS = {
  DA_THANH_TOAN: ['Đã thanh toán', 'bg-emerald-100 text-emerald-700'],
  DA_HUY: ['Đã hủy', 'bg-red-100 text-red-700'],
  DANG_PHUC_VU: ['Đang phục vụ', 'bg-brand-100 text-brand-700'],
};

export default function BaoCao() {
  const [range, setRange] = useState({ tu: daysAgo(6), den: daysAgo(0) });
  const [data, setData] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [view, setView] = useState(null);

  // Tải song song số liệu báo cáo và danh sách hóa đơn mỗi khi đổi khoảng ngày
  const load = useCallback(async () => {
    const qs = `tuNgay=${range.tu}&denNgay=${range.den}`;
    const [r, l] = await Promise.all([guard(() => api(`/bao-cao?${qs}`)), guard(() => api(`/hoa-don?${qs}`))]);
    if (r) setData(r);
    if (l) setInvoices(l);
  }, [range]);
  useEffect(() => { load(); }, [load]);

  // Hủy hóa đơn đã thanh toán (API chỉ cho Admin); hủy xong tải lại báo cáo
  const cancelInvoice = async (id) => {
    if (!confirm(`Hủy hóa đơn #${id}? Hóa đơn sẽ không còn được tính vào doanh thu.`)) return;
    await guard(() => api(`/hoa-don/${id}/huy`, { method: 'POST' }), 'Đã hủy hóa đơn');
    load();
  };
  // Mở popup xem / in lại hóa đơn
  const openInvoice = async (id) => setView(await guard(() => api(`/hoa-don/${id}`)));

  // Doanh thu ngày cao nhất làm mốc chiều cao cột; avg = doanh thu trung bình mỗi hóa đơn
  const max = Math.max(1, ...(data?.theoNgay.map((d) => d.DoanhThu) || [0]));
  const avg = data?.SoHoaDon ? data.DoanhThu / data.SoHoaDon : 0;

  return (
    <div>
      <PageHead title="Báo cáo doanh thu" sub="Tính trực tiếp từ các hóa đơn đã thanh toán">
        <div className="flex flex-wrap items-center gap-2">
          {[['Hôm nay', 0], ['7 ngày', 6], ['14 ngày', 13], ['30 ngày', 29]].map(([l, n]) => (
            <button key={l} className="btn btn-ghost !py-1.5" onClick={() => setRange({ tu: daysAgo(n), den: daysAgo(0) })}>{l}</button>
          ))}
          <input type="date" className="input !w-auto" value={range.tu} max={range.den} onChange={(e) => setRange({ ...range, tu: e.target.value })} />
          <span className="text-slate-400">→</span>
          <input type="date" className="input !w-auto" value={range.den} min={range.tu} onChange={(e) => setRange({ ...range, den: e.target.value })} />
        </div>
      </PageHead>

      {data && (
        <>
          {/* 4 thẻ số liệu tổng quan */}
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Doanh thu', vnd(data.DoanhThu), 'text-brand-700'],
              ['Số hóa đơn đã thanh toán', data.SoHoaDon, ''],
              ['Trung bình / hóa đơn', vnd(avg), ''],
              ['Hóa đơn đã hủy', data.SoHoaDonHuy, 'text-red-600'],
            ].map(([l, v, c]) => (
              <div key={l} className="card p-4">
                <div className="text-sm text-slate-500">{l}</div>
                <div className={`mt-1 text-2xl font-extrabold ${c}`}>{v}</div>
              </div>
            ))}
          </div>

          <div className="mb-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            {/* Biểu đồ cột doanh thu theo ngày, chiều cao cột tỉ lệ với doanh thu */}
            <section className="card p-4">
              <h2 className="mb-4 font-bold">Doanh thu theo ngày</h2>
              {!data.theoNgay.length && <div className="py-10 text-center text-sm text-slate-400">Không có dữ liệu trong khoảng này</div>}
              <div className="flex h-56 items-end gap-2">
                {data.theoNgay.map((d) => (
                  <div key={d.Ngay} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                    <div className="mb-1 hidden text-[11px] font-semibold text-slate-700 group-hover:block">{vnd(d.DoanhThu)}</div>
                    <div className="w-full max-w-10 rounded-t-md bg-brand-500 transition group-hover:bg-brand-700" style={{ height: `${Math.max(2, (d.DoanhThu / max) * 85)}%` }} title={`${d.SoHoaDon} hóa đơn`} />
                    <div className="mt-1.5 text-[11px] text-slate-500">{ngay(d.Ngay)}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Top 10 món bán chạy, thanh ngang tỉ lệ với món bán nhiều nhất */}
            <section className="card p-4">
              <h2 className="mb-3 font-bold">Món bán chạy</h2>
              <ol className="space-y-2.5">
                {data.monBanChay.map((m, i) => (
                  <li key={m.MaMon} className="flex items-center gap-3">
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < 3 ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500'}`}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{m.TenMon}</div>
                      <div className="h-1.5 rounded bg-slate-100"><div className="h-full rounded bg-brand-500" style={{ width: `${(m.SoLuong / data.monBanChay[0].SoLuong) * 100}%` }} /></div>
                    </div>
                    <div className="text-right text-xs"><div className="font-bold">{m.SoLuong} ly/phần</div><div className="text-slate-500">{vnd(m.DoanhThu)}</div></div>
                  </li>
                ))}
                {!data.monBanChay.length && <div className="py-6 text-center text-sm text-slate-400">Chưa có dữ liệu</div>}
              </ol>
            </section>
          </div>
        </>
      )}

      {/* Bảng hóa đơn trong khoảng ngày */}
      <section className="card overflow-x-auto p-4">
        <h2 className="mb-3 font-bold">Hóa đơn trong khoảng ({invoices.length})</h2>
        <table className="w-full">
          <thead className="border-b border-slate-200"><tr>
            <th className="th">Mã HĐ</th><th className="th">Bàn</th><th className="th">Thời gian</th><th className="th">Thu ngân</th><th className="th text-right">Tổng tiền</th><th className="th">Trạng thái</th><th className="th" />
          </tr></thead>
          <tbody>
            {invoices.map((h) => (
              <tr key={h.MaHD} className="border-b border-slate-100">
                <td className="td font-medium">#{h.MaHD}</td>
                <td className="td">{h.TenBan} <span className="text-xs text-slate-400">({h.TenKV})</span></td>
                <td className="td">{ngayGio(h.ThoiGianThanhToan || h.ThoiGianTao)}</td>
                <td className="td">{h.NguoiLap}</td>
                <td className="td text-right font-semibold">{vnd(h.TongTien)}</td>
                <td className="td"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[h.TrangThai][1]}`}>{STATUS[h.TrangThai][0]}</span></td>
                <td className="td whitespace-nowrap text-right">
                  <button className="cursor-pointer rounded px-2 py-1 text-brand-700 hover:bg-brand-50" onClick={() => openInvoice(h.MaHD)}>Xem / In</button>
                  {h.TrangThai === 'DA_THANH_TOAN' && <button className="cursor-pointer rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => cancelInvoice(h.MaHD)}>Hủy</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.length >= 200 && <p className="mt-2 text-xs text-slate-400">Hiển thị 200 hóa đơn mới nhất.</p>}
      </section>
      {view && <InvoiceView hd={view} onClose={() => setView(null)} />}
    </div>
  );
}
