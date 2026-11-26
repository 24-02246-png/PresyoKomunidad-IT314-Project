// Creates the database from database/schema.sql, then loads clearly-labelled DEMO data and the demo accounts.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const iso = (d) => d.toISOString().slice(0, 10);

// name, category, [spec, unit, DEMO base price]
const CATALOG = [
  ['Rice', 'Rice and Grains', [['Well-milled', 'kg', 52], ['Premium', 'kg', 60]], 'Staple grain.'],
  ['Pork', 'Meat and Poultry', [['Liempo (belly)', 'kg', 330]], 'Fresh pork belly.'],
  ['Chicken', 'Meat and Poultry', [['Whole, dressed', 'kg', 190]], 'Whole dressed chicken.'],
  ['Bangus (Milkfish)', 'Fish and Seafood', [['Medium', 'kg', 190]], 'Fresh milkfish.'],
  ['Tilapia', 'Fish and Seafood', [['Medium', 'kg', 140]], 'Fresh tilapia.'],
  ['Tomato', 'Vegetables', [['Medium', 'kg', 70]], 'Fresh tomatoes.'],
  ['Cabbage', 'Vegetables', [['Regular', 'kg', 65]], 'Fresh cabbage.'],
  ['Red Onion', 'Vegetables', [['Medium', 'kg', 120]], 'Red onion bulbs.'],
  ['Banana', 'Fruits', [['Lakatan', 'kg', 80]], 'Lakatan bananas.'],
  ['Egg', 'Eggs and Dairy', [['Medium', 'piece', 8.5], ['Large', 'piece', 9.5]], 'Chicken eggs sold per piece.'],
  ['Sugar', 'Sugar and Sweeteners', [['Refined', 'kg', 85], ['Washed', 'kg', 75]], 'Table sugar.'],
  ['Cooking Oil', 'Cooking Oil and Condiments', [['Coconut oil, 1 L', 'L', 95]], 'Cooking oil by the litre.'],
  ['Soy Sauce', 'Cooking Oil and Condiments', [['350 mL bottle', 'bottle', 28]], 'Soy sauce.'],
  ['Canned Sardines', 'Other Basic Household Commodities', [['155 g can', 'can', 22]], 'Canned sardines in tomato sauce.'],
  ['Iodized Salt', 'Other Basic Household Commodities', [['500 g pack', 'pack', 18]], 'Iodized salt.'],
];
const ESTABS = [ // DEMO establishments: invented labels, NOT real participants
  ['DEMO Public Market Stall A', 'public_market', 'Kumintang Ibaba'], ['DEMO Grocery B', 'grocery', 'Alangilan'],
  ['DEMO Supermarket C', 'supermarket', 'Pallocan Kanluran'], ['DEMO Sari-Sari Store D', 'sari_sari', 'Balagtas'],
  ['DEMO Grocery E', 'grocery', 'Bolbok'], ['DEMO Public Market Stall F', 'public_market', 'Cuta'],
];

