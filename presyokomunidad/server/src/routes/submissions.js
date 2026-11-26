const router = require('express').Router();
const db = require('../config/db');
const { auth, role } = require('../middleware/auth');
const { h, HttpError } = require('../middleware/errors');
const { log, isDate, today } = require('../utils/helpers');
const { sendMail } = require('../services/emailService');
const { checkPrice, insertApproved } = require('../services/priceService');

const SEL = `SELECT s.id, s.price, s.observed_on, s.status, s.rejection_reason, s.reviewed_at, s.created_at, s.is_demo,
  c.name AS commodity, v.specification, v.unit, e.name AS establishment, b.name AS barangay, u.full_name AS submitted_by_name, r.full_name AS reviewed_by_name
  FROM price_submissions s JOIN commodity_variants v ON v.id=s.variant_id JOIN commodities c ON c.id=v.commodity_id
  JOIN establishments e ON e.id=s.establishment_id JOIN barangays b ON b.id=e.barangay_id
  JOIN users u ON u.id=s.submitted_by LEFT JOIN users r ON r.id=s.reviewed_by`;

// Store rep submits a price. The establishment is taken from the rep's own account, never from the request body.
router.post('/', auth, role('store_rep'), h(async (req, res) => {
  const [[me]] = await db.query(`SELECT u.establishment_id, e.is_active FROM users u LEFT JOIN establishments e ON e.id=u.establishment_id WHERE u.id=? AND u.is_active=1`, [req.user.id]);
  if (!me || !me.establishment_id) throw new HttpError(403, 'Your account is not assigned to an establishment yet.');
  if (!me.is_active) throw new HttpError(403, 'Your establishment is deactivated.');
  const { variantId, observedOn } = req.body || {}; const price = Number(req.body.price);
  if (!variantId) throw new HttpError(400, 'Choose a commodity variant.');
  if (!isFinite(price) || price <= 0 || price > 100000) throw new HttpError(400, 'Enter a price greater than 0.');
  if (!isDate(observedOn)) throw new HttpError(400, 'Enter a valid observation date.');
  if (observedOn > today()) throw new HttpError(400, 'The observation date cannot be in the future.');
  const [[v]] = await db.query('SELECT id FROM commodity_variants WHERE id=?', [variantId]);
  if (!v) throw new HttpError(404, 'That commodity variant does not exist.');
  const [[dup]] = await db.query(`SELECT id FROM price_submissions WHERE variant_id=? AND establishment_id=? AND observed_on=? AND price=? AND status IN ('pending','approved')`,
    [variantId, me.establishment_id, observedOn, price]);
  if (dup) throw new HttpError(409, 'An identical price for this date is already submitted.');
  const [r] = await db.query(`INSERT INTO price_submissions (variant_id,establishment_id,submitted_by,price,observed_on,status) VALUES (?,?,?,?,?, 'pending')`,
    [variantId, me.establishment_id, req.user.id, price, observedOn]);
  log(req.user.id, 'PRICE_SUBMIT', 'submission', r.insertId, `${price}`, req.ip);
  res.status(201).json({ id: r.insertId, status: 'pending' });
}));

async function myEstablishment(userId) {
  const [[me]] = await db.query('SELECT u.establishment_id, e.name, e.address, e.type, b.name AS barangay FROM users u LEFT JOIN establishments e ON e.id=u.establishment_id LEFT JOIN barangays b ON b.id=e.barangay_id WHERE u.id=?', [userId]);
  return me;
}
router.get('/mine', auth, role('store_rep'), h(async (req, res) => {
  const me = await myEstablishment(req.user.id);
  if (!me || !me.establishment_id) return res.json({ establishment: null, submissions: [], approved: [] });
  const [subs] = await db.query(`${SEL} WHERE s.establishment_id=? ORDER BY s.created_at DESC, s.id DESC LIMIT 200`, [me.establishment_id]);
  const [approved] = await db.query(`SELECT x.price, x.observed_on, x.approved_at, c.name AS commodity, v.specification, v.unit FROM approved_prices x
    JOIN commodity_variants v ON v.id=x.variant_id JOIN commodities c ON c.id=v.commodity_id WHERE x.establishment_id=? ORDER BY c.name`, [me.establishment_id]);
  res.json({ establishment: me, submissions: subs, approved });
}));

// ---- Admin review ----
router.get('/', auth, role('admin'), h(async (req, res) => {
  const { status, q } = req.query; const w = []; const a = [];
  if (['pending', 'approved', 'rejected'].includes(status)) { w.push('s.status=?'); a.push(status); }
  if (q) { w.push('(c.name LIKE ? OR e.name LIKE ?)'); a.push(`%${q}%`, `%${q}%`); }
  const [rows] = await db.query(`${SEL} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY s.status='pending' DESC, s.created_at DESC LIMIT 500`, a);
  res.json(rows);
}));

