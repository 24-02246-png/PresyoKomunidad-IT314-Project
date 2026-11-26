const { isDate, today } = require('../utils/helpers');
const { HttpError } = require('../middleware/errors');

function checkPrice(price, date) {
  price = Number(price);
  if (!isFinite(price) || price <= 0 || price > 100000) throw new HttpError(400, 'Enter a price greater than 0.');
  if (!isDate(date)) throw new HttpError(400, 'Enter a valid date (YYYY-MM-DD).');
  if (date > today()) throw new HttpError(400, 'The date cannot be in the future.');
  return price;
}
// Publishes an administrator-entered price: submission (approved) + append-only history + current price, inside the caller's transaction.
async function insertApproved(conn, { variantId, establishmentId, price, observedOn, adminId }) {
  const now = new Date();
  const [r] = await conn.query(`INSERT INTO price_submissions (variant_id,establishment_id,submitted_by,price,observed_on,status,reviewed_by,reviewed_at,is_demo)
    VALUES (?,?,?,?,?,'approved',?,?,0)`, [variantId, establishmentId, adminId, price, observedOn, adminId, now]);
  await conn.query(`INSERT INTO price_history (variant_id,establishment_id,price,observed_on,submission_id,approved_at,approved_by,is_demo) VALUES (?,?,?,?,?,?,?,0)`,
    [variantId, establishmentId, price, observedOn, r.insertId, now, adminId]);
  const [[cur]] = await conn.query('SELECT id, observed_on FROM approved_prices WHERE variant_id=? AND establishment_id=? FOR UPDATE', [variantId, establishmentId]);
  if (!cur) await conn.query('INSERT INTO approved_prices (variant_id,establishment_id,price,observed_on,submission_id,approved_at,is_demo) VALUES (?,?,?,?,?,?,0)', [variantId, establishmentId, price, observedOn, r.insertId, now]);
  else if (observedOn >= cur.observed_on) await conn.query('UPDATE approved_prices SET price=?, observed_on=?, submission_id=?, approved_at=?, is_demo=0 WHERE id=?', [price, observedOn, r.insertId, now, cur.id]);
  return r.insertId;
}
module.exports = { checkPrice, insertApproved };
