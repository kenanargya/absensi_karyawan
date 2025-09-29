// src/repositories/attendances.repo.js
const { getPool } = require('../db/mysql');

function toInt(v, def) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : def;
}

/**
 * Insert attendance record.
 */
async function create({ employee_id, type, photo_url = null, notes = null }) {
  const pool = getPool();

  const [res] = await pool.execute(
    `INSERT INTO attendances (employee_id, type, ts_datetime, photo_url, notes)
     VALUES (?, ?, NOW(), ?, ?)`,
    [employee_id, type, photo_url, notes]
  );

  const [rows] = await pool.execute(
    `SELECT id, employee_id, type, ts_datetime, photo_url, notes
       FROM attendances WHERE id = ?`,
    [res.insertId]
  );

  return rows[0];
}

/**
 * Apakah sudah punya attendance dgn type tertentu di TANGGAL HARI INI.
 */
async function hasCheckInToday(employee_id, type = 'IN') {
  const pool = getPool();

  let sql =
    `SELECT COUNT(*) AS cnt
       FROM attendances
      WHERE employee_id = ?
        AND DATE(ts_datetime) = CURDATE()`;
  const params = [employee_id];

  if (type) { // hanya tambah placeholder jika ada type
    sql += ` AND type = ?`;
    params.push(type);
  }

  const [rows] = await pool.execute(sql, params);
  return rows[0].cnt > 0;
}

/**
 * Riwayat saya.
 */
async function listByEmployee({ employee_id, from = null, to = null, limit = 20, offset = 0 }) {
  const pool = getPool();

  const where = ['a.employee_id = ?'];
  const params = [employee_id];

  if (from) { where.push('a.ts_datetime >= ?'); params.push(from); }
  if (to)   { where.push('a.ts_datetime <= ?'); params.push(to); }

  const lim = toInt(limit, 20);
  const off = toInt(offset, 0);

  const sql = `
    SELECT a.id, a.employee_id, a.type, a.ts_datetime, a.photo_url, a.notes
    FROM attendances a
    WHERE ${where.join(' AND ')}
    ORDER BY a.ts_datetime DESC
    LIMIT ${lim} OFFSET ${off}
  `;

  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * List admin (optional filter employee_id)
 */
async function listAll({ employee_id = null, from = null, to = null, limit = 20, offset = 0 }) {
  const pool = getPool();

  const where = ['1=1'];
  const params = [];

  if (employee_id) { where.push('a.employee_id = ?'); params.push(employee_id); }
  if (from)        { where.push('a.ts_datetime >= ?'); params.push(from); }
  if (to)          { where.push('a.ts_datetime <= ?'); params.push(to); }

  const lim = toInt(limit, 20);
  const off = toInt(offset, 0);
  
  const sql = `
    SELECT a.id, a.employee_id, a.type, a.ts_datetime, a.photo_url, a.notes
    FROM attendances a
    WHERE ${where.join(' AND ')}
    ORDER BY a.ts_datetime DESC
    LIMIT ${lim} OFFSET ${off}
  `;

  const [rows] = await pool.execute(sql, params);
  return rows;
}

const AttendancesRepo = { create, listByEmployee, listAll };
module.exports = { AttendancesRepo, hasCheckInToday };
