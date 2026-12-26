/**
 * server/routes.js – Toàn bộ REST API của EasyPos (được gắn vào /api trong index.js).
 * Mỗi API: kiểm tra đăng nhập (auth) → kiểm tra quyền (admin, nếu cần) → kiểm tra dữ liệu (str, num)
 * → đọc/ghi CSDL qua db.js → trả về JSON. Mọi lỗi được gom về bộ xử lý lỗi ở cuối file.
 * Tên các hàm nghiệp vụ (datBan, themMon, botMon, thanhToan, huyThanhToan) theo biểu đồ lớp ở Bài tập 2.
 */
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, run, transaction } from './db.js';
import { fmtDT } from './seed.js';

// Khóa bí mật để ký JWT. Khi triển khai thật phải đặt biến môi trường JWT_SECRET.
const SECRET = process.env.JWT_SECRET || 'easypos-demo-secret';
export const router = express.Router();

/**
 * Lỗi nghiệp vụ kèm mã HTTP, ví dụ: throw new HttpError(409, 'Bàn đang có khách').
 * Bộ xử lý lỗi ở cuối file đọc thuộc tính status để trả đúng mã cho giao diện.
 */
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
/** Tạo lỗi 400: dữ liệu gửi lên không hợp lệ. */
const bad = (m) => new HttpError(400, m);
/** Bọc hàm xử lý async: lỗi (kể cả từ await) được chuyển tới bộ xử lý lỗi chung qua next(err). */
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- Xác thực & phân quyền ----------
/**
 * Middleware xác thực: đọc token ở header "Authorization: Bearer <token>", kiểm tra chữ ký và hạn dùng,
 * rồi đọc lại tài khoản trong CSDL (để tài khoản vừa bị khóa không dùng tiếp được token cũ).
 * Thành công: gắn thông tin người dùng vào req.user. Thất bại: lỗi 401.
 */
const auth = h(async (req, _res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  let payload;
  try { payload = jwt.verify(token, SECRET); } catch { throw new HttpError(401, 'Vui lòng đăng nhập'); }
  const [u] = await query('SELECT MaTK, HoTen, TenDangNhap, VaiTro, TrangThai FROM TaiKhoan WHERE MaTK=?', [payload.MaTK]);
  if (!u || !u.TrangThai) throw new HttpError(401, 'Tài khoản không tồn tại hoặc đã bị khóa');
  req.user = u;
  next();
});
/** Middleware phân quyền: chỉ cho đi tiếp khi người dùng có vai trò ADMIN, ngược lại lỗi 403. */
const admin = (req, _res, next) => (req.user.VaiTro === 'ADMIN' ? next() : next(new HttpError(403, 'Chỉ Admin được thực hiện chức năng này')));

/**
 * Kiểm tra chuỗi bắt buộc: cắt khoảng trắng hai đầu, không được rỗng, không dài quá max ký tự.
 * @param {*} v giá trị gửi lên
 * @param {string} name tên trường, dùng trong thông báo lỗi
 * @param {number} max độ dài tối đa (bằng độ dài cột VARCHAR trong CSDL)
 * @returns {string} chuỗi đã chuẩn hóa
 */
const str = (v, name, max) => {
  const s = String(v ?? '').trim();
  if (!s) throw bad(`${name} không được để trống`);
  if (s.length > max) throw bad(`${name} tối đa ${max} ký tự`);
  return s;
};
/**
 * Kiểm tra số: phải là số hữu hạn và không nhỏ hơn min; kết quả được làm tròn thành số nguyên.
 * @param {*} v giá trị gửi lên
 * @param {string} name tên trường, dùng trong thông báo lỗi
 * @param {number} [min=0] giá trị nhỏ nhất cho phép
 * @returns {number}
 */
const num = (v, name, min = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min) throw bad(`${name} không hợp lệ`);
  return Math.round(n);
};

