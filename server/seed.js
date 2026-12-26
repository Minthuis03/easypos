/**
 * server/seed.js – Tạo dữ liệu mẫu cho lần chạy đầu tiên.
 * Gồm 3 tài khoản (mật khẩu 123456), 3 khu vực, 12 bàn, 4 danh mục, 17 món,
 * hóa đơn của 14 ngày gần nhất và 1 bàn đang có khách, để demo và báo cáo có số liệu ngay.
 */
import bcrypt from 'bcryptjs';
import { query, run, transaction } from './db.js';

/** Thêm số 0 phía trước cho đủ 2 chữ số: 5 → "05". */
export const pad = (n) => String(n).padStart(2, '0');
/** Đổi Date thành chuỗi "YYYY-MM-DD HH:mm:ss" theo giờ máy; định dạng này dùng được cho cả MySQL và SQLite. */
export const fmtDT = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// Sinh số ngẫu nhiên có hạt giống để dữ liệu mẫu giống nhau mỗi lần
let s = 20240517;
// rnd(): số thực trong [0, 1) theo thuật toán đồng dư tuyến tính (LCG); ri(a, b): số nguyên trong [a, b]
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

/**
 * Nạp dữ liệu mẫu nếu bảng TaiKhoan còn trống. Toàn bộ chạy trong một transaction,
 * lỗi giữa chừng thì không để lại dữ liệu dở dang.
 * @returns {Promise<boolean>} true nếu vừa tạo dữ liệu, false nếu CSDL đã có dữ liệu
 */
