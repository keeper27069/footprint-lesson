// ─────────────────────────────────────────────────────────────
//  Учебный стенд «Цифровой след»
//  Ученик открывает ссылку → мы показываем, что о нём и так видно.
//  Учитель на дашборде видит всё живьём.
//
//  Никаких паролей, контактов, SMS, скрытой отправки. Только то,
//  что любой сайт и так получает в браузере. Это и есть урок.
// ─────────────────────────────────────────────────────────────

import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

// Пароль учителя для дашборда. Поменяй перед уроком: TEACHER_KEY=мойпароль npm start
const TEACHER_KEY = process.env.TEACHER_KEY || "teacher";

const DATA_DIR = path.join(__dirname, "data");   // ВНЕ public — иначе файл читался бы без ключа
const DATA_FILE = path.join(DATA_DIR, "records.json");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]");

const load = () => {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return []; }
};
const save = (rows) => fs.writeFileSync(DATA_FILE, JSON.stringify(rows, null, 2));

const app = express();
app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(__dirname, "public")));

// Достаём реальный IP клиента (учитываем прокси/туннель).
function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return (req.socket.remoteAddress || "").replace("::ffff:", "");
}

// ── Живые обновления для дашборда (Server-Sent Events) ──────────
const streams = new Set();
function broadcast(event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of streams) res.write(msg);
}

// ── Ученик прислал отпечаток ────────────────────────────────────
app.post("/api/collect", (req, res) => {
  const body = req.body || {};
  const record = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    name: String(body.name || "Аноним").slice(0, 40),
    ip: clientIp(req),            // IP видит сервер, не браузер — важный момент урока
    source: body.source === "app" ? "app" : "site",   // откуда зашёл: приложение или сайт
    ua: String(body.ua || "").slice(0, 500),
    fp: body.fp && typeof body.fp === "object" ? body.fp : {},
  };
  const rows = load();
  rows.push(record);
  save(rows);
  broadcast("record", record);
  res.json({ ok: true, id: record.id, ip: record.ip });
});

// ── Дашборд: первичная загрузка (нужен ключ) ────────────────────
app.get("/api/records", (req, res) => {
  if (req.query.key !== TEACHER_KEY) return res.status(401).json({ error: "Неверный ключ учителя" });
  res.json(load());
});

// ── Дашборд: живой поток ────────────────────────────────────────
app.get("/api/stream", (req, res) => {
  if (req.query.key !== TEACHER_KEY) return res.status(401).end();
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders?.();
  res.write("event: hello\ndata: {}\n\n");
  streams.add(res);
  req.on("close", () => streams.delete(res));
});

// ── Учитель очищает список между классами ───────────────────────
app.post("/api/clear", (req, res) => {
  if (req.query.key !== TEACHER_KEY) return res.status(401).json({ error: "Неверный ключ учителя" });
  save([]);
  broadcast("clear", {});
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`\n  Стенд запущен →  http://localhost:${PORT}`);
  console.log(`  Дашборд учителя →  http://localhost:${PORT}/dashboard.html   (ключ: ${TEACHER_KEY})`);
  console.log(`  Ссылка ученикам →  открой на телефоне http://<твой-IP>:${PORT}\n`);
});
