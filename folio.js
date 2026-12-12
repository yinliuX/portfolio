const { projects, legacyProjects } = portfolioData;
const content = document.querySelector("#content");
const entry = () => new URLSearchParams(location.search);
const mediaOptions = ["All media", ...new Set(projects.flatMap(project => project.types))];
const preview = document.getElementById("image-preview");
let returnPoint;
let previewTrigger;
let copyStatus = "";
let readingPoint;
const visitPoints = new Map();
let visitKey;
let displayedHash;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const visibleVideo = new IntersectionObserver(entries => {
  for (const item of entries) if (!item.isIntersecting) item.target.pause();
}, { threshold: .05 });
const pauseVideos = () => content.querySelectorAll("video").forEach(video => video.pause());
window.addEventListener("pagehide", pauseVideos);
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseVideos(); });

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

const localized = (value, attribute = "") => value == null ? ""
  : `data-l10n${attribute}="${escapeHTML(JSON.stringify(Array.isArray(value) ? value : [value, value]))}"`;
const phrase = (value, tag = "span") => `<${tag} ${localized(value)}></${tag}>`;
const inBoth = formatter => ["en", "zh"].map(lang => formatter(value => i18n.text(value, lang), lang));
const mediumLabel = value => uiCopy[value === mediaOptions[0] ? "allMedia" : value];
const mediaLabel = values => inBoth((text, lang) => values.map(value => text(mediumLabel(value))).join(lang === "zh" ? "、" : " / "));

function state() {
  const [route, search] = location.hash.slice(1).split("?");
  const params = new URLSearchParams(search);
  return {
    route: route === "folio-main" || !route ? "works" : route,
    media: mediaOptions.find(option => option === params.get("media")) ?? mediaOptions[0],
    course: params.get("source") === "course",
    assignment: params.get("assignment"),
    section: params.get("section")
  };
}

function indexHash(view) {
  const params = new URLSearchParams();
  if (view.media !== mediaOptions[0]) params.set("media", view.media);
  if (view.course) params.set("source", "course");
  return `#works${params.size ? `?${params}` : ""}`;
}

function projectHash(id, view, assignment) {
  const href = indexHash(view).replace("#works", `#project-${id}`);
  if (!assignment) return href;
  return `${href}${href.includes("?") ? "&" : "?"}assignment=${encodeURIComponent(assignment)}`;
}

function sceneReturn(scene = entry().get("from")) {
  const labels = { valley: uiCopy.backValley, room: uiCopy.backRoom, base: uiCopy.backBase };
  if (!Object.hasOwn(labels, scene)) return ["index.html#home", uiCopy.backJourney];
  const origin = entry().get("from");
  const trigger = entry().get("trigger");
  const control = scene === "valley" ? "profile-link" : scene === origin && trigger ? trigger : "";
  return [`index.html${control ? `?focus=${encodeURIComponent(control)}` : ""}#${scene}`, labels[scene]];
}

function returnLink([href, label], direction = "←") {
  const target = href.startsWith("https://") ? ' target="_blank" rel="noopener noreferrer"' : "";
  return `<a class="return-link" href="${escapeHTML(href)}"${target}><span aria-hidden="true">${direction}</span> ${phrase(label)}</a>`;
}

function heading(title, intro, back, { meta, titleLang } = {}) {
  return `<header class="folio-header">
    ${back ? returnLink(back) : ""}
    <h1 class="folio-title" tabindex="-1" ${titleLang ? `lang="${titleLang}"` : ""} ${localized(title)}></h1>
    ${meta ? `<p class="work-meta" ${localized(meta)}></p>` : ""}
    ${intro ? `<p class="folio-intro" ${localized(intro)}></p>` : ""}
  </header>`;
}

function filters(options, selected, field) {
  return options.map(([value, label]) => `<button type="button" data-filter="${field}" data-value="${escapeHTML(value)}" aria-pressed="${value === selected}" ${localized(label)}></button>`).join("");
}

function card(project, view, position) {
  const imageClass = `cover ${project.coverStyle || ""}`;
  const loading = position === "archive" ? "lazy" : "eager";
  const cover = project.cover
    ? `<img src="media/${project.cover}" alt="" loading="${loading}" decoding="async">`
    : phrase(["Cover pending permission", "原作封面待公开许可"], "span");
  return `<li class="work-card ${position}${project.coverStyle === "portrait" ? " portrait-work" : ""}">
    <a class="project-card" data-project="${escapeHTML(project.id)}" href="${escapeHTML(projectHash(project.id, view))}">
      <div class="${imageClass}${project.cover ? "" : " cover-pending"}">${cover}</div>
      <div class="card-body">
        <p class="work-meta"><b ${localized(mediaLabel(project.types))}></b> ${phrase(project.context)}</p>
        <h3 ${typeof project.title === "string" ? 'lang="en"' : ""} ${localized(project.title)}></h3>
        <p class="card-summary" ${localized(project.summary)}></p>
      </div>
    </a>
  </li>`;
}

