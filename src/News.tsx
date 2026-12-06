import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  ExternalLink,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import curated from "./content/news.json";
import { dateText, Dialog } from "./ui";
import { asset } from "./asset";
export type Article = {
  id: string;
  clubId: string;
  category: string;
  date: string;
  title: string;
  summary: string;
  url: string;
  playerId: string | null;
  publisher: string;
  photo: string | null;
};
type LiveFeed = { updatedAt: string; articles: Article[] };
const isArticle = (a: unknown): a is Article => {
  const x = a as Article;
  return (
    !!x &&
    typeof x.id === "string" &&
    typeof x.title === "string" &&
    typeof x.date === "string" &&
    typeof x.url === "string" &&
    /^https:\/\//.test(x.url)
  );
};
/** Manchetes do dia (public/news-live.json, gerado 1x por dia). */
function useLiveNews() {
  const [feed, setFeed] = useState<LiveFeed | null>(null);
  useEffect(() => {
    let active = true;
    fetch(asset("/news-live.json")!, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.articles)) return;
        setFeed({
          updatedAt: String(data.updatedAt ?? ""),
          articles: data.articles.filter(isArticle),
        });
      })
      .catch(() => {
        /* Sem feed do dia: mostra só a curadoria. */
      });
    return () => {
      active = false;
    };
  }, []);
  return feed;
}
export function News({
  accountId,
  favoriteClub,
  prioritizeTeam,
}: {
  accountId: string;
  favoriteClub: string;
  prioritizeTeam: boolean;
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
  const live = useLiveNews();
  const articles: Article[] = [
    ...(live?.articles ?? []),
    ...(curated as Article[]),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const updatedLabel = live?.updatedAt
    ? new Date(live.updatedAt).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const seenUrls = new Set<string>();
  const visible = articles.filter(
    (a) =>
      (filter !== "Meu time" || a.clubId === favoriteClub) &&
      (filter !== "Transferências" || a.category === "Transferências") &&
      (!onlySaved || saved.includes(a.id)) &&
      `${a.title} ${a.publisher}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()) &&
      !seenUrls.has(a.url) &&
      !!seenUrls.add(a.url),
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
          {updatedLabel
            ? `Atualizado em ${updatedLabel}`
            : "Curadoria · 15 nov 2026"}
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
              {a.photo ? (
                <img
                  src={asset(a.photo)}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span>MC</span>
              )}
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
        {updatedLabel
          ? `Manchetes do dia buscadas automaticamente uma vez por dia no ge (última atualização: ${updatedLabel}), junto com a seleção de notícias oficiais de 15/11/2026. Fotos e matérias: ge. Abra a matéria completa na fonte.`
          : "Seleção de notícias oficiais com data de publicação, salva em 15/11/2026. Fotografias: divulgação dos clubes."}
      </p>
      {article && (
        <Dialog
          title="Contexto para sua análise"
          close={() => setArticle(null)}
          wide
        >
          <div className="article-detail">
            {article.photo && (
              <img
                className="article-cover"
                src={asset(article.photo)}
                alt=""
                referrerPolicy="no-referrer"
              />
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
          </div>
        </Dialog>
      )}
    </section>
  );
}
