require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/catalog')); // /categories, /commodities, /units
app.use('/api/establishments', require('./routes/establishments'));
app.use('/api/prices', require('./routes/prices'));
app.use('/api/price-submissions', require('./routes/submissions'));
app.use('/api/price-history', require('./routes/history'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/reports', require('./routes/reports'));
const adminRoutes = require('./routes/admin');
app.use('/api/settings', adminRoutes.settings);
app.use('/api/admin', adminRoutes.admin);
app.use(notFound);
app.use(errorHandler);
module.exports = app;
