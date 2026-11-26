const router = require('express').Router();
const db = require('../config/db');
const { auth, role } = require('../middleware/auth');
const { h, HttpError } = require('../middleware/errors');
const { log } = require('../utils/helpers');
const { checkPrice, insertApproved } = require('../services/priceService');

// Public settings (footer / banner)
const pub = require('express').Router();
pub.get('/', h(async (req, res) => {
  const [rows] = await db.query('SELECT setting_key k, setting_value v FROM system_settings');
  const [[d]] = await db.query(`SELECT (SELECT COUNT(*) FROM price_history WHERE is_demo=1)+(SELECT COUNT(*) FROM establishments WHERE is_demo=1) AS n`);
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.k, r.v])), hasDemo: d.n > 0 });
}));

router.use(auth, role('admin'));

router.get('/users', h(async (req, res) => {
  const [rows] = await db.query(`SELECT u.id, u.full_name, u.email, r.name AS role, u.establishment_id, e.name AS establishment, u.is_active, u.is_demo, u.created_at
    FROM users u JOIN roles r ON r.id=u.role_id LEFT JOIN establishments e ON e.id=u.establishment_id ORDER BY u.created_at DESC`);
  res.json(rows);
}));
router.patch('/users/:id', h(async (req, res) => {
  const { role: newRole, establishmentId, isActive } = req.body || {};
  if (!['consumer', 'store_rep', 'admin'].includes(newRole)) throw new HttpError(400, 'Invalid role.');
  if (newRole === 'store_rep' && !establishmentId) throw new HttpError(400, 'Assign an establishment to a store representative.');
  if (+req.params.id === req.user.id && (newRole !== 'admin' || !isActive)) throw new HttpError(400, 'You cannot demote or deactivate your own account.');
  const [r] = await db.query(`UPDATE users SET role_id=(SELECT id FROM roles WHERE name=?), establishment_id=?, is_active=? WHERE id=?`,
    [newRole, newRole === 'store_rep' ? establishmentId : null, isActive ? 1 : 0, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found.');
  log(req.user.id, 'USER_UPDATE', 'user', +req.params.id, `${newRole} active=${isActive ? 1 : 0}`, req.ip);
  res.json({ message: 'User updated.' });
}));

router.get('/logs', h(async (req, res) => {
  const [rows] = await db.query(`SELECT l.id, l.action, l.entity, l.entity_id, l.details, l.ip, l.created_at, u.full_name FROM activity_logs l
    LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 200`);
  res.json(rows);
}));
router.get('/email-log', h(async (req, res) => { const [rows] = await db.query('SELECT * FROM email_log ORDER BY id DESC LIMIT 100'); res.json(rows); }));

router.put('/settings', h(async (req, res) => {
  const allowed = ['system_name', 'tagline', 'contact_email', 'contact_phone', 'contact_address', 'coverage_notice'];
  for (const [k, v] of Object.entries(req.body || {})) {
    if (!allowed.includes(k)) continue;
    await db.query('UPDATE system_settings SET setting_value=? WHERE setting_key=?', [String(v).slice(0, 500), k]);
  }
  log(req.user.id, 'SETTINGS_UPDATE', 'settings', null, null, req.ip);
  res.json({ message: 'Settings saved.' });
}));

// Location management: Batangas City stays the only enabled area; admins manage its barangays.
router.get('/coverage', h(async (req, res) => {
  const [areas] = await db.query('SELECT * FROM coverage_areas');
  const [brgys] = await db.query('SELECT * FROM barangays ORDER BY name');
  res.json({ areas, barangays: brgys });
}));
router.post('/barangays', h(async (req, res) => {
  const name = String((req.body && req.body.name) || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Enter a barangay name.');
  const [[a]] = await db.query('SELECT id FROM coverage_areas WHERE is_enabled=1 LIMIT 1');
  const [r] = await db.query('INSERT INTO barangays (coverage_area_id,name,is_verified) VALUES (?,?,0)', [a.id, name]);
  log(req.user.id, 'BARANGAY_ADD', 'barangay', r.insertId, name, req.ip);
  res.status(201).json({ id: r.insertId });
}));
router.patch('/barangays/:id/verify', h(async (req, res) => {
  await db.query('UPDATE barangays SET is_verified=? WHERE id=?', [req.body.isVerified ? 1 : 0, req.params.id]);
  log(req.user.id, 'BARANGAY_VERIFY', 'barangay', +req.params.id, String(!!req.body.isVerified), req.ip);
  res.json({ message: 'Barangay updated.' });
}));

// ---- Bulk import (CSV parsed in the browser, validated here; nothing is saved if any row is invalid) ----
const TYPES = ['public_market', 'grocery', 'supermarket', 'sari_sari'];
const bad = (res, errors) => res.status(400).json({ message: 'Nothing was imported. Fix these rows and try again.', errors: errors.slice(0, 30) });
router.post('/import-stores', h(async (req, res) => {
  const rows = (req.body && req.body.rows) || [];
  if (!Array.isArray(rows) || !rows.length || rows.length > 200) throw new HttpError(400, 'Provide 1 to 200 rows.');
  const errors = [];
  rows.forEach((r, i) => {
    if (!String(r.name || '').trim()) errors.push(`Row ${i + 2}: name is missing`);
    if (!TYPES.includes(String(r.type || '').trim())) errors.push(`Row ${i + 2}: type must be one of ${TYPES.join(', ')}`);
    if (!String(r.barangay || '').trim()) errors.push(`Row ${i + 2}: barangay is missing`);
    if (String(r.address || '').trim().length < 5) errors.push(`Row ${i + 2}: address is missing`);
  });
  if (errors.length) return bad(res, errors);
  const [[area]] = await db.query('SELECT id FROM coverage_areas WHERE is_enabled=1 LIMIT 1');
  let added = 0, skipped = 0;
  for (const r of rows) {
    let [[b]] = await db.query('SELECT id FROM barangays WHERE coverage_area_id=? AND LOWER(name)=LOWER(?)', [area.id, r.barangay.trim()]);
    if (!b) { const [ins] = await db.query('INSERT INTO barangays (coverage_area_id,name,is_verified) VALUES (?,?,0)', [area.id, r.barangay.trim()]); b = { id: ins.insertId }; }
    const [[ex]] = await db.query('SELECT id FROM establishments WHERE barangay_id=? AND LOWER(name)=LOWER(?)', [b.id, r.name.trim()]);
    if (ex) { skipped++; continue; }
    await db.query('INSERT INTO establishments (barangay_id,name,type,address,contact,is_demo) VALUES (?,?,?,?,?,0)', [b.id, r.name.trim(), r.type.trim(), r.address.trim(), (r.contact || '').trim() || null]);
    added++;
  }
  log(req.user.id, 'IMPORT_STORES', 'establishment', null, `${added} added, ${skipped} skipped`, req.ip);
  res.json({ message: `${added} store(s) added, ${skipped} already existed.` });
}));
router.post('/import-prices', h(async (req, res) => {
  const rows = (req.body && req.body.rows) || [];
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw new HttpError(400, 'Provide 1 to 500 rows.');
  const [ests] = await db.query('SELECT id, LOWER(name) AS n FROM establishments WHERE is_active=1');
  const [vars] = await db.query(`SELECT v.id, LOWER(c.name) AS c, LOWER(v.specification) AS s, v.unit FROM commodity_variants v JOIN commodities c ON c.id=v.commodity_id`);
  const errors = []; const good = []; let blank = 0;
  rows.forEach((r, i) => {
    const line = i + 2;
    if (String(r.price || '').trim() === '') { blank++; return; }
    const e = ests.find((x) => x.n === String(r.establishment || '').trim().toLowerCase());
    const v = vars.find((x) => x.c === String(r.commodity || '').trim().toLowerCase() && x.s === String(r.specification || '').trim().toLowerCase() && x.unit === String(r.unit || '').trim());
    if (!e) return errors.push(`Row ${line}: establishment "${r.establishment}" is not registered or is inactive`);
    if (!v) return errors.push(`Row ${line}: no commodity variant "${r.commodity} / ${r.specification} / ${r.unit}"`);
    try { good.push({ variantId: v.id, establishmentId: e.id, price: checkPrice(r.price, String(r.date || '').trim()), observedOn: String(r.date).trim() }); }
    catch (x) { errors.push(`Row ${line}: ${x.message}`); }
  });
  if (errors.length) return bad(res, errors);
  const conn = await db.getConnection(); let skipped = 0;
  try {
    await conn.beginTransaction();
    for (const g of good) {
      const [[dup]] = await conn.query(`SELECT id FROM price_submissions WHERE variant_id=? AND establishment_id=? AND observed_on=? AND price=? AND status='approved'`, [g.variantId, g.establishmentId, g.observedOn, g.price]);
      if (dup) { skipped++; continue; }
      await insertApproved(conn, { ...g, adminId: req.user.id });
    }
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  log(req.user.id, 'IMPORT_PRICES', 'price', null, `${good.length - skipped} imported`, req.ip);
  res.json({ message: `${good.length - skipped} price(s) imported, ${skipped} duplicate(s) skipped, ${blank} blank row(s) ignored.` });
}));

// Remove ALL demonstration records so verified submissions can replace them.
router.delete('/demo-data', h(async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM price_history WHERE is_demo=1');
    await conn.query('DELETE FROM approved_prices WHERE is_demo=1');
    await conn.query('DELETE FROM price_submissions WHERE is_demo=1');
    await conn.query('DELETE FROM users WHERE is_demo=1');
    await conn.query('DELETE FROM establishments WHERE is_demo=1');
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw new HttpError(409, 'Demo data is still referenced by real records (for example a real user assigned to a demo store). Reassign them first.');
  } finally { conn.release(); }
  log(req.user.id, 'DEMO_DATA_REMOVED', 'system', null, null, req.ip);
  res.json({ message: 'All demo records were removed.' });
}));
module.exports = { admin: router, settings: pub };
