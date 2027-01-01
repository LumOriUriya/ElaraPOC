// MAISON ELARA admin: Google sign-in (LumGateUriya or LumOriUriya only), looks (elara.looks, photo upload to the "elara" bucket),
// fitting requests (read only), site settings (contact email).
(function () {
  const ADMIN_EMAIL = "lumgateuriya@gmail.com";
  const ADMINS = [ADMIN_EMAIL, "lumoriuriya@gmail.com"];
  const SCHEMA = window.DB.schema, BUCKET = "elara";
  const sb = window.supabase.createClient(window.DB.url, window.DB.key);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ils = (n) => "₪" + Number(n).toLocaleString("he-IL");
  const L = ["he", "en", "ru", "ar"];
  const looks = () => sb.schema(SCHEMA).from("looks");
  const imgUrl = (img) => (!img ? "" : /^https?:/.test(img) ? img : `img/${img}-page-s.webp`);
  let rows = [], editing = null, newFile = null;

  function toast(t) {
    const el = $("toast"); el.textContent = t; el.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  // ---------- auth ----------
  async function route() {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user?.email?.toLowerCase();
    if (email && !ADMINS.includes(email)) {
      await sb.auth.signOut();
      $("loginMsg").textContent = `${email} לא מורשה לניהול האתר.`;
      return route();
    }
    $("loginView").hidden = !!email;
    $("appView").hidden = !email;
    if (email) load();
  }
  $("googleBtn").onclick = async () => {
    $("loginMsg").textContent = "";
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: location.origin + location.pathname, queryParams: { login_hint: ADMIN_EMAIL, prompt: "select_account" } },
    });
    if (error) $("loginMsg").textContent = error.message;
  };
  $("logoutBtn").onclick = async () => { await sb.auth.signOut(); route(); };

  // ---------- tabs ----------
  document.querySelector(".tabs").onclick = (e) => {
    const b = e.target.closest("[data-tab]"); if (!b) return;
    document.querySelectorAll(".tabs [data-tab]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
    $("looksTab").hidden = b.dataset.tab !== "looks";
    $("fitTab").hidden = b.dataset.tab !== "fit";
    if (b.dataset.tab === "fit") loadFit(); else load();
  };

  // ---------- looks ----------
  async function load() {
    $("list").innerHTML = `<p class="empty">טוען…</p>`;
    const { data, error } = await looks().select("*").order("sort");
    if (error) { $("list").innerHTML = `<p class="empty">שגיאה בטעינה: ${esc(error.message)}. צריך להריץ את supabase/setup.sql ולהוסיף את elara ל־Exposed schemas.</p>`; return; }
    rows = data;
    $("countLine").textContent = `${rows.length} מראות, ${rows.filter((r) => r.available).length} מוצגים באתר`;
    $("listStatus").textContent = $("countLine").textContent;
    $("list").innerHTML = !rows.length ? `<p class="empty">אין עדיין מראות. לחצו על "מראה חדש".</p>` : rows.map((r) => `
      <button type="button" class="item${r.available ? "" : " is-off"}" data-id="${r.id}" aria-label="עריכת ${esc(r.name?.he || r.slug)}">
        <span class="item-media"><img src="${esc(imgUrl(r.image))}" alt="" loading="lazy" /><span class="pill ${r.available ? "on" : "off"}">${r.available ? "מוצג" : "מוסתר"}</span></span>
        <span class="item-body">
          <b>${esc(r.name?.he || r.slug)}</b>
          <small dir="ltr">${esc(r.name?.en || "")}</small>
          <span class="price">${ils(r.price_from)}</span>
        </span>
      </button>`).join("");
  }
  $("list").onclick = (e) => { const it = e.target.closest(".item"); if (it) openEdit(rows.find((r) => r.id === +it.dataset.id)); };

  function openEdit(r) {
    editing = r || null; newFile = null; $("imgFile").value = "";
    $("editTitle").textContent = r ? "עריכת מראה" : "מראה חדש";
    const d = r || { slug: "", price_from: "", sort: (rows.at(-1)?.sort || 0) + 1, image: "", name: {}, fabric: {}, notes: {}, available: true };
    $("f_slug").value = d.slug; $("f_price").value = d.price_from; $("f_sort").value = d.sort ?? 0; $("f_image").value = d.image || "";
    L.forEach((l) => {
      $("f_name_" + l).value = d.name?.[l] || "";
      $("f_fabric_" + l).value = d.fabric?.[l] || "";
      $("f_notes_" + l).value = (d.notes?.[l] || []).join("\n");
    });
    $("f_available").checked = !!d.available;
    $("imgPrev").src = imgUrl(d.image);
    $("deleteBtn").hidden = !r; $("editMsg").textContent = "";
    $("editDlg").showModal();
  }
  $("imgFile").onchange = () => {
    newFile = $("imgFile").files[0] || null;
    if (newFile) $("imgPrev").src = URL.createObjectURL(newFile);
  };
  $("addBtn").onclick = () => openEdit(null);
  $("cancelBtn").onclick = () => $("editDlg").close();
  $("editForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("saveBtn"); btn.disabled = true; $("editMsg").textContent = "";
    try {
      const slug = $("f_slug").value.trim().toLowerCase();
      if (!/^[a-z0-9-]+$/.test(slug)) throw new Error("מזהה: אותיות באנגלית, ספרות ומקפים בלבד");
      let image = $("f_image").value.trim();
      if (newFile) {
        const ext = (newFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `looks/${slug}-${Date.now()}.${ext}`;
        const up = await sb.storage.from(BUCKET).upload(path, newFile, { upsert: false, contentType: newFile.type });
        if (up.error) throw up.error;
        image = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      }
      const name = {}, fabric = {}, notes = {};
      L.forEach((l) => {
        name[l] = $("f_name_" + l).value.trim();
        fabric[l] = $("f_fabric_" + l).value.trim();
        notes[l] = $("f_notes_" + l).value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 3);
      });
      const rec = {
        slug, price_from: Math.round(+$("f_price").value || 0), sort: Math.round(+$("f_sort").value || 0),
        image: image || "a4", name, fabric, notes, available: $("f_available").checked, updated_at: new Date().toISOString(),
      };
      const { error } = editing ? await looks().update(rec).eq("id", editing.id) : await looks().insert(rec);
      if (error) throw error;
      $("editDlg").close(); toast("נשמר, מופיע באתר"); load();
    } catch (err) { $("editMsg").textContent = err.message || String(err); }
    finally { btn.disabled = false; }
  };
  $("deleteBtn").onclick = async () => {
    if (!editing || !confirm(`למחוק את המראה "${editing.name?.he || editing.slug}"?`)) return;
    const { error } = await looks().delete().eq("id", editing.id);
    if (error) { $("editMsg").textContent = error.message; return; }
    $("editDlg").close(); toast("נמחק"); load();
  };

  // ---------- fitting requests (read only for the admin; anon can only insert) ----------
  async function loadFit() {
    $("fitList").innerHTML = `<p class="empty">טוען…</p>`;
    const { data, error } = await sb.schema(SCHEMA).from("fittings").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { $("fitList").innerHTML = `<p class="empty">שגיאה בטעינה: ${esc(error.message)}</p>`; return; }
    $("fitCount").textContent = `${data.length} בקשות`;
    $("fitList").innerHTML = !data.length ? `<p class="empty">עוד אין בקשות.</p>` : data.map((r) => `
      <article class="res-row">
        <p><b>${esc(r.name)}</b></p>
        <p dir="ltr"><a class="link" href="mailto:${esc(r.email)}">${esc(r.email)}</a></p>
        <p>${esc(r.look || "לא נבחר מראה")}${r.month ? `, <span dir="ltr">${esc(r.month)}</span>` : ""}</p>
        <p><time datetime="${esc(r.created_at)}">${new Date(r.created_at).toLocaleString("he-IL")}</time> <span class="muted">(${esc(r.lang || "")})</span></p>
        ${r.note ? `<p class="msg-t">${esc(r.note)}</p>` : ""}
      </article>`).join("");
  }

  // ---------- site settings ----------
  const settings = () => sb.schema(SCHEMA).from("settings");
  let sData = {};
  $("settingsBtn").onclick = async () => {
    $("setMsg").textContent = "טוען…";
    const { data, error } = await settings().select("data").eq("id", 1).maybeSingle();
    $("setMsg").textContent = error ? "טבלת ההגדרות עוד לא קיימת: צריך להריץ את supabase/setup.sql" : "";
    sData = data?.data || {};
    $("s_email").value = sData.email || "";
    $("setDlg").showModal();
  };
  $("setCancel").onclick = () => $("setDlg").close();
  $("setForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("setSave"); btn.disabled = true; $("setMsg").textContent = "";
    try {
      const d = { ...sData, email: $("s_email").value.trim() };
      const { error } = await settings().upsert({ id: 1, data: d, updated_at: new Date().toISOString() });
      if (error) throw error;
      $("setDlg").close(); toast("נשמר, מופיע באתר");
    } catch (err) { $("setMsg").textContent = err.message || String(err); }
    finally { btn.disabled = false; }
  };

  sb.auth.onAuthStateChange(() => {});
  route();
})();
