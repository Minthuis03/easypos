// Lớp truy cập CSDL: MySQL (theo đề tài) hoặc SQLite nhúng (demo nhanh khi chưa cài MySQL).
// Chọn MySQL bằng cách đặt biến môi trường DB_HOST (xem README).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Thư mục server/ (nơi chứa file schema) và driver CSDL đang dùng (được gán trong initDb)
const dir = path.dirname(fileURLToPath(import.meta.url));
let driver;

/*
 * Giao diện chung cho phần còn lại của hệ thống. routes.js và seed.js chỉ gọi các hàm dưới đây,
 * không cần biết bên dưới là MySQL hay SQLite (mẫu thiết kế Adapter).
 *  - query(sql, params): chạy SELECT, trả về mảng bản ghi
 *  - run(sql, params): chạy INSERT/UPDATE/DELETE, trả về { insertId, affectedRows }
 *  - transaction(fn): chạy fn(tx) trong một giao dịch, có lỗi thì ROLLBACK toàn bộ
 *  - dbName(): tên CSDL đang dùng
 * Câu SQL luôn dùng dấu ? làm tham số để chống SQL injection.
 */
export const query = (sql, params) => driver.query(sql, params);
export const run = (sql, params) => driver.run(sql, params);
export const transaction = (fn) => driver.transaction(fn);
export const dbName = () => driver.name;

/**
 * Chọn driver theo biến môi trường rồi tạo bảng: đọc file schema tương ứng,
 * tách theo dấu ; và chạy lần lượt từng lệnh CREATE TABLE IF NOT EXISTS.
 * @returns {Promise<string>} tên CSDL đang dùng (in ra khi khởi động)
 */
export async function initDb() {
  driver = process.env.DB_HOST ? await mysqlDriver() : await sqliteDriver();
  const ddl = fs.readFileSync(path.join(dir, driver.schema), 'utf8');
  for (const stmt of ddl.split(';').map((s) => s.trim()).filter(Boolean)) await driver.run(stmt);
  return driver.name;
}

/**
 * Driver MySQL (thư viện mysql2).
 * Đọc cấu hình từ DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME; tự tạo database nếu chưa có;
 * dùng pool 10 kết nối để phục vụ nhiều request cùng lúc.
 */
async function mysqlDriver() {
  const mysql = (await import('mysql2/promise')).default;
  const cfg = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  };
  const database = process.env.DB_NAME || 'easypos';
  // Kết nối tạm (chưa chọn database) để tạo database với bảng mã utf8mb4 (lưu được tiếng Việt)
  const boot = await mysql.createConnection(cfg);
  await boot.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await boot.end();
  // decimalNumbers: trả cột DECIMAL về kiểu số; dateStrings: trả DATETIME dạng chuỗi, giống SQLite
  const pool = mysql.createPool({ ...cfg, database, decimalNumbers: true, dateStrings: true, connectionLimit: 10, charset: 'utf8mb4' });
  // Bọc một pool hoặc một kết nối thành đối tượng có query() và run() giống driver SQLite
  const wrap = (c) => ({
    query: async (sql, p = []) => (await c.query(sql, p))[0],
    run: async (sql, p = []) => {
      const [r] = await c.query(sql, p);
      return { insertId: r.insertId, affectedRows: r.affectedRows };
    },
  });
  return {
    name: `MySQL (${cfg.host}/${database})`,
    schema: 'schema.mysql.sql',
    ...wrap(pool),
    // Giao dịch: mượn riêng 1 kết nối, BEGIN → fn(tx) → COMMIT; có lỗi thì ROLLBACK; cuối cùng trả kết nối về pool
    async transaction(fn) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const r = await fn(wrap(conn));
        await conn.commit();
        return r;
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    },
  };
}

/**
 * Driver SQLite nhúng (node:sqlite, có sẵn từ Node.js 22.13), dùng khi máy chưa cài MySQL.
 * Dữ liệu lưu trong file easypos.db (đổi được bằng biến SQLITE_FILE).
 */
async function sqliteDriver() {
  const { DatabaseSync } = await import('node:sqlite');
  const file = process.env.SQLITE_FILE || path.join(dir, '..', 'easypos.db');
  const db = new DatabaseSync(file);
  // Bật kiểm tra khóa ngoại (SQLite mặc định tắt) và chế độ WAL để ghi nhanh, an toàn hơn
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  // Đổi kết quả về cùng dạng với driver MySQL
  const api = {
    query: async (sql, p = []) => db.prepare(sql).all(...p).map((r) => ({ ...r })),
    run: async (sql, p = []) => {
      const r = db.prepare(sql).run(...p);
      return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) };
    },
  };
  // SQLite chỉ có một kết nối nên các giao dịch phải xếp hàng: giao dịch sau chờ giao dịch trước xong.
  // Biến lock luôn trỏ tới giao dịch cuối cùng trong hàng đợi.
  let lock = Promise.resolve();
  return {
    name: 'SQLite nhúng (easypos.db)',
    schema: 'schema.sqlite.sql',
    ...api,
    // Giao dịch: BEGIN → fn(tx) → COMMIT; có lỗi thì ROLLBACK rồi ném lỗi ra ngoài
    transaction(fn) {
      const next = lock.then(async () => {
        db.exec('BEGIN');
        try {
          const r = await fn(api);
          db.exec('COMMIT');
          return r;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      });
      // Giao dịch bị lỗi không được làm hỏng hàng đợi của các giao dịch sau
      lock = next.catch(() => {});
      return next;
    },
  };
}
