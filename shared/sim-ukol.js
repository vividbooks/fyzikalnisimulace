/*
 * Režim úkolu pro simulace Vividbooks – sdílený skript.
 * Popis protokolu: docs/ZADAVANI.md
 *
 * Simulace se otevře s parametrem ?ukol=<id> (nebo ?ukol=1 pro výchozí úkol).
 * Bez parametru tento skript nedělá nic viditelného: VBUkol.aktivni je false
 * a simulace se chová jako dřív.
 *
 * Použití v simulaci (načíst PŘED skriptem simulace):
 *
 *   if (VBUkol.aktivni) {
 *     const ukol = VBUkol.start({
 *       sim: "druhy_pohybu",            // id simulace (jako v rozcestníku)
 *       ukol: "kviz",                   // id úkolu v simulaci
 *       nazev: "Urči druh pohybu",
 *       polozky: [{ id: "cervena", nazev: "Červená kulička" }, ...],  // nebo číslo
 *     });
 *     ...
 *     ukol.odpoved("cervena", { spravne: true, odpoved: "přímočarý, rovnoměrný" });
 *   }
 *
 * Skript sám: skryje odkaz zpět a QR, ukazuje průběh („Úkol 2 / 5“), po poslední
 * položce ukáže shrnutí a všechno hlásí rodičovské stránce přes postMessage.
 */
