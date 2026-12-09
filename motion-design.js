window.portfolioMotion = (() => {
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 740px), (pointer: coarse)");
  const settle = "cubic-bezier(.19,.78,.18,1)";
  const paper = "cubic-bezier(.22,.68,.20,1)";
  const running = new Set();
  let observer;
  let group;
  let openingActive = false;

  function enabled() {
    return !system.matches && typeof i18n !== "undefined" && !i18n.reduced() &&
      typeof Element.prototype.animate === "function";
  }

  function play(node, frames, duration, delay = 0, easing = settle) {
    if (!node) return;
    const animation = node.animate(frames, { duration, delay, easing, fill: "backwards" });
    running.add(animation);
    const release = () => running.delete(animation);
    animation.finished.then(release, release);
  }

  function reset() {
    observer?.disconnect();
    observer = undefined;
    group?.abort();
    group = undefined;
    if (openingActive) {
      openingActive = false;
      delete document.documentElement.dataset.opening;
      window.portfolioPrelude?.finish();
      performance.mark("portfolio:opening-end");
    }
    for (const animation of running) animation.cancel();
    running.clear();
  }

  function lift(node, px, opacity, duration, delay) {
    play(node, [{ transform: `translateY(${px}px)`, opacity },
      { transform: "none", opacity: 1 }], duration, delay, paper);
  }

  function opening(planes, awakeningSky) {
    if (!enabled() || document.hidden || scrollY > 4) return;
    const prelude = window.portfolioPrelude;
    const shell = document.querySelector(".prelude");
    if (getComputedStyle(shell).position !== "fixed") return;
    if (shell.contains(document.activeElement)) {
      prelude.finish();
      document.querySelector(".works-button").focus({ preventScroll: true });
      return;
    }
    const handoff = prelude.finish(true);
    openingActive = true;
    performance.mark("portfolio:opening-start");
    document.documentElement.dataset.opening = "playing";
    group = new AbortController();
    const { signal } = group;
    const options = { capture: true, passive: true, signal };
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "resize"]) {
      addEventListener(type, event => {
        // A skip already under the pointer remains clickable through the handoff.
        if (event.target.closest?.(".prelude-skip") && type !== "resize") return;
        reset();
      }, options);
    }
    shell.querySelector("button").addEventListener("click", () => {
      reset();
      document.querySelector(".works-button").focus({ preventScroll: true });
    }, { signal });
    addEventListener("scroll", () => { if (scrollY > 4) reset(); }, options);

    const short = compact.matches;
    const isChinese = document.documentElement.lang === "zh-CN";
    const title = document.querySelector(".hero h1");
    title.classList.add("opening-lines");
    signal.addEventListener("abort", () => title.classList.remove("opening-lines"), { once: true });
    const loader = shell.querySelector(".prelude-moon");
    if (handoff) dissolve(shell);
    if (planes) {
      cloudArrival(planes, short);
      awakeningSky?.open(play, { short, handoff, loader });
    } else {
      play(document.querySelector(".camera"), [{ opacity: .45 }, { opacity: 1 }], 930);
    }
    revealTitle(title, isChinese, short);
    lift(document.querySelector(".hero-positioning"), short ? 12 : 20, 0, 550, short ? 1780 : 2030);
    lift(document.querySelector(".works-button"), 9, 0, 505, short ? 2150 : 2390);
    lift(document.querySelector(".descent"), -8, 0, 430, short ? 2340 : 2610);
    const timeout = setTimeout(reset, short ? 2790 : 3090);
    signal.addEventListener("abort", () => clearTimeout(timeout), { once: true });
  }

  function revealTitle(title, isChinese, short) {
    const edge = "inset(-.27em -.35em -.26em -.35em)";
    const masks = isChinese ? ["inset(-.27em 44% -.26em 44%)", "inset(-.27em -.35em 93% -.35em)"] :
      ["inset(-.27em 100% -.26em -.35em)", "inset(-.27em -.35em -.26em 100%)"];
    const starts = isChinese ? ["scaleX(.88) scaleY(.92)", "translateY(-.18em) scaleY(.72)"] :
      ["translateX(-.22em) scaleX(.91)", "translateX(.39em) skewX(-7deg) scaleX(1.07)"];
    title.querySelectorAll("[data-l10n]").forEach((line, index) => {
      const delay = (short ? 1040 : 1240) + index * (isChinese ? 295 : 340);
      play(line, [
        { clipPath: masks[index], transform: starts[index], opacity: 0 },
        { clipPath: edge, opacity: 1, offset: .77 },
        { clipPath: edge, transform: "none", opacity: 1 },
      ], short ? 820 : 1030, delay, "cubic-bezier(.22,.66,.2,1)");
    });
  }

  function dissolve(shell) {
    play(shell.querySelector(".prelude-note"), [
      { opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(7px)" },
    ], 250);
    play(shell.querySelector(".prelude-sky"), [{ opacity: 1 }, { opacity: 0 }],
      455, 0, "cubic-bezier(.23,.56,.35,1)");
    // The painted crescent takes over at the same screen position.
    play(shell.querySelector(".prelude-moon"), [
      { opacity: 1 }, { opacity: .84, offset: .31 }, { opacity: 0 },
    ], 355, 0, "ease-in-out");
    const fade = setTimeout(() => window.portfolioPrelude.finish(), 495);
    group.signal.addEventListener("abort", () => clearTimeout(fade), { once: true });
  }

  function cloudArrival(planes, short) {
    const banks = short ? [["cloud-mid", -14, 21, 1330], ["cloud-left", -39, 37, 1440],
      ["cloud-right", 34, 32, 1530]] : [
      ["cloud-far", 0, 23, 1500], ["cloud-mid", -27, 41, 1640],
      ["cloud-left", -70, 52, 1760], ["cloud-right", 62, 44, 1880],
    ];
    for (const [index, [id, x, y, duration]] of banks.entries()) {
      play(planes[id].image, [{ translate: `${x}px ${y}px` }, { translate: "none" }], duration, 70 + 75 * index);
    }
  }

  function revealCover(image, lead, delay, matched = false) {
    if (!image.naturalWidth || image.closest(":focus-visible")) return;
    if (compact.matches) {
      lift(image, 9, .68, 425, delay);
      return;
    }
    const start = matched ? "inset(29% 0 0)" : lead ? "inset(0 0 63%)" : "inset(0 43% 0 0)";
    play(image, [
      { clipPath: start, translate: matched ? "0 -16px" : "0 21px", scale: lead ? 1.065 : 1.042, opacity: .63 },
      { clipPath: "inset(0)", translate: "none", scale: 1, opacity: 1 }
    ], lead ? 930 : 745, delay, paper);
  }

  function folio(content, { animate = false, cover = false, filtered = false } = {}) {
    if (!enabled() || document.hidden) return;
    group = new AbortController();
    const signal = group.signal;
    const short = compact.matches;
    const page = document.body.dataset.journalPage;
    const cold = !animate && !filtered;
    if (!filtered && scrollY < 32) {
      const h1 = content.querySelector("h1");
      const side = page === "works" && document.documentElement.lang !== "zh-CN";
      const openingEdge = side ? "inset(-.24em 43% -.25em -.25em)" :
        "inset(-.24em -.25em 55% -.25em)";
      play(h1, [
        { clipPath: short ? "inset(-.24em -.25em 20% -.25em)" : openingEdge,
          transform: `translateY(${short ? 16 : 37}px)`, opacity: .49 },
        { clipPath: "inset(-.24em -.25em -.25em)", transform: "none", opacity: 1 }
      ], short ? 530 : 820, 0, paper);
      lift(content.querySelector(".folio-intro, .profile-signature"), short ? 6 : 13, cold ? .8 : .36,
        480, cold ? 65 : 145);
      lift(content.querySelector(".profile-lead, .contact-card, .chapter-index"), short ? 6 : 16,
        cold ? .8 : .48, 500, cold ? 100 : 230);
      const art = content.querySelector(".journal-plate");
      if (art) {
        const edge = page === "about" ? "inset(0 0 42%)" : page === "process" ? "inset(0 35% 0 0)" : "inset(27% 0 0)";
        play(art, [
          { clipPath: short ? "inset(0)" : edge, translate: page === "contact" ? "12px 12px" : "0 15px", opacity: .56 },
          { clipPath: "inset(0)", translate: "none", opacity: 1 }
        ], short ? 480 : 850, short ? 75 : 145, paper);
      }
    }
    if (!("IntersectionObserver" in window)) return;
    observer = new IntersectionObserver(entries => {
      if (signal.aborted) return;
      const ordered = entries.filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      for (const [index, { target }] of ordered.entries()) {
        observer?.unobserve(target);
        const card = target.closest(".work-card");
        const isLead = card?.classList.contains("lead") || target.classList.contains("case-cover");
        const image = target.querySelector("img");
        const delay = Math.min(short ? 90 : 220, index * (short ? 35 : 76) +
          (card?.classList.contains("side") ? (short ? 30 : 100) : 0));
        if (!image) {
          play(target, [
            { clipPath: short ? "inset(-.24em -.25em -.25em)" : "inset(-.24em -.25em 42% -.25em)",
              transform: `translateY(${short ? 10 : 24}px)`, opacity: .58 },
            { clipPath: "inset(-.24em -.25em -.25em)", transform: "none", opacity: 1 }
          ], short ? 400 : 650, 0, paper);
          continue;
        }
        const start = () => {
          const rect = target.getBoundingClientRect();
          if (rect.bottom <= 0 || rect.top >= innerHeight || target.closest(":focus-visible")) return;
          revealCover(image, isLead, delay, cover && !card);
          lift(card?.querySelector(".work-meta") || target.querySelector("figcaption"), 9, .58, 390, delay + 140);
        };
        if (image.complete) start();
        else image.addEventListener("load", start, { once: true, signal });
      }
    }, { rootMargin: "-10% 0px -5%", threshold: .12 });
    const targets = content.querySelectorAll(".catalogue-section > h2, .work-card .cover, .case-cover, " +
      "[data-process-section] h2, [data-process-section] figure, .exploration h2");
    for (const target of targets) observer.observe(target);
  }

  document.addEventListener("portfolio:motionchange", reset);
  document.addEventListener("portfolio:beforelanguagechange", reset);
  document.addEventListener("portfolio:opening-skip", reset);
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  document.addEventListener("focusin", event => {
    if (!event.target.matches(":focus-visible")) return;
    if (openingActive && !event.target.matches(".prelude-skip")) reset();
    else for (const animation of running) {
      if (event.target.contains(animation.effect.target)) animation.cancel();
    }
  });
  system.addEventListener?.("change", reset);
  compact.addEventListener?.("change", reset);
  addEventListener("pagehide", reset);
  return { opening, folio, reset };
})();