(async () => {
  const base = { host: process.env.DB_HOST || 'localhost', port: +(process.env.DB_PORT || 3306), user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '' };
  const root = await mysql.createConnection({ ...base, multipleStatements: true });
  await root.query(fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8'));
  await root.end();
  const db = await mysql.createConnection({ ...base, database: process.env.DB_NAME || 'presyokomunidad' });
  const q = async (sql, a) => (await db.query(sql, a))[0];
  const roleId = async (n) => (await q('SELECT id FROM roles WHERE name=?', [n]))[0].id;

  const hash = (p) => bcrypt.hash(p, 10);
  const adminId = (await q('INSERT INTO users (role_id,full_name,email,password_hash,is_demo) VALUES (?,?,?,?,0)', [await roleId('admin'), 'System Administrator', 'admin@presyokomunidad.test', await hash('Admin@12345')])).insertId;
  await q('INSERT INTO users (role_id,full_name,email,password_hash,is_demo) VALUES (?,?,?,?,1)', [await roleId('consumer'), 'Demo Consumer', 'consumer@demo.test', await hash('Consumer@12345')]);

  const estIds = [];
  for (const [name, type, brgy] of ESTABS) {
    const [b] = await q('SELECT id FROM barangays WHERE name=?', [brgy]);
    estIds.push((await q('INSERT INTO establishments (barangay_id,name,type,address,contact,is_demo) VALUES (?,?,?,?,?,1)', [b.id, name, type, 'Demo address (not a real location)', null])).insertId);
  }
  const repRole = await roleId('store_rep');
  const repA = (await q('INSERT INTO users (role_id,establishment_id,full_name,email,password_hash,is_demo) VALUES (?,?,?,?,?,1)', [repRole, estIds[1], 'Demo Store Rep (Grocery B)', 'store@demo.test', await hash('Store@12345')])).insertId;
  const repB = (await q('INSERT INTO users (role_id,establishment_id,full_name,email,password_hash,is_demo) VALUES (?,?,?,?,?,1)', [repRole, estIds[0], 'Demo Store Rep (Stall A)', 'store2@demo.test', await hash('Store@12345')])).insertId;

  const variants = [];
  for (const [name, cat, vs, desc] of CATALOG) {
    const [c] = await q('SELECT id FROM commodity_categories WHERE name=?', [cat]);
    const cid = (await q('INSERT INTO commodities (category_id,name,description) VALUES (?,?,?)', [c.id, name, desc])).insertId;
    for (const [spec, unit, price] of vs) variants.push({ id: (await q('INSERT INTO commodity_variants (commodity_id,specification,unit) VALUES (?,?,?)', [cid, spec, unit])).insertId, price });
  }

  // Demo price history: 9 weekly observations per variant/establishment (some establishments skip some items on purpose).
  const rand = rng(2026); const now = new Date(); const WEEKS = 9;
  for (const v of variants) {
    for (let ei = 0; ei < estIds.length; ei++) {
      if (rand() < 0.15) continue; // establishment does not carry this item -> price unavailable
      let p = v.price * (0.92 + rand() * 0.16);
      let last = null;
      for (let w = WEEKS - 1; w >= 0; w--) {
        p = p * (0.985 + rand() * 0.035);
        const price = Math.round(p * 100) / 100; const d = new Date(now); d.setDate(d.getDate() - w * 7 - Math.floor(rand() * 3));
        const when = iso(d) + ' 09:00:00';
        const sid = (await q(`INSERT INTO price_submissions (variant_id,establishment_id,submitted_by,price,observed_on,status,reviewed_by,reviewed_at,is_demo) VALUES (?,?,?,?,?,'approved',?,?,1)`,
          [v.id, estIds[ei], repA, price, iso(d), adminId, when])).insertId;
        await q('INSERT INTO price_history (variant_id,establishment_id,price,observed_on,submission_id,approved_at,approved_by,is_demo) VALUES (?,?,?,?,?,?,?,1)', [v.id, estIds[ei], price, iso(d), sid, when, adminId]);
        last = { sid, price, d: iso(d), when };
      }
      await q('INSERT INTO approved_prices (variant_id,establishment_id,price,observed_on,submission_id,approved_at,is_demo) VALUES (?,?,?,?,?,?,1)', [v.id, estIds[ei], last.price, last.d, last.sid, last.when]);
    }
  }
  // A few pending and one rejected demo submission so the review queue is not empty.
  const t = iso(now);
  for (const [vi, pr] of [[0, 54], [3, 195], [9, 9]]) await q(`INSERT INTO price_submissions (variant_id,establishment_id,submitted_by,price,observed_on,status,is_demo) VALUES (?,?,?,?,?,'pending',1)`, [variants[vi].id, estIds[1], repA, pr, t]);
  await q(`INSERT INTO price_submissions (variant_id,establishment_id,submitted_by,price,observed_on,status,rejection_reason,reviewed_by,reviewed_at,is_demo) VALUES (?,?,?,?,?,'rejected','Price is far above recent observations. Please re-check and resubmit.',?,NOW(),1)`, [variants[1].id, estIds[0], repB, 999, t, adminId]);
  await db.end();
  console.log('\nDatabase ready.\n  Admin:    admin@presyokomunidad.test / Admin@12345\n  Store:    store@demo.test / Store@12345  (DEMO Grocery B)\n  Consumer: consumer@demo.test / Consumer@12345\nAll seeded stores and prices are DEMO DATA, not verified real prices.');
})().catch((e) => { console.error('Setup failed:', e.message); process.exit(1); });
