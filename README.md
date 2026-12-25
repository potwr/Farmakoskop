# Farmakoskop: leki, refundacja i zamienniki

Statyczna aplikacja (HTML + CSS + JavaScript + jQuery) do przeglądania leków z podziałem na kategorie, grupy i substancje. Pokazuje wskazania refundacyjne, uprawnienie S (65+), korektę dawki w niewydolności nerek i dane producenta. Dane są w plikach JSON w katalogu `data/`.

## Uruchomienie lokalne

Przeglądarka nie wczyta plików JSON, gdy `index.html` otworzysz dwuklikiem (`file://`). Uruchom lokalny serwer jednym z dwóch sposobów:

- **VS Code:** rozszerzenie *Live Server* → prawy klik na `index.html` → *Open with Live Server*.
- **Terminal** w katalogu projektu:
  ```
  python3 -m http.server 8000
  ```
  potem otwórz http://localhost:8000

## Publikacja na GitHub Pages

1. Utwórz repozytorium na GitHubie i wypchnij do niego ten katalog (`index.html` musi leżeć w głównym katalogu repozytorium).
2. W repozytorium: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Po chwili strona będzie dostępna pod adresem `https://<twoj-login>.github.io/<nazwa-repo>/`.

Każdy kolejny commit z podmienionymi plikami `data/*.json` automatycznie aktualizuje stronę.

## Struktura

```
index.html            strona
css/style.css         wygląd (jasny/ciemny motyw, wersja mobilna)
js/data.js            wczytywanie danych, indeksy, logika (sortowanie, S/S*, wyszukiwarka, walidacja)
js/render.js          generowanie widoków i odznak
js/app.js             routing (#/…), widoki, wyszukiwarka, dymki, filtry
js/editor.js          tryb Edycji: formularze i eksport JSON
data/kategorie.json   lista kategorii (nazwa, skrót, plik)
data/<kategoria>.json grupy → wskazania refundacyjne + substancje → leki
data/producenci.json  producenci (id, nazwa, kod kraju)
data/kraje.json       kody krajów → nazwa, flaga, czy UE
data/ustawienia.json  tagi rozpoznań
data/icd10.json       ściąga kodów ICD-10 (grupy → kod, nazwa, notatka, tagi rozpoznań)
```

## Jak dodać lek, wskazanie albo producenta

1. Otwórz aplikację i kliknij **✎ Edycja** w prawym górnym rogu.
2. Pojawią się przyciski:
   - w grupie: **+ Substancja**, **+ wskazanie** (panel wskazań), **+ lek** (na karcie substancji), **✎** przy substancji i wskazaniu;
   - w szczegółach leku: **✎ Edytuj** i **Usuń**;
   - w kategorii: **+ Grupa**; w Producentach: **+ Producent**.
   - w Kodach ICD-10: **+ Grupa**, **+ kod** i **✎** przy grupie i przy kodzie (zmiana grupy kodu, tagi rozpoznań, usuwanie).
3. Zmiany od razu widać w aplikacji i są zapamiętane w przeglądarce (szkic).
4. Kliknij **⇩ Eksport**, pobierz zmienione pliki i podmień je w katalogu `data/`.
5. Zrób commit i push. Po odświeżeniu strony szkic zniknie sam, bo pliki na dysku mają już tę treść.

### Formatowanie treści wskazań

Pole „Pełna treść wskazania” obsługuje prosty Markdown. Są też przyciski na pasku i podgląd na żywo.

| Wpisujesz | Efekt |
|---|---|
| `**HbA1c ≥ 7,5%**` | **pogrubienie** |
| `*tekst*` | *kursywa* (skrót Ctrl/Cmd + I) |
| `==BMI ≥30==` | wyróżnienie (podświetlenie) |
| `### Kryteria` | nagłówek |
| `- punkt` | punkt listy, który w checkliście staje się polem do zaznaczenia |
| `   - podpunkt` | podpunkt (wcięcie spacjami) |

