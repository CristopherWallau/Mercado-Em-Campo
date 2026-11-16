import { lazy, Suspense, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  FileSearch,
  Info,
  Search,
  ShieldCheck,
} from "lucide-react";
import { players } from "./data";
import type { Player } from "./data";
import {
  estimateTarget,
  globalExclusions,
  latestClosedWindow,
  MIN_COMPARABLES,
  pilotTargets,
  research,
  targetFromPlayer,
  todayInBrazil,
} from "./valuation";
import type { ResearchDeal, Target } from "./valuation";
import { dateText, Dialog, money } from "./ui";
import type { AppState } from "./domain";
import { ExternalReferences } from "./Scouting";
import { BulkScouting } from "./BulkScouting";
const FreePrices = lazy(() =>
  import("./FreePrices").then((module) => ({ default: module.FreePrices })),
);

const kindLabels = {
  permanent: "Compra definitiva",
  loan: "Empréstimo",
  free: "Sem taxa",
  unknown: "Modalidade a confirmar",
};
const reviewLabels = {
  reviewed: "Fonte conferida",
  pending: "Dados incompletos",
  conflict: "Divergência entre fontes",
};
export function reportedFee(d: ResearchDeal) {
  if (d.fee.amount === null) return "Não divulgado";
  const unit =
    d.fee.currency === "EUR" ? "€" : d.fee.currency === "USD" ? "US$" : "R$";
  return `${unit} ${d.fee.amount.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} mi`;
}
function downloadJson(value: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function EvidenceDialog({
  deal,
  close,
}: {
  deal: ResearchDeal;
  close: () => void;
}) {
  return (
    <Dialog title={`Negociação · ${deal.playerName}`} close={close} wide>
      <div className="deal-detail-summary">
        <strong>{reportedFee(deal)}</strong>
        <span>{reviewLabels[deal.review]}</span>
        <p>
          {deal.seller ?? "Origem não confirmada"} → {deal.buyer}
        </p>
      </div>
      <dl className="deal-detail-grid">
        <div>
          <dt>Modalidade</dt>
          <dd>{kindLabels[deal.kind]}</dd>
        </div>
        <div>
          <dt>Direitos adquiridos</dt>
          <dd>
            {deal.rightsPct === null ? "Não confirmado" : `${deal.rightsPct}%`}
          </dd>
        </div>
        <div>
          <dt>Idade na negociação</dt>
          <dd>{deal.age === null ? "Não confirmada" : `${deal.age} anos`}</dd>
        </div>
        <div>
          <dt>Anúncio</dt>
          <dd>
            {deal.announcedOn
              ? dateText(deal.announcedOn)
              : "Data não confirmada"}
          </dd>
        </div>
        <div>
          <dt>Composição</dt>
          <dd>
            {deal.fee.basis === "fixed"
              ? "Parcela fixa noticiada"
              : deal.fee.basis === "accounting-total"
                ? "Total contábil"
                : deal.fee.basis === "headline"
                  ? "Composição ainda não isolada"
                  : "Valor não divulgado"}
          </dd>
        </div>
        <div>
          <dt>Bônus na moeda original</dt>
          <dd>
            {deal.fee.bonuses === null
              ? "Não confirmado"
              : `${deal.fee.bonuses.toLocaleString("pt-BR")} mi ${deal.fee.currency}`}
          </dd>
        </div>
      </dl>
      <p className="deal-notes">{deal.notes}</p>
      <div className="deal-evidence-list">
        {deal.evidence.map((e, i) => (
          <article key={`${e.url}-${i}`}>
            <span className="eyebrow">
              {e.type === "official" ? "FONTE OFICIAL" : "VALOR NOTICIADO"} ·{" "}
              {e.publisher}
            </span>
            <p>{e.note}</p>
            <small>
              {e.publishedOn
                ? `Publicada em ${dateText(e.publishedOn)}`
                : "Data de publicação não confirmada"}{" "}
              · Consultada em {dateText(e.checkedAt)}
            </small>
            <a href={e.url} target="_blank" rel="noreferrer">
              Abrir documento original
              <ExternalLink size={13} />
            </a>
          </article>
        ))}
      </div>
    </Dialog>
  );
}

export function ValuationCard({
  player,
  onResearch,
}: {
  player: Player;
  onResearch: () => void;
}) {
  if (!player.real) return null;
  const result = estimateTarget(targetFromPlayer(player));
  return (
    <section className="panel profile-valuation">
      <div className="insights-heading">
        <FileSearch size={18} />
        <h3>Estimativa MC · comparáveis da janela</h3>
      </div>
      <strong>
        {result.status === "reference"
          ? `${money(result.low!)} – ${money(result.high!)}`
          : result.status === "outside-pilot"
            ? "Piloto de centroavantes"
            : "Base insuficiente para estimar"}
      </strong>
      <p>
        {result.status === "outside-pilot"
          ? "A primeira versão pesquisa centroavantes. As outras posições continuam com custo simulado."
          : `${result.comparable.length} de ${MIN_COMPARABLES} comparáveis necessários. Só entram compras definitivas de 100% dos direitos com valor fixo documentado.`}
      </p>
      <button className="button secondary" onClick={onResearch}>
        Ver pesquisa e fontes
        <ArrowRight size={15} />
      </button>
    </section>
  );
}

export function Valuation({
  state,
  onReference,
  onBatch,
  onStrategy,
  selectedSlot,
  initialTarget,
  onProfile,
  onEvaluate,
}: {
  state: AppState;
  onReference: (p: Player) => void;
  onBatch: (s: AppState) => void;
  onStrategy: () => void;
  selectedSlot: string;
  initialTarget?: string;
  onProfile: (p: Player) => void;
  onEvaluate: (p: Player, source: string) => void;
}) {
  const targets = pilotTargets(players);
  const [targetId, setTargetId] = useState(
    targets.some((t) => t.id === initialTarget)
      ? initialTarget!
      : targets[0].id,
  );
  const [tab, setTab] = useState<
    "automatic" | "external" | "bulk" | "estimates" | "deals" | "method"
  >(initialTarget ? "estimates" : "automatic");
  const [bulkMode, setBulkMode] = useState<"import" | "assess">("import");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [showOutside, setShowOutside] = useState(false);
  const [detail, setDetail] = useState<ResearchDeal | null>(null);
  const asOf = todayInBrazil();
  const window = latestClosedWindow(asOf);
  const target: Target = targets.find((t) => t.id === targetId)!;
  const result = estimateTarget(target, asOf);
  const observed = research.deals.find(
    (d) => d.catalogPlayerId === target.id || d.id === target.id,
  );
  const catalogPlayer = players.find((p) => p.id === target.id);
  const windowDeals = research.deals.filter(
    (d) => d.windowId === window?.id && d.windowConfirmed,
  );
  const eligible = window
    ? windowDeals.filter((d) => !globalExclusions(d, window, asOf).length)
    : [];
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const visible = (showOutside ? research.deals : windowDeals).filter(
    (d) =>
      normalize(`${d.playerName} ${d.buyer} ${d.seller ?? ""}`).includes(
        normalize(query),
      ) &&
      (filter === "all" ||
        (filter === "CA" && d.position === "CA") ||
        (filter === "conflict" && d.review === "conflict") ||
        (filter === "eligible" &&
          !!window &&
          !globalExclusions(d, window, asOf).length)),
  );
  function exportEstimate() {
    downloadJson(
      {
        generatedOn: asOf,
        sourceSnapshot: research.checkedAt,
        target: result.target,
        window: result.window,
        method: result.method,
        status: result.status,
        rangeBrlMillions:
          result.low === null
            ? null
            : { low: result.low, median: result.median, high: result.high },
        comparables: result.comparable,
        excluded: result.matching.filter((m) => m.reasons.length),
        limitations: result.limitations,
      },
      `pesquisa-${target.id}-${asOf}.json`,
    );
  }
  return (
    <section className="valuation-page">
      {tab !== "automatic" && tab !== "external" && tab !== "bulk" && (
        <>
          <div className="valuation-window panel">
            <span className="valuation-window-icon">
              <CalendarDays size={24} />
            </span>
            <div>
              <span className="eyebrow">
                ÚLTIMA JANELA CONCLUÍDA CADASTRADA
              </span>
              <h2>{window?.label ?? "Nenhuma janela concluída"}</h2>
              <p>
                {window
                  ? `Internacional: ${dateText(window.internationalStartsOn)} a ${dateText(window.endsOn)} · Série A nacional: início em ${dateText(window.startsOn)}.`
                  : "Cadastre e confira o calendário antes de estimar."}
              </p>
              <small>
                Consulta das fontes: {dateText(research.checkedAt)} ·
                Atualização da base por curadoria.
              </small>
            </div>
            {window && (
              <a href={window.sourceUrl} target="_blank" rel="noreferrer">
                Calendário CBF
                <ExternalLink size={14} />
              </a>
            )}
          </div>
          {result.stale && (
            <div className="warning" role="alert">
              O calendário cadastrado termina em 2026. É necessário conferir as
              próximas janelas na CBF antes de apresentar este recorte como
              atual.
            </div>
          )}
          <div className="valuation-metrics">
            <article className="panel">
              <strong>{windowDeals.length}</strong>
              <span>Registros do recorte</span>
            </article>
            <article className="panel">
              <strong>{eligible.length}</strong>
              <span>Comparáveis prontos para o piloto</span>
            </article>
            <article className="panel">
              <strong>
                {windowDeals.filter((d) => d.review === "conflict").length}
              </strong>
              <span>Casos com divergências</span>
            </article>
            <article className="panel">
              <strong>{targets.length}</strong>
              <span>Centroavantes em análise</span>
            </article>
          </div>
        </>
      )}
      <div
        className="valuation-tabs"
        role="tablist"
        aria-label="Pesquisa de preços"
      >
        {[
          ["automatic", "Automático grátis"],
          ["external", "Valores externos"],
          ["bulk", "Em lote"],
          ["estimates", "Estimativas"],
          ["deals", "Negociações"],
          ["method", "Como calculamos"],
        ].map(([id, label]) => (
          <button
            key={id}
            id={`valuation-tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`valuation-panel-${id}`}
            onClick={() => setTab(id as typeof tab)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "automatic" && (
        <div
          role="tabpanel"
          id="valuation-panel-automatic"
          aria-labelledby="valuation-tab-automatic"
        >
          <Suspense
            fallback={
              <p className="scouting-description" role="status">
                Carregando base gratuita…
              </p>
            }
          >
            <FreePrices onProfile={onProfile} />
          </Suspense>
        </div>
      )}
      {tab === "external" && (
        <div
          role="tabpanel"
          id="valuation-panel-external"
          aria-labelledby="valuation-tab-external"
        >
          <ExternalReferences
            state={state}
            onReference={onReference}
            onProfile={onProfile}
            onBulk={(mode) => {
              setBulkMode(mode);
              setTab("bulk");
            }}
          />
        </div>
      )}
      {tab === "bulk" && (
        <div
          role="tabpanel"
          id="valuation-panel-bulk"
          aria-labelledby="valuation-tab-bulk"
        >
          <BulkScouting
            key={bulkMode}
            initialMode={bulkMode}
            state={state}
            selectedSlot={selectedSlot}
            onApply={onBatch}
            onStrategy={onStrategy}
          />
        </div>
      )}
      {tab === "estimates" && (
        <div
          role="tabpanel"
          id="valuation-panel-estimates"
          aria-labelledby="valuation-tab-estimates"
        >
          <div className="valuation-estimate-grid">
            <section className="panel valuation-result">
              <label>
                Jogador do piloto
                <select
                  aria-label="Jogador do piloto"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                >
                  {targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.club}
                    </option>
                  ))}
                </select>
              </label>
              <span className="eyebrow">
                REFERÊNCIA PARA 100% DOS DIREITOS · R$
              </span>
              <h2>
                {result.status === "reference"
                  ? `${money(result.low!)} – ${money(result.high!)}`
                  : "Ainda sem estimativa"}
              </h2>
              <p className="valuation-result-caption">
                {result.status === "reference"
                  ? `Mediana dos comparáveis: ${money(result.median!)}. Faixa observada; sem validação preditiva.`
                  : `Encontramos ${result.comparable.length} comparáveis compatíveis. O mínimo é ${MIN_COMPARABLES}; dados ausentes permanecem sem valor.`}
              </p>
              <div className="valuation-criteria">
                <h3>Critérios necessários para entrar no cálculo</h3>
                <span>
                  <Check size={14} />
                  Mesma posição: centroavante
                </span>
                <span>
                  <Check size={14} />
                  Idade com diferença de até 4 anos
                </span>
                <span>
                  <Check size={14} />
                  Compra definitiva de 100% dos direitos
                </span>
                <span>
                  <Check size={14} />
                  Taxa fixa em reais documentada
                </span>
                <span>
                  <Check size={14} />
                  Mesma janela e destino na Série A
                </span>
              </div>
              {observed && (
                <div className="valuation-observation">
                  <span>
                    Última negociação pesquisada ·{" "}
                    {reviewLabels[observed.review]}
                  </span>
                  <strong>
                    {reportedFee(observed)} ·{" "}
                    {observed.rightsPct === null
                      ? "participação a confirmar"
                      : `${observed.rightsPct}% dos direitos`}
                  </strong>
                  <p>
                    É um valor publicado sobre uma negociação; não é uma
                    estimativa gerada pelo app.
                  </p>
                  <button onClick={() => setDetail(observed)}>
                    Conferir versões e fontes
                    <ExternalLink size={13} />
                  </button>
                </div>
              )}
              <div className="valuation-result-actions">
                {catalogPlayer && (
                  <button
                    className="button secondary"
                    onClick={() =>
                      onEvaluate(catalogPlayer, observed?.evidence[0].url ?? "")
                    }
                  >
                    Registrar meu valor
                    <ArrowRight size={14} />
                  </button>
                )}
                <button className="button secondary" onClick={exportEstimate}>
                  <Download size={15} />
                  Exportar pesquisa
                </button>
                {players.some((p) => p.id === target.id) && (
                  <button
                    className="button primary"
                    onClick={() =>
                      onProfile(players.find((p) => p.id === target.id)!)
                    }
                  >
                    Ver perfil
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </section>
            <aside className="panel valuation-explanation">
              <span className="valuation-explanation-icon">
                <ShieldCheck size={25} />
              </span>
              <h3>Um número precisa de evidências.</h3>
              <p>
                Não usamos a nota fictícia, o orçamento do seu time ou a opinião
                da equipe para fabricar um preço.
              </p>
              <p>
                Compras parciais não são multiplicadas para simular 100%.
                Empréstimos, negócios desfeitos e valores conflitantes ficam
                fora do cálculo.
              </p>
              <div>
                <Info size={16} />
                <p>
                  Os custos do campo continuam identificados como simulação.
                  Esta pesquisa ainda não substitui esses custos
                  automaticamente.
                </p>
              </div>
            </aside>
          </div>
          <section className="panel valuation-audit">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">COMPARÁVEIS E EXCLUSÕES</span>
                <h2>O que entrou na análise de {target.name}</h2>
                <p>
                  Inclui casos de outras datas para explicar por que não
                  pertencem ao recorte.
                </p>
              </div>
            </div>
            <div className="valuation-audit-list">
              {result.matching.map(({ deal, reasons }) => (
                <article key={deal.id}>
                  <div>
                    <strong>{deal.playerName}</strong>
                    <small>
                      {deal.seller ?? "Origem não confirmada"} → {deal.buyer}
                    </small>
                  </div>
                  <span
                    className={`valuation-audit-status ${reasons.length ? "" : "eligible"}`}
                  >
                    {reasons[0] ?? "Incluído na referência"}
                  </span>
                  <button onClick={() => setDetail(deal)}>
                    Ver fontes
                    <ExternalLink size={13} />
                  </button>
                  <details>
                    <summary>
                      {reasons.length
                        ? `Ver ${reasons.length} motivo(s)`
                        : "Condições conferidas"}
                    </summary>
                    {reasons.length ? (
                      <ul>
                        {reasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>
                        Taxa fixa documentada e critérios do piloto atendidos.
                      </p>
                    )}
                  </details>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
      {tab === "deals" && (
        <section
          role="tabpanel"
          id="valuation-panel-deals"
          aria-labelledby="valuation-tab-deals"
        >
          <div className="valuation-deal-toolbar panel">
            <label className="search-field">
              <Search size={18} />
              <input
                type="search"
                aria-label="Buscar negociações"
                placeholder="Jogador, clube de origem ou destino…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Filtrar negociações"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Todas as modalidades</option>
              <option value="CA">Centroavantes</option>
              <option value="conflict">Com divergências</option>
              <option value="eligible">Prontas para o cálculo</option>
            </select>
            <label className="valuation-outside">
              <input
                type="checkbox"
                checked={showOutside}
                onChange={(e) => setShowOutside(e.target.checked)}
              />
              Incluir registros fora do recorte
            </label>
          </div>
          <p className="valuation-list-caption">
            {visible.length} registros. Valores noticiados representam a
            participação negociada; a composição pode estar incompleta.
          </p>
          <div className="valuation-deal-grid">
            {visible.map((d) => (
              <article className="panel valuation-deal-card" key={d.id}>
                <div>
                  <span className={`valuation-review ${d.review}`}>
                    {reviewLabels[d.review]}
                  </span>
                  <span className="position-tag">
                    {d.position ?? "A conferir"}
                  </span>
                </div>
                <h3>{d.playerName}</h3>
                <p>{d.buyer}</p>
                <strong>{reportedFee(d)}</strong>
                <small>
                  {kindLabels[d.kind]} ·{" "}
                  {d.rightsPct === null
                    ? "Direitos não confirmados"
                    : `${d.rightsPct}% dos direitos`}
                </small>
                <p className="valuation-deal-note">{d.notes}</p>
                <button onClick={() => setDetail(d)}>
                  Conferir fontes e composição
                  <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
          {!visible.length && (
            <div className="panel empty-state">
              <FileSearch size={30} />
              <h3>Nenhuma negociação com esses critérios.</h3>
              <p>Amplie a busca ou consulte os casos com dados incompletos.</p>
            </div>
          )}
        </section>
      )}
      {tab === "method" && (
        <section
          className="panel valuation-method"
          role="tabpanel"
          id="valuation-panel-method"
          aria-labelledby="valuation-tab-method"
        >
          <span className="eyebrow">MÉTODO {result.method}</span>
          <h2>Comparar primeiro. Estimar com limites.</h2>
          <ol>
            <li>
              <strong>Escolher a janela.</strong> Usamos a última janela
              cadastrada cujo encerramento já passou no horário de Brasília. A
              base não é atualizada por scraping em segundo plano.
            </li>
            <li>
              <strong>Conferir a negociação.</strong> Registramos fonte, data de
              publicação, consulta, modalidade, moeda, parcela fixa, bônus e
              participação adquirida. Não divulgado é diferente de zero.
            </li>
            <li>
              <strong>Selecionar comparáveis.</strong> Centroavantes com
              diferença de até quatro anos, compras definitivas de 100% dos
              direitos, destino na Série A e valores fixos documentados em
              reais. Usamos a conversão publicada na fonte, sem câmbio
              inventado.
            </li>
            <li>
              <strong>Calcular a referência.</strong> Com pelo menos três
              comparáveis independentes, mostramos mínimo, mediana e máximo. O
              jogador analisado não entra como comparável de si mesmo. Sem três
              casos, não há preço gerado.
            </li>
            <li>
              <strong>Validar depois.</strong> Ainda faltam contrato restante e
              desempenho anterior às negociações. Não atribuímos coeficientes a
              esses campos ausentes. O método não foi validado contra
              negociações futuras.
            </li>
          </ol>
          <p>
            Uma janela nova exige cadastrar as datas verificadas e coletar novos
            negócios. Se não houver casos suficientes, não puxamos uma janela
            antiga silenciosamente.
          </p>
          <p>
            O valor da sua equipe continua sendo uma opinião independente. A
            estimativa não altera o orçamento ou os custos simulados do campo.
          </p>
          <a
            href="https://www.mdpi.com/2227-7072/12/3/93"
            target="_blank"
            rel="noreferrer"
          >
            Pesquisa de referência sobre avaliação por transferências
            <ExternalLink size={14} />
          </a>
          <button
            className="button secondary"
            onClick={() =>
              downloadJson(
                research,
                `base-negociacoes-${research.checkedAt}.json`,
              )
            }
          >
            <Download size={15} />
            Exportar base com fontes
          </button>
        </section>
      )}
      {detail && <EvidenceDialog deal={detail} close={() => setDetail(null)} />}
    </section>
  );
}
