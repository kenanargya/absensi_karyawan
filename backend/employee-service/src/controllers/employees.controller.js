const { EmployeesRepo } = require('../repositories/employees.repo');

async function createEmployee(req, res) {
  try {
    const emp = await EmployeesRepo.create(req.body);
    res.status(201).json(emp);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'duplicate' });
    res.status(400).json({ message: e.message });
  }
}

async function listEmployees(req, res) {
  const q = (req.query.q ?? '').toString();
  const limit = Number(req.query.limit ?? 20);
  const offset = Number(req.query.offset ?? 0);
  const data = await EmployeesRepo.list({ q, limit, offset });
  res.json(data);
}

async function getEmployee(req, res) {
  const emp = await EmployeesRepo.findById(Number(req.params.id));
  if (!emp) return res.status(404).json({ message: 'Not found' });
  res.json(emp);
}

async function updateEmployee(req, res) {
  const emp = await EmployeesRepo.update(Number(req.params.id), req.body);
  res.json(emp);
}

module.exports = { createEmployee, listEmployees, getEmployee, updateEmployee };
