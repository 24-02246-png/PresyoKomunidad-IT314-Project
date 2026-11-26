require('dotenv').config();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) { console.error('Set a JWT_SECRET (16+ characters) in server/.env'); process.exit(1); }
const app = require('./app');
const db = require('./config/db');
const port = process.env.PORT || 5000;
db.query('SELECT 1').then(() => app.listen(port, () => console.log(`PresyoKomunidad API running on http://localhost:${port}`)))
  .catch((e) => { console.error('Cannot connect to MySQL:', e.message, '\nCheck server/.env and make sure MySQL is running, then run: npm run setup'); process.exit(1); });