Jeśli w formularzu leku wpiszesz nowego producenta, pojawi się wybór kraju i producent zostanie dodany automatycznie.

## Format danych (skrót)

```jsonc
// data/leki-hipotensyjne.json
{
  "id": "leki-hipotensyjne", "nazwa": "Hipotensyjne", "skrot": "NT",
  "grupy": [{
    "id": "b-bloker", "nazwa": "β-adrenolityki", "skrot": "β-bloker",
    "typ": "mono",                       // mono | zlozone | szczepionki
    "wskazania": [                       // osobne dla każdej grupy
      { "nr": 4, "etykieta": "HF NYHA II–IV", "tekst": "udokumentowana HF NYHA II-IV",
        "tagi": ["HF"], "pozaChPL": false }
    ],
    "substancje": [{
      "id": "karwedilol", "nazwa": "Karwedilol",
      "dawkowanie": "6,25–25 mg 1–2 × dz.",
      "nerki": { "korekta": "nie", "opis": "" },   // nie | tak | ostroznie | zalezy | null
      "sklad": ["…"],                               // tylko preparaty złożone
      "leki": [{
        "nazwa": "Avedol", "producent": "polpharma",
        "dawki": ["6,25 mg", "12,5 mg", "25 mg"],
        "refundacja": [ { "poziom": "30%", "wskazania": [4] } ],  // R | 30% | 50% | 100% | B
        "senior": "auto",     // "auto" = S we wszystkich wskazaniach refundacyjnych,
                              // [1, 2] = S tylko w tych (pokazuje się jako S*), false = brak S
        "sd": true,           // suplement diety (odznaka SD); opcjonalne
        "cena": 25            // liczba, {"min": 19, "max": 28} albo null
      }]
    }]
  }],
  "sciagi": [ { "tytul": "…", "kolumny": ["…"], "wiersze": [["…"]] } ]
}
```

Ściąga może mieć nagłówek dwupoziomowy: `"grupyKolumn": [{ "tekst": "", "span": 1 }, { "tekst": "Kaszel suchy", "span": 5 }, …]`. Grupa z pustym tekstem bierze nagłówek z `kolumny` na wysokość obu wierszy, pozostałe łączą kolejne kolumny pod wspólnym tytułem. Komórka może być obiektem `{ "tekst": "…", "info": "dymek po najechaniu" }`.

Źródło ściągi wpisuj w osobnym polu `"zrodlo": "ulotki i ChPL (mp.pl, doz.pl), grudzień 2026 r."` (bez słowa „Źródło:”, aplikacja dopisze je sama). Pokazuje się zawsze na dole, pod `uwagi`, oddzielone kreską. „Sprawdź bazę” wskazuje ściągi bez źródła.

### Materiały dla pacjentów

Materiały do wydruku i wręczenia pacjentowi. Tablica `"materialy"` w pliku kategorii (materiał przypisany do kategorii leków) albo w `data/sciagi-ogolne.json` (bez kategorii – sekcja „Pozostałe”). Spis wszystkich: `#/materialy`; w kategorii zakładka „Materiały dla pacjentów”.

```jsonc
"materialy": [{
  "tytul": "…", "podtytul": "…",           // podtytul opcjonalny
  "tresc": [
    { "typ": "naglowek", "tekst": "…" },
    { "typ": "akapit", "tekst": "… **pogrubienie** …" },
    { "typ": "lista", "elementy": ["…", "…"], "numerowana": false },
    { "typ": "tabela", "kolumny": ["…"], "wiersze": [["…"]] },   // jak tabela ściągi
    { "typ": "ramka", "tytul": "Ważne", "tekst": "…", "kolor": "uwaga" }  // kolor: "uwaga" | "info"
  ],
  "zrodlo": "…"                              // opcjonalne
}]
```