export async function seedIfEmpty() {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM TaiKhoan');
  if (n > 0) return false;

  await transaction(async (tx) => {
    // Tài khoản: 1 Admin, 2 nhân viên; mật khẩu được băm bằng bcrypt trước khi lưu
    const hash = bcrypt.hashSync('123456', 10);
    const acc = async (ten, user, role) =>
      (await tx.run('INSERT INTO TaiKhoan (HoTen, TenDangNhap, MatKhau, VaiTro, TrangThai) VALUES (?,?,?,?,1)', [ten, user, hash, role])).insertId;
    await acc('Nguyễn Minh Thúy', 'admin', 'ADMIN');
    const nv1 = await acc('Trần Văn An', 'nhanvien', 'NHANVIEN');
    const nv2 = await acc('Lê Thị Bình', 'nhanvien2', 'NHANVIEN');

    // Khu vực và bàn: Tầng 1 có 5 bàn, Tầng 2 có 4 bàn, Sân vườn có 3 bàn
    const kvIds = [];
    for (const t of ['Tầng 1', 'Tầng 2', 'Sân vườn']) kvIds.push((await tx.run('INSERT INTO KhuVuc (TenKV) VALUES (?)', [t])).insertId);
    const banIds = [];
    const plan = [[0, 5], [1, 4], [2, 3]];
    let c = 1;
    for (const [k, count] of plan)
      for (let i = 0; i < count; i++)
        banIds.push((await tx.run("INSERT INTO Ban (TenBan, TrangThai, MaKV) VALUES (?, 'TRONG', ?)", [`Bàn ${c++}`, kvIds[k]])).insertId);

    // Danh mục và thực đơn, mỗi món: [tên món, giá, danh mục]
    const dm = {};
    for (const t of ['Cà phê', 'Trà & Trà sữa', 'Sinh tố & Nước ép', 'Đồ ăn']) dm[t] = (await tx.run('INSERT INTO DanhMuc (TenDM) VALUES (?)', [t])).insertId;
    const menu = [
      ['Cà phê đen', 25000, 'Cà phê'], ['Cà phê sữa', 29000, 'Cà phê'], ['Bạc xỉu', 32000, 'Cà phê'], ['Cappuccino', 45000, 'Cà phê'], ['Latte', 49000, 'Cà phê'],
      ['Trà đào cam sả', 45000, 'Trà & Trà sữa'], ['Trà vải', 42000, 'Trà & Trà sữa'], ['Trà sữa trân châu', 40000, 'Trà & Trà sữa'], ['Trà chanh', 30000, 'Trà & Trà sữa'],
      ['Sinh tố bơ', 50000, 'Sinh tố & Nước ép'], ['Sinh tố xoài', 48000, 'Sinh tố & Nước ép'], ['Nước ép cam', 42000, 'Sinh tố & Nước ép'], ['Nước ép dưa hấu', 38000, 'Sinh tố & Nước ép'],
      ['Bánh mì chả', 25000, 'Đồ ăn'], ['Khoai tây chiên', 35000, 'Đồ ăn'], ['Mì xào bò', 55000, 'Đồ ăn'], ['Bánh tiramisu', 45000, 'Đồ ăn'],
    ];
    const mons = [];
    for (const [ten, gia, d] of menu) {
      const id = (await tx.run('INSERT INTO Mon (TenMon, Gia, TrangThai, MaDM) VALUES (?,?,1,?)', [ten, gia, dm[d]])).insertId;
      mons.push({ id, gia });
    }

    // Lịch sử bán hàng 14 ngày gần nhất để báo cáo doanh thu có số liệu
    const now = new Date();
    for (let d = 14; d >= 1; d--) {
      // Mỗi ngày 4–9 hóa đơn, một số ngày cộng thêm 3 để biểu đồ doanh thu có lên xuống
      const invoices = ri(4, 9) + (new Date(now - d * 864e5).getDay() % 6 === 0 ? 3 : 0);
      for (let i = 0; i < invoices; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, ri(8, 21), ri(0, 59), ri(0, 59));
        const paid = new Date(day.getTime() + ri(20, 75) * 60000);
        // Khoảng 5% hóa đơn bị hủy; mỗi hóa đơn 1–4 món, các món đầu thực đơn được chọn nhiều hơn
        const status = rnd() < 0.05 ? 'DA_HUY' : 'DA_THANH_TOAN';
        const lines = new Map();
        for (let k = ri(1, 4); k > 0; k--) lines.set(mons[Math.floor(Math.pow(rnd(), 1.5) * mons.length)].id, ri(1, 3));
        let total = 0;
        for (const [id, q] of lines) total += q * mons.find((m) => m.id === id).gia;
        const hd = await tx.run(
          'INSERT INTO HoaDon (ThoiGianTao, ThoiGianThanhToan, TongTien, TrangThai, MaBan, MaTK) VALUES (?,?,?,?,?,?)',
          [fmtDT(day), status === 'DA_THANH_TOAN' ? fmtDT(paid) : null, total, status, banIds[ri(0, banIds.length - 1)], rnd() < 0.5 ? nv1 : nv2],
        );
        for (const [id, q] of lines)
          await tx.run('INSERT INTO ChiTietHoaDon (MaHD, MaMon, SoLuong, DonGia) VALUES (?,?,?,?)', [hd.insertId, id, q, mons.find((m) => m.id === id).gia]);
      }
    }

    // Một bàn đang có khách
    const open = banIds[1];
    const lines = [[mons[1], 2], [mons[5], 1], [mons[14], 1]];
    const total = lines.reduce((a, [m, q]) => a + m.gia * q, 0);
    const hd = await tx.run(
      "INSERT INTO HoaDon (ThoiGianTao, TongTien, TrangThai, MaBan, MaTK) VALUES (?,?,'DANG_PHUC_VU',?,?)",
      [fmtDT(new Date(Date.now() - 25 * 60000)), total, open, nv1],
    );
    for (const [m, q] of lines) await tx.run('INSERT INTO ChiTietHoaDon (MaHD, MaMon, SoLuong, DonGia) VALUES (?,?,?,?)', [hd.insertId, m.id, q, m.gia]);
    await tx.run("UPDATE Ban SET TrangThai='DANG_PHUC_VU' WHERE MaBan=?", [open]);
  });
  return true;
}
