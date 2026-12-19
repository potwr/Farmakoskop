/* =========================================================
   statystyki.js – liczenie wizyt przez GoatCounter (bez cookies).
   Rusza dopiero po akceptacji okna dla lekarzy (dokumenty.js).
   Wysyłane: adres widoku i nazwa otwartej karty. Nigdy wpisywane frazy
   ani wartości z kalkulatorów.
   Wyłączenie na swoim urządzeniu: adres strony + #toggle-goatcounter
   ========================================================= */
/* global $ */
window.Statystyki = (function () {
  // kod konta: https://KOD.goatcounter.com; pusty = statystyki wyłączone
  var KOD = 'farmakoskop';
  var WIDOKI = ['k', 'refundacja', 'polaczenia', 'wyroby', 'icd', 'sciagi', 'narzedzia', 'materialy',
    'regulamin', 'prywatnosc', 'konflikt-interesow', 'producenci', 'producent'];
  // tylko te parametry trafiają do statystyk (np. q, s, lek, kod – nie)
  var PARAMETRY = ['tab', 'narzedzie', 'sciaga', 'material'];
  var on = false, ready = false, queue = [], last = null;

  function send(vars) {
    if (!ready) return queue.push(vars);
    window.goatcounter.count(vars);
  }

  function path(r) {
    if (WIDOKI.indexOf(r.name) < 0) return '/';
    var p = '/' + [r.name].concat(r.params).join('/');
    var q = PARAMETRY.filter(function (k) { return r.query[k]; })
      .map(function (k) { return k + '=' + r.query[k]; }).join('&');
    return p + (q ? '?' + q : '');
  }

  /* wołane po każdym renderze widoku */
  function hit() {
    if (!on || !window.App.route) return;
    var p = path(window.App.route);
    if (p === last) return;
    last = p;
    send({ path: p, title: p });
  }

  function start() {
    if (on || !KOD) return;
    on = true;
    window.goatcounter = { no_onload: true, no_events: true, endpoint: 'https://' + KOD + '.goatcounter.com/count' };
    var s = document.createElement('script');
    s.src = 'https://gc.zgo.at/count.v5.js';
    s.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
    s.crossOrigin = 'anonymous';
    s.onload = function () {
      ready = true;
      queue.splice(0).forEach(send);
    };
    document.head.appendChild(s);
    // jedna sztuka na załadowanie strony – po niej liczymy odwiedzających
    send({ path: 'wejscie', title: 'wejscie', event: true });
    hit();
  }

  /* karty (ściągi, materiały, narzędzia) otwierają się bez zmiany adresu.
     Liczymy tylko kliknięcie, nie karty przywrócone jako otwarte. */
  $(document).on('click', '.cheat-card > summary', function () {
    var $c = $(this).parent();
    if (!on || $c.prop('open')) return;
    var typ = $c.hasClass('tool-card') ? 'narzedzie' : $c.hasClass('mat-card') ? 'material' : 'sciaga';
    var p = 'otwarte/' + typ + '/' + $c.data('tytul');
    send({ path: p, title: p, event: true });
  });

  /* wyłącznik własnych wejść. Obsługujemy go sami, a nie przez count.js:
     działa też przed akceptacją okna, bez przeładowania i przy blokerze.
     Adres czyścimy, żeby count.js nie przełączył drugi raz. */
  function toggle() {
    if (location.hash !== '#toggle-goatcounter') return;
    history.replaceState(null, '', '#/');
    var msg;
    try {
      var off = localStorage.getItem('skipgc') !== 't';
      if (off) localStorage.setItem('skipgc', 't');
      else localStorage.removeItem('skipgc');
      msg = off ? 'Twoje wejścia z tej przeglądarki NIE są już liczone.'
        : 'Twoje wejścia z tej przeglądarki są znowu liczone.';
    } catch (e) {
      msg = 'Przeglądarka blokuje zapis, więc nie da się wyłączyć liczenia.';
    }
    alert(msg);
  }
  $(window).on('hashchange', toggle);
  toggle();

  return { start: start, hit: hit };
})();