(function () {
  "use strict";

  var VERZE = 1;
  var params;
  try {
    params = new URLSearchParams(window.location.search);
  } catch (e) {
    params = { get: function () { return null; } };
  }

  var ukolParam = params.get("ukol");
  var aktivni = ukolParam !== null && ukolParam !== "" && ukolParam !== "0";
  var vRamci = false;
  try {
    vRamci = window.parent && window.parent !== window;
  } catch (e) {
    vRamci = true;
  }

  function cislo(nazev, vychozi, min, max) {
    var raw = params.get(nazev);
    if (raw === null || raw === "") return vychozi;
    var n = parseInt(raw, 10);
    if (!isFinite(n)) return vychozi;
    if (typeof min === "number") n = Math.max(min, n);
    if (typeof max === "number") n = Math.min(max, n);
    return n;
  }

  function text(nazev, vychozi) {
    var raw = params.get(nazev);
    return raw === null || raw === "" ? vychozi : raw;
  }

  var api = {
    verze: VERZE,
    /** Je simulace otevřená v režimu úkolu? */
    aktivni: aktivni,
    /** Hodnota parametru ukol ("1" = výchozí úkol simulace). */
    ukol: aktivni ? ukolParam : null,
    /** Neprůhledný identifikátor zadání od hostitele; vrací se v každé zprávě. */
    zadani: aktivni ? params.get("zadani") || null : null,
    vRamci: vRamci,
    cislo: cislo,
    text: text,
    /** Je požadovaný úkol tento? `ukol=1` znamená výchozí úkol simulace. */
    je: function (id, vychozi) {
      if (!aktivni) return false;
      if (ukolParam === id) return true;
      return Boolean(vychozi) && (ukolParam === "1" || ukolParam === "true");
    },
    start: start,
  };
  window.VBUkol = api;

  if (!aktivni) return;

  document.documentElement.classList.add("vb-ukol");
  nactiStyl();

  var beh = Math.random().toString(36).slice(2, 10);
  var aktualni = null;
  var posledniZprava = null;

  function nactiStyl() {
    var css =
      // Navigace ven ze simulace a QR do režimu úkolu nepatří.
      ".vb-ukol .hub-back-to-sims,.vb-ukol .sim-back,.vb-ukol .sim-qr-btn," +
      ".vb-ukol [data-ukol-skryt]{display:none !important}" +
      ".vb-ukol-stav{position:fixed;z-index:2147483000;left:50%;top:10px;transform:translateX(-50%);" +
      "display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:7px 14px;border-radius:999px;" +
      "background:rgba(15,23,42,.92);color:#f8fafc;font:600 14px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;" +
      "box-shadow:0 6px 20px rgba(0,0,0,.28);pointer-events:none;white-space:nowrap}" +
      ".vb-ukol-stav__nazev{overflow:hidden;text-overflow:ellipsis;opacity:.85;font-weight:500}" +
      ".vb-ukol-stav__tecky{display:flex;gap:4px}" +
      ".vb-ukol-stav__tecka{width:9px;height:9px;border-radius:50%;background:rgba(248,250,252,.28)}" +
      ".vb-ukol-stav__tecka.je-ok{background:#34d399}" +
      ".vb-ukol-stav__tecka.je-pozde{background:#fbbf24}" +
      ".vb-ukol-stav__tecka.je-zle{background:#f87171}" +
      ".vb-ukol-konec{position:fixed;z-index:2147483001;inset:0;display:flex;align-items:center;justify-content:center;" +
      "padding:16px;background:rgba(15,23,42,.55);font:400 16px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
      ".vb-ukol-konec__karta{width:min(420px,100%);padding:26px 24px 22px;border-radius:20px;background:#fff;color:#0f172a;" +
      "text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.35)}" +
      ".vb-ukol-konec__nadpis{margin:0 0 6px;font-size:24px;font-weight:800}" +
      ".vb-ukol-konec__skore{margin:10px 0 4px;font-size:44px;font-weight:800;line-height:1.1;color:#059669}" +
      ".vb-ukol-konec__popis{margin:0;color:#475569}" +
      ".vb-ukol-konec__ulozeno{margin:12px 0 0;font-size:14px;color:#059669;min-height:20px}" +
      ".vb-ukol-konec__tlacitka{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:16px}" +
      ".vb-ukol-konec__tl{appearance:none;border:0;border-radius:12px;padding:11px 18px;font:600 15px/1 inherit;cursor:pointer;" +
      "background:#e2e8f0;color:#0f172a}" +
      ".vb-ukol-konec__tl--hlavni{background:#0f172a;color:#fff}";
    var style = document.createElement("style");
    style.setAttribute("data-vb-ukol", "");
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function zaokrouhli(n) {
    return Math.round(n * 100) / 100;
  }

  function formatCislo(n) {
    return String(zaokrouhli(n)).replace(".", ",");
  }

  function formatCas(ms) {
    var s = Math.round(ms / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    return m > 0 ? m + " min " + s + " s" : s + " s";
  }

  function posli(type, navic) {
    if (!aktualni) return;
    var zprava = aktualni.snimek();
    zprava.type = type;
    if (navic) {
      for (var k in navic) {
        if (Object.prototype.hasOwnProperty.call(navic, k)) zprava[k] = navic[k];
      }
    }
    posledniZprava = zprava;
    try {
      window.dispatchEvent(new CustomEvent("vb-sim-ukol", { detail: zprava }));
    } catch (e) {
      /* starý prohlížeč */
    }
    if (vRamci) {
      try {
        // Výsledek není tajný a hostitel může běžet na více adresách; příjemce si
        // ověřuje event.origin (simulace.vividbooks.com) sám.
        window.parent.postMessage(zprava, "*");
      } catch (e) {
        /* rodič nedostupný */
      }
    }
  }

  window.addEventListener("message", function (ev) {
    var data = ev && ev.data;
    if (!data || typeof data !== "object") return;
    if (vRamci && ev.source !== window.parent) return;
    if (data.type === "vb-sim-hello") {
      // Hostitel se připojil později než simulace: pošli mu znovu poslední stav.
      if (posledniZprava && vRamci) {
        try {
          window.parent.postMessage(posledniZprava, "*");
        } catch (e) {
          /* nic */
        }
      }
    } else if (data.type === "vb-sim-saved") {
      if (aktualni && (!data.beh || data.beh === beh)) aktualni.ulozeno();
    }
  });

  /**
   * Založí úkol. `polozky` je seznam { id, nazev } nebo počet položek.
   * Vrací objekt s metodami odpoved(), vzdano(), hotovo(), stav().
   */
  function start(cfg) {
    cfg = cfg || {};
    var seznam = [];
    if (typeof cfg.polozky === "number") {
      for (var i = 0; i < cfg.polozky; i += 1) seznam.push({ id: String(i + 1), nazev: "" });
    } else if (Array.isArray(cfg.polozky)) {
      seznam = cfg.polozky.map(function (p, idx) {
        return typeof p === "string" ? { id: p, nazev: "" } : { id: String(p.id != null ? p.id : idx + 1), nazev: p.nazev || "" };
      });
    }
    if (!seznam.length) seznam.push({ id: "1", nazev: "" });

    var polozky = seznam.map(function (p) {
      return {
        id: p.id,
        nazev: p.nazev,
        pokusy: 0,
        vyreseno: false,
        uzavreno: false,
        napoprve: false,
        body: 0,
        odpoved: null,
        spravna: null,
      };
    });
    var podleId = {};
    polozky.forEach(function (p) {
      podleId[p.id] = p;
    });

    var zacatek = Date.now();
    var konec = null;
    var hotovo = false;
    var stavEl = null;
    var konecEl = null;
    var ulozenoEl = null;
    var jeUlozeno = false;

    var ukol = {
      sim: cfg.sim || "",
      id: cfg.ukol || (api.ukol === "1" ? "" : api.ukol) || "",
      nazev: cfg.nazev || "",

      /** Aktuální stav ve tvaru, v jakém odchází v každé zprávě. */
      snimek: function () {
        var skore = 0;
        var vyreseno = 0;
        var uzavreno = 0;
        polozky.forEach(function (p) {
          skore += p.body;
          if (p.vyreseno) vyreseno += 1;
          if (p.uzavreno) uzavreno += 1;
        });
        return {
          zdroj: "vb-simulace",
          verze: VERZE,
          type: "",
          sim: ukol.sim,
          ukol: ukol.id,
          nazev: ukol.nazev,
          zadani: api.zadani,
          beh: beh,
          hotovo: hotovo,
          skore: zaokrouhli(skore),
          max: polozky.length,
          vyreseno: vyreseno,
          uzavreno: uzavreno,
          casMs: (konec || Date.now()) - zacatek,
          polozky: polozky.map(function (p) {
            return {
              id: p.id,
              nazev: p.nazev,
              pokusy: p.pokusy,
              vyreseno: p.vyreseno,
              uzavreno: p.uzavreno,
              napoprve: p.napoprve,
              body: zaokrouhli(p.body),
              odpoved: p.odpoved,
              spravna: p.spravna,
            };
          }),
        };
      },

      stav: function () {
        return ukol.snimek();
      },

      polozka: function (id) {
        var p = podleId[String(id)];
        return p ? { id: p.id, pokusy: p.pokusy, vyreseno: p.vyreseno, uzavreno: p.uzavreno, body: p.body } : null;
      },

      /** Id první položky, která ještě není uzavřená (null = všechno hotovo). */
      dalsi: function () {
        for (var i = 0; i < polozky.length; i += 1) {
          if (!polozky[i].uzavreno) return polozky[i].id;
        }
        return null;
      },

      /**
       * Žák odpověděl na položku.
       *  spravne  – je odpověď správně?
       *  body     – 0..1, částečné body (např. shoda barev 0,87). Bez něj 1 za správně, 0 za špatně.
       *  uzavrit  – položku uzavřít i při špatné odpovědi (úkoly „jeden pokus“).
       *  odpoved, spravna – text pro učitele (co žák zadal / co bylo správně).
       * Do skóre se počítá jen PRVNÍ pokus o položku; další pokusy jen zvyšují `pokusy`.
       */
      odpoved: function (id, o) {
        o = o || {};
        var p = podleId[String(id)];
        if (!p || hotovo) return;
        if (p.uzavreno) return;
        p.pokusy += 1;
        var spravne = Boolean(o.spravne);
        if (p.pokusy === 1) {
          var body = typeof o.body === "number" ? Math.max(0, Math.min(1, o.body)) : spravne ? 1 : 0;
          p.body = body;
          p.napoprve = spravne;
          if (o.odpoved != null) p.odpoved = String(o.odpoved);
        }
        if (o.spravna != null) p.spravna = String(o.spravna);
        if (spravne) p.vyreseno = true;
        if (spravne || o.uzavrit) p.uzavreno = true;
        vykresliStav();
        posli("vb-sim-answer", {
          polozka: p.id,
          spravne: spravne,
          pokus: p.pokusy,
          odpoved: o.odpoved != null ? String(o.odpoved) : null,
        });
        if (ukol.dalsi() === null && !cfg.rucniKonec) ukol.hotovo();
      },

      /** Žák si nechal ukázat řešení: položka se uzavře bez bodů (pokud už body nemá). */
      vzdano: function (id) {
        var p = podleId[String(id)];
        if (!p || hotovo || p.uzavreno) return;
        if (p.pokusy === 0) p.pokusy = 1;
        p.uzavreno = true;
        vykresliStav();
        posli("vb-sim-answer", { polozka: p.id, spravne: false, pokus: p.pokusy, vzdano: true, odpoved: null });
        if (ukol.dalsi() === null && !cfg.rucniKonec) ukol.hotovo();
      },

      /** Úkol je u konce: pošle výsledek a ukáže shrnutí. */
      hotovo: function () {
        if (hotovo) return;
        hotovo = true;
        konec = Date.now();
        polozky.forEach(function (p) {
          p.uzavreno = true;
        });
        vykresliStav();
        posli("vb-sim-done");
        // Simulace obvykle slaví sama (konfety); shrnutí přijde až po nich.
        window.setTimeout(ukazKonec, typeof cfg.prodlevaKonce === "number" ? cfg.prodlevaKonce : 1400);
      },

      ulozeno: function () {
        jeUlozeno = true;
        if (ulozenoEl) ulozenoEl.textContent = "Výsledek je uložený.";
      },

      jeHotovo: function () {
        return hotovo;
      },
    };

    function vykresliStav() {
      if (!stavEl) {
        stavEl = document.createElement("div");
        stavEl.className = "vb-ukol-stav";
        stavEl.setAttribute("role", "status");
        (document.body || document.documentElement).appendChild(stavEl);
      }
      var uzavreno = polozky.filter(function (p) {
        return p.uzavreno;
      }).length;
      var html = hotovo
        ? "<span>Úkol hotový</span>"
        : "<span>Úkol " + Math.min(uzavreno + 1, polozky.length) + " / " + polozky.length + "</span>";
      if (polozky.length > 1 && polozky.length <= 12) {
        html += '<span class="vb-ukol-stav__tecky">';
        polozky.forEach(function (p) {
          var trida = "";
          if (p.uzavreno) trida = p.body >= 0.995 ? " je-ok" : p.vyreseno || p.body > 0 ? " je-pozde" : " je-zle";
          html += '<span class="vb-ukol-stav__tecka' + trida + '"></span>';
        });
        html += "</span>";
      }
      stavEl.innerHTML = html;
    }

    function ukazKonec() {
      if (konecEl) return;
      var s = ukol.snimek();
      konecEl = document.createElement("div");
      konecEl.className = "vb-ukol-konec";
      konecEl.setAttribute("role", "dialog");
      konecEl.setAttribute("aria-modal", "true");
      konecEl.setAttribute("aria-label", "Výsledek úkolu");
      var karta = document.createElement("div");
      karta.className = "vb-ukol-konec__karta";
      var popis =
        typeof cfg.popisVysledku === "function"
          ? cfg.popisVysledku(s)
          : s.max === 1
            ? s.skore >= 0.995
              ? "Správně napoprvé."
              : "Správně na " + s.polozky[0].pokusy + ". pokus."
            : "správně napoprvé";
      karta.innerHTML =
        '<h2 class="vb-ukol-konec__nadpis">Hotovo!</h2>' +
        '<p class="vb-ukol-konec__skore">' +
        (s.max === 1 && typeof cfg.popisVysledku !== "function" ? (s.skore >= 0.995 ? "✓" : formatCislo(s.skore * 100) + " %") : formatCislo(s.skore) + " z " + s.max) +
        "</p>" +
        '<p class="vb-ukol-konec__popis"></p>' +
        '<p class="vb-ukol-konec__popis">Čas: ' +
        formatCas(s.casMs) +
        "</p>" +
        '<p class="vb-ukol-konec__ulozeno"></p>' +
        '<div class="vb-ukol-konec__tlacitka">' +
        '<button type="button" class="vb-ukol-konec__tl" data-akce="znovu">Zkusit znovu</button>' +
        '<button type="button" class="vb-ukol-konec__tl vb-ukol-konec__tl--hlavni" data-akce="zavrit">Zavřít</button>' +
        "</div>";
      karta.querySelector(".vb-ukol-konec__popis").textContent = popis;
      ulozenoEl = karta.querySelector(".vb-ukol-konec__ulozeno");
      if (jeUlozeno) ulozenoEl.textContent = "Výsledek je uložený.";
      karta.querySelector('[data-akce="znovu"]').addEventListener("click", function () {
        window.location.reload();
      });
      karta.querySelector('[data-akce="zavrit"]').addEventListener("click", function () {
        konecEl.remove();
      });
      konecEl.appendChild(karta);
      (document.body || document.documentElement).appendChild(konecEl);
    }

    aktualni = ukol;
    var pripraveno = function () {
      vykresliStav();
      posli("vb-sim-ready");
    };
    if (document.body) pripraveno();
    else document.addEventListener("DOMContentLoaded", pripraveno);
    return ukol;
  }
})();