function creditRows(authorship, { compact = false, sources } = {}) {
  const { aiTools, ...values } = authorship;
  const list = aiTools && inBoth((_, lang) => aiTools.join(lang === "zh" ? "、" : ", "));
  const fields = [
    ["creator", values.creator],
    ["projectType", uiCopy[values.projectType]],
    ...(!compact ? [["role", values.role], ["contribution", values.contribution], ["teamCredits", values.teamCredits]] : []),
    ["aiTools", list],
    ...(!compact ? [["aiCollaboration", values.aiCollaboration], ["assetSources", sources || values.sources]] : [])
  ];
  return fields.filter(([, value]) => value).map(([label, value]) =>
    `<div>${phrase(uiCopy[label], "dt")}${phrase(value, "dd")}</div>`).join("");
}

function courseProject(project, view) {
  const label = inBoth(text => `${text(uiCopy.viewProject)} · ${text(project.title)}`);
  return `<a class="course-project-link project-card" data-project="${project.id}" href="${escapeHTML(projectHash(project.id, view))}" ${localized(label, "-label")}>
    <img src="media/${project.cover}" alt="" loading="lazy" decoding="async">
    <span>${phrase(uiCopy.viewProject)}</span>
  </a>`;
}

function courseTask(task, view) {
  return `<section class="course-task">${phrase(task.title, "h3")}
    ${task.summary ? phrase(task.summary, "p") : ""}
    ${task.video ? film(task.video) : task.figures.slice(0, 1).map(item => figure(item)).join("")}
    ${task.id && task.figures.length > 1 ? `<a class="return-link" data-project="${task.id}" href="${escapeHTML(projectHash(task.id, view))}">
      ${phrase(uiCopy.showcaseDetails)}</a>` : ""}
  </section>`;
}

function courseSkill(skill) {
  return `<section class="course-skill">${phrase(skill.title, "h3")}${phrase(skill.name, "p")}
    <dl>${skill.evidence.map(([label, value]) => `<div>${phrase(uiCopy[label], "dt")}${phrase(value, "dd")}</div>`).join("")}</dl>
    ${skill.output ? `<blockquote>${phrase(uiCopy.exampleOutput, "strong")}${phrase(skill.output, "p")}</blockquote>` : ""}
    ${skill.file ? `<a class="return-link" href="media/${skill.file}" download>${phrase(skill.downloadLabel || uiCopy.downloadSkill)} <span aria-hidden="true">↓</span></a>` : ""}
  </section>`;
}

function courseResults(view) {
  const entries = coursework.map(entry => {
    const project = entry.projectId === hw2.id ? hw2 : projects.find(item => item.id === entry.projectId);
    const title = inBoth((text, lang) => `${lang === "zh" ? `作业 ${entry.number} · ` : `Homework ${entry.number} — `}${text(project?.title || entry.title)}`);
    const deliverables = entry.deliverables?.length ? `<ul class="assignment-list">${entry.deliverables.map(({ href, label }) =>
      `<li>${returnLink([href, label], "↗")}</li>`).join("")}</ul>` : "";
    return `<li class="course-assignment" data-homework="${entry.number}">
      <article aria-labelledby="hw-${entry.number}">
        <div class="assignment-heading${project ? " shared-project" : ""}">
          <header><h2 id="hw-${entry.number}" ${localized(title)}></h2>
            ${project?.context ? `<p class="work-meta" ${localized(project.context)}></p>` : ""}
            ${phrase(project?.summary || entry.summary, "p")}
            <dl class="course-credits">${creditRows(project?.authorship || entry.authorship, { compact: Boolean(project?.authorship) })}</dl>
          </header>
          ${project ? courseProject(project, view) : ""}
        </div>
        ${entry.tasks ? `<div class="course-tasks">${entry.tasks.map(task => courseTask(task, view)).join("")}</div>` : ""}
        ${entry.skills ? `<div class="course-skills">${entry.skills.map(courseSkill).join("")}</div>` : ""}
        ${entry.missing && !deliverables ? `<p class="course-missing">${phrase(entry.missing)}</p>` : deliverables}
      </article>
    </li>`;
  });
  return [[`${coursework.length} assignments`, `${coursework.length} 项作业`], `<ol class="course-assignments" role="list">${entries.join("")}</ol>`];
}

