-- Chạy: node sql.mjs tong_tien.sql

-- 1. Tổng tiền của 1 bàn đang phục vụ (đổi 'Bàn 1' thành tên bàn cần xem)
SELECT b.TenBan,
       COALESCE(SUM(c.SoLuong * c.DonGia), 0) AS TongTien
FROM Ban b
LEFT JOIN HoaDon h ON h.MaBan = b.MaBan AND h.TrangThai = 'DANG_PHUC_VU'
LEFT JOIN ChiTietHoaDon c ON c.MaHD = h.MaHD
WHERE b.TenBan = 'Bàn 1'
GROUP BY b.MaBan, b.TenBan;

-- 2. Tổng tiền của 1 ngày (đổi ngày cần xem)
SELECT COUNT(*) AS SoHoaDon,
       COALESCE(SUM(TongTien), 0) AS TongTien
FROM HoaDon
WHERE TrangThai = 'DA_THANH_TOAN'
  AND SUBSTR(ThoiGianThanhToan, 1, 10) = '2026-12-17';

-- Danh sách bàn, để biết tên bàn và bàn nào đang có khách
SELECT b.TenBan, k.TenKV, b.TrangThai
FROM Ban b JOIN KhuVuc k ON k.MaKV = b.MaKV
ORDER BY b.MaBan;

-- 3. Tổng tiền 1 bàn đã thu trong 1 ngày (đổi tên bàn và ngày)
SELECT b.TenBan,
       COUNT(h.MaHD) AS SoHoaDon,
       COALESCE(SUM(h.TongTien), 0) AS TongTien
FROM Ban b
LEFT JOIN HoaDon h ON h.MaBan = b.MaBan
     AND h.TrangThai = 'DA_THANH_TOAN'
     AND SUBSTR(h.ThoiGianThanhToan, 1, 10) = '2026-12-17'
WHERE b.TenBan = 'Bàn 1'
GROUP BY b.MaBan, b.TenBan;
