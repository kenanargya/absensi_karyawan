const express = require('express');
const Joi = require('joi');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const validate = require('../middlewares/validate');
const ctrl = require('../controllers/attendances.controller');

const router = express.Router();

// Gateway inject employee_id via header "x-employee-id"
function needEmp(req, res, next) {
  const eid = Number(req.headers['x-employee-id']);
  if (!eid) return res.status(401).json({ message: 'Unauthorized' });
  req.employee_id = eid;
  next();
}

// ==== Multer config ====
const ROOT_UPLOAD = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const d = new Date();
    const sub = path.join(String(d.getFullYear()), String(d.getMonth() + 1).padStart(2,'0'));
    const dest = path.join(ROOT_UPLOAD, sub);
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const name = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + ext;
    cb(null, name);
  }
});
const fileFilter = (_req, file, cb) => {
  const ok = /^image\/(jpe?g|png|webp|gif)$/i.test(file.mimetype);
  cb(ok ? null : new Error('Only image files allowed'), ok);
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB

// ==== Schemas ====
const checkBodySchema = { body: Joi.object({ notes: Joi.string().max(255).allow('', null) }) };

const listMySchema = {
  query: Joi.object({
    from: Joi.string().isoDate().allow(null, ''),
    to: Joi.string().isoDate().allow(null, ''),
    limit: Joi.number().integer().min(1).max(100).default(20),
    offset: Joi.number().integer().min(0).default(0),
  })
};

const listAdminSchema = {
  query: Joi.object({
    employee_id: Joi.number().integer(),
    from: Joi.string().isoDate().allow(null, ''),
    to: Joi.string().isoDate().allow(null, ''),
    limit: Joi.number().integer().min(1).max(100).default(20),
    offset: Joi.number().integer().min(0).default(0),
  })
};

// === endpoints yang dipanggil via gateway ===
router.post('/check-in',  needEmp, upload.single('photo'), validate(checkBodySchema), ctrl.checkIn);
router.post('/check-out', needEmp, upload.single('photo'), validate(checkBodySchema), ctrl.checkOut);
router.get('/me',         needEmp, validate(listMySchema), ctrl.listMy);

// (HR only via gateway RBAC)
router.get('/', validate(listAdminSchema), ctrl.listAll);

module.exports = router;
