const router = require('express').Router();
const db = require('../config/db');
const { h } = require('../middleware/errors');
const { pctChange } = require('../utils/helpers');

// All analytics read price_history (approved observations only), active establishments, enabled coverage (Batangas City).
const FROM = `FROM price_history h JOIN commodity_variants v ON v.id=h.variant_id JOIN commodities c ON c.id=v.commodity_id
  JOIN commodity_categories cat ON cat.id=c.category_id JOIN establishments e ON e.id=h.establishment_id AND e.is_active=1
  JOIN barangays b ON b.id=e.barangay_id JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1 WHERE 1=1`;
function filt(q) {
  const w = []; const a = [];
  const add = (c, v) => { if (v) { w.push(c); a.push(v); } };
  add('c.id=?', q.commodityId); add('cat.id=?', q.categoryId); add('e.id=?', q.establishmentId); add('b.id=?', q.barangayId);
  add('h.observed_on>=?', q.from); add('h.observed_on<=?', q.to); add('v.id=?', q.variantId);
  if (q.source === 'verified') w.push('h.is_demo=0'); else if (q.source === 'demo') w.push('h.is_demo=1');
  return { where: w.length ? ' AND ' + w.join(' AND ') : '', args: a };
}

router.get('/kpis', h(async (req, res) => {
  const one = async (sql) => (await db.query(sql))[0][0];
  const cover = `JOIN barangays b ON b.id=e.barangay_id JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1`;
  const est = await one(`SELECT COUNT(*) n FROM establishments e ${cover} WHERE e.is_active=1`);
  const com = await one('SELECT COUNT(*) n FROM commodities');
  const appr = await one('SELECT COUNT(*) n FROM price_history');
  const pend = await one(`SELECT COUNT(*) n FROM price_submissions WHERE status='pending'`);
  const cats = await one(`SELECT COUNT(DISTINCT c.category_id) n FROM approved_prices x JOIN commodity_variants v ON v.id=x.variant_id JOIN commodities c ON c.id=v.commodity_id`);
  const last = await one('SELECT MAX(approved_at) d FROM approved_prices');
  const demo = await one(`SELECT (SELECT COUNT(*) FROM price_history WHERE is_demo=1)+(SELECT COUNT(*) FROM establishments WHERE is_demo=1) n`);
  const [perBarangay] = await db.query(`SELECT b.name, COUNT(e.id) AS count FROM barangays b JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1
    JOIN establishments e ON e.barangay_id=b.id AND e.is_active=1 GROUP BY b.id, b.name ORDER BY count DESC, b.name`);
  res.json({ city: 'Batangas City', commodities: com.n, establishments: est.n, approvedPrices: appr.n, pending: pend.n,
    categories: cats.n, lastUpdate: last.d, hasDemo: demo.n > 0, perBarangay });
}));

router.get('/averages', h(async (req, res) => {
  const { where, args } = filt(req.query);
  const [rows] = await db.query(`SELECT v.id AS variantId, c.name AS commodity, v.specification, v.unit, AVG(h.price) AS avg, MIN(h.price) AS min,
      MAX(h.price) AS max, COUNT(*) AS observations, COUNT(DISTINCT e.id) AS stores ${FROM}${where}
    GROUP BY v.id, c.name, v.specification, v.unit ORDER BY c.name, v.specification`, args);
  res.json(rows.map((r) => ({ ...r, avg: Math.round(r.avg * 100) / 100 })));
}));

router.get('/trends', h(async (req, res) => {
  if (!req.query.variantId) return res.json({ months: [] });
  const { where, args } = filt(req.query);
  const [rows] = await db.query(`SELECT DATE_FORMAT(h.observed_on,'%Y-%m') AS month, AVG(h.price) AS avg, COUNT(*) AS observations ${FROM}${where}
    GROUP BY DATE_FORMAT(h.observed_on,'%Y-%m') ORDER BY month`, args);
  res.json({ months: rows.map((r) => ({ ...r, avg: Math.round(r.avg * 100) / 100 })) });
}));

// Latest vs previous approved observation per (variant, establishment). Needs >= 2 observations, otherwise omitted.
router.get('/changes', h(async (req, res) => {
  const { where, args } = filt(req.query);
  const [rows] = await db.query(`SELECT h.variant_id, h.establishment_id, h.price, h.observed_on, c.name AS commodity, v.specification, v.unit,
      e.name AS establishment, b.name AS barangay ${FROM}${where} ORDER BY h.observed_on, h.id`, args);
  const groups = new Map();
  rows.forEach((r) => { const k = `${r.variant_id}-${r.establishment_id}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const out = [];
  groups.forEach((g) => {
    if (g.length < 2) return;
    const cur = g[g.length - 1]; const prev = g[g.length - 2];
    out.push({ variantId: cur.variant_id, commodity: cur.commodity, specification: cur.specification, unit: cur.unit, establishment: cur.establishment,
      barangay: cur.barangay, previous: prev.price, current: cur.price, previousDate: prev.observed_on, currentDate: cur.observed_on,
      pct: pctChange(prev.price, cur.price), observations: g.length });
  });
  out.sort((a, b) => (b.pct ?? -Infinity) - (a.pct ?? -Infinity));
  res.json(out);
}));

router.get('/categories', h(async (req, res) => {
  const { where, args } = filt(req.query);
  const [rows] = await db.query(`SELECT cat.name, AVG(h.price) AS avg, COUNT(*) AS observations ${FROM}${where} GROUP BY cat.id, cat.name ORDER BY avg DESC`, args);
  res.json(rows.map((r) => ({ ...r, avg: Math.round(r.avg * 100) / 100 })));
}));

router.get('/barangays', h(async (req, res) => {
  if (!req.query.variantId) return res.json([]);
  const { where, args } = filt(req.query);
  const [rows] = await db.query(`SELECT b.id, b.name, AVG(h.price) AS avg, COUNT(*) AS observations, COUNT(DISTINCT e.id) AS stores ${FROM}${where}
    GROUP BY b.id, b.name ORDER BY avg`, args);
  res.json(rows.map((r) => ({ ...r, avg: Math.round(r.avg * 100) / 100 })));
}));

// Lowest current comparable price per variant (needs prices from >= 2 establishments).
router.get('/lowest', h(async (req, res) => {
  const [rows] = await db.query(`SELECT x.variant_id, x.price, c.name AS commodity, v.specification, v.unit, e.name AS establishment, b.name AS barangay
    FROM approved_prices x JOIN establishments e ON e.id=x.establishment_id AND e.is_active=1 JOIN barangays b ON b.id=e.barangay_id
    JOIN coverage_areas ca ON ca.id=b.coverage_area_id AND ca.is_enabled=1
    JOIN commodity_variants v ON v.id=x.variant_id JOIN commodities c ON c.id=v.commodity_id ORDER BY x.price`);
  const by = new Map();
  rows.forEach((r) => { const g = by.get(r.variant_id) || { count: 0, best: r }; g.count++; by.set(r.variant_id, g); });
  res.json([...by.values()].filter((g) => g.count > 1).map((g) => ({ ...g.best, comparable: g.count })).slice(0, 10));
}));
module.exports = router;
