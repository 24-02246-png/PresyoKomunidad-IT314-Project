const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const { auth, role } = require('../middleware/auth');
const { h, HttpError } = require('../middleware/errors');
const { log } = require('../utils/helpers');

const UNITS = ['kg', 'g', 'L', 'mL', 'piece', 'pack', 'bottle', 'can'];
const AVAIL = ['available', 'limited', 'unavailable'];

// ---- categories ----
router.get('/categories', h(async (req, res) => {
  const [rows] = await db.query(`SELECT cat.id, cat.name, COUNT(c.id) AS commodity_count FROM commodity_categories cat
    LEFT JOIN commodities c ON c.category_id=cat.id GROUP BY cat.id, cat.name ORDER BY cat.id`);
  res.json(rows);
}));
router.post('/categories', auth, role('admin'), h(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Enter a category name.');
  const [r] = await db.query('INSERT INTO commodity_categories (name) VALUES (?)', [name]);
  log(req.user.id, 'CATEGORY_ADD', 'category', r.insertId, name, req.ip);
  res.status(201).json({ id: r.insertId });
}));

// ---- commodities (each carries its variants; a variant = specification + unit) ----
router.get('/commodities', h(async (req, res) => {
  const { q, categoryId, sort } = req.query;
  const w = []; const a = [];
  if (q) { w.push('(c.name LIKE ? OR c.description LIKE ?)'); a.push(`%${q}%`, `%${q}%`); }
  if (categoryId) { w.push('c.category_id=?'); a.push(categoryId); }
  const order = sort === 'category' ? 'cat.name, c.name' : sort === 'newest' ? 'c.created_at DESC' : 'c.name';
  const [coms] = await db.query(`SELECT c.*, cat.name AS category FROM commodities c JOIN commodity_categories cat ON cat.id=c.category_id
    ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY ${order}`, a);
  const [vars] = await db.query(`SELECT v.*, (SELECT COUNT(*) FROM approved_prices ap WHERE ap.variant_id=v.id) AS price_count FROM commodity_variants v`);
  res.json(coms.map((c) => ({ ...c, variants: vars.filter((v) => v.commodity_id === c.id) })));
}));

router.post('/commodities', auth, role('admin'), h(async (req, res) => {
  const { name, categoryId, description, imageUrl, availability, variants } = req.body || {};
  if (!name || String(name).trim().length < 2) throw new HttpError(400, 'Enter a commodity name.');
  if (!categoryId) throw new HttpError(400, 'Choose a category.');
  if (availability && !AVAIL.includes(availability)) throw new HttpError(400, 'Invalid availability.');
  const [r] = await db.query('INSERT INTO commodities (category_id,name,description,image_url,availability) VALUES (?,?,?,?,?)',
    [categoryId, String(name).trim(), description || null, imageUrl || null, availability || 'available']);
  for (const v of variants || []) {
    if (!v.specification || !UNITS.includes(v.unit)) throw new HttpError(400, 'Each variant needs a specification and a valid unit.');
    await db.query('INSERT INTO commodity_variants (commodity_id,specification,unit) VALUES (?,?,?)', [r.insertId, v.specification, v.unit]);
  }
  log(req.user.id, 'COMMODITY_ADD', 'commodity', r.insertId, name, req.ip);
  res.status(201).json({ id: r.insertId });
}));

router.put('/commodities/:id', auth, role('admin'), h(async (req, res) => {
  const { name, categoryId, description, imageUrl, availability } = req.body || {};
  if (!name || !categoryId) throw new HttpError(400, 'Name and category are required.');
  if (!AVAIL.includes(availability)) throw new HttpError(400, 'Invalid availability.');
  const [r] = await db.query('UPDATE commodities SET name=?, category_id=?, description=?, image_url=?, availability=? WHERE id=?',
    [name, categoryId, description || null, imageUrl || null, availability, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Commodity not found.');
  log(req.user.id, 'COMMODITY_EDIT', 'commodity', +req.params.id, name, req.ip);
  res.json({ message: 'Commodity updated.' });
}));

router.post('/commodities/:id/variants', auth, role('admin'), h(async (req, res) => {
  const { specification, unit } = req.body || {};
  if (!specification || !UNITS.includes(unit)) throw new HttpError(400, 'Enter a specification and choose a valid unit.');
  const [r] = await db.query('INSERT INTO commodity_variants (commodity_id,specification,unit) VALUES (?,?,?)', [req.params.id, specification, unit]);
  log(req.user.id, 'VARIANT_ADD', 'variant', r.insertId, `${specification} / ${unit}`, req.ip);
  res.status(201).json({ id: r.insertId });
}));
const upDir = path.join(__dirname, '../../uploads'); fs.mkdirSync(upDir, { recursive: true });
const okType = (m) => /^image\/(jpeg|png|webp)$/.test(m);
const upload = multer({ storage: multer.diskStorage({ destination: upDir, filename: (req, f, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 3 * 1024 * 1024 }, fileFilter: (req, f, cb) => cb(okType(f.mimetype) ? null : new HttpError(400, 'Only JPG, PNG or WebP images are allowed.'), okType(f.mimetype)) });
router.post('/commodities/:id/image', auth, role('admin'), upload.single('image'), h(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image file.');
  const [r] = await db.query('UPDATE commodities SET image_url=? WHERE id=?', ['/uploads/' + req.file.filename, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Commodity not found.');
  log(req.user.id, 'COMMODITY_IMAGE', 'commodity', +req.params.id, req.file.filename, req.ip);
  res.json({ imageUrl: '/uploads/' + req.file.filename, message: 'Photo uploaded.' });
}));
router.get('/units', (req, res) => res.json(UNITS));
module.exports = router;
