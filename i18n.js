/* Record Istanbul — arayüz dili (EN / TR) ve ortak üst çubuk.
   Şarkı adları, sözler, akorlar bu dosyadan ETKİLENMEZ; yalnız düğmeler, filtreler, yazılar çevrilir.
   Seçim tarayıcıda "ri-ui" anahtarıyla hatırlanır; varsayılan EN. */
const UI_LANG = (() => { try { return localStorage.getItem("ri-ui") === "tr" ? "tr" : "en"; } catch (e) { return "en"; } })();
document.documentElement.lang = UI_LANG;

const I18N = {
  en: {
    all: "all", setlist: "setlist", home: "Home",
    archiveTitle: "Archive", search: "search", filter: "filter",
    fLang: "language / region", fMeter: "meter", fMakam: "makam", fUsul: "usul", fForm: "form",
    noFilters: "no makam / usul / form info to filter yet", noSongs: "No pieces in this selection.", draft: "draft",
    // şarkı sayfası
    viewSettings: "View settings", semiDown: "Semitone down", semiUp: "Semitone up",
    chordsSmaller: "Smaller chords", chordsBigger: "Bigger chords", lyricsSmaller: "Smaller lyrics", lyricsBigger: "Bigger lyrics",
    sLatin: "Latin", sGreek: "Greek", sOrig: "Original", sBoth: "Both",
    notFound: "Song not found.", backToList: "back to the list",
    altChord: "alternative chord", rhythmPattern: "rhythm pattern", tuning: "tuning", refRec: "Reference recording",
    crLyrics: "Lyrics", crMusic: "Music", crBoth: "Words & Music", crArr: "Arrangement", crCompiled: "Collected by", crSource: "Source", crAnon: "Traditional", gtrTitle: "Guitar chords", gtrOrig: "Diagrams are for the original key ({k})",
    // set list
    slEditor: "Set list editor", slName: "set name", slNamePh: "e.g. Friday · Kadıköy",
    slOrder: "order — one piece per line; lines that don't match become headings (BREAK, second set…). A piece's settings go after \"|\" at the end of its line; the buttons below change them too.",
    slPh: "1- Aman Katerina\n2- Üsküdar\n3- Beykoz\n4- Beyoğlunda vakti raki\n5- Efumernam\n\nBREAK\n\n1- Gülbahar\n2- Frangosiriani\n3- Haremia me diamandia",
    slMatched: "matched pieces", save: "save", copyLink: "copy link", saved: "saved:", savedFlash: "saved", copied: "copied",
    untitled: "untitled", del: "Delete", confirmDel: n => `Delete "${n}"?`, copyThis: "Copy this link:", addFirst: "Add pieces to the list first.",
    emptyHint: "Type piece names in the box on the left — the first words are enough.<br>Lines that aren't found count as headings; start a line with # to make it a heading for sure.<br>Write pieces played back to back with +: Üsküdar + Frango<br>Set key, language and script above each piece below.",
    headingHint: "heading · not found as a piece", notFoundList: "not found:", medley: "back to back",
    pieces: n => `${n} piece${n === 1 ? "" : "s"}`, reset: "reset", resetTitle: "Clear this piece's set settings", size: "size",
    optOrig: "original", optChord: "chord:", optLyr: "lyrics:", dateLocale: "en-GB"
  },
  tr: {
    all: "tümü", setlist: "setlist", home: "Ana sayfa",
    archiveTitle: "Arşiv", search: "ara", filter: "filtre",
    fLang: "dil / bölge", fMeter: "ölçü", fMakam: "makam", fUsul: "usul", fForm: "form",
    noFilters: "filtrelenecek makam / usul / form bilgisi henüz yok", noSongs: "Bu seçimde parça yok.", draft: "taslak",
    viewSettings: "Görünüm ayarları", semiDown: "Yarım ses aşağı", semiUp: "Yarım ses yukarı",
    chordsSmaller: "Akorları küçült", chordsBigger: "Akorları büyüt", lyricsSmaller: "Sözleri küçült", lyricsBigger: "Sözleri büyüt",
    sLatin: "Latin", sGreek: "Yunanca", sOrig: "Orijinal", sBoth: "İkisi",
    notFound: "Şarkı bulunamadı.", backToList: "listeye dön",
    altChord: "alternatif akor", rhythmPattern: "ritim kalıbı", tuning: "akort", refRec: "Referans kayıt",
    crLyrics: "Söz", crMusic: "Müzik", crBoth: "Söz – Müzik", crArr: "Düzenleme", crCompiled: "Derleyen", crSource: "Kaynak kişi", crAnon: "Anonim", gtrTitle: "Gitar akorları", gtrOrig: "Şemalar orijinal ton ({k}) içindir",
    slEditor: "Set listesi düzenleyici", slName: "set adı", slNamePh: "ör. Cuma · Kadıköy",
    slOrder: "sıra — her satıra bir parça; eşleşmeyen satırlar ara başlık olur (SET ARASI, ikinci set…). Parçanın ayarları satır sonunda \"|\" işaretinden sonra durur, aşağıdaki düğmelerle de değişir.",
    slPh: "1- Aman Katerina\n2- Üsküdar\n3- Beykoz\n4- Beyoğlunda vakti raki\n5- Efumernam\n\nSET ARASI\n\n1- Gülbahar\n2- Frangosiriani\n3- Haremia me diamandia",
    slMatched: "eşleşen parçalar", save: "kaydet", copyLink: "link kopyala", saved: "kayıtlı:", savedFlash: "kaydedildi", copied: "kopyalandı",
    untitled: "adsız", del: "Sil", confirmDel: n => `"${n}" silinsin mi?`, copyThis: "Bu linki kopyala:", addFirst: "Önce listeye parça ekle.",
    emptyHint: "Soldaki kutuya parça adlarını yaz — yalnız ilk kelimeler yeter.<br>Bulunamayan satırlar ara başlık sayılır; başına # koyarsan kesin başlık olur.<br>Peşpeşe çalınacakları + ile yaz: Üsküdar + Frango<br>Ton, dil, yazı ayarlarını aşağıda her parçanın üstünden yapabilirsin.",
    headingHint: "başlık · parça olarak bulunamadı", notFoundList: "bulunamadı:", medley: "peşpeşe",
    pieces: n => `${n} parça`, reset: "sıfırla", resetTitle: "Bu parçanın set ayarlarını sil", size: "boyut",
    optOrig: "orijinal", optChord: "akor:", optLyr: "söz:", dateLocale: "tr-TR"
  }
};
function t(k, ...a) { const v = I18N[UI_LANG][k] ?? I18N.en[k] ?? k; return typeof v === "function" ? v(...a) : v; }

