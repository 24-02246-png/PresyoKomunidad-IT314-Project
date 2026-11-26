const router = require('express').Router();
const db = require('../config/db');
const { h, HttpError } = require('../middleware/errors');
const { COVER } = require('../utils/helpers');

// Latest approved prices (public).
router.get('/latest', h(async (req, res) => {
  const limit = Math.min(+req.query.limit || 20, 100);
  const a = []; let w = '';
  if (req.query.barangayId) { w = 'WHERE b.id=?'; a.push(req.query.barangayId); }
  const [rows] = await db.query(`SELECT x.id, x.price, x.observed_on, x.approved_at, x.is_demo, c.name AS commodity, v.id AS variant_id,
      v.specification, v.unit, e.name AS establishment, b.name AS barangay
    FROM approved_prices x ${COVER()} JOIN commodity_variants v ON v.id=x.variant_id JOIN commodities c ON c.id=v.commodity_id
    ${w} ORDER BY x.approved_at DESC, x.id DESC LIMIT ?`, [...a, limit]);
  res.json(rows);
}));

// Comparison for ONE variant only, so specification and unit always match.
router.get('/compare', h(async (req, res) => {
  const { variantId, barangayId } = req.query;
  if (!variantId) throw new HttpError(400, 'Choose a commodity variant to compare.');
  const [[variant]] = await db.query(`SELECT v.id, v.specification, v.unit, c.name AS commodity, cat.name AS category
    FROM commodity_variants v JOIN commodities c ON c.id=v.commodity_id JOIN commodity_categories cat ON cat.id=c.category_id WHERE v.id=?`, [variantId]);
  if (!variant) throw new HttpError(404, 'Variant not found.');
  const a = [variantId]; let w = '';
  if (barangayId) { w = ' AND b.id=?'; a.push(barangayId); }
  const [rows] = await db.query(`SELECT x.price, x.observed_on, x.approved_at, x.is_demo, e.id AS establishment_id, e.name AS establishment,
      e.type, e.address, b.name AS barangay
    FROM approved_prices x ${COVER()} WHERE x.variant_id=? ${w} ORDER BY x.price`, a);
  const prices = rows.map((r) => r.price);
  const lowest = prices.length ? Math.min(...prices) : null; const highest = prices.length ? Math.max(...prices) : null;
  res.json({ variant, lowest, highest, comparable: rows.length,
    rows: rows.map((r) => ({ ...r, isLowest: rows.length > 1 && r.price === lowest })) });
}));

// Household budget: totals per establishment from latest APPROVED prices. Missing price => null (never 0).
router.post('/budget', h(async (req, res) => {
  const items = (req.body && req.body.items) || [];
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Add at least one commodity.');
  if (items.length > 50) throw new HttpError(400, 'Too many items (max 50).');
  const clean = items.map((i) => ({ variantId: +i.variantId, qty: Number(i.qty) }));
  if (clean.some((i) => !i.variantId || !isFinite(i.qty) || i.qty <= 0 || i.qty > 10000)) throw new HttpError(400, 'Each item needs a valid quantity greater than 0.');
  const ids = [...new Set(clean.map((i) => i.variantId))];
  const [vars] = await db.query(`SELECT v.id, v.specification, v.unit, c.name AS commodity FROM commodity_variants v
    JOIN commodities c ON c.id=v.commodity_id WHERE v.id IN (?)`, [ids]);
  const [ests] = await db.query(`SELECT e.id, e.name, b.name AS barangay, e.is_demo FROM establishments e JOIN barangays b ON b.id=e.barangay_id
    JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1 WHERE e.is_active=1 ORDER BY e.name`);
  const [prices] = await db.query('SELECT variant_id, establishment_id, price, observed_on FROM approved_prices WHERE variant_id IN (?)', [ids]);
  const establishments = ests.map((e) => {
    const lines = clean.map((i) => {
      const p = prices.find((x) => x.variant_id === i.variantId && x.establishment_id === e.id);
      return { variantId: i.variantId, qty: i.qty, unitPrice: p ? p.price : null, subtotal: p ? Math.round(p.price * i.qty * 100) / 100 : null, priceDate: p ? p.observed_on : null };
    });
    const complete = lines.every((l) => l.unitPrice !== null);
    const total = Math.round(lines.reduce((s, l) => s + (l.subtotal || 0), 0) * 100) / 100;
    return { id: e.id, name: e.name, barangay: e.barangay, isDemo: !!e.is_demo, lines, complete, total: complete ? total : null, pricedItems: lines.filter((l) => l.unitPrice !== null).length };
  });
  const full = establishments.filter((e) => e.complete);
  const lowest = full.length ? full.reduce((m, e) => (e.total < m.total ? e : m)) : null;
  const highest = full.length ? full.reduce((m, e) => (e.total > m.total ? e : m)) : null;
  res.json({ variants: vars, establishments, lowestId: lowest ? lowest.id : null,
    savings: lowest && full.length > 1 ? Math.round((highest.total - lowest.total) * 100) / 100 : null, comparableCount: full.length });
}));
module.exports = router;
