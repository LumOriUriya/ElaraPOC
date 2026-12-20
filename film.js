// MAISON ELARA scroll film: pinned canvas, smoothstep scrub of three clips (k1-k3). Every hold plays a living loop
// (film/loop/h1-h4: a AI video loop for the hero, the arriving clip's last 1.75 s ping-ponged for the others) that crossfades
// in over the matching scrub frame, so the scene never freezes; the 4K still is the fallback until the loop can play.
// The playhead glides toward the scroll target (time-based easing), so a wheel notch never shows a jump.
// Frames come packed 8 per webp atlas (2 columns x 4 rows), so the site makes few requests (GitHub Pages answers bursts of
// hundreds of files with 503s). Coordinates are in "1920 units": the 1920x1080 clip frame.
(function () {
  const $ = (id) => document.getElementById(id);
  const H = document.documentElement;
  const film = document.querySelector(".film");
  const stage = $("stage"), cv = $("cv"), sv = $("still"), lv = $("live"), poster = $("poster");
  const stexts = $("stexts"), wash = $("wash"), loader = $("loader"), ldN = $("ldN"), ldBar = $("ldBar");
  const cx = cv.getContext("2d", { alpha: false }), sx = sv.getContext("2d", { alpha: false }), lx = lv.getContext("2d", { alpha: false });
  const N = 121, LAST = N - 1, PER = 8, ATL = Math.ceil(N / PER);
  const HOLD = 22;          // holds are short: most of the scroll is moving footage, and the holds move too
  const FORM_X = 966;          // the dress form's centre line, measured on the stills
  const GOWN_R = 1180;         // right edge of the gown through the middle band (y 270-720) at every hold
  const HOLDFRAME = { 1: [1, 0], 2: [1, LAST], 3: [2, LAST], 4: [3, LAST] };

  let portrait = false, kd = "d", total = 520, segs = [], W = 0, Ht = 0, dpr = 1, sdpr = 1, V = null;
  let running = false, inited = false, last = {}, drawn = "", stillDrawn = "";
  const atlases = {};   // kind -> k -> Image[ATL]
  const stills = {};    // url -> Image
  const loops = {};     // kind+hold -> <video>
  function loop(h) {
    const id = kd + h;
    if (loops[id]) return loops[id];
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
    v.src = `film/loop/h${h}-${kd}.mp4?v=3`;
    // hold 1 (the hero) plays the whole film as one continuous video: mannequin → silk draped → the gown, looping back
    if (h === 1) { v.src = `film/loop/hero-${kd}.mp4?v=1`; v.poster = `film/loop/hero-${kd}.jpg`; v.dataset.hero = "1"; (window.HERO_VIDEOS = window.HERO_VIDEOS || []).push(v); }   // ?v: the loop files were replaced (2026-12-20 AI video pass; v3 = start-image retakes)
    v.addEventListener("loadeddata", () => (dirty = true));
    loops[id] = v;
    return v;
  }
  const liveOk = (v) => v && v.readyState >= 2 && !v.error;
  const smooth = (t) => t * t * (3 - 2 * t);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function buildSegs() {
    portrait = W < Ht * 0.9;
    total = portrait ? 440 : 520;
    const C = (total - 4 * HOLD) / 3;
    const L = [
      { t: "hold", h: 1, len: HOLD }, { t: "clip", k: 1, len: C },
      { t: "hold", h: 2, len: HOLD }, { t: "clip", k: 2, len: C },
      { t: "hold", h: 3, len: HOLD }, { t: "clip", k: 3, len: C },
      { t: "hold", h: 4, len: HOLD },
    ];
    let s = 0; L.forEach((g) => { g.start = s; s += g.len; });
    segs = L;
  }

  // ---------- view: X -> X*s + ox, Y -> Y*s + oy ----------
  function computeView(w, h) {
    if (!portrait) {
      const s = Math.max(w / 1920, h / 1080);
      // the form sits a little left of centre so the plaster wall on its right carries the text; never past the cover edges
      const ox = clamp(0.4 * w - FORM_X * s, w - 1920 * s, 0);
      return { s, ox, oy: (h - 1080 * s) * 0.5 };
    }
    // phone: the whole form, finial to hem, in the top part of the screen; the text sits on the floor below it
    const top = Math.round(h * 0.075);
    const s = Math.min(w / 760, (h * 0.58) / 1080);
    return { s, ox: w / 2 - FORM_X * s, oy: top };
  }

  // ---------- loading ----------
  const ready = (im) => im && im.complete && im.naturalWidth > 0;
  function set(k) {
    atlases[kd] = atlases[kd] || {};
    if (!atlases[kd][k]) atlases[kd][k] = new Array(ATL).fill(null);
    return atlases[kd][k];
  }
  function loadClip(k, onEach, upto) {
    const arr = set(k), kind = kd, END = upto || ATL;
    return new Promise((res) => {
      let next = 0, left = END, active = 0;
      const pump = () => {
        while (active < 4 && next < END) {
          const a = next++;
          if (ready(arr[a])) { left--; onEach && onEach(END - left); continue; }
          const im = new Image(); im.decoding = "async"; active++;
          const url = `film/k${k}/${kind}/${String(a).padStart(2, "0")}.webp`;
          let tries = 0;
          const done = () => { active--; left--; arr[a] = im; onEach && onEach(END - left); dirty = true; if (left <= 0) res(); else pump(); };
          im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(done); };
          // a CDN hiccup (503) gets two more tries; meanwhile the engine shows the nearest loaded frame
          im.onerror = () => { if (++tries <= 2) setTimeout(() => { im.src = url + "?r=" + tries; }, 600 * tries); else done(); };
          im.src = url;
        }
        if (left <= 0) res();
      };
      pump();
    });
  }
  function stillUrl(h) {
    if (kd === "m") return `img/a${h}-m.webp`;
    const px = 1920 * V.s * (window.devicePixelRatio || 1);
    return `img/a${h}-${px > 1500 ? 3840 : 1920}.webp`;   // the 4K master whenever the screen shows more than ~1500 px of it
  }
  function loadStill(url, urgent) {
    if (stills[url]) return stills[url].p;
    const im = new Image(); im.decoding = "async"; if (urgent) im.fetchPriority = "high";
    im.p = new Promise((res) => {
      im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { dirty = true; res(im); }); };
      im.onerror = () => { setTimeout(() => { if (stills[url] === im) delete stills[url]; }, 800); res(null); };
    });
    im.src = url; stills[url] = im;
    return im.p;
  }

  let loadGen = 0;
  async function preload() {
    const gen = ++loadGen;
    loader.classList.remove("done");
    // the counter covers the opening of clip 1 (frames 0-47); the rest keeps loading while the visitor reads hold 1
    const FIRST = 6;
    await loadClip(1, (n) => { const p = Math.min(100, Math.round((n / FIRST) * 100)); ldN.textContent = p; ldBar.style.transform = `scaleX(${p / 100})`; }, FIRST);
    if (gen !== loadGen) return;
    loader.classList.add("done");
    loop(2);
    // then in the order the visitor meets them: each hold's 4K still before the clip that leaves it
    await Promise.all([loadStill(stillUrl(1)), loadStill(stillUrl(2))]);
    await loadClip(1);
    for (const [h, k] of [[3, 2], [4, 3]]) { if (gen !== loadGen) return; await loadStill(stillUrl(h)); loop(h); await loadClip(k); }
  }

  // ---------- painting ----------
  // source descriptor: image, sub-rect in image pixels, and where that rect sits in 1920 units
  function frameSrc(k, i) {
    const arr = atlases[kd] && atlases[kd][k];
    if (!arr) return null;
    // nearest loaded frame (a dropped atlas never leaves the canvas blank)
    for (let d = 0; d < N; d++) {
      for (const j of d ? [i - d, i + d] : [i]) {
        if (j < 0 || j > LAST) continue;
        const im = arr[Math.floor(j / PER)];
        if (ready(im)) {
          const fw = kd === "m" ? 1240 : 1920, q = j % PER;
          return { im, sx: (q % 2) * fw, sy: Math.floor(q / 2) * 1080, sw: fw, sh: 1080, x0: kd === "m" ? 340 : 0, u: 1, key: `k${k}/${j}/${kd}` };
        }
      }
    }
    return null;
  }
  function stillSrc(url, im) {
    const u = url.includes("-3840") || url.includes("-m.webp") ? 2 : 1;
    return { im, sx: 0, sy: 0, sw: im.naturalWidth, sh: im.naturalHeight, x0: url.includes("-m.webp") ? 340 : 0, u, key: url };
  }

  function paint(ctx, src, w, h, scale) {
    const v = { s: V.s * scale, ox: V.ox * scale, oy: V.oy * scale };
    const dx = src.x0 * v.s + v.ox, dy = v.oy, dw = (src.sw / src.u) * v.s, dh = (src.sh / src.u) * v.s;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const gapT = dy > 0.5, gapB = dy + dh < h - 0.5, gapL = dx > 0.5, gapR = dx + dw < w - 0.5;
    if (gapT || gapB || gapL || gapR) {
      ctx.fillStyle = "#F3EDE3"; ctx.fillRect(0, 0, w, h);
      const e = edges(src), x2 = dx + dw, y2 = dy + dh;
      // the frame's own edge colours, averaged into 32-sample strips (no streaks), continue past the photo
      if (gapT) ctx.drawImage(e.t, dx, 0, dw, dy + 2);
      if (gapL) ctx.drawImage(e.l, 0, dy, dx + 2, dh);
      if (gapR) ctx.drawImage(e.r, x2 - 2, dy, w - x2 + 2, dh);
      ctx.drawImage(src.im, src.sx, src.sy, src.sw, src.sh, dx, dy, dw, dh);
      // short feather of the wall strip into the photo's top edge
      const steps = 16, FT = Math.min(60, dh * 0.06);
      for (let k = 0; k < steps && gapT; k++) {
        ctx.globalAlpha = Math.pow(1 - (k + 0.5) / steps, 1.6);
        ctx.drawImage(e.t, dx, dy + (k * FT) / steps, dw, FT / steps + 0.6);
      }
      ctx.globalAlpha = 1;
      // below the hem: one plain floor colour (the silk is left out of the average), melting into the ivory page.
      // Lighter toward the edge, never darker; no stretched strip, so the train never smears into the band.
      if (gapB) {
        const f = FLOOR || (FLOOR = e.floor), g = ctx.createLinearGradient(0, y2, 0, h);
        g.addColorStop(0, `rgb(${f})`); g.addColorStop(0.18, `rgb(${f})`); g.addColorStop(0.62, "rgb(243,237,227)"); g.addColorStop(1, "rgb(243,237,227)");
        ctx.fillStyle = g; ctx.fillRect(0, y2 - 0.5, w, h - y2 + 0.5);
      }
      if (gapT && dy > 8) {
        const g = ctx.createLinearGradient(0, 0, 0, dy);
        g.addColorStop(0, "rgba(243,237,227,1)"); g.addColorStop(1, "rgba(243,237,227,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, dy);
      }
      return;
    }
    ctx.drawImage(src.im, src.sx, src.sy, src.sw, src.sh, dx, dy, dw, dh);
  }
  const edgeCache = new Map();
  let FLOOR = "";   // one floor colour for the whole film, so the band never flickers between frames
  function edges(src) {
    const id = src.key;
    if (edgeCache.has(id)) return edgeCache.get(id);
    const bw = Math.max(2, Math.round(src.sh * 0.012));
    const mk = (cw, chh, x, y, ww, hh) => {
      const c = document.createElement("canvas"); c.width = cw; c.height = chh;
      const g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(src.im, src.sx + x, src.sy + y, ww, hh, 0, 0, cw, chh); return c;
    };
    const e = { t: mk(32, 1, 0, 0, src.sw, bw), b: mk(32, 1, 0, src.sh - bw, src.sw, bw), l: mk(1, 32, 0, 0, bw, src.sh), r: mk(1, 32, src.sw - bw, 0, bw, src.sh) };
    // floor colour: median of the bottom-edge samples that are not silk (green) or shadow
    try {
      const d = e.b.getContext("2d").getImageData(0, 0, 32, 1).data, R = [], G = [], B = [];
      for (let i = 0; i < 32; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; if (g <= r && r + g + b > 300) { R.push(r); G.push(g); B.push(b); } }
      const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
      e.floor = R.length ? `${med(R)},${med(G)},${med(B)}` : "214,190,160";
    } catch (err) { e.floor = "214,190,160"; }
    if (edgeCache.size > 40) edgeCache.clear();
    edgeCache.set(id, e);
    return e;
  }

  function resize() {
    W = stage.clientWidth; Ht = stage.clientHeight;
    buildSegs();
    V = computeView(W, Ht);
    // phone frames are a 1240-unit native crop; wider portrait screens (tablets) use the full frames
    const prev = kd;
    kd = portrait && W / V.s <= 1236 ? "m" : "d";
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    sdpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(W * dpr); cv.height = Math.round(Ht * dpr);
    sv.width = Math.round(W * sdpr); sv.height = Math.round(Ht * sdpr);
    lv.width = Math.round(W * dpr); lv.height = Math.round(Ht * dpr);
    drawn = ""; stillDrawn = ""; last = {}; dirty = true;
    film.dataset.layout = portrait ? "portrait" : "landscape";
    layoutText();
    return prev !== kd;
  }

  // the headline column: on the plaster wall right of the gown (both directions: the window light on the left stays clear)
  function layoutText() {
    if (portrait) {
      const imgBottom = V.oy + 1080 * V.s;
      stexts.style.cssText = `--top:${Math.round(imgBottom + 14)}px`;
      wash.style.cssText = "";
      document.getElementById("steps").style.bottom = "";
      fitHeadlines();
      return;
    }
    const pad = Math.max(32, W * 0.035);
    const left = Math.max(GOWN_R * V.s + V.ox + W * 0.03, W * 0.5);
    const width = Math.min(W - pad - left, 760);
    stexts.style.cssText = `--left:${Math.round(left)}px;--width:${Math.round(width)}px`;
    wash.style.cssText = `--left:${Math.round(left - 60)}px;--width:${Math.round(width + 120)}px`;
    // the step row sits low on the left, just above the widest part of the train (which spreads to x 600 below y 950)
    const steps = document.getElementById("steps");
    steps.style.bottom = Math.max(26, Math.round(Ht - (945 * V.s + V.oy))) + "px";
    steps.style.setProperty("--maxw", Math.max(220, Math.round(745 * V.s + V.ox - 40)) + "px");
    fitHeadlines();
  }
  // a long word (Russian) never runs past the column: shrink that headline, never below the 42px floor
  function fitHeadlines() {
    stexts.querySelectorAll(".sh").forEach((el) => {
      el.style.fontSize = "";
      let fs = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && fs > 42) { fs -= 2; el.style.fontSize = fs + "px"; }
    });
  }

  // ---------- state ----------
  function progress() {
    const r = film.getBoundingClientRect();
    const scrollable = film.offsetHeight - stage.clientHeight;
    return clamp(-r.top / Math.max(1, scrollable), 0, 1) * total;
  }
  function stateAt(p) {
    let g = segs[segs.length - 1];
    for (const s of segs) { if (p < s.start + s.len) { g = s; break; } }
    const t = clamp((p - g.start) / g.len, 0, 1);
    const st = { hold: 0, k: 1, i: 0, active: 1 };
    if (g.t === "hold") { st.hold = g.h; [st.k, st.i] = HOLDFRAME[g.h]; st.active = g.h; }
    else { st.k = g.k; st.i = Math.round(smooth(t) * LAST); st.active = t < 0.5 ? g.k : g.k + 1; }
    return st;
  }

  let dirty = true, lastP = -1, pd = -1, lastT = 0, playing = null;
  function frame(now) {
    if (!running) return;
    // glide: the shown position eases toward the scroll position over ~0.1 s, so a wheel notch plays as motion
    const target = progress(), dt = Math.min(64, now - (lastT || now)); lastT = now;
    if (pd < 0 || Math.abs(target - pd) < 0.02) pd = target; else pd += (target - pd) * (1 - Math.exp(-dt / 110));
    if (pd !== lastP || dirty || playing) { lastP = pd; update(stateAt(pd)); dirty = false; }
    requestAnimationFrame(frame);
  }

  function update(st) {
    const src = frameSrc(st.k, st.i);
    if (src && drawn !== src.key) {
      paint(cx, src, cv.width, cv.height, dpr);
      drawn = src.key; poster.classList.add("gone");
    }
    // living loop at the holds: starts on the clip's end frame and crossfades in over it; the still covers until it can play
    const v = st.hold ? loop(st.hold) : null;
    if (playing && playing !== v) { playing.pause(); playing = null; }
    if (v && v.paused) { if (playing !== v) { v.go = false; try { v.currentTime = 0; } catch (e) {} } const pr = v.play(); if (pr) pr.catch(() => {}); }
    if (v) playing = v;
    // live once the loop has really started; it stays live through the loop's wrap to 0 (no blink at the seam)
    if (v && !v.paused && v.currentTime > 0) v.go = true;
    const live = liveOk(v) && !!v.go;
    if (live) {
      paint(lx, { im: v, sx: 0, sy: 0, sw: v.videoWidth, sh: v.videoHeight, x0: kd === "m" ? 340 : 0, u: kd === "m" ? v.videoWidth / 1240 : v.videoWidth / 1920, key: "lv" + kd + st.hold }, lv.width, lv.height, dpr);
      poster.classList.add("gone");
    }
    lv.classList.toggle("on", live);
    // 4K still at the holds until the loop plays: crossfades in over the matching clip frame (the clips' end frames equal the stills)
    if (st.hold && !live) {
      const url = stillUrl(st.hold), im = stills[url];
      if (!ready(im)) { if (loadGen) loadStill(url, true); }   // stills wait for the page's load event (the poster covers hold 1)
      else if (stillDrawn !== url) { paint(sx, stillSrc(url, im), sv.width, sv.height, sdpr); stillDrawn = url; }
      sv.classList.toggle("on", stillDrawn === url);
    } else if (!st.hold) sv.classList.remove("on");

    if (last.hold !== st.hold) {
      stexts.querySelectorAll(".stext").forEach((el) => el.classList.toggle("on", +el.dataset.h === st.hold));
      wash.classList.toggle("on", st.hold > 0);
    }
    if (last.active !== st.active) {
      document.querySelectorAll("#steps button").forEach((b) => {
        const on = +b.dataset.h === st.active;
        b.classList.toggle("on", on);
        if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
    }
    last = st;
  }

  function goHold(h) {
    const g = segs.find((s) => s.t === "hold" && s.h === h);
    const scrollable = film.offsetHeight - stage.clientHeight;
    const top = film.getBoundingClientRect().top + window.scrollY + ((g.start + g.len * 0.5) / total) * scrollable;
    window.scrollTo({ top, behavior: "smooth" });
  }

  let rz = 0;
  function onResize() { clearTimeout(rz); rz = setTimeout(() => { if (resize()) preload(); }, 120); }

  function start() {
    if (H.dataset.motion === "off") return;
    if (!inited) {
      inited = true;
      document.querySelectorAll("#steps button").forEach((b) => (b.onclick = () => goHold(+b.dataset.h)));
      resize();
      loop(1);   // the hero is already moving the moment the page opens
      // frames start after the page's load event, so they never hold back first paint, the poster or onload
      if (document.readyState === "complete") preload(); else window.addEventListener("load", () => preload(), { once: true });
      window.addEventListener("resize", onResize);
    }
    if (!running) { running = true; dirty = true; requestAnimationFrame(frame); }
  }
  function stop() { running = false; if (playing) { playing.pause(); playing = null; } }

  window.ElaraFilm = { start, stop, goHold, get segs() { return segs; }, get total() { return total; }, get view() { return V; }, stateAt,
    get loaded() { const a = atlases[kd] || {}; return [1, 2, 3].map((k) => (a[k] || []).filter(ready).length); } };
})();
