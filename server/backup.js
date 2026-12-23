// Safe while the store is running: SQLite writes a consistent copy. Photos in uploads/ need copying separately.
import path from 'node:path';
import { DATA_DIR, db } from './db.js';

const file = path.join(DATA_DIR, `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
db.prepare('VACUUM INTO ?').run(file);
db.close();
console.log(`Saved ${file}`);
