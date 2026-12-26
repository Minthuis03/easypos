-- Lược đồ CSDL EasyPos (MySQL) - đúng theo ERD trong Bài tập 2
-- Tài khoản đăng nhập. VaiTro: ADMIN hoặc NHANVIEN. TrangThai: 1 = hoạt động, 0 = bị khóa. MatKhau lưu chuỗi băm bcrypt
CREATE TABLE IF NOT EXISTS TaiKhoan (
  MaTK INT AUTO_INCREMENT PRIMARY KEY,
  HoTen VARCHAR(100) NOT NULL,
  TenDangNhap VARCHAR(50) NOT NULL UNIQUE,
  MatKhau VARCHAR(255) NOT NULL,
  VaiTro VARCHAR(20) NOT NULL,
  TrangThai TINYINT(1) DEFAULT 1
);

-- Khu vực trong quán (Tầng 1, Sân vườn...)
CREATE TABLE IF NOT EXISTS KhuVuc (
  MaKV INT AUTO_INCREMENT PRIMARY KEY,
  TenKV VARCHAR(50) NOT NULL
);

-- Bàn. TrangThai: TRONG hoặc DANG_PHUC_VU. Mỗi bàn thuộc một khu vực
CREATE TABLE IF NOT EXISTS Ban (
  MaBan INT AUTO_INCREMENT PRIMARY KEY,
  TenBan VARCHAR(50) NOT NULL,
  TrangThai VARCHAR(20) DEFAULT 'TRONG',
  MaKV INT NOT NULL,
  FOREIGN KEY (MaKV) REFERENCES KhuVuc(MaKV)
);

-- Danh mục món (Cà phê, Trà, Đồ ăn...)
CREATE TABLE IF NOT EXISTS DanhMuc (
  MaDM INT AUTO_INCREMENT PRIMARY KEY,
  TenDM VARCHAR(50) NOT NULL
);

-- Món. Gia là giá bán hiện tại. TrangThai: 1 = đang bán, 0 = ngừng bán
CREATE TABLE IF NOT EXISTS Mon (
  MaMon INT AUTO_INCREMENT PRIMARY KEY,
  TenMon VARCHAR(100) NOT NULL,
  Gia DECIMAL(12,0) NOT NULL CHECK (Gia >= 0),
  TrangThai TINYINT(1) DEFAULT 1,
  MaDM INT NOT NULL,
  FOREIGN KEY (MaDM) REFERENCES DanhMuc(MaDM)
);

-- Hóa đơn, tạo khi mở bàn. TrangThai: DANG_PHUC_VU, DA_THANH_TOAN hoặc DA_HUY. MaTK là người lập (thu ngân)
CREATE TABLE IF NOT EXISTS HoaDon (
  MaHD INT AUTO_INCREMENT PRIMARY KEY,
  ThoiGianTao DATETIME NOT NULL,
  ThoiGianThanhToan DATETIME NULL,
  TongTien DECIMAL(12,0) DEFAULT 0,
  TrangThai VARCHAR(20) NOT NULL,
  MaBan INT NOT NULL,
  MaTK INT NOT NULL,
  FOREIGN KEY (MaBan) REFERENCES Ban(MaBan),
  FOREIGN KEY (MaTK) REFERENCES TaiKhoan(MaTK)
);

-- Chi tiết hóa đơn. Khóa chính (MaHD, MaMon): mỗi món một dòng.
-- DonGia chép từ Mon.Gia lúc gọi món, nên đổi giá món không làm thay đổi hóa đơn cũ
CREATE TABLE IF NOT EXISTS ChiTietHoaDon (
  MaHD INT NOT NULL,
  MaMon INT NOT NULL,
  SoLuong INT NOT NULL CHECK (SoLuong > 0),
  DonGia DECIMAL(12,0) NOT NULL,
  PRIMARY KEY (MaHD, MaMon),
  FOREIGN KEY (MaHD) REFERENCES HoaDon(MaHD) ON DELETE CASCADE,
  FOREIGN KEY (MaMon) REFERENCES Mon(MaMon)
);
