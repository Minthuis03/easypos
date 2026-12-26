/**
 * server/index.js – Điểm khởi động máy chủ EasyPos.
 * Thứ tự: kết nối CSDL và tạo bảng → nạp dữ liệu mẫu (nếu CSDL trống) → gắn API vào /api
 * → phục vụ giao diện React đã build (client/dist) → lắng nghe cổng PORT (mặc định 3001).
 */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb } from './db.js';
import { seedIfEmpty } from './seed.js';
import { router } from './routes.js';

// Thư mục gốc của dự án (easypos-demo) và thư mục chứa giao diện đã build
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'client', 'dist');
// Cổng chạy máy chủ, đổi được bằng biến môi trường PORT
const PORT = Number(process.env.PORT || 3001);

// Kết nối CSDL (MySQL nếu có biến DB_HOST, ngược lại SQLite nhúng) và tạo bảng nếu chưa có
const dbName = await initDb();
// Lần chạy đầu: tạo tài khoản, khu vực, bàn, món và lịch sử bán hàng mẫu
const seeded = await seedIfEmpty();

// Tạo ứng dụng Express, đọc body JSON và gắn toàn bộ API (routes.js) vào đường dẫn /api
const app = express();
app.use(express.json());
app.use('/api', router);

// Phục vụ giao diện đã build; mọi đường dẫn còn lại trả về index.html để React Router xử lý (ứng dụng một trang)
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.get('/', (_req, res) => res.send('Chưa build giao diện. Chạy: npm run build'));
}

// Bắt đầu nhận request và in hướng dẫn ra cửa sổ lệnh
app.listen(PORT, () => {
  console.log(`\n  EasyPos đang chạy:  http://localhost:${PORT}`);
  console.log(`  CSDL: ${dbName}${seeded ? '  (đã tạo dữ liệu mẫu)' : ''}`);
  console.log('  Đăng nhập thử:  admin / 123456   hoặc   nhanvien / 123456\n');
});