// Dil adları (üst çubuk ve "dil" filtresi)
const LANG_NAMES = {
  en: { greek: "greek", turkish: "turkish", english: "english", instrumental: "instrumental", italian: "italian", russian: "russian", crimea: "crimea", rumeli: "rumelia", istanbul: "istanbul", romani: "romani" },
  tr: { greek: "yunanca", turkish: "türkçe", english: "ingilizce", instrumental: "enstrümantal", italian: "italyanca", russian: "rusça", crimea: "kırım", rumeli: "rumeli", istanbul: "istanbul", romani: "romanca" }
};
const langName = l => LANG_NAMES[UI_LANG][l] || l;

// Etiketler: tür adları (rebetiko, TSM, türkü…) olduğu gibi kalır; yalnız bunlar çevrilir
const TAG_NAMES = {
  ortak: { en: "shared", tr: "ortak" },
  "halk şarkısı": { en: "folk song", tr: "halk şarkısı" },
  instrumental: { en: "instrumental", tr: "enstrümantal" },
  italian: { en: "italian", tr: "italyanca" },
  russian: { en: "russian", tr: "rusça" },
  greek: { en: "greek", tr: "yunan" },
  bulgarian: { en: "bulgarian", tr: "bulgar" },
  turkish: { en: "turkish", tr: "türkçe" }
};
// Bir etiketin iki dildeki adı (arama her iki dilde de bulsun)
const bothNames = tg => { const x = TAG_NAMES[String(tg).toLocaleLowerCase("tr")]; return x ? [x.en, x.tr] : [tg]; };
const tagName = tg => { const x = TAG_NAMES[String(tg).toLocaleLowerCase("tr")]; return x ? x[UI_LANG] : tg; };

const upper = s => s.toLocaleUpperCase(UI_LANG === "tr" ? "tr" : "en-US");

/* Ortak üst çubuk: ALL — GREEK — TURKISH — ENGLISH — INSTRUMENTAL ＋ SET LIST, sağda EN / TR.
   onPick verilirse dil düğmeleri sayfa içinde çalışır (arşiv), verilmezse arşive gider. */
function riTopBar({ active = "", onPick } = {}) {
  const nav = document.getElementById("genres");
  nav.innerHTML = "";
  nav.lang = UI_LANG;
  ["all", ...LANGS].forEach(key => {
    const b = document.createElement("button");
    b.textContent = upper(key === "all" ? t("all") : langName(key));
    b.dataset.key = key;
    b.classList.toggle("active", key === active);
    b.onclick = () => onPick ? onPick(key) : (location.href = key === "all" ? "songs.html" : "songs.html?dil=" + encodeURIComponent(key));
    nav.appendChild(b);
  });
  const plus = document.createElement("span"); plus.className = "gplus"; plus.setAttribute("aria-hidden", "true");
  nav.appendChild(plus);
  const sl = document.createElement("a"); sl.className = "setlink" + (active === "setlist" ? " active" : ""); sl.href = "setlist.html";
  sl.textContent = "SETLIST";
  nav.appendChild(sl);

  // Sağ üst: EN / TR
  const wrap = nav.parentElement;
  let ui = wrap.querySelector(".ui-lang");
  if (!ui) { ui = document.createElement("div"); ui.className = "ui-lang"; wrap.appendChild(ui); }
  ui.innerHTML = ["en", "tr"].map(l => `<button data-ui="${l}" aria-pressed="${l === UI_LANG}">${l}</button>`).join('<span aria-hidden="true">/</span>');
  ui.onclick = e => { const b = e.target.closest("[data-ui]"); if (!b || b.dataset.ui === UI_LANG) return;
    try { localStorage.setItem("ri-ui", b.dataset.ui); } catch (err) {} location.reload(); };
  const home = wrap.querySelector(".home-icon"); if (home) { home.title = t("home"); home.setAttribute("aria-label", t("home")); }
  // Aktif düğme görünmüyorsa (telefonda) kaydır
  const act = nav.querySelector(".active"); if (act) nav.scrollLeft = act.offsetLeft - nav.clientWidth / 2 + act.offsetWidth / 2;
  // Kenar geçişleri: başta/sonda iken o taraf solmasın
  const edges = () => { nav.classList.toggle("at-start", nav.scrollLeft < 4); nav.classList.toggle("at-end", nav.scrollLeft + nav.clientWidth > nav.scrollWidth - 4); };
  nav.onscroll = edges; edges(); window.addEventListener("resize", edges);
  if (window.RIAdmin) RIAdmin.addPlus(); // admin: yeni şarkı "+"
}

// HTML'deki data-i18n işaretli yazıları doldur
function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); el.setAttribute("aria-label", t(el.dataset.i18nTitle)); });
  root.querySelectorAll("[data-i18n-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
}
