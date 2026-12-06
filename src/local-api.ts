/**
 * Versão estática (GitHub Pages): não há servidor, então contas e cenários
 * ficam no navegador de cada testador. Implementa as mesmas rotas de
 * server/app.mjs para que o resto do app não precise mudar.
 * Serve para testes de usabilidade; não é um armazenamento seguro.
 */
import type { AppState } from "./domain";
import { parseState } from "./domain";
import { clubs } from "./data";

type LocalUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  favoriteClub: string;
  salt: string;
  hash: string;
  scenario: AppState | null;
};
const USERS = "mec:local-users";
const SESSION = "mec:local-session";
const fail = (message: string) => {
  throw new Error(message);
};
const readUsers = (): LocalUser[] => {
  try {
    const list = JSON.parse(localStorage.getItem(USERS) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const writeUsers = (users: LocalUser[]) =>
  localStorage.setItem(USERS, JSON.stringify(users));
const sessionId = () =>
  sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
const publicUser = (u: LocalUser) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  favoriteClub: u.favoriteClub,
});
const hex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: new TextEncoder().encode(salt),
      iterations: 120000,
    },
    key,
    256,
  );
  return hex(bits);
}
const validPassword = (p: unknown) => {
  if (typeof p !== "string" || p.length < 8 || p.length > 128)
    fail("A senha precisa ter pelo menos 8 caracteres.");
};
const allowedClubs = clubs.filter((c) => c.id !== "demo").map((c) => c.id);

export async function localApi(
  path: string,
  method: string,
  input?: unknown,
): Promise<unknown> {
  const body = (input ?? {}) as Record<string, unknown>;
  const users = readUsers();
  const current = users.find((u) => u.id === sessionId());
  if (path === "/auth/me")
    return {
      user: current ? publicUser(current) : null,
      scenario: current?.scenario ?? null,
    };
  if (path === "/auth/register" || path === "/auth/login") {
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail("Informe um e-mail válido.");
    validPassword(body.password);
    let user = users.find((u) => u.email === email);
    if (path === "/auth/register") {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.length > 100 ||
        !allowedClubs.includes(body.favoriteClub as string)
      )
        fail("Informe seu nome e escolha seu time do coração.");
      if (user)
        fail("Já existe uma conta com este e-mail neste navegador. Entre com sua senha.");
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      user = {
        id: crypto.randomUUID(),
        name: (body.name as string).trim(),
        email,
        phone: typeof body.phone === "string" ? body.phone.slice(0, 30) : "",
        favoriteClub: body.favoriteClub as string,
        salt,
        hash: await derive(body.password as string, salt),
        scenario: null,
      };
      writeUsers([...users, user]);
    } else if (
      !user ||
      (await derive(body.password as string, user.salt)) !== user.hash
    )
      fail("E-mail ou senha incorretos.");
    sessionStorage.removeItem(SESSION);
    localStorage.removeItem(SESSION);
    (body.remember === false ? sessionStorage : localStorage).setItem(
      SESSION,
      user!.id,
    );
    return { user: publicUser(user!), scenario: user!.scenario };
  }
  if (path === "/auth/logout") {
    sessionStorage.removeItem(SESSION);
    localStorage.removeItem(SESSION);
    return { ok: true };
  }
  if (!current) fail("Entre na sua conta para continuar.");
  const save = (next: LocalUser) =>
    writeUsers(users.map((u) => (u.id === next.id ? next : u)));
  if (path === "/profile" && method === "PATCH") {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.length > 100 ||
      !allowedClubs.includes(body.favoriteClub as string)
    )
      fail("Confira seu nome e time.");
    const next = {
      ...current!,
      name: (body.name as string).trim(),
      phone: typeof body.phone === "string" ? body.phone.slice(0, 30) : "",
      favoriteClub: body.favoriteClub as string,
    };
    save(next);
    return { user: publicUser(next) };
  }
  if (path === "/password" && method === "POST") {
    validPassword(body.password);
    if (
      typeof body.current !== "string" ||
      (await derive(body.current, current!.salt)) !== current!.hash
    )
      fail("A senha atual está incorreta.");
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    save({
      ...current!,
      salt,
      hash: await derive(body.password as string, salt),
    });
    return { ok: true };
  }
  if (path === "/scenario" && method === "PUT") {
    save({ ...current!, scenario: parseState(input) });
    return { ok: true };
  }
  return fail("Recurso indisponível na versão de teste.");
}
