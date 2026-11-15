import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { clubs } from "./data";
import { Brand, ClubBadge } from "./ui";
import type { AppState } from "./domain";

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  favoriteClub: string;
};
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      "O servidor não respondeu. Você pode entrar como convidado e continuar localmente.",
    );
  }
  if (!response.ok) throw new Error(data.error ?? "Não foi possível concluir.");
  return data;
}
export function AuthScreen({
  enter,
  error: initialError = "",
}: {
  enter: (user: User, scenario?: AppState | null) => void;
  error?: string;
}) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [club, setClub] = useState("inter");
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const data = new FormData(event.currentTarget);
    try {
      const result = await api<{ user: User; scenario: AppState | null }>(
        register ? "/auth/register" : "/auth/login",
        "POST",
        {
          email: data.get("email"),
          password: data.get("password"),
          name: data.get("name"),
          phone: data.get("phone"),
          favoriteClub: club,
          remember: data.get("remember") === "on",
        },
      );
      enter(result.user, result.scenario);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao entrar.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Brand />
        <div className="auth-story-content">
          <span className="eyebrow">FUTEBOL É VISÃO. MERCADO TAMBÉM.</span>
          <h1>
            O seu time.
            <br />A sua análise.
            <br />
            <em>A próxima jogada.</em>
          </h1>
          <p>
            Monte a escalação, descubra oportunidades e dê aos jogadores o valor
            que faz sentido para você.
          </p>
          <div className="auth-mini-pitch" aria-hidden="true">
            <span />
            <i className="mini-p1">9</i>
            <i className="mini-p2">7</i>
            <i className="mini-p3">10</i>
            <i className="mini-p4">11</i>
            <i className="mini-p5">5</i>
          </div>
        </div>
        <span className="auth-caption">
          Uma visão própria do jogo, dentro e fora de campo.
        </span>
      </aside>
      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form-wrap">
          <div className="auth-switch">
            <button
              className={!register ? "active" : ""}
              onClick={() => {
                setRegister(false);
                setError("");
              }}
            >
              Entrar
            </button>
            <button
              className={register ? "active" : ""}
              onClick={() => {
                setRegister(true);
                setError("");
              }}
            >
              Criar conta
            </button>
          </div>
          <span className="eyebrow">BEM-VINDO AO SEU VESTIÁRIO</span>
          <h2>
            {register ? "O jogo começa com você." : "Bom ter você de volta."}
          </h2>
          <p className="auth-intro">
            {register
              ? "Crie seu perfil e escolha o time que move sua paixão."
              : "Entre para continuar construindo sua visão do mercado."}
          </p>
          <form
            onSubmit={submit}
            className="auth-form"
            key={register ? "register" : "login"}
          >
            {register && (
              <label>
                Seu nome
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                  placeholder="Como podemos chamar você?"
                />
              </label>
            )}
            <label>
              E-mail
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="voce@exemplo.com"
              />
            </label>
            {register && (
              <label>
                Telefone <span>opcional</span>
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={30}
                  placeholder="(51) 99999-9999"
                />
              </label>
            )}
            <label>
              Senha
              <div className="password-field">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder={
                    register ? "Pelo menos 8 caracteres" : "Sua senha"
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? (
                    <EyeOff size={18} />
                  ) : (
                    <img src="/figma/login-eye.svg" alt="" />
                  )}
                </button>
              </div>
            </label>
            {!register && (
              <label className="checkbox-label">
                <input type="checkbox" name="remember" defaultChecked />
                Lembrar de mim
              </label>
            )}
            <fieldset className="club-picker">
              <legend>
                {register
                  ? "Seu time do coração"
                  : "Escolha um time para explorar como convidado"}
              </legend>
              {clubs
                .filter((c) => c.id !== "demo")
                .map((c) => (
                  <label key={c.id} className={club === c.id ? "picked" : ""}>
                    <input
                      type="radio"
                      name="favoriteClub"
                      value={c.id}
                      checked={club === c.id}
                      onChange={() => setClub(c.id)}
                    />
                    <ClubBadge id={c.id} />
                    <span>{c.name}</span>
                  </label>
                ))}
            </fieldset>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="button primary full"
              disabled={pending}
            >
              {pending
                ? "Aguarde…"
                : register
                  ? "Criar minha conta"
                  : "Entrar na minha conta"}
              <ArrowRight size={17} />
            </button>
          </form>
          <div className="auth-divider">
            <span>ou conheça o app primeiro</span>
          </div>
          <button
            className="button guest-button full"
            onClick={() =>
              enter({
                id: "guest",
                name: "Convidado",
                email: "",
                phone: "",
                favoriteClub: club,
              })
            }
          >
            Entrar como convidado
            <ArrowRight size={17} />
          </button>
          <div className="auth-security">
            <ShieldCheck size={16} />
            <span>Sua conta e suas análises ficam neste servidor local.</span>
          </div>
          <p className="auth-footnote">
            <LockKeyhole size={12} />
            Projeto acadêmico · Versão de apresentação
          </p>
        </div>
      </main>
    </div>
  );
}
