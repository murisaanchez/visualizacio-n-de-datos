const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const rootStyle = getComputedStyle(document.documentElement);
const cssVar = (name, fallback) =>
  rootStyle.getPropertyValue(name).trim() || fallback;

const PALETTE = {
  e1: cssVar("--e1", "#37ABE4"),
  e3: cssVar("--e3", "#EA7BA5"),
  e4: cssVar("--e4", "#18926E"),
  ye: cssVar("--ye", "#E8D757"),
  ro: cssVar("--ro", "#D7222B"),
  az: cssVar("--az", "#174A93"),
  tz: cssVar("--tz", "#FDFDFD"),
};

const CORNER_COLOR = {
  E1: PALETTE.e1,
  E3: PALETTE.e3,
  E4: PALETTE.e4,
  A2: PALETTE.ye,
  A3: PALETTE.az,
  A4: PALETTE.ro,
};
const BURST_COLORS = [
  PALETTE.ye,
  PALETTE.e3,
  PALETTE.ro,
  PALETTE.e1,
  PALETTE.az,
  PALETTE.e4,
  PALETTE.tz,
];

const GROUPS = { cl: ["E1", "E3", "E4"], ar: ["A2", "A3", "A4"] };
const FIRST_CORNER = { cl: "E1", ar: "A2" };
const CITY = {
  cl: "Valparaíso · Plaza Sotomayor",
  ar: "Buenos Aires · Plaza de Mayo",
};
const STREET = {
  E1: "calle Blanco",
  E3: "calle Cochrane",
  E4: "calle Cochrane",
  A2: "Av. Rivadavia",
  A3: "Av. Rivadavia",
  A4: "Av. Hipólito Yrigoyen",
};

const label = (id) => (id[0] === "A" ? "E" + id[1] : id);
const groupOf = (id) => (id[0] === "A" ? GROUPS.ar : GROUPS.cl);

const TAU = Math.PI * 2;
const HOLE = 0.2;
const MINUTE_SPAN = TAU / 10 - 0.024;
const HEADER = 90;
const minuteStart = (minute) => -Math.PI / 2 + (minute * TAU) / 10 + 0.012;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const withAlpha = (hex, alpha) =>
  hex +
  Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0");

const HEARTBEAT = [
  [0, 0],
  [0.1, 0],
  [0.15, 0.14],
  [0.2, 0],
  [0.3, 0],
  [0.34, -0.16],
  [0.41, 1],
  [0.48, -0.4],
  [0.54, 0],
  [0.68, 0],
  [0.74, 0.24],
  [0.82, 0],
  [1, 0],
];

const state = {
  level: 0,
  exploring: 0,
  drawerOpen: 0,
  country: "cl",
  focus: "E1",
  layers: { b: 1, e: 1, d: 1 },
  salidas: new Set(),
  parts: new Set(),
  microCounts: new Set(),
  minuteFrom: 0,
  minuteTo: 9,
  minWaiting: 0,
  minWalking: 0,
  highlight: null,
  playMinute: -1,
  playing: 0,
  paused: 0,
  mouse: null,
  hover: null,
  captionBox: null,
};

const hourOf = (text) => (text ? +text.slice(0, 2) : null);
const partOfDay = (hour) =>
  hour == null ? null : hour < 12 ? "man" : hour < 18 ? "tar" : "noc";
Object.values(DATA).forEach((salidas) =>
  salidas.forEach((salida) => {
    salida.part = partOfDay(hourOf(salida.ht || salida.hp));
  }),
);

const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

const STATS = {};
Object.keys(DATA).forEach((id) => {
  const walking = [];
  const waiting = [];
  DATA[id].forEach((salida) => {
    if (salida.p) walking.push(...salida.p);
    if (salida.w) waiting.push(...salida.w);
  });
  STATS[id] = { walking: average(walking), waiting: average(waiting) };
});

const rankOf = (metric, id) =>
  groupOf(id)
    .slice()
    .sort((a, b) => STATS[b][metric] - STATS[a][metric])
    .indexOf(id);

const CONCLUSION = {
  E1: "Más peatones, espera baja",
  E3: "Espera alta, más micros",
  E4: "Menos peatones, espera alta",
};

function conclusion(id) {
  if (CONCLUSION[id]) return CONCLUSION[id];
  const stats = STATS[id];
  const group = groupOf(id);
  const last = group.length - 1;
  const rankWalking = rankOf("walking", id);
  const rankWaiting = rankOf("waiting", id);
  const busiest = group
    .slice()
    .sort((a, b) => STATS[b].walking - STATS[a].walking)[0];

  if (rankWalking === 0 && rankWaiting === 0)
    return "Más peatones, espera alta";
  if (rankWalking === 0 && rankWaiting === last)
    return "Más peatones, espera baja";
  if (rankWaiting === 0) return "Espera alta";
  if (rankWalking === last && stats.waiting > STATS[busiest].waiting)
    return "Menos peatones, espera alta";
  if (id !== busiest && stats.waiting >= STATS[busiest].waiting * 0.85)
    return "Menos peatones, espera alta";
  if (rankWalking === last && rankWaiting === last)
    return "Menos peatones, espera baja";
  return "Intermedia";
}

