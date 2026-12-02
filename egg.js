// An inchworm on the inside edge of the page; it walks while you keep still.
(function () {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  const ease = (u) => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u);

  const R = 12, N = 8, D = R * 1.9;
  const BODY = (N - 1) * D, MIN = BODY * 0.3, STRIDE = BODY - MIN;
  const GATHER = 1.4, HOLD = 0.35, REACH = 1.2, LIE = 0.6, T = GATHER + HOLD + REACH + LIE;

  // Inside the page, the walking line is the page rectangle inset by R. s runs clockwise
  // from the top-left; the normal points into the page, away from the edge.
  let W = 0, H = 0, L = 0;
  function size() {
    W = document.documentElement.clientWidth;
    H = document.documentElement.scrollHeight;
    L = 2 * (W - 2 * R) + 2 * (H - 2 * R);
  }
  function P(s) {
    const w = W - 2 * R, h = H - 2 * R;
    s = ((s % L) + L) % L;
    if (s < w) return { x: R + s, y: R, nx: 0, ny: 1 };
    s -= w;
    if (s < h) return { x: W - R, y: R + s, nx: -1, ny: 0 };
    s -= h;
    if (s < w) return { x: W - R - s, y: H - R, nx: 0, ny: -1 };
    s -= w;
    return { x: R, y: H - R - s, nx: 1, ny: 0 };
  }
  const at = (s) => { const p = P(s); return { x: p.x, y: p.y }; };

  function half(c) {
    const r = Math.min(0.9999, c / BODY);
    let lo = 1e-4, hi = Math.PI - 1e-4;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (Math.sin(m) / m > r) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  let lastMove = performance.now();
  const stir = () => { lastMove = performance.now(); };
  ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"].forEach((e) => addEventListener(e, stir, { passive: true }));

  function begin() {
    size();
    addEventListener("resize", size);
    const svg = mk("svg", { "aria-hidden": "true" }, document.body);
    svg.style.cssText = "position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:9";
    // Body is the page's text colour; the eyes are holes, so the page shows through.
    const rgb = (el, k) => (getComputedStyle(el)[k].match(/[\d.]+/g) || []).map(Number);
    const ink = rgb(document.body, "color");
    let paper = rgb(document.body, "backgroundColor");
    if (paper.length > 3 && paper[3] === 0) paper = rgb(document.documentElement, "backgroundColor");
    // Where ink and paper are complements (works, light or dark), draw white with
    // difference blending: the worm reads as ink on paper and paper on ink, the same
    // parity the illustrations use.
    const invert = paper.length >= 3 && [0, 1, 2].every((i) => Math.abs(ink[i] + paper[i] - 255) < 40);
    const fill = invert ? "#fff" : "currentColor";
    svg.style.color = "inherit";
    if (invert) svg.style.mixBlendMode = "difference";
    const mask = mk("mask", { id: "egg-eyes", maskUnits: "userSpaceOnUse" }, svg);
    const sheet = mk("rect", { fill: "#fff" }, mask);
    const eyes = [0, 1].map(() => mk("ellipse", { rx: R * 0.2, ry: R * 0.2, fill: "#000" }, mask));
    const fit = () => { sheet.setAttribute("width", W); sheet.setAttribute("height", H); mask.setAttribute("width", W); mask.setAttribute("height", H); };
    fit(); addEventListener("resize", fit);
    const g = mk("g", { mask: "url(#egg-eyes)" }, svg);
    const ants = [0, 1].map(() => mk("line", { stroke: fill, "stroke-width": R / 5, "stroke-linecap": "round" }, svg));
    // Tail first, head last. w eases a segment in or out of the body; a popped one
    // stays as a ghost (no element) until its gap has closed.
    const segs = [];
    for (let i = 0; i < N; i++) segs.push({ el: mk("circle", { r: R, fill }, g), w: 1, goal: 1, swell: 0 });
    const fxg = mk("g", {}, svg);
    segs.forEach((s, i) => { if (i < N - 1) hittable(s.el); });
    function hittable(el) {
      el.style.pointerEvents = "auto";
      el.style.touchAction = "none";
      el.style.cursor = "pointer";
      el.addEventListener("pointerdown", grab);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    // Press-and-hold, as with the bubbles in experiments: after 300ms the segment
    // swells, and past its limit it pops. Letting go early lets it settle back.
    let hold = null;
    function grab(e) {
      const s = segs.find((x) => x.el === e.currentTarget);
      if (!s) return;
      e.preventDefault();
      hold = { s, id: e.pointerId, at: performance.now() };
    }
    const drop = (e) => { if (hold && e.pointerId === hold.id) hold = null; };
    addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
    const live = () => segs.filter((s) => s.el && s.goal === 1).length;

    const bursts = [], crumbs = [];
    function pop(s, p, r, headS) {
      s.el.remove(); s.el = null; s.goal = 0;
      const parts = [];
      const n = 18;
      for (let i = 0; i < n; i++) {
        parts.push({
          a: i / n * Math.PI * 2 + (Math.random() - 0.5) * 0.2,
          travel: 8 + Math.random() * 16, size: 1.2 + Math.random() * 2,
          delay: Math.random() * 30, dur: 180 + Math.random() * 120,
          grav: 3 + Math.random() * 6, el: null,
        });
      }
      bursts.push({ x: p.x, y: p.y, r, at: performance.now(), parts });
      // One piece lands on the walking line ahead of the head, for it to find.
      crumbs.push({ s: headS + D * (12 + Math.random() * 6), from: { x: p.x, y: p.y }, at: performance.now(), el: mk("rect", { fill }, fxg) });
    }
    function regrow() {
      const s = { el: mk("circle", { r: 0, fill }, g), w: 0, goal: 1, swell: 0 };
      // The neck: right behind the head, which was swallowing.
      const head = segs[segs.length - 1];
      g.insertBefore(s.el, head.el);
      hittable(s.el);
      segs.splice(segs.length - 1, 0, s);
    }

    // Offsets of tail and head from the cycle's base, for a body of length b.
    function span(t, b) {
      const st = b * 0.7;
      if (t < GATHER) return { tail: ease(t / GATHER) * st, head: b };
      if (t < GATHER + HOLD) return { tail: st, head: b };
      if (t < GATHER + HOLD + REACH) return { tail: st, head: b + ease((t - GATHER - HOLD) / REACH) * st };
      return { tail: st, head: b + st };
    }

    // Starts on the bottom edge, a third of the way in from the right.
    let base = (W - 2 * R) + (H - 2 * R) + (W - 2 * R) / 3;
    // fear: 0 calm, 1 pressed flat with eyes shut. Any movement scares it; after
    // 1.2s of stillness it calms, looks again, and only then walks on.
    let t = 0, fear = 1, last = performance.now(), body = BODY;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // Being held keeps it pressed flat.
      if (hold) lastMove = now;
      const calm = now - lastMove > 1200;
      fear = calm ? Math.max(0, fear - dt / 0.7) : Math.min(1, fear + dt / 0.25);
      if (calm && fear === 0) t += dt;
      while (t >= T) { t -= T; base += body * 0.7; }

      for (const s of segs) s.w = s.goal > s.w ? Math.min(1, s.w + dt / 0.6) : Math.max(0, s.w - dt / 0.6);
      for (let i = segs.length - 1; i >= 0; i--) if (!segs[i].el && segs[i].w === 0) segs.splice(i, 1);
      const n = segs.length;
      // Gap before segment i is its own weight; the tail's weight scales the first
      // gap, so a popped tail closes too. The head never pops.
      const cum = [0];
      for (let i = 1; i < n; i++) cum.push(cum[i - 1] + ease(segs[i].w) * (i === 1 ? ease(segs[0].w) : 1));
      const total = cum[n - 1] || 1;
      // The head stays planted while the body changes length; the tail moves.
      const nb = total * D;
      if (nb !== body) { base += span(t, body).head - span(t, nb).head; body = nb; }
      const sp = span(t, body);
      const tail = base + sp.tail, head = base + sp.head;
      const c = head - tail;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(at(tail + (cum[i] / total) * c));
      const A = P(tail), B = P(head), M = P((tail + head) / 2);
      const cx = B.x - A.x, cy = B.y - A.y, ch = Math.hypot(cx, cy);
      // Blended near flat so the loop doesn't jump when it starts at a corner.
      const bw = Math.min(1, Math.max(0, (body - c) / (2 * D))) * (1 - ease(fear));
      if (bw > 0 && ch > 0.01 && ch < body - 0.01) {
        const th = half(ch), rad = body / (2 * th);
        let nx = -cy / ch, ny = cx / ch;
        if (nx * (M.nx + A.nx + B.nx) + ny * (M.ny + A.ny + B.ny) < 0) { nx = -nx; ny = -ny; }
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, ux = cx / ch, uy = cy / ch, oc = -rad * Math.cos(th);
        for (let i = 0; i < n; i++) {
          const ph = -th + (cum[i] / total) * 2 * th, ax = rad * Math.sin(ph), ay = oc + rad * Math.cos(ph);
          const x = mx + ux * ax + nx * ay, y = my + uy * ax + ny * ay;
          pts[i] = { x: pts[i].x + (x - pts[i].x) * bw, y: pts[i].y + (y - pts[i].y) * bw };
        }
      }

      if (hold && !hold.s.el) hold = null;
      if (hold && now - hold.at >= 300) hold.s.swell += dt * (0.4 + hold.s.swell * 1.2);
      segs.forEach((s, i) => {
        if (!s.el) return;
        if (!(hold && hold.s === s)) s.swell = Math.max(0, s.swell - dt * 2.5);
        let r = R * ease(s.w) * (1 + s.swell * 0.9);
        // Trembles as it nears the limit, like an overgrown bubble.
        const strain = Math.max(0, (s.swell - 0.7) / 0.3);
        if (strain > 0) r += Math.sin(now / 36) * R * 0.12 * strain;
        if (s.swell >= 1 && live() > 2) { hold = null; pop(s, pts[i], r, head); return; }
        s.swell = Math.min(1, s.swell);
        s.el.setAttribute("r", r.toFixed(2));
        s.el.setAttribute("cx", pts[i].x.toFixed(2)); s.el.setAttribute("cy", pts[i].y.toFixed(2));
      });

      for (let k = bursts.length - 1; k >= 0; k--) {
        const b = bursts[k], el = now - b.at;
        let alive = false;
        for (const q of b.parts) {
          const u = Math.min(1, Math.max(0, (el - q.delay) / q.dur));
          if (u >= 1) { if (q.el) { q.el.remove(); q.el = null; } continue; }
          alive = true;
          if (u <= 0) continue;
          if (!q.el) q.el = mk("rect", { fill }, fxg);
          const rel = 1 - Math.pow(1 - u, 4), sz = Math.max(0.5, q.size * (1 - u * 0.55));
          const x = b.x + Math.cos(q.a) * (b.r + q.travel * rel), y = b.y + Math.sin(q.a) * (b.r + q.travel * rel) + q.grav * u * u;
          q.el.setAttribute("x", (x - sz / 2).toFixed(1)); q.el.setAttribute("y", (y - sz / 2).toFixed(1));
          q.el.setAttribute("width", sz.toFixed(1)); q.el.setAttribute("height", sz.toFixed(1));
          q.el.setAttribute("opacity", Math.min(1, (1 - u) / 0.55).toFixed(2));
        }
        if (!alive) bursts.splice(k, 1);
      }

      // Crumbs arc onto the line, wait, and shrink into the head when it reaches them.
      const hp = pts[n - 1];
      for (let k = crumbs.length - 1; k >= 0; k--) {
        const cr = crumbs[k], to = at(cr.s);
        let x = to.x, y = to.y, sz = R * 0.45;
        const fu = Math.min(1, (now - cr.at) / 650);
        if (fu < 1) {
          const e = 1 - Math.pow(1 - fu, 3);
          x = cr.from.x + (to.x - cr.from.x) * e;
          y = cr.from.y + (to.y - cr.from.y) * e - Math.sin(fu * Math.PI) * Math.hypot(to.x - cr.from.x, to.y - cr.from.y) * 0.35;
          sz *= 0.5 + fu * 0.5;
        } else if (!cr.eaten && head >= cr.s - R * 0.3) {
          cr.eaten = now; regrow();
        }
        if (cr.eaten) {
          const eu = Math.min(1, (now - cr.eaten) / 220);
          x += (hp.x - x) * eu; y += (hp.y - y) * eu; sz *= 1 - eu;
          if (eu >= 1) { cr.el.remove(); crumbs.splice(k, 1); continue; }
        }
        cr.el.setAttribute("x", (x - sz / 2).toFixed(1)); cr.el.setAttribute("y", (y - sz / 2).toFixed(1));
        cr.el.setAttribute("width", sz.toFixed(1)); cr.el.setAttribute("height", sz.toFixed(1));
      }

      const hd = pts[n - 1], nk = pts[n - 2];
      let fx = hd.x - nk.x, fy = hd.y - nk.y; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
      // "Up" is the head's own perpendicular, so eyes and antennae turn with it in the
      // loop. Walking clockwise, that side faces into the page.
      const ux = -fy, uy = fx;
      eyes.forEach((e, k) => {
        const back = k ? 0.05 : 0.5;
        const ex = hd.x + fx * R * back + ux * R * 0.3, ey = hd.y + fy * R * back + uy * R * 0.3;
        // Eyes shut in the first third of the fright and stay a slit.
        const open = 1 - Math.min(1, fear * 3);
        e.setAttribute("cx", ex); e.setAttribute("cy", ey);
        e.setAttribute("ry", (R * 0.2 * Math.max(0.15, open)).toFixed(2));
        e.setAttribute("transform", `rotate(${(Math.atan2(fy, fx) * 180 / Math.PI).toFixed(1)} ${ex.toFixed(2)} ${ey.toFixed(2)})`);
      });
      ants.forEach((a, k) => {
        const bx = hd.x + ux * R * 0.8 + fx * R * (k ? -0.15 : 0.3), by = hd.y + uy * R * 0.8 + fy * R * (k ? -0.15 : 0.3);
        a.setAttribute("x1", bx); a.setAttribute("y1", by);
        a.setAttribute("x2", bx + ux * R * 0.7 + fx * R * (k ? 0.2 : 0.55)); a.setAttribute("y2", by + uy * R * 0.7 + fy * R * (k ? 0.2 : 0.55));
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame((n) => { last = n; frame(n); });
  }
  // It only appears where nobody is looking: the bottom edge must be below the
  // viewport, past the height of a full loop. Short pages that fit on screen never get it.
  function hidden() {
    size();
    return scrollY + innerHeight < H - (BODY / 2 + 2 * R);
  }
  function wait() {
    if (hidden()) return begin();
    const check = () => {
      if (!hidden()) return;
      removeEventListener("scroll", check); removeEventListener("resize", check);
      begin();
    };
    addEventListener("scroll", check, { passive: true }); addEventListener("resize", check);
  }
  if (document.readyState === "complete") wait(); else addEventListener("load", wait);
})();
