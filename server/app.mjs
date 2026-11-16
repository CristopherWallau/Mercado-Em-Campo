import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { dirname, resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseState } from "../src/domain.ts";
import { clubs } from "../src/data.ts";
import { createFreeFeed } from "./free-feed.mjs";

const scrypt = promisify(scryptCallback);
const digest = (value) => createHash("sha256").update(value).digest("hex");
const allowedClubs = clubs.filter((c) => c.id !== "demo").map((c) => c.id);
const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone,
  favoriteClub: row.favorite_club,
});
const fail = (status, message) => Object.assign(new Error(message), { status });
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${Buffer.from(await scrypt(password, salt, 64)).toString("hex")}`;
}
async function verify(password, stored) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(
    Buffer.from(hash, "hex"),
    Buffer.from(await scrypt(password, salt, 64)),
  );
}
function validPassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    throw fail(400, "A senha precisa ter entre 8 e 128 caracteres.");
}
async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 200_000)
      throw fail(413, "Arquivo muito grande.");
  }
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error();
    return value;
  } catch {
    throw fail(400, "Dados inválidos.");
  }
}

export function createApp({
  databasePath = resolve(".data/mercado.sqlite"),
  freeFeed = createFreeFeed(),
} = {}) {
  mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, phone TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL, favorite_club TEXT NOT NULL, scenario TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);`);
  const attempts = new Map();
  const server = createServer(async (req, res) => {
    const json = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      if (!url.pathname.startsWith("/api/")) {
        const root = resolve("dist");
        const requested = resolve(root, "." + decodeURIComponent(url.pathname));
        if (requested !== root && !requested.startsWith(root + sep))
          throw fail(404, "Não encontrado.");
        let file = requested;
        try {
          if (!(await stat(file)).isFile()) file = resolve(root, "index.html");
        } catch {
          file = resolve(root, "index.html");
        }
        const mime = {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".jpg": "image/jpeg",
          ".webp": "image/webp",
          ".woff2": "font/woff2",
          ".woff": "font/woff",
        };
        res.setHeader(
          "Content-Type",
          mime[extname(file)] ?? "application/octet-stream",
        );
        res.setHeader(
          "Cache-Control",
          file.endsWith("index.html") ? "no-cache" : "public, max-age=3600",
        );
        res.end(await readFile(file));
        return;
      }
      const origin = req.headers.origin;
      if (
        !["GET", "HEAD"].includes(req.method) &&
        origin &&
        ![
          `http://${req.headers.host}`,
          `https://${req.headers.host}`,
          process.env.APP_ORIGIN ?? "http://127.0.0.1:5173",
          "http://localhost:5173",
        ].includes(origin)
      )
        throw fail(403, "Origem não permitida.");
      const cookie = req.headers.cookie?.match(
        /(?:^|;\s*)mec_session=([a-f0-9]+)/,
      )?.[1];
      const session = cookie
        ? db
            .prepare(
              "SELECT user_id FROM sessions WHERE token_hash=? AND expires>?",
            )
            .get(digest(cookie), Date.now())
        : null;
      const user = session
        ? db.prepare("SELECT * FROM users WHERE id=?").get(session.user_id)
        : null;
      const setSession = (id, remember = true) => {
        const token = randomBytes(32).toString("hex");
        const ttl = remember ? 30 * 86400 : 86400;
        db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          digest(token),
          id,
          Date.now() + ttl * 1000,
        );
        res.setHeader(
          "Set-Cookie",
          `mec_session=${token}; HttpOnly; SameSite=Strict; Path=/${remember ? `; Max-Age=${ttl}` : ""}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
        );
      };
      if (url.pathname === "/api/health") return json(200, { ok: true });
      if (url.pathname === "/api/free-data" && req.method === "GET")
        return json(200, await freeFeed.get());
      if (url.pathname === "/api/free-data/refresh" && req.method === "POST")
        return json(200, await freeFeed.refresh());
      if (url.pathname === "/api/auth/me" && req.method === "GET")
        return json(200, {
          user: user ? publicUser(user) : null,
          scenario: user?.scenario ? JSON.parse(user.scenario) : null,
        });
      if (
        ["/api/auth/register", "/api/auth/login"].includes(url.pathname) &&
        req.method === "POST"
      ) {
        const key = req.socket.remoteAddress;
        const count = attempts.get(key);
        const now = Date.now();
        if (count && count.until > now && count.count >= 40)
          throw fail(429, "Muitas tentativas. Aguarde alguns minutos.");
        if (attempts.size > 10000) attempts.clear();
        attempts.set(key, {
          count: count?.until > now ? count.count + 1 : 1,
          until: count?.until > now ? count.until : now + 900000,
        });
        const body = await readBody(req);
        const email =
          typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          throw fail(400, "Informe um e-mail válido.");
        validPassword(body.password);
        let row = db.prepare("SELECT * FROM users WHERE email=?").get(email);
        if (url.pathname.endsWith("register")) {
          if (
            typeof body.name !== "string" ||
            !body.name.trim() ||
            body.name.length > 100 ||
            !allowedClubs.includes(body.favoriteClub)
          )
            throw fail(400, "Informe seu nome e escolha seu time do coração.");
          if (row)
            throw fail(
              409,
              "Já existe uma conta com este e-mail. Entre com sua senha.",
            );
          const passwordHash = await hashPassword(body.password);
          const id = randomUUID();
          try {
            db.prepare(
              "INSERT INTO users(id,name,email,phone,password_hash,favorite_club) VALUES(?,?,?,?,?,?)",
            ).run(
              id,
              body.name.trim(),
              email,
              typeof body.phone === "string" ? body.phone.slice(0, 30) : "",
              passwordHash,
              body.favoriteClub,
            );
          } catch (e) {
            if (String(e).includes("UNIQUE"))
              throw fail(409, "Já existe uma conta com este e-mail.");
            throw e;
          }
          row = db.prepare("SELECT * FROM users WHERE id=?").get(id);
        } else {
          // Run the same password derivation even for an unknown address.
          const stored =
            row?.password_hash ??
            `00000000000000000000000000000000:${"0".repeat(128)}`;
          if (!(await verify(body.password, stored)) || !row)
            throw fail(401, "E-mail ou senha incorretos.");
        }
        setSession(row.id, body.remember !== false);
        return json(200, {
          user: publicUser(row),
          scenario: row.scenario ? JSON.parse(row.scenario) : null,
        });
      }
      if (url.pathname === "/api/auth/logout" && req.method === "POST") {
        if (cookie)
          db.prepare("DELETE FROM sessions WHERE token_hash=?").run(
            digest(cookie),
          );
        res.setHeader(
          "Set-Cookie",
          "mec_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/",
        );
        return json(200, { ok: true });
      }
      if (!user) throw fail(401, "Entre na sua conta para continuar.");
      if (url.pathname === "/api/profile" && req.method === "PATCH") {
        const body = await readBody(req);
        if (
          typeof body.name !== "string" ||
          !body.name.trim() ||
          body.name.length > 100 ||
          !allowedClubs.includes(body.favoriteClub)
        )
          throw fail(400, "Confira seu nome e time.");
        db.prepare(
          "UPDATE users SET name=?,phone=?,favorite_club=? WHERE id=?",
        ).run(
          body.name.trim(),
          typeof body.phone === "string" ? body.phone.slice(0, 30) : "",
          body.favoriteClub,
          user.id,
        );
        return json(200, {
          user: publicUser(
            db.prepare("SELECT * FROM users WHERE id=?").get(user.id),
          ),
        });
      }
      if (url.pathname === "/api/password" && req.method === "POST") {
        const body = await readBody(req);
        validPassword(body.password);
        if (
          typeof body.current !== "string" ||
          body.current.length > 128 ||
          !(await verify(body.current, user.password_hash))
        )
          throw fail(400, "A senha atual está incorreta.");
        db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(
          await hashPassword(body.password),
          user.id,
        );
        db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
        setSession(user.id);
        return json(200, { ok: true });
      }
      if (url.pathname === "/api/scenario" && req.method === "PUT") {
        let state;
        try {
          state = parseState(await readBody(req));
        } catch (e) {
          throw fail(400, e.message);
        }
        db.prepare("UPDATE users SET scenario=? WHERE id=?").run(
          JSON.stringify(state),
          user.id,
        );
        return json(200, { ok: true });
      }
      throw fail(404, "Rota não encontrada.");
    } catch (error) {
      if (!res.headersSent)
        json(error.status ?? 500, {
          error: error.status
            ? error.message
            : "Não foi possível concluir. Tente novamente.",
        });
      else res.end();
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.API_PORT ?? 5174);
  createApp().listen(port, process.env.HOST ?? "127.0.0.1", () =>
    console.log(`API Mercado em Campo: http://127.0.0.1:${port}`),
  );
}
