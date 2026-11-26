const db = require('../config/db');
// Percentage Change = ((Current - Previous) / Previous) x 100; null when it cannot be computed safely.
const pctChange = (prev, cur) => {
  prev = Number(prev); cur = Number(cur);
  if (!isFinite(prev) || !isFinite(cur) || prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 10000) / 100;
};
const log = (userId, action, entity, entityId, details, ip) =>
  db.query('INSERT INTO activity_logs (user_id,action,entity,entity_id,details,ip) VALUES (?,?,?,?,?,?)',
    [userId || null, action, entity || null, entityId || null, details ? String(details).slice(0, 500) : null, ip || null]).catch(() => {});
// Active establishments inside an ENABLED coverage area (Batangas City only in this release). Alias x = table with establishment_id.
const COVER = (e = 'e') =>
  `JOIN establishments ${e} ON ${e}.id = x.establishment_id AND ${e}.is_active = 1
   JOIN barangays b ON b.id = ${e}.barangay_id
   JOIN coverage_areas ca ON ca.id = b.coverage_area_id AND ca.is_enabled = 1`;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s));
const today = () => new Date().toISOString().slice(0, 10);
module.exports = { pctChange, log, COVER, isDate, today };