const canvas = $("#cv");
const ctx = canvas.getContext("2d");
const ripples = [];
let width;
let height;
let pixelRatio;

function resize() {
  pixelRatio = Math.min(devicePixelRatio || 1, 2);
  width = innerWidth;
  height = innerHeight;
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
}
addEventListener("resize", resize);
resize();

function createFigure(id) {
  const salidas = DATA[id] || null;
  const rings = salidas ? salidas.length : 10;
  const ringWidth = (1 - HOLE) / rings;
  const figure = {
    id,
    salidas,
    rings,
    ringWidth,
    spread: Math.min(ringWidth, 0.1),
    x: width * 0.7,
    y: height / 2,
    radius: 10,
    alpha: 0,
    level: 0,
    phase: Math.random() * 9,
    bob: 0,
    tilt: 0,
    target: { x: width * 0.7, y: height / 2, radius: 10, alpha: 0, level: 6 },
    ghost: id === "E1",
    waiting: [],
    walking: [],
    micros: [],
    bursts: [],
  };

  if (!salidas) return figure;

  salidas.forEach((salida, k) => {
    for (let m = 0; m < 10; m++) {
      const waitingCount = salida.w ? salida.w[m] : 0;
      for (let i = 0; i < waitingCount; i++) {
        figure.waiting.push({
          k,
          m,
          along: Math.random(),
          across: Math.random(),
          phase: Math.random() * TAU,
          speed: 0.3 + Math.random() * 0.35,
          poppedUntil: 0,
        });
      }

      const walkingCount = salida.p ? salida.p[m] : 0;
      for (let i = 0; i < walkingCount; i++) {
        figure.walking.push({
          k,
          m,
          along: Math.random(),
          across: Math.random(),
          phase: Math.random() * TAU,
          speed: (0.06 + Math.random() * 0.08) * (Math.random() < 0.5 ? -1 : 1),
        });
      }

      const microCount = salida.m ? salida.m[m] : 0;
      for (let i = 0; i < microCount; i++)
        figure.micros.push({ k, m, i, n: microCount });
    }
  });
  return figure;
}

const figures = {};
[...GROUPS.cl, ...GROUPS.ar].forEach((id) => {
  figures[id] = createFigure(id);
});

const ringRadius = (figure, k) => HOLE + (k + 0.5) * figure.ringWidth;