/**
 * POST /api/auth/login – Đăng nhập (không cần token).
 * Body: { tenDangNhap, matKhau }. So khớp mật khẩu với chuỗi băm bcrypt, chặn tài khoản bị khóa.
 * Trả về: { token (JWT hạn 12 giờ, chứa MaTK), user }.
 */
router.post('/auth/login', h(async (req, res) => {
  const { tenDangNhap, matKhau } = req.body || {};
  const [u] = await query('SELECT * FROM TaiKhoan WHERE TenDangNhap=?', [String(tenDangNhap || '').trim()]);
  if (!u || !bcrypt.compareSync(String(matKhau || ''), u.MatKhau)) throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');
  if (!u.TrangThai) throw new HttpError(403, 'Tài khoản đã bị khóa');
  const user = { MaTK: u.MaTK, HoTen: u.HoTen, TenDangNhap: u.TenDangNhap, VaiTro: u.VaiTro };
  res.json({ token: jwt.sign({ MaTK: u.MaTK }, SECRET, { expiresIn: '12h' }), user });
}));

// Từ dòng này trở xuống, mọi API đều phải đăng nhập (đi qua middleware auth)
router.use(auth);

// GET /api/auth/me – Thông tin người đang đăng nhập (giao diện gọi khi tải lại trang)
router.get('/auth/me', (req, res) => res.json(req.user));
// POST /api/auth/doi-mat-khau – Đổi mật khẩu của chính mình. Body: { matKhauCu, matKhauMoi (tối thiểu 6 ký tự) }
router.post('/auth/doi-mat-khau', h(async (req, res) => {
  const { matKhauCu, matKhauMoi } = req.body || {};
  const [u] = await query('SELECT MatKhau FROM TaiKhoan WHERE MaTK=?', [req.user.MaTK]);
  if (!bcrypt.compareSync(String(matKhauCu || ''), u.MatKhau)) throw bad('Mật khẩu cũ không đúng');
  if (String(matKhauMoi || '').length < 6) throw bad('Mật khẩu mới tối thiểu 6 ký tự');
  await run('UPDATE TaiKhoan SET MatKhau=? WHERE MaTK=?', [bcrypt.hashSync(matKhauMoi, 10), req.user.MaTK]);
  res.json({ ok: true });
}));

// ---------- Tài khoản (Admin) ----------
// GET /api/tai-khoan – Danh sách tài khoản (không trả cột MatKhau). Chỉ Admin.
router.get('/tai-khoan', admin, h(async (_req, res) =>
  res.json(await query('SELECT MaTK, HoTen, TenDangNhap, VaiTro, TrangThai FROM TaiKhoan ORDER BY MaTK'))));

/** Chỉ chấp nhận 2 vai trò: ADMIN và NHANVIEN. */
const roleOf = (v) => { if (!['ADMIN', 'NHANVIEN'].includes(v)) throw bad('Vai trò không hợp lệ'); return v; };
// POST /api/tai-khoan – Thêm tài khoản. Body: { hoTen, tenDangNhap, matKhau, vaiTro }. Trùng tên đăng nhập → 409.
router.post('/tai-khoan', admin, h(async (req, res) => {
  const b = req.body || {};
  const mk = String(b.matKhau || '');
  if (mk.length < 6) throw bad('Mật khẩu tối thiểu 6 ký tự');
  const r = await run('INSERT INTO TaiKhoan (HoTen, TenDangNhap, MatKhau, VaiTro, TrangThai) VALUES (?,?,?,?,1)',
    [str(b.hoTen, 'Họ tên', 100), str(b.tenDangNhap, 'Tên đăng nhập', 50), bcrypt.hashSync(mk, 10), roleOf(b.vaiTro)]);
  res.status(201).json({ MaTK: r.insertId });
}));
// PUT /api/tai-khoan/:id – Sửa họ tên, vai trò; nếu gửi kèm matKhau thì đặt lại mật khẩu. Chỉ Admin.
router.put('/tai-khoan/:id', admin, h(async (req, res) => {
  const b = req.body || {};
  await run('UPDATE TaiKhoan SET HoTen=?, VaiTro=? WHERE MaTK=?', [str(b.hoTen, 'Họ tên', 100), roleOf(b.vaiTro), req.params.id]);
  if (b.matKhau) {
    if (String(b.matKhau).length < 6) throw bad('Mật khẩu tối thiểu 6 ký tự');
    await run('UPDATE TaiKhoan SET MatKhau=? WHERE MaTK=?', [bcrypt.hashSync(String(b.matKhau), 10), req.params.id]);
  }
  res.json({ ok: true });
}));
// PUT /api/tai-khoan/:id/khoa – Khóa (khoa: true) hoặc mở khóa tài khoản; không được tự khóa chính mình. Chỉ Admin.
router.put('/tai-khoan/:id/khoa', admin, h(async (req, res) => {
  const khoa = !!req.body?.khoa;
  if (khoa && Number(req.params.id) === req.user.MaTK) throw bad('Không thể tự khóa tài khoản của mình');
  await run('UPDATE TaiKhoan SET TrangThai=? WHERE MaTK=?', [khoa ? 0 : 1, req.params.id]);
  res.json({ ok: true });
}));

