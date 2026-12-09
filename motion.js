const camera = document.querySelector(".camera");
const journey = document.querySelector(".journey");
const cue = document.querySelector(".descent");
const header = document.querySelector(".site-header");
const ids = ["moon", "clouds", "path", "house", "window", "room", "desk", "base", "landing"];
const sections = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
const valleyAnchor = document.getElementById("valley");
sections.valley = valleyAnchor.parentElement;
const params = new URLSearchParams(location.search);
const reference = { width: 1672, height: 941, moonX: 870, moonY: 178 };
const worldAnchor = { x: 1178, y: 355 };
const roomWindow = { x: 540, y: 269 };
const roomView = camera.querySelector(".room-view");
const baseView = camera.querySelector(".base-view");
const roomPlate = camera.querySelector(".room-plate");
const basePlate = camera.querySelector(".base-plate");
const windowLight = camera.querySelector(".window-light");
const hero = document.querySelector(".hero");
const heroTitle = hero.querySelector("h1");
const controls = [...document.querySelectorAll(".scene-controls")];
const aboutCopy = document.querySelector(".about-copy");
const profileLink = document.getElementById("profile-link");
const topAbout = document.getElementById("top-about");
const objects = [...document.querySelectorAll("[data-point]")].map(node => ({
  node, point: node.dataset.point.split(",").map(Number),
  size: node.dataset.hit?.split(",").map(Number),
  scene: node.closest(".scene-controls").dataset.scene,
}));
const lampWash = document.createElement("div");
lampWash.className = "lamp-wash";
const lampHalo = document.createElement("div");
lampHalo.className = "lamp-halo";
basePlate.append(lampWash, lampHalo);

const connection = navigator.connection;
function setLightEffects() {
  camera.classList.toggle("light-effects", Boolean(connection?.saveData) ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4));
}
setLightEffects();
connection?.addEventListener("change", setLightEffects);

// Start each group before it comes into view. The same groups are requested
// on direct links and restored scroll positions, with no dependency on HTTP.
const sceneMedia = [
  { from: .14, until: 2.70, images: [], textures: [] },
  { from: .48, until: 5.52, images: [], textures: ["art/valley-opening.webp"] },
  { from: 3.2, until: 7.47, images: [...roomPlate.querySelectorAll("[data-src]")],
    textures: ["interior/room-gallery.webp"] },
  { from: 5.6, until: Infinity, images: [...basePlate.querySelectorAll("[data-src]")], textures: ["interior/base.webp"] },
];
const initialSky = ["sky-clean", "stars-1", "stars-2", "stars-3", "moon",
  "cloud-far", "cloud-mid", "cloud-left", "cloud-right"];
function loadApproachingScenes(progress) {
  for (const group of sceneMedia) {
    if (group.loaded || progress < group.from || progress > group.until) continue;
    group.loaded = true;
    for (const source of group.textures) new Image().src = source;
    for (const image of group.images) image.src = image.dataset.src;
    if (group === sceneMedia[1]) {
      Promise.allSettled(group.images.map(image => image.decode())).then(results => {
        if (results.every(result => result.status === "fulfilled")) outdoor.classList.add("paint-loaded");
        refresh();
      });
    }
  }
}

for (const layer of window.interiorLayers) {
  const [scene, drift, sway, period, delay] = layer.motion;
  const [x, y, width, height] = layer.crop;
  const paint = new Image(width, height);
  paint.alt = "";
  paint.decoding = "async";
  paint.dataset.src = `interior/${layer.id}.webp`;
  paint.className = `interior-paint ${layer.id === "base-lamp" ? "lamp-paint" : "fabric-motion"}`;
  paint.style.left = `${x}px`;
  paint.style.top = `${y}px`;
  paint.style.setProperty("--drift", `${drift}px`);
  paint.style.setProperty("--sway", `${sway}deg`);
  paint.style.setProperty("--period", `${period}s`);
  paint.style.setProperty("--delay", `${delay}s`);
  (scene === "room" ? roomPlate : basePlate).append(paint);
  sceneMedia[scene === "room" ? 2 : 3].images.push(paint);
}
document.body.classList.add("enhanced");
const order = [
  "sky-clean", "stars-1", "stars-2", "stars-3", "moon", "terrain",
  "cloud-depth", "cloud-far", "cloud-mid", "cloud-left", "cloud-right", "cloud-passage",
  "mountains", "hills", "haze", "meadow-path", "tree", "house",
  "flowers-left", "flowers-right", "foxglove", "grass-near-house", "window-light",
];

