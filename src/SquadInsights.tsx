import {
  ArrowRight,
  Check,
  ClipboardList,
  Search,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import type { AppState } from "./domain";
import { currentPlayers, findPlayer, playerScore } from "./domain";
import { Avatar, ClubBadge, gradeText } from "./ui";
import { clubs, players } from "./data";

export function SquadInsights({
  state,
  onMarket,
  onProfile,
  onEvaluations,
}: {
  state: AppState;
  onMarket: () => void;
  onProfile: (id: string) => void;
  onEvaluations: () => void;
}) {
  const club = clubs.find((c) => c.id === state.clubId)!;
  const active = currentPlayers(state);
  const reserve = state.squadIds.length - active.length;
  const top = active
    .filter((p) => !p.real || !!state.evaluations[p.id])
    .sort((a, b) => playerScore(b, state) - playerScore(a, state))
    .slice(0, 3);
  const groups = [
    { label: "Goleiros", positions: ["GOL"] },
    { label: "Defensores", positions: ["ZAG", "LD", "LE"] },
    { label: "Meio-campistas", positions: ["VOL", "MEI"] },
    { label: "Atacantes", positions: ["PE", "PD", "CA"] },
  ];
  const total = players.filter(
    (p) => !!p.real === (state.clubId !== "demo"),
  ).length;
  return (
    <aside className="squad-insights" aria-label="Resumo do elenco">
      <section className="panel squad-club-card">
        <div>
          <ClubBadge id={club.id} />
          <span>
            <span className="eyebrow">SEU PLANO DE JOGO</span>
            <h2>{club.name}</h2>
            <p>{club.location}</p>
          </span>
        </div>
        <div className="squad-mini-metrics">
          <span>
            <strong>
              {active.length}
              <small>/11</small>
            </strong>
            Em campo
          </span>
          <span>
            <strong>{reserve}</strong>No banco
          </span>
          <span>
            <strong>{state.formation}</strong>Formação
          </span>
        </div>
        <p className="squad-ready">
          <Check size={14} />
          {active.length === 11
            ? "Seu time está completo."
            : "Complete as posições abertas no campo."}
        </p>
      </section>
      <section className="panel squad-depth-card">
        <div className="insights-heading">
          <Users size={17} />
          <h3>Profundidade do elenco</h3>
        </div>
        {groups.map((group) => {
          const count = state.squadIds
            .map(findPlayer)
            .filter((p) => group.positions.includes(p.position)).length;
          return (
            <div className="squad-depth-row" key={group.label}>
              <span>{group.label}</span>
              <div>
                <i style={{ width: `${Math.min(100, (count / 10) * 100)}%` }} />
              </div>
              <strong>{count}</strong>
            </div>
          );
        })}
        <p>Inclui titulares e reservas da sua simulação.</p>
      </section>
      <section className="panel squad-highlights">
        <div className="insights-heading">
          <Star size={17} />
          <h3>Destaques da sua análise</h3>
        </div>
        {top.map((p) => (
          <button key={p.id} onClick={() => onProfile(p.id)}>
            <Avatar player={p} />
            <span>
              <strong>{p.name}</strong>
              <small>
                {p.position} ·{" "}
                {state.evaluations[p.id]
                  ? "Com sua avaliação"
                  : p.real
                    ? "Ainda não avaliado"
                    : "Nota de demonstração"}
              </small>
            </span>
            <b>{gradeText(p, state)}</b>
          </button>
        ))}
        {!top.length && (
          <p className="scouting-description">
            Avalie os jogadores no perfil para gerar os destaques da sua
            análise.
          </p>
        )}
        <button className="insights-text-link" onClick={onEvaluations}>
          Abrir caderno de avaliações
          <ArrowRight size={14} />
        </button>
      </section>
      <section className="squad-market-callout">
        <span className="insights-callout-icon">
          <Search size={23} />
        </span>
        <span className="eyebrow">A PRÓXIMA OPORTUNIDADE</span>
        <h3>
          {total} nomes.
          <br />
          Qual muda o seu jogo?
        </h3>
        <p>Filtre o mercado e compare até três jogadores antes de decidir.</p>
        <button className="button primary full" onClick={onMarket}>
          Explorar mercado
          <ArrowRight size={16} />
        </button>
        <small>
          <ShieldCheck size={12} />
          Seus critérios. Sua decisão.
        </small>
      </section>
      <div className="squad-flow-tip">
        <ClipboardList size={17} />
        <p>
          Toque em um jogador para ver o perfil. Use{" "}
          <strong>Trocar jogador</strong> para explorar substitutos.
        </p>
      </div>
    </aside>
  );
}