function results(view) {
  if (view.course) return courseResults(view);
  const matches = projects.filter(project => view.media === mediaOptions[0] || project.types.includes(view.media));
  return [
    [`${matches.length} ${matches.length === 1 ? "work" : "works"}`, `${matches.length} 件作品`],
    `<section class="catalogue-section">
      <ul class="work-list" data-count="${matches.length}">${matches.map(project =>
        card(project, view, "exhibit")).join("")}</ul>
    </section>`
  ];
}

const catalogueName = view => view.course ? uiCopy.courses : uiCopy.selectedWorks;
const catalogueIntro = view => view.course ? uiCopy.courseIntro : uiCopy.worksIntro;

function catalogue(view) {
  const [count, body] = results(view);
  const origin = entry().get("from");
  const back = origin === "room" || origin === "base" ? sceneReturn(origin) : null;
  return `<div class="catalogue-opening journal-opening wall-opening">
      ${heading(catalogueName(view), catalogueIntro(view), back, { meta: view.course ? uiCopy.courseName : null })}
      <picture class="journal-plate wall-plate" aria-hidden="true">
        <source media="(max-width: 660px)" srcset="journal/wall-margin.webp">
        <img src="journal/wall.webp" alt="" fetchpriority="low" decoding="async">
      </picture>
    </div>`
    + `<div class="catalogue-controls">
      <div class="filter-group" role="group" data-l10n-label="catalogueView">${filters([["all", uiCopy.selectedWorks], ["course", uiCopy.courses]], view.course ? "course" : "all", "source")}</div>
      <div class="filter-group" data-media-filters ${projects.length <= 6 || view.course ? "hidden" : ""} role="group" data-l10n-label="medium">${filters(mediaOptions.map(value => [value, mediumLabel(value)]), view.media, "media")}</div>
    </div>
    <section class="catalogue-results" data-l10n-label="results">
      ${view.course ? `<nav class="course-index" ${localized(["Jump to an assignment", "快速定位课程作业"], "-label")}>${coursework.map(item => `<button type="button" data-homework-jump="${item.number}">HW${item.number}</button>`).join("")}</nav>` : ""}
      <p class="result-count" role="status" ${localized(count)}></p><div class="result-body">${body}</div>
    </section>`;
}

function figure([file, alt, caption], className = "", loading = "lazy", label) {
  const [width, height] = portfolioImageSizes[file] ?? [];
  return `<figure class="${className}">
    <button class="image-opener" type="button" aria-haspopup="dialog" ${localized(inBoth(text => `${text(uiCopy.viewImage)} · ${text(alt)}`), "-label")}>
      <img src="media/${file}" ${width ? `width="${width}" height="${height}"` : ""} ${localized(alt, "-alt")} loading="${loading}" decoding="async">
      <span aria-hidden="true">⤢</span>
    </button>
    <figcaption>${label ? phrase(label, "strong") + " " : ""}${phrase(caption)}</figcaption>
  </figure>`;
}

function film({ file, title, caption, width, height, poster } = {}, fallbackPoster) {
  if (!file) return "";
  return `<figure class="film">
    <video controls playsinline preload="none" ${width && height ? `style="--film-ratio: ${width} / ${height}"` : ""} poster="media/${poster || fallbackPoster}" ${localized(title, "-label")} src="media/${file}"></video>
    <p class="video-error" role="status" data-l10n="videoError" hidden></p>
    <figcaption>${phrase(title, "strong")} ${phrase(caption)}</figcaption>
  </figure>`;
}

function releaseLinks(release) {
  const label = action => localized(inBoth(text => `${text(uiCopy[action])} · ${text(uiCopy.newTab)}`), "-label");
  const sourceLabel = release.sourceLabel || "sourceCode";
  return `<div class="case-release">
    <a href="${release.live}" target="_blank" rel="noopener noreferrer" class="paper-button" ${label(release.action)}>${phrase(uiCopy[release.action])} <span aria-hidden="true">↗</span></a>
    ${release.source ? `<a href="${release.source}" target="_blank" rel="noopener noreferrer" class="return-link" ${label(sourceLabel)}>${phrase(uiCopy[sourceLabel])} <span aria-hidden="true">↗</span></a>` : ""}
    ${release.credits ? `<a href="${release.credits}" target="_blank" rel="noopener noreferrer" class="return-link" ${label("assetCredits")}>${phrase(uiCopy.assetCredits)} <span aria-hidden="true">↗</span></a>` : ""}
    ${release.note ? phrase(uiCopy[release.note], "small") : ""}
  </div>`;
}