function waitingPosition(figure, bubble, t) {
  const angle =
    minuteStart(bubble.m) +
    (0.1 +
      0.8 * bubble.along +
      0.04 * Math.sin(t * bubble.speed + bubble.phase)) *
      MINUTE_SPAN;
  const radius =
    ringRadius(figure, bubble.k) +
    0.07 * figure.spread +
    bubble.across * 0.37 * figure.spread +
    Math.cos(t * bubble.speed * 0.8 + bubble.phase) * figure.spread * 0.02;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

function walkingPosition(figure, person, t) {
  const progress = (((person.along + person.speed * t) % 1) + 1) % 1;
  const angle = minuteStart(person.m) + progress * MINUTE_SPAN;
  const radius =
    ringRadius(figure, person.k) -
    0.16 * figure.spread -
    person.across * 0.3 * figure.spread +
    Math.sin(t * 0.9 + person.phase) * figure.spread * 0.03;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

function layout() {
  const showingAll = state.country === "all";
  const bottomReserve = showingAll ? 0 : 108;
  const usable = height - HEADER - bottomReserve;
  const centerY = HEADER + usable / 2;
  const maxRadius = usable * 0.45;
  const place = (id, x, y, radius, alpha, level) =>
    Object.assign(figures[id].target, { x, y, radius, alpha, level });

  Object.keys(figures).forEach((id) =>
    place(id, width / 2, height / 2, 10, 0, 6),
  );

  if (!state.exploring) {
    const figureRadius = Math.min((height - HEADER) * 0.38, width * 0.2);
    place(
      "E1",
      width * 0.95 - figureRadius,
      HEADER + (height - HEADER) / 2,
      figureRadius,
      state.level < 1 ? 0 : 1,
      Math.max(0, state.level),
    );
    return;
  }

  const left = showingAll
    ? width * 0.31
    : width * 0.04 +
      (state.drawerOpen
        ? Math.min(width * 0.22, 330)
        : Math.min(width * 0.26, 400)) +
      48;
  const right = state.drawerOpen && !showingAll ? width - 380 : width - 24;
  const span = right - left;

  if (showingAll) {
    const radius = Math.min(usable * 0.16, span * 0.15);
    GROUPS.cl.forEach((id, i) =>
      place(
        id,
        left + span * (0.17 + 0.33 * i),
        HEADER + usable * 0.22,
        radius,
        1,
        6,
      ),
    );
    GROUPS.ar.forEach((id, i) =>
      place(
        id,
        left + span * (0.17 + 0.33 * i),
        HEADER + usable * 0.68,
        radius,
        1,
        6,
      ),
    );
    return;
  }

  const ids = GROUPS[state.country];
  const focus = ids.includes(state.focus) ? state.focus : ids[0];
  const others = ids.filter((id) => id !== focus);
  const big = Math.min(maxRadius, (span - 24) / 3);
  const small = big * 0.4;
  const used = big * 2.1 + 24 + small * 2.1;
  const focusX = left + (span - used) / 2 + big * 1.05;
  const sideX = focusX + big * 1.05 + 24 + small * 1.05;

  const captionWidth = Math.min(span, Math.max(big * 2.1, 520));
  state.captionBox = {
    x: focusX - captionWidth / 2,
    w: captionWidth,
    y: centerY + big * 1.12 + 44,
  };
  place(focus, focusX, centerY, big, 1, 6);
  place(others[0], sideX, HEADER + usable * 0.24, small, 0.6, 6);
  place(others[1], sideX, HEADER + usable * 0.76, small, 0.6, 6);
}

function cellVisible(salidas, k, m) {
  const salida = salidas[k];
  return (
    (!state.salidas.size || state.salidas.has(k)) &&
    m >= state.minuteFrom &&
    m <= state.minuteTo &&
    (state.playMinute < 0 || m <= state.playMinute) &&
    (!state.parts.size || state.parts.has(salida.part)) &&
    (!state.microCounts.size ||
      (salida.m && state.microCounts.has(Math.min(salida.m[m], 3)))) &&
    (!state.minWaiting || (salida.w && salida.w[m] >= state.minWaiting)) &&
    (!state.minWalking || (salida.p && salida.p[m] >= state.minWalking))
  );
}

const cellAlpha = (salidas, k, m) => (cellVisible(salidas, k, m) ? 1 : 0.11);
const layerAlpha = (layer) =>
  !state.highlight || state.highlight === "r"
    ? 1
    : state.highlight === layer
      ? 1
      : 0;

function burst(figure, bubble, now) {
  bubble.poppedUntil = now + 2800;
  const [x, y] = waitingPosition(figure, bubble, now / 1000);
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * TAU;
    const speed = 0.07 + Math.random() * 0.16;
    figure.bursts.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      color: BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0],
    });
  }
}

function addRipple(x, y) {
  const color = BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0];
  ripples.push({ x, y, r: 0, color, d: 0 }, { x, y, r: 0, color, d: -0.18 });
}

function drawRings(figure, fade, scale, unit) {
  const { salidas, rings } = figure;
  const ringFade = (k) =>
    Math.max(fade.ghost, k ? clamp01(figure.level - 1) : clamp01(figure.level));
  const emphasis = state.highlight === "r" ? 2 : 1;

  ctx.lineWidth = Math.max(0.5, 1.3 * scale) * unit;
  for (let k = 0; k < rings; k++) {
    const selected = !state.salidas.size || state.salidas.has(k);
    ctx.strokeStyle = `rgba(253,253,253,${(selected ? 0.3 : 0.1) * ringFade(k) * emphasis})`;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius(figure, k), 0, TAU);
    ctx.stroke();
  }

  ctx.strokeStyle = `rgba(253,253,253,${0.14 * fade.divisions * emphasis})`;
  ctx.beginPath();
  for (let m = 0; m < 10; m++) {
    const angle = -Math.PI / 2 + (m * TAU) / 10;
    ctx.moveTo(HOLE * 0.55 * Math.cos(angle), HOLE * 0.55 * Math.sin(angle));
    ctx.lineTo(Math.cos(angle), Math.sin(angle));
  }
  ctx.stroke();
  return salidas;
}

function drawHover(figure, scale, unit) {
  const hover = state.hover;
  if (!hover || hover.id !== figure.id) return;
  const start = minuteStart(hover.m) - 0.012;
  ctx.beginPath();
  ctx.arc(
    0,
    0,
    HOLE + hover.k * figure.ringWidth,
    start,
    start + MINUTE_SPAN + 0.024,
  );
  ctx.arc(
    0,
    0,
    HOLE + (hover.k + 1) * figure.ringWidth,
    start + MINUTE_SPAN + 0.024,
    start,
    true,
  );
  ctx.closePath();
  ctx.fillStyle = withAlpha(PALETTE.ye, 0.2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ye;
  ctx.lineWidth = Math.max(1, 3 * scale) * unit;
  ctx.stroke();
}

function drawWalking(figure, t, unit) {
  const strength = clamp01(figure.level - 5) * layerAlpha("d") * state.layers.d;
  if (strength <= 0.01) return;

  const radius = Math.max(0.0026, 0.78 * unit);
  ctx.fillStyle = PALETTE.tz;
  [1, 0].forEach((matches) => {
    ctx.beginPath();
    figure.walking.forEach((person) => {
      if (
        (cellAlpha(figure.salidas, person.k, person.m) === 1 ? 1 : 0) !==
        matches
      )
        return;
      const [x, y] = walkingPosition(figure, person, t);
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, TAU);
    });
    ctx.globalAlpha = figure.alpha * (matches ? 0.55 : 0.08) * strength;
    ctx.fill();
  });
}

