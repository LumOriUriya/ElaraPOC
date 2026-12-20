// MAISON ELARA lookbook: a flat 2D book. Each leaf is one paper page with a front face (the look's text) and a back face
// (the next look's photo). Scrolling the pinned section turns the leaves over the gutter with rotateY(0 -> -180deg)
// (mirrored in RTL); buttons and the arrow keys move to the next resting spread. Phones get a swipe carousel instead.
(function () {
  const $ = (id) => document.getElementById(id);
  const H = document.documentElement;
  const I = window.I18N, t = I.t, lang = I.lang;
  const sec = $("lookbook"), bookEl = $("book"), spreadEl = $("spread"), count = $("bookCount"), prevB = $("bookPrev"), nextB = $("bookNext");
  const car = $("carousel"), cPrev = $("carPrev"), cNext = $("carNext"), cCount = $("carCount");
  const HOLD = 0.7;                      // resting length of each spread, relative to one turn
  const smooth = (x) => x * x * (3 - 2 * x);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rtl = H.dir === "rtl";
  let looks = [], leaves = [], base = {}, cur = 0, carCur = 0, rafOn = false, manual = null;

  const L = (o) => (o && (o[lang] || o.en)) || "";
  const fmt = (n) => "₪" + Number(n).toLocaleString(lang === "ar" ? "en-US" : lang === "he" ? "he-IL" : lang === "ru" ? "ru-RU" : "en-US");
  const imgSet = (img) => {
    if (/^https?:/.test(img)) return { src: img, srcset: "" };
    return { src: `img/${img}-page-s.webp`, srcset: `img/${img}-page-s.webp 864w, img/${img}-page.webp 1728w` };
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function photoHTML(lk, sizes, eager) {
    const s = imgSet(lk.image);
    // book pages: the source is attached when the lookbook comes near (lazy loading does not fire inside 3D-transformed pages);
    // carousel slides: native lazy loading (they are display:none on desktop, so they never load there)
    const attrs = `src="${s.src}"${s.srcset ? ` srcset="${s.srcset}" sizes="${sizes}"` : ""}`;
    return `<figure class="pg-photo"><img ${eager ? attrs.replace(/(src|srcset)=/g, "data-$1=") : attrs} width="1728" height="2160" alt="${esc(L(lk.name))}"${eager ? "" : ' loading="lazy"'} decoding="async" /></figure>`;
  }
  function textHTML(lk, i, n, hTag) {
    const notes = (lk.notes && (lk.notes[lang] || lk.notes.en)) || [];
    return `<div class="pg-text">
        <p class="pg-no"><bdi>${t("counter", { n: i + 1, t: n })}</bdi></p>
        <${hTag} class="pg-name">${esc(L(lk.name))}</${hTag}>
        <p class="pg-fabric"><span>${t("fabricLabel")}</span> ${esc(L(lk.fabric))}</p>
        <ul class="pg-notes">${notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="pg-price"><bdi>${esc(t("made", { price: fmt(lk.price_from) }))}</bdi></p>
        ${lk.available === false ? `<p class="pg-off">${t("unavailable")}</p>` : `<a class="pg-cta" href="#fitting" data-slug="${esc(lk.slug)}">${t("book_cta")}</a>`}
      </div>`;
  }

  // ---------- desktop book ----------
  function renderBook() {
    const n = looks.length;
    const sz = "(min-width: 1600px) 900px, 50vw";
    let html = `<div class="page base-l" data-role="img0">${photoHTML(looks[0], sz, true)}</div>`;
    html += `<div class="page base-r" data-role="txt${n - 1}">${textHTML(looks[n - 1], n - 1, n, "h3")}</div>`;
    for (let i = 0; i < n - 1; i++) {
      html += `<div class="leaf" data-i="${i}"><div class="face front">${textHTML(looks[i], i, n, "h3")}<i class="curl"></i></div>` +
        `<div class="face back">${photoHTML(looks[i + 1], sz, true)}<i class="curl"></i></div></div>`;
    }
    spreadEl.innerHTML = html;
    leaves = [...spreadEl.querySelectorAll(".leaf")];
    base = { l: spreadEl.querySelector(".base-l"), r: spreadEl.querySelector(".base-r") };
    spreadEl.querySelectorAll(".pg-cta").forEach(cta);
    if (near) attachBookImages();
    applyPos(posFromScroll(), true);
  }
  let near = false;
  function attachBookImages() {
    spreadEl.querySelectorAll("img[data-src]").forEach((im) => {
      if (im.dataset.srcset) { im.srcset = im.dataset.srcset; im.removeAttribute("data-srcset"); }
      im.src = im.dataset.src; im.removeAttribute("data-src");
    });
  }
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near = true; attachBookImages(); } }, { rootMargin: "150% 0px" }).observe(sec);

  function pinned() { return sec.classList.contains("pin") && H.dataset.motion !== "off"; }
  function totalLen() { return looks.length * HOLD + (looks.length - 1); }
  // book position from the page scroll: 0 = first spread ... n-1 = last spread, fractions = mid-turn
  function posFromScroll() {
    if (!pinned()) return manual ?? cur;
    const r = sec.getBoundingClientRect();
    const sc = sec.offsetHeight - window.innerHeight;
    const p = clamp(-r.top / Math.max(1, sc), 0, 1) * totalLen();
    const k = Math.floor(p / (HOLD + 1));
    const into = p - k * (HOLD + 1);
    if (k >= looks.length - 1) return looks.length - 1;
    return into <= HOLD ? k : k + smooth((into - HOLD) / 1);
  }
  function scrollForSpread(s) {
    const sc = sec.offsetHeight - window.innerHeight;
    const p = s * (HOLD + 1) + HOLD * 0.5;
    return sec.getBoundingClientRect().top + window.scrollY + (p / totalLen()) * sc;
  }

  let lastPos = -1;
  function applyPos(pos, force) {
    if (!base.l || !base.r) return; // the book is not built yet (looks still loading)
    if (!force && Math.abs(pos - lastPos) < 1e-4) return;
    lastPos = pos;
    const n = looks.length;
    leaves.forEach((lf, i) => {
      const r = clamp(pos - i, 0, 1);
      lf.style.setProperty("--r", r.toFixed(4));
      lf.style.transform = `rotateY(${(rtl ? 180 : -180) * r}deg)`;
      lf.style.zIndex = r <= 0 ? 10 + (n - i) : r >= 1 ? 10 + i : 60;
      lf.classList.toggle("moving", r > 0 && r < 1);
    });
    // the page under the turning leaf catches its shadow (on paper only)
    const turning = pos % 1 > 0 && pos % 1 < 1 ? Math.floor(pos) : -1;
    spreadEl.style.setProperty("--lift", turning >= 0 ? Math.sin(Math.PI * (pos % 1)).toFixed(3) : "0");
    const s = Math.round(pos);
    // only the two faces that face the reader are reachable by keyboard and screen readers
    const left = s === 0 || !leaves[s - 1] ? base.l : leaves[s - 1].querySelector(".back");
    const right = s === n - 1 || !leaves[s] ? base.r : leaves[s].querySelector(".front");
    [base.l, base.r, ...spreadEl.querySelectorAll(".face")].forEach((el) => {
      const vis = el === left || el === right;
      el.inert = !vis;
      if (vis) el.removeAttribute("aria-hidden"); else el.setAttribute("aria-hidden", "true");
    });
    if (s !== cur || force) {
      cur = s;
      count.textContent = t("counter", { n: s + 1, t: n });
      prevB.disabled = s === 0; nextB.disabled = s === n - 1;
    }
  }

  function go(d) {
    const n = looks.length, target = clamp(cur + d, 0, n - 1);
    if (target === cur) return;
    if (pinned()) window.scrollTo({ top: scrollForSpread(target), behavior: H.dataset.motion === "off" ? "auto" : "smooth" });
    else { manual = target; applyPos(target, true); }
  }
  prevB.addEventListener("click", () => go(-1));
  nextB.addEventListener("click", () => go(1));
  bookEl.addEventListener("keydown", (e) => {
    const nextKey = rtl ? "ArrowLeft" : "ArrowRight", prevKey = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === nextKey || e.key === "PageDown") { e.preventDefault(); go(1); }
    else if (e.key === prevKey || e.key === "PageUp") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); go(-cur); }
    else if (e.key === "End") { e.preventDefault(); go(looks.length - 1 - cur); }
  });

  function loop() {
    if (!rafOn) return;
    if (pinned()) applyPos(posFromScroll());
    requestAnimationFrame(loop);
  }

  // ---------- phone carousel ----------
  function renderCarousel() {
    const n = looks.length;
    car.innerHTML = looks.map((lk, i) => `<div class="slide" role="group" aria-roledescription="slide" aria-label="${esc(t("counter", { n: i + 1, t: n }))}">
        <div class="slide-paper">${photoHTML(lk, "92vw")}${textHTML(lk, i, n, "h3")}</div></div>`).join("");
    car.querySelectorAll(".pg-cta").forEach(cta);
    carShow(0);
  }
  function carShow(i) {
    carCur = i;
    const n = looks.length;
    cCount.textContent = t("counter", { n: i + 1, t: n });
    cPrev.disabled = i === 0; cNext.disabled = i === n - 1;
    [...car.children].forEach((li, j) => { li.inert = false; li.toggleAttribute("data-on", j === i); });
  }
  let cst = 0;
  car.addEventListener("scroll", () => {
    clearTimeout(cst);
    cst = setTimeout(() => {
      const w = car.clientWidth, i = clamp(Math.round(Math.abs(car.scrollLeft) / w), 0, looks.length - 1);
      if (i !== carCur) carShow(i);
    }, 60);
  }, { passive: true });
  const carGo = (d) => {
    const i = clamp(carCur + d, 0, looks.length - 1);
    car.scrollTo({ left: (rtl ? -1 : 1) * i * car.clientWidth, behavior: H.dataset.motion === "off" ? "auto" : "smooth" });
    carShow(i);
  };
  cPrev.addEventListener("click", () => carGo(-1));
  cNext.addEventListener("click", () => carGo(1));
  car.addEventListener("keydown", (e) => {
    const nextKey = rtl ? "ArrowLeft" : "ArrowRight", prevKey = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === nextKey) { e.preventDefault(); carGo(1); } else if (e.key === prevKey) { e.preventDefault(); carGo(-1); }
  });

  // "Book a fitting for this look" fills the form's select
  function cta(a) {
    a.addEventListener("click", () => {
      const sel = $("fLook");
      if (sel) { sel.value = a.dataset.slug; sel.dispatchEvent(new Event("change")); }
    });
  }

  function mode() {
    const phone = window.matchMedia("(max-width: 760px)").matches;
    sec.classList.toggle("pin", !phone && H.dataset.motion !== "off");
    sec.classList.toggle("phone", phone);
    applyPos(posFromScroll(), true);
  }

  function render(list) {
    looks = list.slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    if (!looks.length) return;
    renderBook(); renderCarousel();
    mode();
    if (!rafOn) { rafOn = true; requestAnimationFrame(loop); }
  }
  window.addEventListener("resize", mode);

  window.ElaraBook = { render, mode, go, get cur() { return cur; }, get looks() { return looks; }, scrollForSpread, posFromScroll };
})();
