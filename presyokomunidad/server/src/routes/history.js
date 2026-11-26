const router = require('express').Router();
const db = require('../config/db');
const { h, HttpError } = require('../middleware/errors');
const { COVER } = require('../utils/helpers');

// Public, approved observations only (price_history is append-only and approved-only by design).
router.get('/', h(async (req, res) => {
  const { variantId, establishmentId, from, to } = req.query;
  if (!variantId) throw new HttpError(400, 'Choose a commodity variant.');
  const w = ['x.variant_id=?']; const a = [variantId];
  if (establishmentId) { w.push('x.establishment_id=?'); a.push(establishmentId); }
  if (from) { w.push('x.observed_on>=?'); a.push(from); }
  if (to) { w.push('x.observed_on<=?'); a.push(to); }
  const [rows] = await db.query(`SELECT x.id, x.price, x.observed_on, x.approved_at, x.is_demo, x.establishment_id, e.name AS establishment, b.name AS barangay
    FROM price_history x ${COVER()} WHERE ${w.join(' AND ')} ORDER BY x.observed_on, x.id`, a);
  res.json(rows);
}));
module.exports = router;
