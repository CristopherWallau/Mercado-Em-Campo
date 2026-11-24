import { useEffect, useRef } from "react";
import { ArrowRight, CheckCircle2, CircleAlert, Sparkles } from "lucide-react";
import { money } from "./ui";
import { pocCases, pocFind, rankPoc } from "./poc";
import type { PocConfig, PocRow } from "./poc";
import { pocStudy } from "./poc-studies";
import { pocFilledCount } from "./poc-proposal";

const nota = (v: number | null) =>
  v === null
    ? "sem nota"
    : v.toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });

function headline(c: PocConfig, top: PocRow | undefined) {
  const study = pocStudy(c)!;
  const target = pocFind(study.targetId).name;
  if (!top) return `Nenhuma opção viável para a vaga de ${target}`;
  if (study.referenceOnly) return `Reserva de ${target}: ${top.name}`;
  if (top.id === study.targetId) return `Manter ${target}`;
  if (study.retiring) return `Substituir ${target} por ${top.name}`;
  return `Trocar ${target} por ${top.name}`;
}

/**
 * Cartão de decisão: resume, em linguagem direta, quem o método recomenda
 * para a vaga no cenário inicial, por quê e o que impede as outras opções.
 */
export function PocDecision({
  config,
  problems,
  open,
  focusToken,
  onToggle,
  onLoadExample,
}: {
  config: PocConfig;
  problems: string[];
  open: boolean;
  /** Muda quando o usuário carrega o exemplo, para mover o foco ao resultado. */
  focusToken: number;
  onToggle: () => void;
  onLoadExample: () => void;
}) {
  const study = pocStudy(config);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusToken && open) headingRef.current?.focus();
  }, [focusToken, open]);
  if (!study) return null;
  const target = pocFind(study.targetId);
  const filled = pocFilledCount(config);
  const ready = problems.length === 0;
  const ranking = ready ? rankPoc(config) : null;
  const top = ranking?.rows.find((r) => ranking.topIds.includes(r.id));
  const reference = ranking?.rows.find((r) => r.id === study.targetId);
  const winnerInput = top ? config.inputs[top.id] : null;
  const others = ranking?.rows.filter((r) => r.id !== top?.id) ?? [];
  return (
    <section
      className="panel poc-decision"
      aria-labelledby="poc-decision-title"
    >
      <span className="eyebrow">RESULTADO · {study.label.toUpperCase()}</span>
      {!ready ? (
        <>
          <h2 id="poc-decision-title" tabIndex={-1} ref={headingRef}>
            Ainda não dá para recomendar.
          </h2>
          <p>
            {filled === 0
              ? "Nenhum dos cinco jogadores tem notas ou custos. Você pode preencher tudo na etapa 2 ou começar por uma análise de exemplo e ajustar o que discordar."
              : `Faltam ${problems.length} ${problems.length === 1 ? "item" : "itens"} para gerar a recomendação. O primeiro: ${problems[0]}`}
          </p>
          <div className="poc-decision-actions">
            <button className="button primary" onClick={onLoadExample}>
              <Sparkles size={15} aria-hidden="true" />
              Preencher com análise de exemplo
            </button>
            <a className="button secondary" href="#poc-etapa-2">
              Preencher manualmente
            </a>
          </div>
          <small>
            O exemplo traz notas e custos-hipótese com justificativa e fonte
            para os cinco nomes. Tudo continua editável.
            {filled > 0 && " Ele substitui as notas e custos atuais deste grupo."}
          </small>
        </>
      ) : (
        <>
          <h2 id="poc-decision-title" tabIndex={-1} ref={headingRef}>
            {headline(config, top)}
          </h2>
          <button
            className="button secondary poc-decision-toggle"
            aria-expanded={open}
            aria-controls="poc-decision-body"
            onClick={onToggle}
          >
            {open ? "Ocultar detalhes" : "Ver por que e as alternativas"}
          </button>
          {open && (
            <div id="poc-decision-body">
              {top && winnerInput && (
                <div className="poc-decision-winner">
                  <CheckCircle2 size={22} aria-hidden="true" />
                  <div>
                    <strong>
                      {top.name} · {top.club}
                    </strong>
                    <dl>
                      <div>
                        <dt>Nota</dt>
                        <dd>{nota(top.score)} de 10</dd>
                      </div>
                      {reference && reference.id !== top.id && (
                        <div>
                          <dt>{study.referenceOnly ? "Titular" : "Atual"}</dt>
                          <dd>
                            {reference.name}: {nota(reference.score)}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>Desembolso</dt>
                        <dd>
                          {top.owned
                            ? "Já é do elenco · R$ 0"
                            : `${money(top.cost ?? 0)} de ${money(config.budget)}`}
                        </dd>
                      </div>
                    </dl>
                    <p>{winnerInput.note}</p>
                  </div>
                </div>
              )}
              <h3>Outras opções</h3>
              <ol className="poc-decision-list">
                {others.map((r) => (
                  <li key={r.id}>
                    <span>
                      <strong>{r.name}</strong> · {r.club}
                    </span>
                    <span>
                      {r.score === null ? "Sem nota" : `Nota ${nota(r.score)}`}
                    </span>
                    <span
                      className={r.reasons.length ? "blocked" : "feasible"}
                    >
                      {r.reasons.length ? (
                        <>
                          <CircleAlert size={13} aria-hidden="true" />
                          {r.reasons.join(" · ")}
                        </>
                      ) : (
                        "Viável, nota menor"
                      )}
                    </span>
                  </li>
                ))}
              </ol>
              <h3>E se o cenário mudar?</h3>
              <ul className="poc-decision-cases">
                {pocCases(config).map((s) => {
                  const r = rankPoc(s.config);
                  const names = r.topIds.map((id) => pocFind(id).name);
                  return (
                    <li key={s.id}>
                      <span>{s.label}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                      <strong>
                        {names.length ? names.join(" ou ") : "nenhuma opção"}
                      </strong>
                    </li>
                  );
                })}
              </ul>
              <small>
                Notas são avaliações da equipe (ou do exemplo), não estatística
                automática; custos são hipóteses de desembolso, não preços
                pedidos. {target.name} é a referência desta vaga. Se alguém for
                fazer a avaliação prévia da etapa 3, peça que registre as
                escolhas antes de abrir estes detalhes.
              </small>
            </div>
          )}
        </>
      )}
    </section>
  );
}
