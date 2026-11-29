const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const secs = $$(".s");
const ix = $("#ix");
ix.innerHTML = [["inicio", "Inicio", "--tz"]]
  .concat(secs.map((s) => [s.id, s.dataset.t, ""]))
  .map(
    ([id, t], k) =>
      `<a href="#${id}" data-id="${id}"><span>${k ? String(k).padStart(2, "0") + " " : ""}${t}</span><i></i></a>`,
  )
  .join("");

const months = { oct: 9, nov: 10 };
const stamp = (d, h) => {
  const [n, m] = d.split(" ");
  const [hh, mm] = (h || "0:0").split(":");
  return new Date(2026, months[m], +n, +hh, +mm).getTime();
};
const cities = [
  {
    name: "Valparaíso",
    c: "--e1",
    keys: [
      ["E1", "--e1"],
      ["E3", "--e3"],
      ["E4", "--e4"],
    ],
  },
  {
    name: "Buenos Aires",
    c: "--ye",
    keys: [
      ["A2", "--ye", "E2"],
      ["A3", "--az", "E3"],
      ["A4", "--ro", "E4"],
    ],
  },
];
const topics = [
  ["Peatones", "dp", "hp"],
  ["Transporte", "dt", "ht"],
];
const tip = document.createElement("div");
tip.className = "tip2";
document.body.append(tip);
$("#tls").innerHTML = cities
  .map((city) => {
    const pts = [];
    topics.forEach(([tn, dk, hk], ti) => {
      city.keys.forEach(([key, col, label], ei) => {
        const seen = {};
        DATA[key].forEach((s, k) => {
          if (!s[dk] || s[dk] === "-") return;
          const id = `${ti}|${ei}|${s[dk]}`;
          seen[id] = (seen[id] || 0) + 1;
          pts.push({
            ti,
            ei,
            col,
            t: stamp(s[dk], s[hk]),
            d: s[dk],
            h: s[hk],
            x: seen[id] - 1,
            msg: `${tn} · ${label || key} · salida ${k + 1} · ${s[dk]} · ${s[hk]}`,
          });
        });
      });
    });
    const days = [...new Set(pts.map((p) => p.d))].sort(
      (a, b) => stamp(a) - stamp(b),
    );
    const t0 = stamp(days[0]);
    const t1 = stamp(days[days.length - 1]) + 864e5;
    const pos = (t) => 3 + ((t - t0) / (t1 - t0)) * 94;
    const lanes = topics
      .map(([tn], ti) => {
        const dots = pts
          .filter((p) => p.ti === ti)
          .map(
            (p) =>
              `<i tabindex="0" data-m="${p.msg}" style="--c:var(${p.col});left:calc(${pos(p.t).toFixed(2)}% + ${p.x * 22}px - 10px);top:${10 + p.ei * 32}px"></i>`,
          )
          .join("");
        return `<div class="ln2"><span>${tn}</span><div class="tr2">${dots}</div></div>`;
      })
      .join("");
    const ticks = days
      .map(
        (d, k) =>
          `<b style="left:${pos(stamp(d) + 432e5).toFixed(2)}%;top:${12 + (k % 3) * 24}px">${d}</b>`,
      )
      .join("");
    const lg = city.keys
      .map(
        ([, col, label], i) =>
          `<em style="--c:var(${col})">${label || city.keys[i][0]}</em>`,
      )
      .join("");
    return `<div class="tc" style="--c:var(${city.c})"><h3>${city.name}</h3><div class="tsc"><div class="tl2">${lanes}<div class="tx2">${ticks}</div></div></div><div class="lg2">${lg}</div></div>`;
  })
  .join("");
$$(".tr2 i").forEach((d) => {
  const show = () => {
    const r = d.getBoundingClientRect();
    tip.textContent = d.dataset.m;
    tip.style.left = `${r.left + r.width / 2}px`;
    tip.style.top = `${r.top}px`;
    tip.classList.add("on");
  };
  d.addEventListener("pointerenter", show);
  d.addEventListener("focus", show);
  d.addEventListener("pointerleave", () => tip.classList.remove("on"));
  d.addEventListener("blur", () => tip.classList.remove("on"));
});

const splitWords = (node) => {
  let n = 0;
  const walk = (el) => {
    [...el.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) f.append(w);
          else {
            const s = document.createElement("span");
            s.className = "wd";
            s.style.setProperty("--i", n++);
            s.textContent = w;
            f.append(s);
          }
        });
        c.replaceWith(f);
      } else if (c.nodeType === 1) walk(c);
    });
  };
  walk(node);
};
$$(".wr").forEach(splitWords);

