const sitePreferences = {
  read(name) {
    try { return localStorage.getItem(`little-corner.${name}`); }
    catch { return null; }
  },
  write(name, value) {
    try { localStorage.setItem(`little-corner.${name}`, value); }
    catch { /* URLs still carry explicit preferences between local files. */ }
  }
};

const i18n = (() => {
  const html = document.documentElement;
  const param = name => new URLSearchParams(location.search).get(name);
  const validLanguage = language => language === "zh" || language === "en";
  const validMotion = value => value === "off" || value === "on";
  const storedLanguage = sitePreferences.read("lang");
  const historyVisit = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  let language = historyVisit && validLanguage(storedLanguage) ? storedLanguage
    : validLanguage(param("lang")) ? param("lang") : storedLanguage === "zh" ? "zh" : "en";
  const storedMotion = sitePreferences.read("motion");
  let motion = validMotion(param("motion")) ? param("motion") : validMotion(storedMotion) ? storedMotion : null;
  const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const title = personalProfile.titleLineOne.map((line, index) =>
    line + (index ? "" : " ") + personalProfile.titleLineTwo[index]);
  const copy = {
    ...uiCopy,
    ...Object.fromEntries(["name", "titleLineOne", "titleLineTwo", "shortBio"].map(key => [key, personalProfile[key]])),
    siteTitle: title,
    homeLabel: [`${personalProfile.name[0]}, home`, `${personalProfile.name[1]}，首页`]
  };
  const targets = [["data-l10n", "textContent"], ["data-l10n-label", "aria-label"],
    ["data-l10n-alt", "alt"], ["data-l10n-content", "content"]];
  const text = (value, lang = language) => Array.isArray(value) ? value[lang === "zh" ? 1 : 0] : value;
  const t = key => text(copy[key]);
  const linkLanguage = value => {
    if (!/^(?:\.\/)?(?:index|folio)\.html(?:[?#]|$)/.test(value)) return value;
    const url = new URL(value, location.href);
    url.searchParams.set("lang", language);
    if (motion) url.searchParams.set("motion", motion);
    return value.split(/[?#]/, 1)[0] + url.search + url.hash;
  };

  function syncLinks(root) {
    root.querySelectorAll("a[href]").forEach(link => {
      const original = link.getAttribute("href");
      const updated = linkLanguage(original);
      if (updated !== original) link.setAttribute("href", updated);
    });
  }

  function localize(root = document) {
    for (const [attribute, target] of targets) {
      for (const element of root.querySelectorAll(`[${attribute}]`)) {
        const source = element.getAttribute(attribute);
        const value = text(source.startsWith("[") ? JSON.parse(source) : copy[source]);
        if (value == null) continue;
        if (target === "textContent") {
          if (element.textContent !== value) element.textContent = value;
        } else if (element.getAttribute(target) !== value) element.setAttribute(target, value);
      }
    }
    syncLinks(root);
  }

  function rememberInUrl(name, value) {
    const url = new URL(location.href);
    url.searchParams.set(name, value);
    try { history.replaceState(history.state, "", url.href); }
    catch { /* A restricted file viewer can still localize this document. */ }
  }

  function reduced() { return systemMotion.matches || motion === "off"; }

  function describeMotion(button) {
    button.textContent = text(reduced() ? ["Motion reduced", "动态已减少"] : copy.reducedMotion);
    button.setAttribute("aria-pressed", String(reduced()));
    button.setAttribute("aria-disabled", String(systemMotion.matches));
    button.title = systemMotion.matches ? text([
      "Reduced motion is enabled in your system settings.", "系统已启用减少动态。"
    ]) : "";
  }

  function applyLanguage() {
    html.lang = language === "zh" ? "zh-CN" : "en";
    if (document.querySelector(".journey")) document.title = t("siteTitle");
    document.querySelectorAll("[data-language]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.language === language)));
    localize();
    document.querySelectorAll(".motion-toggle").forEach(describeMotion);
  }

  function setLanguage(next) {
    if (!validLanguage(next) || language === next) return;
    document.dispatchEvent(new Event("portfolio:beforelanguagechange"));
    language = next;
    sitePreferences.write("lang", language);
    rememberInUrl("lang", language);
    applyLanguage();
    document.dispatchEvent(new Event("portfolio:languagechange"));
  }

  function applyMotion() {
    document.body.classList.toggle("motion-off", reduced());
    document.querySelectorAll(".motion-toggle").forEach(describeMotion);
    document.dispatchEvent(new Event("portfolio:motionchange"));
  }

  function toggleMotion() {
    if (systemMotion.matches) return;
    motion = reduced() ? "on" : "off";
    sitePreferences.write("motion", motion);
    rememberInUrl("motion", motion);
    syncLinks(document);
    applyMotion();
  }

  function carryLanguageIntoHistory() {
    if (param("lang") && param("lang") !== language) rememberInUrl("lang", language);
  }

  document.querySelectorAll("[data-language]").forEach(button =>
    button.addEventListener("click", () => setLanguage(button.dataset.language)));
  document.querySelectorAll(".motion-toggle").forEach(button => {
    button.hidden = param("ui") === "clean";
    button.addEventListener("click", toggleMotion);
  });
  systemMotion.addEventListener("change", applyMotion);
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    const latestLanguage = sitePreferences.read("lang");
    if (validLanguage(latestLanguage)) setLanguage(latestLanguage);
    const latestMotion = sitePreferences.read("motion");
    if (validMotion(latestMotion) && latestMotion !== motion) {
      motion = latestMotion;
      rememberInUrl("motion", motion);
      syncLinks(document);
      applyMotion();
    }
  });
  applyLanguage();
  applyMotion();
  if (historyVisit) carryLanguageIntoHistory();

  return { text, t, localize, reduced, carryLanguageIntoHistory };
})();
