import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Columns3,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { players, positionNames } from "./data";
import { getSlots } from "./formations";
import type { Player, Position } from "./data";
import type { AppState } from "./domain";
import {
  acquisitionCost,
  eligibility,
  findPlayer,
  ownValue,
  playerScore,
} from "./domain";
import { Avatar, Dialog, money, gradeText } from "./ui";
import { costOrigin } from "./recommendation";

type Sort = "score" | "fee" | "age" | "value";
export function Market({
  state,
  selectedSlot,
  initialPosition = "",
  onProfile,
  onEvaluate,
  onSwap,
  onFavorite,
  onField,
}: {
  state: AppState;
  selectedSlot: string;
  initialPosition?: Position | "";
  onProfile: (p: Player) => void;
  onEvaluate: (p: Player) => void;
  onSwap: (p: Player) => void;
  onFavorite: (id: string) => void;
  onField: () => void;
}) {
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState<Position | "">(initialPosition);
  const [club, setClub] = useState("");
  const [country, setCountry] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [sort, setSort] = useState<Sort>("score");
  const [favorites, setFavorites] = useState(false);
  const [viable, setViable] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [mode, setMode] = useState<"cards" | "table">("cards");
  const [page, setPage] = useState(1);
  const [compare, setCompare] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [notice, setNotice] = useState("");
  const catalog = useMemo(
    () => players.filter((p) => !!p.real === (state.clubId !== "demo")),
    [state.clubId],
  );
  const clubNames = [...new Set(catalog.map((p) => p.club))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const countries = [...new Set(catalog.map((p) => p.country))].sort();
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
  const filtered = catalog
    .filter(
      (p) =>
        (!search ||
          normalize(`${p.name} ${p.club} ${p.nationality}`).includes(
            normalize(search),
          )) &&
        (!position || p.position === position) &&
        (!club || p.club === club) &&
        (!country || p.country === country) &&
        (!maxAge || (p.age !== null && p.age <= Number(maxAge))) &&
        (!maxFee || acquisitionCost(state, p) <= Number(maxFee)) &&
        (!favorites || state.favorites.includes(p.id)) &&
        (!viable ||
          (p.id !== state.lineup[selectedSlot] &&
            !eligibility(state, selectedSlot, p).length)),
    )
    .sort((a, b) =>
      sort === "fee"
        ? acquisitionCost(state, a) - acquisitionCost(state, b) ||
          playerScore(b, state) - playerScore(a, state)
        : sort === "age"
          ? (a.age ?? Infinity) - (b.age ?? Infinity) ||
            playerScore(b, state) - playerScore(a, state)
          : sort === "value"
            ? ownValue(b, state) - ownValue(a, state)
            : playerScore(b, state) - playerScore(a, state) ||
              a.name.localeCompare(b.name, "pt-BR"),
    );
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const visible = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const slot = getSlots(state.formation).find((s) => s.id === selectedSlot)!;
  const current = state.lineup[selectedSlot]
    ? findPlayer(state.lineup[selectedSlot]!)
    : null;
  const picks = compare.map(findPlayer);
  const extras =
    Number(!!club) + Number(!!country) + Number(!!maxAge) + Number(!!maxFee);
  function reset() {
    setSearch("");
    setPosition("");
    setClub("");
    setCountry("");
    setMaxAge("");
    setMaxFee("");
    setFavorites(false);
    setViable(false);
    setPage(1);
  }
  function toggleCompare(id: string) {
    setNotice("");
    if (compare.includes(id)) setCompare(compare.filter((v) => v !== id));
    else if (compare.length < 3) setCompare([...compare, id]);
    else setNotice("Compare até três atletas. Remova um para escolher outro.");
  }
  function compareButton(p: Player) {
    return (
      <button
        className={`compare-pick ${compare.includes(p.id) ? "picked" : ""}`}
        aria-label={`${compare.includes(p.id) ? "Remover da comparação" : "Comparar"} ${p.name}`}
        aria-pressed={compare.includes(p.id)}
        onClick={() => toggleCompare(p.id)}
      >
        {compare.includes(p.id) ? <Check size={15} /> : <Columns3 size={15} />}
        <span>{compare.includes(p.id) ? "Selecionado" : "Comparar"}</span>
      </button>
    );
  }
  function favoriteButton(p: Player) {
    return (
      <button
        className={`favorite ${state.favorites.includes(p.id) ? "saved" : ""}`}
        aria-label={`${state.favorites.includes(p.id) ? "Remover" : "Adicionar"} ${p.name} ${state.favorites.includes(p.id) ? "dos" : "aos"} favoritos`}
        aria-pressed={state.favorites.includes(p.id)}
        onClick={() => onFavorite(p.id)}
      >
        <Star
          size={17}
          fill={state.favorites.includes(p.id) ? "currentColor" : "none"}
        />
      </button>
    );
  }
  return (
    <>
      <section className="market-workspace" aria-label="Explorar jogadores">
        <div className="market-summary">
          <div>
            <span className="eyebrow">
              SCOUTING ·{" "}
              {state.clubId === "demo" ? "BASE FICTÍCIA" : "BASE COM FONTES"}
            </span>
            <h2>Encontre o nome certo.</h2>
            <p>
              <strong>{catalog.length} jogadores</strong> em {clubNames.length}{" "}
              clubes. Um mercado, muitas possibilidades.
            </p>
          </div>
          <div className="market-summary-meta">
            <span>
              <span className="tiny-status-dot" />
              {state.clubId === "demo"
                ? "Perfis fictícios para demonstração"
                : "Perfis com fonte oficial"}
            </span>
            <small>Notas e custos simulados</small>
          </div>
        </div>
        <div className="market-context">
          <span>
            <ArrowLeftRight size={16} />
            <span>
              Viabilidade para <strong>{positionNames[slot.position]}</strong>
              {current ? ` · ${current.name}` : " · vaga aberta"}
            </span>
          </span>
          <button onClick={onField}>
            Mudar posição
            <ArrowRight size={13} />
          </button>
        </div>
        <div className="market-discovery">
          <div className="market-search-row">
            <label className="search-field">
              <Search size={20} />
              <input
                type="search"
                aria-label="Buscar jogadores"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Quem você quer encontrar? Nome, clube ou país…"
              />
            </label>
            <button
              className={`filter-button ${advanced || extras ? "selected" : ""}`}
              onClick={() => setAdvanced(!advanced)}
              aria-expanded={advanced}
              aria-controls="market-advanced-filters"
            >
              <SlidersHorizontal size={17} />
              Filtros{extras > 0 && <b>{extras}</b>}
            </button>
          </div>
          <div
            className="market-position-tabs"
            aria-label="Atalhos por posição"
          >
            {[
              ["", "Todos"],
              ...Object.keys(positionNames).map((p) => [p, p]),
            ].map(([id, label]) => (
              <button
                className={position === id ? "active" : ""}
                key={id}
                aria-pressed={position === id}
                onClick={() => {
                  setPosition(id as Position | "");
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {advanced && (
            <div className="market-advanced" id="market-advanced-filters">
              <label>
                Clube
                <select
                  aria-label="Filtrar por clube"
                  value={club}
                  onChange={(e) => {
                    setClub(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Todos os clubes</option>
                  {clubNames.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                País da base
                <select
                  aria-label="Filtrar por país"
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Todos os países</option>
                  {countries.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Idade máxima
                <input
                  aria-label="Idade máxima"
                  type="number"
                  min="16"
                  max="60"
                  value={maxAge}
                  onChange={(e) => {
                    setMaxAge(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Sem limite"
                />
              </label>
              <label>
                Custo máximo <span>R$ milhões</span>
                <input
                  aria-label="Custo máximo em milhões"
                  type="number"
                  min="0"
                  max="10000"
                  step="0.01"
                  value={maxFee}
                  onChange={(e) => {
                    setMaxFee(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Sem limite"
                />
              </label>
            </div>
          )}
          <div className="market-results-toolbar">
            <div className="market-quick-filters">
              <button
                className={`filter-button ${favorites ? "selected" : ""}`}
                onClick={() => {
                  setFavorites(!favorites);
                  setPage(1);
                }}
                aria-pressed={favorites}
              >
                <Star size={15} />
                Favoritos
              </button>
              <button
                className={`filter-button ${viable ? "selected" : ""}`}
                onClick={() => {
                  setViable(!viable);
                  setPage(1);
                }}
                aria-pressed={viable}
              >
                <Check size={15} />
                Só opções viáveis
              </button>
              {(search || position || extras || favorites || viable) && (
                <button className="clear-filters" onClick={reset}>
                  Limpar
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="market-view-controls">
              <select
                aria-label="Ordenar jogadores"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as Sort);
                  setPage(1);
                }}
              >
                <option value="score">Maior nota</option>
                <option value="fee">Menor custo</option>
                <option value="age">Mais jovens</option>
                <option value="value">Maior valor atribuído</option>
              </select>
              <div className="view-toggle">
                <button
                  aria-label="Visualizar cards"
                  aria-pressed={mode === "cards"}
                  className={mode === "cards" ? "active" : ""}
                  onClick={() => setMode("cards")}
                >
                  <LayoutGrid size={17} />
                </button>
                <button
                  aria-label="Visualizar tabela"
                  aria-pressed={mode === "table"}
                  className={mode === "table" ? "active" : ""}
                  onClick={() => setMode("table")}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="market-result-count">
          <strong>{filtered.length} resultado(s)</strong>
          <span>
            {extras || position ? "Filtro personalizado" : "Explore o catálogo"}{" "}
            · página {safePage} de {pages}
          </span>
        </div>
        {notice && (
          <p className="comparison-notice" role="status">
            {notice}
          </p>
        )}
        {mode === "cards" ? (
          <div className="player-card-grid">
            {visible.map((p) => {
              const reasons = eligibility(state, selectedSlot, p);
              const starter = Object.values(state.lineup).includes(p.id);
              const owned = state.squadIds.includes(p.id);
              return (
                <article
                  className={`player-discovery-card ${compare.includes(p.id) ? "in-comparison" : ""}`}
                  key={p.id}
                >
                  <div className="player-card-top">
                    <span className="position-tag">{p.position}</span>
                    {favoriteButton(p)}
                  </div>
                  <button
                    className="player-card-identity"
                    onClick={() => onProfile(p)}
                    aria-label={`Ver perfil de ${p.name}`}
                  >
                    <Avatar key={p.id} player={p} large />
                    <h3>{p.name}</h3>
                    <p>
                      {p.club}
                      <span>·</span>
                      {p.country}
                    </p>
                  </button>
                  <div className="player-card-numbers">
                    <div>
                      <span>{p.real ? "NOTA DA EQUIPE" : "NOTA DEMO"}</span>
                      <strong>{gradeText(p, state)}</strong>
                    </div>
                    <div>
                      <span>IDADE</span>
                      <strong>
                        {p.age ?? "—"}
                        <small> anos</small>
                      </strong>
                    </div>
                    <div>
                      <span>{costOrigin(state, p).toUpperCase()}</span>
                      <strong className="player-card-fee">
                        {owned ? "No elenco" : money(acquisitionCost(state, p))}
                      </strong>
                    </div>
                  </div>
                  <div
                    className={`player-card-status ${reasons.length ? "restricted" : ""}`}
                  >
                    <i />
                    {starter
                      ? "Na sua escalação"
                      : owned
                        ? "Banco de reservas"
                        : (reasons[0] ?? "Viável para esta posição")}
                  </div>
                  <div className="player-card-actions">
                    {compareButton(p)}
                    <button onClick={() => onProfile(p)}>
                      Ver perfil
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <section className="panel market-panel">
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
                  {visible.map((p) => {
                    const reasons = eligibility(state, selectedSlot, p);
                    const starter = Object.values(state.lineup).includes(p.id);
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="table-player">
                            {favoriteButton(p)}
                            <Avatar player={p} />
                            <button
                              className="player-name"
                              onClick={() => onProfile(p)}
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
                        <td data-label="NOTA MC">
                          <span className="table-score">
                            {gradeText(p, state)}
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
                              starter
                                ? "tag"
                                : reasons.length
                                  ? "table-reason"
                                  : "available-tag"
                            }
                          >
                            {starter
                              ? "Escalado"
                              : state.squadIds.includes(p.id)
                                ? "Banco"
                                : (reasons[0] ?? "Viável")}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            {compareButton(p)}
                            <button
                              className="icon-button"
                              aria-label={`Avaliar ${p.name}`}
                              onClick={() => onEvaluate(p)}
                            >
                              <ClipboardList size={17} />
                            </button>
                            {!starter && !reasons.length && (
                              <button
                                className="icon-button green"
                                aria-label={`Simular troca por ${p.name}`}
                                onClick={() => onSwap(p)}
                              >
                                <ArrowLeftRight size={17} />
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
          </section>
        )}
        {!filtered.length && (
          <div className="panel empty-state">
            <Search size={32} />
            <h3>Nenhum jogador com esses critérios.</h3>
            <p>Tente ampliar o custo, a idade ou os clubes da busca.</p>
            <button className="button secondary" onClick={reset}>
              Limpar filtros
            </button>
          </div>
        )}
        <div className="market-pagination">
          <span>
            {filtered.length
              ? `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} de ${filtered.length} atletas`
              : "Nenhum resultado"}
            <small>Custos são hipóteses de simulação.</small>
          </span>
          <div>
            <button
              aria-label="Página anterior"
              disabled={safePage === 1}
              onClick={() => setPage(safePage - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              {safePage} / {pages}
            </span>
            <button
              aria-label="Próxima página"
              disabled={safePage === pages}
              onClick={() => setPage(safePage + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <button className="market-field-link" onClick={onField}>
            Escolher outra posição
            <ArrowRight size={14} />
          </button>
        </div>
      </section>
      {!!picks.length && (
        <div className="comparison-bar" aria-label="Seleção para comparação">
          <div className="comparison-selected">
            {picks.map((p) => (
              <button
                key={p.id}
                onClick={() => toggleCompare(p.id)}
                aria-label={`Remover ${p.name} da comparação`}
              >
                <Avatar player={p} />
                <span>{p.name}</span>
                <X size={12} />
              </button>
            ))}
          </div>
          <span className="comparison-capacity">{picks.length}/3 atletas</span>
          <button
            className="button primary"
            disabled={picks.length < 2}
            onClick={() => setComparing(true)}
          >
            <Columns3 size={16} />
            Comparar{picks.length > 1 ? ` (${picks.length})` : ""}
          </button>
          <button
            className="icon-button"
            aria-label="Limpar comparação"
            onClick={() => {
              setCompare([]);
              setNotice("");
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {comparing && (
        <Dialog
          title="Compare suas possibilidades"
          close={() => setComparing(false)}
          wide
        >
          <p className="comparison-intro">
            Compare o mesmo cenário. Nos jogadores reais, a nota é a avaliação
            da equipe. O custo considera o plano cadastrado ou a hipótese
            identificada, e quem já está no elenco.
          </p>
          <p className="comparison-swipe-hint">
            Deslize a tabela para ver todos os jogadores →
          </p>
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label="Dados dos jogadores comparados"
          >
            <table className="comparison-table">
              <thead>
                <tr>
                  <th scope="col">JOGADOR</th>
                  {picks.map((p) => (
                    <th key={p.id} scope="col">
                      <Avatar player={p} />
                      <strong>{p.name}</strong>
                      <span>{p.club}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["Posição", (p: Player) => positionNames[p.position]],
                  [
                    "Idade na base",
                    (p: Player) =>
                      p.age === null ? "Não informada" : `${p.age} anos`,
                  ],
                  [
                    "País da base",
                    (p: Player) =>
                      p.country === "--" ? "Não confirmado" : p.country,
                  ],
                  ["Nota da equipe / demo", (p: Player) => gradeText(p, state)],
                  [
                    "Custo inicial da simulação",
                    (p: Player) => money(acquisitionCost(state, p)),
                  ],
                  [
                    "Nosso valor",
                    (p: Player) =>
                      state.evaluations[p.id]
                        ? money(ownValue(p, state))
                        : "Não avaliado",
                  ],
                  [
                    "Neste cenário",
                    (p: Player) =>
                      p.id === state.lineup[selectedSlot]
                        ? "Titular atual"
                        : eligibility(state, selectedSlot, p).join(" · ") ||
                          "Viável",
                  ],
                ].map(([label, get]) => (
                  <tr key={label as string}>
                    <th scope="row">{label as string}</th>
                    {picks.map((p) => (
                      <td key={p.id}>{(get as (p: Player) => string)(p)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  {picks.map((p) => (
                    <td key={p.id}>
                      <button
                        className="button secondary"
                        onClick={() => {
                          setComparing(false);
                          onProfile(p);
                        }}
                      >
                        Ver perfil
                        <ArrowRight size={14} />
                      </button>
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </Dialog>
      )}
    </>
  );
}
