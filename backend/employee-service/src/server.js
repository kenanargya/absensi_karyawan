require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const employeesRouter = require('./routes/employees');

const app = express();

// Security & parsing
app.use(helmet());
app.use(cors({
  origin: (origin, cb) => {
    const wl = (process.env.CORS_ORIGINS || '').split(',').filter(Boolean);
    if (!origin || wl.length === 0 || wl.includes(origin)) return cb(null, true);
    cb(new Error('CORS blocked'));
  },
  credentials: true
}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.use(express.json());

// Health
app.get('/healthz', (_req, res) => res.json({ ok: true }));

// Routes
app.use('/', employeesRouter);  // gateway sudah strip "/employees"

// Start
const port = Number(process.env.PORT || 3002);
app.listen(port, () => console.log(`employee-service up on :${port}`));
