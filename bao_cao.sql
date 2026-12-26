-- BÁO CÁO DOANH THU. Chạy: node sql.mjs bao_cao.sql
-- Đổi ngày: nhấn Ctrl+H, thay 2026-12-11 (từ ngày) và 2026-12-17 (đến ngày)

-- 1. Doanh thu, số hóa đơn đã thanh toán, trung bình mỗi hóa đơn
SELECT COALESCE(SUM(TongTien), 0) AS DoanhThu,
       COUNT(*) AS SoHoaDon,
       ROUND(AVG(TongTien)) AS TrungBinh
FROM HoaDon
WHERE TrangThai = 'DA_THANH_TOAN'
  AND ThoiGianThanhToan BETWEEN '2026-12-11 00:00:00' AND '2026-12-17 23:59:59';

-- 2. Số hóa đơn đã hủy
SELECT COUNT(*) AS SoHoaDonHuy
FROM HoaDon
WHERE TrangThai = 'DA_HUY'
  AND ThoiGianTao BETWEEN '2026-12-11 00:00:00' AND '2026-12-17 23:59:59';

-- 3. Doanh thu theo ngày
SELECT SUBSTR(ThoiGianThanhToan, 1, 10) AS Ngay,
       COUNT(*) AS SoHoaDon,
       SUM(TongTien) AS DoanhThu
FROM HoaDon
WHERE TrangThai = 'DA_THANH_TOAN'
  AND ThoiGianThanhToan BETWEEN '2026-12-11 00:00:00' AND '2026-12-17 23:59:59'
GROUP BY SUBSTR(ThoiGianThanhToan, 1, 10)
ORDER BY Ngay;

-- 4. Món bán chạy
SELECT m.TenMon,
       SUM(c.SoLuong) AS SoLuong,
       SUM(c.SoLuong * c.DonGia) AS DoanhThu
FROM ChiTietHoaDon c
JOIN HoaDon h ON h.MaHD = c.MaHD
JOIN Mon m ON m.MaMon = c.MaMon
WHERE h.TrangThai = 'DA_THANH_TOAN'
  AND h.ThoiGianThanhToan BETWEEN '2026-12-11 00:00:00' AND '2026-12-17 23:59:59'
GROUP BY m.MaMon, m.TenMon
ORDER BY SoLuong DESC, DoanhThu DESC
LIMIT 10;
