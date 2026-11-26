const PDFDocument = require('pdfkit');
const db = require('../config/db');
const { pctChange, COVER, isDate, today } = require('../utils/helpers');
const { HttpError } = require('../middleware/errors');

const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function range(type, date) {
  if (!['weekly', 'monthly'].includes(type)) throw new HttpError(400, 'Report type must be weekly or monthly.');
  if (!isDate(date)) throw new HttpError(400, 'Enter a valid date.');
  const d = new Date(date + 'T00:00:00Z');
  if (type === 'weekly') { const dow = (d.getUTCDay() + 6) % 7; const start = addDays(date, -dow); return [start, addDays(start, 6)]; }
  const start = date.slice(0, 8) + '01';
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  return [start, end];
}

async function buildReport(type, date) {
  date = date || today();
  const [start, end] = range(type, date);
  const [rows] = await db.query(`SELECT x.variant_id, x.establishment_id, x.price, x.observed_on, x.approved_at, c.name AS commodity, cat.name AS category,
      v.specification, v.unit, e.name AS establishment, b.name AS barangay, x.is_demo
    FROM price_history x ${COVER()} JOIN commodity_variants v ON v.id=x.variant_id JOIN commodities c ON c.id=v.commodity_id
    JOIN commodity_categories cat ON cat.id=c.category_id WHERE x.observed_on<=? ORDER BY x.observed_on, x.id`, [end]);
  const groups = new Map();
  rows.forEach((r) => { const k = `${r.variant_id}-${r.establishment_id}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const out = [];
  groups.forEach((g) => {
    const inP = g.filter((r) => r.observed_on >= start);
    if (!inP.length) return;
    const cur = inP[inP.length - 1]; const prev = g[g.indexOf(cur) - 1] || null;
    const ps = inP.map((r) => r.price);
    out.push({ commodity: cur.commodity, category: cur.category, specification: cur.specification, unit: cur.unit, establishment: cur.establishment,
      barangay: cur.barangay, average: Math.round((ps.reduce((a, b) => a + b, 0) / ps.length) * 100) / 100, lowest: Math.min(...ps), highest: Math.max(...ps),
      previous: prev ? prev.price : null, current: cur.price, pctChange: prev ? pctChange(prev.price, cur.price) : null,
      observations: inP.length, latestUpdate: cur.approved_at, demo: !!cur.is_demo });
  });
  out.sort((a, b) => a.commodity.localeCompare(b.commodity) || a.establishment.localeCompare(b.establishment));
  return { city: 'Batangas City, Batangas', type, periodStart: start, periodEnd: end, generatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    hasDemo: out.some((r) => r.demo), rows: out };
}

const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function toCsv(r) {
  const head = ['Reporting period', 'Commodity', 'Specification', 'Unit', 'Category', 'Establishment', 'Barangay', 'Average price', 'Lowest price', 'Highest price',
    'Previous recorded price', 'Current recorded price', 'Percentage change (%)', 'Approved observations', 'Latest approved update', 'Data label'];
  const period = `${r.periodStart} to ${r.periodEnd}`;
  const lines = [`# PresyoKomunidad ${r.type} report - ${r.city} - period ${period} - generated ${r.generatedAt}`, head.join(',')];
  r.rows.forEach((x) => lines.push([period, x.commodity, x.specification, x.unit, x.category, x.establishment, x.barangay, x.average, x.lowest, x.highest,
    x.previous ?? 'N/A', x.current, x.pctChange ?? 'N/A', x.observations, x.latestUpdate, x.demo ? 'DEMO DATA' : 'Verified'].map(esc).join(',')));
  return lines.join('\n');
}

function toPdf(r, stream) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 30 });
  doc.pipe(stream);
  doc.fontSize(15).text(`PresyoKomunidad - ${r.type === 'weekly' ? 'Weekly' : 'Monthly'} Price Report`);
  doc.fontSize(9).text(`${r.city} | Reporting period: ${r.periodStart} to ${r.periodEnd} | Generated: ${r.generatedAt}`);
  if (r.hasDemo) doc.fillColor('#b45309').text('Contains DEMO DATA. Demo prices are not verified real-world prices.').fillColor('black');
  doc.moveDown(0.5);
  const cols = [['Commodity', 90], ['Spec/Unit', 95], ['Establishment', 110], ['Barangay', 70], ['Avg', 38], ['Low', 38], ['High', 38], ['Prev', 38], ['Curr', 38], ['Chg %', 40], ['Obs', 26], ['Latest update', 80]];
  const row = (cells, bold) => {
    if (doc.y > 535) doc.addPage();
    let x = 30; const y = doc.y; doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7);
    cells.forEach((c, i) => { doc.text(String(c), x, y, { width: cols[i][1] - 3, height: 10, ellipsis: true }); x += cols[i][1]; });
    doc.y = y + 11; doc.x = 30;
  };
  row(cols.map((c) => c[0]), true);
  r.rows.forEach((x) => row([x.commodity, `${x.specification} / ${x.unit}`, x.establishment, x.barangay, x.average, x.lowest, x.highest, x.previous ?? 'N/A', x.current,
    x.pctChange ?? 'N/A', x.observations, String(x.latestUpdate).slice(0, 16)]));
  if (!r.rows.length) doc.text('No approved price observations in this period.');
  doc.end();
}
module.exports = { buildReport, toCsv, toPdf };
