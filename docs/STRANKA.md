# Simulace jako stránka Vividboardu – režim `?stranka=`

V Procvičování žáka je simulace jedna z osmi otázek kola. Nemá působit jako cizí okno: **zadání, pole pro odpověď, tlačítko Odpovědět i vyhodnocení kreslí Vividboard**, simulace dodá jen pracovní plochu. Bez parametru se simulace chová přesně jako dosud. (Režim `?ukol=` pro zadávání třídě je něco jiného, viz `ZADAVANI.md`.)

## Adresa

`https://simulace.vividbooks.com/<složka>/?stranka=<otázka>&<parametry>` – jedna adresa = jedna otázka s jednou odpovědí. Parametry určují zadání (který předmět, jaké hodnoty). **Správnou odpověď simulace nedostává ani neposílá**; klíč drží Vividbooks Ultra (`practice-simulations.ts`).

## Co má plocha splnit

1. Zůstane jen to, co žák k téhle otázce potřebuje. Pryč je panel, nadpis, nápovědy, vlastní pole a Ověřit, přepínače režimů, výběr předmětů, zvětšení, odkaz Zpět, QR a vše, co prozrazuje odpověď (i v `alt` a `aria-label`).
2. Pozadí je průhledné (Vividboard má pod plochou světle šedomodrou `#F3F6FB`), žádné krémové ani tmavé plátno, rámečky a stíny okolo plochy.
3. Obsah vyplní rámec a vejde se do něj bez posouvání: na počítači asi 976 × 545, na telefonu asi 330 × 380 (na výšku!) a na šířku 640 × 300. Po změně velikosti se přeskládá.
4. Měřítko musí sedět při každé velikosti: předmět i měřidlo zmenšuje společný násobek, ne každé zvlášť (`vw`, `%`, `max-width`).
5. Ovládání prstem: cíle aspoň 44 px, žádná akce jen na najetí myší, `touch-action: none` na tažených věcech.
6. Texty v ploše česky, písmo Fenomen Sans, barva textu `#4E5871`, čitelné i na telefonu (aspoň 12 px skutečně zobrazených). Tlačítka plochy třídou `vb-tl` (vedlejší `vb-tl vb-tl--vedlejsi`), lišta dole třídou `vb-lista`.
7. Začátek je připravený k práci: žák hned vidí, čeho se má chytit. Nic se nespouští samo, pokud to není podstata úlohy.

## Skript `shared/sim-stranka.js`

Načítá se v `<head>` (`<script src="../shared/sim-stranka.js"></script>`), aby se panel ani neukázal. Na `<html>` dá třídu `vb-stranka`, podle které se v CSS skrývá a přeskládává.

| | |
|---|---|
| `VBStranka.aktivni`, `.otazka`, `.je(id)` | Běží režim stránky, která otázka. |
| `VBStranka.text(nazev, vychozi)`, `.cislo(nazev, vychozi)` | Parametry adresy. |
| `VBStranka.pripraveno()` | Plocha je nakreslená, Vividboard schová načítání. **Povinné**, do 15 s. |
| `VBStranka.stav(hodnota, splneno)` | Jen když odpovědí je plocha sama (graf, namíchaná barva). `hodnota` = krátký český popis toho, co je na ploše, nebo `null`, když ještě není co odevzdat; `splneno` = je to správně. Volá se po každé změně. Plocha sama nic nevyhodnocuje a neprozrazuje. |
| `VBStranka.poVyhodnoceni(fn)` | `fn(spravne)` po odevzdání: zamknout plochu, případně ukázat řešení. |

Zprávy: ven `vb-stranka-pripravena`, `vb-stranka-stav {hodnota, splneno}`; dovnitř `vb-stranka-ahoj`, `vb-stranka-vyhodnoceno {spravne}`. Příjemce ověřuje `event.origin`.

Vzor: `mereni_delka/index.html` (hledej `vb-stranka` a `startPage`).
