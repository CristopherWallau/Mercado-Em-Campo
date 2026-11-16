import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Check, ExternalLink, Goal, Sparkles, X } from "lucide-react";
import type { Player } from "./data";
import { clubs, positionNames } from "./data";
import { safeSource, playerScore } from "./domain";
import type { Evaluation, AppState } from "./domain";

export const money = (n: number) =>
  `R$ ${n.toLocaleString("pt-BR", { maximumFractionDigits: 8 })} mi`;
export const scoreText = (n: number) =>
  n.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
export const dateText = (s: string) =>
  new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("pt-BR");
export const gradeText = (p: Player, state: AppState) =>
  p.real && !state.evaluations[p.id] ? "—" : scoreText(playerScore(p, state));
export function Avatar({
  player,
  large = false,
}: {
  player: Player;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`avatar ${large ? "avatar-large" : ""}`}
      aria-hidden="true"
    >
      {player.photo && !failed ? (
        <img
          src={player.photo}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        player.initials
      )}
    </span>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-symbol">
        <Goal size={29} />
      </span>
      <span>
        mercado
        <span className="brand-bottom">
          em campo<span className="brand-dot">.</span>
        </span>
      </span>
    </span>
  );
}
export function ClubBadge({ id }: { id: string }) {
  const club = clubs.find((c) => c.id === id) ?? clubs[0];
  return (
    <span
      className={`club-badge club-${id}`}
      style={{ "--club": club.color } as React.CSSProperties}
      aria-hidden="true"
    >
      {club.short}
    </span>
  );
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? "wide" : ""}`}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-labelledby={titleId}
    >
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button
          className="icon-button"
          onClick={close}
          aria-label="Fechar janela"
        >
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function EvaluationForm({
  player,
  evaluation,
  source = "",
  author = "",
  save,
}: {
  player: Player;
  evaluation?: Evaluation;
  source?: string;
  author?: string;
  save: (v: Evaluation) => void;
}) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = {
      grade: Number(data.get("grade")),
      marketValue: Number(data.get("marketValue")),
      source: String(data.get("source")).trim(),
      note: String(data.get("note")).trim(),
      author: String(data.get("author")).trim(),
      updatedAt: new Date().toISOString(),
    };
    if (!value.note || !value.author)
      return setError("Preencha o responsável e a justificativa.");
    if (!safeSource(value.source))
      return setError("Informe uma fonte com http:// ou https://.");
    if (
      !Number.isFinite(value.grade) ||
      value.grade < 0 ||
      value.grade > 10 ||
      !Number.isFinite(value.marketValue) ||
      value.marketValue < 0 ||
      value.marketValue > 10000
    )
      return setError("Confira a nota e o valor informados.");
    save(value);
  }
  return (
    <form onSubmit={submit} className="evaluation-form">
      <div className="profile">
        <Avatar player={player} large />
        <div>
          <span className="eyebrow">
            {positionNames[player.position]} · {player.country}
          </span>
          <h3>{player.name}</h3>
          <p>
            {player.club} ·{" "}
            {player.age !== null
              ? `${player.age} anos na base`
              : "Idade não informada"}
          </p>
        </div>
        {!player.real && (
          <span className="score large">
            {scoreText(player.score)}
            <small>nota demo</small>
          </span>
        )}
      </div>
      {player.source && (
        <a
          className="source-link"
          href={player.source}
          target="_blank"
          rel="noreferrer"
        >
          Perfil oficial · base de {dateText(player.checkedAt!)}
          <ExternalLink size={13} />
        </a>
      )}
      <div className="form-grid">
        <label>
          Sua nota <span>0 a 10</span>
          <input
            name="grade"
            type="number"
            min="0"
            max="10"
            step="0.1"
            required
            defaultValue={
              evaluation?.grade ?? (player.real ? "" : player.score)
            }
          />
        </label>
        <label>
          Nosso valor <span>R$ milhões</span>
          <input
            name="marketValue"
            type="number"
            min="0"
            max="10000"
            step="0.01"
            required
            defaultValue={
              evaluation?.marketValue ?? (player.real ? "" : player.baseValue)
            }
            placeholder="Valor definido pela sua equipe"
          />
        </label>
      </div>
      <div className="form-note">
        <Sparkles size={17} />
        <span>
          {player.real
            ? "Sua nota pode compor a recomendação contextual. Seu valor monetário é uma opinião independente do valor externo e do plano de contratação."
            : "No cenário fictício, a nota da equipe pesa 45% no pódio. O valor próprio permanece separado do custo."}
        </span>
      </div>
      <label>
        Quem está avaliando?
        <input
          name="author"
          required
          maxLength={100}
          defaultValue={evaluation?.author ?? author}
          placeholder="Seu nome ou sua equipe"
        />
      </label>
      <label>
        Justificativa
        <textarea
          name="note"
          required
          maxLength={2000}
          rows={4}
          defaultValue={evaluation?.note ?? ""}
          placeholder="Desempenho, potencial, contexto… o que sustenta sua visão?"
        />
      </label>
      <label>
        Fonte ou notícia <span>opcional</span>
        <input
          name="source"
          type="url"
          maxLength={2000}
          defaultValue={source || evaluation?.source || ""}
          placeholder="https://…"
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full" type="submit">
        <Check size={17} />
        Salvar avaliação
      </button>
    </form>
  );
}
