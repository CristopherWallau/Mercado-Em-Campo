import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  ClipboardList,
  ExternalLink,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import articles from "./content/news.json";
import { dateText, Dialog } from "./ui";
import { findPlayer } from "./domain";
import type { Player } from "./data";
export type Article = (typeof articles)[number];
export function News({
  accountId,
  favoriteClub,
  prioritizeTeam,
  evaluate,
}: {
  accountId: string;
  favoriteClub: string;
  prioritizeTeam: boolean;
  evaluate: (player: Player, source: string) => void;
}) {
  const [filter, setFilter] = useState(prioritizeTeam ? "Meu time" : "Todas");
  const [query, setQuery] = useState("");
  const [article, setArticle] = useState<Article | null>(null);
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const values = JSON.parse(
        localStorage.getItem(`mec:bookmarks:${accountId}`) ?? "[]",
      );
      return Array.isArray(values)
        ? values.filter((v) => typeof v === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [onlySaved, setOnlySaved] = useState(false);
  const visible = articles.filter(
    (a) =>
      (filter !== "Meu time" || a.clubId === favoriteClub) &&
      (filter !== "Transferências" || a.category === "Transferências") &&
      (!onlySaved || saved.includes(a.id)) &&
      `${a.title} ${a.publisher}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  function bookmark(id: string) {
    const next = saved.includes(id)
      ? saved.filter((s) => s !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(`mec:bookmarks:${accountId}`, JSON.stringify(next));
    } catch {
      /* Still usable in memory. */
    }
  }
  return (
    <section className="news-page">
      <div className="news-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input
            type="search"
            aria-label="Buscar notícias"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar notícia, assunto ou time…"
          />
        </label>
        <button
          className={`filter-button ${onlySaved ? "selected" : ""}`}
          aria-pressed={onlySaved}
          onClick={() => setOnlySaved(!onlySaved)}
        >
          <Bookmark size={17} />
          Salvas
        </button>
      </div>
      <div className="news-tabs">
        {["Todas", "Meu time", "Transferências"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={filter === f ? "active" : ""}
          >
            {f}
          </button>
        ))}
        <span>
          <SlidersHorizontal size={14} />
          Curadoria · 15 nov 2026
        </span>
      </div>
      <div className="news-grid">
        {visible.map((a, i) => (
          <article
            className={`news-card ${i === 0 ? "featured" : ""}`}
            key={a.id}
          >
            <button
              className="news-image"
              onClick={() => setArticle(a)}
              aria-label={`Ler ${a.title}`}
            >
              {a.photo ? <img src={a.photo} alt="" /> : <span>MC</span>}
              <span className="news-category">{a.category}</span>
              {i === 0 && <b className="featured-label">EM DESTAQUE</b>}
            </button>
            <div className="news-card-content">
              <span className="eyebrow">
                {a.publisher} · {dateText(a.date)}
              </span>
              <button className="news-title" onClick={() => setArticle(a)}>
                <h2>{a.title}</h2>
              </button>
              <p>{a.summary}</p>
              <div className="news-card-footer">
                <button onClick={() => setArticle(a)}>
                  Ler contexto
                  <ArrowUpRight size={16} />
                </button>
                <button
                  className={`icon-button ${saved.includes(a.id) ? "bookmarked" : ""}`}
                  aria-label={`${saved.includes(a.id) ? "Remover" : "Salvar"} notícia ${a.title}`}
                  onClick={() => bookmark(a.id)}
                >
                  <Bookmark
                    size={17}
                    fill={saved.includes(a.id) ? "currentColor" : "none"}
                  />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className="panel empty-state">
          <Search size={30} />
          <h3>Nenhuma notícia encontrada.</h3>
          <p>Tente outra busca ou veja todas as notícias.</p>
          <button
            className="button secondary"
            onClick={() => {
              setQuery("");
              setFilter("Todas");
              setOnlySaved(false);
            }}
          >
            Limpar filtros
          </button>
        </div>
      )}
      <p className="data-footnote">
        Seleção de notícias oficiais com data de publicação. Este feed é um
        recorte salvo em 15/11/2026; não há atualização automática. Fotografias:
        divulgação dos clubes.
      </p>
      {article && (
        <Dialog
          title="Contexto para sua análise"
          close={() => setArticle(null)}
          wide
        >
          <div className="article-detail">
            {article.photo && (
              <img className="article-cover" src={article.photo} alt="" />
            )}
            <span className="eyebrow">
              {article.category} · {dateText(article.date)}
            </span>
            <h3>{article.title}</h3>
            <p>{article.summary}</p>
            <a
              href={article.url}
              target="_blank"
              rel="noreferrer"
              className="source-link"
            >
              Ler matéria completa · {article.publisher}
              <ExternalLink size={15} />
            </a>
            <div className="article-evaluate">
              <ClipboardList size={22} />
              <div>
                <h4>Transforme contexto em opinião.</h4>
                <p>
                  Use esta matéria como fonte da sua avaliação de{" "}
                  {findPlayer(article.playerId).name}.
                </p>
              </div>
            </div>
            <button
              className="button primary full"
              onClick={() => {
                evaluate(findPlayer(article.playerId), article.url);
                setArticle(null);
              }}
            >
              Avaliar {findPlayer(article.playerId).name}
              <ArrowUpRight size={17} />
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
