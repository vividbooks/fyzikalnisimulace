# Zadávání simulací třídě – režim úkolu

**Stav: NÁVRH, čeká na schválení.** Zatím není zapojená žádná simulace; hotový je jen koncept sdíleného skriptu `shared/sim-ukol.js`.

Cíl: vestavěné úkoly a kvízy simulací jdou zadat třídě z modulu Moje třída ve Vividbooks Ultra. Simulace se otevře rovnou v úkolu a průběh i výsledek hlásí stránce, která ji vložila do iframe. Bez parametru v adrese se simulace chová přesně jako dosud.

## 1. Adresa

```
https://simulace.vividbooks.com/<složka>/?ukol=<id>&zadani=<token>&pocet=<n>
```

| Parametr | Význam |
|---|---|
| `ukol` | Id úkolu v simulaci (viz tabulka dole). `ukol=1` = výchozí úkol simulace. Bez parametru běží simulace běžně. |
| `zadani` | Nepovinný neprůhledný text od hostitele (id zadání). Simulace mu nerozumí, jen ho vrací v každé zprávě. |
| `pocet` | Nepovinný počet položek u úkolů s generátorem (Objem, Obsah, Tlak, Kladkostroj, Míchání barev). Výchozí hodnota je u každé simulace v tabulce. |

Rozcestník (`/#/sim/<id>`) simulace jen přesměrovává do složky a parametry přitom zahazuje. Buď bude Vividbooks Ultra pro zadání používat adresu složky, nebo se rozcestník upraví, aby `?ukol=…` předal dál (malá úprava, navrhuji udělat).

## 2. Co se v režimu úkolu změní (ve všech simulacích stejně)

- Simulace se otevře rovnou v úkolu; volné hraní a ostatní režimy, které k úkolu nepatří, jsou skryté.
- Skrytý je odkaz „Zpět“ na rozcestník a tlačítko QR.
- Úkol je vždy **seznam položek** (otázky, předměty k zvážení, kvádry…) s pevným počtem. Simulace, které dnes generují úlohy donekonečna, dostanou pevný počet.
- Nahoře je vidět průběh („Úkol 2 / 5“ a tečky: zelená = správně napoprvé, žlutá = správně až později, červená = nevyřešeno).
- Po poslední položce se ukáže shrnutí („4 z 5 správně napoprvé“, čas, Zkusit znovu / Zavřít). Dnes žádná simulace konec ani skóre nemá, proto je shrnutí společné ze sdíleného skriptu.
- Tlačítka, která prozrazují řešení („Ukázat řešení“ v Kladkostroji), položku uzavřou bez bodů.

## 3. Skóre

- Každá položka dává 0 až 1 bod. **Počítá se první pokus**: správně napoprvé = 1, jinak 0. Žák může zkoušet dál, dokud položku nevyřeší (učí se), ale skóre už se nemění; počet pokusů se hlásí zvlášť.
- U úkolů, kde je výsledkem přesnost (Míchání barev, Těžiště), je bod částečný (shoda 87 % = 0,87).
- `skore` = součet bodů, `max` = počet položek. Úkol je `hotovo`, když jsou všechny položky uzavřené.

## 4. Zprávy ven (`window.parent.postMessage`)

Každá zpráva nese **celý aktuální stav**, takže příjemci stačí pamatovat si poslední zprávu a ztracená zpráva nic nerozbije.

| `type` | Kdy |
|---|---|
| `vb-sim-ready` | Úkol je načtený a připravený (začíná se měřit čas). |
| `vb-sim-answer` | Žák odpověděl na položku (navíc pole `polozka`, `spravne`, `pokus`, `odpoved`). |
| `vb-sim-done` | Úkol je hotový; konečný výsledek. |

```json
{
  "zdroj": "vb-simulace", "verze": 1, "type": "vb-sim-done",
  "sim": "druhy_pohybu", "ukol": "kviz", "nazev": "Urči druh pohybu",
  "zadani": "abc123", "beh": "k3j9x0aa",
  "hotovo": true, "skore": 3, "max": 4, "vyreseno": 4, "uzavreno": 4, "casMs": 95400,
  "polozky": [
    { "id": "cervena", "nazev": "Červená kulička", "pokusy": 1, "vyreseno": true,
      "napoprve": true, "body": 1, "odpoved": "přímočarý, rovnoměrný", "spravna": "přímočarý, rovnoměrný" }
  ]
}
```

