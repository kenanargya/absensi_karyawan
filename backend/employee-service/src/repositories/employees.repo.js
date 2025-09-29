const { getPool } = require("../db/mysql");

const EmployeesRepo = {
  async create(e) {
    const [res] = await getPool().execute(
      `INSERT INTO employees (nip,name,email,role,status)
       VALUES (?, ?, ?, ?, ?)`,
      [e.nip, e.name, e.email, e.role, e.status]
    );
    const id = res.insertId;
    const [rows] = await getPool().execute(
      `SELECT * FROM employees WHERE id=?`,
      [id]
    );
    return rows[0];
  },

  async findById(id) {
    const [rows] = await getPool().execute(
      `SELECT * FROM employees WHERE id=?`,
      [id]
    );
    return rows[0] || null;
  },

  async list({ q = "", limit = 20, offset = 0 }) {
    const pool = getPool();
    const like = q ? `%${q}%` : "%";

    // rows
    const [rows] = await pool.query(
      `SELECT id, nip, name, email, role, status, created_at, updated_at
     FROM employees
     WHERE name LIKE ? OR email LIKE ?
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
      [like, like, Number(limit), Number(offset)]
    );

    // total
    const [[count]] = await pool.query(
      `SELECT COUNT(*) AS c
     FROM employees
     WHERE name LIKE ? OR email LIKE ?`,
      [like, like]
    );

    return { rows, total: count.c };
  },

  async update(id, patch) {
    const keys = Object.keys(patch || {});
    if (!keys.length) throw new Error("no fields");
    const sets = keys.map((k) => `${k}=?`).join(", ");
    const values = keys.map((k) => patch[k]);
    await getPool().execute(`UPDATE employees SET ${sets} WHERE id=?`, [
      ...values,
      id,
    ]);
    const [rows] = await getPool().execute(
      `SELECT * FROM employees WHERE id=?`,
      [id]
    );
    return rows[0];
  },
};

module.exports = { EmployeesRepo };