function projectReturn(project, view) {
  if (!view.course) return [indexHash(view), uiCopy.selectedWorks];
  const homework = coursework.find(item => item.projectId === project.id || item.tasks?.some(task => task.id === project.id));
  const index = indexHash(view);
  return [homework ? index + "&assignment=hw-" + homework.number : index, uiCopy.courses];
}

function screenshotCase(project, view) {
  const back = projectReturn(project, { ...view, course: true });
  return heading(project.title, project.summary, back, { meta: uiCopy.screenshotShowcase })
    + `<div class="case-gallery screenshot-gallery">${project.figures.map(item => figure(item)).join("")}</div>
    <section class="case-section editorial-section credits">${phrase(uiCopy.credits, "h2")}
      <dl>${creditRows(coursework[0].authorship)}</dl></section>`;
}

function detail(project, view) {
  const parent = project.id === "before-we-wake" ? { ...view, course: false } : view;
  const back = projectReturn(project, parent);
  const study = project.study;
  const cover = [project.cover, project.coverAlt, project.coverCaption || project.context];
  const facts = [...project.facts];
  if (project.tools?.length) {
    const toolList = inBoth((text, lang) => project.tools.map(text).join(lang === "zh" ? "、" : ", "));
    facts.push(["tools", toolList]);
  }
  const overview = `<section class="case-aim">${phrase(uiCopy.designGoal, "h2")}${phrase(study.goal, "p")}</section>`;
  const media = mediaLabel(project.types);
  const meta = inBoth(text => [text(media), text(project.context)].join(" · "));
  const origin = entry().get("from");
  const trigger = entry().get("trigger");
  const cameFromFrame = origin === "room" && [`frame-${project.id}`, `wall-${project.id}`].includes(trigger);
  const title = heading(project.title, project.summary, cameFromFrame ? sceneReturn("room") : back,
    { meta, titleLang: typeof project.title === "string" ? "en" : "" });
  const release = project.release ? releaseLinks(project.release) : "";
  const coverFigure = project.cover ? figure(cover, "case-cover", "eager") :
    `<figure class="case-cover cover-pending">${phrase(["Cover pending permission", "原作封面待公开许可"], "figcaption")}</figure>`;
  const motionMedia = project.preview ? film(project.preview, project.cover) : "";
  const editions = project.originalGallery ? `<button type="button" class="return-link edition-jump" data-edition-jump="${view.course ? "h5" : "original"}">
    ${phrase(view.course ? ["Later H5 adaptation", "后续 H5 适配版"] : ["Original WeChat project", "原始微信成果"])}</button>` : "";
  const original = project.originalGallery ? `<details class="case-section original-edition" id="original-edition" ${view.course ? "open" : ""}><summary ${localized(uiCopy.originalMiniProgram)}></summary>
      ${film(project.originalVideo)}<div class="phone-gallery">${project.originalGallery.map(item => figure(item)).join("")}</div></details>` : "";
  const opening = project.preview ? `<div class="case-opening" data-case="${escapeHTML(project.id)}">
      <div class="case-frontmatter">${title}${editions}${release}</div>${coverFigure}</div>
    ${view.course ? original : ""}
    <section id="h5-edition" class="case-hero media-spread ${project.editions ? "mobile-film" : ""}">
      <div class="motion-media">${phrase(project.preview.heading ?? (project.editions ? uiCopy.walkthrough : uiCopy.watch), "h2")}${motionMedia}</div>
      <div class="case-overview">${overview}${project.editions ? `<dl class="case-editions">${project.editions.map(([name, note]) => `${phrase(name, "dt")}${phrase(note, "dd")}`).join("")}</dl>` : ""}</div>
    </section>` : `${title}${release}<div class="case-hero illustrated">${coverFigure}${overview}</div>`;
  return opening + `
    <section class="case-section editorial-section">${phrase(study.designHeading || uiCopy.designIteration, "h2")}<div class="case-notes">${project.process.map(([label, note]) =>
      `<div>${phrase(label, "h3")}${phrase(note, "p")}</div>`).join("")}</div></section>
    ${project.gallery.length ? `<section class="case-section">${phrase(study.galleryHeading || (project.editions ? uiCopy.h5Screens : uiCopy.inTheWork), "h2")}<div class="${project.editions ? "phone-gallery" : "case-gallery"}">${project.gallery.map(item => figure(item)).join("")}</div></section>` : ""}
    ${!view.course ? original : ""}
    ${project.devlogs?.length ? `<section class="case-section editorial-section">${phrase(uiCopy.teamDevlogs, "h2")}<div class="case-notes">${project.devlogs.map(({ title, note, link }) =>
      `<div>${phrase(title, "h3")}${phrase(note, "p")}${returnLink(link, "↗")}</div>`).join("")}</div></section>` : ""}
    <section class="case-section editorial-section">${phrase(uiCopy.outcome, "h2")}${phrase(study.outcome, "p")}</section>
    <section class="case-section editorial-section credits">${phrase(uiCopy.credits, "h2")}<div>
      <dl class="authorship">${creditRows(project.authorship, { sources: study.sources })}</dl>
      <dl class="production-facts">${facts.map(([label, value, anchor]) => `<div${anchor ? ` id="${escapeHTML(anchor)}" tabindex="-1"` : ""}>${phrase(uiCopy[label], "dt")}${phrase(value, "dd")}</div>`).join("")}</dl>
    </div></section>`;
}

