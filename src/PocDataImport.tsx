import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { previewObservations, observationTemplate } from "./poc-data-import";
import type { ObservationPreview } from "./poc-data-import";
import type { PocConfig } from "./poc";
import { derivedObservation, observationMetrics } from "./poc-observations";
import type { PocObservation, ObservationMetric } from "./poc-observations";

export function PocObservationCard({
  observation,
}: {
  observation: PocObservation;
}) {
  const derived = derivedObservation(observation);
  const n = (value: number | null) =>
    value === null
      ? "Não informado"
      : value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const metrics = (
    Object.keys(observationMetrics) as ObservationMetric[]
  ).filter((k) => observation.metrics[k] !== null);
  return (
    <section className="poc-observation">
      <h3>Estatísticas anexadas · {observation.season}</h3>
      <p>
        {observation.competition} · {n(observation.minutes)} minutos ·{" "}
        {n(observation.appearances)} jogos
      </p>
      <div className="bulk-table-scroll">
        <table>
          <thead>
            <tr>
              <th>INDICADOR</th>
              <th>TOTAL</th>
              <th>POR 90 MIN</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((k) => (
              <tr key={k}>
                <td>{observationMetrics[k]}</td>
                <td>{n(observation.metrics[k])}</td>
                <td>{n(derived.per90[k])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {derived.aerialSuccessPct !== null && (
        <p>Sucesso nos duelos aéreos: {n(derived.aerialSuccessPct)}%</p>
      )}
      {derived.groundSuccessPct !== null && (
        <p>Sucesso nos duelos no chão: {n(derived.groundSuccessPct)}%</p>
      )}
      <p>
        Consulta informada:{" "}
        {observation.checkedOn.split("-").reverse().join("/")} ·{" "}
        <a href={observation.source} target="_blank" rel="noreferrer">
          Fonte informada
          <ExternalLink size={12} />
        </a>
      </p>
      {derived.warnings.map((w) => (
        <p className="poc-observation-warning" key={w}>
          {w}
        </p>
      ))}
      <small>
        Taxa por 90 = total × 90 ÷ minutos. Estes indicadores são evidências;
        não substituem automaticamente as notas da equipe.
      </small>
    </section>
  );
}
export function PocDataImport({
  config,
  onApply,
  onReuse,
}: {
  config: PocConfig;
  onApply: (
    rows: ObservationPreview[],
    lines: number[],
    overwrite: boolean,
  ) => number;
  onReuse: (overwrite: boolean) => number;
}) {
  const [text, setText] = useState("");
  const [locale, setLocale] = useState<"pt-BR" | "en-US">("pt-BR");
  const [rows, setRows] = useState<ObservationPreview[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [overwrite, setOverwrite] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const covered = config.selected.filter(
    (id) => config.inputs[id].observation,
  ).length;
  const reset = (value: string) => {
    setText(value);
    setRows([]);
    setSelected([]);
    setMessage("");
    setError("");
    setOverwrite(false);
    setPage(0);
  };
  const perform = (work: () => number) => {
    try {
      const count = work();
      setError("");
      setMessage(
        `${count} jogador(es) atualizado(s). Notas, custos e disponibilidade foram preservados. Revise a avaliação antes de registrar outra rodada.`,
      );
      setRows([]);
      setSelected([]);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  function downloadTemplate() {
    const url = URL.createObjectURL(
      new Blob([observationTemplate()], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "estatisticas-15-jogadores.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section
      className="panel poc-data-import"
      aria-label="Importação de estatísticas do estudo"
    >
      <span className="eyebrow">DADOS ESPORTIVOS EM LOTE</span>
      <h2>Estatísticas em lote.</h2>
      <p>
        {covered} de {config.selected.length} jogadores do grupo com dados
        anexados. Uma planilha pode atualizar os quinze jogadores dos três
        grupos.
      </p>
      <details className="poc-import-details">
        <summary>Importar ou atualizar estatísticas</summary>
        <p>
          Importe CSV ou cole células da planilha. Os dados ficam na base deste
          navegador, separados por conta, e podem ser reaproveitados nos três
          grupos. Cada linha precisa de ID, período, competição, minutos, fonte
          e data de consulta. Informe totais; campos vazios continuam
          desconhecidos.
        </p>
        <p>
          O cálculo por 90 minutos é automático. Não há coleta periódica, nota
          esportiva automática ou confirmação da fonte pela importação.
        </p>
        <div className="poc-import-actions">
          <button className="button secondary" onClick={downloadTemplate}>
            <Download size={15} />
            Baixar modelo dos 15 jogadores
          </button>
          <button
            className="button secondary"
            onClick={async () => {
              try {
                const response = await fetch(
                  "/dados/exemplo-estatisticas-arce.csv",
                );
                if (!response.ok) throw Error("Exemplo parcial indisponível.");
                reset(await response.text());
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Carregar exemplo real parcial · Arce
          </button>
        </div>
        <p>
          O exemplo contém somente dados publicados de Arce, consultados em
          18/11/2026. Os demais jogadores permanecem sem estatísticas até uma
          importação documentada.
        </p>
        <div className="poc-form-grid">
          <label>
            Arquivo CSV/TSV · até 2 MB
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              aria-label="Arquivo de estatísticas do estudo"
              onChange={async (e) => {
                try {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2_000_000)
                    throw Error("Use um arquivo de até 2 MB.");
                  reset(await file.text());
                } catch (e) {
                  setError((e as Error).message);
                }
                e.target.value = "";
              }}
            />
          </label>
          <label>
            Formato dos números
            <select
              aria-label="Formato numérico das estatísticas"
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value as typeof locale);
                setRows([]);
                setSelected([]);
                setError("");
              }}
            >
              <option value="pt-BR">Brasileiro · 2.525 e 1,5</option>
              <option value="en-US">Inglês · 2,525 e 1.5</option>
            </select>
          </label>
        </div>
        <label>
          Conteúdo da planilha
          <textarea
            aria-label="Conteúdo das estatísticas em lote"
            rows={5}
            maxLength={2_000_000}
            value={text}
            onChange={(e) => reset(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="poc-import-actions">
          <button
            className="button secondary"
            disabled={!text.trim()}
            onClick={() => {
              try {
                const next = previewObservations(text, locale);
                setRows(next);
                setSelected(next.filter((r) => !r.error).map((r) => r.line));
                setError("");
                setMessage("");
                setPage(0);
              } catch (e) {
                setError((e as Error).message);
                setRows([]);
              }
            }}
          >
            Conferir estatísticas antes de importar
          </button>
          <button
            className="button secondary"
            onClick={() => perform(() => onReuse(overwrite))}
          >
            Atualizar grupo com a base salva
          </button>
        </div>
        <label className="poc-import-overwrite">
          <input
            type="checkbox"
            aria-label="Permitir substituir estatísticas existentes"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
          />
          Permitir substituir estatísticas existentes, inclusive período e fonte
        </label>
        {rows.length > 0 && (
          <>
            <p>
              {rows.filter((r) => !r.error).length} linhas válidas ·{" "}
              {rows.filter((r) => r.error).length} com erro · {selected.length}{" "}
              selecionadas. Só as linhas selecionadas serão aplicadas.
            </p>
            <div className="bulk-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>USAR</th>
                    <th>LINHA / JOGADOR</th>
                    <th>PERÍODO</th>
                    <th>MINUTOS</th>
                    <th>SITUAÇÃO</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(page * 20, page * 20 + 20).map((row) => (
                    <tr key={row.line}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Importar estatísticas da linha ${row.line}`}
                          checked={selected.includes(row.line)}
                          disabled={!!row.error}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked
                                ? [...selected, row.line]
                                : selected.filter((line) => line !== row.line),
                            )
                          }
                        />
                      </td>
                      <td>
                        {row.line} · {row.name || row.id}
                      </td>
                      <td>
                        {row.observation
                          ? `${row.observation.season} · ${row.observation.competition}`
                          : "—"}
                      </td>
                      <td>{row.observation?.minutes ?? "—"}</td>
                      <td>{row.error ?? "Pronta para importar"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 20 && (
              <div className="poc-import-actions">
                <button
                  className="button secondary"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Linhas anteriores
                </button>
                <span>
                  Página {page + 1} de {Math.ceil(rows.length / 20)}
                </span>
                <button
                  className="button secondary"
                  disabled={(page + 1) * 20 >= rows.length}
                  onClick={() => setPage(page + 1)}
                >
                  Próximas linhas
                </button>
              </div>
            )}
            <button
              className="button primary"
              disabled={!selected.length}
              onClick={() => perform(() => onApply(rows, selected, overwrite))}
            >
              Aplicar estatísticas selecionadas
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="bulk-notice error">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="bulk-notice">
            {message}
          </p>
        )}
      </details>
    </section>
  );
}
