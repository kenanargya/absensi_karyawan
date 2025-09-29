require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');

const attendanceRoutes = require('./routes/attendances');

const app = express();

app.use(helmet());
app.use(cors());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.use(express.json());

// === Static uploads (public) ===
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOAD_DIR));

// health
app.get('/healthz', (_req, res) => res.json({ ok: true }));

// Gateway strip "/attendances" → mount di ROOT
app.use('/', attendanceRoutes);

// error handler
app.use((err, _req, res, _next) => {
  console.error('ERR', err);
  res.status(500).json({ message: err.message || 'Internal error' });
});

const port = Number(process.env.PORT_ATTENDANCE || process.env.PORT || 3003);
app.listen(port, () => console.log(`attendance-service up on :${port}`));
