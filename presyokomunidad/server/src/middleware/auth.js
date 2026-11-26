const jwt = require('jsonwebtoken');
const token = (req) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : null; };
exports.auth = (req, res, next) => {
  const t = token(req);
  if (!t) return res.status(401).json({ message: 'Please log in to continue.' });
  try { req.user = jwt.verify(t, process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' }); }
};
exports.optionalAuth = (req, res, next) => {
  const t = token(req);
  if (t) { try { req.user = jwt.verify(t, process.env.JWT_SECRET); } catch { /* treat as public */ } }
  next();
};
exports.role = (...roles) => (req, res, next) =>
  roles.includes(req.user && req.user.role) ? next() : res.status(403).json({ message: 'You do not have permission to do this.' });