function process() {
  const chapters = processStory.sections.map(section => section.title);
  const chapterHeading = (title, index) => `<h2 tabindex="-1">
    <span class="chapter-number" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>${phrase(title)}</h2>`;
  const chapterLinks = chapters.map((title, index) =>
    `<li><button type="button" data-chapter="${index}" ${localized(title)}></button></li>`).join("");
  return `<div class="journal-opening desk-opening">
      ${heading(uiCopy.process, processStory.intro, entry().get("from") === "base" ? sceneReturn("base") : null)}
      <div class="journal-plate desk-plate" aria-hidden="true">
        <img src="journal/desk.webp" class="desk-scene" alt="" fetchpriority="low" decoding="async">
        <img src="interior/notebook-pencil.webp" class="desk-notebook" alt="" fetchpriority="low" decoding="async">
      </div>
    </div>
    <details class="chapter-index"><summary>${phrase(["Chapters", "创作章节"])}</summary>
      <nav ${localized(["Chapters", "创作章节"], "-label")}><ol role="list">${chapterLinks}</ol></nav>
    </details>`
    + processStory.sections.map(({ title, paragraphs, figures, figureLabels, video }, index) => {
      const split = figures?.length === 1;
      return `<section class="case-section ${split ? "process-step" : "process-story"}" data-process-section="${index}">
        <div>${chapterHeading(title, index)}${paragraphs.map(value => phrase(value, "p")).join("")}</div>
        ${split ? figure(figures[0]) : figures ? `<div class="case-gallery${figureLabels ? " evidence-comparison" : ""}">${figures.map((item, position) => figure(item, "", "lazy", figureLabels?.[position])).join("")}</div>` : ""}
        ${video ? film(video, video.poster) : ""}
      </section>`;
    }).join("")
    + resourceCredits();
}

function resourceCredits() {
  const fonts = [
    ['Cormorant Garamond', 'cormorantgaramond', 'cormorantgaramond', ['Local 500 regular & true italic', '本地 500 正体与真斜体']],
    ['DM Sans', 'dmsans', 'dmsans', ['Local variable 400–700', '本地可变字重 400–700']],
    ['Noto Serif SC → Corner Serif SC', 'notoserifsc', 'notoserifsc', ['Renamed local subset · 500', '改名本地子集 · 500']],
    ['Noto Sans SC → Corner Sans SC', 'notosanssc', 'notosanssc', ['Renamed local subset · 400–700', '改名本地子集 · 400–700']]
  ];
  const references = [
    ["https://www.bilibili.com/video/BV1hLaN6JEQQ/", ["Bilibili · 长尾敲字员’s LongTail Forest walkthrough", "B 站 · 长尾敲字员《欢迎来到个人空间复兴时代》"]],
    ["https://longtailwriter.com/", ["LongTail Forest · scroll and work presentation", "长尾森林 · 连续滚动与作品展示"]],
    ["https://www.firewatchgame.com/", ["Firewatch, Campo Santo · layered opening", "Firewatch（Campo Santo） · 分层首屏"]],
    ["https://www.pinterest.com/", ["Pinterest · reference collection platform", "Pinterest · 灵感图片收集平台"]]
  ];
  return `<section class="case-section source-notes" id="resource-credits"><h2 tabindex="-1">${phrase(['Credits & sources', '素材与来源'])}</h2>
    ${phrase(["References", "设计参考"], "h3")}
    <ul>${references.map(([url, label]) => `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${phrase(label)}</a></li>`).join("")}</ul>
    ${phrase(["The illustrations shown in the process are this portfolio’s own scene studies, generated with ChatGPT and prepared for the web. The layout board comes from Figma. Pinterest was used to collect inspiration. The reference images are held in the research archive.", "创作过程中展示的是本网站用 ChatGPT 生成并处理过的场景稿，以及 Figma 版式稿。Pinterest 用于搜集灵感，参考图保存在研究档案里。"], "p")}
    ${phrase(["The notes on the LongTail Forest tutorial draw on the author’s viewing notes and the video’s public description. A complete subtitle or speech transcript was unavailable.", "《长尾森林》教程参考了本人的观看笔记和视频公开简介，未取得完整字幕或语音转录。"], "p")}
    ${phrase(["Fonts", "字体"], "h3")}
    <ul class="font-sources">${fonts.map(([name, upstream, license, note]) => `<li><strong>${name}</strong>${phrase(note, 'small')}<a href="https://github.com/google/fonts/tree/main/ofl/${upstream}" target="_blank" rel="noopener noreferrer">${phrase(['Source', '字体来源'])}</a> · <a href="fonts/OFL-${license}.txt">SIL OFL 1.1</a></li>`).join('')}</ul>
    ${phrase(["Project cases credit the team and show gameplay, simulator recordings and design work where available. HW3 includes public Skill downloads and test cases. Photo and font credits are listed here and in the relevant case.", "案例保留团队署名，展示实机、模拟器录屏与设计成果。HW3 附公开版 Skill 与测试样例。案例与本页列出照片和字体来源。"], "p")}
  </section>`;
}