const terrain = document.createElement("div");
terrain.className = "terrain";
terrain.style.zIndex = order.indexOf("terrain") + 1;
camera.append(terrain);
const outdoor = document.createElement("div");
outdoor.className = "outdoor";
terrain.append(outdoor);

const haze = document.createElement("div");
haze.className = "valley-haze";
haze.style.zIndex = order.indexOf("haze") + 1;
outdoor.append(haze);

const planes = Object.fromEntries(window.portfolioLayers.filter(layer => layer.group !== "reference").map(layer => {
  const plane = document.createElement("div");
  plane.className = "plane";
  plane.dataset.plane = layer.id;
  plane.style.zIndex = order.indexOf(layer.id) + 1;
  const image = new Image();
  image.className = "paint";
  image.alt = "";
  image.decoding = "async";
  if (initialSky.includes(layer.id)) image.src = layer.src;
  else {
    image.dataset.src = layer.src;
    sceneMedia[layer.group === "world" ? 1 : 0].images.push(image);
  }
  plane.append(image);
  (layer.group === "world" ? outdoor : camera).append(plane);
  return [layer.id, { ...layer, plane, image }];
}));
const awakeningSky = window.createAwakeningSky?.(camera, planes);
const valleyWind = window.createValleyWind?.(planes["meadow-path"], planes.tree);

let view;
let queued = false;
let lastY;
let lastPose;
let captionRect;
let aboutIsActive;
let cueIsActive = true;
const clamp = (n, min = 0, max = 1) => Math.min(Math.max(n, min), max);
const mix = (a, b, t) => a + (b - a) * t;
const cubic = (a, b, c, d, t) =>
  mix(mix(mix(a, b, t), mix(b, c, t), t), mix(mix(b, c, t), mix(c, d, t), t), t);

function ease(value, start, end) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function box({ plane }, x, y, w, h, originX, originY) {
  Object.assign(plane.style, {
    left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
    transformOrigin: `${originX}px ${originY}px`,
  });
}

function place(id, x, y, scale = 1, opacity = 1) {
  const { plane } = planes[id];
  plane.style.transform = `translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0) scale(${scale.toFixed(5)})`;
  plane.style.opacity = opacity.toFixed(4);
}

function measure() {
  const w = camera.clientWidth;
  const h = camera.clientHeight;
  if (!w || !h) return;
  const narrow = w / h < 1.02;
  const size = Math.max(w / reference.width, h / reference.height);
  const skySize = size * (narrow && h < 650 ? 1.09 : 1);
  const skyWidth = reference.width * skySize;
  const moonAt = narrow ? .625 : .52;
  const left = clamp(w * moonAt - reference.moonX * skySize, w - skyWidth, 0);
  const top = clamp(narrow ? (h * (h < 650 ? .224 : .206) - reference.moonY * skySize) : (h - skySize * reference.height) * .21,
    h - skySize * reference.height, 0);
  camera.style.backgroundPosition = `${left}px ${top}px`;
  camera.style.backgroundSize = `${skyWidth}px ${reference.height * skySize}px`;
  for (const layer of Object.values(planes)) {
    const s = layer.group === "world" ? 1 : skySize;
    box(layer, (layer.group === "world" ? 0 : left) + layer.x * s,
      (layer.group === "world" ? 0 : top) + layer.y * s,
      layer.width * s, layer.height * s, layer.origin[0] * s, layer.origin[1] * s);
    layer.image.style.transformOrigin =
      `${100 * layer.origin[0] / layer.width}% ${100 * layer.origin[1] / layer.height}%`;
  }

  awakeningSky?.layout({ w, left, skySize });

  // Full painted banks use native aspect ratios. The overscan keeps both
  // solid sides outside the viewport even when the ambient drift reaches its peak.
  for (const [id, minimumHeight, margin] of [["cloud-depth", 1.12, 1.22],
    ["cloud-passage", 1.38, 1.24]]) {
    const layer = planes[id];
    const ratio = layer.width / layer.height;
    const width = Math.max(w * margin, h * minimumHeight * ratio);
    const height = width / ratio;
    box(layer, (w - width) / 2, 0, width, height, width / 2, height / 2);
  }

  const start = journey.getBoundingClientRect().top + scrollY;
  const stops = Object.fromEntries(Object.entries(sections).map(([id, section]) =>
    [id, section.getBoundingClientRect().top + scrollY - start]));
  const path = [[0, 0], [stops.moon, 1], [stops.clouds, 1.67], [stops.valley, 2.56],
    [stops.path, 3.28], [stops.house, 4.28], [stops.window, 4.96],
    [stops.room, 5.83], [stops.desk, 6.63], [stops.base, 7.91]];
  if (sections.landing.offsetHeight) path.push([stops.base + sections.landing.offsetHeight, 8.55]);
  const lift = Number.parseFloat(hero.style.getPropertyValue("--title-lift")) || 0;
  const titleTop = heroTitle.getBoundingClientRect().top + scrollY - start - lift;
  const moonBottom = top + (planes.moon.y + planes.moon.height) * skySize;
  const titleClear = Math.max(.015, (titleTop - moonBottom - .034 * h) / stops.moon);
  view = { w, h, narrow, start, stops, size, skySize, top, path, titleClear };
  refresh();
}

