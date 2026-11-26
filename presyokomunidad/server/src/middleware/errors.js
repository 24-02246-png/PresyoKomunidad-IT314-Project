class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const notFound = (req, res) => res.status(404).json({ message: 'Route not found.' });
const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Image is too large (max 3 MB).' });
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That record already exists.' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'This record is in use by other records.' });
  console.error(err);
  res.status(500).json({ message: 'Unexpected server error.' });
};
module.exports = { HttpError, h, notFound, errorHandler };