router.patch('/:id/approve', auth, role('admin'), h(async (req, res) => {
  const conn = await db.getConnection();
  let s;
  try {
    await conn.beginTransaction();
    [[s]] = await conn.query('SELECT * FROM price_submissions WHERE id=? FOR UPDATE', [req.params.id]);
    if (!s) throw new HttpError(404, 'Submission not found.');
    if (s.status !== 'pending') throw new HttpError(409, `This submission was already ${s.status}.`);
    const now = new Date();
    await conn.query(`UPDATE price_submissions SET status='approved', reviewed_by=?, reviewed_at=?, rejection_reason=NULL WHERE id=?`, [req.user.id, now, s.id]);
    await conn.query(`INSERT INTO price_history (variant_id,establishment_id,price,observed_on,submission_id,approved_at,approved_by,is_demo) VALUES (?,?,?,?,?,?,?,?)`,
      [s.variant_id, s.establishment_id, s.price, s.observed_on, s.id, now, req.user.id, s.is_demo]);
    const [[cur]] = await conn.query('SELECT id, observed_on FROM approved_prices WHERE variant_id=? AND establishment_id=? FOR UPDATE', [s.variant_id, s.establishment_id]);
    if (!cur) {
      await conn.query('INSERT INTO approved_prices (variant_id,establishment_id,price,observed_on,submission_id,approved_at,is_demo) VALUES (?,?,?,?,?,?,?)',
        [s.variant_id, s.establishment_id, s.price, s.observed_on, s.id, now, s.is_demo]);
    } else if (s.observed_on >= cur.observed_on) { // an older observation must not replace a newer current price
      await conn.query('UPDATE approved_prices SET price=?, observed_on=?, submission_id=?, approved_at=?, is_demo=? WHERE id=?',
        [s.price, s.observed_on, s.id, now, s.is_demo, cur.id]);
    }
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  log(req.user.id, 'PRICE_APPROVE', 'submission', s.id, null, req.ip);
  const [[u]] = await db.query('SELECT email FROM users WHERE id=?', [s.submitted_by]);
  const mail = await sendMail(u.email, 'price_approved', 'Your price submission was approved', `Your price submission #${s.id} was approved and is now public.`);
  res.json({ message: 'Submission approved and published.', email: mail });
}));

router.patch('/:id/reject', auth, role('admin'), h(async (req, res) => {
  const reason = String((req.body && req.body.reason) || '').trim();
  if (reason.length < 3) throw new HttpError(400, 'Enter a rejection reason.');
  const [[s]] = await db.query('SELECT * FROM price_submissions WHERE id=?', [req.params.id]);
  if (!s) throw new HttpError(404, 'Submission not found.');
  if (s.status !== 'pending') throw new HttpError(409, `This submission was already ${s.status}.`);
  await db.query(`UPDATE price_submissions SET status='rejected', rejection_reason=?, reviewed_by=?, reviewed_at=NOW() WHERE id=? AND status='pending'`, [reason.slice(0, 500), req.user.id, s.id]);
  log(req.user.id, 'PRICE_REJECT', 'submission', s.id, reason, req.ip);
  const [[u]] = await db.query('SELECT email FROM users WHERE id=?', [s.submitted_by]);
  const mail = await sendMail(u.email, 'price_rejected', 'Your price submission was rejected', `Submission #${s.id} was rejected. Reason: ${reason}`);
  res.json({ message: 'Submission rejected.', email: mail });
}));

// Admin enters a price they collected themselves (published immediately, recorded under the admin's name).
router.post('/admin-entry', auth, role('admin'), h(async (req, res) => {
  const { variantId, establishmentId, observedOn } = req.body || {};
  const price = checkPrice(req.body && req.body.price, observedOn);
  const [[ok]] = await db.query('SELECT e.id FROM establishments e JOIN commodity_variants v ON v.id=? WHERE e.id=? AND e.is_active=1', [variantId, establishmentId]);
  if (!ok) throw new HttpError(400, 'Choose an active establishment and a commodity.');
  const conn = await db.getConnection();
  try { await conn.beginTransaction(); await insertApproved(conn, { variantId, establishmentId, price, observedOn, adminId: req.user.id }); await conn.commit(); }
  catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  log(req.user.id, 'PRICE_ADMIN_ENTRY', 'price', null, `${price} on ${observedOn}`, req.ip);
  res.status(201).json({ message: 'Price published.' });
}));
module.exports = router;
