// MAISON ELARA page behaviour: language, header, motion control, looks (elara.looks with the data.js fallback), fitting form.
(function () {
  const $ = (id) => document.getElementById(id);
  const H = document.documentElement;
  const I = window.I18N, t = I.t, lang = I.lang;
  const DB = window.DB;
  const isPlaceholder = (e) => !e || /example\.|placeholder|הדוגמה|примерн|المثال/i.test(e);
  const L = (o) => (o && (o[lang] || o.en)) || "";

  I.apply();

  // ---------- language selects ----------
  ["langSel", "langSel2"].forEach((id) => {
    const s = $(id); if (!s) return;
    s.value = lang;
    s.addEventListener("change", () => I.set(s.value));
  });

  // ---------- header: transparent ivory over the film, then ivory at 90% with blur ----------
  const hdr = $("hdr"), film = document.querySelector(".film");
  function hdrState() {
    const solid = H.dataset.motion === "off" ? window.scrollY > 8 : film.getBoundingClientRect().bottom <= 72;
    hdr.classList.toggle("solid", solid);
  }
  window.addEventListener("scroll", hdrState, { passive: true });
  hdrState();
  const burger = $("burger"), nav = $("nav");
  function menu(open) {
    burger.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-label", t(open ? "close" : "menu"));
  }
  burger.addEventListener("click", () => menu(burger.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion control ----------
  const mBtn = $("motionBtn");
  function motion(m, save) {
    H.dataset.motion = m;
    if (save) { try { localStorage.setItem("siteMotion", m); } catch (e) {} }
    mBtn.textContent = t(m === "on" ? "motion_on" : "motion_off");
    mBtn.setAttribute("aria-pressed", String(m === "on"));
    document.dispatchEvent(new Event("motionchange"));
    window.ElaraBook.mode();
    hdrState();
  }
  mBtn.addEventListener("click", () => motion(H.dataset.motion === "on" ? "off" : "on", true));

  // ---------- the film chapters (plain videos, vid.js plays them): the step row follows the chapter in view and jumps to each ----------
  (function () {
    const steps = $("steps"), btns = [...steps.querySelectorAll("button")];
    btns.forEach((b) => (b.onclick = () => $("ch" + b.dataset.h).scrollIntoView({ behavior: H.dataset.motion === "off" ? "auto" : "smooth", block: "start" })));
    new IntersectionObserver((es) => es.forEach((e) => steps.classList.toggle("on", e.isIntersecting)), { rootMargin: "-50% 0px -40% 0px" }).observe(film);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      btns.forEach((b) => { const on = b.dataset.h === e.target.dataset.h; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    }), { rootMargin: "-45% 0px -45% 0px" });
    film.querySelectorAll(".hold").forEach((h) => io.observe(h));
  })();

  // ---------- looks ----------
  const fLook = $("fLook");
  function fillLookSelect(looks) {
    const keep = fLook.value;
    fLook.innerHTML = "";
    const any = document.createElement("option"); any.value = ""; any.textContent = t("f_look_any"); fLook.appendChild(any);
    looks.forEach((lk) => { const o = document.createElement("option"); o.value = lk.slug; o.textContent = L(lk.name); fLook.appendChild(o); });
    if ([...fLook.options].some((o) => o.value === keep)) fLook.value = keep;
  }
  function useLooks(list) { window.ElaraBook.render(list); fillLookSelect(list); }
  useLooks(window.LOOKS);
  motion(H.dataset.motion, false);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => window.dispatchEvent(new Event("resize")));

  async function loadLooks() {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(`${DB.url}/rest/v1/looks?select=slug,name,fabric,notes,price_from,image,sort,available&available=eq.true&order=sort.asc`, {
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema }, signal: ctl.signal,
      });
      clearTimeout(to);
      if (!r.ok) return;
      const rows = await r.json();
      if (Array.isArray(rows) && rows.length) {
        useLooks(rows.map((x) => ({ ...x, price_from: +x.price_from, notes: x.notes || {}, image: x.image || "a4" })));
      }
    } catch (e) { /* keep the data.js fallback */ }
  }
  loadLooks();

  // ---------- preferred month: the next 12 months in the page language ----------
  const fMonth = $("fMonth");
  (function () {
    const any = document.createElement("option"); any.value = ""; any.textContent = t("f_month_any"); fMonth.appendChild(any);
    const loc = { he: "he-IL", en: "en-GB", ru: "ru-RU", ar: "ar-EG-u-nu-latn" }[lang];
    const fm = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric" });
    const d = new Date(); d.setDate(1);
    for (let i = 1; i <= 12; i++) {
      const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
      const o = document.createElement("option");
      o.value = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
      o.textContent = fm.format(m);
      fMonth.appendChild(o);
    }
  })();

  // ---------- fitting form: insert into elara.fittings (anon insert-only) ----------
  const form = $("fForm"), out = $("fOut"), send = $("fSend");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    out.textContent = ""; out.classList.remove("err");
    let bad = null;
    ["fName", "fEmail", "fConsent"].forEach((id) => {
      const el = $(id), ok = el.checkValidity();
      el.setAttribute("aria-invalid", String(!ok));
      if (!ok && !bad) bad = el;
    });
    if (bad) { bad.reportValidity(); bad.focus(); return; }
    send.disabled = true; send.textContent = t("f_sending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/fittings`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Type": "application/json", "Content-Profile": DB.schema, Prefer: "return=minimal" },
        body: JSON.stringify({
          name: $("fName").value.trim().slice(0, 120), email: $("fEmail").value.trim().slice(0, 200),
          look: fLook.value || null, month: fMonth.value || null, note: $("fNote").value.trim().slice(0, 2000), consent: true, lang,
        }),
      });
      if (!r.ok) throw new Error(String(r.status));
      form.reset();
      out.textContent = t("f_ok");
    } catch (err) {
      out.textContent = t("f_err"); out.classList.add("err");
    } finally { send.disabled = false; send.textContent = t("f_send"); }
  });

  window.ELARA_CONTACT = isPlaceholder(window.BRAND.email) ? "" : window.BRAND.email;
})();
