import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
  FileSearch,
  Heart,
  LayoutDashboard,
  Menu,
  Move,
  Newspaper,
  Plus,
  RotateCcw,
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
import { clubs, positionNames } from "./data";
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
import { PlayerProfile } from "./PlayerProfile";
import { Market } from "./Market";
import { SquadInsights } from "./SquadInsights";
import { Valuation } from "./Pricing";
const PocWorkspace = lazy(() =>
  import("./PocWorkspace").then((module) => ({ default: module.PocWorkspace })),
);
import {
  ExternalReferenceForm,
  CostPlanForm,
  AssessmentForm,
  StrategyForm,
} from "./Scouting";
import { assessmentKey, planKey, costOrigin } from "./recommendation";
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
  gradeText,
} from "./ui";

type View =
  | "poc"
  | "overview"
  | "profile"
  | "exchange"
  | "market"
  | "valuation"
  | "evaluations"
  | "news"
  | "settings";
type Modal =
  | { type: "evaluation"; player: Player; source?: string }
  | { type: "swap"; player: Player }
  | { type: "rules" | "help" | "reset" }
  | { type: "import"; data: AppState }
  | { type: "club"; clubId: string }
  | { type: "external" | "plan" | "contextual"; player: Player }
  | { type: "strategy" };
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
  const [view, setView] = useState<View>(() =>
    window.location.hash === "#estudo-piloto" ? "poc" : "overview",
  );
  const [selectedSlot, setSelectedSlot] = useState("st");
  const [profilePlayerId, setProfilePlayerId] = useState<string | null>(null);
  const [moveFrom, setMoveFrom] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  const [warning, setWarning] = useState("");
  const [saveStatus, setSaveStatus] = useState("Salvo localmente");
  const [position, setPosition] = useState<Position | "">("");
  const [valuationTarget, setValuationTarget] = useState<string | undefined>();
  const [preferences, setPreferences] = useState(loadPreferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const lineupRef = useRef<HTMLElement>(null);
  const [lineupVisit, setLineupVisit] = useState(0);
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
    setView(window.location.hash === "#estudo-piloto" ? "poc" : "overview");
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
    if (next === "poc") window.history.replaceState(null, "", "#estudo-piloto");
    else if (window.location.hash === "#estudo-piloto")
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    setView(next);
    setMenuOpen(false);
    setModal(null);
    setMoveFrom(null);
    if (next === "overview") setLineupVisit((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(()=>{const openStudy=()=>{if(window.location.hash==='#estudo-piloto'){setView('poc');setMenuOpen(false);setModal(null);window.scrollTo({top:0,behavior:'instant'});}};window.addEventListener('hashchange',openStudy);return()=>window.removeEventListener('hashchange',openStudy);},[]);
  useLayoutEffect(() => {
    if (view === "overview" && lineupVisit > 0)
      lineupRef.current?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
  }, [view, lineupVisit]);
  function openProfile(player: Player) {
    setProfilePlayerId(player.id);
    const slotId = Object.entries(state.lineup).find(
      ([, id]) => id === player.id,
    )?.[0];
    if (slotId) setSelectedSlot(slotId);
    navigate("profile");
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
  const profilePlayer = profilePlayerId ? findPlayer(profilePlayerId) : null;
  const profileSlot = profilePlayer
    ? Object.entries(state.lineup).find(
        ([, id]) => id === profilePlayer.id,
      )?.[0]
    : undefined;
  const active = currentPlayers(state);
  const foreigners = foreignCount(state);
  const positions = getSlots(state.formation);
  const selectedPosition = positions.find(
    (s) => s.id === selectedSlot,
  )!.position;
  const ranked = recommendations(state, selectedSlot);
  const eligible = ranked.filter((r) => !r.reasons.length);
  const podiumEligible =
    state.clubId === "demo"
      ? eligible
      : eligible.filter((r) => r.analysis?.score !== null);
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
  const gradedActive =
    state.clubId === "demo"
      ? active
      : active.filter((p) => !!state.evaluations[p.id]);
  const score = gradedActive.length
    ? gradedActive.reduce((n, p) => n + playerScore(p, state), 0) /
      gradedActive.length
    : 0;
  const evaluations = Object.entries(state.evaluations).filter(
    ([id]) => !!findPlayer(id).real === (state.clubId !== "demo"),
  );
  const nav: { id: View; label: string; icon: LucideIcon }[] = [
    { id: "overview", label: "Escalação", icon: LayoutDashboard },
    { id: "poc", label: "Estudo piloto", icon: ShieldCheck },
    { id: "market", label: "Mercado", icon: ArrowLeftRight },
    { id: "valuation", label: "Preços MC", icon: FileSearch },
    { id: "news", label: "Notícias", icon: Newspaper },
    { id: "evaluations", label: "Avaliações", icon: ClipboardList },
    { id: "settings", label: "Configurações", icon: Settings2 },
  ];
  const headings: Record<View, [string, string]> = {
    poc: [
      "Prova de conceito de recomendação",
      "Um grupo pequeno, critérios explícitos e decisões que podem ser discutidas.",
    ],
    valuation: [
      "De onde vem o valor?",
      "Negociações documentadas, comparáveis e espaço para a sua análise.",
    ],
    overview: [
      "O próximo capítulo é seu.",
      "Monte o time, explore o mercado e dê voz à sua análise.",
    ],
    profile: [
      "Perfil do jogador",
      "Conheça o atleta, registre sua análise e escolha a próxima jogada.",
    ],
    exchange: [
      "Trocar jogador",
      `Alternativas para ${selected?.name ?? "a posição aberta"} · ${positionNames[selectedPosition]}.`,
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
    const playerId = state.lineup[id];
    if (playerId) openProfile(findPlayer(playerId));
    else navigate("exchange");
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
            <strong>
              {nav.find((n) => n.id === view)?.label ??
                (view === "profile" ? "Perfil do jogador" : "Trocar jogador")}
            </strong>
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
          {view !== "overview" && (
            <button
              className="button secondary back-to-lineup"
              onClick={() => navigate("overview")}
            >
              <ArrowLeft size={18} />
              Voltar para a escalação
            </button>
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
            {["overview", "market", "exchange"].includes(view) && (
              <button
                className="button secondary"
                onClick={() => setModal({ type: "rules" })}
              >
                <SlidersHorizontal size={17} />
                Ajustar cenário
              </button>
            )}
          </div>

          {view === "overview" && (
            <div className="poc-shortcut panel">
              <div>
                <strong>Prova de conceito · Internacional</strong>
                <p>
                  Compare os grupos de ataque, meio e zaga definidos pela equipe.
                </p>
              </div>
              <button
                className="button primary"
                onClick={() => navigate("poc")}
              >
                Abrir Estudo piloto
                <ArrowRight size={16} />
              </button>
            </div>
          )}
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
                  value={gradedActive.length ? scoreText(score) : "—"}
                  detail={
                    state.clubId === "demo"
                      ? `${active.length} de 11 atletas escalados`
                      : `${gradedActive.length} de ${active.length} titulares avaliados`
                  }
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

          {view === "profile" && profilePlayer && (
            <PlayerProfile
              player={profilePlayer}
              state={state}
              starter={!!profileSlot}
              owned={state.squadIds.includes(profilePlayer.id)}
              reasons={eligibility(state, selectedSlot, profilePlayer)}
              slotId={selectedSlot}
              onReference={() =>
                setModal({ type: "external", player: profilePlayer })
              }
              onPlan={() => setModal({ type: "plan", player: profilePlayer })}
              onAssessment={() =>
                setModal({ type: "contextual", player: profilePlayer })
              }
              onStrategy={() => setModal({ type: "strategy" })}
              onResearch={() => {
                setValuationTarget(
                  profilePlayer.position === "CA"
                    ? profilePlayer.id
                    : undefined,
                );
                navigate("valuation");
              }}
              onEvaluate={() =>
                setModal({ type: "evaluation", player: profilePlayer })
              }
              onSwap={() => {
                if (profileSlot) {
                  setSelectedSlot(profileSlot);
                  navigate("exchange");
                } else setModal({ type: "swap", player: profilePlayer });
              }}
              onMove={() => {
                if (profileSlot) {
                  navigate("overview");
                  setSelectedSlot(profileSlot);
                  setMoveFrom(profileSlot);
                }
              }}
              onBench={() => {
                if (profileSlot) {
                  run(
                    (s) => ({
                      ...s,
                      lineup: { ...s.lineup, [profileSlot]: null },
                    }),
                    `${profilePlayer.name} voltou ao banco.`,
                  );
                  navigate("overview");
                }
              }}
            />
          )}
          {view === "exchange" && (
            <div className="exchange-context">
              <span>
                <Wallet size={17} />
                Orçamento disponível<strong>{money(state.budget)}</strong>
              </span>
              <span>
                <Users size={17} />
                Estrangeiros
                <strong>
                  {foreigners} / {state.foreignLimit}
                </strong>
              </span>
            </div>
          )}
          {(view === "overview" || view === "exchange") && (
            <>
              <div className={`dashboard-grid flow-${view}`}>
                {view === "overview" && (
                  <section ref={lineupRef} className="panel lineup-panel">
                    <div className="panel-heading">
                      <div>
                        <span className="eyebrow">A PRÓXIMA JOGADA</span>
                        <h2>Seu time, sua estratégia.</h2>
                        <p>
                          Toque em um atleta para analisar as possibilidades.
                        </p>
                      </div>
                      <label className="formation-label">
                        <span className="visually-hidden">Formação tática</span>
                        <select
                          aria-label="Formação tática"
                          value={state.formation}
                          onChange={(e) => {
                            run(
                              (s) =>
                                arrangeFormation(
                                  s,
                                  e.target.value as Formation,
                                ),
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
                                  {gradeText(p, state)}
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
                              onClick={() => openProfile(p)}
                            >
                              <Avatar player={p} />
                              <strong>{p.name}</strong>
                              <span>
                                {p.position} · {gradeText(p, state)}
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
                )}
                {view === "overview" && (
                  <SquadInsights
                    state={state}
                    onMarket={() => {
                      setPosition("");
                      navigate("market");
                    }}
                    onProfile={(id) => openProfile(findPlayer(id))}
                    onEvaluations={() => navigate("evaluations")}
                  />
                )}
                {view === "exchange" && (
                  <section className="panel recommendations-panel">
                    <div className="podium-heading">
                      <div>
                        <span className="eyebrow">
                          ANÁLISE DE OPORTUNIDADES
                        </span>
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
                            navigate("overview");
                            setMoveFrom(selectedSlot);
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
                        {state.clubId !== "demo" &&
                        !eligible.some((r) => r.analysis?.score !== null) ? (
                          <>
                            <strong>Análises ainda incompletas.</strong>{" "}
                            Complete os critérios para gerar um ranking. As
                            opções abaixo seguem por permanência e menor custo.
                          </>
                        ) : eligible[0]?.current ? (
                          <>
                            {state.clubId === "demo" ? (
                              <>
                                <strong>Manter é a melhor jogada.</strong>{" "}
                                Nenhuma opção viável supera a nota do titular.
                              </>
                            ) : (
                              <>
                                <strong>
                                  O titular lidera as análises completas.
                                </strong>{" "}
                                Compare os critérios e complete as avaliações
                                pendentes antes de decidir.
                              </>
                            )}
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
                    {state.clubId !== "demo" && (
                      <div className="contextual-podium-tools">
                        <button
                          className="button secondary"
                          onClick={() => setModal({ type: "strategy" })}
                        >
                          <SlidersHorizontal size={15} />
                          Critérios da recomendação
                        </button>
                        <p>
                          Nota contextual para {selectedPosition}. Restrições de
                          contratação são verificadas separadamente.
                        </p>
                      </div>
                    )}
                    {(state.clubId === "demo" ||
                      eligible.some((r) => r.analysis?.score !== null)) && (
                      <div
                        className="visual-podium"
                        aria-label="Três melhores opções viáveis"
                      >
                        {[1, 0, 2].map((i) => {
                          const r = podiumEligible[i];
                          return r ? (
                            <div
                              className={`podium-place place-${i + 1}`}
                              key={r.player.id}
                            >
                              <Avatar player={r.player} />
                              <div className="podium-block">
                                <span className="rating-star">
                                  <img src="/figma/rating-star.svg" alt="" />
                                  <b>
                                    {r.analysis && r.analysis.score === null
                                      ? "—"
                                      : scoreText(r.score)}
                                  </b>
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
                                {state.clubId === "demo"
                                  ? "Sem opção"
                                  : "Sem nota"}
                                <br />
                                {state.clubId === "demo"
                                  ? "viável"
                                  : "completa"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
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
                              onClick={() => openProfile(r.player)}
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
                              {r.analysis && r.analysis.score === null
                                ? "—"
                                : scoreText(r.score)}
                              <small>
                                {r.analysis
                                  ? r.analysis.score === null
                                    ? "Dados pendentes"
                                    : "recomendação MC"
                                  : "nota demo + equipe"}
                              </small>
                            </span>
                          </div>
                          {r.analysis && (
                            <div className="candidate-explanation">
                              <p>
                                {r.analysis.score === null
                                  ? `Pendente: ${r.analysis.missing.join(", ")}.`
                                  : r.analysis.parts
                                      .filter((c) => c.weight > 0)
                                      .map(
                                        (c) =>
                                          `${c.label}: ${scoreText(c.value!)} (${Math.round(c.share * 100)}%)`,
                                      )
                                      .join(" · ")}
                              </p>
                              <button
                                onClick={() =>
                                  setModal({
                                    type: "contextual",
                                    player: r.player,
                                  })
                                }
                              >
                                Analisar para esta vaga
                                <ArrowRight size={13} />
                              </button>
                            </div>
                          )}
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
                            <button onClick={() => openProfile(r.player)}>
                              <strong>{r.player.name}</strong>
                              <small>
                                {money(acquisitionCost(state, r.player))} ·{" "}
                                {r.analysis && r.analysis.score === null
                                  ? "sem nota contextual"
                                  : `${scoreText(r.score)} pts`}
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
                )}
              </div>
              {view === "overview" && (
                <>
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
                            Trocas internas são gratuitas. Os atletas
                            substituídos ficam no banco.
                          </p>
                        </div>
                        <ArrowLeftRight size={20} />
                      </div>
                      {[...state.transfers]
                        .reverse()
                        .slice(0, 10)
                        .map((tr) => (
                          <div className="history-row" key={tr.id}>
                            <span className="history-date">
                              {dateText(tr.at)}
                            </span>
                            <span>
                              {tr.outId
                                ? findPlayer(tr.outId).name
                                : "Vaga aberta"}
                            </span>
                            <ArrowRight size={15} />
                            <span className="incoming">
                              {findPlayer(tr.inId).name}
                            </span>
                            <strong>
                              {tr.fee ? money(tr.fee) : "Sem custo inicial"}
                            </strong>
                          </div>
                        ))}
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {view === "market" && (
            <Market
              state={state}
              selectedSlot={selectedSlot}
              initialPosition={position}
              onProfile={openProfile}
              onEvaluate={(player) => setModal({ type: "evaluation", player })}
              onSwap={(player) => setModal({ type: "swap", player })}
              onFavorite={favorite}
              onField={() => navigate("overview")}
            />
          )}
          {view === "poc" && (
            <Suspense fallback={<p role="status">Preparando o estudo…</p>}>
              <PocWorkspace storageKey={user.id} />
            </Suspense>
          )}
          {view === "valuation" && (
            <Valuation
              state={state}
              selectedSlot={selectedSlot}
              onBatch={(next) => {
                setState(parseState(next));
                setToast("Atualização em lote salva.");
              }}
              onStrategy={() => setModal({ type: "strategy" })}
              onReference={(player) => setModal({ type: "external", player })}
              initialTarget={valuationTarget}
              onProfile={openProfile}
              onEvaluate={(player, source) =>
                setModal({ type: "evaluation", player, source })
              }
            />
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
      {modal?.type === "external" && (
        <Dialog
          title={`Referência externa · ${modal.player.name}`}
          close={() => setModal(null)}
          wide
        >
          <ExternalReferenceForm
            state={state}
            player={modal.player}
            save={(reference) => {
              setState({
                ...state,
                recommendation: {
                  ...state.recommendation,
                  references: {
                    ...state.recommendation.references,
                    [modal.player.id]: reference,
                  },
                },
              });
              setModal(null);
              setToast("Referência externa registrada com fonte e data.");
            }}
            remove={() => {
              const references = { ...state.recommendation.references };
              delete references[modal.player.id];
              setState({
                ...state,
                recommendation: { ...state.recommendation, references },
              });
              setModal(null);
            }}
          />
        </Dialog>
      )}
      {modal?.type === "plan" && (
        <Dialog
          title={`Plano de contratação · ${modal.player.name}`}
          close={() => setModal(null)}
          wide
        >
          <CostPlanForm
            state={state}
            player={modal.player}
            save={(plan) => {
              setState({
                ...state,
                recommendation: {
                  ...state.recommendation,
                  plans: {
                    ...state.recommendation.plans,
                    [planKey(state, modal.player.id)]: plan,
                  },
                },
              });
              setModal(null);
              setToast(
                "Plano salvo. O orçamento passa a considerar o custo informado.",
              );
            }}
            remove={() => {
              const plans = { ...state.recommendation.plans };
              delete plans[planKey(state, modal.player.id)];
              setState({
                ...state,
                recommendation: { ...state.recommendation, plans },
              });
              setModal(null);
            }}
          />
        </Dialog>
      )}
      {modal?.type === "contextual" && (
        <Dialog
          title={`Análise para a vaga · ${modal.player.name}`}
          close={() => setModal(null)}
          wide
        >
          <AssessmentForm
            state={state}
            slotId={selectedSlot}
            player={modal.player}
            save={(assessment) => {
              setState({
                ...state,
                recommendation: {
                  ...state.recommendation,
                  assessments: {
                    ...state.recommendation.assessments,
                    [assessmentKey(state, selectedSlot, modal.player.id)]:
                      assessment,
                  },
                },
              });
              setModal(null);
              setToast("Análise contextual salva. O pódio foi recalculado.");
            }}
          />
        </Dialog>
      )}
      {modal?.type === "strategy" && (
        <Dialog
          title="Critérios da recomendação"
          close={() => setModal(null)}
          wide
        >
          <StrategyForm
            state={state}
            save={(policy) => {
              setState({
                ...state,
                recommendation: { ...state.recommendation, policy },
              });
              setModal(null);
              setToast("Pesos e objetivo atualizados.");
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
                step="any"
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
              <span>{costOrigin(state, modal.player)}</span>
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
              : costOrigin(state, modal.player) === "Custo planejado"
                ? "O desembolso usa a taxa e as despesas iniciais cadastradas pela equipe. Despesas desconhecidas ainda não estão incluídas; o salário é verificado separadamente."
                : "O custo é uma hipótese didática, não uma cotação ou oferta de transferência."}
          </p>
          <button
            className="button primary full"
            onClick={() => {
              try {
                setState(transferPlayer(state, selectedSlot, modal.player.id));
                setToast(
                  "Escalação atualizada. O jogador substituído foi para o banco.",
                );
                navigate("overview");
              } catch (error) {
                setToast((error as Error).message);
              }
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
                  recommendation: {
                    ...state.recommendation,
                    policy: next.recommendation.policy,
                  },
                });
                setModal(null);
                setSelectedSlot("st");
                navigate("overview");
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
            guardar suas avaliações, referências, planos e análises; esses
            registros também serão apagados ao recomeçar.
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
              Nos jogadores reais, a recomendação combina encaixe tático,
              necessidade do elenco, avaliação da equipe, relação valor/custo e
              adequação ao projeto. Os pesos são escolhas ajustáveis da equipe.
              Dados pendentes não viram zero. A fórmula 55% demo e 45% avaliação
              só permanece no cenário fictício.
            </p>
            <p>
              Referências CIES, TransferRoom ou de outra fonte podem ser
              cadastradas por jogador ou importadas em lote, com data e
              condições. O app não executa esses modelos e não verifica os
              valores junto ao fornecedor. A referência não substitui o preço
              pedido: a simulação só muda de custo quando a equipe cadastra um
              plano ou escolhe criar uma hipótese de custo na importação. O
              valor da equipe é uma opinião separada.
            </p>
            <h3>Jogadores reais e fontes</h3>
            <p>
              Os recortes de Inter, Grêmio, Palmeiras e Flamengo foram
              consultados em 15/11/2026. Os perfis têm o link oficial. Fora do
              Grêmio, o país da simulação foi inferido do local de nascimento
              informado pelo clube; dupla nacionalidade e elegibilidade oficial
              precisam de validação antes de uso fora da disciplina. Posições
              específicas são uma organização tática do app.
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
              {" · "}
              <a
                href="https://www.palmeiras.com.br/elenco/"
                target="_blank"
                rel="noreferrer"
              >
                Elenco oficial do Palmeiras
              </a>
              {" · "}
              <a
                href="https://www.flamengo.com.br/futebol/elenco"
                target="_blank"
                rel="noreferrer"
              >
                Elenco oficial do Flamengo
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
