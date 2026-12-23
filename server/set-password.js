// Gets you back in when email is not set up: npm run set-password -- you@example.com "new password"
import { hashPassword } from './auth.js';
import { db, get, run } from './db.js';
import * as v from './validate.js';

try {
  const email = v.email(process.argv[2]);
  const password = v.password(process.argv[3]);
  const user = get('SELECT id FROM users WHERE email = ?', email) ?? v.fail(404, `No account uses ${email}`);
  run('UPDATE users SET password = ?, active = 1 WHERE id = ?', await hashPassword(password), user.id);
  run('DELETE FROM sessions WHERE user_id = ?', user.id);
  console.log(`Password changed for ${email}.`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
db.close();
