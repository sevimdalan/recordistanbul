/* Record Istanbul — kilit.
   Şarkı verisi (akorlar, sözler) data.enc.js içinde AES-256-GCM ile şifreli durur.
   Şifre → PBKDF2-SHA256 → anahtar; bu anahtar veri anahtarını çözer; veri anahtarı şarkıları çözer.
   Doğru şifre girilince veri anahtarı bu tarayıcıda saklanır (istenirse kalıcı), bir daha sorulmaz.
   Sayfadaki type="text/ri" betikleri ancak veri çözüldükten sonra sırayla çalıştırılır. */
(function () {
  const KEY = "ri-key";
  const ui = (() => { try { return localStorage.getItem("ri-ui") === "tr" ? "tr" : "en"; } catch (e) { return "en"; } })();
  const T = {
    en: { title: "private archive", ph: "password", go: "enter", remember: "remember on this device", wrong: "wrong password", wait: "opening…", old: "This browser is too old to open the archive." },
    tr: { title: "özel arşiv", ph: "şifre", go: "gir", remember: "bu cihazda hatırla", wrong: "şifre yanlış", wait: "açılıyor…", old: "Bu tarayıcı arşivi açmak için çok eski." }
  }[ui];

  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const toB64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
  const subtle = window.crypto && window.crypto.subtle;
  const getStored = () => { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY); } catch (e) { return null; } };
  const forget = () => { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {} };

  function loadData() {
    return new Promise((res, rej) => {
      if (window.RI_ENC) return res(window.RI_ENC);
      const s = document.createElement("script");
      s.src = "data.enc.js?v=" + (document.documentElement.dataset.ver || "1");
      s.onload = () => window.RI_ENC ? res(window.RI_ENC) : rej(new Error("no data"));
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function unwrapWithPassword(pw, E) {
    const base = await subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const kek = await subtle.deriveKey({ name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const raw = await subtle.decrypt({ name: "AES-GCM", iv: b64(E.wrap.iv) }, kek, b64(E.wrap.ct)); // yanlış şifrede hata verir
    return toB64(raw);
  }

  async function decryptData(keyB64, E) {
    const key = await subtle.importKey("raw", b64(keyB64), "AES-GCM", false, ["decrypt"]);
    const plain = await subtle.decrypt({ name: "AES-GCM", iv: b64(E.data.iv) }, key, b64(E.data.ct));
    return new TextDecoder().decode(plain);
  }

  // Çözülen şarkı kodunu ve bekleyen betikleri sırayla çalıştır
  function runInline(code) { const s = document.createElement("script"); s.textContent = code; document.body.appendChild(s); }
  function runPending() {
    const list = [...document.querySelectorAll('script[type="text/ri"]')];
    const next = () => {
      const old = list.shift(); if (!old) { document.documentElement.classList.remove("ri-locked"); return; }
      const s = document.createElement("script");
      if (old.dataset.src) { s.src = old.dataset.src; s.onload = next; s.onerror = next; old.replaceWith(s); }
      else { s.textContent = old.textContent; old.replaceWith(s); next(); }
    };
    next();
  }

  function showGate(E, msg) {
    document.documentElement.classList.add("ri-locked");
    const g = document.createElement("div");
    g.className = "ri-gate";
    g.innerHTML = `<form class="ri-box" autocomplete="on">
      <a class="ri-home" href="index.html" lang="en" aria-label="home">record istanbul</a>
      <h1 lang="${ui}">${T.title}</h1>
      <input type="text" name="username" value="recordistanbul" autocomplete="username" hidden>
      <input class="ri-pw" type="password" name="password" placeholder="${T.ph}" autocomplete="current-password" required autofocus>
      <label class="ri-rem"><input type="checkbox" checked> ${T.remember}</label>
      <button type="submit">${T.go}</button>
      <p class="ri-msg" role="alert">${msg || ""}</p>
    </form>`;
    document.body.appendChild(g);
    const f = g.querySelector("form"), pw = g.querySelector(".ri-pw"), m = g.querySelector(".ri-msg"), btn = g.querySelector("button");
    setTimeout(() => pw.focus(), 50);
    f.onsubmit = async e => {
      e.preventDefault(); btn.disabled = true; m.textContent = T.wait;
      try {
        const k = await unwrapWithPassword(pw.value, E);
        const code = await decryptData(k, E);
        try { (g.querySelector(".ri-rem input").checked ? localStorage : sessionStorage).setItem(KEY, k); } catch (err) {}
        g.remove(); runInline(code); runPending();
      } catch (err) {
        m.textContent = T.wrong; btn.disabled = false; pw.select();
        g.querySelector(".ri-box").classList.remove("shake"); void g.offsetWidth; g.querySelector(".ri-box").classList.add("shake");
      }
    };
  }

  // Sayfadan çıkış (kilitle): RI.lock()
  window.RI = { lock() { forget(); location.href = "index.html"; } };

  async function start() {
    if (!subtle) { document.body.insertAdjacentHTML("beforeend", `<p class="ri-old">${T.old}</p>`); return; }
    let E;
    try { E = await loadData(); } catch (e) { showGate(null, "data?"); return; }
    const k = getStored();
    if (k) {
      try { const code = await decryptData(k, E); runInline(code); runPending(); return; }
      catch (e) { forget(); } // şifre değişmiş: eski anahtar geçersiz
    }
    showGate(E);
  }
  document.documentElement.classList.add("ri-locked");
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