const fmt = (v, d) => v.toFixed(d).replace(".", ",");
const count = (el) => {
  const to = parseFloat(el.dataset.to);
  const d = +(el.dataset.d || 0);
  if (calm) {
    el.textContent = fmt(to, d);
    return;
  }
  const start = performance.now();
  const dur = 1400;
  const tick = (t) => {
    const p = Math.min((t - start) / dur, 1);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(to * e, d);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const io = new IntersectionObserver(
  (list) => {
    list.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add("in");
      $$(".cn", el).forEach(count);
      if (el.classList.contains("cn")) count(el);
      io.unobserve(el);
    });
  },
  { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
);
$$("[data-r], .wr").forEach((el) => io.observe(el));

const links = $$("a", ix);
const pg = $("#pg");
const frame = () => {
  const h = document.documentElement;
  const max = h.scrollHeight - innerHeight;
  pg.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
  const mid = innerHeight * 0.45;
  const all = [$("#inicio"), ...secs];
  let cur = 0;
  all.forEach((s, k) => {
    if (s.getBoundingClientRect().top <= mid) cur = k;
  });
  links.forEach((a, k) => a.classList.toggle("on", k === cur));
  const under = all.find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= 40 && r.bottom > 40;
  });
  document.body.classList.toggle(
    "inl",
    !!under && /\b(wh|yl)\b/.test(under.className),
  );
};
let busy = false;
addEventListener(
  "scroll",
  () => {
    if (busy) return;
    busy = true;
    requestAnimationFrame(() => {
      frame();
      busy = false;
    });
  },
  { passive: true },
);
addEventListener("resize", frame);
frame();

const h0 = $(".h0");
h0.addEventListener("pointermove", (e) => {
  const r = h0.getBoundingClientRect();
  h0.style.setProperty("--mx", `${e.clientX - r.left}px`);
  h0.style.setProperty("--my", `${e.clientY - r.top}px`);
});

const stage = $("#stage");
const tg = $("#tg");
tg.addEventListener("click", () => {
  const on = stage.classList.toggle("only");
  tg.setAttribute("aria-pressed", on);
});
$$(".pm").forEach((fig) => {
  const cp = $(".cp", fig);
  const base = cp.textContent;
  $$(".eq", fig).forEach((q) => {
    q.setAttribute("tabindex", "0");
    const n = q.dataset.e;
    const msg = q.classList.contains("off")
      ? `Esquina ${n}: no se muestra en la visualización.`
      : `Esquina ${n}: la muestra la visualización.`;
    const show = () => (cp.textContent = msg);
    const hide = () => (cp.textContent = base);
    q.addEventListener("pointerenter", show);
    q.addEventListener("pointerleave", hide);
    q.addEventListener("focus", show);
    q.addEventListener("blur", hide);
  });
});

const rail = $("#rail");
const cards = $$(".pc", rail);
const rn = $("#rn");
const rb = $("#rb");
const step = () => cards[0].getBoundingClientRect().width + 24;
const upd = () => {
  const k = Math.min(cards.length - 1, Math.round(rail.scrollLeft / step()));
  rn.textContent = `${k + 1} / ${cards.length}`;
  const max = rail.scrollWidth - rail.clientWidth;
  rb.style.transform = `scaleX(${max > 0 ? Math.max(0.1, rail.scrollLeft / max) : 1})`;
};
rail.addEventListener("scroll", upd, { passive: true });
$("#pv1").addEventListener("click", () =>
  rail.scrollBy({ left: -step(), behavior: "smooth" }),
);
$("#nx1").addEventListener("click", () =>
  rail.scrollBy({ left: step(), behavior: "smooth" }),
);
let down = false;
let sx = 0;
let sl = 0;
rail.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") return;
  down = true;
  sx = e.clientX;
  sl = rail.scrollLeft;
  rail.classList.add("drag");
});
addEventListener("pointermove", (e) => {
  if (down) rail.scrollLeft = sl - (e.clientX - sx);
});
addEventListener("pointerup", () => {
  if (!down) return;
  down = false;
  rail.classList.remove("drag");
  rail.scrollTo({
    left: Math.round(rail.scrollLeft / step()) * step(),
    behavior: "smooth",
  });
});
upd();

const rsv = $("#rsv");
$$(".k").forEach((k) => {
  const on = () => {
    rsv.dataset.k = k.dataset.k;
    $$(".k").forEach((o) => o.classList.toggle("on", o === k));
  };
  const off = () => {
    delete rsv.dataset.k;
    k.classList.remove("on");
  };
  k.addEventListener("pointerenter", on);
  k.addEventListener("pointerleave", off);
  k.addEventListener("focus", on);
  k.addEventListener("blur", off);
  k.addEventListener("click", on);
});