Tekst bloków to prosty Markdown jak w ściągach (`**pogrubienie**`, `*kursywa*`, `__podkreślenie__`, `\n` = nowa linia). Na stronie materiał to tylko przyciski „Otwórz” i „Pobierz” do gotowego PDF-a z folderu `materialy/`, wskazanego w polu `"pliki": [{ "plik", "opis"? }]`. PDF powstaje z `tresc` przy projektowaniu materiału (`node tools/materialy-pdf.mjs <id> <plik.pdf>`, działający serwer na porcie 8123); po zmianie treści trzeba go wygenerować ponownie. „Sprawdź bazę” wskazuje materiały bez treści.

### Przeziębienie: ściągi z rekordów i narzędzie doboru

Kategoria `przeziebienie` (`data/przeziebienie.json`) nie ma grup leków. Jedynym źródłem prawdy o preparatach jest drzewo `"preparaty"` (na górze pliku); z niego składają się cztery ściągi (ból gardła, katar, kaszel, przeciwgorączkowe) i działa narzędzie „Dobór leczenia infekcji GDO u dzieci” (`js/przeziebienie.js`). Zmieniasz preparat w jednym miejscu, a ściąga i narzędzie zmieniają się razem.

```jsonc
"preparaty": {
  "kaszel-suchy": {                       // objaw: gardlo | katar | kaszel-suchy | kaszel-mokry | goraczka
    "Dekstrometorfan": {                  // substancja (kolumna ściągi)
      "syrop": {                          // postać (z listy "postaci"); „postać · grupa” łączy pozycje w jedną linię komórki
        "od 2 lat": [                     // etykieta wiersza ściągi; z niej liczony zakres wieku
          "**Tussi Drill**",              // pozycja = tekst jak w tabeli: **nazwa** opis
          {"t": "**DexaPico**", "dodatek": "+ lipa", "wiekDo": "12 lat", "ograniczenie": "na zlecenie lekarza"}
        ]
      }
    }
  }
}
```

Wyjątki wpisujesz tylko przy konkretnej pozycji (obiekt z `"t"`): `wiekOd`, `wiekDo` (np. `"12 lat"`), `masaOd`, `masaDo` (kg), `dodatek`, `skladnik`, `ograniczenie`, `uwaga`. „do N lat” oznacza wiek N lat włącznie. Wpis ściągi w tym samym pliku ma `"zRekordow": { "objaw": [...] }` zamiast `wiersze`, a `kolumny` to obiekty `{ "tekst", "substancja"?, "objaw"?, "postac"? }` (filtr preparatów do kolumny). Dymki z dawkowaniem trzymaj w `"komorki": [{ "wiek", "kolumna", "info" }]`, a ostrzeżenia w `"ostrzezenia": [{ "objaw": [...], "tekst" }]`. „Sprawdź bazę” zgłasza preparat bez pasującej kolumny, z nieznaną postacią lub etykietą wieku.

## Sortowanie i wyróżnianie producentów

Tryb sortowania wybiera się w filtrach (domyślnie „Preferuj polskich producentów”, potem refundacja). Pozostałe: preferuj refundację, alfabetycznie wg leku lub producenta, cena rosnąco, najniższa dopłata pacjenta. Wyróżnienie tłem polskich producentów (kraj `PL`) włącza się checkboxem w filtrach. Filtr „Producent” to lista wielokrotnego wyboru z wyszukiwarką.

## Publikacja zmian (lokalnie)

Strona to GitHub Pages repozytorium `potwr/Farmakoskop`, gałąź `main`: https://potwr.github.io/Farmakoskop/. Skrypt `tools/publikuj.sh` pokazuje listę zmian względem `origin/main` i po potwierdzeniu robi commit oraz push. Pliki robocze (`tools/`, `.impeccable/`, `.vscode/`) pomija `.gitignore`:

```
tools/publikuj.sh "kalkulator eGFR"
```
