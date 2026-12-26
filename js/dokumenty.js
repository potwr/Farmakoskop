/* =========================================================
   dokumenty.js – regulamin, polityka prywatności, konflikt interesów
   i okno przy pierwszym wejściu (tylko dla lekarzy).
   Zmiana treści regulaminu: popraw też REG_DATA i REG_DATA_PL –
   nowa data sprawia, że okno pokaże się wszystkim ponownie.
   ========================================================= */
/* global $, store, load */
window.Dokumenty = (function () {
  var REG_DATA = '2026-12-14';
  var REG_DATA_PL = '14 grudnia 2026 r.';
  var KEY = 'farmakologia.regulamin';
  // dane usługodawcy
  var AUTOR = 'Adrian Kędzierski';
  var EMAIL = 'kontakt@farmakoskop.pl';

  var uwaga = '<a href="https://tally.so/r/rDA275" data-tally="feedback" target="_blank" rel="noopener noreferrer">„Zgłoś uwagę”</a>';

  var DOCS = {
    regulamin: {
      tytul: 'Regulamin',
      data: 'Obowiązuje od ' + REG_DATA_PL,
      sekcje: [
        ['Usługodawca', [
          'Usługodawcą i autorem Farmakoskopu jest ' + AUTOR + ', e-mail: ' + EMAIL + '.'
        ]],
        ['Czym jest Farmakoskop', [
          'Farmakoskop to darmowe notatki pomocnicze lekarza o lekach, refundacji, dawkowaniu i postępowaniu, udostępnione jako strona internetowa.',
          'Korzystanie nie wymaga konta. Serwis nie ma reklam. Dobrowolne wsparcie autora („kawa”) nie daje żadnych dodatkowych funkcji.'
        ]],
        ['Dla kogo', [
          'Serwis jest przeznaczony wyłącznie dla lekarzy. Przy pierwszym wejściu użytkownik oświadcza, że jest lekarzem, i akceptuje regulamin.',
          'Materiały dla pacjentów trafiają do pacjenta za pośrednictwem lekarza, który decyduje, czy są dla niego odpowiednie.'
        ]],
        ['Charakter informacji', [
          'Farmakoskop nie jest źródłem urzędowym ani poradą medyczną i nie zastępuje indywidualnej oceny klinicznej. Nie jest przeznaczony do podejmowania decyzji diagnostycznych lub terapeutycznych za lekarza.',
          'Dane mogą być nieaktualne lub zawierać błędy. Przed decyzją należy sprawdzić refundację w obowiązującym obwieszczeniu Ministra Zdrowia, a dawkowanie, przeciwwskazania i interakcje w Charakterystyce Produktu Leczniczego (ChPL).',
          'Wyniki kalkulatorów i narzędzi są orientacyjne i wymagają weryfikacji przez lekarza.'
        ]],
        ['Źródła i prawa', [
          'Serwis zbiera dane między innymi z: obwieszczeń Ministra Zdrowia, ChPL i ulotek (rejestr URPL, EMA), Medycyny Praktycznej (mp.pl, w tym Interny Szczeklika), klasyfikacji ICD-10 (WHO), wytycznych ESC i EAS, skali SCORE2, KDIGO, GINA, kalendarzy szczepień (PTMR i Fundacja My Pacjenci, szczepienia.info, PZH) oraz tabeli Switching Antidepressants z psychiatrienet.nl. Ceny są orientacyjne i pochodzą z monitorowania rynku. Źródła poszczególnych ściąg i narzędzi są podane przy nich.',
          'Prawa do materiałów źródłowych należą do ich właścicieli. Autor ma prawa do aplikacji, doboru i układu treści oraz do własnych opracowań.'
        ]],
        ['Zasady korzystania', [
          'Wolno bezpłatnie korzystać z serwisu w pracy zawodowej oraz drukować materiały dla pacjentów i wręczać je pacjentom.',
          'Bez zgody autora nie wolno kopiować całej bazy ani jej istotnej części, publikować treści serwisu w innym miejscu ani wykorzystywać ich komercyjnie.',
          'Nie wolno wpisywać w formularzach ani wysyłać e-mailem danych pacjentów ani innych danych wrażliwych. Zabronione jest dostarczanie treści bezprawnych.'
        ]],
        ['Zgłoszenia i reklamacje', [
          'Błędy, reklamacje i naruszenia praw można zgłaszać na adres ' + EMAIL + ' albo przez formularz ' + uwaga + '. Zgłoszenie powinno opisywać, czego dotyczy.',
          'Na reklamacje, do których podano adres zwrotny, autor odpowiada w ciągu 14 dni.'
        ]],
        ['Wymagania techniczne', [
          'Potrzebne są urządzenie z dostępem do internetu i aktualna przeglądarka z włączoną obsługą JavaScript. Zapamiętanie ustawień i akceptacji regulaminu wymaga dostępu do pamięci przeglądarki.'
        ]],
        ['Odpowiedzialność', [
          'Serwis jest udostępniany bezpłatnie, bez gwarancji ciągłej dostępności, kompletności i aktualności. Może zostać zmieniony, zawieszony lub zakończony.',
          'Autor nie odpowiada za skutki decyzji podjętych na podstawie serwisu bez weryfikacji w źródłach, w zakresie, w jakim pozwala na to prawo. Nie ogranicza to praw, których nie można wyłączyć.'
        ]],
        ['Postanowienia końcowe', [
          'Z serwisu można w każdej chwili przestać korzystać; kończy to umowę.',
          'O zmianie regulaminu informuje nowa data i ponowne okno akceptacji.',
          'Stosuje się prawo polskie. Zasady dotyczące danych opisuje <a href="#/prywatnosc">polityka prywatności</a>.'
        ]]
      ]
    },

    prywatnosc: {
      tytul: 'Polityka prywatności',
      data: 'Obowiązuje od ' + REG_DATA_PL,
      sekcje: [
        ['Administrator', [
          'Administratorem danych jest ' + AUTOR + ', e-mail: ' + EMAIL + '.'
        ]],
        ['Jakie dane są zbierane', [
          'Formularz „Zgłoś uwagę”: treść zgłoszenia i, jeśli podasz, adres e-mail.',
          'Formularz „Napisz do autora”: adres e-mail, wiadomość i, jeśli podasz, imię.',
          'Korespondencja e-mail: adres nadawcy i treść wiadomości.',
          'Podanie danych jest dobrowolne; bez adresu e-mail nie da się odpowiedzieć. Danych wpisywanych w kalkulatorach serwis nie wysyła ani nie zbiera.'
        ]],
        ['Cel, podstawa i czas przechowywania', [
          'Dane służą do odpowiedzi na wiadomości, obsługi reklamacji i poprawiania serwisu. Podstawą jest prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO).',
          'Dane są przechowywane nie dłużej niż 12 miesięcy po zamknięciu sprawy, chyba że dłuższy czas jest potrzebny do obrony przed roszczeniami.'
        ]],
        ['Statystyki odwiedzin', [
          'Po akceptacji regulaminu serwis liczy odwiedziny przez GoatCounter, bez plików cookie i bez identyfikatora zapisywanego na urządzeniu.',
          'Wysyłane są: adres otwartego widoku lub nazwa otwartej karty, adres strony odsyłającej, język, rozmiar ekranu i dane o przeglądarce. Nie są wysyłane wpisywane frazy ani wartości z kalkulatorów.',
          'Adres IP służy do ustalenia kraju i do rozpoznania tej samej wizyty. Skrót wizyty (IP i dane o przeglądarce) pozostaje tylko w pamięci serwera, do 8 godzin; adres IP nie jest zapisywany.',
          'Celem jest ocena, czy i z jakich części serwisu korzystają lekarze. Podstawą jest prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO).',
          'Statystyki zbiorcze są przechowywane do czasu usunięcia przez administratora; po usunięciu konta kopie zapasowe mogą istnieć jeszcze do 30 dni.',
          'Liczenie na swoim urządzeniu możesz wyłączyć (sprzeciw), otwierając w nowej karcie adres farmakoskop.pl/#toggle-goatcounter. Potwierdzi to komunikat w przeglądarce.'
        ]],
        ['Odbiorcy danych', [
          'Tally (Belgia): obsługa formularzy. Formularz ładuje się dopiero po kliknięciu i może korzystać z własnych plików cookie lub podobnych technologii według zasad Tally.',
          'GitHub Pages (GitHub, Inc.): hosting strony. cdnjs (Cloudflare): biblioteka jQuery. Przy wczytywaniu strony dostawcy ci otrzymują adres IP i dane o przeglądarce, także poza Europejskim Obszarem Gospodarczym, na podstawie ich własnych zabezpieczeń.',
          'GoatCounter (Martin Tournoij, Irlandia): statystyki odwiedzin, serwery Hetzner w Finlandii i Niemczech.',
          'Dostawca poczty e-mail administratora.',
          'Strony, do których prowadzą odnośniki (np. buycoffee.to), mają własne zasady.'
        ]],
        ['Pamięć przeglądarki', [
          'Serwis zapisuje w pamięci przeglądarki (localStorage) ustawienia, ostatnio otwierane pozycje i akceptację regulaminu. Te dane zostają na Twoim urządzeniu i możesz je usunąć w ustawieniach przeglądarki.',
          'Serwis nie używa reklam ani plików cookie. Po wyłączeniu statystyk ten wybór także zapisuje się w pamięci przeglądarki.'
        ]],
        ['Twoje prawa', [
          'Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania i sprzeciwu. W tym celu napisz na adres ' + EMAIL + '.',
          'Możesz złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych.'
        ]]
      ]
    },

    'konflikt-interesow': {
      tytul: 'Konflikt interesów',
      data: 'Stan na ' + REG_DATA_PL,
      sekcje: [
        ['Oświadczenie autora', [
          'W ciągu ostatnich 3 lat w relacjach autora z firmami farmaceutycznymi nie wystąpiły: honoraria za wykłady, artykuły ani doradztwo, sponsorowane wyjazdy lub szkolenia, zatrudnienie, badania prowadzone na ich zlecenie, akcje ani udziały.'
        ]],
        ['Finansowanie serwisu', [
          'Farmakoskop jest darmowy, nie ma reklam i nie otrzymuje pieniędzy od firm farmaceutycznych. Można dobrowolnie postawić autorowi kawę (buycoffee.to); nie daje to dodatkowych funkcji ani wpływu na treść.',
          'Kolejność i wyróżnienia leków wynikają z ustawień sortowania wybieranych przez użytkownika; domyślnie pierwsi są polscy producenci. Żaden producent za to nie płaci.'
        ]]
      ]
    }
  };

  /* twarde spacje po krótkich wyrazach i przed „r.” */
  function nb(s) {
    var re = /(^|[\s(>„])([aiouwzAIOUWZ]|do|od|na|po|za|we|ze|ku|Do|Od|Na|Po|Za|We|Ze|Ku) /g;
    return s.replace(re, '$1$2&nbsp;').replace(re, '$1$2&nbsp;').replace(/(\d) r\./g, '$1&nbsp;r.');
  }

  function view(name) {
    var d = DOCS[name];
    return '<div class="crumbs"><a href="#/">Start</a></div><article class="doc">' +
      '<div class="page-head"><div class="grow"><h1>' + d.tytul + '</h1><div class="sub">' + nb(d.data) + '</div></div></div>' +
      d.sekcje.map(function (s, i) {
        return '<section><h2>' + (i + 1) + '. ' + nb(s[0]) + '</h2><ol>' +
          s[1].map(function (p) { return '<li>' + nb(p) + '</li>'; }).join('') + '</ol></section>';
      }).join('') + '</article>';
  }

  /* okno przy wejściu: osobna warstwa (nie #modal), więc Esc, tło i zmiana trasy go nie zamykają;
     na stronach dokumentów jest schowane, żeby dało się je przeczytać przed akceptacją */
  var accepted = false;
  var isDoc = function () { return DOCS.hasOwnProperty(location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]); };

  function sync() {
    var show = !accepted && !isDoc();
    $('#gate').prop('hidden', !show);
    $('.topbar, .layout').prop('inert', show);
    $('body').toggleClass('gated', show);
    if (show) $('#gate-box').trigger('focus');
  }

  function init() {
    accepted = load(KEY, null) === REG_DATA;
    if (accepted) return window.Statystyki.start();
    $('body').append('<div id="gate" class="gate" hidden><div id="gate-box" class="gate-box" role="dialog" aria-modal="true" aria-labelledby="gate-title" tabindex="-1">' +
      '<h2 id="gate-title">Serwis tylko dla lekarzy</h2>' +
      '<p>' + nb('Farmakoskop to pomocnicze notatki o lekach, także wydawanych na receptę. Nie jest źródłem urzędowym i nie zastępuje oceny&nbsp;klinicznej.') + '</p>' +
      '<p>' + nb('Zobacz: <a href="#/regulamin">regulamin</a> i <a href="#/prywatnosc">politykę prywatności</a>.') + '</p>' +
      '<p id="gate-no" class="gate-no" role="alert" hidden>' + nb('Ten serwis nie jest przeznaczony dla Ciebie. W sprawach leczenia skontaktuj się z lekarzem lub farmaceutą.') + '</p>' +
      '<div class="modal-actions"><button class="btn" id="gate-reject">Nie jestem lekarzem</button>' +
      '<button class="btn btn-primary" id="gate-accept">' + nb('Jestem lekarzem i akceptuję regulamin') + '</button></div></div></div>');
    $('#gate-accept').on('click', function () {
      accepted = true;
      store(KEY, REG_DATA);
      window.Statystyki.start();
      sync();
      $('#gate').remove();
    });
    $('#gate-reject').on('click', function () { $('#gate-no').prop('hidden', false); });
    $(window).on('hashchange', sync);
    sync();
  }

  return { view: view, init: init, has: function (name) { return DOCS.hasOwnProperty(name); } };
})();
