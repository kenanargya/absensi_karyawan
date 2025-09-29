require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit'); // CJS: default export = function

const authRoutes = require('./routes/auth');

const app = express();

/**
 * ✅ Kita lewat 1 proxy (Gateway), jadi set 1 (BUKAN true/false).
 *    Ini bikin Express ambil IP yg benar dari X-Forwarded-For tanpa dianggap “permissive”.
 */
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors());
app.use(express.json());

/**
 * ✅ Pakai konfigurasi standar rate-limit TANPA custom keyGenerator.
 *    Dengan trust proxy = 1, default key generator sudah aman utk IPv4/IPv6.
 *    (Jangan pakai keyGenerator: (req)=>req.ip lagi — itu yg bikin error IPv6).
 */
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,              // v7 masih menerima "max"
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use('/auth', authRoutes);

// (opsional) safety net
app.use((err, _req, res, _next) => {
  console.error('AUTH_ERR', err);
  res.status(500).json({ message: err.message || 'Internal error' });
});

const port = Number(process.env.PORT_AUTH || 3001);
app.listen(port, () => console.log(`auth-service up on :${port}`));
