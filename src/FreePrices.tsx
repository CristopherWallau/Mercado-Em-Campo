import { useEffect, useState } from "react";
import { ArrowRight, Database, ExternalLink, RefreshCw } from "lucide-react";
import bundled from "./content/free-transfers.json";
import { players, positionNames } from "./data";
import type { Player, Position } from "./data";
import {
  FREE_MIN,
  FREE_SOURCE,
  FREE_STATUS,
  freeEstimate,
  freeBacktest,
  validateFree,
} from "./free-estimate";
import type { FreeCollection } from "./free-estimate";
import { dateText } from "./ui";
import { latestClosedWindow } from "./valuation";
const euro = (n: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);
type Feed = {
  data: FreeCollection;
  refreshing: boolean;
  lastAttempt: string;
  error: string | null;
};
export function FreePrices({ onProfile }: { onProfile: (p: Player) => void }) {
  const [feed, setFeed] = useState<Feed>({
    data: bundled as FreeCollection,
    refreshing: false,
    lastAttempt: bundled.retrievedAt,
    error: null,
  });
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("all");
  const [target, setTarget] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  async function load(force = false) {
    setLoading(true);
    try {
      const response = await fetch(
        force ? "/api/free-data/refresh" : "/api/free-data",
        { method: force ? "POST" : "GET" },
      );
      if (!response.ok) throw Error();
      const next = (await response.json()) as Feed;
      validateFree(next.data);
      setFeed(next);
      setMessage(
        force && !next.refreshing && !next.error
          ? "Consulta concluída. Confira a data de cobertura abaixo."
          : "",
      );
    } catch {
      setFeed((previous) => ({ ...previous, refreshing: false }));
      setMessage(
        "Consulta indisponível. Exibindo a cópia salva para a apresentação.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!feed.refreshing) return;
    const timer = setTimeout(() => void load(), 2000);
    return () => clearTimeout(timer);
  }, [feed]);
  useEffect(() => {
    if (target)
      document
        .getElementById("free-evidence")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [target]);
  const real = players.filter((p) => p.real);
  const results = real.map((p) => ({
    p,
    estimate: freeEstimate(p, feed.data),
  }));
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtered = results.filter(
    ({ p }) =>
      (position === "all" || p.position === position) &&
      normalize(p.name + " " + p.club).includes(normalize(query)),
  );
  const inspected = results.find(({ p }) => p.id === target);
  const validation = freeBacktest(feed.data);
  return (
    <section className="free-workspace">
      <div className="panel free-intro">
        <Database size={25} />
        <div>
          <span className="eyebrow">GRATUITO · PILOTO HISTÓRICO</span>
          <h2>Uma base, vários jogadores.</h2>
          <p>
            Faixas calculadas automaticamente com montantes noticiados em
            operações de clubes brasileiros. Sem cadastro de preço por jogador.
          </p>
          <button
            className="button secondary"
            disabled={loading || feed.refreshing}
            onClick={() => void load(true)}
          >
            <RefreshCw size={14} />
            {loading || feed.refreshing
              ? "Consultando fonte…"
              : "Atualizar fonte gratuita"}
          </button>
        </div>
      </div>
      <div className="warning free-caveat">
        <strong>
          Referência exploratória de operações, sem previsão validada de preço.
        </strong>
        <p>
          O histórico não informa modalidade nem percentual de direitos de todas
          as operações e pode incluir empréstimos. Não usamos as cotações de
          mercado do Transfermarkt. Contrato, desempenho e condições individuais
          ainda não entram neste piloto. O cálculo não altera custos, orçamento
          nem a nota financeira do cenário.
        </p>
        {validation.medianPercentageError !== null && (
          <p>
            Teste histórico: erro percentual absoluto mediano de{" "}
            {validation.medianPercentageError.toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
            %, em {validation.count} operações. O método ainda precisa melhorar
            antes de sustentar decisões de preço.
          </p>
        )}
      </div>
      <div className="free-source panel">
        <div>
          <span className="eyebrow">COBERTURA DA FONTE</span>
          <strong>Dados até {dateText(feed.data.through)}</strong>
          <p>
            {feed.data.deals.length} operações com montante positivo · moeda
            original da base: euro · consulta em{" "}
            {dateText(feed.data.retrievedAt.slice(0, 10))}
          </p>
          <p>
            {feed.data.upstreamPaused
              ? "O fornecedor pausou as atualizações. Consultar novamente não torna os dados mais recentes."
              : "A disponibilidade de novos registros depende da fonte."}{" "}
            {feed.data.through < (latestClosedWindow()?.endsOn ?? "9999-01-01")
              ? "Este recorte histórico não cobre a última janela brasileira cadastrada."
              : "Este piloto usa um histórico de quatro anos, em vez de restringir os comparáveis à última janela."}
          </p>
        </div>
        <div>
          <a href={FREE_SOURCE} target="_blank" rel="noreferrer">
            Base e licença CC0
            <ExternalLink size={13} />
          </a>
          <a href={FREE_STATUS} target="_blank" rel="noreferrer">
            Situação da atualização
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
      {(message || feed.error) && (
        <p className="bulk-notice" role="status">
          {feed.error ?? message}
        </p>
      )}
      <div className="free-metrics">
        <article className="panel">
          <strong>
            {results.filter((r) => r.estimate.median !== null).length}/
            {real.length}
          </strong>
          <span>Jogadores com amostra mínima</span>
        </article>
        <article className="panel">
          <strong>{FREE_MIN}–15</strong>
          <span>Jogadores distintos por faixa</span>
        </article>
        <article className="panel">
          <strong>Posição + idade</strong>
          <span>Critérios deste primeiro piloto</span>
        </article>
      </div>
      <section className="panel free-catalog">
        <div className="free-controls">
          <label>
            Buscar jogador
            <input
              type="search"
              aria-label="Buscar jogador na base gratuita"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nome ou clube"
            />
          </label>
          <label>
            Posição
            <select
              aria-label="Posição na base gratuita"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            >
              <option value="all">Todas as posições</option>
              {Object.entries(positionNames).map(([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="bulk-table-scroll">
          <table>
            <thead>
              <tr>
                <th>JOGADOR</th>
                <th>FAIXA HISTÓRICA · EUR</th>
                <th>MEDIANA</th>
                <th>AMOSTRA</th>
                <th>ANÁLISE</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ p, estimate }) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <small>
                      {p.club} · {positionNames[p.position as Position]}
                    </small>
                  </td>
                  <td>
                    {estimate.low === null
                      ? "Amostra insuficiente"
                      : `${euro(estimate.low)} – ${euro(estimate.high!)}`}
                  </td>
                  <td>
                    {estimate.median === null ? "—" : euro(estimate.median)}
                  </td>
                  <td>{estimate.comparables.length} operações</td>
                  <td>
                    <button
                      className="button secondary"
                      aria-label={`Ver comparáveis de ${p.name}`}
                      onClick={() => setTarget(p.id)}
                    >
                      Ver comparáveis
                      <ArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p>Nenhum jogador encontrado.</p>}
      </section>
      {inspected && (
        <section className="panel free-evidence" id="free-evidence">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">COMO CHEGAMOS À FAIXA</span>
              <h2>{inspected.p.name}</h2>
              <p>
                {positionNames[inspected.p.position]} ·{" "}
                {inspected.estimate.age ?? "Idade não confirmada"} anos na
                análise. Histórico de {dateText(inspected.estimate.start)} a{" "}
                {dateText(inspected.estimate.cutoff)}.
              </p>
            </div>
            <button
              className="button secondary"
              onClick={() => onProfile(inspected.p)}
            >
              Abrir perfil
              <ArrowRight size={14} />
            </button>
          </div>
          <p>
            Mesma posição, diferença de idade de até quatro anos na operação,
            até 15 jogadores distintos. Priorizamos a idade mais próxima e
            depois a operação mais recente. O próprio jogador é excluído pela
            data de nascimento. A faixa vai do percentil 25 ao 75 dos montantes
            observados; não é um intervalo de confiança nem preço pedido.
          </p>
          <div className="free-deals">
            {inspected.estimate.comparables.map((d) => (
              <article key={d.id}>
                <div>
                  <strong>{d.name}</strong>
                  <small>
                    {d.seller} → {d.buyer} · {dateText(d.date)}
                  </small>
                </div>
                <strong>{euro(d.feeEur)}</strong>
                <a href={d.source} target="_blank" rel="noreferrer">
                  Histórico da fonte
                  <ExternalLink size={12} />
                </a>
              </article>
            ))}
          </div>
          {!inspected.estimate.comparables.length && (
            <p>Sem operações compatíveis neste recorte.</p>
          )}
        </section>
      )}
      <details className="panel free-method">
        <summary>Método, limitações e teste histórico</summary>
        <p>
          Versão: histórico BR por idade e posição, v1. Usamos somente o campo
          de montante da operação, datas, posição e nascimento. Valores zero e
          desconhecidos são excluídos; não significam o mesmo. Cotações, notas
          fictícias, orçamento e opinião da equipe não entram no cálculo. As
          posições da fonte refletem o cadastro disponível, não necessariamente
          a função na data de cada operação. A amostra cobre clubes selecionados
          e atletas presentes no conjunto, não todo o mercado brasileiro.
        </p>
        <p>
          Teste temporal: operações de {validation.split.slice(0, 4)} separadas
          do histórico anterior, excluindo o próprio jogador. {validation.count}{" "}
          de {validation.testCount} operações tiveram comparáveis suficientes.
        </p>
        {validation.medianPercentageError !== null && (
          <p>
            Erro percentual absoluto mediano:{" "}
            {validation.medianPercentageError.toFixed(1)}%. Referência simples
            de mediana geral: {validation.baselinePercentageError!.toFixed(1)}%.
            Erro absoluto mediano: {euro(validation.medianAbsoluteEur!)}. Quanto
            menor, melhor. São resultados históricos limitados, não garantia
            para negociações futuras.
          </p>
        )}
        <p>
          Salários, bônus, participação adquirida e separação entre empréstimo e
          compra não estão disponíveis de forma consistente. Os valores
          permanecem em euros, sem conversão ou correção por inflação presumida.
          Este piloto não substitui a pesquisa estrita da última janela.
        </p>
      </details>
    </section>
  );
}