`beh` je náhodné id jednoho načtení stránky („Zkusit znovu“ = nový běh); hostitel se sám rozhodne, který běh počítá.

Zprávy dovnitř (nepovinné, od rodiče):

| `type` | Význam |
|---|---|
| `vb-sim-hello` | Hostitel se připojil později; simulace zopakuje poslední zprávu. |
| `vb-sim-saved` | Hostitel výsledek uložil; ve shrnutí se ukáže „Výsledek je uložený.“ |

Zprávy se posílají s cílem `*` (výsledek není tajný a hostitel běží na více adresách). **Příjemce musí ověřit `event.origin === "https://simulace.vividbooks.com"`** a `data.zdroj === "vb-simulace"`.

Převod na výsledek žáka ve Vividbooks Ultra (`QuizSessionResult`): `totalCorrect` = `skore`, `totalQuestions` = `max`, `timeSpentMs` = `casMs`, `responses` = `polozky` (`isCorrect` = `napoprve`).

## 5. Sdílený skript `shared/sim-ukol.js`

Jeden soubor bez závislostí, načítá se před skriptem simulace. Bez parametru `ukol` jen nastaví `VBUkol.aktivni = false`.

```js
if (VBUkol.je("kviz", true)) {            // ?ukol=kviz, nebo ?ukol=1 (výchozí úkol)
  const ukol = VBUkol.start({
    sim: "druhy_pohybu", ukol: "kviz", nazev: "Urči druh pohybu",
    polozky: [{ id: "cervena", nazev: "Červená kulička" }, /* … */],   // nebo číslo
  });
  // …ve vyhodnocovací funkci simulace:
  ukol.odpoved("cervena", { spravne: true, odpoved: "přímočarý, rovnoměrný" });
}
```

O průběh, shrnutí, skrytí navigace, čas a odesílání zpráv se stará skript. Simulace jen (1) přepne do svého úkolu, (2) skryje, co k němu nepatří (`data-ukol-skryt`), (3) zavolá `odpoved()` tam, kde už dnes rozhoduje správně/špatně.

## 6. Simulace a jejich úkoly

### Zapojit (17)

| Simulace (id) | `ukol` | Co žák dělá | Položky | Poznámka |
|---|---|---|---|---|
| Stlačování látek (`stlacovani_latek`) | `kviz` | Přiřazuje vlastnosti ke skupenstvím | 7 vlastností | Položka je správně, když má vlastnost přesně ta správná skupenství při první kontrole. |
| Páka (`paka`) | `kviz` | Dopočítá počet závaží nebo vzdálenost | 5 otázek | Jen kvíz; badatelská část a závěrečná otázka se nevyhodnocují a v úkolu nebudou. Návrat šipkou nesmí otázku přegenerovat. |
| Kladkostroj (`kladkostroj`) | `kviz` | Doplní síly v N u šipek | 3 scény (`pocet`) | Bod za scénu = podíl políček správně napoprvé. „Ukázat řešení“ scénu uzavře bez bodů. |
| Druhy pohybů (`druhy_pohybu`) | `kviz` | Určí tvar dráhy a rovnoměrnost | 4 kuličky | Bez šedé (náhodné) kuličky. |
| Siloměr (`silomer_2`) | `tiha` | Zavěsí předmět, určí tíhu a hmotnost | 4 předměty | Na Zemi; položka správně = obě pole správně napoprvé. Přepínání prostředí skryté. |
| Tlak (`tlak`) | `vypocty` | Dopočítá tlak, tíhu, plochu | 3 (po jedné) | Záložka „Laboratoř“ skrytá; po správné odpovědi další typ. |
| Míchání barev (`michani-barev`) | `rgb`, `cmy` | Namíchá cílovou barvu | 3 barvy (`pocet`) | Režim Test; bod = shoda při prvním vyhodnocení (částečný). Po vyhodnocení se ukáže řešení a jde se dál. |
| Měření času (`mereni_casu`) | `stopky` | Změří dobu kyvu a tepu | 2 | Otevře se rovnou záložka Stopky. |
| Měření hmotnosti (`mereni_hmotnost`) | `vazeni` | Zváží 5 potravin | 5 | Atribut `alt` obrázků dnes prozrazuje hmotnost – v úkolu ho odstranit. |
| Měření délky (`mereni_delka`) | `mereni` | Změří 4 délky pravítkem | 4 | Režim Rostlina skrytý. Vyhodnocuje se při opuštění pole → první *vyplněná* hodnota je první pokus. |
| Decimálka (`decimalka`) | `vazeni` | Zváží 4 předměty | 4 | |
| Objem (`objem`) | `kvadr` | Poskládá kvádr, určí objem | 3 kvádry (`pocet`) | Rozměry zadání zamčené, „Nový kvádr“ nahradí automatický postup. |
| Obsah (`obsah`) | `obdelnik` | Poskládá obdélník, určí obsah | 3 obdélníky (`pocet`) | Stejně jako Objem. |
| Tření (`treni`) | `koeficient` | Určí součinitel tření | 3 dvojice materiálů | Dvojice pevně dané úkolem (dnes si je volí žák). |
| Rychlost (`rychlost`) | `graf` | Zanese pohyb psa do grafu | 2 (rovnoměrný, zpomalený) | Obě varianty stránky („po sekundách“ i „po metrech“); přepnutí mezi nimi v úkolu skryté. |
| Rychlost, dráha, čas (`auto_jizda`) | `vypocty` | Dopočítá rychlost, vzdálenost, čas | 3 (po jednom) | „Přibližně správně“ se počítá jako správně. |
| Těžiště (`teziste`) | `odhad` | Odhadne těžiště útvaru | 5 útvarů | Bod = přesnost prvního odhadu (částečný); pak se těžiště ukáže. |

