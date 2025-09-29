// src/controllers/auth.controller.js
const Joi = require('joi');
const argon2 = require('argon2');
const { UsersRepo } = require('../repositories/users.repo');
const { signAccess, signRefresh, verifyRefresh } = require('../utils/jwt');

// Map DB role -> numeric code (1=EMP, 2=HR)
const roleToCode = (v) => {
  if (v === 2 || v === '2') return 2;
  if (typeof v === 'string') return v.toUpperCase() === 'HR' ? 2 : 1;
  return 1;
};

const registerSchema = Joi.object({
  employee_id: Joi.number().integer().required(),
  username: Joi.string().min(3).required(),
  password: Joi.string().min(6).required(),
  // Optional: kalau mau force role di token user-app (1/2)
  role: Joi.number().valid(1, 2).optional(),
});

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
});

async function register(req, res) {
  const { error, value } = registerSchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ errors: error.details.map((d) => d.message) });

  const { employee_id, username, password } = value;

  const existing = await UsersRepo.findByUsername(username);
  if (existing) return res.status(409).json({ message: 'username taken' });

  const password_hash = await argon2.hash(password);
  const { id } = await UsersRepo.create({ employee_id, username, password_hash });

  return res.status(201).json({ id, username, employee_id });
}

async function login(req, res) {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ message: 'invalid credentials' });

  const { username, password } = value;

  const user = await UsersRepo.findByUsername(username);
  if (!user) return res.status(401).json({ message: 'invalid credentials' });

  const ok = await argon2.verify(user.password_hash, password);
  if (!ok) return res.status(401).json({ message: 'invalid credentials' });

  await UsersRepo.touchLastLogin(user.id);

  const role_code = roleToCode(user.role); // employees.role = 'EMP' | 'HR'

  const claims = {
    sub: user.id,               // id pada tabel users (akun app)
    employee_id: user.employee_id,
    role: role_code,            // 1=EMP, 2=HR  ← penting utk gateway RBAC
    name: user.name,
    email: user.email,
  };

  const access_token  = signAccess(claims);
  const refresh_token = signRefresh({ sub: user.id });

  return res.json({ access_token, refresh_token, user: claims });
}

// NOTE: Saat refresh, idealnya token baru tetap membawa role & employee_id.
// Jika UsersRepo menyediakan method findById (atau sejenis) kita pakai.
// Kalau tidak ada, minimal kembalikan access_token dengan { sub } saja
// dan biarkan gateway tetap memakai token dari /auth/login untuk pemanggilan protected.
async function refresh(req, res) {
  const token = req.body?.refresh_token;
  if (!token) return res.status(400).json({ message: 'missing refresh_token' });

  try {
    const payload = verifyRefresh(token); // berisi { sub }
    let claims = { sub: payload.sub };

    // Enrichment kalau repository-nya tersedia
    if (typeof UsersRepo.findById === 'function') {
      const u = await UsersRepo.findById(payload.sub); // pastikan join ke employees
      if (u) {
        claims = {
          sub: u.id,
          employee_id: u.employee_id,
          role: roleToCode(u.role),
          name: u.name,
          email: u.email,
        };
      }
    }

    return res.json({ access_token: signAccess(claims) });
  } catch (e) {
    return res.status(401).json({ message: 'invalid refresh token' });
  }
}

async function me(req, res) {
  // Jika token cuma berisi sub (mis. dari refresh minimal),
  // coba lengkapi dari DB agar gateway bisa melakukan enrichment.
  let user = req.user || {};
  if ((!user.role || !user.employee_id) && typeof UsersRepo.findById === 'function' && user.sub) {
    try {
      const u = await UsersRepo.findById(user.sub);
      if (u) {
        user = {
          sub: u.id,
          employee_id: u.employee_id,
          role: roleToCode(u.role),
          name: u.name,
          email: u.email,
        };
      }
    } catch (_) {}
  }
  return res.json({ user });
}

module.exports = { register, login, refresh, me };