function about() {
  const { name, school, major, bio } = personalProfile;
  const lead = [
    `I’m in my second year of ${major[0]} at ${school[0]}.`,
    `我在${school[1]}读游戏设计，今年大二。`
  ];
  return `<div class="journal-opening cloud-opening">
      <div class="journal-front">
        ${heading(uiCopy.about, null, ["valley", "about"].includes(entry().get("from")) ? sceneReturn("valley") : null)}
        <div class="profile-signature">${phrase(name, "h2")}</div>
        <div class="profile-lead">${phrase(lead, "p")}</div>
      </div>
      <div class="journal-plate cloud-plate" aria-hidden="true"><img src="art/sky-opening.webp" alt="" decoding="async"></div>
    </div>
    <div class="profile-spread">
      <div class="bio-prose">${bio.map(value => phrase(value, "p")).join("")}</div>
    </div>`;
}

function contact() {
  const address = escapeHTML(personalProfile.email);
  return `<div class="journal-opening postcard">
    <div class="journal-front">
      ${heading(uiCopy.contact, uiCopy.contactIntro, entry().get("from") === "base" ? sceneReturn("base") : null)}
      <section class="contact-card" data-l10n-label="email">
      ${phrase(personalProfile.name, "p")}
      <p class="email-address" id="email-address">${address}</p>
      <div class="contact-actions">
        <a href="mailto:${address}" class="paper-button">${phrase(uiCopy.writeEmail)}</a>
        <button type="button" id="copy-email" class="return-link copy-email" data-l10n="copyEmail"></button>
      </div>
      <p class="copy-status" role="status"></p>
      </section>
    </div>
    <div class="journal-plate postcard-art" aria-hidden="true">
      <img src="journal/valley.webp" class="postcard-valley" alt="" decoding="async">
      <img src="journal/cottage.webp" class="postcard-cottage" alt="" decoding="async">
    </div>
    </div>`;
}

function refreshTitle() {
  document.title = `${content.querySelector("h1").textContent} · ${i18n.t("siteTitle")}`;
}

function bindVideos() {
  content.querySelectorAll("video").forEach(video => {
    visibleVideo.observe(video);
    video.addEventListener("error", () => { video.nextElementSibling.hidden = false; });
  });
}

