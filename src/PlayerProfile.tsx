import {
  ArrowDownLeft,
  ArrowLeftRight,
  ClipboardList,
  ExternalLink,
  Move,
} from "lucide-react";
import type { Player } from "./data";
import { positionNames } from "./data";
import type { AppState } from "./domain";
import { ownValue, playerScore } from "./domain";
import { Avatar, dateText, money, scoreText } from "./ui";
import { ValuationCard } from "./Pricing";
import { RecommendationBreakdown } from "./Scouting";

export function PlayerProfile({
  player,
  state,
  starter,
  owned,
  reasons,
  onSwap,
  onEvaluate,
  onMove,
  onBench,
  onResearch,
  slotId,
  onReference,
  onPlan,
  onAssessment,
  onStrategy,
}: {
  player: Player;
  state: AppState;
  starter: boolean;
  owned: boolean;
  reasons: string[];
  onSwap: () => void;
  onEvaluate: () => void;
  onMove: () => void;
  onBench: () => void;
  onResearch: () => void;
  slotId: string;
  onReference: () => void;
  onPlan: () => void;
  onAssessment: () => void;
  onStrategy: () => void;
}) {
  const evaluation = state.evaluations[player.id];
  return (
    <section
      className="player-profile-page"
      aria-label={`Perfil de ${player.name}`}
    >
      <div className="player-profile-identity panel">
        <Avatar key={player.id} player={player} large />
        <div>
          <span className="eyebrow">{positionNames[player.position]}</span>
          <h2>{player.name}</h2>
          <p>
            {player.club}
            {player.number ? ` · Camisa ${player.number}` : ""}
          </p>
          <span className="player-country">
            {player.nationality} · {player.country}
          </span>
        </div>
        <span className="profile-status">
          {starter
            ? "Titular da sua escalação"
            : owned
              ? "No seu banco de reservas"
              : "No radar de mercado"}
        </span>
      </div>
      <div className="player-profile-stats">
        <article className="panel">
          <strong>{player.age ?? "—"}</strong>
          <span>Idade na base</span>
        </article>
        <article className="panel">
          <strong>
            {player.real && !evaluation
              ? "—"
              : scoreText(playerScore(player, state))}
          </strong>
          <span>{player.real ? "Nota da equipe" : "Nota demo + equipe"}</span>
        </article>
        <article className="panel">
          <strong>
            {evaluation ? money(ownValue(player, state)) : "Não avaliado"}
          </strong>
          <span>Nosso valor</span>
        </article>
      </div>
      <div className="player-profile-details panel">
        <div>
          <h3>Conheça o jogador</h3>
          <dl>
            <div>
              <dt>Clube de origem</dt>
              <dd>{player.club}</dd>
            </div>
            <div>
              <dt>Posição</dt>
              <dd>{positionNames[player.position]}</dd>
            </div>
            <div>
              <dt>Nascimento</dt>
              <dd>
                {player.birthDate
                  ? dateText(player.birthDate)
                  : "Não informado"}
              </dd>
            </div>
            <div>
              <dt>País da base</dt>
              <dd>
                {player.country === "--" ? "Não confirmado" : player.country}
              </dd>
            </div>
            {player.height && (
              <div>
                <dt>Altura</dt>
                <dd>
                  {player.height.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                  })}{" "}
                  m
                </dd>
              </div>
            )}
            {player.checkedAt && (
              <div>
                <dt>Data de referência</dt>
                <dd>{dateText(player.checkedAt)}</dd>
              </div>
            )}
          </dl>
          {player.real && player.clubId !== "gremio" && (
            <p className="profile-country-note">
              O país da base usa o local de nascimento informado pelo clube.
              Pode diferir da nacionalidade esportiva.
            </p>
          )}
          {player.source && (
            <a
              className="source-link"
              href={player.source}
              target="_blank"
              rel="noreferrer"
            >
              Ver perfil no site oficial
              <ExternalLink size={14} />
            </a>
          )}
        </div>
        <div className="player-profile-opinion">
          <span className="eyebrow">O SEU OLHAR SOBRE O JOGADOR</span>
          <h3>
            {evaluation
              ? "Sua análise já faz parte do jogo."
              : "Quanto ele vale para você?"}
          </h3>
          <p>
            {evaluation
              ? evaluation.note
              : "Registre sua nota, atribua um valor e explique sua visão com notícias ou outras referências."}
          </p>
          {evaluation && (
            <small>
              Por {evaluation.author} · {dateText(evaluation.updatedAt)}
            </small>
          )}
          <button className="button secondary" onClick={onEvaluate}>
            <ClipboardList size={17} />
            {evaluation ? "Editar minha avaliação" : "Avaliar jogador"}
          </button>
        </div>
      </div>
      <RecommendationBreakdown
        state={state}
        player={player}
        slotId={slotId}
        reasons={reasons}
        onReference={onReference}
        onPlan={onPlan}
        onAssessment={onAssessment}
        onStrategy={onStrategy}
      />
      <ValuationCard player={player} onResearch={onResearch} />
      <div className="player-profile-footer panel">
        <p>
          {starter
            ? "Veja quem pode ocupar esta posição, considerando seu orçamento e o limite de estrangeiros."
            : owned
              ? "Este atleta já pertence ao seu elenco. Escalá-lo não consome orçamento."
              : "O custo de contratação é uma hipótese da simulação, separado do valor da sua avaliação."}
        </p>
        {!starter && reasons.length > 0 && (
          <p className="profile-restrictions">
            {reasons.join(" · ")}. Selecione uma posição compatível na
            escalação.
          </p>
        )}
        <button
          className="button primary full profile-swap-button"
          disabled={!starter && reasons.length > 0}
          onClick={onSwap}
        >
          <ArrowLeftRight size={19} />
          {starter
            ? "Trocar jogador"
            : owned
              ? "Escalar jogador"
              : "Simular contratação"}
        </button>
        {starter && (
          <div className="profile-secondary-actions">
            <button onClick={onMove}>
              <Move size={15} />
              Mover no campo
            </button>
            <button onClick={onBench}>
              <ArrowDownLeft size={15} />
              Voltar ao banco
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
