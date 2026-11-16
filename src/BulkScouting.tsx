import { useState } from "react";
import {
  Check,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import { players, positionNames } from "./data";
import type { AppState } from "./domain";
import { eligibility } from "./domain";
import { getSlots, compatible } from "./formations";
import {
  assessmentKey,
  contextualRecommendation,
  criterionLabels,
} from "./recommendation";
import type { ExternalReference } from "./recommendation";
import {
  applyBulk,
  previewBulk,
  referenceTemplate,
  applyAssessmentBatch,
} from "./bulk-import";
import type { BulkDefaults, BulkRow, AssessmentScores } from "./bulk-import";
import { money, scoreText } from "./ui";

function saveTemplate(content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "modelo-referencias-mercado.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const initialDefaults: BulkDefaults = {
  provider: "Outro",
  currency: "BRL",
  asOf: "",
  source: "",
  conditions: "Condições da estimativa não especificadas na planilha.",
  rightsPct: 100,
  amountUnit: "millions",
  locale: "pt-BR",
  rateToBrl: "",
  fxDate: "",
  fxSource: "",
};
export function BulkScouting({
  state,
  selectedSlot,
  onApply,
  onStrategy,
  initialMode = "import",
}: {
  state: AppState;
  selectedSlot: string;
  onApply: (s: AppState) => void;
  onStrategy: () => void;
  initialMode?: "import" | "assess";
}) {
  const [mode, setMode] = useState<"import" | "assess">(initialMode);
  return (
    <section className="bulk-workspace">
      <div className="bulk-heading panel">
        <FileSpreadsheet size={25} />
        <div>
          <h2>Seu elenco, de uma vez.</h2>
          <p>
            Importe referências e custos com dados comuns preenchidos uma vez.
            Avalie vários candidatos na mesma tabela.
          </p>
        </div>
      </div>
      <div className="bulk-mode">
        <button
          aria-pressed={mode === "import"}
          onClick={() => setMode("import")}
        >
          Importar planilha
        </button>
        <button
          aria-pressed={mode === "assess"}
          onClick={() => setMode("assess")}
        >
          Avaliar em tabela
        </button>
      </div>
      {mode === "import" ? (
        <BulkImport state={state} onApply={onApply} />
      ) : (
        <BulkAssessment
          state={state}
          initialSlot={selectedSlot}
          onApply={onApply}
          onStrategy={onStrategy}
        />
      )}
    </section>
  );
}
function BulkImport({
  state,
  onApply,
}: {
  state: AppState;
  onApply: (s: AppState) => void;
}) {
  const [page, setPage] = useState(0);
  const [defaults, setDefaults] = useState(initialDefaults);
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const [overwrite, setOverwrite] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const [extras, setExtras] = useState("");
  const [scope, setScope] = useState("club");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fileName, setFileName] = useState("Dados colados");
  function invalidate() {
    setPage(0);
    setRows([]);
    setSelected([]);
    setError("");
    setMessage("");
  }
  function changeDefault<K extends keyof BulkDefaults>(
    key: K,
    value: BulkDefaults[K],
  ) {
    setDefaults({ ...defaults, [key]: value });
    invalidate();
  }
  function preview(next = overrides, mappedLine?: number) {
    try {
      const parsed = previewBulk(input, defaults, state, next);
      setRows(parsed);
      setSelected((previous) =>
        parsed
          .filter(
            (r) =>
              !r.error &&
              (!r.existing || overwrite) &&
              (mappedLine === undefined ||
                previous.includes(r.line) ||
                r.line === mappedLine),
          )
          .map((r) => r.line),
      );
      setError("");
      setMessage("");
    } catch (e) {
      setError((e as Error).message);
      setRows([]);
    }
  }
  const valid = rows.filter((r) => !r.error);
  const ready = rows.filter((r) => selected.includes(r.line));
  return (
    <>
      <section className="panel bulk-import-input">
        <div className="bulk-section-heading">
          <div>
            <span className="eyebrow">CSV OU CÓPIA DO EXCEL</span>
            <h3>Traga os dados que você já tem.</h3>
            <p>
              Colunas reconhecidas: jogador ou id, valor (ou valor_min e
              valor_max), moeda, data, fornecedor, fonte e condições. Também
              aceitamos taxa, despesas e salario_mil.
            </p>
          </div>
        </div>
        <div className="bulk-template-row">
          <select
            aria-label="Escopo do modelo CSV"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="club">Elenco do clube atual</option>
            <option value="all">Todo o catálogo</option>
          </select>
          <button
            className="button secondary"
            onClick={() =>
              saveTemplate(
                referenceTemplate(
                  players.filter(
                    (p) =>
                      p.real && (scope === "all" || p.clubId === state.clubId),
                  ),
                ),
              )
            }
          >
            <Download size={15} />
            Baixar modelo vazio
          </button>
          <label className="button secondary bulk-file">
            <Upload size={15} />
            Abrir CSV ou TSV
            <input
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"
              aria-label="Importar planilha de referências"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                invalidate();
                try {
                  if (file.size > 2_000_000)
                    throw Error("Use um arquivo de até 2 MB.");
                  setInput(await file.text());
                  setFileName(file.name);
                  setOverrides({});
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            />
          </label>
        </div>
        <label className="bulk-paste-label">
          Ou cole as células da sua planilha
          <textarea
            aria-label="Dados da planilha"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setOverrides({});
              setFileName("Dados colados");
              invalidate();
            }}
            rows={6}
            placeholder={"jogador;valor\nNome do jogador;20"}
          />
        </label>
        <p className="scouting-description">
          O modelo não contém cotações. Os valores devem vir da fonte que você
          possui. Campos vazios de custo não viram zero; dados existentes são
          preservados quando não há atualização para o campo.
        </p>
        <details className="bulk-shared" open>
          <summary>
            Dados comuns para todas as linhas sem essa informação
          </summary>
          <div className="form-grid">
            <label>
              Fornecedor comum
              <select
                aria-label="Fornecedor comum"
                value={defaults.provider}
                onChange={(e) =>
                  changeDefault(
                    "provider",
                    e.target.value as ExternalReference["provider"],
                  )
                }
              >
                <option>CIES</option>
                <option>TransferRoom</option>
                <option>Outro</option>
              </select>
            </label>
            <label>
              Moeda comum
              <select
                value={defaults.currency}
                onChange={(e) =>
                  changeDefault(
                    "currency",
                    e.target.value as BulkDefaults["currency"],
                  )
                }
              >
                <option value="BRL">BRL · real</option>
                <option value="EUR">EUR · euro</option>
                <option value="USD">USD · dólar</option>
              </select>
            </label>
            <label>
              Unidade dos valores
              <select
                aria-label="Unidade dos valores"
                value={defaults.amountUnit}
                onChange={(e) =>
                  changeDefault(
                    "amountUnit",
                    e.target.value as BulkDefaults["amountUnit"],
                  )
                }
              >
                <option value="millions">Milhões · 20 = 20 milhões</option>
                <option value="units">Unidades · 20000000 = 20 milhões</option>
              </select>
            </label>
            <label>
              Formato dos números
              <select
                aria-label="Formato dos números"
                value={defaults.locale}
                onChange={(e) =>
                  changeDefault(
                    "locale",
                    e.target.value as BulkDefaults["locale"],
                  )
                }
              >
                <option value="pt-BR">Brasileiro · 1.234,56</option>
                <option value="en-US">Inglês · 1,234.56</option>
              </select>
            </label>
            <label>
              Data comum da avaliação
              <input
                aria-label="Data comum da avaliação"
                type="date"
                value={defaults.asOf}
                onChange={(e) => changeDefault("asOf", e.target.value)}
              />
            </label>
            <label>
              Direitos da referência <span>%</span>
              <input
                type="number"
                min="1"
                max="100"
                value={defaults.rightsPct}
                onChange={(e) =>
                  changeDefault("rightsPct", Number(e.target.value))
                }
              />
            </label>
          </div>
          <label>
            Fonte comum dos valores
            <input
              aria-label="Fonte comum dos valores"
              type="url"
              value={defaults.source}
              onChange={(e) => changeDefault("source", e.target.value)}
              placeholder="https://…"
            />
          </label>
          <label>
            Condições comuns da avaliação
            <input
              aria-label="Condições comuns da avaliação"
              value={defaults.conditions}
              maxLength={1000}
              onChange={(e) => changeDefault("conditions", e.target.value)}
            />
          </label>
          <div className="form-grid">
            <label>
              Câmbio comum <span>opcional · R$ por unidade</span>
              <input
                type="text"
                value={defaults.rateToBrl}
                onChange={(e) => changeDefault("rateToBrl", e.target.value)}
              />
            </label>
            <label>
              Data do câmbio
              <input
                type="date"
                value={defaults.fxDate}
                onChange={(e) => changeDefault("fxDate", e.target.value)}
              />
            </label>
          </div>
          <label>
            Fonte do câmbio
            <input
              type="url"
              value={defaults.fxSource}
              onChange={(e) => changeDefault("fxSource", e.target.value)}
            />
          </label>
        </details>
        <div className="bulk-preview-actions">
          <button
            className="button primary"
            disabled={!input.trim()}
            onClick={() => preview()}
          >
            <FileSpreadsheet size={16} />
            Conferir importação
          </button>
          <span>{fileName}</span>
        </div>
      </section>
      {rows.length > 0 && (
        <section className="panel bulk-preview">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PRÉVIA · NADA FOI APLICADO</span>
              <h2>
                {rows.length} linhas · {valid.length} válidas ·{" "}
                {selected.length} selecionadas
              </h2>
              <p>
                Associe os nomes não reconhecidos ou deixe essas linhas
                desmarcadas. Ambiguidades não são resolvidas por aproximação.
              </p>
            </div>
          </div>
          <div className="bulk-preview-options">
            <label>
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(e) => {
                  setOverwrite(e.target.checked);
                  if (!e.target.checked)
                    setSelected(
                      selected.filter(
                        (line) => !rows.find((r) => r.line === line)?.existing,
                      ),
                    );
                }}
              />
              Permitir substituir registros existentes selecionados
            </label>
            <button
              className="clear-filters"
              onClick={() =>
                setSelected(
                  valid
                    .filter((r) => !r.existing || overwrite)
                    .map((r) => r.line),
                )
              }
            >
              Selecionar válidas
            </button>
            <button className="clear-filters" onClick={() => setSelected([])}>
              Desmarcar todas
            </button>
          </div>
          <div className="bulk-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>USAR</th>
                  <th>JOGADOR / ASSOCIAÇÃO</th>
                  <th>VALOR EXTERNO</th>
                  <th>CUSTO</th>
                  <th>CONFERÊNCIA</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 25, (page + 1) * 25).map((row) => (
                  <tr key={row.line}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Selecionar linha ${row.line}`}
                        checked={selected.includes(row.line)}
                        disabled={!!row.error || (row.existing && !overwrite)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, row.line]
                              : selected.filter((l) => l !== row.line),
                          )
                        }
                      />
                    </td>
                    <td>
                      <strong>
                        Linha {row.line}: {row.raw.name || row.raw.id}
                      </strong>
                      <select
                        aria-label={`Associar jogador da linha ${row.line}`}
                        value={row.player?.id ?? ""}
                        onChange={(e) => {
                          const next = {
                            ...overrides,
                            [row.line]: e.target.value,
                          };
                          setOverrides(next);
                          preview(next, row.line);
                        }}
                      >
                        <option value="">Escolher jogador…</option>
                        {players
                          .filter((p) => p.real)
                          .map((p) => (
                            <option value={p.id} key={p.id}>
                              {p.name} · {p.club}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td>
                      {row.reference
                        ? `${row.reference.low}–${row.reference.high} mi ${row.reference.currency}`
                        : "Sem atualização"}
                      {row.reference && (
                        <small>
                          {row.reference.provider} · {row.reference.asOf}
                        </small>
                      )}
                    </td>
                    <td>
                      {row.plan?.transferFee != null
                        ? money(row.plan.transferFee)
                        : "Sem taxa informada"}
                    </td>
                    <td>
                      <span className={row.error ? "bulk-error" : "bulk-ok"}>
                        {row.error ??
                          (row.existing
                            ? "Atualização de registro existente"
                            : "Novo registro válido")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bulk-pagination">
            <button
              className="button secondary"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Página anterior
            </button>
            <span>
              Página {page + 1} de {Math.ceil(rows.length / 25)}
            </span>
            <button
              className="button secondary"
              disabled={(page + 1) * 25 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              Próxima página
            </button>
          </div>
          <div className="bulk-simulation">
            <label>
              <input
                type="checkbox"
                checked={simulate}
                onChange={(e) => setSimulate(e.target.checked)}
              />
              Criar hipótese de custo pela referência central nas linhas sem
              plano
            </label>
            <p>
              Opcional: usa o valor central convertido como taxa de uma
              simulação. Isso não é preço pedido pelo clube nem custo
              confirmado. Exige referência para 100% dos direitos e câmbio
              documentado quando necessário.
            </p>
            {simulate && (
              <label>
                Despesas iniciais comuns da hipótese{" "}
                <span>R$ milhões · zero somente se assumido</span>
                <input
                  aria-label="Despesas da hipótese em lote"
                  type="number"
                  min="0"
                  max="10000"
                  step="any"
                  value={extras}
                  onChange={(e) => setExtras(e.target.value)}
                />
              </label>
            )}
          </div>
          <div className="bulk-apply">
            <p>
              Somente {ready.length} linhas selecionadas serão aplicadas. Uma
              linha selecionada inválida impede toda a alteração.
            </p>
            <button
              className="button primary"
              disabled={!selected.length}
              onClick={() => {
                try {
                  const next = applyBulk(state, rows, selected, {
                    overwrite,
                    simulateFromReference: simulate,
                    extras: extras.trim() === "" ? null : Number(extras),
                  });
                  onApply(next);
                  setMessage(
                    `${selected.length} linhas aplicadas. Referências e planos salvos no cenário.`,
                  );
                  setRows([]);
                  setSelected([]);
                  setError("");
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Check size={16} />
              Aplicar {selected.length} linhas
            </button>
          </div>
        </section>
      )}
      {error && (
        <p className="bulk-notice error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="bulk-notice" role="status">
          {message}
        </p>
      )}
    </>
  );
}
function BulkAssessment({
  state,
  initialSlot,
  onApply,
  onStrategy,
}: {
  state: AppState;
  initialSlot: string;
  onApply: (s: AppState) => void;
  onStrategy: () => void;
}) {
  const [slotId, setSlotId] = useState(initialSlot);
  const [mode, setMode] = useState<"full" | "opinion-financial" | "opinion">(
    "full",
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, AssessmentScores>>({});
  const [grade, setGrade] = useState("");
  const [note, setNote] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const slots = getSlots(state.formation);
  const slot = slots.find((s) => s.id === slotId) ?? slots[0];
  const candidates = players.filter((p) => p.real && compatible(p, slot));
  function scores(id: string): AssessmentScores {
    const key = assessmentKey(state, slot.id, id);
    const old = state.recommendation.assessments[key];
    return (
      edits[key] ?? {
        tactical: old?.tactical ?? null,
        need: old?.need ?? null,
        opinion: old?.opinion ?? state.evaluations[id]?.grade ?? null,
        project: old?.project ?? null,
      }
    );
  }
  function change(id: string, key: keyof AssessmentScores, value: string) {
    setEdits({
      ...edits,
      [assessmentKey(state, slot.id, id)]: {
        ...scores(id),
        [key]: value === "" ? null : Number(value),
      },
    });
    setSelected((s) => (s.includes(id) ? s : [...s, id]));
    setMessage("");
  }
  const keys =
    mode === "full"
      ? (["tactical", "need", "opinion", "project"] as const)
      : (["opinion"] as const);
  return (
    <section className="panel bulk-assessment">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">AVALIAÇÃO RÁPIDA</span>
          <h2>Vários jogadores na mesma tabela.</h2>
          <p>
            Editar uma nota seleciona a linha. Justificativa e fonte podem ser
            informadas uma vez para o grupo.
          </p>
        </div>
      </div>
      <div className="bulk-assessment-controls">
        <label>
          Vaga da análise
          <select
            aria-label="Vaga da avaliação em lote"
            value={slot.id}
            onChange={(e) => {
              setSlotId(e.target.value);
              setSelected([]);
              setMessage("");
            }}
          >
            {slots.map((s, index) => (
              <option key={s.id} value={s.id}>
                {positionNames[s.position]}
                {slots.filter((other) => other.position === s.position).length >
                1
                  ? ` ${slots.slice(0, index + 1).filter((other) => other.position === s.position).length}`
                  : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Modo de avaliação
          <select
            aria-label="Modo da avaliação em lote"
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
          >
            <option value="full">Critérios atuais da equipe</option>
            <option value="opinion-financial">
              Minha nota + valor/custo · 70% / 30%
            </option>
            <option value="opinion">Somente minha nota · 100%</option>
          </select>
        </label>
        <button className="button secondary" onClick={onStrategy}>
          <SlidersHorizontal size={15} />
          Ajustar critérios
        </button>
      </div>
      <p className="bulk-mode-description">
        {mode === "full"
          ? "Os pesos atuais serão preservados."
          : "Ao salvar, este modo atualiza os pesos do cenário inteiro. As avaliações dos outros critérios continuam guardadas."}{" "}
        Notas não são inventadas. Valores ausentes permanecem pendentes.
      </p>
      <div className="bulk-fill-tools">
        <button
          className="clear-filters"
          onClick={() => setSelected(candidates.map((p) => p.id))}
        >
          Selecionar todos os candidatos
        </button>
        <button className="clear-filters" onClick={() => setSelected([])}>
          Desmarcar todos
        </button>
        <label>
          Nota comum da equipe
          <input
            aria-label="Nota comum da equipe"
            type="number"
            min="0"
            max="10"
            step="0.1"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          />
        </label>
        <button
          className="button secondary"
          disabled={!selected.length || grade === ""}
          onClick={() => {
            const n = Number(grade);
            if (!Number.isFinite(n) || n < 0 || n > 10) {
              setError("Use uma nota de 0 a 10.");
              return;
            }
            setEdits({
              ...edits,
              ...Object.fromEntries(
                selected.map((id) => [
                  assessmentKey(state, slot.id, id),
                  { ...scores(id), opinion: n },
                ]),
              ),
            });
            setMessage("");
          }}
        >
          Aplicar nota às selecionadas
        </button>
      </div>
      <div className="bulk-table-scroll">
        <table>
          <thead>
            <tr>
              <th>USAR</th>
              <th>JOGADOR</th>
              {keys.map((key) => (
                <th key={key}>{criterionLabels[key]}</th>
              ))}
              <th>RECOMENDAÇÃO ATUAL</th>
              <th>SITUAÇÃO</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((p) => {
              const result = contextualRecommendation(state, slot.id, p);
              const reasons = eligibility(state, slot.id, p);
              return (
                <tr key={p.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${p.name} para avaliar`}
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.id]
                            : selected.filter((id) => id !== p.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <strong>{p.name}</strong>
                    <small>{p.club}</small>
                  </td>
                  {keys.map((key) => (
                    <td key={key}>
                      <input
                        aria-label={`${criterionLabels[key]} de ${p.name}`}
                        type="number"
                        min="0"
                        max="10"
                        step="0.1"
                        value={scores(p.id)[key] ?? ""}
                        onChange={(e) => change(p.id, key, e.target.value)}
                      />
                    </td>
                  ))}
                  <td>
                    {result.score === null
                      ? "Pendente"
                      : scoreText(result.score)}
                  </td>
                  <td>{reasons[0] ?? "Viável no cenário"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="bulk-assessment-footer">
        <label>
          Justificativa comum às linhas selecionadas
          <textarea
            aria-label="Justificativa da avaliação em lote"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={3}
          />
        </label>
        <label>
          Fonte comum da análise <span>opcional</span>
          <input
            type="url"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <button
          className="button primary"
          disabled={!selected.length}
          onClick={() => {
            try {
              const next = applyAssessmentBatch(
                state,
                slot.id,
                selected.map((id) => ({ id, scores: scores(id) })),
                mode,
                note,
                source,
              );
              onApply(next);
              setSelected([]);
              setEdits({});
              setError("");
              setMessage(
                "Avaliações em lote salvas. O ranking foi recalculado.",
              );
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <Check size={16} />
          Salvar {selected.length} avaliações
        </button>
        {error && (
          <p className="bulk-notice error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="bulk-notice" role="status">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
