import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Download,
  ExternalLink,
  Heart,
  LayoutDashboard,
  Menu,
  Move,
  Newspaper,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clubs, players, positionNames } from "./data";
import type { Player, Position } from "./data";
import {
  acquisitionCost,
  arrangeFormation,
  clearLineup,
  currentPlayers,
  eligibility,
  findPlayer,
  foreignCount,
  initialState,
  ownValue,
  parseState,
  playerScore,
  recommendations,
  STORAGE_KEY,
  swapSlots,
  transferPlayer,
} from "./domain";
import type { AppState } from "./domain";
import { compatible, formations, getSlots } from "./formations";
import type { Formation } from "./formations";
import { api, AuthScreen } from "./auth";
import type { User } from "./auth";
import { News } from "./News";
import { Settings } from "./Settings";
import type { Preferences } from "./Settings";
import {
  Avatar,
  Brand,
  ClubBadge,
  dateText,
  Dialog,
  EvaluationForm,
  money,
  scoreText,
} from "./ui";

type View = "overview" | "market" | "evaluations" | "news" | "settings";
type Modal =
  | { type: "evaluation"; player: Player; source?: string }
  | { type: "swap"; player: Player }
  | { type: "rules" | "help" | "reset" }
  | { type: "import"; data: AppState }
  | { type: "club"; clubId: string };
