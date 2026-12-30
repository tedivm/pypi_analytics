// Prerender the landing page so crawlers get real HTML content and GitHub Pages serves index.html
// with a 200 status instead of the SPA 404 fallback. Package routes remain client-rendered.
export const prerender = true;
export const ssr = true;