function render({ focus = false, restored, animate = false, cover = false } = {}) {
  const view = state();
  const requested = view.route.startsWith("project-") ? view.route.slice(8) : "";
  const project = projects.find(item => item.id === (legacyProjects[requested] ?? requested));
  const showcase = courseworkShowcases.find(item => item.id === requested);
  const lab = requested === hw2.id;
  const pages = { about, process, contact };
  const page = Object.hasOwn(pages, view.route) ? view.route : "";
  window.portfolioMotion?.reset();
  copyStatus = "";
  if (preview.open) preview.close();
  pauseVideos();
  visibleVideo.disconnect();
  content.className = project || showcase || lab ? "detail-page" : page ? `${page}-page` : "";
  document.body.dataset.journalPage = page || (project || showcase || lab ? "detail" : view.course ? "course" : "works");
  content.innerHTML = lab ? hw2Detail(view) : project ? detail(project, view) : showcase ? screenshotCase(showcase, view)
    : page ? pages[page]() : (view.route === "works" ? "" : `<p class="route-status" role="status">${phrase(uiCopy.catalogueMissing)}</p>`) + catalogue(view);
  i18n.localize(content);
  bindVideos();
  refreshTitle();
  document.querySelectorAll("[data-nav]").forEach(link => {
    if (link.dataset.nav === (page || "works")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const point = restored || (view.route === "works" && returnPoint?.index === indexHash(view) ? returnPoint : null);
  const projectAnchor = project?.facts.find(([, , anchor]) => anchor && anchor === view.assignment)?.[2];
  const courseAnchor = view.route === "works" && view.course && /^hw-[1-5]$/.test(view.assignment) ? view.assignment : null;
  const assignment = !point && document.getElementById(projectAnchor || courseAnchor || "");
  if (assignment) {
    focusAssignment(assignment);
  } else if (focus || point) {
    const previous = point?.href && [...content.querySelectorAll("[data-project]")].find(link => link.getAttribute("href") === point.href);
    (previous || content.querySelector("h1")).focus({ preventScroll: true });
    scrollTo(0, point?.y || 0);
    if (point) {
      const y = scrollY;
      const key = visitKey;
      document.fonts.ready.then(() => {
        if (key !== visitKey || Math.abs(scrollY - y) > 3) return;
        scrollTo(0, point.y);
        if (!previous?.isConnected) return;
        const rect = previous.getBoundingClientRect();
        const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
        if (rect.bottom <= headerBottom || rect.top >= innerHeight) previous.scrollIntoView({ block: "center" });
      });
    }
  }
  if (view.route === "works") returnPoint = undefined;
  if (!restored && !assignment) window.portfolioMotion?.folio(content, { animate, cover });
  if (view.route === "process" && view.section === "credits" && !restored) {
    const target = document.querySelector("#resource-credits h2");
    target.focus({preventScroll:true});
    requestAnimationFrame(() => target.scrollIntoView({block:"start"}));
  }
}

function selectAddress(address) {
  const selection = getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(address);
  selection.removeAllRanges();
  selection.addRange(range);
}

function copyWithSelection() {
  const field = document.createElement("textarea");
  field.setAttribute("readonly", "");
  field.value = personalProfile.email;
  field.className = "clipboard-field";
  const previous = document.activeElement;
  document.body.append(field);
  field.select();
  try { return document.execCommand("copy"); }
  catch { return false; }
  finally {
    field.remove();
    previous?.focus({ preventScroll: true });
  }
}

async function copyEmail(button) {
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(personalProfile.email);
      copied = true;
    }
  } catch { /* Try selection-based copy, including when opened as file://. */ }
  if (!copied && button.isConnected) copied = copyWithSelection();
  if (!button.isConnected) return;
  copyStatus = copied ? "copied" : "copyFailed";
  if (!copied) selectAddress(document.getElementById("email-address"));
  content.querySelector(".copy-status").textContent = i18n.t(copyStatus);
}

document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#folio-main").focus();
});

