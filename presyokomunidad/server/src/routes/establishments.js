const router = require('express').Router();
const db = require('../config/db');
const { auth, optionalAuth, role } = require('../middleware/auth');
const { h, HttpError } = require('../middleware/errors');
const { log } = require('../utils/helpers');

const TYPES = ['public_market', 'grocery', 'supermarket', 'sari_sari'];

router.get('/barangays', h(async (req, res) => {
  const [rows] = await db.query(`SELECT b.id, b.name, b.is_verified, ca.city, ca.province FROM barangays b
    JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1 ORDER BY b.name`);
  res.json(rows);
}));

// Public: active establishments only. Admin (?all=1): includes inactive ones.
router.get('/', optionalAuth, h(async (req, res) => {
  const { barangayId, type, q, all } = req.query;
  const w = ['ca.is_enabled=1']; const a = [];
  if (!(all && req.user && req.user.role === 'admin')) w.push('e.is_active=1');
  if (barangayId) { w.push('e.barangay_id=?'); a.push(barangayId); }
  if (type) { w.push('e.type=?'); a.push(type); }
  if (q) { w.push('e.name LIKE ?'); a.push(`%${q}%`); }
  const [rows] = await db.query(`SELECT e.id, e.name, e.type, e.address, e.contact, e.is_active, e.is_demo, e.barangay_id,
      b.name AS barangay, ca.city, ca.province, (SELECT MAX(ap.approved_at) FROM approved_prices ap WHERE ap.establishment_id=e.id) AS latest_update,
      (SELECT COUNT(*) FROM approved_prices ap WHERE ap.establishment_id=e.id) AS price_count
    FROM establishments e JOIN barangays b ON b.id=e.barangay_id JOIN coverage_areas ca ON ca.id=b.coverage_area_id
    WHERE ${w.join(' AND ')} ORDER BY e.name`, a);
  res.json(rows);
}));

async function checkBody(b) {
  if (!b.name || String(b.name).trim().length < 2) throw new HttpError(400, 'Enter the establishment name.');
  if (!TYPES.includes(b.type)) throw new HttpError(400, 'Choose a valid establishment type.');
  if (!b.address || String(b.address).trim().length < 5) throw new HttpError(400, 'Enter the complete address.');
  const [[ok]] = await db.query(`SELECT b.id FROM barangays b JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1 WHERE b.id=?`, [b.barangayId]);
  if (!ok) throw new HttpError(400, 'The barangay must be inside an enabled coverage area (Batangas City).');
}

router.post('/', auth, role('admin'), h(async (req, res) => {
  await checkBody(req.body);
  const b = req.body;
  const [r] = await db.query('INSERT INTO establishments (barangay_id,name,type,address,contact,is_demo) VALUES (?,?,?,?,?,0)',
    [b.barangayId, b.name.trim(), b.type, b.address.trim(), b.contact || null]);
  log(req.user.id, 'ESTABLISHMENT_ADD', 'establishment', r.insertId, b.name, req.ip);
  res.status(201).json({ id: r.insertId });
}));
router.put('/:id', auth, role('admin'), h(async (req, res) => {
  await checkBody(req.body);
  const b = req.body;
  const [r] = await db.query('UPDATE establishments SET barangay_id=?, name=?, type=?, address=?, contact=? WHERE id=?',
    [b.barangayId, b.name.trim(), b.type, b.address.trim(), b.contact || null, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Establishment not found.');
  log(req.user.id, 'ESTABLISHMENT_EDIT', 'establishment', +req.params.id, b.name, req.ip);
  res.json({ message: 'Establishment updated.' });
}));
router.patch('/:id/status', auth, role('admin'), h(async (req, res) => {
  const active = req.body.isActive ? 1 : 0;
  const [r] = await db.query('UPDATE establishments SET is_active=? WHERE id=?', [active, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Establishment not found.');
  log(req.user.id, active ? 'ESTABLISHMENT_ACTIVATE' : 'ESTABLISHMENT_DEACTIVATE', 'establishment', +req.params.id, null, req.ip);
  res.json({ message: active ? 'Establishment activated.' : 'Establishment deactivated.' });
}));
module.exports = router;