function position(y) {
  const { path } = view;
  for (let i = 1; i < path.length; i += 1) {
    const [to, phase] = path[i];
    if (y > to) continue;
    const [from, previous] = path[i - 1];
    return mix(previous, phase, clamp((y - from) / (to - from)));
  }
  return path.at(-1)[1];
}

function renderSky(p) {
  const { h, w, narrow, top, skySize } = view;
  const push = ease(p, .23, 1.23);
  const approach = ease(p, .33, 1.95);
  const descent = ease(p, .95, 2.42);
  const dip = ease(p, 1.12, 2.34);
  const starOpacity = 1 - ease(p, 1.44, 1.94);
  const offsets = narrow ? [.006, -.014, -.031, .038] : [.008, -.018, -.051, .053];
  for (let i = 1; i <= 3; i += 1) place(`stars-${i}`, -.006 * i * w * approach, -(.033 + i * .012) * h * approach, 1, starOpacity);
  const moonY = top + reference.moonY * skySize;
  place("moon", narrow ? -w * .115 * push : -w * .032 * push,
    (.265 * h - moonY) * push - h * .71 * dip, 1 + (narrow ? 1.48 : 2.11) * push);
  for (const [i, name] of ["cloud-far", "cloud-mid", "cloud-left", "cloud-right"].entries()) {
    place(name, w * offsets[i] * approach,
      -h * ([.26, .42, .54, .60][i] * approach + [.82, .88, .94, .96][i] * descent),
      1 + [.025, .057, .090, .105][i] * push);
  }

  const depth = ease(p, .45, 2.45);
  const current = ease(p, .93, 2.68);
  const bank = ease(p, 1.66, 2.49);
  place("cloud-depth", 0, h * (.98 - 2.10 * depth + .32 * (1 - bank) * depth), 1.01, 1 - ease(p, 2.21, 2.61));
  place("cloud-passage", -w * .03 * current, h * (.95 - 2.55 * current), 1 + .043 * current);
}

