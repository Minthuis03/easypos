// Chạy file SQL trên easypos.db (chỉ đọc). Cách dùng: node sql.mjs bao_cao.sql
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const file = process.argv[2];
if (!file) { console.error('Cách dùng: node sql.mjs ten_file.sql'); process.exit(1); }

// Mở easypos.db ở chế độ chỉ đọc; đổi URL của file thành đường dẫn Windows (bỏ dấu / đầu, đổi %20 thành dấu cách)
const db = new DatabaseSync(new URL('./easypos.db', import.meta.url).pathname.replace(/^\/(\w:)/, '$1').replace(/%20/g, ' '), { readOnly: true });
// Bỏ các dòng chú thích rồi tách câu theo dấu ;
const sql = fs.readFileSync(file, 'utf8').replace(/--.*$/gm, '');
// Chạy từng câu và in kết quả dạng bảng ra cửa sổ lệnh
for (const s of sql.split(';').map((x) => x.trim()).filter(Boolean)) {
  console.table(db.prepare(s).all().map((r) => ({ ...r })));
}
