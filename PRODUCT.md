# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Główny użytkownik:** autor aplikacji, lekarz, w gabinecie, w trakcie wizyty pacjenta, przy wypisywaniu recepty. Farmakoskop działa w oknie obok systemu gabinetowego (e-recepta), obsługiwany myszą i klawiaturą. Liczy się czas: odpowiedź ma być widoczna w kilka sekund.
- **Drugie grono:** koledzy lekarze, którym autor udostępnia stronę przez GitHub Pages. Korzystają z tej samej bazy w tym samym kontekście.
- Telefon jest używany okazjonalnie. Wersja mobilna musi działać, ale głównym ekranem jest komputer.

## Product Purpose

Farmakoskop to przeglądarka leków podzielonych na kategorie, grupy chemiczne i substancje. Odpowiada na pytania zadawane przy recepcie: czy i na jakim poziomie lek jest refundowany w danym wskazaniu, czy przysługuje S (65+), czy trzeba korygować dawkę w niewydolności nerek i który zamiennik wybrać.

Sukces: lekarz szybciej i pewniej ustala wskazanie refundacyjne i wybiera preparat, bez przeszukiwania obwieszczeń i własnego Excela.

## Positioning

Baza jest prowadzona przez praktykującego lekarza pod jego sposób pracy. Wskazania refundacyjne są przypisane do grupy chemicznej, a leki odwołują się do nich numerami. Widok „Refundacja wg rozpoznania” działa przekrojowo dla wszystkich kategorii. Sortowanie wybiera użytkownik (domyślnie polscy producenci, potem refundacja). S* wyróżnia częściowe pokrycie S. Do wskazań są checklisty kryteriów, a do kategorii ściągi.

## Operating Context

- Wizyta pacjenta, recepta wystawiana w systemie gabinetowym, Farmakoskop otwarty obok.
- Typowe ścieżki: wyszukiwarka (skrót `/`), wybór rozpoznania lub tagu (np. HF, AF, cukrzyca), grupa, substancja, lek. Szczegóły w dymkach i szufladzie, checklista kryteriów wskazania w oknie modalnym.
- Utrzymanie danych: autor edytuje bazę w trybie Edycji w przeglądarce (szkic w localStorage), eksportuje pliki JSON, podmienia je w `data/` i robi commit/push na GitHub Pages.

## Capabilities and Constraints

- **Stack:** obecnie statyczny HTML, CSS, JavaScript i jQuery 3.7.1 (cdnjs). Od 17.12.2026 brak ograniczeń technologicznych: języki, frameworki i narzędzia dobiera Claude wg uznania, bo autor i tak nie utrzymuje kodu samodzielnie. Python służy m.in. do narzędzi (`tools/xlsx_to_json.py`).
- **Dane:** pliki JSON w `data/` (kategorie, grupy, wskazania, substancje, leki, producenci, kraje, ustawienia). Do działania potrzebny jest serwer HTTP, `file://` nie wystarczy.
- **Funkcje:** routing przez hash (`#/…`), wyszukiwarka, refundacja wg rozpoznania, filtr „tylko S”, lista producentów, filtr producentów (lista wielokrotnego wyboru), ustawienia (tagi rozpoznań), „Sprawdź bazę” (walidacja), tryb Edycji z eksportem JSON, motyw jasny/ciemny, wersja mobilna.
- **Terminologia** (trzymać się jej w UI):
  - poziomy refundacji: R, 30%, 50%, 100%, B;
  - **S**: bezpłatnie dla 65+; zwykle obejmuje wszystkie wskazania refundacyjne. **S*** oznacza częściowe pokrycie (np. leki przeciwkrzepliwe), z dymkiem pokazującym wskazania z S i bez S;
  - **Nerki**: czy dawka wymaga korekty w niewydolności nerek (dawna kolumna „GFR”), wartości nie / tak / ostrożnie / zależy;
  - „poza ChPL” przy wskazaniach;
  - ściągi, grupy (mono, złożone, szczepionki).
- **Bez poziomów krajów:** zrezygnowano z poziomów, „unikanych” krajów i wyróżniania Izraela. Kolejność daje wybrany tryb sortowania.
- **Ustalone oznaczanie producentów:** bez kolorowych pasków. Wiersze polskich producentów mają delikatne tło tylko po zaznaczeniu „Wyróżnij polskich producentów” w filtrach. Kraj (flaga i nazwa) stoi nad producentem, kraje UE mają znacznik „UE”. Niczego się nie wyszarza.

## Brand Commitments

- Nazwa: **Farmakoskop**, dokładnie w tej pisowni (folder projektu nadal nazywa się Farmakologia).
- Interfejs, treści i dokumentacja są po polsku.
- Strona jest publiczna, więc musi mieć widoczny disclaimer: to pomocnicze notatki lekarza, a nie źródło urzędowe (np. obwieszczenie refundacyjne MZ ani ChPL), i nie zastępują własnej weryfikacji. Jest w stopce widocznej na dole każdej strony (`App.footer` w `js/app.js`, klasa `.page-foot`). Nie usuwać jej i nie osłabiać.

## Evidence on Hand

- Rzeczywista baza w `data/*.json`, zmigrowana z Excela (plik usunięty). Przy migracji było ok. 435 leków i 73 producentów; kolejne kategorie dodano później. Raport niespójności: `tools/raport_migracji.md`.
- Brak opinii użytkowników, statystyk, logo i materiałów prasowych. Niczego takiego nie wolno wymyślać. Daty aktualności obwieszczenia ani źródła danych też nie wolno dopisywać bez potwierdzenia.

## Product Principles

1. **Wskazanie refundacyjne przede wszystkim.** Ustalanie wskazań to najbardziej żmudna część pracy, więc funkcje, które ją przyspieszają, mają najwyższy priorytet.
2. **Odpowiedź w trakcie wizyty.** Najczęstsze pytanie (refundacja, S, nerki, zamiennik) ma mieć odpowiedź w kilka sekund, myszą lub klawiaturą, bez przeklikiwania się.
3. **Precyzja zamiast skrótów.** Wyjątki (S*, poza ChPL, korekta dawki) są widoczne na pierwszy rzut oka, a ich szczegóły są pod ręką. Nie upraszczać kosztem poprawności.
4. **Zmiany tłumaczone prosto.** Autor nie czyta kodu, więc każda zmiana ma być opisana przez rezultat, nie przez szczegóły implementacji.
5. **Uczciwość co do źródła.** Farmakoskop pomaga, ale nie jest wyrocznią. Nie udaje danych urzędowych i jasno to komunikuje.