// ---------- Khu vực & Bàn ----------
// GET /api/khu-vuc – Danh sách khu vực kèm số bàn (SoBan).
router.get('/khu-vuc', h(async (_req, res) =>
  res.json(await query('SELECT k.*, (SELECT COUNT(*) FROM Ban b WHERE b.MaKV=k.MaKV) AS SoBan FROM KhuVuc k ORDER BY k.MaKV'))));
// POST /api/khu-vuc – Thêm khu vực. Body: { tenKV }. Chỉ Admin.
router.post('/khu-vuc', admin, h(async (req, res) => {
  const r = await run('INSERT INTO KhuVuc (TenKV) VALUES (?)', [str(req.body?.tenKV, 'Tên khu vực', 50)]);
  res.status(201).json({ MaKV: r.insertId });
}));
// PUT /api/khu-vuc/:id – Đổi tên khu vực. Chỉ Admin.
router.put('/khu-vuc/:id', admin, h(async (req, res) => {
  await run('UPDATE KhuVuc SET TenKV=? WHERE MaKV=?', [str(req.body?.tenKV, 'Tên khu vực', 50), req.params.id]);
  res.json({ ok: true });
}));
// DELETE /api/khu-vuc/:id – Xóa khu vực; khu vực còn bàn thì từ chối (409). Chỉ Admin.
router.delete('/khu-vuc/:id', admin, h(async (req, res) => {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM Ban WHERE MaKV=?', [req.params.id]);
  if (n > 0) throw new HttpError(409, `Khu vực còn ${n} bàn, hãy xóa/chuyển bàn trước`);
  await run('DELETE FROM KhuVuc WHERE MaKV=?', [req.params.id]);
  res.json({ ok: true });
}));

// GET /api/ban – Danh sách bàn kèm hóa đơn đang phục vụ (nếu có) để vẽ sơ đồ bàn: tổng tiền, giờ vào.
router.get('/ban', h(async (_req, res) =>
  res.json(await query(`
    SELECT b.MaBan, b.TenBan, b.TrangThai, b.MaKV, k.TenKV, h.MaHD, h.TongTien, h.ThoiGianTao
    FROM Ban b JOIN KhuVuc k ON k.MaKV=b.MaKV
    LEFT JOIN HoaDon h ON h.MaBan=b.MaBan AND h.TrangThai='DANG_PHUC_VU'
    ORDER BY b.MaKV, b.MaBan`))));
