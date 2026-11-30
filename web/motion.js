/* MOLE-AI — motion layer.
   Scroll reveals, number count-ups, and the hero's molecular backdrop.
   Everything here degrades to a static page when motion is reduced. */
(() => {
  "use strict";

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- reveals

  const io =
    "IntersectionObserver" in window && !REDUCED
      ? new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              if (!e.isIntersecting) continue;
              e.target.classList.add("in");
              io.unobserve(e.target);
            }
          },
          { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
        )
      : null;

  function observe(root = document) {
    const targets = root.querySelectorAll(".reveal:not(.in)");
    if (!io) {
      targets.forEach((t) => t.classList.add("in"));
      return;
    }
    targets.forEach((t) => io.observe(t));
  }

  // Stagger children so a row of cards arrives in sequence, not all at once.
  function stagger(root = document) {
    root.querySelectorAll(".stagger").forEach((group) => {
      [...group.children].forEach((child, i) => {
        child.style.setProperty("--d", `${Math.min(i * 70, 420)}ms`);
      });
    });
  }

  // ---------------------------------------------------------------- counters

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    if (!isFinite(target)) return;
    const suffix = el.dataset.suffix || "";
    const decimals = (el.dataset.count.split(".")[1] || "").length;
    if (REDUCED) {
      el.textContent = target.toFixed(decimals) + suffix;
      return;
    }
    const duration = 900;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      el.textContent = (target * easeOut(p)).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function countAll(root = document) {
    const nodes = root.querySelectorAll("[data-count]:not([data-counted])");
    nodes.forEach((el) => {
      el.setAttribute("data-counted", "");
      if (!io) return countUp(el);
      const once = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            countUp(e.target);
            once.disconnect();
          }
        },
        { threshold: 0.4 },
      );
      once.observe(el);
    });
  }

  // ---------------------------------------------------------------- bars

  // Width is held at 0 until visible, then eased to its value.
  function growBars(root = document) {
    root.querySelectorAll(".bar-f[data-w]:not([data-grown])").forEach((el, i) => {
      el.setAttribute("data-grown", "");
      const w = el.dataset.w;
      if (REDUCED) {
        el.style.width = w;
        return;
      }
      setTimeout(() => (el.style.width = w), 40 + Math.min(i * 45, 500));
    });
  }

  // ---------------------------------------------------------------- hero backdrop

  function lattice(canvas) {
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let nodes = [];
    let raf = null;

    const COUNT = () => (w < 640 ? 16 : w < 1000 ? 26 : 34);
    const LINK = () => (w < 640 ? 118 : 150);

    function build() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nodes = Array.from({ length: COUNT() }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        r: Math.random() * 1.6 + 1.1,
      }));
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      const link = LINK();

      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = w + 20;
        if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20;
        if (n.y > h + 20) n.y = -20;
      }

      // bonds
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d > link) continue;
          ctx.strokeStyle = `rgba(126, 205, 171, ${(1 - d / link) * 0.26})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // atoms
      for (const n of nodes) {
        ctx.fillStyle = "rgba(146, 214, 183, 0.55)";
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (raf !== null) return;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      if (raf === null) return;
      cancelAnimationFrame(raf);
      raf = null;
    }

    build();
    if (REDUCED) {
      frame();
      stop();
    } else {
      start();
    }

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        build();
        if (REDUCED) frame();
      }, 180);
    });

    // Don't burn frames while the tab or the section is out of view.
    document.addEventListener("visibilitychange", () => {
      if (REDUCED) return;
      document.hidden ? stop() : start();
    });
    if ("IntersectionObserver" in window && !REDUCED) {
      new IntersectionObserver(
        (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
        { threshold: 0 },
      ).observe(canvas);
    }
  }

  // ---------------------------------------------------------------- header

  function stickyHeader() {
    const nav = document.querySelector(".nav");
    if (!nav) return;
    const onScroll = () => nav.classList.toggle("stuck", window.scrollY > 90);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // ---------------------------------------------------------------- boot

  function refresh(root) {
    stagger(root);
    observe(root);
    countAll(root);
    growBars(root);
  }

  window.MoleMotion = { refresh, reduced: REDUCED };

  document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("lattice");
    if (canvas) lattice(canvas);
    stickyHeader();
    refresh(document);
  });
})();
