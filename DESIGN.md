---
name: Farmakoskop
description: Ściąga lekarza przy recepcie – refundacja, S, nerki i zamienniki w kilka sekund.
colors:
  atrament: "#2563eb"
  atrament-blady: "#e8efff"
  tlo: "#f7f5f0"
  powierzchnia: "#fffefb"
  powierzchnia-2: "#f1eee7"
  obramowanie: "#e5e0d6"
  tekst: "#211f1b"
  tekst-wyciszony: "#686257"
  ostrzezenie: "#c2410c"
  zakreslacz: "#fff7d6"
  polskie-tlo: "#f1f6fe"
  polskie-tlo-hover: "#e3edfc"
  rf-ryczalt: "#047857"
  rf-ryczalt-tlo: "#d1fae5"
  rf-30: "#1d4ed8"
  rf-30-tlo: "#dbeafe"
  rf-50: "#b45309"
  rf-50-tlo: "#fef3c7"
  rf-100: "#475569"
  rf-100-tlo: "#e2e8f0"
  rf-bezplatny: "#7e22ce"
  rf-bezplatny-tlo: "#f3e8ff"
  nerki-bez-korekty: "#15803d"
  nerki-bez-korekty-tlo: "#dcfce7"
  nerki-korekta: "#c2410c"
  nerki-korekta-tlo: "#ffedd5"
  nerki-ostroznie: "#a16207"
  nerki-ostroznie-tlo: "#fef9c3"
  nerki-brak-danych: "#64748b"
  nerki-brak-danych-tlo: "#f1f5f9"
  s-pelne: "#15803d"
  s-czesciowe: "#c2410c"
  dz-ciaza: "#0e7490"
  c-dzieci: "#be185d"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 700
    lineHeight: 1.25
  title-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.02rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  body-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
  badge:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.5
  mono:
    fontFamily: "ui-monospace, Menlo, Consolas, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "6px"
  "3": "8px"
  "4": "12px"
  "5": "14px"
  "6": "16px"
  "7": "20px"
  "8": "24px"
components:
  button:
    backgroundColor: "{colors.powierzchnia}"
    textColor: "{colors.tekst}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  button-ghost:
    textColor: "{colors.tekst}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  button-accent:
    backgroundColor: "{colors.atrament}"
    textColor: "{colors.powierzchnia}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  button-sm:
    rounded: "{rounded.md}"
    padding: "3px 9px"
    typography: "{typography.body-sm}"
  input-search:
    backgroundColor: "{colors.powierzchnia-2}"
    textColor: "{colors.tekst}"
    rounded: "9px"
    padding: "9px 12px"
  input-search-home:
    backgroundColor: "{colors.powierzchnia}"
    textColor: "{colors.tekst}"
    rounded: "{rounded.xl}"
    padding: "14px 16px 14px 48px"
  input-form:
    backgroundColor: "{colors.powierzchnia}"
    textColor: "{colors.tekst}"
    rounded: "7px"
    padding: "7px 9px"
  card:
    backgroundColor: "{colors.powierzchnia}"
    rounded: "{rounded.lg}"
    padding: "14px 16px"
  chip:
    backgroundColor: "{colors.powierzchnia-2}"
    textColor: "{colors.tekst}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
  chip-on:
    backgroundColor: "{colors.atrament}"
    textColor: "{colors.powierzchnia}"
    rounded: "{rounded.pill}"
  badge-refundacja-ryczalt:
    backgroundColor: "{colors.rf-ryczalt-tlo}"
    textColor: "{colors.rf-ryczalt}"
    rounded: "{rounded.sm}"
    padding: "1px 7px"
    typography: "{typography.badge}"
  badge-s-pelne:
    backgroundColor: "{colors.s-pelne}"
    textColor: "{colors.powierzchnia}"
    rounded: "{rounded.sm}"
    padding: "1px 7px"
  badge-s-czesciowe:
    textColor: "{colors.s-czesciowe}"
    rounded: "{rounded.sm}"
    padding: "1px 7px"
  nav-link:
    textColor: "{colors.tekst}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  nav-link-active:
    backgroundColor: "{colors.atrament-blady}"
    textColor: "{colors.atrament}"
    rounded: "{rounded.sm}"
  tab-active:
    backgroundColor: "{colors.atrament-blady}"
    textColor: "{colors.atrament}"
    rounded: "{rounded.sm}"
    padding: "5px 12px"
  modal:
    backgroundColor: "{colors.powierzchnia}"
    rounded: "{rounded.xl}"
    padding: "20px 22px"
    width: "720px"
  drawer:
    backgroundColor: "{colors.powierzchnia}"
    padding: "16px 22px 40px"
    width: "560px"
  copy-value:
    textColor: "{colors.tekst}"
    rounded: "{rounded.md}"
    padding: "2px 6px"
  toast:
    backgroundColor: "{colors.tekst}"
    textColor: "{colors.tlo}"
    rounded: "9px"
    padding: "9px 16px"
