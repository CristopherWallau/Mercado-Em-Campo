/** true na versão publicada no GitHub Pages (sem servidor). */
export const STATIC_MODE = import.meta.env.VITE_STATIC === "1";
/** Ajusta caminhos de public/ ao subdiretório do site (ex.: /Mercado-Em-Campo/). */
export const asset = (path?: string | null) =>
  path?.startsWith("/") ? import.meta.env.BASE_URL + path.slice(1) : (path ?? undefined);