function renderOutdoor(p) {
  const { w, h, narrow, size } = view;
  const opening = ease(p, 1.99, 2.33);
  const walk = ease(p, 2.36, 4.63);
  const rate = cubic(1, narrow ? .96 : 1.03, narrow ? 1.16 : 1.82, narrow ? 1.34 : 2.66, walk);
  const threshold = ease(p, 4.72, 5.42);
  const scale = size * mix(rate, narrow ? 7.30 : 8.18, threshold);
  const cx = mix(cubic(narrow ? 1134 : 836, narrow ? 1072 : 808, narrow ? 1360 : 1436, 1242, walk), worldAnchor.x, threshold);
  const cy = mix(cubic(495, 654, 321, narrow ? 378 : 344, walk), worldAnchor.y, threshold);
  const left = clamp(w * .5 - cx * scale, w - reference.width * scale, 0);
  const top = clamp(h * .5 - cy * scale, h - reference.height * scale, 0);
  const entry = (1 - opening) * h * .15;
  const edge = (1 - opening * 1.49) * h;
  const falloff = (1 - opening) * h * .18;
  terrain.style.maskImage = opening >= .999 ? "none" :
    `linear-gradient(180deg,transparent ${edge}px,#000 ${edge + falloff}px)`;
  outdoor.style.transform = `translate3d(${left.toFixed(3)}px,${(top + entry).toFixed(3)}px,0) scale(${scale.toFixed(6)})`;

  // Leave the path and house attached to the meadow. Move only cutouts with painted clearance.
  const depth = ease(p, 2.32, 4.55) * (1 - threshold);
  haze.style.opacity = (opening * (1 - ease(p, 4.28, 4.92))).toFixed(3);
  place("mountains", 0, -3 * depth, 1 + .018 * depth);
  place("hills", -4 * depth, 2 * depth);
  place("tree", -36 * depth, -6 * depth, 1 + .065 * depth);
  place("flowers-left", -28 * depth, 16 * depth, 1 + .09 * depth);
  place("flowers-right", 22 * depth, 9 * depth, 1 + .075 * depth);
  place("foxglove", 16 * depth, 5 * depth);
  return { x: left + scale * worldAnchor.x, y: top + entry + scale * worldAnchor.y };
}

function project(plate, x, y, zoom, drop = 0) {
  const { w, h, size } = view;
  const scale = size * zoom;
  const left = clamp(w / 2 - x * scale, w - reference.width * scale, 0);
  const top = clamp(h / 2 - y * scale, h - reference.height * scale, 0) + drop;
  plate.style.transform = `translate3d(${left}px,${top}px,0) scale(${scale})`;
  return { left, top, scale };
}

function showControls(scene, projection) {
  for (const group of controls) {
    const active = group.dataset.scene === scene;
    if (group.hasAttribute("data-active") !== active) {
      group.toggleAttribute("data-active", active);
      captionRect = undefined;
    }
    if (group.inert === active) group.inert = !active;
  }
  if (!scene) return;
  const { w, h } = view;
  const { left, top, scale } = projection;
  captionRect ??= controls.find(group => group.dataset.scene === scene)
    .querySelector(".scene-caption").getBoundingClientRect();
  for (const { node, point: [x, y], size, scene: id } of objects) {
    if (id !== scene) continue;
    const px = left + x * scale;
    const py = top + y * scale;
    const onCaption = px > captionRect.left - 22 && px < captionRect.right + 22
      && py > captionRect.top - 22 && py < captionRect.bottom + 22;
    const docked = w <= 740 || view.narrow;
    const outside = !docked && (px < 24 || px > w - 24 || py < Math.min(64, h * .15) || py > h - 24 || onCaption);
    node.hidden = outside && node !== document.activeElement;
    node.style.setProperty("--screen-x", `${px}px`);
    node.style.setProperty("--screen-y", `${py}px`);
    if (size) {
      node.style.setProperty("--hit-width", `${Math.max(44, size[0] * scale)}px`);
      node.style.setProperty("--hit-height", `${Math.max(44, size[1] * scale)}px`);
      const tagMargin = node.classList.contains("notebook") ? 100 : 77;
      node.style.setProperty("--tag-offset", `${clamp(px, tagMargin, w - tagMargin) - px}px`);
    }
  }
}

