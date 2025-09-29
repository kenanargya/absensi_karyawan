const path = require("path");
const {
  AttendancesRepo,
  hasCheckInToday,
} = require("../repositories/attendances.repo");

// helper: bikin URL publik untuk file
function publicUrlFromFile(file) {
  if (!file) return null;
  const root = process.env.UPLOAD_DIR || path.join(__dirname, "..", "..", "uploads");
  const rel = path.relative(root, file.path).split(path.sep).join("/");
  return `/uploads/${rel}`;
}

async function checkIn(req, res) {
  try {
    const employee_id = req.employee_id;
    const already = await hasCheckInToday(employee_id, "IN");
    if (already) {
      return res.status(409).json({ message: "Sudah check-in hari ini" });
    }

    const photo_url = publicUrlFromFile(req.file);
    const notes = req.body?.notes || null;

    const att = await AttendancesRepo.create({
      employee_id,
      type: "IN",
      photo_url,
      notes,
    });
    return res.status(201).json(att);
  } catch (e) {
    console.error("checkIn error:", e);
    return res.status(500).json({ message: e.message || "Internal error" });
  }
}

async function checkOut(req, res) {
  try {
    const employee_id = req.employee_id;
    const hasIn = await hasCheckInToday(employee_id, "IN");
    if (!hasIn) {
      return res.status(409).json({ message: "Belum check-in hari ini" });
    }

    const alreadyOut = await hasCheckInToday(employee_id, "OUT");
    if (alreadyOut) {
      return res.status(409).json({ message: "Sudah check-out hari ini" });
    }

    const photo_url = publicUrlFromFile(req.file);
    const notes = req.body?.notes || null;

    const att = await AttendancesRepo.create({
      employee_id,
      type: "OUT",
      photo_url,
      notes,
    });
    return res.status(201).json(att);
  } catch (e) {
    console.error("checkOut error:", e);
    return res.status(500).json({ message: e.message || "Internal error" });
  }
}

async function listMy(req, res) {
  try {
    const employee_id = req.employee_id;
    const { from, to, limit = "20", offset = "0" } = req.query;
    const data = await AttendancesRepo.listByEmployee({
      employee_id,
      from: from || null,
      to: to || null,
      limit: Number(limit),
      offset: Number(offset),
    });
    return res.json(data);
  } catch (e) {
    console.error("listMy error:", e);
    return res.status(500).json({ message: e.message || "Internal error" });
  }
}

async function listAll(req, res) {
  try {
    const { employee_id, from, to, limit = "20", offset = "0" } = req.query;
    const data = await AttendancesRepo.listAll({
      employee_id: employee_id ? Number(employee_id) : null,
      from: from || null,
      to: to || null,
      limit: Number(limit),
      offset: Number(offset),
    });
    return res.json(data);
  } catch (e) {
    console.error("listAll error:", e);
    return res.status(500).json({ message: e.message || "Internal error" });
  }
}

module.exports = { checkIn, checkOut, listMy, listAll };
