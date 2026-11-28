(() => {
  const TAU = Math.PI * 2;
  const rootStyle = getComputedStyle(document.documentElement);
  const tone = (name) => rootStyle.getPropertyValue(name).trim();
  const STRIPE = ["--ye", "--e3", "--ro", "--e1", "--az", "--e4", "--tz"].map(
    tone,
  );
  const COLORS = {
    yellow: STRIPE[0],
    pink: STRIPE[1],
    red: STRIPE[2],
    blue: STRIPE[3],
    navy: STRIPE[4],
    ink: tone("--bg"),
    white: tone("--tz"),
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const ease = (value) => 1 - Math.pow(1 - value, 3);

  const heroScenes = [
    {
      bg: COLORS.yellow,
      ink: COLORS.ink,
      duration: 2.6,
      enter: { type: "circle", length: 0.9 },
    },
    {
      bg: COLORS.pink,
      ink: COLORS.ink,
      duration: 2.6,
      enter: { type: "stripes", length: 0.9 },
    },
    {
      bg: COLORS.red,
      ink: COLORS.white,
      duration: 2.8,
      enter: { type: "slide", length: 0.6 },
    },
    {
      bg: COLORS.blue,
      ink: COLORS.ink,
      duration: 3,
      enter: { type: "circle", length: 0.8, origin: [0, 1] },
    },
    {
      bg: COLORS.navy,
      ink: COLORS.white,
      duration: 7,
      enter: { type: "stripes", length: 0.9 },
    },
  ];

  const reels = [];

  function refreshTop() {
    const active = reels.find((reel) => reel.visible);
    document.body.classList.toggle("on-reel", !!active);
    if (active)
      document.documentElement.style.setProperty(
        "--top-ink",
        active.scenes[active.shown].ink,
      );
  }

  function createReel(section, canvas, scenes) {
    const context = canvas.getContext("2d");
    const reel = {
      section,
      scenes,
      index: 0,
      shown: 0,
      start: null,
      wipe: null,
      request: null,
      hold: 0,
      touched: false,
      visible: false,
      active: false,
    };
    const stage = { width: 0, height: 0, left: 0, top: 0 };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = box.width * ratio;
      canvas.height = box.height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      stage.width = box.width;
      stage.height = box.height;
    };

    const apply = (index) => {
      const sceneNodes = [...section.querySelectorAll(".scene")];
      reel.shown = index;
      section.dataset.s = index;
      section.style.setProperty("--ink", scenes[index].ink);
      sceneNodes.forEach((scene) => scene.classList.remove("on"));
      void section.offsetWidth;
      sceneNodes[index].classList.add("on");
      section
        .querySelectorAll(".pips button")
        .forEach((pip, position) =>
          pip.classList.toggle("on", position === index),
        );
      refreshTop();
    };

    const fill = (color) => {
      context.fillStyle = color;
      context.fillRect(0, 0, stage.width, stage.height);
    };

    const drawWipe = (wipe, progress) => {
      const { width, height } = stage;
      const target = scenes[wipe.to].bg;
      if (wipe.type === "circle") {
        const reach = Math.hypot(
          Math.max(wipe.x, width - wipe.x),
          Math.max(wipe.y, height - wipe.y),
        );
        context.fillStyle = target;
        context.beginPath();
        context.arc(wipe.x, wipe.y, ease(progress) * reach, 0, TAU);
        context.fill();
      } else if (wipe.type === "slide") {
        context.fillStyle = target;
        context.fillRect(width * (1 - ease(progress)), 0, width, height);
      } else {
        const bars = STRIPE.length;
        const covering = progress < 0.5;
        if (!covering) fill(target);
        const local = covering ? progress / 0.5 : (progress - 0.5) / 0.5;
        for (let bar = 0; bar < bars; bar++) {
          const amount = ease(clamp(local * 1.5 - bar * 0.08, 0, 1));
          const barHeight = height * (covering ? amount : 1 - amount);
          context.fillStyle = STRIPE[bar];
          context.fillRect(
            (bar * width) / bars,
            height - barHeight,
            width / bars + 1,
            barHeight,
          );
        }
      }
    };

    reel.go = (to, x, y) => {
      reel.request = { to, x, y };
      reel.touched = true;
    };

    reel.next = (x, y) => reel.go((reel.index + 1) % scenes.length, x, y);

    const frame = (time) => {
      requestAnimationFrame(frame);
      if (!reel.active) return;
      const box = canvas.getBoundingClientRect();
      stage.left = box.left;
      stage.top = box.top;
      const now = time / 1000;
      if (reel.start === null) {
        reel.start = now;
        apply(0);
      }
      if (reel.touched) {
        reel.hold = now + 5;
        reel.touched = false;
      }

      fill(scenes[reel.index].bg);

      if (!reel.wipe) {
        const due =
          now - reel.start > scenes[reel.index].duration && now > reel.hold;
        if (reel.request || due) {
          const request = reel.request || {
            to: (reel.index + 1) % scenes.length,
          };
          reel.request = null;
          if (request.to !== reel.index) {
            const enter = scenes[request.to].enter;
            const origin = enter.origin || [0.5, 0.5];
            reel.wipe = {
              to: request.to,
              type: enter.type,
              length: enter.length,
              x: request.x ?? origin[0] * stage.width,
              y: request.y ?? origin[1] * stage.height,
              start: now,
              flipped: false,
            };
          }
        }
      }

      if (reel.wipe) {
        const wipe = reel.wipe;
        const progress = clamp((now - wipe.start) / wipe.length, 0, 1);
        drawWipe(wipe, progress);
        if (progress > (wipe.type === "slide" ? 0.4 : 0.5) && !wipe.flipped) {
          wipe.flipped = true;
          apply(wipe.to);
        }
        if (progress >= 1) {
          reel.index = wipe.to;
          reel.start = wipe.start;
          reel.wipe = null;
        }
      }
    };

    resize();
    addEventListener("resize", resize);
    new IntersectionObserver(
      (entries) => {
        const ratio = entries[0].intersectionRatio;
        reel.visible = ratio > 0;
        const active = ratio >= 0.9;
        if (active && !reel.active) {
          reel.index = 0;
          reel.start = null;
          reel.wipe = null;
          reel.request = null;
        }
        reel.active = active;
        refreshTop();
      },
      { threshold: [0, 0.9, 1] },
    ).observe(section);
    requestAnimationFrame(frame);
    reel.stage = stage;
    reels.push(reel);
    return reel;
  }

  function splitLetters(word) {
    let count = 0;
    [...word.childNodes].forEach((node) => {
      if (node.nodeType !== 3) return;
      const text = node.textContent.trim();
      if (!text) return node.remove();
      const fragment = document.createDocumentFragment();
      [...text].forEach((letter) => {
        const span = document.createElement("span");
        span.className = letter === " " ? "l sp" : "l";
        span.style.setProperty("--i", count++);
        span.textContent = letter === " " ? " " : letter;
        fragment.appendChild(span);
      });
      node.replaceWith(fragment);
    });
  }

  const heroSection = document.querySelector(".hero");
  heroSection.querySelectorAll(".word").forEach(splitLetters);
  const hero = createReel(
    heroSection,
    document.querySelector("#hf"),
    heroScenes,
  );

  const pips = heroSection.querySelector(".pips");
  heroScenes.forEach((_, index) => {
    const pip = document.createElement("button");
    pip.setAttribute("aria-label", `Escena ${index + 1}`);
    pip.addEventListener("click", () => hero.go(index));
    pips.appendChild(pip);
  });

  addEventListener("pointerdown", (event) => {
    if (event.target.closest(".top, button, a")) return;
    const box = heroSection.getBoundingClientRect();
    if (hero.active && event.clientY >= box.top && event.clientY <= box.bottom)
      hero.next(
        event.clientX - hero.stage.left,
        event.clientY - hero.stage.top,
      );
  });

  const questionSection = document.querySelector(".question");
  const heading = questionSection.querySelector(".q");
  const words = [];

  heading.querySelectorAll(".f, .k").forEach((group) => {
    const parts = group.textContent.trim().split(/\s+/);
    group.textContent = "";
    parts.forEach((part, index) => {
      const word = document.createElement("span");
      word.className = "w";
      word.textContent = part;
      group.appendChild(word);
      if (index < parts.length - 1)
        group.appendChild(document.createTextNode(" "));
      words.push({ word, group });
    });
  });

  const player = { step: 0, timer: null, active: false };

  const flash = (word) => {
    word.classList.add("now");
    setTimeout(() => word.classList.remove("now"), 320);
  };

  words.forEach(({ word }) =>
    word.addEventListener("pointerenter", () => flash(word)),
  );

  function resetQuestion() {
    clearTimeout(player.timer);
    player.step = 0;
    questionSection.classList.remove("done");
    heading
      .querySelectorAll(".lit")
      .forEach((group) => group.classList.remove("lit"));
  }

  function tick() {
    if (!player.active) return;
    if (player.step < words.length) {
      const { word, group } = words[player.step++];
      flash(word);
      if (group.classList.contains("k")) group.classList.add("lit");
      player.timer = setTimeout(tick, 230);
    } else {
      questionSection.classList.add("done");
      player.timer = setTimeout(() => {
        resetQuestion();
        player.timer = setTimeout(tick, 700);
      }, 4500);
    }
  }

  new IntersectionObserver(
    (entries) => {
      const active = entries[0].intersectionRatio >= 0.9;
      if (active === player.active) return;
      player.active = active;
      resetQuestion();
      if (active) player.timer = setTimeout(tick, 600);
    },
    { threshold: [0, 0.9, 1] },
  ).observe(questionSection);
})();
