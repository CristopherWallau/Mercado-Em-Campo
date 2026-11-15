import { useState } from "react";
import type { FormEvent } from "react";
import {
  Bell,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Globe,
  Heart,
  LockKeyhole,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { api } from "./auth";
import type { User } from "./auth";
import { clubs } from "./data";
import { ClubBadge, Dialog } from "./ui";

export type Preferences = { dark: boolean; prioritizeTeam: boolean };
export function Settings({
  user,
  updateUser,
  logout,
  preferences,
  setPreferences,
  help,
  exportData,
}: {
  user: User;
  updateUser: (u: User) => void;
  logout: () => void;
  preferences: Preferences;
  setPreferences: (v: Preferences) => void;
  help: () => void;
  exportData: () => void;
}) {
  const [modal, setModal] = useState<"profile" | "password" | "privacy" | null>(
    null,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const club = clubs.find((c) => c.id === user.favoriteClub) ?? clubs[0];
  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    const next = {
      ...user,
      name: String(data.get("name")).trim(),
      phone: String(data.get("phone")),
      favoriteClub: String(data.get("favoriteClub")),
    };
    if (!next.name) {
      setBusy(false);
      return setError("Informe seu nome.");
    }
    try {
      if (user.id === "guest") updateUser(next);
      else
        updateUser((await api<{ user: User }>("/profile", "PATCH", next)).user);
      setModal(null);
      setMessage(
        "Perfil atualizado. Suas notícias já consideram o time escolhido.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    if (data.get("password") !== data.get("confirm")) {
      setBusy(false);
      return setError("As novas senhas não coincidem.");
    }
    try {
      await api("/password", "POST", {
        current: data.get("current"),
        password: data.get("password"),
      });
      setModal(null);
      setMessage("Senha alterada. As outras sessões foram encerradas.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function open(next: typeof modal) {
    setError("");
    setMessage("");
    setModal(next);
  }
  return (
    <div className="settings-page">
      {message && (
        <p className="success-message" role="status">
          <Check size={17} />
          {message}
        </p>
      )}
      <button className="account-settings-card" onClick={() => open("profile")}>
        <span className="settings-icon">
          <UserRound size={26} />
        </span>
        <span>
          <strong>Minha conta</strong>
          <small>
            {user.name} ·{" "}
            {user.id === "guest" ? "Visitante neste navegador" : user.email}
          </small>
        </span>
        <ChevronRight size={20} />
      </button>
      <div className="settings-grid">
        <section>
          <h2 className="settings-section-label">PREFERÊNCIAS</h2>
          <div className="settings-card">
            <button className="settings-row" onClick={() => open("profile")}>
              <Heart size={19} />
              <span>
                <strong>Time do coração</strong>
                <small>Personaliza as notícias do seu time.</small>
              </span>
              <ClubBadge id={user.favoriteClub} />
              <b>{club.name}</b>
              <ChevronRight size={17} />
            </button>
            <div className="settings-row">
              <Globe size={19} />
              <span>
                <strong>Idioma</strong>
              </span>
              <small>Português (Brasil)</small>
            </div>
            <div className="settings-row">
              <Moon size={19} />
              <span>
                <strong>Aparência</strong>
                <small>Escolha como você prefere analisar.</small>
              </span>
              <div className="theme-toggle">
                <button
                  className={!preferences.dark ? "active" : ""}
                  onClick={() =>
                    setPreferences({ ...preferences, dark: false })
                  }
                  aria-label="Usar tema claro"
                  aria-pressed={!preferences.dark}
                >
                  <Sun size={16} />
                </button>
                <button
                  className={preferences.dark ? "active" : ""}
                  onClick={() => setPreferences({ ...preferences, dark: true })}
                  aria-label="Usar tema escuro"
                  aria-pressed={preferences.dark}
                >
                  <Moon size={16} />
                </button>
              </div>
            </div>
          </div>
          <h2 className="settings-section-label">CONTEÚDO</h2>
          <div className="settings-card">
            <div className="settings-row">
              <Bell size={19} />
              <span>
                <strong>Priorizar notícias do meu time</strong>
                <small>Abre o feed no filtro “Meu time”.</small>
              </span>
              <button
                role="switch"
                aria-checked={preferences.prioritizeTeam}
                aria-label="Priorizar notícias do meu time"
                className={`toggle ${preferences.prioritizeTeam ? "on" : ""}`}
                onClick={() =>
                  setPreferences({
                    ...preferences,
                    prioritizeTeam: !preferences.prioritizeTeam,
                  })
                }
              >
                <span />
              </button>
            </div>
          </div>
        </section>
        <section>
          <h2 className="settings-section-label">CONTA E SUPORTE</h2>
          <div className="settings-card">
            {user.id !== "guest" && (
              <button className="settings-row" onClick={() => open("password")}>
                <LockKeyhole size={19} />
                <span>
                  <strong>Alterar senha</strong>
                </span>
                <ChevronRight size={17} />
              </button>
            )}
            <button className="settings-row" onClick={() => open("privacy")}>
              <ShieldCheck size={19} />
              <span>
                <strong>Privacidade e dados</strong>
              </span>
              <ChevronRight size={17} />
            </button>
            <button className="settings-row" onClick={exportData}>
              <Download size={19} />
              <span>
                <strong>Exportar minha simulação</strong>
              </span>
              <ChevronRight size={17} />
            </button>
            <button className="settings-row" onClick={help}>
              <CircleHelp size={19} />
              <span>
                <strong>Ajuda e metodologia</strong>
              </span>
              <ChevronRight size={17} />
            </button>
          </div>
          <button className="logout-button" onClick={logout}>
            <LogOut size={18} />
            {user.id === "guest" ? "Sair do modo convidado" : "Sair da conta"}
          </button>
          <p className="data-footnote">
            Mercado em Campo · versão 0.2
            <br />
            Feito para enxergar além do preço.
          </p>
        </section>
      </div>
      {modal === "profile" && (
        <Dialog title="Minha conta e meu time" close={() => setModal(null)}>
          <form className="settings-form" onSubmit={saveProfile}>
            <label>
              Seu nome
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={user.name}
              />
            </label>
            {user.id !== "guest" && (
              <label>
                E-mail
                <input value={user.email} disabled readOnly />
              </label>
            )}
            <label>
              Telefone <span>opcional</span>
              <input
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={user.phone}
              />
            </label>
            <label>
              Time do coração
              <select
                name="favoriteClub"
                aria-label="Time do coração"
                defaultValue={user.favoriteClub}
              >
                {clubs
                  .filter((c) => c.id !== "demo")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <p className="form-note">
              O time do coração personaliza as notícias. Você pode analisar
              outro elenco sem perder sua simulação.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button primary full"
              disabled={busy}
              type="submit"
            >
              {busy ? "Salvando…" : "Salvar perfil"}
            </button>
          </form>
        </Dialog>
      )}
      {modal === "password" && (
        <Dialog title="Alterar minha senha" close={() => setModal(null)}>
          <form className="settings-form" onSubmit={savePassword}>
            <label>
              Senha atual
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <label>
              Nova senha
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
              />
            </label>
            <label>
              Confirme a nova senha
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="button primary full"
              disabled={busy}
            >
              {busy ? "Atualizando…" : "Atualizar senha"}
            </button>
          </form>
        </Dialog>
      )}
      {modal === "privacy" && (
        <Dialog title="Seus dados neste protótipo" close={() => setModal(null)}>
          <div className="help-content">
            <p>
              Seu perfil, senha protegida por hash e simulação da conta ficam no
              banco SQLite deste servidor local. O e-mail identifica a conta;
              não enviamos mensagens nem verificamos sua caixa de entrada.
            </p>
            <p>
              No modo convidado, o perfil fica na sessão do navegador e a
              simulação no armazenamento local. O app não usa CPF nem
              rastreadores.
            </p>
            <p>
              Notícias abrem as páginas oficiais dos clubes. Seus cenários podem
              ser exportados em JSON; senhas e dados da conta não fazem parte
              dessa exportação.
            </p>
            <p>
              O protótipo não oferece login por redes sociais, recuperação de
              senha por e-mail ou colaboração simultânea. Não está publicado na
              internet.
            </p>
          </div>
        </Dialog>
      )}
    </div>
  );
}