function renderInterior(p, reduced, exteriorWindow) {
  const { w, h, narrow } = view;
  const windowMix = ease(p, 5.18, 5.52);
  const deskMix = ease(p, 7.13, 7.55);
  const roomVisible = windowMix > 0 && deskMix < 1;
  const baseVisible = deskMix > 0;
  camera.classList.toggle("interior", windowMix === 1);
  roomView.hidden = !roomVisible;
  baseView.hidden = !baseVisible;
  let roomProjection;
  let baseProjection;
  if (roomVisible) {
    const arrive = ease(p, 5.34, 5.82);
    const scan = narrow && !reduced ? ease(p, 5.83, 6.31) : 0;
    const lean = ease(p, 6.32, 7.30);
    const roomX = narrow ? mix(1066, 1104, scan) : 836;
    roomProjection = project(roomPlate, mix(mix(roomWindow.x, roomX, arrive), 960, lean),
      mix(mix(roomWindow.y, narrow ? 460 : 471, arrive), 647, lean),
      mix(mix(narrow ? 1.86 : 2.04, 1, arrive), narrow ? 2.56 : 2.81, lean));
    if (windowMix < 1) {
      const { left, top, scale } = roomProjection;
      const x = left + scale * roomWindow.x;
      const y = top + scale * roomWindow.y;
      const radius = Math.hypot(w, h) * windowMix;
      roomView.style.maskImage = `radial-gradient(ellipse ${radius * 1.04}px ${radius}px at ${x}px ${y}px, #000 48%, transparent 100%)`;
      roomView.style.opacity = String(ease(windowMix, 0, .44));
    } else {
      roomView.style.maskImage = "none";
      roomView.style.opacity = "1";
    }
  }
  if (baseVisible) {
    const enter = ease(p, 7.24, 7.91);
    const notebook = narrow ? ease(p, 7.96, 8.55) : 0;
    const drop = narrow ? h * (h < 650 ? .28 : .175) * ease(p, 7.56, 7.91) * (1 - notebook) : 0;
    const align = h * .15 * (1 - ease(p, 7.13, 7.52));
    baseProjection = project(basePlate, mix(mix(878, narrow ? 820 : 836, enter), 541, notebook),
      mix(432, 471, enter), mix(1.045, 1, enter), align + drop);
    baseView.classList.toggle("lowered", drop > 0);
    basePlate.style.setProperty("--base-edge", `${ease(drop, 0, 24) * 42}px`);
    const edge = h * (1.03 - 1.36 * deskMix);
    baseView.style.maskImage = deskMix < 1 ?
      `linear-gradient(176deg, transparent ${edge - h * .064}px, #000 ${edge + h * .070}px)` : "none";
  }

  const activeScene = roomVisible && p >= 5.66 && p <= 6.33 ? "room"
    : baseVisible && p >= 7.70 ? "base" : "";
  showControls(activeScene, activeScene === "room" ? roomProjection : baseProjection);
  if (activeScene) {
    const reveal = reduced ? 1 : activeScene === "room"
      ? ease(p, 5.66, 5.83) * (1 - ease(p, 6.13, 6.33))
      : ease(p, 7.70, 7.91);
    controls.find(group => group.dataset.scene === activeScene).style.setProperty("--scene-copy", reveal.toFixed(3));
  }

  windowLight.hidden = reduced || !exteriorWindow || p <= 4.98 || p >= 5.52;
  if (!windowLight.hidden) {
    const bloom = ease(p, 4.98, 5.28) * (1 - ease(p, 5.31, 5.52));
    const radius = Math.min(w, h) * (.14 + .30 * bloom);
    windowLight.style.setProperty("--light-x", `${exteriorWindow.x}px`);
    windowLight.style.setProperty("--light-y", `${exteriorWindow.y}px`);
    windowLight.style.setProperty("--light-radius", `${radius}px`);
    windowLight.style.opacity = String(.39 * bloom);
  }
}