function focusAssignment(target) {
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

content.addEventListener("click", event => {
  const homework = event.target.closest("[data-homework-jump]");
  if (homework) {
    const target = document.getElementById(`hw-${homework.dataset.homeworkJump}`);
    focusAssignment(target);
    return;
  }
  const edition = event.target.closest("[data-edition-jump]");
  if (edition) {
    event.preventDefault();
    const target = document.getElementById(edition.dataset.editionJump === "original" ? "original-edition" : "h5-edition");
    if (target.tagName === "DETAILS") target.open = true;
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start"});
    return;
  }
  const chapter = event.target.closest("[data-chapter]");
  if (chapter) {
    const heading = content.querySelector(`[data-process-section="${chapter.dataset.chapter}"] h2`);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView();
    return;
  }
  const image = event.target.closest(".image-opener");
  if (image) {
    previewTrigger = image;
    const original = image.querySelector("img");
    const enlarged = preview.querySelector("img");
    enlarged.src = original.currentSrc || original.src;
    enlarged.alt = original.alt;
    preview.querySelector(".return-link").href = enlarged.src;
    preview.querySelector("figcaption").textContent = image.nextElementSibling.textContent;
    preview.showModal();
  }
  const copy = event.target.closest("#copy-email");
  if (copy) void copyEmail(copy);
  const filter = event.target.closest("[data-filter]");
  if (!filter) return;
  const { filter: field, value } = filter.dataset;
  const view = state();
  if (field === "source") view.course = value === "course";
  else view.media = value;
  history.replaceState(history.state, "", indexHash(view));
  displayedHash = location.hash;
  if (field === "source") {
    render();
    content.querySelector(`[data-filter="source"][data-value="${value}"]`).focus({preventScroll:true});
    return;
  }
  const [count, body] = results(view);
  window.portfolioMotion?.reset();
  content.querySelector(".result-count").setAttribute("data-l10n", JSON.stringify(count));
  pauseVideos();
  visibleVideo.disconnect();
  content.querySelector(".result-body").innerHTML = body;
  bindVideos();
  content.querySelectorAll(`[data-filter="${field}"]`).forEach(button =>
    button.setAttribute("aria-pressed", String(button === filter)));
  i18n.localize(content);
  refreshTitle();
  window.portfolioMotion?.folio(content, { filtered: true });
});

preview.querySelector("button").addEventListener("click", () => preview.close());
preview.addEventListener("click", event => { if (event.target === preview) preview.close(); });
preview.addEventListener("close", () => {
  preview.querySelector("img").removeAttribute("src");
  if (previewTrigger?.isConnected) previewTrigger.focus({ preventScroll: true });
  previewTrigger = undefined;
});

document.addEventListener("portfolio:beforelanguagechange", () => {
  if (scrollY < 48) return;
  const line = document.querySelector(".site-header").getBoundingClientRect().bottom + 44;
  const candidates = content.querySelectorAll(".folio-header, .catalogue-controls, .work-card, .assignment-heading, .course-task, .course-skill, .case-hero, .case-section, .case-section figure, .credits dd, .bio-prose p, .exploration-entry, .contact-card");
  for (const node of candidates) {
    const { top, bottom } = node.getBoundingClientRect();
    if (top <= line && bottom > line) readingPoint = { node, top };
  }
});

document.addEventListener("portfolio:languagechange", () => {
  refreshTitle();
  const status = content.querySelector(".copy-status");
  if (status && copyStatus) status.textContent = i18n.t(copyStatus);
  const point = readingPoint;
  readingPoint = undefined;
  if (!point) return;
  const preservePoint = () => scrollBy(0, point.node.getBoundingClientRect().top - point.top);
  preservePoint();
  const position = scrollY;
  document.fonts.ready.then(() => {
    if (point.node.isConnected && Math.abs(scrollY - position) < 3) preservePoint();
  });
});

function captureVisit(link = document.activeElement, persist = false) {
  const href = link?.matches("[data-project]") ? link.getAttribute("href") : undefined;
  const point = { y: scrollY, href };
  visitPoints.set(visitKey, point);
  if (persist && history.state?.journalKey === visitKey) {
    history.replaceState({ ...history.state, journalPoint: point }, "");
  }
}

function openVisit({ focus = false, restore = false, animate = false, cover = false } = {}) {
  const saved = history.state;
  visitKey = saved?.journalKey || `${Date.now()}-${visitPoints.size}`;
  const restored = restore ? visitPoints.get(visitKey) || saved?.journalPoint : undefined;
  if (!saved?.journalKey) history.replaceState({ ...saved, journalKey: visitKey }, "");
  displayedHash = location.hash;
  render({ focus, restored, animate, cover });
}

document.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || link.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.hash === "#folio-main") return;
  event.preventDefault();
  const destination = new URL(link.href);
  destination.searchParams.delete("from");
  destination.searchParams.delete("trigger");
  if (destination.href === location.href) {
    content.querySelector("h1").focus({ preventScroll: true });
    scrollTo(0, 0);
    return;
  }
  const cover = link.matches("[data-project]");
  if (cover) returnPoint = { href: link.getAttribute("href"), index: indexHash(state()), y: scrollY };
  captureVisit(cover ? link : document.activeElement, true);
  history.pushState(null, "", destination.href);
  openVisit({ focus: true, animate: true, cover });
});

function restoreHistory() {
  if (location.hash === "#folio-main" || (location.hash === displayedHash && history.state?.journalKey === visitKey)) return;
  i18n.carryLanguageIntoHistory();
  returnPoint = undefined;
  openVisit({ focus: true, restore: true });
}

window.addEventListener("scroll", () => captureVisit(), { passive: true });
window.addEventListener("pagehide", () => captureVisit(document.activeElement, true));
window.addEventListener("popstate", restoreHistory);
window.addEventListener("hashchange", restoreHistory);
openVisit({ restore: true });
