window.createAwakeningSky = function (camera, planes) {
  // The centers match the original star planes. Four reusable painted marks
  // also keep the close mobile crop populated when their originals fall outside it.
  const marks = [
    { group: 3, x: 301, y: 134, period: 5.8, phase: -0.16 },
    { group: 3, x: 508, y: 55, period: 7.4, phase: -3.1, mobile: [.22, 115] },
    { group: 2, x: 1387, y: 79, period: 6.8, phase: -0.85 },
    { group: 1, x: 1507, y: 244, period: 8.2, phase: -1.32, mobile: [.84, 248] },
    { group: 1, x: 389, y: 89, period: 8.7, phase: -4.1 },
    { group: 2, x: 472, y: 240, period: 5.3, phase: -1.9, mobile: [.11, 258] },
    { group: 1, x: 1104, y: 67, period: 5.7, phase: -0.1, mobile: [.86, 123] },
    { group: 3, x: 1138, y: 243, period: 7.3, phase: -5.0 },
    { group: 2, x: 1289, y: 166, period: 6.6, phase: -2.0 },
    { group: 1, x: 1223, y: 25, period: 8.9, phase: -4.1 },
    { group: 2, x: 1430, y: 302, period: 9.3, phase: -1.5 },
    { group: 3, x: 1337, y: 332, period: 7.9, phase: -2.2 },
    { group: 1, x: 1602, y: 158, period: 6.3, phase: -4.7 },
    { group: 2, x: 1613, y: 33, period: 7.5, phase: -2.4 },
  ];

  function layer(parent, className) {
    const element = document.createElement("div");
    element.className = className;
    parent.append(element);
    return element;
  }

  const sky = planes["sky-clean"].plane;
  const violet = layer(sky, "sky-wash violet-wash");
  const gold = layer(sky, "sky-wash lunar-wash");
  const night = layer(sky, "opening-night");

  const stars = marks.map(({ group, x, y, period, phase, mobile }, index) => {
    const parent = planes[`stars-${group}`];
    const node = layer(parent.plane, `registered-star${index < 4 ? " principal-star" : ""}`);
    node.classList.toggle("compact-star", Boolean(mobile));
    node.classList.toggle("faint-star", index >= 4 && !mobile);
    const flare = layer(node, "stellar-flare");
    flare.style.backgroundPosition = `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`;
    flare.style.setProperty("--period", `${period}s`);
    flare.style.setProperty("--phase", `${phase}s`);
    // The two largest brush marks sometimes bloom into their own elongated silhouette.
    if ([0, 2, 3].includes(index)) layer(node, "stellar-rays");
    return { node, flare, parent, x, y, mobile, index };
  });

  const moon = planes.moon;
  const entry = layer(moon.plane, "lunar-entry");
  const drift = layer(entry, "lunar-drift");
  const ring = layer(drift, "lunar-ring");
  const crescent = layer(drift, "lunar-crescent");
  crescent.append(moon.image);
  camera.classList.add("awakened-sky");

  function layout({ w, left, skySize }) {
    for (const { node, parent, x, y, mobile } of stars) {
      const nativeX = left + x * skySize;
      const recrop = mobile && w <= 600 && (nativeX < 18 || nativeX > w - 18);
      const markX = recrop ? (w * mobile[0] - left) / skySize : x;
      const markY = recrop ? mobile[1] : y;
      node.classList.toggle("recropped-star", Boolean(recrop));
      node.style.left = `${(markX - parent.x) * 100 / parent.width}%`;
      node.style.top = `${(markY - parent.y) * 100 / parent.height}%`;
      node.style.width = `${144 * 100 / parent.width}%`;
    }
  }

  function open(play, { short, handoff, loader }) {
    const ease = "cubic-bezier(.28,.54,.32,1)";
    const exposure = [{ opacity: .74 }, { opacity: .34, offset: .36 }, { opacity: 0 }];
    play(night, exposure, short ? 1530 : 1840, 0, ease);
    play(violet, [
      { opacity: 0, transform: "translate(-5%, 8%) scale(.70)" },
      { opacity: .92, transform: "translate(0, 0) scale(1.03)", offset: .61 },
      { opacity: .46, transform: "none" },
    ], 2160, 120, ease);
    play(gold, [
      { opacity: 0, transform: "scale(.40)" },
      { opacity: .96, transform: "scale(1.07)", offset: .64 },
      { opacity: .52, transform: "none" },
    ], short ? 1780 : 2210, short ? 385 : 490, ease);

    for (const { node, flare, index } of stars) {
      const delay = [240, 485, 610, 795, 350, 675, 420, 870, 530, 255, 915, 690, 930, 580][index];
      play(node, [{ opacity: 0 }, { opacity: 1 }], 250, delay - 140, ease);
      play(flare, [
        { opacity: .09, transform: "scale(.75)" },
        { opacity: 1, transform: `scale(${index < 4 ? 1.25 : 1.52})`, offset: .34 },
        { opacity: .27, transform: "scale(1)" },
      ], index < 4 ? 1490 : 1130, delay, ease);
    }

    const to = moon.image.getBoundingClientRect();
    const from = loader.getBoundingClientRect();
    const x = handoff ? from.left + (from.width - to.width) / 2 - to.left : -(short ? 24 : 51);
    const y = handoff ? from.top + (from.height - to.height) / 2 - to.top : (short ? 43 : 72);
    const scale = handoff ? from.width / to.width * .88 : .71;
    const origin = `translate(${x}px, ${y}px) scale(${scale}) rotate(-9deg)`;
    play(entry, [
      { transform: origin, opacity: handoff ? 0 : .08, easing: "ease-out" },
      { transform: origin, opacity: 1, offset: .20, easing: "cubic-bezier(.42,.12,.28,1)" },
      { transform: `translate(${x * .29 - 8}px, ${y * .34}px) scale(1.06) rotate(-3deg)`, opacity: 1, offset: .57, easing: "ease-out" },
      { transform: "translate(3px, -4px) scale(1.025) rotate(2deg)", opacity: 1, offset: .87 },
      { transform: "none", opacity: 1 },
    ], short ? 1130 : 1370, handoff ? 80 : 110, "linear");
    play(ring, [
      { transform: "scale(.25)", opacity: 0 },
      { transform: "scale(1.15)", opacity: .93, offset: .64 },
      { transform: "scale(1)", opacity: .53 },
    ], short ? 1350 : 1750, 380, ease);
  }

  return { layout, open };
};
