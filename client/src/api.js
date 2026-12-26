// Hàm gọi API và các hàm định dạng dữ liệu dùng chung cho mọi trang.

/**
 * Gọi API của máy chủ.
 * - Tự thêm tiền tố /api và gắn token (lưu trong localStorage) vào header Authorization.
 * - Gửi body dạng JSON.
 * - Gặp 401 (chưa đăng nhập hoặc token hết hạn): xóa token và chuyển về trang đăng nhập.
 * - Lỗi khác: ném Error kèm thông báo tiếng Việt của máy chủ để guard() hiển thị.
 * @param {string} path ví dụ '/ban', '/hoa-don/12/mon'
 * @param {{method?: string, body?: object}} [options]
 * @returns {Promise<any>} dữ liệu JSON máy chủ trả về
 */
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    localStorage.removeItem('token');
    location.href = '/login';
  }
  if (!res.ok) throw new Error(data.message || 'Có lỗi xảy ra');
  return data;
}

/** Định dạng tiền kiểu Việt Nam: 45000 → "45.000đ". */
export const vnd = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n || 0)) + 'đ';
/** Lấy giờ:phút từ chuỗi "YYYY-MM-DD HH:mm:ss" → "14:30". */
export const gio = (s) => (s ? s.slice(11, 16) : '');
/** "YYYY-MM-DD HH:mm:ss" → "14:30 17/12/2026". */
export const ngayGio = (s) => (s ? `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
/** "YYYY-MM-DD" → "17/12" (nhãn trục ngày của biểu đồ doanh thu). */
export const ngay = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
/** Đổi Date thành "YYYY-MM-DD" theo giờ máy (giá trị của ô chọn ngày và tham số gửi API). */
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
