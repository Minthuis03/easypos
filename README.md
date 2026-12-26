# EasyPos – Website quản lý bán hàng F&B (demo)

ReactJS + TailwindCSS (frontend) · Node.js + Express (backend) · MySQL (CSDL) – bám theo Biểu đồ lớp và ERD trong Bài tập 2
(7 bảng: TaiKhoan, KhuVuc, Ban, DanhMuc, Mon, HoaDon, ChiTietHoaDon).

## Chạy demo

```bash
npm run setup     # cài thư viện + build giao diện (làm 1 lần)
npm start         # mở http://localhost:3001
```

Tài khoản: `admin / 123456` (Admin) · `nhanvien / 123456` (Nhân viên).
Lần chạy đầu tự tạo bảng và dữ liệu mẫu (3 khu vực, 12 bàn, 17 món, 14 ngày lịch sử bán hàng, 1 bàn đang có khách).

## Dùng MySQL thật

Mặc định (không cấu hình gì) app dùng SQLite nhúng để chạy ngay khi chưa cài MySQL. Để dùng MySQL, đặt biến môi trường trước khi `npm start`
(app tự tạo database và các bảng theo `server/schema.mysql.sql`):

```powershell
$env:DB_HOST="localhost"; $env:DB_USER="root"; $env:DB_PASSWORD="matkhau"; $env:DB_NAME="easypos"
npm start
```

Làm lại dữ liệu mẫu: dừng app rồi xóa `easypos.db` (SQLite) hoặc `DROP DATABASE easypos` (MySQL).

## Chức năng ↔ lớp trong biểu đồ

| Chức năng | Lớp / bảng | Ai dùng |
|---|---|---|
| Đăng nhập, đăng xuất, đổi mật khẩu (bcrypt + JWT) | TaiKhoan | Admin, Nhân viên |
| Thêm / sửa / khóa tài khoản | TaiKhoan | Admin |
| Thêm / sửa / xóa khu vực, bàn | KhuVuc, Ban | Admin |
| Thêm / sửa / xóa danh mục, món, đặt giá | DanhMuc, Mon | Admin |
| Đặt bàn (tạo hóa đơn, bàn → Đang phục vụ) | HoaDon, Ban | Admin, Nhân viên |
| Gọi món / bớt món (lưu đơn giá tại thời điểm bán) | ChiTietHoaDon | Admin, Nhân viên |
| Thanh toán (bàn → Trống), hủy hóa đơn, in hóa đơn | HoaDon | Nhân viên (hủy HĐ đã thanh toán: Admin) |
| Báo cáo doanh thu, món bán chạy, danh sách hóa đơn | HoaDon, ChiTietHoaDon | Admin |

API nằm ở `server/routes.js`, kết nối CSDL ở `server/db.js`, giao diện ở `client/src/pages/`.
