import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  Sparkles,
  ExternalLink,
  Move,
} from "lucide-react";
import type { Player } from "./data";
import { positionNames } from "./data";
import type { AppState } from "./domain";
import { acquisitionCost, playerScore } from "./domain";
import { mcReasons } from "./mc-scores";
import { McScoreInfo } from "./McScoreInfo";
import { Avatar, dateText, money, scoreText } from "./ui";

export function PlayerProfile({
  player,
  state,
  starter,
  owned,
  reasons,
  onSwap,
  onMove,
  onBench,
}: {
  player: Player;
  state: AppState;
  starter: boolean;
  owned: boolean;
  reasons: string[];
  onSwap: () => void;
  onMove: () => void;
  onBench: () => void;
}) {
  const reason = mcReasons[player.id];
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
          <strong>{scoreText(playerScore(player, state))}</strong>
          <span>Nota MC</span>
        </article>
        <article className="panel">
          <strong>
            {owned ? "R$ 0" : money(acquisitionCost(state, player))}
          </strong>
          <span>{owned ? "Já está no elenco" : "Custo de contratação"}</span>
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
          <span className="eyebrow">NOTA DE RECOMENDAÇÃO MC</span>
          <h3>
            <Sparkles size={17} aria-hidden="true" />{" "}
            {scoreText(playerScore(player, state))} de 10
          </h3>
          <p>
            {reason ??
              "Nota definida pela equipe Mercado em Campo para comparar opções na mesma posição."}
          </p>
          <McScoreInfo player={player} />
        </div>
      </div>
      <div className="player-profile-footer panel">
        <p>
          {starter
            ? "Veja quem pode ocupar esta posição, considerando seu orçamento e o limite de estrangeiros."
            : owned
              ? "Este atleta já pertence ao seu elenco. Escalá-lo não consome orçamento."
              : "Contratar desconta o custo do seu orçamento."}
        </p>
        {!starter && reasons.length > 0 && (
          <p className="profile-restrictions">
            <AlertTriangle size={14} aria-hidden="true" />{" "}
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
              : `Contratar por ${money(acquisitionCost(state, player))}`}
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
