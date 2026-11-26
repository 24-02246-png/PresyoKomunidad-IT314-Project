const nodemailer = require('nodemailer');
const db = require('../config/db');
// Sends only when SMTP is configured. Otherwise logs "not_configured" and never pretends a mail was sent.
async function sendMail(to, event, subject, text) {
  if (!process.env.SMTP_HOST) {
    await db.query('INSERT INTO email_log (recipient,event,status) VALUES (?,?,?)', [to, event, 'not_configured']);
    return 'not_configured';
  }
  try {
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
    await t.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    await db.query('INSERT INTO email_log (recipient,event,status) VALUES (?,?,?)', [to, event, 'sent']);
    return 'sent';
  } catch (e) {
    await db.query('INSERT INTO email_log (recipient,event,status,error) VALUES (?,?,?,?)', [to, event, 'failed', String(e.message).slice(0, 300)]);
    return 'failed';
  }
}
module.exports = { sendMail };
