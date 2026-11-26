const router = require('express').Router();
const { auth, role } = require('../middleware/auth');
const { h } = require('../middleware/errors');
const { buildReport, toCsv, toPdf } = require('../services/reportService');
const { log } = require('../utils/helpers');

router.use(auth, role('admin'));
router.get('/', h(async (req, res) => res.json(await buildReport(req.query.type || 'weekly', req.query.date))));
router.get('/csv', h(async (req, res) => {
  const r = await buildReport(req.query.type || 'weekly', req.query.date);
  log(req.user.id, 'REPORT_CSV', 'report', null, `${r.type} ${r.periodStart}`, req.ip);
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="presyo-${r.type}-${r.periodStart}.csv"` }).send('\uFEFF' + toCsv(r));
}));
router.get('/pdf', h(async (req, res) => {
  const r = await buildReport(req.query.type || 'weekly', req.query.date);
  log(req.user.id, 'REPORT_PDF', 'report', null, `${r.type} ${r.periodStart}`, req.ip);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="presyo-${r.type}-${r.periodStart}.pdf"` });
  toPdf(r, res);
}));
module.exports = router;
