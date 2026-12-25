import { useEffect, useRef, useState } from "react";
import LangLink from "../../i18n/LangLink";
import { useT } from "../../i18n/LanguageContext";
import {
  OPEN_SETTINGS_EVENT,
  getConsent,
  setConsent,
} from "../../consent";
import "./CookieBanner.css";

function CookieBanner() {
  // Сначала баннер скрыт: в готовом HTML его быть не должно, и он не должен
  // мелькать у тех, кто уже сделал выбор. Выбор проверяем после запуска.
  const [visible, setVisible] = useState(false);
  const headingRef = useRef(null);
  const t = useT();

  // Move focus only on re-open; on first load avoid stealing focus from the page
  const reopened = useRef(false);

  useEffect(() => {
    if (getConsent() === null) setVisible(true);

    const reopen = () => {
      reopened.current = true;
      setVisible(true);
    };
    window.addEventListener(OPEN_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, reopen);
  }, []);

  useEffect(() => {
    if (visible && reopened.current) headingRef.current?.focus();
  }, [visible]);

  if (!visible) return null;

  const choose = (value) => {
    setConsent(value);
    setVisible(false);
  };

  return (
    <section
      className="cookie-banner"
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-text"
    >
      <div className="cookie-banner-copy">
        <h2
          id="cookie-banner-title"
          className="cookie-banner-title"
          ref={headingRef}
          tabIndex={-1}
        >
          {t("cookie.title")}
        </h2>
        <p id="cookie-banner-text" className="cookie-banner-text">
          {t("cookie.text")}{" "}
          <LangLink to="/privacy-policy">{t("footer.privacy")}</LangLink>{" "}
          {t("cookie.and")}{" "}
          <LangLink to="/cookie-policy">{t("footer.cookies")}</LangLink>.
        </p>
      </div>
      <div className="cookie-banner-actions">
        <button
          type="button"
          className="btn-ghost cookie-banner-btn"
          onClick={() => choose("denied")}
        >
          {t("cookie.decline")}
        </button>
        <button
          type="button"
          className="btn-ghost cookie-banner-btn cookie-banner-btn-primary"
          onClick={() => choose("granted")}
        >
          {t("cookie.accept")}
        </button>
      </div>
    </section>
  );
}

export default CookieBanner;