function paint() {
  queued = false;
  if (!view) return;
  const y = scrollY - view.start;
  if (y === lastY) return;
  lastY = y;
  const { h, stops } = view;
  const reduced = i18n.reduced();
  header.classList.toggle("solid", y > stops.moon * .29);
  const cueOpacity = reduced ? 1 : 1 - ease(y, stops.moon * .45, stops.moon * .73);
  const showCue = cueOpacity > .15;
  cue.style.opacity = cueOpacity;
  if (showCue !== cueIsActive) {
    cue.tabIndex = showCue ? 0 : -1;
    cueIsActive = showCue;
  }
  const progress = position(y);
  const skyBand = progress < 1.45 ? "night" : progress < 2.32 ? "banks" : "quiet";
  if (camera.dataset.skyBand !== skyBand) camera.dataset.skyBand = skyBand;
  loadApproachingScenes(progress);
  const titleOpacity = reduced ? 1 : 1 - ease(progress, .18, .62);
  hero.style.setProperty("--title-opacity", titleOpacity.toFixed(3));
  hero.style.setProperty("--title-lift", `${reduced ? 0 : -21 * ease(progress, .10, .65)}px`);
  // Fade the narrow heading before its scroll path intersects the crescent.
  const clear = (view.narrow || view.w <= 740)
    ? 1 - ease(progress, Math.max(0, view.titleClear - .11), view.titleClear) : 1;
  heroTitle.style.setProperty("--moon-clearance", clear.toFixed(3));
  const aboutReveal = reduced ? Number(progress >= 2.56 && progress < 3.28)
    : ease(progress, 2.63, 2.74) * (1 - ease(progress, 3.28, 3.46));
  const aboutActive = aboutReveal >= .8;
  if (aboutActive !== aboutIsActive) {
    aboutIsActive = aboutActive;
    aboutCopy.toggleAttribute("data-readable", aboutActive);
    if (aboutActive) topAbout.setAttribute("aria-current", "location");
    else topAbout.removeAttribute("aria-current");
  }
  const readingDistance = stops.path - stops.valley;
  aboutCopy.style.setProperty("--about-scroll", `${clamp(y - stops.valley, 0, readingDistance + h * .2)}px`);
  aboutCopy.style.setProperty("--reveal", aboutReveal.toFixed(3));
  const pose = reduced ? (progress >= 8.13 ? 8.55 : progress >= 7.35 ? 7.91 : progress >= 5.34 ? 5.83
    : progress >= 4.04 ? 4.96 : progress >= 2.32 ? 2.60
    : progress >= 1.35 ? 1.55 : 0) : progress;
  camera.dataset.pose = pose.toFixed(4);
  document.body.classList.toggle("warm-scene", pose >= 5.34);
  if (pose === lastPose) return;
  lastPose = pose;
  camera.classList.toggle("under-clouds", pose >= 2.70);
  camera.classList.toggle("above-valley", pose < 1.99);
  camera.classList.toggle("past-valley", pose >= 4.92);
  if (pose < 2.70) renderSky(pose);
  const exteriorWindow = pose >= 1.99 && pose < 5.52 ? renderOutdoor(pose) : undefined;
  valleyWind?.show(!reduced && !document.hidden && pose >= 2.16 && pose < 4.92);
  renderInterior(pose, reduced, exteriorWindow);
}

function requestPaint() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(paint);
}

function refresh() {
  lastY = undefined;
  lastPose = undefined;
  captionRect = undefined;
  requestPaint();
}

document.addEventListener("portfolio:motionchange", refresh);
const lamp = document.querySelector(".lamp");
lamp.addEventListener("click", () => {
  const dim = basePlate.classList.toggle("dim");
  lamp.setAttribute("aria-pressed", String(dim));
  lamp.querySelector(".lamp-tag").dataset.l10n = dim ? "lampBrighten" : "lampDim";
  i18n.localize(lamp);
  refresh();
});
document.addEventListener("portfolio:languagechange", () => {
  refresh();
  document.fonts.ready.then(refresh);
});
document.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
});
function syncCameraVisibility() {
  camera.classList.toggle("sleeping", document.hidden);
  if (document.hidden) valleyWind?.show(false);
}
document.addEventListener("visibilitychange", () => {
  syncCameraVisibility();
  if (!document.hidden) refresh();
});
window.addEventListener("scroll", requestPaint, { passive: true });
window.addEventListener("resize", measure);
window.addEventListener("pagehide", () => {
  camera.classList.add("sleeping");
  valleyWind?.show(false);
});
window.addEventListener("pageshow", () => {
  syncCameraVisibility();
  measure();
});
function locateValley() {
  valleyAnchor.scrollIntoView({ block: "start", behavior: "instant" });
  requestPaint();
}

function migrateValleyAnchor() {
  if (location.hash !== "#about") return;
  history.replaceState(history.state, "", "#valley");
  locateValley();
}