### Zatím nechat (má úkol, ale jiné povahy)

| Simulace | Proč |
|---|---|
| Newtonovy pohybové zákony (`hra_newton`) | Hra s jasným koncem (mince 5/5, čas závodu). Zapojit jde (`ukol=mise`, `ukol=zavod`), ale výsledkem je čas, ne správně/špatně, a formulář rekordu posílá přezdívku do Google tabulky – v úkolu vypnout. Samostatný krok. |
| Geometrická optika (`optika_geometrie`) | Má vlastní zadávání úkolů a odevzdávání do Supabase (zděděné z Rýsování), nic nevyhodnocuje. V repozitáři je jen zkompilovaná aplikace, zdroják ne. |
| Hledání skutečného obrazu (`skutecny_obraz`) | „Badatelský úkol“ je jen text v dialogu; odpovědi se nikam nezadávají. Vyhodnocení by se muselo teprve vymyslet. |

### Bez úkolu (nelze zadat, dokud úkol nevznikne)

Graf pohybu, Graf, Hustota, Teplota, Skládání sil, Hydrostatická tlaková síla, Vztlaková síla, Plavání a potápění, Pascalův zákon, Hydraulické zařízení, Přetlak a podtlak, Čočky, Barevné vidění, Kinetická energie, Potenciální energie, Tepelná kapacita (obě verze), Přeměny energie, Tón, Reverse.

## 7. Co je potřeba ve Vividbooks Ultra (mimo tento repozitář)

1. Stránka žáka, která simulaci vloží do iframe (`…/<složka>/?ukol=…&zadani=…`), poslouchá `message`, ověří původ a poslední stav zapíše jako výsledek žáka v živé hodině / zadání třídy. Po uložení pošle zpět `vb-sim-saved`.
2. Položky „Fyzika“ v nabídce Zadat (`practice-apps.ts`): jedna položka na úkol z tabulky výše, případně jedna položka „Simulace“ s výběrem.
3. Katalog úkolů (id simulace, id úkolu, název, počet položek) – zrcadlo tabulky výše, podobně jako `physics-simulation-catalog.ts`.
4. Simulace nezná žáka ani třídu; identitu a ukládání řeší jen hostitel.

## 8. Známá omezení

- Znovunačtení stránky začne úkol od začátku (nový `beh`).
- Otevře-li žák adresu s `?ukol=` mimo iframe, úkol funguje, ale výsledek se nikam neodešle.
- Úkoly a odpovědi jsou v kódu stránky; žák, který umí číst zdroják, si řešení najde (stejně jako dnes).
