// Используется только при сборке (scripts/prerender-meta.js), в браузер не попадает.
// Превращает страницу сайта в готовый HTML — тот же, что React рисует в браузере.
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { AppContent } from "./App";

export function renderPage(url) {
  return renderToString(
    <HelmetProvider>
      <StaticRouter location={url}>
        <AppContent />
      </StaticRouter>
    </HelmetProvider>,
  );
}
