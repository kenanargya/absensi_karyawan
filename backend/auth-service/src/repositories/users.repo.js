const { getPool } = require('../db/mysql');

const UsersRepo = {
  async findByUsername(username) {
    const [rows] = await getPool().execute(
      `SELECT u.id, u.username, u.password_hash, u.employee_id,
              e.name, e.email, e.role
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       WHERE u.username = ?`,
      [username]
    );
    return rows[0] || null;
  },

  async create({ employee_id, username, password_hash }) {
    const [res] = await getPool().execute(
      `INSERT INTO users (employee_id, username, password_hash) VALUES (?, ?, ?)`,
      [employee_id, username, password_hash]
    );
    return { id: res.insertId };
  },

  async touchLastLogin(id) {
    await getPool().execute(`UPDATE users SET last_login = NOW() WHERE id=?`, [id]);
  },

  async findById(id) {
    const [rows] = await getPool().execute(
      `SELECT u.id, u.username, u.password_hash, u.employee_id,
              e.name, e.email, e.role
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       WHERE u.id = ?`,
      [id]
    );
    return rows[0] || null;
  }
};

module.exports = { UsersRepo };