---

# Design System: Farmakoskop

<!-- impeccable:design-map -->
Name: Farmakoskop
Colors: primary: atrament #2563eb; secondary: rf-ryczalt #047857; tertiary: zakreslacz #fff7d6; neutral: tlo #f7f5f0; primary: atrament-blady #e8efff; secondary: rf-ryczalt-tlo #d1fae5 (+34 more in the sidecar)
Fonts: system-ui (headline, title, title-sm, body, body-sm, label, badge); ui-monospace (mono)
Spacing: 1 4px, 2 6px, 3 8px, 4 12px, 5 14px, 6 16px, 7 20px, 8 24px
Radius: xs 4px, sm 6px, md 8px, lg 10px, xl 12px, pill 999px
North Star: "Ściąga przy recepcie"
Rules:
- The Meaning-Only Color Rule. Kolor poza Atramentem wolno użyć tylko wtedy, gdy koduje fakt kliniczny lub refundacyjny.
- The Paired Code Rule. Każdy nowy kod danych dostaje parę: nasycony tekst + blade tło w jasnym motywie i jasny tekst + ciemne tło w ciemnym.
- The Paper Rule. Neutrale (tło, powierzchnie, obramowania, tekst, przyciemnienie pod nakładkami `--scrim`) są ciepłe: biel papieru w jasnym motywie, ciepły grafit w ciemnym.
- The 12px Floor Rule. Tekst czytany nigdy nie schodzi poniżej 12px; drobne rozmiary zapisuj jako `max(12px, .85em)`.
- The Weight Over Size Rule. Hierarchię w wierszu leku buduj wagą (400/600/700) i kolorem wyciszonym, nie powiększaniem tekstu.
- The One Screen Answer Rule. Odpowiedź na typowe pytanie przy recepcie ma być widoczna bez przewijania i bez otwierania drugiego widoku przy 1440px; szczegóły idą do tooltipa lub szuflady, nie do nowej strony.
- The Click-To-Copy Result Rule. Wynik narzędzia sam jest przyciskiem kopiowania: hover = Powierzchnia 2, ikona kopiowania po prawej przy hover/fokusie, title „Kliknij, aby skopiować”; bez osobnego przycisku „Kopiuj wynik”.
- The Flat-By-Default Rule. Treść leży płasko: karta to obramowanie + Powierzchnia, bez cienia.
Elevation:
- Nakładka: --shadow-lg
- Spoczynek: --shadow
Don't:
- Don't dodawaj cienia do kart i innych elementów treści; cień tylko dla nakładek.
- Don't używaj kolorów kodów danych (refundacja, nerki, S) do dekoracji, nagłówków ani akcentów marki.
- Don't używaj emoji flag w interfejsie; tylko `DB.flag()`.
- Don't wprowadzaj drugiego koloru interakcji ani gradientów.
- Don't dodawaj webfontów bez potrzeby; stack technologiczny jest dowolny (decyzja z 17.12.2026), ale wygląd ma pozostać spójny.
- Don't zmieniaj kodu S* na wypełnioną odznakę; jego pustość jest znaczeniem.
- Don't przenoś szczegółów do nowych widoków, gdy mieszczą się w tooltipie lub szufladzie.
Map: css/style.css
Map: img/flagi/
Full: .impeccable/design-full.md (read a section when you need its detail)
