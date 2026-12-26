/*
 * Simulace jako stránka Vividboardu – sdílený skript.
 * Popis: docs/STRANKA.md
 *
 * S parametrem ?stranka=<otázka> ukáže simulace JEN pracovní plochu k jedné otázce: bez nadpisu,
 * panelu, nápověd, vlastního pole pro odpověď i tlačítka Ověřit. Zadání, odpověď a vyhodnocení
 * kreslí Vividboard, který simulaci vložil do iframe. Pozadí je průhledné.
 *
 * Skript se načítá v <head>, aby se panel ani neukázal. Bez parametru nedělá nic.
 *
 *   if (VBStranka.aktivni) {
 *     const predmet = VBStranka.text("predmet", "pencil");
 *     …
 *     VBStranka.pripraveno();                       // plocha je nakreslená
 *     VBStranka.stav("odchylka 1,2 m", false);      // jen když odpovědí je plocha sama
 *     VBStranka.poVyhodnoceni((spravne) => …);      // ukázat řešení
 *   }
 */
(function () {
  "use strict";
  var params = new URLSearchParams(window.location.search);
  var otazka = params.get("stranka") || "";
  var aktivni = otazka !== "";
  var vRamci = window.parent !== window;
  var posledni = [];

  function posli(zprava) {
    zprava.zdroj = "vb-simulace";
    posledni = posledni.filter(function (z) { return z.type !== zprava.type; }).concat(zprava);
    if (vRamci) window.parent.postMessage(zprava, "*");
  }

  var ukazReseni = [];
  var vyhodnoceno = null;

  window.VBStranka = {
    aktivni: aktivni,
    otazka: otazka,
    je: function (id) { return aktivni && otazka === id; },
    text: function (nazev, vychozi) { return params.get(nazev) || vychozi; },
    cislo: function (nazev, vychozi) {
      var n = parseFloat(String(params.get(nazev) || "").replace(",", "."));
      return isFinite(n) ? n : vychozi;
    },
    /** Plocha je nakreslená, hostitel může schovat načítání. */
    pripraveno: function () { if (aktivni) posli({ type: "vb-stranka-pripravena" }); },
    /** Co je teď na ploše. `null` = ještě není co odevzdat. */
    stav: function (hodnota, splneno) {
      if (aktivni) posli({ type: "vb-stranka-stav", hodnota: hodnota == null ? null : String(hodnota), splneno: Boolean(splneno) });
    },
    poVyhodnoceni: function (fn) {
      ukazReseni.push(fn);
      if (vyhodnoceno !== null) fn(vyhodnoceno);
    },
  };
  if (!aktivni) return;

  document.documentElement.classList.add("vb-stranka");
  var style = document.createElement("style");
  style.textContent =
    // Průhledný rámec funguje, jen když má stejné barevné schéma jako stránka okolo.
    "html.vb-stranka,html.vb-stranka body{color-scheme:light !important;background:transparent !important;margin:0 !important;padding:0 !important;" +
    "width:100%;height:100%;min-height:0 !important;overflow:hidden !important}" +
    ".vb-stranka .hub-back-to-sims,.vb-stranka .sim-back,.vb-stranka .sim-qr-btn,.vb-stranka .sim-empty-hint," +
    ".vb-stranka [data-stranka-skryt]{display:none !important}" +
    // Tlačítka, která na ploše zůstávají, vypadají jako ve Vividboardu.
    ".vb-tl{appearance:none;border:0;border-radius:12px;min-height:44px;padding:0 20px;background:#4f46e5;color:#fff;" +
    "font:600 16px/1 'Fenomen Sans',system-ui,sans-serif;cursor:pointer;touch-action:manipulation}" +
    ".vb-tl:disabled{background:#c7cfdf;cursor:default}" +
    ".vb-tl--vedlejsi{background:#fff;color:#4e5871;box-shadow:inset 0 0 0 2px #e2e8f0}" +
    ".vb-lista{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:50;display:flex;align-items:center;gap:10px}";
  document.head.appendChild(style);

  window.addEventListener("message", function (ev) {
    if (ev.source !== window.parent || !ev.data) return;
    if (ev.data.type === "vb-stranka-ahoj") {
      // Hostitel se připojil později než simulace.
      posledni.forEach(function (z) { window.parent.postMessage(z, "*"); });
    } else if (ev.data.type === "vb-stranka-vyhodnoceno" && vyhodnoceno === null) {
      vyhodnoceno = Boolean(ev.data.spravne);
      ukazReseni.forEach(function (fn) { fn(vyhodnoceno); });
    }
  });
})();
