import fs from 'node:fs';
import path from 'node:path';
import { runAdmin } from './admin.js';
import { AppDatabase } from './db/database.js';

const dbPath = process.env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data/partygame.db');
if (!fs.existsSync(dbPath)) {
  // Otherwise a wrong directory would silently create an empty database.
  console.error(`找不到数据库：${dbPath}（先启动一次服务端，或设置 DATABASE_PATH）`);
  process.exit(1);
}
const db = new AppDatabase(dbPath);
try {
  process.exitCode = await runAdmin(process.argv.slice(2), db, (line) => console.log(line));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  db.close();
}
