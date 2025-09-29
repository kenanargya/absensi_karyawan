// packages/api-gateway/src/server.js
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const jwt = require("jsonwebtoken");
const { createProxyMiddleware } = require("http-proxy-middleware");
const http = require("http");
const https = require("https");
const { URL } = require("url");

const app = express();
app.set("trust proxy", 1);

// security & logs
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true }));
app.use(morgan("combined"));

const targets = {
  auth: process.env.AUTH_SERVICE_URL || "http://auth-app:3001",
  employee: process.env.EMPLOYEE_SERVICE_URL || "http://employee-app:3002",
  attendance:
    process.env.ATTENDANCE_SERVICE_URL || "http://attendance-app:3003",
  file: process.env.FILE_SERVICE_URL || "http://file-app:3004",
};

// jangan proxy ke diri sendiri
(function assertNotSelf() {
  const gwPort = Number(
    process.env.PORT_GATEWAY || process.env.GATEWAY_PORT || 8080
  );
  Object.entries(targets).forEach(([name, url]) => {
    const u = new URL(url);
    if (
      (u.hostname === "localhost" || u.hostname === "127.0.0.1") &&
      Number(u.port) === gwPort
    ) {
      console.error(
        `[GW] BAD TARGET: ${name}=${url} sama dgn gateway :${gwPort}`
      );
      process.exit(1);
    }
  });
})();
console.log("[GW] targets:", targets);

// tiny http json client (tanpa dependency)
function httpJson(rawUrl, { headers = {}, method = "GET" } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(rawUrl);
    const lib = u.protocol === "https:" ? https : http;
    const opts = {
      hostname: u.hostname,
      port: u.port || (u.protocol === "https:" ? 443 : 80),
      path: u.pathname + (u.search || ""),
      method,
      headers: { ...headers, Accept: "application/json" },
      timeout: 8000,
    };
    const req = lib.request(opts, (res) => {
      let buf = "";
      res.setEncoding("utf8");
      res.on("data", (d) => (buf += d));
      res.on("end", () => {
        try {
          const json = buf ? JSON.parse(buf) : {};
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, data: null });
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy(new Error("timeout"));
    });
    req.end();
  });
}

// proxy helper
const mkProxy = (label, target, pathRewriteFn) =>
  createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true,
    proxyTimeout: 15000,
    timeout: 15000,
    logLevel: "debug",
    pathRewrite: pathRewriteFn,
    onProxyReq(proxyReq, req) {
      const before = req.originalUrl;
      const after =
        typeof pathRewriteFn === "function"
          ? pathRewriteFn(req.url, req)
          : req.url;
      console.log(
        `[GW][${label}] PROXY_REQ ${req.method} orig=${before} fwd=${after} -> ${target}`
      );
      if (req.user) {
        proxyReq.setHeader("x-user-id", req.user.sub);
        if (req.user.employee_id)
          proxyReq.setHeader("x-employee-id", req.user.employee_id);
        if (req.user.role) proxyReq.setHeader("x-role", req.user.role);
      }
    },
    onError(err, req, res) {
      console.error(
        `[GW][${label}] PROXY_ERR`,
        req.method,
        req.originalUrl,
        err.code || err.message
      );
      if (!res.headersSent) res.status(502).json({ message: "Upstream error" });
    },
  });

// health
app.get("/healthz", (_req, res) => res.json({ ok: true }));

// ============ AUTH (public) ============
// forward originalUrl supaya /auth/login tidak jadi /login
app.use("/auth", (req, _res, next) => {
  console.log(
    `[GW][auth] INCOMING ${req.method} url=${req.url} originalUrl=${req.originalUrl} -> ${targets.auth}`
  );
  next();
});
app.use(
  "/auth",
  mkProxy("auth", targets.auth, (_p, req) => req.originalUrl)
);

