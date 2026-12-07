import { mcReasons } from "./mc-scores";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type {
  CSSProperties,
  FormEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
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
  UserRound,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Undo2,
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
  parseState,
  playerScore,
  recommendations,
  STORAGE_KEY,
  resetScenario,
  swapSlots,
  teamScore,
  transferPlayer,
  undoLastTransfer,
} from "./domain";
import type { AppState } from "./domain";
import { compatible, formations, getSlots } from "./formations";
import type { Formation } from "./formations";
import { api, AuthScreen } from "./auth";
import type { User } from "./auth";
import { News } from "./News";
import { Settings } from "./Settings";
import { PlayerProfile } from "./PlayerProfile";
import { McBreakdown, McScoreInfo } from "./McScoreInfo";
import { STATIC_MODE } from "./asset";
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
import { assessmentKey, planKey } from "./recommendation";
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
  | { type: "vacant"; slotId: string }
  | { type: "slot"; slotId: string }
  | { type: "rules" | "help" | "reset" | "clear" }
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
const PURPOSE_KEY = "mercado-em-campo:objetivo-visto";

// Origem de um arraste: posição no campo, ou null quando vem do banco.
type DragSource = { from: string | null; playerId: string };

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
  const [drag, setDrag] = useState<{
    src: DragSource;
    x: number;
    y: number;
    over: string | null;
  } | null>(null);
  const suppressClick = useRef(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  // Mensagem à qual o botão Desfazer pertence; outros avisos não o mostram.
  const [toastUndo, setToastUndo] = useState("");
  const [warning, setWarning] = useState("");
  const [saveStatus, setSaveStatus] = useState("Salvo localmente");
  const [position, setPosition] = useState<Position | "">("");
  const [valuationTarget] = useState<string | undefined>();
  const [preferences, setPreferences] = useState(loadPreferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const [purposeSeen, setPurposeSeen] = useState(
    () => localStorage.getItem(PURPOSE_KEY) === "1",
  );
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
          // O modo convidado foi removido: sem conta, mostra a entrada.
          try {
            sessionStorage.removeItem("mec:guest");
          } catch {
            /* Nada a limpar. */
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
          setAuthError(
            "O servidor de contas está indisponível. Confira se o app está rodando e tente novamente.",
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
      api("/scenario", "PUT", state)
        .then(() => {
          if (!controller.signal.aborted)
            setSaveStatus(
              STATIC_MODE ? "Salvo neste navegador" : "Salvo na sua conta",
            );
        })
        .catch(() => {
          if (!controller.signal.aborted)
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
    if (!toast) {
      setToastUndo("");
      return;
    }
    const timeout = setTimeout(
      () => setToast(""),
      toastUndo === toast ? 9000 : 5500,
    );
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
  useEffect(() => {
    const openStudy = () => {
      if (window.location.hash === "#estudo-piloto") {
        setView("poc");
        setMenuOpen(false);
        setModal(null);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    };
    window.addEventListener("hashchange", openStudy);
    return () => window.removeEventListener("hashchange", openStudy);
  }, []);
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
  function undoTransfer() {
    try {
      const last = state.transfers.at(-1);
      setState(undoLastTransfer(state));
      setToastUndo("");
      setToast(
        last
          ? `Troca desfeita: ${last.outId ? findPlayer(last.outId).name : "a vaga"} voltou ao time.`
          : "Troca desfeita.",
      );
    } catch (e) {
      setToastUndo("");
      setToast((e as Error).message);
    }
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
  const spent = state.transfers.reduce((n, t) => n + t.fee, 0);
  const hires = state.transfers.filter((t) => t.hired ?? t.fee > 0).length;
  const lastTransfer = state.transfers.at(-1);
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
  const gradedActive = active;
  const score = gradedActive.length
    ? gradedActive.reduce((n, p) => n + playerScore(p, state), 0) /
      gradedActive.length
    : 0;
  const evaluations = Object.entries(state.evaluations).filter(
    ([id]) => !!findPlayer(id).real === (state.clubId !== "demo"),
  );
  const nav: { id: View; label: string; icon: LucideIcon }[] = [
    { id: "overview", label: "Escalação", icon: LayoutDashboard },
    { id: "market", label: "Mercado", icon: ArrowLeftRight },
    { id: "news", label: "Notícias", icon: Newspaper },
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
      "Você no lugar da diretoria.",
      "Escolha quem joga, veja quem o app recomenda para cada posição e simule contratações dentro do orçamento do seu clube.",
    ],
    profile: [
      "Perfil do jogador",
      "Conheça o atleta, veja a nota MC e escolha a próxima jogada.",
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
  // Arrastar e soltar com eventos de ponteiro: funciona com mouse e toque.
  // O clique continua funcionando como alternativa (teclado e WCAG 2.5.7).
  function dropAllowed(src: DragSource, slotId: string) {
    const slot = positions.find((s) => s.id === slotId);
    if (!slot || src.from === slotId) return false;
    const player = findPlayer(src.playerId);
    if (src.from === null)
      return eligibility(state, slotId, player).length === 0;
    const origin = positions.find((s) => s.id === src.from)!;
    const occupant = state.lineup[slotId];
    return (
      compatible(player, slot) &&
      (!occupant || compatible(findPlayer(occupant), origin))
    );
  }
  function finishDrop(src: DragSource, target: string | null) {
    if (!target) return;
    const player = findPlayer(src.playerId);
    if (target === "bench") {
      if (!src.from) return;
      const from = src.from;
      run(
        (s) => ({ ...s, lineup: { ...s.lineup, [from]: null } }),
        `${player.name} foi para a reserva.`,
      );
      return;
    }
    const slotId = target.slice("slot:".length);
    if (slotId === src.from) return;
    if (src.from) {
      try {
        setState(swapSlots(state, src.from, slotId));
        setSelectedSlot(slotId);
        setToast(`${player.name} mudou de posição.`);
      } catch (e) {
        setToast((e as Error).message);
      }
      return;
    }
    const reasons = eligibility(state, slotId, player);
    if (reasons.length) {
      setToast(`${player.name} não pode entrar aí: ${reasons[0]}`);
      return;
    }
    const out = state.lineup[slotId];
    try {
      setState(transferPlayer(state, slotId, player.id));
      setSelectedSlot(slotId);
      const message = `${player.name} entrou no time${out ? ` e ${findPlayer(out).name} foi para a reserva` : ""}.`;
      setToastUndo(message);
      setToast(message);
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  const finishDropRef = useRef(finishDrop);
  finishDropRef.current = finishDrop;
  function dropTargetAt(x: number, y: number) {
    const el = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-drop]");
    return el?.dataset.drop ?? null;
  }
  function beginDrag(e: ReactPointerEvent, src: DragSource) {
    if (e.button !== 0 || !e.isPrimary) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;
    let lastX = startX;
    let lastY = startY;
    let timer = 0;
    // Perto da borda da tela, a página rola sozinha: o banco fica abaixo do
    // campo e precisa ser alcançável durante o arraste.
    const autoScroll = () => {
      const edge = 70;
      const h = window.innerHeight;
      const speed =
        lastY < edge
          ? -Math.ceil((edge - lastY) / 4)
          : lastY > h - edge
            ? Math.ceil((lastY - (h - edge)) / 4)
            : 0;
      if (speed) {
        window.scrollBy(0, speed);
        setDrag((d) =>
          d ? { ...d, over: dropTargetAt(lastX, lastY) } : d,
        );
      }
    };
    const move = (ev: PointerEvent) => {
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (
        !active &&
        Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6
      )
        return;
      if (!active) timer = window.setInterval(autoScroll, 16);
      active = true;
      setDrag({
        src,
        x: ev.clientX,
        y: ev.clientY,
        over: dropTargetAt(ev.clientX, ev.clientY),
      });
    };
    const stop = () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
    };
    const end = (ev: PointerEvent) => {
      stop();
      if (!active) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      setDrag(null);
      finishDropRef.current(src, dropTargetAt(ev.clientX, ev.clientY));
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
  }
  function chooseSlot(id: string) {
    if (suppressClick.current) return;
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
    // Clique no titular abre um menu com o que dá para fazer com ele.
    if (playerId) setModal({ type: "slot", slotId: id });
    else setModal({ type: "vacant", slotId: id });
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
          {!["overview", "exchange", "profile"].includes(view) && (
            <div className="insight-card">
              <Sparkles size={23} />
              <h3>
                O melhor reforço começa
                <br />
                com uma boa troca.
              </h3>
              <p>
                Escolha um titular e veja
                <br />
                quem a nota MC recomenda.
              </p>
              <button onClick={() => navigate("overview")}>
                Ir para a escalação
                <ArrowUpRight size={15} />
              </button>
            </div>
          )}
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

          {view === "overview" && !purposeSeen && (
            <section className="purpose-card" aria-labelledby="purpose-title">
              <div className="purpose-intro">
                <span className="eyebrow">PARA QUE SERVE O MERCADO EM CAMPO</span>
                <h2 id="purpose-title">
                  Seu time precisa de reforço? Teste a sua ideia antes de
                  defendê-la.
                </h2>
                <p>
                  O app é para torcedores que querem opinar sobre as
                  contratações do seu clube com base em dados, e não só no
                  palpite. Você monta o time, vê quem é o melhor substituto em
                  cada posição e descobre se a troca cabe no orçamento.
                </p>
              </div>
              <ol className="purpose-steps">
                <li>
                  <b>1</b>
                  <span>
                    <strong>Toque num jogador</strong>
                    <small>Veja o perfil e a nota MC dele</small>
                  </span>
                </li>
                <li>
                  <b>2</b>
                  <span>
                    <strong>Veja a recomendação</strong>
                    <small>Os melhores substitutos que cabem no orçamento</small>
                  </span>
                </li>
                <li>
                  <b>3</b>
                  <span>
                    <strong>Simule a troca</strong>
                    <small>Confira o custo e como o time muda. Dá para desfazer</small>
                  </span>
                </li>
              </ol>
              <button
                className="button primary"
                onClick={() => {
                  localStorage.setItem(PURPOSE_KEY, "1");
                  setPurposeSeen(true);
                }}
              >
                Entendi, vamos lá
              </button>
            </section>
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
                  detail={
                    spent > 0
                      ? `${money(spent)} gastos em ${hires} contratação(ões)`
                      : "Nenhum gasto nesta simulação"
                  }
                  green
                />
                <Metric
                  icon={Users}
                  label="Estrangeiros no elenco"
                  value={`${foreigners.toString().padStart(2, "0")} / ${state.foreignLimit.toString().padStart(2, "0")}`}
                  detail={
                    foreigners >= state.foreignLimit
                      ? "Limite atingido: só contratar brasileiros"
                      : `${state.foreignLimit - foreigners} vaga(s) disponível(is)`
                  }
                  alert={foreigners >= state.foreignLimit}
                />
                <Metric
                  icon={Star}
                  label="Nota média do time"
                  value={gradedActive.length ? scoreText(score) : "—"}
                  detail={`Média da nota MC · ${active.length} de 11 escalados`}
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
              onSubstitute={() => {
                if (profileSlot) {
                  setSelectedSlot(profileSlot);
                  setModal({ type: "vacant", slotId: profileSlot });
                }
              }}
              onBench={() => {
                if (profileSlot) {
                  run(
                    (s) => ({
                      ...s,
                      lineup: { ...s.lineup, [profileSlot]: null },
                    }),
                    `${profilePlayer.name} foi para a reserva.`,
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
          {(view === "overview" || view === "exchange") && lastTransfer && (
            <section
              className="simulation-status"
              aria-label="Status da simulação"
            >
              <ArrowLeftRight size={18} aria-hidden="true" />
              <p>
                <strong>
                  Simulação em andamento · {state.transfers.length}{" "}
                  {state.transfers.length === 1 ? "troca" : "trocas"}
                </strong>
                <span>
                  Última:{" "}
                  {lastTransfer.outId
                    ? findPlayer(lastTransfer.outId).name
                    : "vaga aberta"}{" "}
                  → {findPlayer(lastTransfer.inId).name}
                  {lastTransfer.fee
                    ? ` · ${money(lastTransfer.fee)}`
                    : " · sem custo"}
                </span>
              </p>
              <div>
                <button className="button secondary" onClick={undoTransfer}>
                  <Undo2 size={15} aria-hidden="true" />
                  Desfazer última troca
                </button>
                <button
                  className="button secondary"
                  onClick={() => setModal({ type: "reset" })}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Restaurar elenco inicial
                </button>
              </div>
            </section>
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
                          Toque em um jogador para ver o perfil ou trocá-lo.
                          Você também pode arrastar jogadores entre as
                          posições e o banco.
                        </p>
                      </div>
                    </div>
                    <div
                      className="formation-switch"
                      role="radiogroup"
                      aria-label="Formação tática"
                    >
                      <span aria-hidden="true">Formação</span>
                      {formations.map((f) => (
                        <button
                          key={f}
                          role="radio"
                          aria-checked={state.formation === f}
                          className={state.formation === f ? "active" : ""}
                          onClick={() => {
                            if (state.formation === f) return;
                            run(
                              (s) => arrangeFormation(s, f as Formation),
                              `Formação ${f} aplicada. Atletas incompatíveis voltaram ao banco.`,
                            );
                            setMoveFrom(null);
                          }}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <div className={`pitch ${drag ? "is-dragging" : ""}`}>
                      <PitchLines />
                      <span className="pitch-caption">
                        {club.name.toUpperCase()}
                        <small>PLANO DE JOGO · {state.formation}</small>
                      </span>
                      {positions.map((slot) => {
                        const p = state.lineup[slot.id]
                          ? findPlayer(state.lineup[slot.id]!)
                          : null;
                        const dropState = drag
                          ? drag.src.from === slot.id
                            ? "dragging"
                            : dropAllowed(drag.src, slot.id)
                              ? `drop-ok ${drag.over === `slot:${slot.id}` ? "drop-over" : ""}`
                              : "drop-no"
                          : "";
                        return (
                          <button
                            className={`pitch-player ${selectedSlot === slot.id ? "selected" : ""} ${moveFrom === slot.id ? "moving" : ""} ${!p ? "vacant" : ""} ${dropState}`}
                            key={slot.id}
                            data-drop={`slot:${slot.id}`}
                            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                            onPointerDown={
                              p
                                ? (e) =>
                                    beginDrag(e, {
                                      from: slot.id,
                                      playerId: p.id,
                                    })
                                : undefined
                            }
                            onClick={() => chooseSlot(slot.id)}
                            aria-label={
                              p
                                ? `Selecionar ${p.name}, ${positionNames[slot.position]}, nota MC ${gradeText(p, state)}`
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
                                  <Star size={8} aria-hidden="true" />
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
                        <i className="legend-selected" aria-hidden="true" />
                        Anel claro = selecionado
                      </span>
                      <span>{active.length}/11 escalados</span>
                    </div>
                    <div className="pitch-actions">
                      <button
                        className="button secondary"
                        disabled={!lastTransfer}
                        onClick={undoTransfer}
                      >
                        <Undo2 size={15} aria-hidden="true" />
                        Desfazer última troca
                      </button>
                      <button
                        className="button secondary"
                        onClick={() => setModal({ type: "reset" })}
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Restaurar elenco
                      </button>
                      <button
                        className="button secondary"
                        onClick={() =>
                          moveFrom
                            ? setMoveFrom(null)
                            : setModal({ type: "clear" })
                        }
                      >
                        {moveFrom ? (
                          <X size={15} aria-hidden="true" />
                        ) : (
                          <Trash2 size={15} aria-hidden="true" />
                        )}
                        {moveFrom ? "Cancelar movimento" : "Limpar escalação"}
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
                        Arraste um reserva até uma posição do campo para
                        escalá-lo. Para tirar alguém do time, arraste o
                        jogador até aqui.
                      </p>
                    </div>
                    <div
                      className={`bench-list ${drag?.src.from ? "drop-ok" : ""} ${drag?.over === "bench" ? "drop-over" : ""}`}
                      data-drop="bench"
                    >
                      {bench.map((p) => {
                        const reasons = eligibility(state, selectedSlot, p);
                        return (
                          <article
                            className={`bench-card ${drag?.src.playerId === p.id ? "dragging" : ""}`}
                            key={p.id}
                            onPointerDown={(e) =>
                              beginDrag(e, { from: null, playerId: p.id })
                            }
                          >
                            <button
                              className="bench-profile"
                              onClick={() => {
                                if (!suppressClick.current) openProfile(p);
                              }}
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
                              aria-describedby={
                                reasons.length ? `bench-why-${p.id}` : undefined
                              }
                              onClick={() =>
                                setModal({ type: "swap", player: p })
                              }
                            >
                              {reasons.length ? "Indisponível" : "Escalar"}
                              {!reasons.length && <ArrowRight size={12} />}
                            </button>
                            {reasons.length > 0 && (
                              <small id={`bench-why-${p.id}`}>
                                <AlertTriangle size={11} aria-hidden="true" />
                                {reasons[0]}
                              </small>
                            )}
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
                    </div>
                    {selected && (
                      <div className="selected-actions">
                        <button
                          onClick={() => {
                            navigate("overview");
                            setMoveFrom(selectedSlot);
                          }}
                        >
                          <Move size={16} />
                          Mover no campo
                        </button>
                        <button
                          onClick={() =>
                            run(
                              (s) => ({
                                ...s,
                                lineup: { ...s.lineup, [selectedSlot]: null },
                              }),
                              `${selected.name} foi para a reserva.`,
                            )
                          }
                        >
                          <ArrowDownLeft size={16} />
                          Colocar na reserva
                        </button>
                      </div>
                    )}
                    <div className="recommendation-summary">
                      <Sparkles size={18} />
                      <p>
                        {eligible[0]?.current ? (
                          <>
                            <strong>Manter é a melhor jogada.</strong> Nenhuma
                            opção viável supera a nota MC do titular.
                            {eligible[1] &&
                              ` Melhor alternativa: ${eligible[1].player.name}.`}
                          </>
                        ) : eligible.length ? (
                          <>
                            <strong>
                              Recomendação: {eligible[0].player.name}.
                            </strong>{" "}
                            Tem a maior nota MC ({scoreText(eligible[0].score)})
                            entre as opções que cabem no orçamento e no limite
                            de estrangeiros. A conta de cada nota aparece nos
                            cartões abaixo.
                          </>
                        ) : (
                          <>
                            <strong>Sem opções viáveis neste cenário.</strong>{" "}
                            Revise o orçamento e as vagas de estrangeiros.
                          </>
                        )}
                      </p>
                    </div>
                    <McScoreInfo />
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
                              <small>nota MC</small>
                            </span>
                          </div>
                          <McBreakdown player={r.player} compact />
                          {mcReasons[r.player.id] && (
                            <div className="candidate-explanation">
                              <p>{mcReasons[r.player.id]}</p>
                            </div>
                          )}
                          <div className="candidate-bottom">
                            <span>
                              <Wallet size={13} aria-hidden="true" />
                              {r.current || !acquisitionCost(state, r.player)
                                ? "Sem custo adicional"
                                : `${money(acquisitionCost(state, r.player))} · saldo após: ${money(state.budget - acquisitionCost(state, r.player))}`}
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
                                  ? "Escalar"
                                  : "Contratar"}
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
                        <span className="eyebrow">
                          <AlertTriangle size={13} aria-hidden="true" />
                          NÃO CABEM NO CENÁRIO ATUAL
                        </span>
                        {blocked.map((r) => (
                          <div className="blocked-player" key={r.player.id}>
                            <button onClick={() => openProfile(r.player)}>
                              <strong>{r.player.name}</strong>
                              <small>
                                {money(acquisitionCost(state, r.player))} · nota
                                MC {scoreText(r.score)}
                              </small>
                            </button>
                            <div>
                              {r.reasons.map((reason) => (
                                <span className="blocked-reason" key={reason}>
                                  <AlertTriangle size={11} aria-hidden="true" />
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
      {drag && (
        <div
          className={`drag-ghost ${drag.over ? "over" : ""}`}
          style={{ left: drag.x, top: drag.y }}
          aria-hidden="true"
        >
          <Avatar player={findPlayer(drag.src.playerId)} />
          <strong>{findPlayer(drag.src.playerId).name}</strong>
        </div>
      )}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast}</span>
            {toastUndo === toast && (
              <button className="toast-action" onClick={undoTransfer}>
                <Undo2 size={15} aria-hidden="true" />
                Desfazer
              </button>
            )}
            <button
              onClick={() => setToast("")}
              aria-label="Fechar notificação"
            >
              <X size={17} />
            </button>
          </div>
        )}
      </div>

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
              Defina quanto você pode gastar e quantos estrangeiros cabem no
              time.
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
              Limite de estrangeiros no elenco
              <input
                name="foreignLimit"
                aria-label="Limite de estrangeiros"
                type="number"
                min={foreigners}
                max="40"
                step="1"
                defaultValue={state.foreignLimit}
                required
              />
            </label>
            <p className="form-note">
              Há {foreigners} estrangeiros no elenco, contando o banco. O
              limite não pode ficar abaixo disso. Contratar um estrangeiro
              ocupa uma vaga; escalar quem já é do elenco não muda a contagem.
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
              ? "Confirmar escalação"
              : "Confirmar contratação"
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
          <SwapImpact
            state={state}
            slotId={selectedSlot}
            player={modal.player}
          />
          <p className="dialog-description">
            {selected ? `${selected.name} vai para a reserva. ` : ""}
            {state.squadIds.includes(modal.player.id)
              ? "Trocas dentro do elenco não consomem orçamento."
              : "O custo sai do seu orçamento ao confirmar."}
          </p>
          <button
            className="button primary full"
            disabled={eligibility(state, selectedSlot, modal.player).length > 0}
            onClick={() => {
              try {
                setState(transferPlayer(state, selectedSlot, modal.player.id));
                const message = `${modal.player.name} entrou no time${selected ? ` e ${selected.name} foi para a reserva` : ""}.`;
                setToastUndo(message);
                setToast(message);
                navigate("overview");
              } catch (error) {
                setToast((error as Error).message);
              }
            }}
          >
            <ArrowLeftRight size={17} />
            {state.squadIds.includes(modal.player.id)
              ? "Confirmar escalação"
              : `Contratar por ${money(acquisitionCost(state, modal.player))}`}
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
        <Dialog
          title="Restaurar o elenco inicial?"
          close={() => setModal(null)}
        >
          <p className="dialog-description">
            Todas as {state.transfers.length} troca(s) serão desfeitas: o
            elenco, a escalação, a formação e o orçamento de R$ 15 mi voltam ao
            início. O limite de estrangeiros é mantido.
          </p>
          <div className="dialog-actions">
            <button className="button secondary" onClick={() => setModal(null)}>
              Cancelar
            </button>
            <button
              className="button danger"
              onClick={() => {
                setState(resetScenario(state));
                setModal(null);
                setToast("Elenco inicial restaurado.");
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Restaurar
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "slot" &&
        (() => {
          const slotId = modal.slotId;
          const holderId = state.lineup[slotId];
          const slot = positions.find((p) => p.id === slotId);
          if (!holderId || !slot) return null;
          const holder = findPlayer(holderId);
          const choose = (action: () => void) => {
            setSelectedSlot(slotId);
            action();
          };
          return (
            <Dialog title={holder.name} close={() => setModal(null)}>
              <div className="slot-menu-head">
                <Avatar player={holder} large />
                <span>
                  <strong>{positionNames[slot.position]}</strong>
                  <small>
                    Nota MC {gradeText(holder, state)} · {holder.club}
                  </small>
                </span>
              </div>
              <div className="slot-menu">
                <button
                  onClick={() =>
                    choose(() => {
                      setModal(null);
                      openProfile(holder);
                    })
                  }
                >
                  <UserRound size={22} aria-hidden="true" />
                  <span>
                    <strong>Ver perfil</strong>
                    <small>Dados do jogador e como a nota MC é calculada</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() =>
                    choose(() => setModal({ type: "vacant", slotId }))
                  }
                >
                  <Users size={22} aria-hidden="true" />
                  <span>
                    <strong>Trocar por alguém do banco</strong>
                    <small>Sem custo, com jogadores do seu elenco</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() =>
                    choose(() => {
                      setModal(null);
                      navigate("exchange");
                    })
                  }
                >
                  <Search size={22} aria-hidden="true" />
                  <span>
                    <strong>Trocar por alguém do mercado</strong>
                    <small>Veja os melhores substitutos que cabem no orçamento</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() =>
                    choose(() => {
                      setModal(null);
                      run(
                        (s) => ({
                          ...s,
                          lineup: { ...s.lineup, [slotId]: null },
                        }),
                        `${holder.name} foi para a reserva.`,
                      );
                    })
                  }
                >
                  <ArrowDownLeft size={22} aria-hidden="true" />
                  <span>
                    <strong>Colocar na reserva</strong>
                    <small>A posição fica aberta para você escalar outro</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
              <button
                className="slot-menu-move"
                onClick={() =>
                  choose(() => {
                    setModal(null);
                    setMoveFrom(slotId);
                  })
                }
              >
                <Move size={16} aria-hidden="true" />
                Mover para outra posição
              </button>
              <p className="slot-menu-tip">
                Dica: você também pode arrastar o jogador para outra posição ou
                para o banco.
              </p>
            </Dialog>
          );
        })()}
      {modal?.type === "vacant" &&
        (() => {
          const slot = positions.find((p) => p.id === modal.slotId);
          if (!slot) return null;
          const reserves = state.squadIds
            .filter((id) => !Object.values(state.lineup).includes(id))
            .map(findPlayer)
            .filter((p) => compatible(p, slot))
            .sort((a, b) => playerScore(b, state) - playerScore(a, state));
          const holder = state.lineup[slot.id]
            ? findPlayer(state.lineup[slot.id]!)
            : null;
          return (
            <Dialog
              title={
                holder
                  ? `Quem entra no lugar de ${holder.name}?`
                  : `Quem entra como ${positionNames[slot.position].toLowerCase()}?`
              }
              close={() => setModal(null)}
            >
              <p className="dialog-description">
                {holder
                  ? `${holder.name} vai para a reserva. Escolha alguém do banco, sem custo, ou procure um reforço no mercado.`
                  : "Esta vaga está aberta. Escale alguém do seu elenco, sem custo, ou procure um reforço no mercado."}
              </p>
              <section className="vacant-section" aria-labelledby="vacant-squad">
                <h3 id="vacant-squad">
                  <Users size={16} aria-hidden="true" />
                  Do seu banco · sem custo
                </h3>
                {reserves.length ? (
                  <ul className="vacant-list">
                    {reserves.map((p) => {
                      const why = eligibility(state, slot.id, p);
                      return (
                        <li key={p.id}>
                          <button
                            disabled={why.length > 0}
                            aria-describedby={
                              why.length ? `vacant-why-${p.id}` : undefined
                            }
                            onClick={() => setModal({ type: "swap", player: p })}
                          >
                            <Avatar player={p} />
                            <span>
                              <strong>{p.name}</strong>
                              <small>
                                {p.position} · nota MC {gradeText(p, state)}
                              </small>
                            </span>
                            {why.length ? (
                              <small
                                className="vacant-why"
                                id={`vacant-why-${p.id}`}
                              >
                                <AlertTriangle size={12} aria-hidden="true" />
                                {why[0]}
                              </small>
                            ) : (
                              <span className="vacant-cta">
                                {holder ? "Substituir" : "Escalar"}
                                <ArrowRight size={14} aria-hidden="true" />
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="vacant-empty">
                    Nenhum jogador do banco joga nesta posição.
                  </p>
                )}
              </section>
              <section className="vacant-section" aria-labelledby="vacant-market">
                <h3 id="vacant-market">
                  <ArrowLeftRight size={16} aria-hidden="true" />
                  Do mercado
                </h3>
                <p>
                  Veja as maiores notas MC que cabem no orçamento e no limite de
                  estrangeiros.
                </p>
                <button
                  className="button primary full"
                  onClick={() => {
                    setModal(null);
                    navigate("exchange");
                  }}
                >
                  Buscar reforço no mercado
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </section>
            </Dialog>
          );
        })()}
      {modal?.type === "clear" && (
        <Dialog title="Limpar a escalação?" close={() => setModal(null)}>
          <p className="dialog-description">
            Os 11 titulares vão para o banco. Ninguém sai do elenco e o
            orçamento não muda. Você pode completar o time de novo depois.
          </p>
          <div className="dialog-actions">
            <button className="button secondary" onClick={() => setModal(null)}>
              Cancelar
            </button>
            <button
              className="button danger"
              onClick={() => {
                run(clearLineup, "Todos os atletas voltaram ao banco.");
                setModal(null);
              }}
            >
              <Trash2 size={16} aria-hidden="true" />
              Limpar
            </button>
          </div>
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
              custo zero. Lidera a maior nota MC entre os viáveis. No empate, o
              titular tem preferência; entre alternativas, vale o menor custo.
            </p>
            <h3>A nota MC</h3>
            <p>
              É a nota de recomendação definida pela equipe Mercado em Campo, de
              0 a 10. Para Alerrandro, Thiago Maia e Mercado, ela combina
              encaixe na função, nível esportivo e adequação ao projeto, e o
              pódio compara só os candidatos que analisamos para cada vaga.
            </p>
            <h3>Jogadores reais e fontes</h3>
            <p>
              Os recortes de Inter, Grêmio, Palmeiras e Flamengo foram
              consultados em 15/11/2026. Os perfis têm o link oficial. Fora do
              Grêmio, o país da simulação foi inferido do local de nascimento
              informado pelo clube. Posições específicas são uma organização
              tática do app.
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
              Contas e cenários são guardados no servidor local. Exporte um JSON para levar a simulação a
              outro computador. O time do coração personaliza as notícias,
              independentemente do elenco analisado.
            </p>
            <button
              className="button secondary"
              onClick={() => setModal({ type: "reset" })}
            >
              <RotateCcw size={16} />
              Restaurar elenco inicial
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
  alert = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  green?: boolean;
  alert?: boolean;
}) {
  return (
    <article
      className={`metric ${green ? "metric-green" : ""} ${alert ? "metric-alert" : ""}`}
    >
      <div className="metric-heading">
        <span>{label}</span>
        <Icon size={18} aria-hidden="true" />
      </div>
      <strong>{value}</strong>
      <small>
        {alert && <AlertTriangle size={12} aria-hidden="true" />}
        {detail}
      </small>
    </article>
  );
}
/** Impacto da troca antes de confirmar: orçamento, nota média e estrangeiros. */
function SwapImpact({
  state,
  slotId,
  player,
}: {
  state: AppState;
  slotId: string;
  player: Player;
}) {
  const reasons = eligibility(state, slotId, player);
  const cost = acquisitionCost(state, player);
  const after: AppState = {
    ...state,
    lineup: { ...state.lineup, [slotId]: player.id },
  };
  const before = teamScore(state);
  const next = teamScore(after);
  const diff = next - before;
  const foreignNow = foreignCount(state);
  const foreignAfter =
    foreignNow +
    Number(!state.squadIds.includes(player.id) && player.country !== "BR");
  const rows = [
    {
      label: "Orçamento",
      from: money(state.budget),
      to: money(state.budget - cost),
      note: cost ? `− ${money(cost)}` : "sem custo",
      bad: reasons.includes("Acima do orçamento"),
    },
    {
      label: "Nota média do time",
      from: scoreText(before),
      to: scoreText(next),
      note:
        Math.abs(diff) < 0.05
          ? "sem mudança"
          : `${diff > 0 ? "▲ +" : "▼ −"}${scoreText(Math.abs(diff))}`,
      bad: false,
    },
    {
      label: "Estrangeiros no elenco",
      from: `${foreignNow} / ${state.foreignLimit}`,
      to: `${foreignAfter} / ${state.foreignLimit}`,
      note:
        foreignAfter > state.foreignLimit
          ? "acima do limite"
          : "dentro do limite",
      bad: reasons.includes("Limite de estrangeiros"),
    },
  ];
  return (
    <>
      <dl className="swap-impact">
        {rows.map((r) => (
          <div key={r.label} className={r.bad ? "bad" : ""}>
            <dt>{r.label}</dt>
            <dd>
              <span>{r.from}</span>
              <ArrowRight size={14} aria-label="passa para" />
              <strong>{r.to}</strong>
              <small>
                {r.bad && <AlertTriangle size={12} aria-hidden="true" />}
                {r.note}
              </small>
            </dd>
          </div>
        ))}
      </dl>
      {reasons.length > 0 && (
        <p className="swap-blocked" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          Esta troca não pode ser feita: {reasons.join(" · ")}.
        </p>
      )}
    </>
  );
}
