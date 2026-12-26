-- Bản tương đương của schema.mysql.sql, dùng khi chưa cài MySQL (chế độ demo nhanh)
-- Tài khoản đăng nhập. VaiTro: ADMIN hoặc NHANVIEN. TrangThai: 1 = hoạt động, 0 = bị khóa. MatKhau lưu chuỗi băm bcrypt
CREATE TABLE IF NOT EXISTS TaiKhoan (
  MaTK INTEGER PRIMARY KEY AUTOINCREMENT,
  HoTen VARCHAR(100) NOT NULL,
  TenDangNhap VARCHAR(50) NOT NULL UNIQUE,
  MatKhau VARCHAR(255) NOT NULL,
  VaiTro VARCHAR(20) NOT NULL,
  TrangThai TINYINT DEFAULT 1
);

-- Khu vực trong quán (Tầng 1, Sân vườn...)
CREATE TABLE IF NOT EXISTS KhuVuc (
  MaKV INTEGER PRIMARY KEY AUTOINCREMENT,
  TenKV VARCHAR(50) NOT NULL
);

-- Bàn. TrangThai: TRONG hoặc DANG_PHUC_VU. Mỗi bàn thuộc một khu vực
CREATE TABLE IF NOT EXISTS Ban (
  MaBan INTEGER PRIMARY KEY AUTOINCREMENT,
  TenBan VARCHAR(50) NOT NULL,
  TrangThai VARCHAR(20) DEFAULT 'TRONG',
  MaKV INTEGER NOT NULL REFERENCES KhuVuc(MaKV)
);

-- Danh mục món (Cà phê, Trà, Đồ ăn...)
CREATE TABLE IF NOT EXISTS DanhMuc (
  MaDM INTEGER PRIMARY KEY AUTOINCREMENT,
  TenDM VARCHAR(50) NOT NULL
);

-- Món. Gia là giá bán hiện tại. TrangThai: 1 = đang bán, 0 = ngừng bán
CREATE TABLE IF NOT EXISTS Mon (
  MaMon INTEGER PRIMARY KEY AUTOINCREMENT,
  TenMon VARCHAR(100) NOT NULL,
  Gia DECIMAL(12,0) NOT NULL CHECK (Gia >= 0),
  TrangThai TINYINT DEFAULT 1,
  MaDM INTEGER NOT NULL REFERENCES DanhMuc(MaDM)
);

-- Hóa đơn, tạo khi mở bàn. TrangThai: DANG_PHUC_VU, DA_THANH_TOAN hoặc DA_HUY. MaTK là người lập (thu ngân)
CREATE TABLE IF NOT EXISTS HoaDon (
  MaHD INTEGER PRIMARY KEY AUTOINCREMENT,
  ThoiGianTao DATETIME NOT NULL,
  ThoiGianThanhToan DATETIME NULL,
  TongTien DECIMAL(12,0) DEFAULT 0,
  TrangThai VARCHAR(20) NOT NULL,
  MaBan INTEGER NOT NULL REFERENCES Ban(MaBan),
  MaTK INTEGER NOT NULL REFERENCES TaiKhoan(MaTK)
);

-- Chi tiết hóa đơn. Khóa chính (MaHD, MaMon): mỗi món một dòng.
-- DonGia chép từ Mon.Gia lúc gọi món, nên đổi giá món không làm thay đổi hóa đơn cũ
CREATE TABLE IF NOT EXISTS ChiTietHoaDon (
  MaHD INTEGER NOT NULL REFERENCES HoaDon(MaHD) ON DELETE CASCADE,
  MaMon INTEGER NOT NULL REFERENCES Mon(MaMon),
  SoLuong INTEGER NOT NULL CHECK (SoLuong > 0),
  DonGia DECIMAL(12,0) NOT NULL,
  PRIMARY KEY (MaHD, MaMon)
);