// POST /api/ban – Thêm bàn mới ở trạng thái TRONG. Body: { tenBan, maKV }. Chỉ Admin.
router.post('/ban', admin, h(async (req, res) => {
  const r = await run("INSERT INTO Ban (TenBan, TrangThai, MaKV) VALUES (?, 'TRONG', ?)",
    [str(req.body?.tenBan, 'Tên bàn', 50), num(req.body?.maKV, 'Khu vực', 1)]);
  res.status(201).json({ MaBan: r.insertId });
}));
// PUT /api/ban/:id – Sửa tên bàn hoặc chuyển bàn sang khu vực khác. Chỉ Admin.
router.put('/ban/:id', admin, h(async (req, res) => {
  await run('UPDATE Ban SET TenBan=?, MaKV=? WHERE MaBan=?', [str(req.body?.tenBan, 'Tên bàn', 50), num(req.body?.maKV, 'Khu vực', 1), req.params.id]);
  res.json({ ok: true });
}));
// DELETE /api/ban/:id – Xóa bàn chưa từng có hóa đơn; bàn đã có hóa đơn được giữ lại để bảo toàn lịch sử (409). Chỉ Admin.
router.delete('/ban/:id', admin, h(async (req, res) => {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM HoaDon WHERE MaBan=?', [req.params.id]);
  if (n > 0) throw new HttpError(409, 'Bàn đã có hóa đơn nên không thể xóa (lịch sử bán hàng được giữ nguyên)');
  await run('DELETE FROM Ban WHERE MaBan=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Danh mục & Món ----------
// GET /api/danh-muc – Danh sách danh mục kèm số món (SoMon).
router.get('/danh-muc', h(async (_req, res) =>
  res.json(await query('SELECT d.*, (SELECT COUNT(*) FROM Mon m WHERE m.MaDM=d.MaDM) AS SoMon FROM DanhMuc d ORDER BY d.MaDM'))));
// POST /api/danh-muc – Thêm danh mục. Body: { tenDM }. Chỉ Admin.
router.post('/danh-muc', admin, h(async (req, res) => {
  const r = await run('INSERT INTO DanhMuc (TenDM) VALUES (?)', [str(req.body?.tenDM, 'Tên danh mục', 50)]);
  res.status(201).json({ MaDM: r.insertId });
}));
// PUT /api/danh-muc/:id – Đổi tên danh mục. Chỉ Admin.
router.put('/danh-muc/:id', admin, h(async (req, res) => {
  await run('UPDATE DanhMuc SET TenDM=? WHERE MaDM=?', [str(req.body?.tenDM, 'Tên danh mục', 50), req.params.id]);
  res.json({ ok: true });
}));
// DELETE /api/danh-muc/:id – Xóa danh mục; danh mục còn món thì từ chối (409). Chỉ Admin.
router.delete('/danh-muc/:id', admin, h(async (req, res) => {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM Mon WHERE MaDM=?', [req.params.id]);
  if (n > 0) throw new HttpError(409, `Danh mục còn ${n} món, hãy xóa/chuyển món trước`);
  await run('DELETE FROM DanhMuc WHERE MaDM=?', [req.params.id]);
  res.json({ ok: true });
}));

// GET /api/mon – Toàn bộ món kèm tên danh mục (trang Bán hàng tự lọc ra món đang bán).
router.get('/mon', h(async (_req, res) =>
  res.json(await query('SELECT m.*, d.TenDM FROM Mon m JOIN DanhMuc d ON d.MaDM=m.MaDM ORDER BY m.MaDM, m.MaMon'))));
// POST /api/mon – Thêm món. Body: { tenMon, gia, maDM, trangThai }; trangThai = false nghĩa là ngừng bán. Chỉ Admin.
router.post('/mon', admin, h(async (req, res) => {
  const b = req.body || {};
  const r = await run('INSERT INTO Mon (TenMon, Gia, TrangThai, MaDM) VALUES (?,?,?,?)',
    [str(b.tenMon, 'Tên món', 100), num(b.gia, 'Giá'), b.trangThai === false ? 0 : 1, num(b.maDM, 'Danh mục', 1)]);
  res.status(201).json({ MaMon: r.insertId });
}));
// PUT /api/mon/:id – Sửa món, đặt giá, đổi Đang bán / Ngừng bán. Giá mới chỉ áp dụng cho các lần gọi món sau. Chỉ Admin.
router.put('/mon/:id', admin, h(async (req, res) => {
  const b = req.body || {};
  await run('UPDATE Mon SET TenMon=?, Gia=?, TrangThai=?, MaDM=? WHERE MaMon=?',
    [str(b.tenMon, 'Tên món', 100), num(b.gia, 'Giá'), b.trangThai === false ? 0 : 1, num(b.maDM, 'Danh mục', 1), req.params.id]);
  res.json({ ok: true });
}));
// DELETE /api/mon/:id – Xóa món chưa từng bán; món đã có trong hóa đơn chỉ được chuyển sang "Ngừng bán" (409). Chỉ Admin.
router.delete('/mon/:id', admin, h(async (req, res) => {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM ChiTietHoaDon WHERE MaMon=?', [req.params.id]);
  if (n > 0) throw new HttpError(409, 'Món đã được bán trong hóa đơn nên không thể xóa, hãy chuyển sang "Ngừng bán"');
  await run('DELETE FROM Mon WHERE MaMon=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Hóa đơn: đặt bàn, gọi món, thanh toán, hủy ----------
// Câu SELECT hóa đơn dùng chung: nối Ban, KhuVuc, TaiKhoan để có tên bàn, tên khu vực và người lập (thu ngân)
const SELECT_HD = `
  SELECT h.*, b.TenBan, k.TenKV, t.HoTen AS NguoiLap
  FROM HoaDon h JOIN Ban b ON b.MaBan=h.MaBan JOIN KhuVuc k ON k.MaKV=b.MaKV JOIN TaiKhoan t ON t.MaTK=h.MaTK`;

/**
 * Lấy đầy đủ một hóa đơn: thông tin chung và mảng ChiTiet (tên món, số lượng, đơn giá, thành tiền).
 * @param {number|string} id mã hóa đơn
 * @param {Function} [q] hàm query: mặc định của db.js, truyền tx.query khi đang trong transaction
 * @returns {Promise<object|null>} hóa đơn, hoặc null nếu không tồn tại
 */
async function loadHD(id, q = query) {
  const [hd] = await q(`${SELECT_HD} WHERE h.MaHD=?`, [id]);
  if (!hd) return null;
  hd.ChiTiet = await q(`
    SELECT c.MaMon, m.TenMon, c.SoLuong, c.DonGia, c.SoLuong*c.DonGia AS ThanhTien
    FROM ChiTietHoaDon c JOIN Mon m ON m.MaMon=c.MaMon WHERE c.MaHD=? ORDER BY m.TenMon`, [id]);
  return hd;
}
/** Tính lại TongTien của hóa đơn = tổng (SoLuong × DonGia) các dòng chi tiết, bằng một câu UPDATE. */
const recalc = (tx, id) => tx.run(
  'UPDATE HoaDon SET TongTien=(SELECT COALESCE(SUM(SoLuong*DonGia),0) FROM ChiTietHoaDon WHERE MaHD=?) WHERE MaHD=?', [id, id]);
/** Lấy hóa đơn và bảo đảm hóa đơn còn đang phục vụ (mới được sửa món, thanh toán). Không có → 404, đã đóng → 409. */
async function openInvoice(tx, id) {
  const [hd] = await tx.query('SELECT * FROM HoaDon WHERE MaHD=?', [id]);
  if (!hd) throw new HttpError(404, 'Không tìm thấy hóa đơn');
  if (hd.TrangThai !== 'DANG_PHUC_VU') throw new HttpError(409, 'Hóa đơn không còn ở trạng thái đang phục vụ');
  return hd;
}

// GET /api/hoa-don?tuNgay=YYYY-MM-DD&denNgay=YYYY-MM-DD – Danh sách hóa đơn theo ngày tạo, tối đa 200 hóa đơn mới nhất. Chỉ Admin.
router.get('/hoa-don', admin, h(async (req, res) => {
  const { tuNgay, denNgay } = req.query;
  const where = [], p = [];
  if (tuNgay) { where.push('h.ThoiGianTao >= ?'); p.push(`${tuNgay} 00:00:00`); }
  if (denNgay) { where.push('h.ThoiGianTao <= ?'); p.push(`${denNgay} 23:59:59`); }
  res.json(await query(`${SELECT_HD} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY h.MaHD DESC LIMIT 200`, p));
}));
// GET /api/hoa-don/ban/:maBan – Hóa đơn đang phục vụ của một bàn (null nếu bàn trống).
router.get('/hoa-don/ban/:maBan', h(async (req, res) => {
  const [hd] = await query("SELECT MaHD FROM HoaDon WHERE MaBan=? AND TrangThai='DANG_PHUC_VU'", [req.params.maBan]);
  res.json(hd ? await loadHD(hd.MaHD) : null);
}));
// GET /api/hoa-don/:id – Xem một hóa đơn kèm chi tiết (dùng để xem lại, in lại).
router.get('/hoa-don/:id', h(async (req, res) => {
  const hd = await loadHD(req.params.id);
  if (!hd) throw new HttpError(404, 'Không tìm thấy hóa đơn');
  res.json(hd);
}));

// datBan(): tạo hóa đơn mới, chuyển bàn sang DANG_PHUC_VU
// POST /api/hoa-don – Body: { maBan }. Bàn phải đang TRONG; tạo hóa đơn và đổi trạng thái bàn trong cùng một transaction.
router.post('/hoa-don', h(async (req, res) => {
  const maBan = num(req.body?.maBan, 'Bàn', 1);
  const id = await transaction(async (tx) => {
    const [ban] = await tx.query('SELECT * FROM Ban WHERE MaBan=?', [maBan]);
    if (!ban) throw new HttpError(404, 'Không tìm thấy bàn');
    if (ban.TrangThai !== 'TRONG') throw new HttpError(409, 'Bàn đang có khách');
    const r = await tx.run("INSERT INTO HoaDon (ThoiGianTao, TongTien, TrangThai, MaBan, MaTK) VALUES (?,0,'DANG_PHUC_VU',?,?)",
      [fmtDT(new Date()), maBan, req.user.MaTK]);
    await tx.run("UPDATE Ban SET TrangThai='DANG_PHUC_VU' WHERE MaBan=?", [maBan]);
    return r.insertId;
  });
  res.status(201).json(await loadHD(id));
}));

// themMon(): thêm / cộng dồn số lượng, lưu đơn giá tại thời điểm bán
// POST /api/hoa-don/:id/mon – Body: { maMon, soLuong }. Món đã có trong hóa đơn thì cộng dồn, chưa có thì thêm dòng mới.
router.post('/hoa-don/:id/mon', h(async (req, res) => {
  const maMon = num(req.body?.maMon, 'Món', 1);
  const sl = num(req.body?.soLuong ?? 1, 'Số lượng', 1);
  await transaction(async (tx) => {
    await openInvoice(tx, req.params.id);
    const [mon] = await tx.query('SELECT * FROM Mon WHERE MaMon=?', [maMon]);
    if (!mon) throw new HttpError(404, 'Không tìm thấy món');
    if (!mon.TrangThai) throw new HttpError(409, 'Món này đã ngừng bán');
    // Thử cộng dồn trước; không có dòng nào bị ảnh hưởng nghĩa là món chưa có, khi đó thêm dòng mới với giá hiện tại của món
    const upd = await tx.run('UPDATE ChiTietHoaDon SET SoLuong=SoLuong+? WHERE MaHD=? AND MaMon=?', [sl, req.params.id, maMon]);
    if (!upd.affectedRows)
      await tx.run('INSERT INTO ChiTietHoaDon (MaHD, MaMon, SoLuong, DonGia) VALUES (?,?,?,?)', [req.params.id, maMon, sl, mon.Gia]);
    await recalc(tx, req.params.id);
  });
  res.json(await loadHD(req.params.id));
}));

// botMon(): đặt lại số lượng; về 0 thì xóa dòng
// PUT /api/hoa-don/:id/mon/:maMon – Body: { soLuong }. Dùng cho nút + / − trên giao diện.
router.put('/hoa-don/:id/mon/:maMon', h(async (req, res) => {
  const sl = num(req.body?.soLuong, 'Số lượng', 0);
  await transaction(async (tx) => {
    await openInvoice(tx, req.params.id);
    if (sl === 0) await tx.run('DELETE FROM ChiTietHoaDon WHERE MaHD=? AND MaMon=?', [req.params.id, req.params.maMon]);
    else await tx.run('UPDATE ChiTietHoaDon SET SoLuong=? WHERE MaHD=? AND MaMon=?', [sl, req.params.id, req.params.maMon]);
    await recalc(tx, req.params.id);
  });
  res.json(await loadHD(req.params.id));
}));

// thanhToan(): chốt tổng tiền, trả bàn về TRONG
// POST /api/hoa-don/:id/thanh-toan – Hóa đơn phải có ít nhất 1 món; ghi thời gian thanh toán và trả bàn.
router.post('/hoa-don/:id/thanh-toan', h(async (req, res) => {
  await transaction(async (tx) => {
    const hd = await openInvoice(tx, req.params.id);
    const [{ n }] = await tx.query('SELECT COUNT(*) AS n FROM ChiTietHoaDon WHERE MaHD=?', [hd.MaHD]);
    if (n === 0) throw new HttpError(409, 'Hóa đơn chưa có món nào');
    await recalc(tx, hd.MaHD);
    await tx.run("UPDATE HoaDon SET TrangThai='DA_THANH_TOAN', ThoiGianThanhToan=? WHERE MaHD=?", [fmtDT(new Date()), hd.MaHD]);
    await tx.run("UPDATE Ban SET TrangThai='TRONG' WHERE MaBan=?", [hd.MaBan]);
  });
  res.json(await loadHD(req.params.id));
}));

// huyThanhToan(): hóa đơn -> DA_HUY (hóa đơn đã thanh toán chỉ Admin được hủy)
// POST /api/hoa-don/:id/huy – Hóa đơn đã hủy không được tính vào doanh thu; hủy hóa đơn đang phục vụ thì trả bàn về TRONG.
router.post('/hoa-don/:id/huy', h(async (req, res) => {
  await transaction(async (tx) => {
    const [hd] = await tx.query('SELECT * FROM HoaDon WHERE MaHD=?', [req.params.id]);
    if (!hd) throw new HttpError(404, 'Không tìm thấy hóa đơn');
    if (hd.TrangThai === 'DA_HUY') throw new HttpError(409, 'Hóa đơn đã được hủy trước đó');
    if (hd.TrangThai === 'DA_THANH_TOAN' && req.user.VaiTro !== 'ADMIN') throw new HttpError(403, 'Chỉ Admin được hủy hóa đơn đã thanh toán');
    await tx.run("UPDATE HoaDon SET TrangThai='DA_HUY' WHERE MaHD=?", [hd.MaHD]);
    if (hd.TrangThai === 'DANG_PHUC_VU') await tx.run("UPDATE Ban SET TrangThai='TRONG' WHERE MaBan=?", [hd.MaBan]);
  });
  res.json(await loadHD(req.params.id));
}));

// ---------- Báo cáo doanh thu (tính trực tiếp từ HoaDon đã thanh toán) ----------
/**
 * GET /api/bao-cao?tuNgay=YYYY-MM-DD&denNgay=YYYY-MM-DD – Báo cáo doanh thu. Chỉ Admin.
 * Chỉ tính hóa đơn DA_THANH_TOAN, lọc theo thời gian thanh toán; thiếu ngày thì lấy toàn bộ.
 * Trả về: { SoHoaDon, DoanhThu, SoHoaDonHuy, theoNgay: [{ Ngay, SoHoaDon, DoanhThu }],
 *           monBanChay: [{ MaMon, TenMon, SoLuong, DoanhThu }] (10 món bán chạy nhất) }
 */
router.get('/bao-cao', admin, h(async (req, res) => {
  const tu = `${req.query.tuNgay || '1970-01-01'} 00:00:00`;
  const den = `${req.query.denNgay || '2999-12-31'} 23:59:59`;
  const range = [tu, den];
  // 1. Tổng số hóa đơn đã thanh toán và tổng doanh thu
  const [tong] = await query(
    `SELECT COUNT(*) AS SoHoaDon, COALESCE(SUM(TongTien),0) AS DoanhThu FROM HoaDon
     WHERE TrangThai='DA_THANH_TOAN' AND ThoiGianThanhToan BETWEEN ? AND ?`, range);
  // 2. Số hóa đơn đã hủy (theo thời gian tạo)
  const [huy] = await query(
    "SELECT COUNT(*) AS n FROM HoaDon WHERE TrangThai='DA_HUY' AND ThoiGianTao BETWEEN ? AND ?", range);
  // 3. Doanh thu theo từng ngày: 10 ký tự đầu của ThoiGianThanhToan là "YYYY-MM-DD"
  const theoNgay = await query(
    `SELECT SUBSTR(ThoiGianThanhToan,1,10) AS Ngay, COUNT(*) AS SoHoaDon, SUM(TongTien) AS DoanhThu FROM HoaDon
     WHERE TrangThai='DA_THANH_TOAN' AND ThoiGianThanhToan BETWEEN ? AND ?
     GROUP BY SUBSTR(ThoiGianThanhToan,1,10) ORDER BY Ngay`, range);
  // 4. Top 10 món bán chạy theo số lượng; bằng nhau thì xét doanh thu
  const monBanChay = await query(
    `SELECT m.MaMon, m.TenMon, SUM(c.SoLuong) AS SoLuong, SUM(c.SoLuong*c.DonGia) AS DoanhThu
     FROM ChiTietHoaDon c JOIN HoaDon h ON h.MaHD=c.MaHD JOIN Mon m ON m.MaMon=c.MaMon
     WHERE h.TrangThai='DA_THANH_TOAN' AND h.ThoiGianThanhToan BETWEEN ? AND ?
     GROUP BY m.MaMon, m.TenMon ORDER BY SoLuong DESC, DoanhThu DESC LIMIT 10`, range);
  res.json({ ...tong, SoHoaDonHuy: huy.n, theoNgay, monBanChay });
}));

// ---------- Xử lý lỗi ----------
// Đường dẫn /api không khớp API nào → 404
router.use((req, _res, next) => next(new HttpError(404, 'API không tồn tại')));
/**
 * Bộ xử lý lỗi chung: HttpError → trả đúng mã và thông báo; trùng dữ liệu UNIQUE → 409;
 * vi phạm khóa ngoại → 409; lỗi không lường trước → ghi log và trả 500.
 * Nhận biết được cả mã lỗi MySQL (ER_...) và thông báo lỗi của SQLite.
 */
router.use((err, _req, res, _next) => {
  const msg = String(err.message || '');
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.code === 'ER_DUP_ENTRY' || /UNIQUE constraint/i.test(msg)) return res.status(409).json({ message: 'Dữ liệu đã tồn tại (trùng tên đăng nhập)' });
  if (/FOREIGN KEY|ER_ROW_IS_REFERENCED|ER_NO_REFERENCED/i.test(`${err.code} ${msg}`)) return res.status(409).json({ message: 'Dữ liệu liên quan không hợp lệ hoặc đang được sử dụng' });
  console.error(err);
  res.status(500).json({ message: 'Lỗi hệ thống' });
});
