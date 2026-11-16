import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ExternalLink,
  FileSearch,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import type { Player } from "./data";
import { players, positionNames } from "./data";
import type { AppState } from "./domain";
import { parseState } from "./domain";
import {
  assessmentKey,
  contextualRecommendation,
  costOrigin,
  costPlan,
  criterionLabels,
  objectiveLabels,
  planKey,
  referenceInBrl,
} from "./recommendation";
import type {
  ExternalReference,
  CostPlan,
  ScoutingAssessment,
  RecommendationPolicy,
  Criterion,
} from "./recommendation";
import { todayInBrazil } from "./valuation";
import { getSlots } from "./formations";
import { dateText, money, scoreText } from "./ui";

const numeric = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim() === "" ? null : Number(data.get(key));
function FormShell({
  children,
  onSubmit,
  submitLabel,
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => void;
  submitLabel: string;
}) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      onSubmit(new FormData(e.currentTarget));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <form className="scouting-form" onSubmit={submit}>
      {children}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full" type="submit">
        <Check size={16} />
        {submitLabel}
      </button>
    </form>
  );
}
export function ExternalReferenceForm({
  state,
  player,
  save,
  remove,
}: {
  state: AppState;
  player: Player;
  save: (r: ExternalReference) => void;
  remove: () => void;
}) {
  const old = state.recommendation.references[player.id];
  const [currency, setCurrency] = useState<ExternalReference["currency"]>(
    old?.currency ?? "BRL",
  );
  return (
    <FormShell
      submitLabel="Salvar referência externa"
      onSubmit={(data) => {
        const r: ExternalReference = {
          provider: String(
            data.get("provider"),
          ) as ExternalReference["provider"],
          currency,
          low: Number(data.get("low")),
          high: Number(data.get("high")),
          asOf: String(data.get("asOf")),
          source: String(data.get("source")).trim(),
          rightsPct: Number(data.get("rightsPct")),
          conditions: String(data.get("conditions")).trim(),
          rateToBrl: currency === "BRL" ? 1 : numeric(data, "rate"),
          fxDate:
            currency === "BRL"
              ? null
              : String(data.get("fxDate") ?? "") || null,
          fxSource:
            currency === "BRL" ? "" : String(data.get("fxSource") ?? "").trim(),
          updatedAt: new Date().toISOString(),
          entry: "manual",
          ...(old?.externalName ? { externalName: old.externalName } : {}),
        };
        parseState({
          ...state,
          recommendation: {
            ...state.recommendation,
            references: { ...state.recommendation.references, [player.id]: r },
          },
        });
        save(r);
      }}
    >
      <p className="scouting-description">
        Registre a avaliação publicada para <strong>{player.name}</strong>. Este
        cadastro é manual; o app não consulta nem verifica uma assinatura do
        CIES ou TransferRoom.
      </p>
      <div className="form-grid">
        <label>
          Fornecedor
          <select
            name="provider"
            aria-label="Fornecedor"
            defaultValue={old?.provider ?? "CIES"}
          >
            <option>CIES</option>
            <option>TransferRoom</option>
            <option>Outro</option>
          </select>
        </label>
        <label>
          Moeda
          <select
            aria-label="Moeda da referência"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as typeof currency)}
          >
            <option value="BRL">Real · BRL</option>
            <option value="EUR">Euro · EUR</option>
            <option value="USD">Dólar · USD</option>
          </select>
        </label>
        <label>
          Valor mínimo <span>milhões na moeda escolhida</span>
          <input
            name="low"
            type="number"
            min="0"
            max="10000"
            step="0.001"
            required
            defaultValue={old?.low ?? ""}
          />
        </label>
        <label>
          Valor máximo <span>igual ao mínimo se pontual</span>
          <input
            name="high"
            type="number"
            min="0"
            max="10000"
            step="0.001"
            required
            defaultValue={old?.high ?? ""}
          />
        </label>
        <label>
          Data da avaliação
          <input
            name="asOf"
            type="date"
            max={todayInBrazil()}
            required
            defaultValue={old?.asOf ?? ""}
          />
        </label>
        <label>
          Direitos da referência <span>%</span>
          <input
            name="rightsPct"
            type="number"
            min="1"
            max="100"
            required
            defaultValue={old?.rightsPct ?? 100}
          />
        </label>
      </div>
      <label>
        Link da avaliação original
        <input
          name="source"
          type="url"
          required
          maxLength={2000}
          defaultValue={old?.source ?? ""}
          placeholder="https://…"
        />
      </label>
      <label>
        Condições consideradas pela fonte
        <textarea
          name="conditions"
          required
          maxLength={1000}
          rows={3}
          defaultValue={old?.conditions ?? ""}
          placeholder="Contrato considerado, comprador hipotético, condições da faixa…"
        />
      </label>
      {currency !== "BRL" && (
        <fieldset className="scouting-fieldset" key={currency}>
          <legend>Conversão documentada para reais</legend>
          <p>
            Sem conversão completa, a referência fica na moeda original e não
            entra na nota financeira.
          </p>
          <div className="form-grid">
            <label>
              Câmbio <span>R$ por unidade</span>
              <input
                name="rate"
                type="number"
                min="0.0001"
                max="1000"
                step="0.0001"
                defaultValue={
                  old?.currency === currency ? (old.rateToBrl ?? "") : ""
                }
              />
            </label>
            <label>
              Data do câmbio
              <input
                name="fxDate"
                type="date"
                max={todayInBrazil()}
                defaultValue={old?.fxDate ?? ""}
              />
            </label>
          </div>
          <label>
            Fonte do câmbio
            <input
              name="fxSource"
              type="url"
              maxLength={2000}
              defaultValue={old?.fxSource ?? ""}
            />
          </label>
        </fieldset>
      )}
      <p className="scouting-disclaimer">
        <Info size={15} />A referência não vira preço pedido, custo confirmado
        ou valor da equipe. Atribuição e condições de uso permanecem vinculadas
        à fonte.
      </p>
      {old && (
        <button className="scouting-remove" type="button" onClick={remove}>
          Remover referência deste jogador
        </button>
      )}
    </FormShell>
  );
}
export function CostPlanForm({
  state,
  player,
  save,
  remove,
}: {
  state: AppState;
  player: Player;
  save: (p: CostPlan) => void;
  remove: () => void;
}) {
  const old = costPlan(state, player.id);
  return (
    <FormShell
      submitLabel="Salvar custo planejado"
      onSubmit={(data) => {
        const p: CostPlan = {
          transferFee: numeric(data, "fee"),
          upfrontExtras: numeric(data, "extras"),
          monthlyWageThousands: numeric(data, "wage"),
          rightsPct: Number(data.get("rightsPct")),
          source: String(data.get("source")).trim(),
          note: String(data.get("note")).trim(),
          updatedAt: new Date().toISOString(),
        };
        parseState({
          ...state,
          recommendation: {
            ...state.recommendation,
            plans: {
              ...state.recommendation.plans,
              [planKey(state, player.id)]: p,
            },
          },
        });
        save(p);
      }}
    >
      <p className="scouting-description">
        Plano de contratação de <strong>{player.name}</strong> para este clube.
        A taxa e as despesas iniciais informadas serão usadas no orçamento da
        simulação.
      </p>
      <div className="form-grid">
        <label>
          Taxa de transferência <span>R$ milhões</span>
          <input
            name="fee"
            type="number"
            min="0"
            max="10000"
            step="0.001"
            defaultValue={old?.transferFee ?? ""}
          />
        </label>
        <label>
          Despesas iniciais <span>R$ milhões</span>
          <input
            name="extras"
            type="number"
            min="0"
            max="10000"
            step="0.001"
            defaultValue={old?.upfrontExtras ?? ""}
          />
        </label>
        <label>
          Salário mensal <span>R$ mil</span>
          <input
            name="wage"
            type="number"
            min="0"
            max="1000000"
            step="0.1"
            defaultValue={old?.monthlyWageThousands ?? ""}
          />
        </label>
        <label>
          Direitos a adquirir <span>%</span>
          <input
            name="rightsPct"
            type="number"
            min="1"
            max="100"
            required
            defaultValue={old?.rightsPct ?? 100}
          />
        </label>
      </div>
      <p className="scouting-description">
        Campo vazio significa desconhecido. Informe zero somente quando
        conhecido. Despesas incluem, por exemplo, luvas e comissões. O salário é
        comparado com o teto mensal por jogador e não é descontado do orçamento
        de transferências.
      </p>
      <label>
        Fonte do custo <span>opcional</span>
        <input
          name="source"
          type="url"
          maxLength={2000}
          defaultValue={old?.source ?? ""}
        />
      </label>
      <label>
        Justificativa do plano
        <textarea
          name="note"
          required
          rows={3}
          maxLength={1000}
          defaultValue={old?.note ?? ""}
        />
      </label>
      <p className="scouting-disclaimer">
        <Info size={15} />
        Sem taxa informada, a simulação mantém o custo fictício identificado.
        Sem despesas iniciais informadas, a nota financeira permanece pendente.
        Trocas internas continuam sem custo.
      </p>
      {old && (
        <button type="button" className="scouting-remove" onClick={remove}>
          Remover este plano de contratação
        </button>
      )}
    </FormShell>
  );
}
export function AssessmentForm({
  state,
  slotId,
  player,
  save,
}: {
  state: AppState;
  slotId: string;
  player: Player;
  save: (a: ScoutingAssessment) => void;
}) {
  const old =
    state.recommendation.assessments[assessmentKey(state, slotId, player.id)];
  const slot = getSlots(state.formation).find((s) => s.id === slotId)!;
  const descriptions = {
    tactical: "Compatibilidade com a função que você espera nesta vaga.",
    need: "Quanto esta contratação atende às necessidades do elenco atual.",
    opinion: "Seu julgamento sobre o jogador neste contexto.",
    project: `Adequação ao objetivo: ${objectiveLabels[state.recommendation.policy.objective].toLowerCase()}.`,
  };
  return (
    <FormShell
      submitLabel="Salvar análise contextual"
      onSubmit={(data) => {
        const a: ScoutingAssessment = {
          tactical: numeric(data, "tactical"),
          need: numeric(data, "need"),
          opinion: numeric(data, "opinion"),
          project: numeric(data, "project"),
          note: String(data.get("note")).trim(),
          source: String(data.get("source")).trim(),
          updatedAt: new Date().toISOString(),
        };
        parseState({
          ...state,
          recommendation: {
            ...state.recommendation,
            assessments: {
              ...state.recommendation.assessments,
              [assessmentKey(state, slotId, player.id)]: a,
            },
          },
        });
        save(a);
      }}
    >
      <p className="scouting-description">
        <strong>{player.name}</strong> · {positionNames[slot.position]} ·{" "}
        {state.formation} ·{" "}
        {objectiveLabels[state.recommendation.policy.objective]}. Esta análise
        fica vinculada ao clube, à formação, à vaga e ao objetivo.
      </p>
      <div className="form-grid">
        {(["tactical", "need", "opinion", "project"] as const).map((key) => (
          <label key={key}>
            {criterionLabels[key]} <span>0 a 10</span>
            <input
              name={key}
              type="number"
              min="0"
              max="10"
              step="0.1"
              defaultValue={
                old?.[key] ??
                (key === "opinion"
                  ? (state.evaluations[player.id]?.grade ?? "")
                  : "")
              }
            />
            <small>{descriptions[key]}</small>
          </label>
        ))}
      </div>
      <p className="scouting-description">
        Deixe vazio o que ainda não foi analisado. Um critério com peso maior
        que zero precisa de dados para gerar a nota final. A relação valor/custo
        é calculada a partir da referência externa e do plano.
      </p>
      <label>
        Argumentos para esta recomendação
        <textarea
          name="note"
          required
          rows={3}
          maxLength={2000}
          defaultValue={old?.note ?? ""}
        />
      </label>
      <label>
        Fonte da análise <span>opcional</span>
        <input
          name="source"
          type="url"
          maxLength={2000}
          defaultValue={old?.source ?? ""}
        />
      </label>
    </FormShell>
  );
}
export function StrategyForm({
  state,
  save,
}: {
  state: AppState;
  save: (p: RecommendationPolicy) => void;
}) {
  const old = state.recommendation.policy;
  const [weights, setWeights] = useState(old.weights);
  const total = Object.values(weights).reduce((s, v) => s + v, 0);
  return (
    <FormShell
      submitLabel="Salvar critérios da recomendação"
      onSubmit={(data) => {
        const p: RecommendationPolicy = {
          weights,
          objective: String(
            data.get("objective"),
          ) as RecommendationPolicy["objective"],
          monthlyWageCapThousands: numeric(data, "wageCap"),
          maxReferenceAgeDays: Number(data.get("ageDays")),
        };
        parseState({
          ...state,
          recommendation: { ...state.recommendation, policy: p },
        });
        save(p);
      }}
    >
      <p className="scouting-description">
        Os pesos são escolhas da equipe, não coeficientes do CIES. Zero desativa
        um critério. Pesos ativos são normalizados para 100%.
      </p>
      <label>
        Objetivo do time
        <select name="objective" defaultValue={old.objective}>
          {Object.entries(objectiveLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="scouting-description">
        Mudar o objetivo abre outro contexto de avaliação. As análises
        anteriores ficam guardadas para quando você voltar ao objetivo original.
      </p>
      <div className="scouting-weight-list">
        {(Object.keys(criterionLabels) as Criterion[]).map((key) => (
          <label key={key}>
            {criterionLabels[key]}
            <span>
              {total ? Math.round((weights[key] / total) * 100) : 0}% efetivos
            </span>
            <input
              aria-label={`Peso de ${criterionLabels[key]}`}
              type="number"
              min="0"
              max="100"
              step="1"
              required
              value={weights[key]}
              onChange={(e) =>
                setWeights({ ...weights, [key]: Number(e.target.value) })
              }
            />
          </label>
        ))}
      </div>
      <div className="scouting-presets">
        <button
          type="button"
          onClick={() =>
            setWeights({
              tactical: 30,
              need: 20,
              opinion: 25,
              financial: 15,
              project: 10,
            })
          }
        >
          Com referência financeira
        </button>
        <button
          type="button"
          onClick={() =>
            setWeights({
              tactical: 35,
              need: 25,
              opinion: 25,
              financial: 0,
              project: 15,
            })
          }
        >
          Análise sem preço externo
        </button>
      </div>
      <div className="form-grid">
        <label>
          Teto salarial por jogador <span>R$ mil/mês · opcional</span>
          <input
            name="wageCap"
            type="number"
            min="0"
            max="1000000"
            step="0.1"
            defaultValue={old.monthlyWageCapThousands ?? ""}
          />
        </label>
        <label>
          Validade da referência <span>dias · regra da equipe</span>
          <input
            name="ageDays"
            type="number"
            min="1"
            max="3650"
            step="1"
            required
            defaultValue={old.maxReferenceAgeDays}
          />
        </label>
      </div>
      <p className="scouting-description">
        Com teto definido, um atleta de fora do elenco sem salário informado
        fica bloqueado. Este teto é por jogador; não representa a folha total do
        clube.
      </p>
    </FormShell>
  );
}
export function RecommendationBreakdown({
  state,
  slotId,
  player,
  reasons,
  onReference,
  onPlan,
  onAssessment,
  onStrategy,
}: {
  state: AppState;
  slotId: string;
  player: Player;
  reasons: string[];
  onReference: () => void;
  onPlan: () => void;
  onAssessment: () => void;
  onStrategy: () => void;
}) {
  const result = contextualRecommendation(state, slotId, player);
  const ref = state.recommendation.references[player.id];
  const plan = costPlan(state, player.id);
  const slot = getSlots(state.formation).find((s) => s.id === slotId)!;
  if (!player.real) return null;
  return (
    <section className="panel contextual-analysis">
      <div className="contextual-heading">
        <div>
          <span className="eyebrow">RECOMENDAÇÃO MC PARA ESTE TIME</span>
          <h3>
            {positionNames[slot.position]} · {state.formation}
          </h3>
          <p>{objectiveLabels[result.objective]}</p>
        </div>
        <span className="contextual-score">
          <strong>
            {result.score === null ? "—" : scoreText(result.score)}
          </strong>
          <small>{result.score === null ? "Dados pendentes" : "de 10"}</small>
        </span>
      </div>
      <div
        className={`contextual-viability ${reasons.length ? "restricted" : ""}`}
      >
        <span>
          {reasons.length
            ? "Contratação bloqueada neste cenário"
            : "Viável nas regras cadastradas"}
        </span>
        <p>
          {reasons.length
            ? reasons.join(" · ")
            : "Posição, orçamento e vagas respeitados. O custo pode ainda ser simulado."}
        </p>
      </div>
      <div className="contextual-parts">
        {result.parts.map((c) => (
          <div key={c.key} className={!c.weight ? "disabled" : ""}>
            <span>
              {c.label}
              <small>{Math.round(c.share * 100)}% do peso</small>
            </span>
            <strong>
              {!c.weight
                ? "Desativado"
                : c.value === null
                  ? "Pendente"
                  : `${scoreText(c.value)} / 10`}
            </strong>
            <p>
              {c.reason}
              {c.points !== null && c.weight > 0
                ? ` Contribuição: ${scoreText(c.points)} ponto(s).`
                : ""}
            </p>
          </div>
        ))}
      </div>
      {result.missing.length > 0 && (
        <p className="scouting-description">
          Para gerar a nota, complete: {result.missing.join(", ")}. Cobertura
          dos pesos: {result.coverage}%.
        </p>
      )}
      <div className="contextual-buttons">
        <button className="button primary" onClick={onAssessment}>
          Analisar para esta vaga
          <ArrowRight size={14} />
        </button>
        <button className="button secondary" onClick={onStrategy}>
          <SlidersHorizontal size={15} />
          Ajustar pesos e objetivo
        </button>
      </div>
      <div className="contextual-money-grid">
        <article>
          <span className="eyebrow">VALOR EXTERNO DE REFERÊNCIA</span>
          <strong>
            {ref
              ? `${ref.low.toLocaleString("pt-BR")}–${ref.high.toLocaleString("pt-BR")} mi ${ref.currency}`
              : "Não cadastrado"}
          </strong>
          {ref && (
            <>
              <p>
                {ref.provider} · {dateText(ref.asOf)} · {ref.rightsPct}% dos
                direitos
              </p>
              <p>
                {ref.entry === "import"
                  ? "Importado em lote pela equipe."
                  : "Informado manualmente pela equipe."}{" "}
                {ref.conditions}
              </p>
              <a href={ref.source} target="_blank" rel="noreferrer">
                Consultar fonte
                <ExternalLink size={12} />
              </a>
              {ref.currency !== "BRL" && (
                <p>
                  {result.reference.midpoint === null
                    ? result.reference.reason
                    : `Referência central convertida: ${money(result.reference.midpoint)}.`}
                </p>
              )}
            </>
          )}
          <button onClick={onReference}>
            {ref ? "Editar referência" : "Cadastrar referência externa"}
            <ArrowRight size={13} />
          </button>
        </article>
        <article>
          <span className="eyebrow">PLANO DE CONTRATAÇÃO</span>
          <strong>
            {plan?.transferFee != null
              ? money(plan.transferFee)
              : "Taxa não informada"}
          </strong>
          <p>
            {costOrigin(state, player)} ·{" "}
            {plan?.upfrontExtras == null
              ? "Despesas iniciais desconhecidas"
              : `${money(plan.upfrontExtras)} em despesas iniciais`}
          </p>
          <p>
            Salário:{" "}
            {plan?.monthlyWageThousands == null
              ? "não informado"
              : `R$ ${plan.monthlyWageThousands.toLocaleString("pt-BR")} mil/mês`}
            .
          </p>
          <button onClick={onPlan}>
            Planejar custo e salário
            <ArrowRight size={13} />
          </button>
        </article>
      </div>
      {result.assessment && (
        <p className="contextual-note">
          Análise de {dateText(result.assessment.updatedAt)}:{" "}
          {result.assessment.note}
          {result.assessment.source && (
            <a href={result.assessment.source} target="_blank" rel="noreferrer">
              Fonte da análise
              <ExternalLink size={12} />
            </a>
          )}
        </p>
      )}
      <p className="scouting-disclaimer">
        <Info size={14} />
        Nota = soma das notas dos critérios × seus pesos normalizados. Jogadores
        do próprio elenco recebem 10 no critério financeiro por não exigirem
        desembolso inicial adicional. Valor/custo usa 5 × referência central ÷
        taxa e despesas iniciais, limitado a 10. Uma taxa igual à referência
        central, sem extras, recebe 5. Esta é uma regra configurável de decisão,
        sem validação preditiva.
      </p>
    </section>
  );
}
export function ExternalReferences({
  state,
  onReference,
  onProfile,
  onBulk,
}: {
  state: AppState;
  onReference: (p: Player) => void;
  onProfile: (p: Player) => void;
  onBulk: (mode: "import" | "assess") => void;
}) {
  const [selected, setSelected] = useState(players.find((p) => p.real)!.id);
  const entries = Object.entries(state.recommendation.references);
  return (
    <section className="external-workspace">
      <div className="panel external-entry">
        <FileSearch size={25} />
        <div>
          <h2>Referência de mercado, decisão do seu time.</h2>
          <p>
            Cadastre valores aos quais sua equipe tem acesso, com data, fonte e
            condições. O app não executa o modelo CIES e não oferece conexão
            automática com CIES ou TransferRoom.
          </p>
          <div>
            <label>
              Jogador da referência
              <select
                aria-label="Jogador da referência"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {players
                  .filter((p) => p.real)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.club}
                    </option>
                  ))}
              </select>
            </label>
            <button
              className="button primary"
              onClick={() =>
                onReference(players.find((p) => p.id === selected)!)
              }
            >
              Cadastrar valor externo
              <ArrowRight size={14} />
            </button>
          </div>
          <div className="external-bulk-buttons">
            <button className="button primary" onClick={() => onBulk("import")}>
              Importar vários jogadores
              <ArrowRight size={14} />
            </button>
            <button
              className="button secondary"
              onClick={() => onBulk("assess")}
            >
              Avaliar em tabela
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
      {entries.length ? (
        <div className="external-reference-list">
          {entries.map(([id, r]) => {
            const p = players.find((p) => p.id === id)!;
            const converted = referenceInBrl(
              r,
              state.recommendation.policy.maxReferenceAgeDays,
            );
            return (
              <article className="panel" key={id}>
                <div>
                  <span className="eyebrow">
                    {r.provider} ·{" "}
                    {r.entry === "import"
                      ? "IMPORTADO EM LOTE"
                      : "REGISTRO MANUAL"}
                  </span>
                  <h3>{p.name}</h3>
                  <strong>
                    {r.low.toLocaleString("pt-BR")}–
                    {r.high.toLocaleString("pt-BR")} mi {r.currency}
                  </strong>
                  <p>
                    {dateText(r.asOf)} · {r.rightsPct}% dos direitos
                  </p>
                  <p>
                    {converted.reason ??
                      "Referência dentro da validade definida pela equipe"}
                  </p>
                </div>
                <div>
                  <button
                    className="button secondary"
                    onClick={() => onReference(p)}
                  >
                    Editar referência
                  </button>
                  <button
                    className="button primary"
                    onClick={() => onProfile(p)}
                  >
                    Analisar jogador
                    <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="panel empty-state">
          <FileSearch size={29} />
          <h3>Nenhum valor externo cadastrado.</h3>
          <p>
            As notas financeiras permanecem pendentes até haver referência e
            custo compatíveis.
          </p>
        </div>
      )}
    </section>
  );
}