window.addEventListener("hashchange", migrateValleyAnchor);
window.addEventListener("pageshow", event => {
  migrateValleyAnchor();
  if (!event.persisted && performance.getEntriesByType("navigation")[0]?.type !== "back_forward") return;
  const point = history.state?.aboutDeparture;
  if (!point) return;
  if (point.w === innerWidth && point.h === innerHeight) scrollTo({ top: point.y, behavior: "instant" });
  else if (point.id === profileLink.id) locateValley();
  document.getElementById(point.id).focus({ preventScroll: true });
});
for (const link of [profileLink, topAbout]) link.addEventListener("click", event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  history.replaceState({ ...history.state, aboutDeparture: { id: link.id, y: scrollY, w: innerWidth, h: innerHeight } }, "");
});
profileLink.addEventListener("focus", () => {
  if (!view) return;
  const progress = position(scrollY - view.start);
  const [start, end] = i18n.reduced() ? [2.56, 3.28] : [2.71, 3.33];
  if (progress < start || progress >= end) locateValley();
});
const postcardPosition = "little-corner.base-postcard-position";
document.getElementById("base-postcard").addEventListener("click", event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  try {
    sessionStorage.setItem(postcardPosition, JSON.stringify({ scroll: scrollY, width: innerWidth, height: innerHeight }));
  } catch { /* The base anchor remains usable when storage is disabled. */ }
});
window.addEventListener("load", () => {
  const id = params.get("focus");
  if (!id) return;
  function restoreFocus() {
    const control = document.getElementById(id);
    const section = document.getElementById(location.hash.slice(1));
    if (!section || !control?.matches("a") || !(section === valleyAnchor ? sections.valley : section).contains(control)) return;
    const target = control.getClientRects().length ? control : section;
    target.focus({ preventScroll: true });
  }
  requestAnimationFrame(() => {
    const object = document.getElementById(id);
    if (id === "base-postcard" && location.hash === "#base") {
      let saved;
      try {
        saved = JSON.parse(sessionStorage.getItem(postcardPosition));
        sessionStorage.removeItem(postcardPosition);
      } catch { /* Use the base anchor if no position can be read. */ }
      if (saved?.width === innerWidth && saved.height === innerHeight && Number.isFinite(saved.scroll)) {
        window.scrollTo({ top: saved.scroll, behavior: "instant" });
        requestPaint();
        requestAnimationFrame(restoreFocus);
        return;
      }
    }
    if (object?.matches(".notebook, .postcard-object") && location.hash === "#base" &&
        object.hidden && sections.landing.offsetHeight) {
      window.scrollTo(0, document.scrollingElement.scrollHeight);
      requestPaint();
      requestAnimationFrame(restoreFocus);
    } else restoreFocus();
  });
}, { once: true });
new ResizeObserver(measure).observe(journey);
const captionObserver = new ResizeObserver(() => {
  captionRect = undefined;
  if (lastY !== undefined) refresh();
});
for (const group of controls) captionObserver.observe(group.querySelector(".scene-caption"));
syncCameraVisibility();
measure();

// Only first-scene art gates the switch from the composited plate to the planes.
// Future chapters are still queued by the camera's approach bands.
const decode = image => typeof image.decode === "function" ? image.decode() :
  new Promise((resolve, reject) => {
    if (image.complete) (image.naturalWidth ? resolve : reject)();
    else {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", reject, { once: true });
    }
  });
const prelude = window.portfolioPrelude;
let readiness = 1; // The first camera layout has completed.
let taskCount = initialSky.length;
function count(task) {
  return task.finally(() => {
    readiness += 1;
    if (["pending", "waiting"].includes(prelude?.state)) prelude.update(Math.round(readiness * 100 / taskCount));
  });
}

const layered = Promise.allSettled(initialSky.map(id => count(decode(planes[id].image)))).then(results => {
  const complete = results.every(result => result.status === "fulfilled");
  if (!complete) camera.classList.add("sky-fallback");
  results.forEach(({ status }, index) => {
    if (status === "rejected") planes[initialSky[index]].image.removeAttribute("src");
  });
  camera.classList.add("ready");
  return complete;
});

if (["pending", "waiting"].includes(prelude?.state)) {
  const composed = new Image();
  composed.src = "art/sky-opening.webp";
  const chinese = document.documentElement.lang === "zh-CN";
  const families = chinese ? ['500 44px "Corner Serif SC"'] :
    ['500 44px "Cormorant Garamond"', 'italic 500 44px "Cormorant Garamond"'];
  taskCount += 2 + (document.fonts ? families.length : 0);
  prelude.update(Math.round(readiness * 100 / taskCount));
  const fonts = document.fonts ? families.map((font, index) => count(document.fonts.load(font,
    document.querySelectorAll(".hero h1 [data-l10n]")[index].textContent))) : [];
  Promise.allSettled([layered, count(decode(composed)), ...fonts]).then(([art]) => {
    if (!["pending", "waiting"].includes(prelude.state)) return;
    if (art.value) window.portfolioMotion?.opening(planes, awakeningSky);
    if (["pending", "waiting"].includes(prelude.state)) prelude.finish();
  });
}
