/* Record Istanbul — admin: şarkı düzenleme ve yeni şarkı ekleme paneli.
   sheet.js'ten sonra yüklenir (sheetHTML, transposeChord, transposeShape, parseKey, targetKeyAs… kullanır).
   Kayıt: token varsa songs.js (özel depo) + şifreli data.enc.js (açık site) GitHub API ile yazılır. RIAdmin.forceAdmin=true (prototip) → hiçbir yere yazmaz. */
(function () {
  const A = (window.RIAdmin = window.RIAdmin || {});
  const $ = (sel, r = document) => r.querySelector(sel);
  const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Admin mi? (gerçek sürümde: bu tarayıcıda GitHub token varsa) ---------- */
  A.isAdmin = () => { if (A.forceAdmin === true) return true; try { return !!localStorage.getItem("ri-gh-token"); } catch (e) { return false; } };

  /* ---------- Arşivden seçenek listeleri (makam, usul…) ---------- */
  function meta() {
    const m = { makam: new Set(), usul: new Set(), meter: new Set(), form: new Set(), tags: new Set(), lang: new Set(), region: new Set(), grouping: new Set(), ids: new Set(), titles: {} };
    for (const s of SONGS) {
      ["makam", "usul", "grouping"].forEach(f => s[f] && m[f].add(String(s[f]).trim()));
      [].concat(s.meter || []).forEach(x => m.meter.add(x));
      [].concat(s.form || []).forEach(x => m.form.add(x));
      [].concat(s.tags || []).forEach(x => m.tags.add(x));
      [].concat(s.region || []).forEach(x => m.region.add(x));
      versionsOf(s).forEach(v => v.lang && m.lang.add(v.lang));
      m.ids.add(s.id); m.titles[s.id] = s.title;
    }
    const X = window.RI_META || {}; // prototipte tüm arşivin listeleri buradan gelir
    for (const k of Object.keys(X)) { if (k === "titles") Object.assign(m.titles, X[k]); else X[k].forEach(v => m[k].add(v)); }
    const sorted = set => [...set].sort((a, b) => String(a).localeCompare(String(b), "tr"));
    const out = {}; for (const k of Object.keys(m)) out[k] = k === "titles" ? m[k] : sorted(m[k]); return out;
  }

  /* ---------- Kalıcı ton değiştirme (akor metni, şemalar, voicing) ---------- */
  const NOTE_RE = /^[A-G][#b♯♭]?$/;
  const norm = x => String(x).replace(/♯/g, "#").replace(/♭/g, "b");
  const mvNote = (n, k) => moveNote(norm(n), k.steps, k.semis, k.preferFlat);
  function trName(n, k) {
    return n.split("~").map(p => { const m = p.match(/^(\(?)(.*?)(\)?)$/); const c = norm(m[2]); return m[1] + (CH_RE.test(c) && /^[A-G]/.test(c) ? transposeChord(c, k) : m[2]) + m[3]; }).join("~");
  }
  function trTok(tok, k) {
    if (/^(\|\|:|:\|\||\|\||\|)?(\[\d\.?)?$/.test(tok) || /^<\d+\/\d+>$/.test(tok) || /^x(\d+|∞)$/i.test(tok)) return tok;
    const rm = tok.match(/^\{([^}]*)\}(.*)$/);
    if (rm) return "{" + rm[1].replace(/\S+/g, n => NOTE_RE.test(n) ? mvNote(n, k) : n) + "}" + rm[2].replace(/=([A-G][#b]?)(?=@|$)/, (x, n) => "=" + mvNote(n, k));
    const vm = tok.match(/^(.*?)(\[\d\.?)?$/), core = vm[1], vol = vm[2] || "";
    const at = core.indexOf("@"), beats = at < 0 ? "" : core.slice(at), nm = at < 0 ? core : core.slice(0, at);
    const eq = nm.indexOf("="), name = eq < 0 ? nm : nm.slice(0, eq);
    let note = eq < 0 ? "" : nm.slice(eq);
    if (/^=[A-G][#b♯♭]?$/.test(note)) note = "=" + mvNote(note.slice(1), k);
    return trName(name, k) + note + beats + vol;
  }
  function transposeChordText(text, k) {
    return String(text || "").split("\n").map(line => {
      const m = line.match(/^(\s*[^|\[\s:][^:|]*?:\s+)(.*)$/);
      const lab = m ? m[1] : "", rest = m ? m[2] : line;
      return lab + rest.replace(/\{[^}]*\}\S*|\S+/g, t => trTok(t, k));
    }).join("\n");
  }
  A.changeKey = function (song, newRoot) {
    const key = parseKey(song.key); if (!key.valid || !newRoot) return song;
    const k = targetKeyAs(key, newRoot); if (!k.semis && newRoot === key.root) return song;
    const s = JSON.parse(JSON.stringify(song));
    s.key = String(song.key).replace(/^\s*[A-G][#b♯♭]?/, newRoot);
    s.chords = transposeChordText(song.chords, k);
    [s, ...(s.versions || [])].forEach(v => ["lyrics", "latin"].forEach(f => { if (v[f]) v[f] = transposeLyrics(v[f], k); })); // söz üstü akorlar
    if (song.guitar) { s.guitar = {}; for (const [n, sh] of Object.entries(song.guitar)) s.guitar[transposeChord(norm(n), k)] = transposeShape(sh, k.semis); }
    if (song.voicing) { s.voicing = {}; for (const [n, v] of Object.entries(song.voicing)) s.voicing[transposeChord(norm(n), k)] = String(v).trim().split(/\s+/).map(x => NOTE_RE.test(x) ? mvNote(x, k) : x).join(" "); }
    return s;
  };

  /* ---------- songs.js bloğu (yalnız bu şarkının bloğu yazılır) ---------- */
  const ORDER = ["id", "title", "uiTitle", "credits", "latinTitle", "aka", "lang", "region", "tags", "key", "makam", "usul", "meter", "tuning", "capo", "form", "grouping", "rhythm", "showBeats", "refs", "guitar", "voicing", "chords", "lyrics", "latin", "tr", "versions", "related", "draft"];
  const LONG = ["refs", "chords", "lyrics", "latin", "tr"];
  const tick = s => "`" + String(s).replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";
  const keyName = k => /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
  function val(v, k, ind) {
    if (LONG.includes(k) && typeof v === "string") return tick(v);
    if (Array.isArray(v)) {
      if (v.length && typeof v[0] === "object") return "[\n" + v.map(o => ind + "  " + obj(o, ind + "  ")).join(",\n") + "\n" + ind + "]";
      return "[" + v.map(x => JSON.stringify(x)).join(", ") + "]";
    }
    if (v && typeof v === "object") {
      const quote = k === "guitar" || k === "voicing";
      return "{ " + Object.entries(v).map(([a, b]) => (quote ? JSON.stringify(a) : keyName(a)) + ": " + JSON.stringify(b)).join(", ") + " }";
    }
    return JSON.stringify(v);
  }
  function obj(o, ind) {
    const keys = Object.keys(o); // sıra finalSong'da belirlenir (mevcut şarkıda dosyadaki sıra korunur)
    return "{\n" + keys.map(k => ind + "  " + keyName(k) + ": " + val(o[k], k, ind + "  ")).join(",\n") + "\n" + ind + "}";
  }
  A.toBlock = s => "  " + obj(s, "  ");

  /* ---------- Yardımcılar ---------- */
  const TRMAP = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
  const slug = t => String(t || "").toLocaleLowerCase("tr").replace(/[çğıİöşüâîû]/g, c => TRMAP[c] || c).normalize("NFD").replace(/\p{M}/gu, "").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const lines = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean);
  const mapText = o => Object.entries(o || {}).map(([a, b]) => `${a} = ${b}`).join("\n");
  const textMap = t => { const o = {}; lines(t).forEach(l => { const m = l.match(/^(\S+)\s*[=:]\s*(.+)$/); if (m) o[m[1]] = m[2].trim(); }); return o; };
  const ROOTS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  function chordWarnings(text) {
    const bad = new Set();
    parseChordText(text).forEach(r => parseLine(r.line).forEach(it => (it.chords || []).forEach(c => {
      if (c.run) return;
      c.name.split("~").forEach(n => { if (n && !CH_RE.test(n) && !/^(N\.?C\.?|%|-|…|\.\.\.)$/i.test(n)) bad.add(n); });
    })));
    return [...bad];
  }

  /* ---------- Panel ---------- */
  let cur = null, isNew = false, timer = null, M = null, newRootSel = "";
  const LANG_TR = { greek: "Yunanca", turkish: "Türkçe", english: "İngilizce", instrumental: "Enstrümantal", italian: "İtalyanca", russian: "Rusça", yiddish: "Yidiş", ladino: "Ladino", armenian: "Ermenice", bulgarian: "Bulgarca", romanian: "Rumence", romani: "Romanca" };

  function field(id, label, value, opt = {}) {
    const list = opt.list ? ` list="adl-${id}"` : "";
    const dl = opt.list ? `<datalist id="adl-${id}">${opt.list.map(x => `<option value="${h(x)}">`).join("")}</datalist>` : "";
    const inp = opt.area
      ? `<textarea id="af-${id}" rows="${opt.rows || 4}" spellcheck="false"${opt.ph ? ` placeholder="${h(opt.ph)}"` : ""}${opt.mono ? ' class="mono"' : ""}>${h(value)}</textarea>`
      : `<input id="af-${id}" value="${h(value)}"${list}${opt.ph ? ` placeholder="${h(opt.ph)}"` : ""} autocomplete="off"${opt.ro ? " readonly" : ""}>`;
    return `<label class="af ${opt.cls || ""}"><span>${label}</span>${inp}${dl}${opt.hint ? `<small>${opt.hint}</small>` : ""}</label>`;
  }

  function formHTML(s) {
    const vs = Array.isArray(s.versions) && s.versions.length ? s.versions : null;
    const cr = s.credits || {};
    const tagSet = new Set([].concat(s.tags || []));
    const allTags = [...new Set([...tagSet, ...M.tags])];
    const keyNow = parseKey(s.key);
    const lyr = vs
      ? vs.map((v, i) => `<div class="aver"><div class="avh">${h(LANG_TR[v.lang] || v.lang)} · ${h(v.title || "")}</div>
          ${field("v" + i + "-title", "başlık", v.title || "")}
          ${field("v" + i + "-lyrics", "sözler", v.lyrics || "", { area: true, rows: 8 })}
          ${v.latin !== undefined || v.lang === "greek" ? field("v" + i + "-latin", "Latin okunuşu", v.latin || "", { area: true, rows: 6 }) : ""}</div>`).join("")
      : field("lyrics", "sözler <em>(kıtalar arasında boş satır; söz üstü akor: [Fm]Do I have to [Fm/E]rule)</em>", s.lyrics || "", { area: true, rows: 10 })
        + ((s.lang || "") === "greek" ? field("latin", "Latin okunuşu", s.latin || "", { area: true, rows: 6 }) : "")
        + (s.tr ? field("tr", "çeviri", s.tr || "", { area: true, rows: 6 }) : "");
    return `
    <div class="ahead">
      <div class="atitle">${isNew ? "Yeni şarkı" : "Düzenle: " + h(s.title)}${s.draft ? ' <span class="draftmark">taslak</span>' : ""}</div>
      <div class="atabs" role="tablist"><button data-tabbtn="form" aria-pressed="true">Form</button><button data-tabbtn="prev" aria-pressed="false">Önizleme</button></div>
      <button class="ax" data-act="close" title="Kapat (kaydetmeden)">×</button>
    </div>
    <div class="abody">
    <form class="aform" autocomplete="off" onsubmit="return false">
      <fieldset><legend>Temel</legend>
        ${field("title", "başlık *", s.title || "")}
        ${field("id", "adres (id)", s.id || "", { hint: isNew ? "başlıktan otomatik; Türkçe harfsiz, tireli" : "mevcut şarkıda değişmez", cls: isNew ? "" : "ro", ro: !isNew })}
        ${field("aka", "diğer adları <em>(her satıra bir ad)</em>", [].concat(s.aka || []).join("\n"), { area: true, rows: 2 })}
        <div class="arow">
          ${vs ? `<label class="af"><span>dil</span><input value="çok dilli (${vs.map(v => LANG_TR[v.lang] || v.lang).join(" + ")})" disabled></label>`
               : `<label class="af"><span>dil</span><select id="af-lang">${[...new Set([...M.lang, s.lang || "turkish"])].map(l => `<option value="${h(l)}"${l === (s.lang || "turkish") ? " selected" : ""}>${h(LANG_TR[l] || l)}</option>`).join("")}</select></label>`}
          ${field("region", "bölge", [].concat(s.region || []).join(", "), { list: M.region, ph: "istanbul, rumeli…" })}
        </div>
        <div class="af"><span>etiketler</span><div class="chips" id="af-tags">${allTags.map(t => `<button type="button" class="chip" aria-pressed="${tagSet.has(t)}" data-tag="${h(t)}">${h(t)}</button>`).join("")}<input id="af-newtag" placeholder="+ yeni etiket" size="10"></div></div>
      </fieldset>
      <fieldset><legend>Ton · usul · ölçü</legend>
        <div class="arow">
          ${field("key", "ton", s.key || "", { list: ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"], ph: "C, D, Eb…", hint: "yalnız ana nota (minör/hicaz… makam alanında)" })}
          ${isNew ? "" : `<label class="af"><span>orijinal tonu değiştir</span><select id="af-newroot"><option value="">— değiştirme —</option>${ROOTS.filter(r => r !== keyNow.root).map(r => `<option value="${r}">${nice(r)}</option>`).join("")}</select><small>kaydedince akorlar, şemalar, bas notaları kalıcı olarak yeni tona yazılır</small></label>`}
        </div>
        <div class="arow">
          ${field("meter", "ölçü", [].concat(s.meter || []).join(", "), { list: M.meter, ph: "4/4 (iki ölçü: 3/4, 4/4)" })}
          ${field("makam", "makam", s.makam || "", { list: M.makam })}
          ${field("usul", "usul", s.usul || "", { list: M.usul })}
        </div>
        <div class="arow">
          ${field("form", "form / dans", [].concat(s.form || []).join(", "), { list: M.form })}
          ${field("grouping", "gruplama", s.grouping || "", { list: M.grouping, ph: "2+2+2+3" })}
          ${field("rhythm", "ritim kalıbı", s.rhythm || "", { ph: "♪♩♪ ♩♩" })}
        </div>
        <div class="arow">
          ${field("tuning", "akort (standart değilse)", s.tuning || "", { ph: "E B E G B E" })}
          ${field("capo", "capo", s.capo || "", { ph: "ör. 5", cls: "acapo" })}
        </div>
        <label class="acheck"><input type="checkbox" id="af-showBeats"${s.showBeats ? " checked" : ""}> akorların üstünde süreleri göster (@2+3)</label>
      </fieldset>
      <fieldset><legend>Künye</legend>
        <div class="arow">${field("cr-lyrics", "söz", cr.lyrics || "")}${field("cr-music", "müzik", cr.music || "")}</div>
        <div class="arow">${field("cr-arr", "düzenleme", cr.arr || "")}${field("cr-compiled", "derleyen", cr.compiled || "")}${field("cr-source", "kaynak kişi", cr.source || "")}</div>
        <small class="anote">halk / geleneksel → Anonim</small>
      </fieldset>
      <fieldset><legend>Referans kayıtlar</legend>
        ${field("refs", "her satıra bir link <em>(istersen: link | ad)</em>", s.refs || "", { area: true, rows: 2, mono: true })}
      </fieldset>
      <fieldset class="achords"><legend>Akorlar</legend>
        ${field("chords", "", s.chords || "", { area: true, rows: 9, mono: true, ph: "melodi: | Am | Dm E7 | Am |" })}
        <div class="awarn" id="af-warn" hidden></div>
        <details class="ahelp"><summary>yazım kılavuzu</summary>
          <table>
            <tr><td><code>| Am | Dm E7 |</code></td><td>ölçüler</td></tr>
            <tr><td><code>||: … :||</code></td><td>tekrar</td></tr>
            <tr><td><code>|[1 … :||[2 …</code></td><td>volta (1. / 2. son)</td></tr>
            <tr><td><code>kıta:</code> <code>nakarat:</code> <code>A:</code></td><td>bölüm adı / kutulu harf</td></tr>
            <tr><td><code>Dm@2</code> <code>Dm@2+3</code></td><td>süre</td></tr>
            <tr><td><code>Dm/C#</code></td><td>bas notası</td></tr>
            <tr><td><code>{A G F F#}</code></td><td>bas yürüyüşü</td></tr>
            <tr><td><code>(C)</code></td><td>isteğe bağlı akor</td></tr>
            <tr><td><code>A~C#dim</code></td><td>alternatif akor</td></tr>
            <tr><td><code>D7=x5</code></td><td>akorun altında kırmızı not</td></tr>
            <tr><td><code>&lt;9/8&gt;</code></td><td>ara ölçü</td></tr>
            <tr><td><code>x2</code> (satır sonu)</td><td>satır tekrarı</td></tr>
          </table>
        </details>
      </fieldset>
      <fieldset><legend>Sözler</legend>${lyr}</fieldset>
      <fieldset><legend>Gitar şeması · voicing</legend>
        ${field("guitar", "şemalar <em>(her satıra: akor = perdeler)</em>", mapText(s.guitar), { area: true, rows: 2, mono: true, ph: "Bm7b5 = x2323x/x1324x" })}
        ${field("voicing", "voicing notu <em>(akor = sesler)</em>", mapText(s.voicing), { area: true, rows: 2, mono: true, ph: "Em69 = G B C# F#" })}
      </fieldset>
      <details class="acode"><summary>songs.js'e yazılacak blok</summary><pre id="af-code"></pre></details>
    </form>
    <div class="aprev"><div class="sp aprev-in" id="af-prev"></div></div>
    </div>
    <div class="afoot">
      <span class="amsg" id="af-msg"></span>
      <button type="button" class="abtn" data-act="close">vazgeç</button>
      <button type="button" class="abtn" data-act="draft">taslak olarak kaydet</button>
      <button type="button" class="abtn main" data-act="publish">${s.draft || isNew ? "kaydet ve yayınla" : "kaydet"}</button>
    </div>`;
  }

  // Formdan şarkı nesnesi (bilinmeyen alanlar — uiTitle, related, tr… — korunur)
  function readForm(panel) {
    const g = id => { const el = $("#af-" + id, panel); return el ? el.value : undefined; };
    const s = JSON.parse(JSON.stringify(cur));
    const set = (k, v) => { if (v === undefined) return; if (v === "" || v === false || (Array.isArray(v) && !v.length) || (v && typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)) delete s[k]; else s[k] = v; };
    const list = t => String(t || "").split(",").map(x => x.trim()).filter(Boolean);
    set("title", g("title").trim());
    s.id = isNew ? (g("id").trim() || slug(g("title"))) : cur.id;
    set("aka", lines(g("aka")));
    if (g("lang") !== undefined) set("lang", g("lang"));
    const reg = list(g("region")); set("region", reg.length === 1 ? reg[0] : reg);
    set("tags", [...panel.querySelectorAll("#af-tags .chip[aria-pressed=true]")].map(b => b.dataset.tag));
    set("key", g("key").trim());
    const met = list(g("meter")); set("meter", met.length === 1 ? met[0] : met);
    ["makam", "usul", "grouping", "rhythm", "tuning"].forEach(f => set(f, g(f).trim()));
    { const c = g("capo").trim(); set("capo", /^\d+$/.test(c) ? +c : c); }
    const fo = list(g("form")); set("form", fo.length === 1 ? fo[0] : fo);
    set("showBeats", $("#af-showBeats", panel).checked);
    const cr = {}; [...new Set([...Object.keys(cur.credits || {}), "lyrics", "music", "arr", "compiled", "source"])].forEach(f => { const v = g("cr-" + f).trim(); if (v) cr[f] = v; }); set("credits", cr);
    set("refs", lines(g("refs")).join("\n"));
    set("chords", g("chords").replace(/\s+$/, ""));
    if (Array.isArray(s.versions)) s.versions.forEach((v, i) => {
      v.title = g("v" + i + "-title") ?? v.title; v.lyrics = (g("v" + i + "-lyrics") ?? v.lyrics ?? "").replace(/\s+$/, "");
      if (g("v" + i + "-latin") !== undefined) { const l = g("v" + i + "-latin").replace(/\s+$/, ""); if (l) v.latin = l; else delete v.latin; }
    });
    else { set("lyrics", (g("lyrics") || "").replace(/\s+$/, "")); if (g("latin") !== undefined) set("latin", g("latin").replace(/\s+$/, "")); if (g("tr") !== undefined) set("tr", g("tr").replace(/\s+$/, "")); }
    set("guitar", textMap(g("guitar"))); set("voicing", textMap(g("voicing")));
    return s;
  }

  function finalSong(panel, draft) {
    let s = readForm(panel);
    if (newRootSel) s = A.changeKey(s, newRootSel);
    if (draft) s.draft = true; else delete s.draft;
    // alan sırası: mevcut şarkıda dosyadaki sıra korunur; yeni alanlar ORDER'a göre uygun yere girer
    const keys = Object.keys(cur).filter(k => k in s);
    for (const k of Object.keys(s)) if (!keys.includes(k)) {
      const oi = ORDER.indexOf(k); let pos = keys.length;
      if (oi >= 0) { const after = keys.map((x, i) => [ORDER.indexOf(x), i]).filter(([o]) => o >= 0 && o < oi).pop(); pos = after ? after[1] + 1 : (keys[0] === "id" ? 1 : 0); }
      keys.splice(pos, 0, k);
    }
    if (keys[0] !== "id") keys.splice(keys.indexOf("id"), 1), keys.unshift("id");
    const o = {}; for (const k of keys) o[k] = s[k];
    return o;
  }

  function preview(panel) {
    let s;
    try { s = finalSong(panel, !!cur.draft); } catch (e) { $("#af-msg", panel).textContent = "hata: " + e.message; return; }
    const box = $("#af-prev", panel);
    try { box.innerHTML = sheetHTML(s, 0).html; fitGrid(box); } catch (e) { box.innerHTML = `<p class="awarn">önizleme çizilemedi: ${h(e.message)}</p>`; }
    $("#af-code", panel).textContent = A.toBlock(s) + ",";
    const w = chordWarnings(s.chords), wb = $("#af-warn", panel);
    wb.hidden = !w.length; wb.innerHTML = w.length ? "tanınmayan akor: " + w.map(x => `<code>${h(x)}</code>`).join(" ") : "";
    // id kontrolü
    const msg = $("#af-msg", panel);
    if (isNew) {
      const idEl = $("#af-id", panel); if (!idEl.dataset.touched) idEl.value = slug($("#af-title", panel).value);
      msg.textContent = !s.id ? "adres (id) boş — başlık Türkçe/Latin harfle değilse elle yaz" : M.ids.includes(s.id) ? `“${s.id}” adresi zaten var: ${M.titles[s.id] || ""}` : "";
      msg.classList.toggle("bad", !s.id || M.ids.includes(s.id));
    } else if (newRootSel) { msg.textContent = `ton ${cur.key} → ${s.key}: kaydedince kalıcı olur`; msg.classList.remove("bad"); }
    else { msg.textContent = ""; msg.classList.remove("bad"); }
  }

  A.open = async function (song) {
    if (song && A.token() && !A.forceAdmin) { // düzenlemeden önce depodaki en güncel hâlini al
      document.body.style.cursor = "progress";
      try { const f = await getFile(PRIV, "songs.js"); const fresh = evalSongs(f.text).find(x => x.id === song.id); if (fresh) song = fresh; }
      catch (e) { console.warn("güncel kopya alınamadı", e); }
      document.body.style.cursor = "";
    }
    M = meta(); isNew = !song; newRootSel = "";
    cur = song ? JSON.parse(JSON.stringify(song)) : { id: "", title: "", lang: "turkish", key: "", meter: "4/4", chords: "", lyrics: "" };
    let p = $("#adm-panel"); if (p) p.remove();
    p = document.createElement("div"); p.id = "adm-panel"; p.className = "adm"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", isNew ? "Yeni şarkı" : "Şarkıyı düzenle");
    p.innerHTML = formHTML(cur); document.body.appendChild(p); document.body.classList.add("adm-open");
    const upd = () => { clearTimeout(timer); timer = setTimeout(() => preview(p), 150); };
    p.addEventListener("input", e => { if (e.target.id === "af-id") e.target.dataset.touched = "1"; if (e.target.id === "af-newtag") return; upd(); });
    p.addEventListener("change", e => { if (e.target.id === "af-newroot") newRootSel = e.target.value; upd(); });
    $("#af-newtag", p).addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== ",") return; e.preventDefault();
      const v = e.target.value.trim(); if (!v) return; e.target.value = "";
      let b = p.querySelector(`.chip[data-tag="${CSS.escape(v)}"]`);
      if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.tag = v; b.textContent = v; e.target.before(b); }
      b.setAttribute("aria-pressed", "true"); upd();
    });
    p.addEventListener("click", e => {
      const chip = e.target.closest(".chip"); if (chip) { chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true"); upd(); return; }
      const tab = e.target.closest("[data-tabbtn]"); if (tab) { p.dataset.tab = tab.dataset.tabbtn; p.querySelectorAll("[data-tabbtn]").forEach(b => b.setAttribute("aria-pressed", b === tab)); if (tab.dataset.tabbtn === "prev") preview(p); return; }
      const act = e.target.closest("[data-act]"); if (!act) return;
      if (act.dataset.act === "close") return A.close();
      save(p, act.dataset.act === "draft");
    });
    document.addEventListener("keydown", escClose);
    preview(p); $("#af-title", p).focus();
  };
  function escClose(e) { if (e.key === "Escape") A.close(); }
  A.close = function () { const p = $("#adm-panel"); if (p) p.remove(); if (A.onClose) A.onClose(); document.body.classList.remove("adm-open"); document.removeEventListener("keydown", escClose); };

  async function save(p, draft) {
    const s = finalSong(p, draft), msg = $("#af-msg", p);
    if (!s.title) { msg.textContent = "başlık boş olamaz"; msg.classList.add("bad"); return; }
    if (isNew && (!s.id || M.ids.includes(s.id))) { msg.textContent = !s.id ? "adres (id) boş" : "bu adres zaten var — başka bir adres yaz"; msg.classList.add("bad"); return; }
    const block = A.toBlock(s), btns = p.querySelectorAll(".afoot .abtn");
    btns.forEach(b => b.disabled = true); msg.classList.remove("bad");
    const step = t => { msg.textContent = t; };
    try {
      const handler = A.saveHandler || (A.token() && !A.forceAdmin ? ghSave : null);
      if (handler) await handler(s, block, { isNew, oldId: cur.id, step });
    } catch (e) { btns.forEach(b => b.disabled = false); msg.textContent = "kaydedilemedi: " + e.message; msg.classList.add("bad"); return; }
    const i = SONGS.findIndex(x => x.id === (isNew ? s.id : cur.id));
    if (i >= 0) SONGS[i] = s; else SONGS.push(s);
    if (!A.forceAdmin) pending.put(s);
    A.onClose = null; A.close();
    (A.onSaved || defaultSaved)(s, { isNew, draft, block });
  }
  function defaultSaved(s, o) { location.href = "song.html?id=" + encodeURIComponent(s.id) + "&kaydedildi=" + (o && o.draft ? 2 : 1); }
  A.savedMsg = draft => draft ? "Taslak olarak kaydedildi — yalnız admin görür." : "Kaydedildi. Herkes için sitede 1–10 dk içinde görünür.";

  /* ---------- GitHub: kaynağa yaz + şifreli veriyi açık siteye yaz ----------
     Token yalnız bu tarayıcıda durur (localStorage "ri-gh-token"). İki depoya da Contents: read/write yetkili olmalı. */
  const PRIV = "sevimdalan/recordistanbul-kaynak", PUB = "sevimdalan/recordistanbul";
  A.token = () => { try { return localStorage.getItem("ri-gh-token") || ""; } catch (e) { return ""; } };
  const u8b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const b64u8 = b => Uint8Array.from(atob(b.replace(/\s/g, "")), c => c.charCodeAt(0));
  async function gh(repo, path, opt = {}) {
    const r = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { cache: "no-store", ...opt,
      headers: { Authorization: "Bearer " + A.token(), Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opt.headers || {}) } });
    if (!r.ok) { const e = new Error(r.status === 401 ? "token geçersiz ya da süresi dolmuş" : r.status === 403 || r.status === 404 ? `token'ın ${repo.split("/")[1]} deposuna yetkisi yok (${r.status})` : r.status === 409 ? "çakışma" : "GitHub hatası " + r.status); e.status = r.status; throw e; }
    return r.json();
  }
  async function getFile(repo, path) { const j = await gh(repo, path); return { sha: j.sha, text: new TextDecoder().decode(b64u8(j.content)) }; }
  const putFile = (repo, path, text, sha, message) => gh(repo, path, { method: "PUT", body: JSON.stringify({ message, sha, content: u8b64(new TextEncoder().encode(text)) }) });
  const evalSongs = text => new Function(text + "\n;return SONGS;")();

  // songs.js metninde yalnız bu şarkının bloğunu değiştir / yeni bloğu listenin sonuna ekle
  const LIST_START = new RegExp("^const " + "SONGS = \\[");
  function patchSongs(text, s, block, isNew, oldId) {
    const L = text.split("\n");
    const idx = id => L.findIndex(l => l === `    id: ${JSON.stringify(id)},`);
    if (isNew) {
      if (idx(s.id) >= 0) throw new Error(`"${s.id}" adresi zaten var`);
      const st = L.findIndex(l => LIST_START.test(l)); const end = L.findIndex((l, i) => i > st && l === "];");
      if (st < 0 || end < 0) throw new Error("songs.js'te liste sonu bulunamadı");
      L.splice(end, 0, block + ",");
    } else {
      const i = idx(oldId); if (i < 0 || L[i - 1] !== "  {") throw new Error(`songs.js'te "${oldId}" bloğu bulunamadı`);
      let j = i; while (j < L.length && !/^  \},?$/.test(L[j])) j++;
      if (j >= L.length) throw new Error("blok sonu bulunamadı");
      L.splice(i - 1, j - i + 2, block + (L[j].endsWith(",") ? "," : ""));
    }
    return L.join("\n");
  }
  async function encryptSongs(text) {
    const E0 = window.RI_ENC; let k = null;
    try { k = localStorage.getItem("ri-key") || sessionStorage.getItem("ri-key"); } catch (e) {}
    if (!E0 || !k) throw new Error("site anahtarı bu tarayıcıda yok (önce siteye şifreyle gir)");
    const key = await crypto.subtle.importKey("raw", b64u8(k), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)));
    return "window.RI_ENC=" + JSON.stringify({ v: 1, salt: E0.salt, iter: E0.iter, wrap: E0.wrap, data: { iv: u8b64(iv), ct: u8b64(ct) } }) + ";\n";
  }
  async function ghSave(s, block, { isNew, oldId, step }) {
    const what = (isNew ? "Yeni şarkı: " : "Düzenleme: ") + s.title + (s.draft ? " (taslak)" : "") + " — siteden";
    let text;
    for (let attempt = 0; ; attempt++) {
      step("kaynak okunuyor…");
      const f = await getFile(PRIV, "songs.js");
      text = patchSongs(f.text, s, block, isNew, oldId);
      const chk = evalSongs(text); // bozuk dosya yazılmasın
      if (!chk.some(x => x.id === s.id) || chk.length !== evalSongs(f.text).length + (isNew ? 1 : 0)) throw new Error("kontrol başarısız, kaydedilmedi");
      step("kaynağa yazılıyor…");
      try { await putFile(PRIV, "songs.js", text, f.sha, what); break; }
      catch (e) { if (e.status === 409 && attempt < 1) continue; throw e; }
    }
    for (let attempt = 0; ; attempt++) {
      step("site güncelleniyor…");
      const enc = await encryptSongs(text);
      const pf = await gh(PUB, "data.enc.js");
      try { await putFile(PUB, "data.enc.js", enc, pf.sha, "Veri güncellendi (şifreli)"); break; }
      catch (e) { if (e.status === 409 && attempt < 1) continue; throw new Error("kaynak kaydedildi ama site güncellenemedi: " + e.message); }
    }
  }

  /* Kaydedilenler site güncellenene kadar (GitHub Pages ~1–10 dk) bu tarayıcıda hemen görünsün */
  const pending = {
    all() { try { return JSON.parse(localStorage.getItem("ri-pending") || "{}"); } catch (e) { return {}; } },
    put(s) { const a = this.all(); a[s.id] = { s, at: Date.now() }; try { localStorage.setItem("ri-pending", JSON.stringify(a)); } catch (e) {} }
  };
  function applyPending() {
    if (typeof SONGS === "undefined") return;
    if (!A.isAdmin()) { for (let i = SONGS.length - 1; i >= 0; i--) if (SONGS[i].draft) SONGS.splice(i, 1); return; } // misafir taslakları görmez
    const a = pending.all(), now = Date.now(); let changed = false;
    for (const [id, { s, at }] of Object.entries(a)) {
      if (now - at > 30 * 60 * 1000) { delete a[id]; changed = true; continue; }
      const i = SONGS.findIndex(x => x.id === id); if (i >= 0) SONGS[i] = s; else SONGS.push(s);
    }
    if (changed) try { localStorage.setItem("ri-pending", JSON.stringify(a)); } catch (e) {}
  }

  /* Token girişi: herhangi bir sayfada adresin sonuna #admin */
  A.tokenDialog = function () {
    const d = document.createElement("div"); d.className = "adm adm-token";
    const has = !!A.token();
    d.innerHTML = `<div class="atok">
      <div class="atitle">Admin girişi</div>
      <p>${has ? "Bu cihazda admin açık." : "GitHub'da oluşturduğun token'ı yapıştır. Yalnız bu tarayıcıda saklanır."}</p>
      <input type="password" id="atok-in" placeholder="github_pat_…" autocomplete="off" ${has ? 'value="' + "•".repeat(12) + '" disabled' : ""}>
      <p class="amsg" id="atok-msg"></p>
      <div class="arow">${has ? '<button class="abtn" data-a="out">bu cihazda admin kapat</button>' : '<button class="abtn main" data-a="save">kaydet ve dene</button>'}<button class="abtn" data-a="close">kapat</button></div>
    </div>`;
    document.body.appendChild(d);
    const m = $("#atok-msg", d);
    d.onclick = async e => {
      const a = e.target.closest("[data-a]"); if (!a) return;
      if (a.dataset.a === "close") { d.remove(); history.replaceState(null, "", location.pathname + location.search); return; }
      if (a.dataset.a === "out") { try { localStorage.removeItem("ri-gh-token"); localStorage.removeItem("ri-pending"); } catch (x) {} location.href = location.pathname + location.search; return; }
      const v = $("#atok-in", d).value.trim(); if (!v) return;
      try { localStorage.setItem("ri-gh-token", v); } catch (x) {}
      m.textContent = "deneniyor…"; m.classList.remove("bad");
      try { await gh(PRIV, "songs.js"); await gh(PUB, "data.enc.js"); m.textContent = "tamam — admin açık"; setTimeout(() => { location.href = location.pathname + location.search; }, 700); }
      catch (x) { try { localStorage.removeItem("ri-gh-token"); } catch (y) {} m.textContent = x.message; m.classList.add("bad"); }
    };
  };

  /* ---------- Sayfaya kalem ve "+" ---------- */
  A.decorate = function (song) {
    if (!A.isAdmin()) return;
    const band = $(".band > div"); if (band && song && !$(".adm-pen", band)) {
      const b = document.createElement("button"); b.className = "adm-pen"; b.title = "Düzenle"; b.setAttribute("aria-label", "Düzenle");
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
      b.onclick = () => A.open(song); const h1 = $("h1", band); h1.append(b);
    }
    A.addPlus();
  };
  A.toast = function (t) { const go = () => { const d = document.createElement("div"); d.className = "adm-toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 6000); }; document.body ? go() : document.addEventListener("DOMContentLoaded", go); };
  A.addPlus = function () {
    if (!A.isAdmin()) return;
    const nav = document.getElementById("genres"); if (!nav || $(".adm-add", nav)) return;
    const b = document.createElement("button"); b.className = "adm-add"; b.type = "button"; b.title = "Yeni şarkı ekle"; b.setAttribute("aria-label", "Yeni şarkı ekle"); b.textContent = "+";
    b.onclick = () => typeof sheetHTML === "function" ? A.open(null) : (location.href = "song.html?yeni=1"); nav.appendChild(b);
  };
  applyPending();
  if (location.hash === "#admin") (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", A.tokenDialog) : A.tokenDialog());
  const sv = location.search.match(/[?&]kaydedildi=(\d)/);
  if (sv) { history.replaceState(null, "", location.href.replace(/[?&]kaydedildi=\d/, "")); A.toast(A.savedMsg(sv[1] === "2")); }
})();
