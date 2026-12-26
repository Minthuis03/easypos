// Các thành phần giao diện dùng chung: thông báo (toast), popup, hộp xác nhận, tiêu đề trang và hàm guard.

import { useEffect, useState } from 'react';

// ---- Thông báo nhỏ góc màn hình ----
/** Phát sự kiện 'toast' để Toaster hiện thông báo. type: 'ok' (xanh) hoặc 'err' (đỏ). Gọi được từ bất kỳ đâu. */
export const toast = (msg, type = 'ok') => window.dispatchEvent(new CustomEvent('toast', { detail: { msg, type } }));

/** Nơi hiển thị thông báo ở góc trên bên phải; mỗi thông báo tự ẩn sau 3,2 giây. */
export function Toaster() {
  const [list, setList] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const t = { id: Math.random(), ...e.detail };
      setList((l) => [...l, t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3200);
    };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2">
      {list.map((t) => (
        <div key={t.id} className={`rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.type === 'err' ? 'bg-red-600' : 'bg-emerald-600'}`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

/** Popup dùng chung: đóng bằng phím Esc, nút × hoặc bấm ra vùng tối bên ngoài. */
export function Modal({ title, onClose, children, width = 'max-w-md' }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`card w-full ${width} max-h-[92vh] overflow-auto p-5`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="cursor-pointer text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Nhãn và ô nhập trong form. */
export function Field({ label, children }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

/** Hộp xác nhận trước thao tác quan trọng (xóa, hủy, thanh toán). Bấm xác nhận thì gọi onYes rồi đóng. */
export function Confirm({ title, message, onYes, onClose, danger = true, yesText = 'Xác nhận' }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm text-slate-600">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>Quay lại</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { onYes(); onClose(); }}>{yesText}</button>
      </div>
    </Modal>
  );
}

/** Tiêu đề trang, dòng mô tả và vùng nút bên phải. */
export function PageHead({ title, sub, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <p className="text-sm text-slate-500">{sub}</p>}
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

// Gọi API và báo lỗi bằng toast
/**
 * @param {Function} fn hàm gọi API
 * @param {string} [okMsg] thông báo khi thành công (bỏ trống thì không báo)
 * @returns kết quả của fn (true nếu fn không trả gì), hoặc undefined khi có lỗi
 */
export async function guard(fn, okMsg) {
  try {
    const r = await fn();
    if (okMsg) toast(okMsg);
    return r === undefined ? true : r;
  } catch (e) {
    toast(e.message, 'err');
    return undefined;
  }
}
