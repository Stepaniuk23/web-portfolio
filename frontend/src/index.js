import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import "./reset.css";
import "./variables.css";

const container = document.getElementById("root");
const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (container.firstElementChild) {
  // Готовая страница: текст уже в HTML (см. scripts/prerender-meta.js).
  // React «оживляет» его и сам подхватывает теги из <head>, поэтому их не трогаем.
  ReactDOM.hydrateRoot(container, app);
} else {
  // Пустая оболочка (build/app.html: 404, приватные галереи) и "npm start".
  // Каждая страница задаёт свои теги через <Helmet>, поэтому убираем
  // статические, чтобы не было дублей.
  document
    .querySelectorAll(
      [
        "head > title",
        'head > meta[name="description"]',
        'head > link[rel="canonical"]',
        'head > link[rel="alternate"][hreflang]',
        'head > meta[property="og:title"]',
        'head > meta[property="og:description"]',
        'head > meta[property="og:url"]',
        'head > meta[property="og:locale"]',
      ].join(", "),
    )
    .forEach((el) => el.remove());

  ReactDOM.createRoot(container).render(app);
}