const localKey = (user: User) => `${STORAGE_KEY}:${user.id}`;
function loadLocal(user: User): AppState {
  try {
    const raw = localStorage.getItem(localKey(user));
    if (raw) return parseState(JSON.parse(raw));
  } catch {
    /* The stored copy is retained until a new scenario is saved. */
  }
  return initialState(user.favoriteClub);
}
function loadPreferences(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem("mec:preferences") ?? "{}");
    return {
      dark: p.dark === true,
      prioritizeTeam: p.prioritizeTeam !== false,
    };
  } catch {
    return { dark: false, prioritizeTeam: true };
  }
}
function PitchLines() {
  return (
    <svg
      className="pitch-lines"
      viewBox="0 0 720 1090"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="2.4">
        <rect x="20" y="20" width="680" height="1050" rx="2" />
        <path d="M20 545H700" />
        <circle cx="360" cy="545" r="91.5" />
        <circle cx="360" cy="545" r="2.5" fill="currentColor" />
        <path d="M158.4 20V185H561.6V20M268.4 20V75H451.6V20M158.4 1070V905H561.6V1070M268.4 1070V1015H451.6V1070" />
        <path d="M287 185A91.5 91.5 0 0 0 433 185M287 905A91.5 91.5 0 0 1 433 905" />
        <circle cx="360" cy="130" r="2.5" fill="currentColor" />
        <circle cx="360" cy="960" r="2.5" fill="currentColor" />
        <path d="M20 32A12 12 0 0 0 32 20M688 20A12 12 0 0 0 700 32M20 1058A12 12 0 0 1 32 1070M688 1070A12 12 0 0 1 700 1058" />
      </g>
      <g stroke="currentColor" strokeWidth="2" opacity=".75">
        <path d="M323.4 20V7H396.6V20M323.4 1070V1083H396.6V1070" />
      </g>
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [state, setState] = useState<AppState>(() => initialState("inter"));
  const [view, setView] = useState<View>("overview");
  const [selectedSlot, setSelectedSlot] = useState("st");
  const [mobilePanel, setMobilePanel] = useState("pitch");
  const [moveFrom, setMoveFrom] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  const [warning, setWarning] = useState("");
  const [saveStatus, setSaveStatus] = useState("Salvo localmente");
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState<Position | "">("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [preferences, setPreferences] = useState(loadPreferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const [legacyScenario] = useState<AppState | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? parseState(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  });
  function enter(next: User, scenario?: AppState | null) {
    let nextState;
    try {
      nextState = scenario ? parseState(scenario) : loadLocal(next);
    } catch {
      nextState = loadLocal(next);
      setWarning(
        "O cenário remoto não pôde ser recuperado. Uma cópia local foi aberta.",
      );
    }
    setState(nextState);
    setUser(next);
    setView("overview");
    setSelectedSlot("st");
    setLoading(false);
    if (next.id === "guest") {
      try {
        sessionStorage.setItem("mec:guest", JSON.stringify(next));
      } catch {
        /* Session remains in memory. */
      }
    } else {
      try {
        sessionStorage.removeItem("mec:guest");
      } catch {
        /* No local session. */
      }
    }
  }
  useEffect(() => {
    let active = true;
    api<{ user: User | null; scenario: AppState | null }>("/auth/me")
      .then((result) => {
        if (!active) return;
        if (result.user) enter(result.user, result.scenario);
        else {
          let guest = null;
          try {
            guest = JSON.parse(sessionStorage.getItem("mec:guest") ?? "null");
          } catch {
            /* Show login. */
          }
          if (
            guest?.id === "guest" &&
            clubs.some((c) => c.id === guest.favoriteClub)
          )
            enter(guest);
          else setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
          setAuthError(
            "O servidor de contas está indisponível. A entrada como convidado continua funcionando.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!user || loading) return;
    try {
      localStorage.setItem(localKey(user), JSON.stringify(state));
      setSaveStatus(
        user.id === "guest" ? "Salvo neste navegador" : "Salvando…",
      );
    } catch {
      setWarning(
        "Não foi possível salvar no navegador. Exporte uma cópia para preservar sua simulação.",
      );
    }
    if (user.id === "guest") return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      fetch("/api/scenario", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
        signal: controller.signal,
      })
        .then((r) => {
          if (!r.ok) throw Error();
          setSaveStatus("Salvo na sua conta");
        })
        .catch((e) => {
          if (e.name !== "AbortError")
            setSaveStatus("Cópia local · sem conexão");
        });
    }, 550);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [state, user, loading]);
  useEffect(() => {
    try {
      localStorage.setItem("mec:preferences", JSON.stringify(preferences));
    } catch {
      /* Keep the current appearance. */
    }
    document.documentElement.dataset.theme = preferences.dark
      ? "dark"
      : "light";
  }, [preferences]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 5500);
    return () => clearTimeout(timeout);
  }, [toast]);
  async function logout() {
    if (!user) return;
    try {
      if (user.id !== "guest") {
        await api("/scenario", "PUT", state);
        await api("/auth/logout", "POST");
      }
      sessionStorage.removeItem("mec:guest");
      setUser(null);
      setModal(null);
      setMenuOpen(false);
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  function updateUser(next: User) {
    setUser(next);
    if (next.id === "guest")
      try {
        sessionStorage.setItem("mec:guest", JSON.stringify(next));
      } catch {
        /* In-memory profile. */
      }
  }
  function navigate(next: View) {
    setView(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function run(change: (s: AppState) => AppState, message: string) {
    try {
      setState(change(state));
      setToast(message);
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  function exportData(value = state) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "mercado-em-campo-simulacao.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Simulação exportada.");
  }
  async function importData(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw Error("Escolha um JSON de até 1 MB.");
      setModal({
        type: "import",
        data: parseState(JSON.parse(await file.text())),
      });
    } catch (e) {
      setToast(
        e instanceof SyntaxError
          ? "O arquivo não contém um JSON válido."
          : (e as Error).message,
      );
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }
  function favorite(id: string) {
    setState((s) => ({
      ...s,
      favorites: s.favorites.includes(id)
        ? s.favorites.filter((p) => p !== id)
        : [...s.favorites, id],
    }));
  }
  const club = clubs.find((c) => c.id === state.clubId) ?? clubs[0];
  const selected = state.lineup[selectedSlot]
    ? findPlayer(state.lineup[selectedSlot])
    : null;
  const active = currentPlayers(state);
  const foreigners = foreignCount(state);
  const positions = getSlots(state.formation);
  const selectedPosition = positions.find(
    (s) => s.id === selectedSlot,
  )!.position;
  const ranked = recommendations(state, selectedSlot);
  const eligible = ranked.filter((r) => !r.reasons.length);
  const blocked = ranked.filter((r) => r.reasons.length);
  const bench = state.squadIds
    .filter((id) => !Object.values(state.lineup).includes(id))
    .map(findPlayer)
    .sort(
      (a, b) =>
        Number(
          !compatible(
            a,
            positions.find((s) => s.id === selectedSlot)!,
          ),
        ) -
        Number(
          !compatible(
            b,
            positions.find((s) => s.id === selectedSlot)!,
          ),
        ),
    );
  const score = active.length
    ? active.reduce((n, p) => n + playerScore(p, state), 0) / active.length
    : 0;
  const evaluations = Object.entries(state.evaluations).filter(
    ([id]) => !!findPlayer(id).real === (state.clubId !== "demo"),
  );
  const nav: { id: View; label: string; icon: LucideIcon }[] = [
    { id: "overview", label: "Escalação", icon: LayoutDashboard },
    { id: "market", label: "Mercado", icon: ArrowLeftRight },
    { id: "news", label: "Notícias", icon: Newspaper },
    { id: "evaluations", label: "Avaliações", icon: ClipboardList },
    { id: "settings", label: "Configurações", icon: Settings2 },
  ];
  const headings: Record<View, [string, string]> = {
    overview: [
      "O próximo capítulo é seu.",
      "Monte o time, explore o mercado e dê voz à sua análise.",
    ],
    market: [
      "Seu próximo reforço está no radar.",
      "Compare opções, acompanhe valores e encontre espaço para evoluir.",
    ],
    news: [
      "O jogo também acontece fora de campo.",
      "Informação com fonte, contexto para a sua opinião.",
    ],
    evaluations: [
      "O mercado tem um preço. Você tem uma visão.",
      "Seu caderno de análises, argumentos e oportunidades.",
    ],
    settings: [
      "Do seu jeito. Do seu time.",
      "Suas preferências, sua conta e sua experiência em campo.",
    ],
  };
  const filtered = players
    .filter(
      (p) =>
        !!p.real === (state.clubId !== "demo") &&
        (!search ||
          `${p.name} ${p.club} ${p.nationality}`
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .includes(
              search
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase(),
            )) &&
        (!position || p.position === position) &&
        (!onlyFavorites || state.favorites.includes(p.id)) &&
        (!onlyEligible ||
          (p.id !== selected?.id &&
            !eligibility(state, selectedSlot, p).length)),
    )
    .sort((a, b) => playerScore(b, state) - playerScore(a, state));
  function chooseSlot(id: string) {
    if (moveFrom) {
      try {
        setState(swapSlots(state, moveFrom, id));
        setMoveFrom(null);
        setToast("Posições atualizadas sem custo.");
      } catch (e) {
        setToast((e as Error).message);
      }
      return;
    }
    setSelectedSlot(id);
    if (window.matchMedia("(max-width: 1000px)").matches)
      setMobilePanel("podium");
  }
  if (loading)
    return (
      <div className="loading-screen">
        <Brand />
        <p>Preparando seu vestiário…</p>
      </div>
    );
  if (!user) return <AuthScreen enter={enter} error={authError} />;

  return (
    <div
      className="app-shell"
      style={{ "--club": club.color } as CSSProperties}
    >
      {menuOpen && (
        <button
          className="nav-scrim"
          aria-label="Fechar navegação"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <button
          className="brand-button"
          onClick={() => navigate("overview")}
          aria-label="Mercado em Campo, início"
        >
          <Brand />
        </button>
        <div className="workspace-label">SEU CENTRO DE ANÁLISE</div>
        <nav aria-label="Navegação principal">
          {nav.map((item) => (
            <button
              className={`nav-item ${view === item.id ? "active" : ""}`}
              key={item.id}
              aria-current={view === item.id ? "page" : undefined}
              aria-label={item.label}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={20} />
              <span>{item.label}</span>
              {item.id === "evaluations" && <small>{evaluations.length}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="workspace-label">SUA SIMULAÇÃO</div>
        <button className="nav-item" onClick={() => exportData()}>
          <Download size={18} />
          Exportar cenário
        </button>
        <button className="nav-item" onClick={() => importRef.current?.click()}>
          <Upload size={18} />
          Importar cenário
        </button>
        {legacyScenario && (
          <button
            className="nav-item"
            onClick={() => setModal({ type: "import", data: legacyScenario })}
          >
            <RotateCcw size={18} />
            Recuperar versão anterior
          </button>
        )}
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          aria-label="Importar simulação JSON"
          onChange={(e) => void importData(e.target.files?.[0])}
        />
        <div className="sidebar-bottom">
          <div className="insight-card">
            <Sparkles size={23} />
            <h3>
              O melhor reforço começa
              <br />
              com uma boa análise.
            </h3>
            <p>
              Seu olhar vai além dos números.
              <br />
              Registre o que faz a diferença.
            </p>
            <button onClick={() => navigate("evaluations")}>
              Abrir meu caderno
              <ArrowUpRight size={15} />
            </button>
          </div>
          <button
            className="help-link"
            onClick={() => setModal({ type: "help" })}
          >
            <CircleHelp size={17} />
            Como funciona
          </button>
          <button className="user-profile" onClick={() => navigate("settings")}>
            <span className="user-avatar">
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>
                <Heart size={10} />
                {clubs.find((c) => c.id === user.favoriteClub)?.name}
              </small>
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Abrir navegação"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={23} />
          </button>
          <div className="breadcrumb">
            Meu workspace<span>/</span>
            <strong>{nav.find((n) => n.id === view)?.label}</strong>
          </div>
          <div className="topbar-right">
            <span className="save-status">
              <i />
              {saveStatus}
            </span>
            <button
              className="icon-button"
              aria-label="Ajuda e metodologia"
              onClick={() => setModal({ type: "help" })}
            >
              <CircleHelp size={19} />
            </button>
            <button
              className="topbar-avatar"
              onClick={() => navigate("settings")}
              aria-label="Abrir minha conta"
            >
              {user.name.slice(0, 2).toUpperCase()}
            </button>
          </div>
        </header>
        <main>
          {warning && (
            <div className="warning" role="alert">
              {warning}
              <button
                className="icon-button"
                aria-label="Dispensar aviso"
                onClick={() => setWarning("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <span className="eyebrow">
                {view === "news"
                  ? "RADAR DE NOTÍCIAS"
                  : view === "settings"
                    ? "CONFIGURAÇÕES"
                    : "INTELIGÊNCIA DE ELENCO"}
              </span>
              <h1>{headings[view][0]}</h1>
              <p>{headings[view][1]}</p>
            </div>
            {["overview", "market"].includes(view) && (
              <button
                className="button secondary"
                onClick={() => setModal({ type: "rules" })}
              >
                <SlidersHorizontal size={17} />
                Ajustar cenário
              </button>
            )}
          </div>

          {["overview", "market"].includes(view) && (
            <>
              <div className="team-strip">
                <div className="team-identity">
                  <ClubBadge id={state.clubId} />
                  <div>
                    <span className="eyebrow">ELENCO EM ANÁLISE</span>
                    <select
                      aria-label="Elenco em análise"
                      value={state.clubId}
                      onChange={(e) =>
                        setModal({ type: "club", clubId: e.target.value })
                      }
                    >
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <span className="data-badge">
                  <ShieldCheck size={14} />
                  {state.clubId === "demo"
                    ? "Base fictícia"
                    : "Atletas reais · valores simulados"}
                </span>
              </div>
              <section className="metrics" aria-label="Indicadores do elenco">
                <Metric
                  icon={Wallet}
                  label="Orçamento disponível"
                  value={money(state.budget)}
                  detail="Saldo simulado para contratações"
                  green
                />
                <Metric
                  icon={Users}
                  label="Estrangeiros escalados"
                  value={`${foreigners.toString().padStart(2, "0")} / ${state.foreignLimit.toString().padStart(2, "0")}`}
                  detail={
                    foreigners >= state.foreignLimit
                      ? "Limite do cenário atingido"
                      : `${state.foreignLimit - foreigners} vaga(s) disponível(is)`
                  }
                />
                <Metric
                  icon={Star}
                  label="Nota média do time"
                  value={scoreText(score)}
                  detail={`${active.length} de 11 atletas escalados`}
                />
                <Metric
                  icon={ArrowUpRight}
                  label="Valor atribuído ao time"
                  value={money(
                    active.reduce((n, p) => n + ownValue(p, state), 0),
                  )}
                  detail="Valores próprios + hipóteses da demo"
                />
              </section>
            </>
          )}

          {view === "overview" && (
            <>
              <div className="mobile-panel-tabs">
                <button
                  className={mobilePanel === "pitch" ? "active" : ""}
                  onClick={() => setMobilePanel("pitch")}
                >
                  <Users size={16} />
                  Meu time
                </button>
                <button
                  className={mobilePanel === "podium" ? "active" : ""}
                  onClick={() => setMobilePanel("podium")}
                >
                  <Trophy size={16} />
                  Pódio · {selectedPosition}
                </button>
              </div>
              <div className="dashboard-grid" data-mobile-panel={mobilePanel}>
                <section className="panel lineup-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">A PRÓXIMA JOGADA</span>
                      <h2>Seu time, sua estratégia.</h2>
                      <p>Toque em um atleta para analisar as possibilidades.</p>
                    </div>
                    <label className="formation-label">
                      <span className="visually-hidden">Formação tática</span>
                      <select
                        aria-label="Formação tática"
                        value={state.formation}
                        onChange={(e) => {
                          run(
                            (s) =>
                              arrangeFormation(s, e.target.value as Formation),
                            "Formação atualizada. Atletas incompatíveis voltaram ao banco.",
                          );
                          setMoveFrom(null);
                        }}
                      >
                        {formations.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="pitch">
                    <PitchLines />
                    <span className="pitch-caption">
                      {club.name.toUpperCase()}
                      <small>PLANO DE JOGO · {state.formation}</small>
                    </span>
                    {positions.map((slot) => {
                      const p = state.lineup[slot.id]
                        ? findPlayer(state.lineup[slot.id]!)
                        : null;
                      return (
                        <button
                          className={`pitch-player ${selectedSlot === slot.id ? "selected" : ""} ${moveFrom === slot.id ? "moving" : ""} ${!p ? "vacant" : ""}`}
                          key={slot.id}
                          style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                          onClick={() => chooseSlot(slot.id)}
                          aria-label={
                            p
                              ? `Selecionar ${p.name}, ${positionNames[slot.position]}`
                              : `Escalar ${positionNames[slot.position]}, vaga ${slot.id}`
                          }
                          aria-pressed={selectedSlot === slot.id}
                        >
                          <span className="player-token">
                            {p ? <Avatar player={p} /> : <Plus size={22} />}
                            <b className="jersey-number">
                              {p?.number || slot.position}
                            </b>
                            {p && (
                              <span className="pitch-score">
                                {scoreText(playerScore(p, state))}
                              </span>
                            )}
                          </span>
                          <strong>{p ? p.name : "Escalar"}</strong>
                          <span className="pitch-position">
                            {slot.position}
                            {p && p.country !== "BR" ? ` · ${p.country}` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pitch-footer">
                    <span>
                      <i className="legend-selected" />
                      Selecionado
                    </span>
                    <span>{active.length}/11 escalados</span>
                    <button
                      onClick={() => {
                        if (moveFrom) {
                          setMoveFrom(null);
                        } else {
                          run(
                            clearLineup,
                            "Todos os atletas voltaram ao banco.",
                          );
                        }
                      }}
                    >
                      {moveFrom ? "Cancelar movimento" : "Limpar escalação"}
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {moveFrom && (
                    <p className="move-instruction">
                      <Move size={16} />
                      Escolha uma posição compatível no campo.
                    </p>
                  )}
                  {active.length < 11 && (
                    <div className="fill-lineup">
                      <span>{11 - active.length} posição(ões) aberta(s)</span>
                      <button
                        onClick={() =>
                          run(
                            (s) => arrangeFormation(s, s.formation),
                            "Escalação completada com as opções viáveis do elenco.",
                          )
                        }
                      >
                        Completar com meu elenco
                        <Sparkles size={14} />
                      </button>
                    </div>
                  )}
                  <div className="bench-heading">
                    <h3>
                      <Users size={17} />
                      Banco de reservas<span>{bench.length}</span>
                    </h3>
                    <p>
                      Selecione uma posição no campo. Depois, escolha quem
                      entra.
                    </p>
                  </div>
                  <div className="bench-list">
                    {bench.map((p) => {
                      const reasons = eligibility(state, selectedSlot, p);
                      return (
                        <article className="bench-card" key={p.id}>
                          <button
                            className="bench-profile"
                            onClick={() =>
                              setModal({ type: "evaluation", player: p })
                            }
                          >
                            <Avatar player={p} />
                            <strong>{p.name}</strong>
                            <span>
                              {p.position} · {scoreText(playerScore(p, state))}
                            </span>
                          </button>
                          <button
                            className="bench-action"
                            disabled={!!reasons.length}
                            title={reasons.join(" · ")}
                            onClick={() =>
                              setModal({ type: "swap", player: p })
                            }
                          >
                            {reasons.length ? "Indisponível" : "Escalar"}
                            {!reasons.length && <ArrowRight size={12} />}
                          </button>
                          {reasons.length > 0 && <small>{reasons[0]}</small>}
                        </article>
                      );
                    })}
                    {!bench.length && (
                      <p className="bench-empty">
                        Os atletas que saírem do campo ficarão aqui.
                      </p>
                    )}
                  </div>
                </section>
                <section className="panel recommendations-panel">
                  <div className="podium-heading">
                    <button
                      className="icon-button back-to-pitch"
                      aria-label="Voltar ao campo"
                      onClick={() => setMobilePanel("pitch")}
                    >
                      <ArrowLeft size={19} />
                    </button>
                    <div>
                      <span className="eyebrow">ANÁLISE DE OPORTUNIDADES</span>
                      <h2>Pódio de substitutos</h2>
                    </div>
                    <Trophy size={24} />
                  </div>
                  <div className="selected-profile">
                    {selected ? (
                      <Avatar player={selected} />
                    ) : (
                      <span className="avatar">
                        <Plus size={19} />
                      </span>
                    )}
                    <div>
                      <span className="eyebrow">
                        {selectedPosition} ·{" "}
                        {selected ? "TITULAR SELECIONADO" : "POSIÇÃO ABERTA"}
                      </span>
                      <strong>
                        {selected?.name ?? positionNames[selectedPosition]}
                      </strong>
                      <small>
                        {selected
                          ? `${selected.club} · ${selected.age ?? "—"} anos na base`
                          : "Escolha uma opção do banco ou do mercado."}
                      </small>
                    </div>
                    {selected && (
                      <button
                        className="icon-button"
                        aria-label={`Avaliar ${selected.name}`}
                        onClick={() =>
                          setModal({ type: "evaluation", player: selected })
                        }
                      >
                        <ClipboardList size={20} />
                      </button>
                    )}
                  </div>
                  {selected && (
                    <div className="selected-actions">
                      <button
                        onClick={() => {
                          setMoveFrom(selectedSlot);
                          setMobilePanel("pitch");
                        }}
                      >
                        <Move size={14} />
                        Mover no campo
                      </button>
                      <button
                        onClick={() =>
                          run(
                            (s) => ({
                              ...s,
                              lineup: { ...s.lineup, [selectedSlot]: null },
                            }),
                            `${selected.name} voltou ao banco.`,
                          )
                        }
                      >
                        <ArrowDownLeft size={14} />
                        Voltar ao banco
                      </button>
                    </div>
                  )}
                  <div className="recommendation-summary">
                    <Sparkles size={18} />
                    <p>
                      {eligible[0]?.current ? (
                        <>
                          <strong>Manter é a melhor jogada.</strong> Nenhuma
                          opção viável supera a nota do titular.
                        </>
                      ) : eligible.length ? (
                        <>
                          <strong>Uma nova possibilidade para o time.</strong>{" "}
                          Compare as melhores opções para {selectedPosition}.
                        </>
                      ) : (
                        <>
                          <strong>Sem opções viáveis neste cenário.</strong>{" "}
                          Revise o orçamento e as vagas de estrangeiros.
                        </>
                      )}
                    </p>
                  </div>
                  <div
                    className="visual-podium"
                    aria-label="Três melhores opções viáveis"
                  >
                    {[1, 0, 2].map((i) => {
                      const r = eligible[i];
                      return r ? (
                        <div
                          className={`podium-place place-${i + 1}`}
                          key={r.player.id}
                        >
                          <Avatar player={r.player} />
                          <div className="podium-block">
                            <span className="rating-star">
                              <img src="/figma/rating-star.svg" alt="" />
                              <b>{scoreText(r.score)}</b>
                            </span>
                            <strong>{r.player.name}</strong>
                            <small>{i + 1}º LUGAR</small>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`podium-place place-${i + 1} podium-empty-place`}
                          key={i}
                        >
                          <span>
                            Sem opção
                            <br />
                            viável
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="podium-list">
                    {eligible.slice(0, 3).map((r, i) => (
                      <article
                        className={`candidate ${i === 0 ? "first" : ""}`}
                        key={r.player.id}
                      >
                        <div className="candidate-main">
                          <span className={`rank rank-${i + 1}`}>
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <Avatar player={r.player} />
                          <button
                            className="candidate-identity"
                            onClick={() =>
                              setModal({ type: "evaluation", player: r.player })
                            }
                          >
                            <h3>{r.player.name}</h3>
                            <span>
                              {r.current
                                ? "Titular atual"
                                : state.squadIds.includes(r.player.id)
                                  ? "Banco de reservas"
                                  : r.player.club}{" "}
                              · {r.player.country}
                            </span>
                          </button>
                          <span className="score">
                            {scoreText(r.score)}
                            <small>nota demo + equipe</small>
                          </span>
                        </div>
                        <div className="candidate-bottom">
                          <span>
                            <Wallet size={13} />
                            {r.current || !acquisitionCost(state, r.player)
                              ? "Sem custo adicional"
                              : money(acquisitionCost(state, r.player))}
                          </span>
                          {r.current ? (
                            <span className="current-tag">
                              {i === 0 ? "Manter titular" : "No seu time"}
                            </span>
                          ) : (
                            <button
                              onClick={() =>
                                setModal({ type: "swap", player: r.player })
                              }
                            >
                              {state.squadIds.includes(r.player.id)
                                ? "Escalar reserva"
                                : "Simular troca"}
                              <ArrowRight size={14} />
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                  <button
                    className="more-options"
                    onClick={() => {
                      setPosition(selectedPosition);
                      setSearch("");
                      setOnlyEligible(false);
                      navigate("market");
                    }}
                  >
                    Explorar todas as opções
                    <ArrowRight size={15} />
                  </button>
                  {!!blocked.length && (
                    <div className="blocked-list">
                      <span className="eyebrow">FORA DO CENÁRIO ATUAL</span>
                      {blocked.map((r) => (
                        <div className="blocked-player" key={r.player.id}>
                          <button
                            onClick={() =>
                              setModal({ type: "evaluation", player: r.player })
                            }
                          >
                            <strong>{r.player.name}</strong>
                            <small>
                              {money(acquisitionCost(state, r.player))} ·{" "}
                              {scoreText(r.score)} pts
                            </small>
                          </button>
                          <div>
                            {r.reasons.map((reason) => (
                              <span className="blocked-reason" key={reason}>
                                {reason}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    className="methodology"
                    onClick={() => setModal({ type: "help" })}
                  >
                    <CircleHelp size={15} />
                    Entenda a nota e os valores
                    <ArrowUpRight size={14} />
                  </button>
                </section>
              </div>
              <section className="opinion-banner">
                <div className="opinion-icon">
                  <ClipboardList size={28} />
                </div>
                <div>
                  <span className="eyebrow">SEU OLHAR FAZ A DIFERENÇA</span>
                  <h2>Quanto ele vale para você?</h2>
                  <p>
                    Registre sua nota, seu valor e os argumentos por trás da
                    análise.
                  </p>
                </div>
                <button
                  className="button dark"
                  onClick={() =>
                    selected
                      ? setModal({ type: "evaluation", player: selected })
                      : navigate("market")
                  }
                >
                  <Plus size={17} />
                  {selected ? "Criar avaliação" : "Escolher jogador"}
                </button>
              </section>
              {!!state.transfers.length && (
                <section className="panel history-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Movimentações da simulação</h2>
                      <p>
                        Trocas internas são gratuitas. Os atletas substituídos
                        ficam no banco.
                      </p>
                    </div>
                    <ArrowLeftRight size={20} />
                  </div>
                  {[...state.transfers]
                    .reverse()
                    .slice(0, 10)
                    .map((tr) => (
                      <div className="history-row" key={tr.id}>
                        <span className="history-date">{dateText(tr.at)}</span>
                        <span>
                          {tr.outId ? findPlayer(tr.outId).name : "Vaga aberta"}
                        </span>
                        <ArrowRight size={15} />
                        <span className="incoming">
                          {findPlayer(tr.inId).name}
                        </span>
                        <strong>
                          {tr.fee ? money(tr.fee) : "Troca interna"}
                        </strong>
                      </div>
                    ))}
                </section>
              )}
            </>
          )}

          {view === "market" && (
            <section className="panel market-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">RADAR DE TALENTOS</span>
                  <h2>Um mercado de possibilidades.</h2>
                  <p>
                    Substituição para {selected?.name ?? "vaga aberta"} ·{" "}
                    {selectedPosition}
                  </p>
                </div>
                <span className="count-badge">{filtered.length}</span>
              </div>
              <div className="market-filters">
                <label className="search-field">
                  <Search size={18} />
                  <input
                    type="search"
                    aria-label="Buscar jogadores"
                    placeholder="Buscar jogador, clube ou país…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filtrar por posição"
                  value={position}
                  onChange={(e) => setPosition(e.target.value as Position | "")}
                >
                  <option value="">Todas as posições</option>
                  {Object.entries(positionNames).map(([id, name]) => (
                    <option key={id} value={id}>
                      {id} · {name}
                    </option>
                  ))}
                </select>
                <button
                  className={`filter-button ${onlyFavorites ? "selected" : ""}`}
                  aria-pressed={onlyFavorites}
                  onClick={() => setOnlyFavorites(!onlyFavorites)}
                >
                  <Star size={16} />
                  Favoritos
                </button>
                <button
                  className={`filter-button ${onlyEligible ? "selected" : ""}`}
                  aria-pressed={onlyEligible}
                  onClick={() => setOnlyEligible(!onlyEligible)}
                >
                  <SlidersHorizontal size={16} />
                  Viáveis para {selectedPosition}
                </button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>JOGADOR</th>
                      <th>POS.</th>
                      <th>NOTA</th>
                      <th>CUSTO SIMULADO</th>
                      <th>NOSSO VALOR</th>
                      <th>SITUAÇÃO</th>
                      <th>
                        <span className="visually-hidden">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p) => {
                      const reasons = eligibility(state, selectedSlot, p);
                      const inLineup = Object.values(state.lineup).includes(
                        p.id,
                      );
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="table-player">
                              <button
                                className={`favorite ${state.favorites.includes(p.id) ? "saved" : ""}`}
                                onClick={() => favorite(p.id)}
                                aria-label={`${state.favorites.includes(p.id) ? "Remover" : "Adicionar"} ${p.name} ${state.favorites.includes(p.id) ? "dos" : "aos"} favoritos`}
                                aria-pressed={state.favorites.includes(p.id)}
                              >
                                <Star
                                  size={17}
                                  fill={
                                    state.favorites.includes(p.id)
                                      ? "currentColor"
                                      : "none"
                                  }
                                />
                              </button>
                              <Avatar player={p} />
                              <button
                                className="player-name"
                                onClick={() =>
                                  setModal({ type: "evaluation", player: p })
                                }
                              >
                                <strong>{p.name}</strong>
                                <small>
                                  {p.club} · {p.country} · {p.age ?? "—"} anos
                                </small>
                              </button>
                            </div>
                          </td>
                          <td data-label="POSIÇÃO">
                            <span className="position-tag">{p.position}</span>
                          </td>
                          <td data-label="NOTA DEMO">
                            <span className="table-score">
                              {scoreText(playerScore(p, state))}
                            </span>
                          </td>
                          <td data-label="CUSTO SIMULADO">
                            {state.squadIds.includes(p.id)
                              ? "No elenco"
                              : money(p.estimatedFee)}
                          </td>
                          <td data-label="NOSSO VALOR">
                            {state.evaluations[p.id] ? (
                              money(ownValue(p, state))
                            ) : (
                              <span className="muted">Não avaliado</span>
                            )}
                          </td>
                          <td data-label="SITUAÇÃO">
                            <span
                              className={
                                inLineup
                                  ? "tag"
                                  : reasons.length
                                    ? "table-reason"
                                    : "available-tag"
                              }
                            >
                              {inLineup
                                ? "Escalado"
                                : state.squadIds.includes(p.id)
                                  ? "Banco"
                                  : (reasons[0] ?? "Viável")}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                className="icon-button"
                                aria-label={`Avaliar ${p.name}`}
                                onClick={() =>
                                  setModal({ type: "evaluation", player: p })
                                }
                              >
                                <ClipboardList size={18} />
                              </button>
                              {!inLineup && !reasons.length && (
                                <button
                                  className="icon-button green"
                                  aria-label={`Simular troca por ${p.name}`}
                                  onClick={() =>
                                    setModal({ type: "swap", player: p })
                                  }
                                >
                                  <ArrowLeftRight size={18} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!filtered.length && (
                <div className="empty-state">
                  <Search size={30} />
                  <h3>Nenhum jogador encontrado.</h3>
                  <p>Ajuste a busca ou remova os filtros.</p>
                  <button
                    className="button secondary"
                    onClick={() => {
                      setSearch("");
                      setPosition("");
                      setOnlyFavorites(false);
                      setOnlyEligible(false);
                    }}
                  >
                    Limpar filtros
                  </button>
                </div>
              )}
              <div className="table-footer">
                <span>
                  {filtered.length} atleta(s) · Notas e custos iniciais são
                  hipóteses de simulação.
                </span>
                <button
                  onClick={() => {
                    setMobilePanel("pitch");
                    navigate("overview");
                  }}
                >
                  Escolher outra posição
                  <ArrowRight size={14} />
                </button>
              </div>
            </section>
          )}

          {view === "evaluations" && (
            <section className="evaluations-section">
              <div className="section-title">
                <div>
                  <h2>
                    Meu caderno de análises
                    <span className="count-badge">{evaluations.length}</span>
                  </h2>
                  <p>Uma opinião com contexto tem muito mais valor.</p>
                </div>
                <button
                  className="button primary"
                  onClick={() =>
                    selected
                      ? setModal({ type: "evaluation", player: selected })
                      : navigate("market")
                  }
                >
                  <Plus size={17} />
                  Nova avaliação
                </button>
              </div>
              {!evaluations.length ? (
                <div className="panel empty-state evaluation-empty">
                  <span className="empty-icon">
                    <ClipboardList size={34} />
                  </span>
                  <span className="eyebrow">
                    O MERCADO NÃO TEM A ÚLTIMA PALAVRA
                  </span>
                  <h2>A primeira análise é sua.</h2>
                  <p>
                    Atribua uma nota, defina seu valor e registre uma
                    justificativa. Você também pode usar uma notícia oficial
                    como referência.
                  </p>
                  <button
                    className="button primary"
                    onClick={() =>
                      selected
                        ? setModal({ type: "evaluation", player: selected })
                        : navigate("market")
                    }
                  >
                    Criar primeira avaliação
                    <Plus size={17} />
                  </button>
                </div>
              ) : (
                <div className="evaluation-grid">
                  {evaluations
                    .sort((a, b) =>
                      b[1].updatedAt.localeCompare(a[1].updatedAt),
                    )
                    .map(([id, ev]) => {
                      const p = findPlayer(id);
                      return (
                        <article className="panel evaluation-card" key={id}>
                          <div className="evaluation-card-heading">
                            <Avatar player={p} />
                            <div>
                              <h3>{p.name}</h3>
                              <small>
                                {p.position} · {p.club}
                              </small>
                            </div>
                            <button
                              className="icon-button"
                              aria-label={`Editar avaliação de ${p.name}`}
                              onClick={() =>
                                setModal({ type: "evaluation", player: p })
                              }
                            >
                              <Settings2 size={18} />
                            </button>
                          </div>
                          <div className="evaluation-values">
                            <div>
                              <span>NOSSA NOTA</span>
                              <strong>
                                {scoreText(ev.grade)}
                                <small>/10</small>
                              </strong>
                            </div>
                            <div>
                              <span>NOSSO VALOR</span>
                              <strong>{money(ev.marketValue)}</strong>
                            </div>
                          </div>
                          <p className="evaluation-note">{ev.note}</p>
                          {ev.source && (
                            <a
                              className="source-link"
                              href={ev.source}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Consultar fonte
                              <ExternalLink size={13} />
                            </a>
                          )}
                          <div className="evaluation-meta">
                            <span>Por {ev.author}</span>
                            <time dateTime={ev.updatedAt}>
                              {dateText(ev.updatedAt)}
                            </time>
                          </div>
                        </article>
                      );
                    })}
                </div>
              )}
            </section>
          )}
          {view === "news" && (
            <News
              accountId={user.id}
              key={`${user.id}:${preferences.prioritizeTeam}:${user.favoriteClub}`}
              favoriteClub={user.favoriteClub}
              prioritizeTeam={preferences.prioritizeTeam}
              evaluate={(player, source) =>
                setModal({ type: "evaluation", player, source })
              }
            />
          )}
          {view === "settings" && (
            <Settings
              user={user}
              updateUser={updateUser}
              logout={() => void logout()}
              preferences={preferences}
              setPreferences={setPreferences}
              help={() => setModal({ type: "help" })}
              exportData={() => exportData()}
            />
          )}
          <footer className="page-footer">
            <span>
              mercado em campo<b>.</b>
              <i />
              Sua visão muda o jogo.
            </span>
            <span>
              {state.clubId === "demo"
                ? "Demonstração fictícia"
                : "Elencos oficiais · base de 15/11/2026"}{" "}
              · Projeto acadêmico
            </span>
          </footer>
        </main>
      </div>
      <nav className="mobile-tabs" aria-label="Navegação no celular">
        {nav.map((item) => (
          <button
            key={item.id}
            className={view === item.id ? "active" : ""}
            aria-current={view === item.id ? "page" : undefined}
            onClick={() => navigate(item.id)}
          >
            <item.icon size={21} />
            {item.label}
          </button>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="Fechar notificação">
            <X size={17} />
          </button>
        </div>
      )}

      {modal?.type === "evaluation" && (
        <Dialog
          title="Sua visão sobre o jogador"
          close={() => setModal(null)}
          wide
        >
          <EvaluationForm
            player={modal.player}
            evaluation={state.evaluations[modal.player.id]}
            author={user.name}
            source={modal.source}
            save={(value) => {
              setState((s) => ({
                ...s,
                evaluations: { ...s.evaluations, [modal.player.id]: value },
              }));
              setModal(null);
              setToast("Avaliação salva. Sua nota já faz parte do pódio.");
            }}
          />
        </Dialog>
      )}
      {modal?.type === "rules" && (
        <Dialog title="Ajustar cenário" close={() => setModal(null)}>
          <form
            className="settings-form"
            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setState((s) => ({
                ...s,
                budget: Number(data.get("budget")),
                foreignLimit: Number(data.get("foreignLimit")),
              }));
              setModal(null);
              setToast("Cenário atualizado.");
            }}
          >
            <p>
              Defina as hipóteses da sua análise. O saldo não representa o
              orçamento real do clube.
            </p>
            <label>
              Orçamento disponível <span>R$ milhões</span>
              <input
                name="budget"
                aria-label="Orçamento disponível em milhões de reais"
                type="number"
                min="0"
                max="10000"
                step="0.01"
                defaultValue={state.budget}
                required
              />
            </label>
            <label>
              Limite de estrangeiros escalados
              <input
                name="foreignLimit"
                aria-label="Limite de estrangeiros"
                type="number"
                min={foreigners}
                max="11"
                step="1"
                defaultValue={state.foreignLimit}
                required
              />
            </label>
            <p className="form-note">
              Há {foreigners} estrangeiros escalados. Troque um deles ou envie
              ao banco antes de reduzir o limite. Esta é uma regra configurável
              da simulação.
            </p>
            <button className="button primary full" type="submit">
              <Check size={17} />
              Atualizar cenário
            </button>
          </form>
        </Dialog>
      )}
      {modal?.type === "swap" && (
        <Dialog
          title={
            state.squadIds.includes(modal.player.id)
              ? "Escalar um reserva"
              : "Simular uma contratação"
          }
          close={() => setModal(null)}
        >
          <div className="swap-comparison">
            <div>
              {selected ? (
                <Avatar player={selected} large />
              ) : (
                <span className="avatar avatar-large">
                  <Plus size={24} />
                </span>
              )}
              <small>SAI DO CAMPO</small>
              <strong>{selected?.name ?? "Posição aberta"}</strong>
            </div>
            <ArrowLeftRight size={24} />
            <div>
              <Avatar player={modal.player} large />
              <small>ENTRA NO TIME</small>
              <strong>{modal.player.name}</strong>
            </div>
          </div>
          <div className="swap-totals">
            <div>
              <span>Custo simulado</span>
              <strong>{money(acquisitionCost(state, modal.player))}</strong>
            </div>
            <div>
              <span>Orçamento após a troca</span>
              <strong>
                {money(state.budget - acquisitionCost(state, modal.player))}
              </strong>
            </div>
            <div>
              <span>Estrangeiros após a troca</span>
              <strong>
                {foreigners -
                  Number(selected && selected.country !== "BR") +
                  Number(modal.player.country !== "BR")}{" "}
                / {state.foreignLimit}
              </strong>
            </div>
          </div>
          <p className="dialog-description">
            {selected ? `${selected.name} voltará ao banco. ` : ""}
            {state.squadIds.includes(modal.player.id)
              ? "Trocas dentro do elenco não consomem orçamento."
              : "O custo é uma hipótese didática, não uma cotação ou oferta de transferência."}
          </p>
          <button
            className="button primary full"
            onClick={() => {
              run(
                (s) => transferPlayer(s, selectedSlot, modal.player.id),
                "Escalação atualizada. O jogador substituído foi para o banco.",
              );
              setModal(null);
            }}
          >
            <ArrowLeftRight size={17} />
            Confirmar simulação
          </button>
        </Dialog>
      )}
      {modal?.type === "club" && (
        <Dialog title="Analisar outro elenco?" close={() => setModal(null)}>
          <p className="dialog-description">
            Abrir {clubs.find((c) => c.id === modal.clubId)?.name} inicia uma
            nova escalação com orçamento de R$ 15 mi. Você pode exportar a atual
            antes. O time do coração permanece nas configurações.
          </p>
          <div className="dialog-actions">
            <button className="button secondary" onClick={() => exportData()}>
              <Download size={16} />
              Exportar atual
            </button>
            <button
              className="button primary"
              onClick={() => {
                const next = initialState(modal.clubId);
                setState({
                  ...next,
                  evaluations: state.evaluations,
                  favorites: state.favorites,
                });
                setModal(null);
                setSelectedSlot("st");
                setMobilePanel("pitch");
              }}
            >
              Abrir elenco
              <ArrowRight size={16} />
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "import" && (
        <Dialog title="Importar este cenário?" close={() => setModal(null)}>
          <p className="dialog-description">
            O arquivo tem {Object.keys(modal.data.evaluations).length}{" "}
            avaliação(ões) e saldo de {money(modal.data.budget)}. A importação
            substitui sua simulação atual.
          </p>
          <div className="dialog-actions">
            <button className="button secondary" onClick={() => exportData()}>
              Exportar atual
            </button>
            <button
              className="button primary"
              onClick={() => {
                setState(modal.data);
                setModal(null);
                setToast("Cenário importado com sucesso.");
              }}
            >
              Confirmar importação
              <Upload size={16} />
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "reset" && (
        <Dialog title="Recomeçar a simulação?" close={() => setModal(null)}>
          <p className="dialog-description">
            O elenco e as regras serão restaurados. Exporte uma cópia para
            guardar suas avaliações.
          </p>
          <button
            className="button danger full"
            onClick={() => {
              setState(initialState(state.clubId));
              setModal(null);
            }}
          >
            Recomeçar
          </button>
        </Dialog>
      )}
      {modal?.type === "help" && (
        <Dialog
          title="Sua visão, com contexto"
          close={() => setModal(null)}
          wide
        >
          <div className="help-content">
            <h3>O campo e o banco</h3>
            <p>
              Escolha uma posição para comparar alternativas. Mude a formação no
              seletor acima do campo. O app preserva atletas compatíveis e usa
              reservas; posições sem opção viável ficam abertas. “Mover no
              campo” permite trocar posições compatíveis sem custo. Você também
              pode limpar e completar o time.
            </p>
            <h3>O pódio</h3>
            <p>
              Considera a posição, o saldo simulado e o total de estrangeiros
              após a saída do titular. Meias e volantes podem atuar nos espaços
              centrais. O titular e os reservas já pertencem ao elenco e têm
              custo zero. O melhor avaliado entre os viáveis lidera. No empate,
              o titular tem preferência; entre alternativas, vale o menor custo.
            </p>
            <h3>Nota e valor são decisões diferentes</h3>
            <p>
              Notas iniciais e custos são hipóteses didáticas. Após sua
              avaliação, a nota usa 55% da base de demonstração e 45% da sua
              nota. O valor que você atribui aparece no elenco, mas não muda o
              custo de contratação. Não há previsão automática de preço.
            </p>
            <h3>Jogadores reais e fontes</h3>
            <p>
              O recorte de Inter e Grêmio foi consultado em 15/11/2026. Os
              perfis têm o link oficial. Para o Inter, o país da simulação foi
              inferido do local de nascimento informado pelo clube; dupla
              nacionalidade e elegibilidade oficial precisam de validação antes
              de uso fora da disciplina. Posições específicas são uma
              organização tática do app.
            </p>
            <p>
              <a
                href="https://www.internacional.com.br/equipes/masculino"
                target="_blank"
                rel="noreferrer"
              >
                Elenco oficial do Internacional
              </a>{" "}
              ·{" "}
              <a
                href="https://gremio.net/futebol/"
                target="_blank"
                rel="noreferrer"
              >
                Elenco oficial do Grêmio
              </a>
            </p>
            <h3>Conta e salvamento</h3>
            <p>
              Contas e cenários são guardados no servidor local. Convidados
              salvam neste navegador. Exporte um JSON para levar a simulação a
              outro computador. O time do coração personaliza as notícias,
              independentemente do elenco analisado.
            </p>
            <button
              className="button secondary"
              onClick={() => setModal({ type: "reset" })}
            >
              <RotateCcw size={16} />
              Recomeçar simulação
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
function Metric({
  icon: Icon,
  label,
  value,
  detail,
  green = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  green?: boolean;
}) {
  return (
    <article className={`metric ${green ? "metric-green" : ""}`}>
      <div className="metric-heading">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