// ============ Authn + RBAC ============
async function requireAuth(req, res, next) {
  const authz = req.headers.authorization || "";
  const token = authz.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "Missing token" });

  try {
    const claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    // normalisasi
    claims.role = (claims.role || "").toString().trim().toUpperCase();
    req.user = claims;

    // fallback: enrich dari /auth/me kalau role/employee_id kosong
    if (!req.user.role || !req.user.employee_id) {
      try {
        const meUrl = new URL("/auth/me", targets.auth).toString();
        const r = await httpJson(meUrl, { headers: { Authorization: authz } });
        if (r.status === 200 && r.data) {
          const u = r.data.user || r.data;
          const role = (u.role || "").toString().trim().toUpperCase();
          if (!req.user.role && role) req.user.role = role;
          if (!req.user.employee_id && u.employee_id)
            req.user.employee_id = u.employee_id;
          if (!req.user.sub && (u.id || u.user_id))
            req.user.sub = u.id || u.user_id;
        } else {
          console.warn("[GW][auth] enrich /auth/me failed status=", r.status);
        }
      } catch (e) {
        console.warn("[GW][auth] enrich error:", e.message);
      }
    }

    // inject header downstream
    req.headers["x-user-id"] = req.user.sub;
    if (req.user.employee_id)
      req.headers["x-employee-id"] = req.user.employee_id;
    if (req.user.role) req.headers["x-role"] = req.user.role;

    next();
  } catch (e) {
    console.error("[GW][auth] verify fail:", e.message);
    return res.status(401).json({ message: "Invalid token" });
  }
}

const ROLE_MAP = { 1: "EMP", 2: "HR" }; // 1=Employee, 2=HR/Admin

// 1 = EMP, 2 = HR (versi angka)
const requireRole =
  (...allowedCodes) =>
  (req, res, next) => {
    const code = Number(req.user?.role);
    console.log(
      `[GW][rbac] need=${allowedCodes.join("|")} got=${code} path=${
        req.originalUrl
      }`
    );
    if (!code) return res.status(401).json({ message: "Unauthorized" });
    if (!allowedCodes.includes(code))
      return res.status(403).json({ message: "Forbidden" });
    next();
  };

// Employees (HR only = role 2) — TANPA rewrite
// Employees (HR only = role 2) — STRIP PREFIX
const stripEmployees = (_p, req) => req.originalUrl.replace(/^\/employees/, "");

app.use(
  "/employees",
  requireAuth,
  requireRole(2),
  mkProxy("employees", targets.employee, stripEmployees)
);

// helper rewrite pakai originalUrl
const stripAttendances = (_path, req) =>
  req.originalUrl.replace(/^\/attendances/, "");

// Attendance (EMP + HR)
app.use(
  "/attendances/check-in",
  requireAuth,
  requireRole(1, 2),
  mkProxy("attendance:check-in", targets.attendance, stripAttendances)
);

app.use(
  "/attendances/check-out",
  requireAuth,
  requireRole(1, 2),
  mkProxy("attendance:check-out", targets.attendance, stripAttendances)
);

app.use(
  "/attendances/me",
  requireAuth,
  requireRole(1, 2),
  mkProxy("attendance:me", targets.attendance, stripAttendances)
);

// Admin list (HR only)
app.use(
  "/attendances",
  requireAuth,
  requireRole(2),
  mkProxy("attendance", targets.attendance, stripAttendances)
);

// Files
app.use(
  "/files/public",
  (req, _res, next) => {
    console.log(`[GW][files:public] INCOMING ${req.method} ${req.originalUrl}`);
    next();
  },
  mkProxy("files:public", targets.file, (path) =>
    path.replace(/^\/files\/public/, "/public")
  )
);
app.use(
  "/files",
  (req, _res, next) => {
    console.log(`[GW][files] INCOMING ${req.method} ${req.originalUrl}`);
    next();
  },
  requireAuth,
  mkProxy("files", targets.file, (path) => path.replace(/^\/files/, ""))
);

// 404
app.use((_req, res) =>
  res.status(404).json({
    message: "Not found. Use /auth/*, /employees, /attendances, /files/*",
  })
);

const port = Number(
  process.env.PORT_GATEWAY || process.env.GATEWAY_PORT || 8080
);
app.listen(port, () => console.log(`gateway up on :${port}`));

process.on("unhandledRejection", (e) => console.error("UNHANDLED", e));
process.on("uncaughtException", (e) => console.error("UNCAUGHT", e));