function drawWaiting(figure, color, now, t, scale, unit) {
  const strength = clamp01(figure.level - 3) * layerAlpha("b") * state.layers.b;
  if (strength <= 0.01) return strength;

  const radius = 0.0075;
  ctx.lineWidth = Math.max(0.6, 1.3 * scale) * unit;
  [1, 0].forEach((matches) => {
    ctx.beginPath();
    figure.waiting.forEach((bubble) => {
      if (
        now < bubble.poppedUntil ||
        (cellAlpha(figure.salidas, bubble.k, bubble.m) === 1 ? 1 : 0) !==
          matches
      )
        return;
      const grow = Math.min(1, (now - bubble.poppedUntil) / 900);
      const [x, y] = waitingPosition(figure, bubble, t);
      ctx.moveTo(x + radius * grow, y);
      ctx.arc(x, y, radius * grow, 0, TAU);
    });
    ctx.fillStyle = withAlpha(color, 0.2);
    ctx.globalAlpha = figure.alpha * strength * (matches ? 1 : 0.11);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = figure.alpha * strength * (matches ? 1 : 0.11);
    ctx.shadowColor = matches ? color : "transparent";
    ctx.shadowBlur = matches ? 5 * pixelRatio : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
  });
  return strength;
}

const neonCache = {};
function neon(hex) {
  if (!neonCache[hex]) {
    const value = parseInt(hex.slice(1), 16);
    const mix = (shift) =>
      Math.round(((value >> shift) & 255) * 0.6 + 255 * 0.4);
    neonCache[hex] = `rgb(${mix(16)},${mix(8)},${mix(0)})`;
  }
  return neonCache[hex];
}

function drawMicros(figure, color, t, scale, unit) {
  const strength = clamp01(figure.level - 4) * layerAlpha("e") * state.layers.e;
  if (strength <= 0.01) return;

  const persistent = true;
  ctx.strokeStyle = neon(color);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  figure.micros.forEach((micro) => {
    const center =
      minuteStart(micro.m) + ((micro.i + 0.5) / micro.n) * MINUTE_SPAN;
    const radius = ringRadius(figure, micro.k);
    const length = Math.max(
      0.035,
      Math.min(0.085, (MINUTE_SPAN * radius * 0.9) / micro.n),
    );
    const cos = Math.cos(center);
    const sin = Math.sin(center);
    const amplitude = Math.min(figure.spread * 0.3, length * 0.42);
    const passage = ((micro.m + (micro.i + 0.5) / micro.n) * TAU) / 10;
    const delay =
      (((t * 0.5 + micro.k * 1.7 + figure.phase) % TAU) - passage + TAU) % TAU;
    const glow = delay < 1.2 ? 1 - delay / 1.2 : 0;

    ctx.beginPath();
    HEARTBEAT.forEach(([x, y], index) => {
      const px = radius * cos + (x - 0.5) * length * -sin + y * amplitude * cos;
      const py = radius * sin + (x - 0.5) * length * cos + y * amplitude * sin;
      if (index) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    const width = Math.max(0.8, (1.7 + 1.2 * glow) * scale) * unit;
    const base = persistent ? 0.8 : 0.1;
    const alpha =
      figure.alpha *
      strength *
      cellAlpha(figure.salidas, micro.k, micro.m) *
      (base + (1 - base) * glow);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * 3.2;
    ctx.globalAlpha = alpha * 0.12;
    ctx.stroke();
    ctx.lineWidth = width * 1.8;
    ctx.globalAlpha = alpha * 0.3;
    ctx.stroke();
    ctx.strokeStyle = neon(color);
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  });
}

function drawBursts(figure) {
  for (let i = figure.bursts.length - 1; i >= 0; i--) {
    const piece = figure.bursts[i];
    piece.x += piece.vx * 0.016;
    piece.y += piece.vy * 0.016;
    piece.life -= 0.022;
    if (piece.life <= 0) {
      figure.bursts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = figure.alpha * piece.life;
    ctx.fillStyle = piece.color;
    ctx.beginPath();
    ctx.arc(piece.x, piece.y, 0.011, 0, TAU);
    ctx.fill();
  }
}

function popUnderMouse(figure, waitingStrength, now, t) {
  const mouse = state.mouse;
  if (!mouse || mouse.figure !== figure || waitingStrength <= 0.3) return;
  figure.waiting.forEach((bubble) => {
    if (
      now < bubble.poppedUntil ||
      cellAlpha(figure.salidas, bubble.k, bubble.m) < 1
    )
      return;
    const [x, y] = waitingPosition(figure, bubble, t);
    if (Math.hypot(x - mouse.x, y - mouse.y) < 0.03) burst(figure, bubble, now);
  });
}

function drawLabels(figure, color, fade) {
  const { id, radius } = figure;

  ctx.save();
  ctx.translate(figure.x, figure.y + figure.bob);
  ctx.rotate(figure.tilt);
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.globalAlpha = figure.alpha;
  ctx.font = `900 ${Math.max(22, radius * 0.14)}px Archivo,sans-serif`;
  ctx.fillText(label(id), 0, radius * 0.05);

  if (radius > 150) {
    ctx.font = "700 18px Archivo,sans-serif";
    ctx.fillStyle = PALETTE.tz;
    ctx.globalAlpha = figure.alpha * 0.7;
    ctx.fillText(id[0] === "A" ? "AR" : "CL", 0, radius * 0.05 + 24);
  }

  if (state.exploring && state.country === "all") {
    const size = Math.max(18, radius * 0.085);
    ctx.font = `700 ${size}px Archivo,sans-serif`;
    ctx.fillStyle = PALETTE.tz;
    ctx.globalAlpha = figure.alpha * 0.9;
    conclusion(id)
      .split(", ")
      .forEach((line, index) =>
        ctx.fillText(line, 0, radius * 1.18 + index * size * 1.2),
      );
  }

  if (radius > 170 && fade.divisions > 0.5) {
    ctx.fillStyle = PALETTE.tz;
    ctx.globalAlpha = figure.alpha * 0.8 * fade.divisions;
    ctx.font = "600 18px Archivo,sans-serif";
    for (let m = 0; m < 10; m++) {
      const angle = -Math.PI / 2 + ((m + 0.5) * TAU) / 10;
      ctx.fillText(
        m + 1 + " min",
        radius * 1.1 * Math.cos(angle),
        radius * 1.1 * Math.sin(angle) + 6,
      );
    }
    ctx.textAlign = "right";
    for (let k = 0; k < figure.rings; k++)
      ctx.fillText("S" + (k + 1), -5, -ringRadius(figure, k) * radius + 6);
  }
  ctx.restore();
}

function drawFigure(figure, now) {
  if (figure.alpha < 0.02 || figure.radius < 10) return;

  const { radius } = figure;
  const color = CORNER_COLOR[figure.id];
  const t = now / 1000;
  const unit = 1 / radius;
  const scale = Math.max(0.35, Math.min(1.15, radius / 300));
  const still = state.country === "all";

  figure.bob = still ? 0 : Math.sin(t * 0.5 + figure.phase) * 4;
  figure.tilt = still ? 0 : 0.03 * Math.sin(t * 0.12 + figure.phase);

  const fade = {
    ghost:
      figure.ghost && figure.salidas ? clamp01(1 - figure.level) * 0.16 : 0,
    divisions: Math.max(
      figure.ghost && figure.salidas ? clamp01(1 - figure.level) * 0.16 : 0,
      clamp01(figure.level - 2),
    ),
  };

  ctx.save();
  ctx.globalAlpha = figure.alpha;
  ctx.translate(figure.x, figure.y + figure.bob);
  ctx.rotate(figure.tilt);
  ctx.scale(radius, radius);

  drawRings(figure, fade, scale, unit);
  drawHover(figure, scale, unit);
  drawWalking(figure, t, unit);
  const waitingStrength = drawWaiting(figure, color, now, t, scale, unit);
  drawMicros(figure, color, t, scale, unit);
  drawBursts(figure);
  popUnderMouse(figure, waitingStrength, now, t);
  ctx.restore();

  drawLabels(figure, color, fade);
}

const caption = $("#cc");
let captionKey = "";

function frame(now) {
  layout();

  if (state.captionBox) {
    const key =
      state.captionBox.x + "|" + state.captionBox.w + "|" + state.captionBox.y;
    if (key !== captionKey) {
      captionKey = key;
      caption.style.left = state.captionBox.x + "px";
      caption.style.width = state.captionBox.w + "px";
      caption.style.top = state.captionBox.y + "px";
    }
  }

  Object.values(figures).forEach((figure) => {
    ["x", "y", "radius", "alpha"].forEach((key) => {
      figure[key] += (figure.target[key] - figure[key]) * 0.09;
    });
    figure.level += (figure.target.level - figure.level) * 0.12;
  });

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  Object.values(figures)
    .sort((a, b) => a.radius - b.radius)
    .forEach((figure) => drawFigure(figure, now));

  for (let i = ripples.length - 1; i >= 0; i--) {
    const ring = ripples[i];
    ring.d += 0.02;
    if (ring.d < 0) continue;
    ring.r = ring.d * 230;
    if (ring.d > 1) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = 1 - ring.d;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 4 * (1 - ring.d) + 1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

function pick(event) {
  const ordered = Object.values(figures).sort((a, b) => b.radius - a.radius);
  for (const figure of ordered) {
    if (figure.alpha < 0.3) continue;
    const dx = event.clientX - figure.x;
    const dy = event.clientY - figure.y - figure.bob;
    const cos = Math.cos(-figure.tilt);
    const sin = Math.sin(-figure.tilt);
    const x = (dx * cos - dy * sin) / figure.radius;
    const y = (dx * sin + dy * cos) / figure.radius;
    const r = Math.hypot(x, y);
    if (r > 1.04) continue;

    const ring = Math.floor((r - HOLE) / figure.ringWidth);
    const turn = (((Math.atan2(y, x) + Math.PI / 2) % TAU) + TAU) % TAU;
    return {
      figure,
      x,
      y,
      r,
      k: r >= HOLE && ring < figure.rings ? ring : -1,
      m: Math.floor(turn / (TAU / 10)),
    };
  }
  return null;
}

const isFocused = (figure) =>
  figure.target.radius > height * 0.3 && state.country !== "all";
const tooltip = $("#tag");

function placeTooltip(event) {
  const w = tooltip.offsetWidth || 220;
  const h = tooltip.offsetHeight || 40;
  let x = event.clientX + 16;
  let y = event.clientY - h - 12;
  if (x + w > width - 10) x = event.clientX - w - 16;
  if (y < 86) y = event.clientY + 20;
  tooltip.style.left = x + "px";
  tooltip.style.top = y + "px";
}

function resetReadout() {
  $(".rh").textContent = "Pasa el cursor por un anillo";
  $("#rw").textContent = "–";
  $("#rm").textContent = "–";
  $("#rp").textContent = "–";
  $(".rd").textContent = "";
}

function onPointerMove(event) {
  const hit = pick(event);
  state.mouse =
    hit && hit.figure.salidas
      ? { figure: hit.figure, x: hit.x, y: hit.y }
      : null;
  state.hover = null;
  canvas.style.cursor =
    hit && state.exploring && !isFocused(hit.figure) ? "pointer" : "default";
  tooltip.style.display = "none";

  if (!state.exploring || event.target !== canvas) return;
  const usable =
    hit &&
    hit.figure.salidas &&
    hit.k >= 0 &&
    hit.figure.target.radius > height * 0.1;
  if (!usable) {
    resetReadout();
    return;
  }

  state.hover = { id: hit.figure.id, k: hit.k, m: hit.m };
  const salida = hit.figure.salidas[hit.k];
  const title = `${label(hit.figure.id)} · salida ${hit.k + 1} · minuto ${hit.m + 1}`;
  const value = (list) => (list ? list[hit.m] : "–");

  tooltip.textContent =
    title +
    (state.country === "all"
      ? `\n${value(salida.w)} esperando · ${value(salida.m)} micros · ${value(salida.p)} peatones`
      : "");
  tooltip.style.display = "block";
  placeTooltip(event);

  $("#read").style.setProperty("--c", CORNER_COLOR[hit.figure.id]);
  $(".rh").textContent = title;
  $("#rw").textContent = value(salida.w);
  $("#rm").textContent = value(salida.m);
  $("#rp").textContent = value(salida.p);
  $(".rd").textContent =
    `${salida.dt || salida.dp || ""} ${salida.ht || salida.hp || ""}`;
}

function onPointerDown(event) {
  const hit = pick(event);
  addRipple(event.clientX, event.clientY);
  if (!hit) return;

  if (state.exploring && event.target === canvas) {
    if (state.country === "all") {
      stopPlayback();
      state.country = hit.figure.id[0] === "A" ? "ar" : "cl";
      state.focus = hit.figure.id;
      state.salidas.clear();
      sync();
      return;
    }
    if (!isFocused(hit.figure)) {
      state.focus = hit.figure.id;
      sync();
      return;
    }
  }

  const now = performance.now();
  hit.figure.waiting.forEach((bubble) => {
    if (
      hit.k >= 0 &&
      bubble.k === hit.k &&
      bubble.m === hit.m &&
      now >= bubble.poppedUntil
    )
      burst(hit.figure, bubble, now);
  });
}

canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointerleave", () => {
  state.mouse = null;
  state.hover = null;
  tooltip.style.display = "none";
});
canvas.addEventListener("dblclick", (event) => {
  const hit = pick(event);
  if (!state.exploring || !hit || hit.k < 0 || !hit.figure.salidas) return;
  const alreadyOnly = state.salidas.size === 1 && state.salidas.has(hit.k);
  state.salidas.clear();
  if (!alreadyOnly) state.salidas.add(hit.k);
  sync();
});

const overStory = (event) =>
  !state.exploring &&
  event.target !== canvas &&
  event.target.closest &&
  event.target.closest(".stp");
addEventListener(
  "pointermove",
  (event) => overStory(event) && onPointerMove(event),
);
addEventListener(
  "pointerdown",
  (event) => overStory(event) && onPointerDown(event),
);

const storyObserver = new IntersectionObserver(
  (entries) =>
    entries.forEach(
      (entry) =>
        entry.isIntersecting && (state.level = +entry.target.dataset.lv),
    ),
  { threshold: 0.55 },
);
$$(".stp[data-lv]").forEach((section) => storyObserver.observe(section));

new IntersectionObserver(
  (entries) => {
    state.exploring = entries[0].isIntersecting ? 1 : 0;
    document.body.classList.toggle("ex", !!state.exploring);
    if (state.exploring) state.level = 6;
    else {
      toggleDrawer(0);
      stopPlayback();
    }
  },
  { threshold: 0.5 },
).observe($("#explore"));

let builtSalidas = 0;

function cornerButton(id, focus) {
  const street = STREET[id] ? `<span>${STREET[id]}</span>` : "";
  return `
    <button data-e="${id}" style="--c:${CORNER_COLOR[id]}" class="${id === focus ? "on" : ""}">
      <b>${label(id)}</b>${street}
    </button>`;
}

function sync() {
  const ids = GROUPS[state.country] || GROUPS.cl;
  const focus = ids.includes(state.focus) ? state.focus : ids[0];
  const salidas = DATA[focus];
  const total = salidas.length * 10;

  $("#cn").innerHTML = ids.map((id) => cornerButton(id, focus)).join("");
  $("#ct").textContent = CITY[state.country] || CITY.cl;
  $("#read").style.setProperty("--c", CORNER_COLOR[focus]);
  $("#key").style.setProperty("--kc", CORNER_COLOR[focus]);
  caption.textContent = conclusion(focus) + ".";
  caption.style.setProperty("--c", CORNER_COLOR[focus]);

  if (salidas.length !== builtSalidas) {
    builtSalidas = salidas.length;
    $("#sal").innerHTML = Array.from(
      { length: builtSalidas },
      (_, k) => `<button class="tb" data-s="${k}">S${k + 1}</button>`,
    ).join("");
  }

  $$("#cty .tb[data-c]").forEach((button) =>
    button.classList.toggle("on", button.dataset.c === state.country),
  );
  $$("#key [data-t]").forEach((item) =>
    item.classList.toggle("off", !state.layers[item.dataset.l]),
  );
  const lone = Object.keys(state.layers).filter((key) => state.layers[key]);
  const mode = lone.length === 3 ? "all" : lone.length === 1 ? lone[0] : "";
  $$("#show .tb").forEach((button) =>
    button.classList.toggle("on", button.dataset.v === mode),
  );
  $$("#sal .tb").forEach((button) =>
    button.classList.toggle("on", state.salidas.has(+button.dataset.s)),
  );
  $$("#part .tb").forEach((button) =>
    button.classList.toggle("on", state.parts.has(button.dataset.p)),
  );
  $$("#mc .tb").forEach((button) =>
    button.classList.toggle("on", state.microCounts.has(+button.dataset.c)),
  );

  document.body.classList.toggle("all", state.country === "all");
  $("#mr").textContent = state.minuteFrom + 1 + " a " + (state.minuteTo + 1);
  $("#wv").textContent = state.minWaiting;
  $("#pv").textContent = state.minWalking;

  let shown = 0;
  salidas.forEach((_, k) => {
    for (let m = 0; m < 10; m++) if (cellVisible(salidas, k, m)) shown++;
  });
  $("#cnt").textContent =
    `Mostrando ${shown} de ${total} minutos de ${label(focus)}`;

  const active =
    (state.salidas.size ? 1 : 0) +
    (state.minuteFrom > 0 || state.minuteTo < 9 ? 1 : 0) +
    (state.parts.size ? 1 : 0) +
    (state.microCounts.size ? 1 : 0) +
    (state.minWaiting ? 1 : 0) +
    (state.minWalking ? 1 : 0);
  $("#fb").innerHTML = "Filtros" + (active ? ` <b>· ${active}</b>` : "");
}

function toggleIn(selector, set, key, numeric) {
  $(selector).onclick = (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const value = numeric ? +button.dataset[key] : button.dataset[key];
    if (set.has(value)) set.delete(value);
    else set.add(value);
    sync();
  };
}

function setCountry(country) {
  stopPlayback();
  state.country = country;
  state.focus = FIRST_CORNER[country] || "E1";
  state.salidas.clear();
  sync();
}

$("#cn").onclick = (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  state.focus = button.dataset.e;
  sync();
};

$("#cty").onclick = (event) => {
  const button = event.target.closest("button[data-c]");
  if (button) setCountry(button.dataset.c);
};

$("#key").onclick = (event) => {
  const item = event.target.closest("li[data-t]");
  if (!item) return;
  state.layers[item.dataset.l] = state.layers[item.dataset.l] ? 0 : 1;
  sync();
};

$$("#key li").forEach((item) => {
  item.onmouseenter = () => (state.highlight = item.dataset.l || null);
  item.onmouseleave = () => (state.highlight = null);
});

$("#show").onclick = (event) => {
  const button = event.target.closest("button[data-v]");
  if (!button) return;
  const only = button.dataset.v;
  state.layers =
    only === "all"
      ? { b: 1, e: 1, d: 1 }
      : { b: +(only === "b"), e: +(only === "e"), d: +(only === "d") };
  sync();
};

toggleIn("#sal", state.salidas, "s", true);
toggleIn("#part", state.parts, "p", false);
toggleIn("#mc", state.microCounts, "c", true);

$("#m0").oninput = (event) => {
  state.minuteFrom = Math.min(+event.target.value, state.minuteTo);
  event.target.value = state.minuteFrom;
  sync();
};
$("#m1").oninput = (event) => {
  state.minuteTo = Math.max(+event.target.value, state.minuteFrom);
  event.target.value = state.minuteTo;
  sync();
};
$("#wr").oninput = (event) => {
  state.minWaiting = +event.target.value;
  sync();
};
$("#pr").oninput = (event) => {
  state.minWalking = +event.target.value;
  sync();
};

$("#clr").onclick = () => {
  stopPlayback();
  state.layers = { b: 1, e: 1, d: 1 };
  state.salidas.clear();
  state.parts.clear();
  state.microCounts.clear();
  state.minuteFrom = 0;
  state.minuteTo = 9;
  state.minWaiting = 0;
  state.minWalking = 0;
  ["#m0", "#wr", "#pr"].forEach((selector) => ($(selector).value = 0));
  $("#m1").value = 9;
  sync();
};

function toggleDrawer(open) {
  state.drawerOpen = open;
  document.body.classList.toggle("dr", !!open);
  $("#dr").classList.toggle("open", !!open);
}
$("#fb").onclick = () => toggleDrawer(1);
$("#dx").onclick = () => toggleDrawer(0);

addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  toggleDrawer(0);
  stopPlayback();
});
addEventListener("pointerdown", (event) => {
  if (state.drawerOpen && !event.target.closest("#dr,#fb,canvas,#pb"))
    toggleDrawer(0);
});

const playButton = $("#play");
const clock = $("#clk");
const stopButton = $("#pb");
const resetButton = $("#rst");
const MINUTE_MS = 1500;
let playStart = 0;
let shownMinute = -2;

let pausedAt = 0;

function showPlayback() {
  const minute = state.playMinute + 1;
  const paused = state.paused;
  playButton.textContent = !state.playing
    ? "Reproducir los 10 minutos"
    : paused
      ? "Seguir desde el minuto " + minute
      : "Pausar";
  stopButton.hidden = !state.playing;
  resetButton.hidden = !state.playing;
  stopButton.textContent =
    (paused ? "Seguir · minuto " : "Pausar · minuto ") + minute;
  clock.textContent = state.playing
    ? (paused ? "en pausa · minuto " : "minuto ") + minute
    : "";
}

function setPlayback(on) {
  state.playing = on ? 1 : 0;
  state.paused = 0;
  state.playMinute = -1;
  shownMinute = -2;
  if (on) playStart = performance.now();
  showPlayback();
  sync();
}

function stopPlayback() {
  if (state.playing) setPlayback(0);
}

function togglePause() {
  if (!state.playing) return;
  if (state.paused) playStart += performance.now() - pausedAt;
  else pausedAt = performance.now();
  state.paused = state.paused ? 0 : 1;
  showPlayback();
}

playButton.onclick = () => (state.playing ? togglePause() : setPlayback(1));
stopButton.onclick = togglePause;
resetButton.onclick = () => setPlayback(0);

function tick() {
  if (state.playing && !state.paused) {
    const minute = Math.floor((performance.now() - playStart) / MINUTE_MS);
    if (minute > 9) {
      setPlayback(0);
    } else if (minute !== shownMinute) {
      shownMinute = minute;
      state.playMinute = minute;
      showPlayback();
    }
  }
  requestAnimationFrame(tick);
}

function ringGlyph(container) {
  const rings = +container.dataset.rings;
  const colors = container.dataset.colors.split(",");
  const size = 120;
  const parts = colors
    .map((color, index) => {
      const cx = size / 2 + index * size;
      const circles = Array.from({ length: rings }, (_, k) => {
        const r = 14 + ((size / 2 - 18) * (k + 1)) / rings;
        return `<circle cx="${cx}" cy="${size / 2}" r="${r.toFixed(1)}" style="stroke:var(${color})"/>`;
      }).join("");
      const dot = `<circle cx="${cx}" cy="${size / 2}" r="5" style="fill:var(${color});stroke:none"/>`;
      return circles + dot;
    })
    .join("");
  container.innerHTML = `<svg viewBox="0 0 ${size * colors.length} ${size}" aria-hidden="true">${parts}</svg>`;
}
$$(".rg").forEach(ringGlyph);

$$(".cd").forEach((card) => {
  card.onclick = () => {
    setCountry(card.dataset.c);
    $("#explore").scrollIntoView({ behavior: "smooth" });
  };
});

sync();
requestAnimationFrame(frame);
requestAnimationFrame(tick);
