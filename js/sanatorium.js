/* =========================================================
   sanatorium.js – strona „Sanatorium”: wskazania do leczenia i rehabilitacji
   uzdrowiskowej (data/uzdrowiska.json, z tools/parsuj_uzdrowiska.py).
   Lewa kolumna: wskazania wg kierunków. Prawa: skierowanie i przeciwwskazania.
   Niczego nie zapamiętuje – po wejściu na stronę startuje puste.
   ========================================================= */
/* global $, DB, App, esc, norm, icn, SanatoriumLogika */
window.Sanatorium = (function () {
  'use strict';

  var L = SanatoriumLogika;
  var ZRODLO_HREF = 'https://api.sejm.gov.pl/eli/acts/DU/2012/14/text.html';
  var ICD_HREF = 'https://dane.gov.pl/pl/dataset/27/resource/55725';
    var OGOLNE = [
    ['stan', 'Leczenie mogłoby pogorszyć stan zdrowia'],
    ['zakazna', 'Choroba zakaźna w&nbsp;fazie ostrej'],
    ['ciaza', 'Ciąża lub połóg'],
    ['nowotwor', 'Czynny nowotwór lub mniej niż 12&nbsp;miesięcy od leczenia (5&nbsp;lat: czerniak, białaczka, ziarnica, chłoniaki, nerka)']
  ];
  var DYMEK_REHAB = '<b>Rehabilitacja uzdrowiskowa</b><div>Wskazanie z&nbsp;załącznika nr&nbsp;2 rozporządzenia. Wiersze bez tej kapsułki dotyczą leczenia uzdrowiskowego (załącznik nr&nbsp;1).</div>';
  var DYMKI = {
    sanatorium: '<b>Sanatorium uzdrowiskowe</b><div>Wskazanie dotyczy leczenia w&nbsp;sanatorium uzdrowiskowym.</div>',
    przychodnia: '<b>Przychodnia uzdrowiskowa</b><div>Wskazanie dotyczy leczenia ambulatoryjnego w&nbsp;przychodni uzdrowiskowej.</div>'
  };
  var stan;

  function reset() { stan = { kody: [], dziecko: false, wybrany: null, zazn: {}, data: '' }; }
  reset();

  /* pełny wykaz ICD-10 (ok. 630 kB) wczytujemy dopiero przy wejściu na stronę */
  var pelny = null, pobieranie = false;
  function wczytajNazwy() {
    if (pelny || pobieranie) return;
    pobieranie = true;
    DB.fetchText('icd10-nazwy.json').then(function (d) {
      pelny = d; pobieranie = false;
      if ($('#san-left').length) maluj();
    }, function (err) { pobieranie = false; console.warn('Wykaz ICD-10 niewczytany', err); });
  }

  /* krótka ściąga ICD-10 – zapas, gdyby pełny wykaz się nie wczytał */
  function sciaga() {
    var m = {};
    ((DB.icd || {}).grupy || []).forEach(function (g) { (g.kody || []).forEach(function (k) { m[k.kod] = k.nazwa; }); });
    return m;
  }
  function nazwy() { return pelny || sciaga(); }
  function opis(k) {
    var m = nazwy(), n = m[k] || m[k.split('.')[0]];
    return n ? k + ' – ' + n : k;
  }

  /* kod pogrubiony i nazwa – HTML do panelu wyniku i dymków */
  function opisHtml(k) {
    var t = opis(k);
    return '<b>' + esc(k) + '</b>' + esc(t.slice(k.length));
  }
  function dymek(k) { return ' data-tip="' + esc(opisHtml(k)) + '"'; }

  var KODY_NA_POCZATKU = /^([A-TZ][\dl]\d[\w.\s,-]*?)(\s*[-–]\s(?![A-TZ]\d\d))/;
  function zKodami(tekst) {
    return esc(tekst).replace(KODY_NA_POCZATKU, '<b>$1</b>$2');
  }

  /* wiersz wskazania w dwóch kolumnach: kody | opis */
  function komorki(w) {
    var t = w.wpis.tekst, m = t.match(KODY_NA_POCZATKU);
    return '<b class="san-kody">' + (m ? esc(m[1]) : '') + '</b><span>' + esc(m ? t.slice(m[0].length) : t) +
      (w.typ !== 'szpital' && !w.oba ? ' <span class="san-tag" title="" data-tip="' + esc(DYMKI[w.typ]) + '">' + w.typ + '</span>' : '') +
      (w.rehab ? ' <span class="san-tag" title="" data-tip="' + esc(DYMEK_REHAB) + '">rehabilitacja</span>' : '') + '</span>';
  }

  /* pod-listy: szpital oraz sanatorium z przychodnią; z kluczem (przegląd) są zwijane, bez klucza rozwinięte */
  function podlisty(wiersze, rysuj, klucz) {
    return [
      ['szpital', 'Szpital uzdrowiskowy', wiersze.filter(function (w) { return w.typ === 'szpital'; })],
      ['sp', 'Sanatorium i przychodnia', L.scal(wiersze)]
    ].map(function (g) {
      var typ = g[0], nazwa = g[1], l = g[2];
      if (!l.length) return '';
      return klucz
        ? '<details class="san-subd" data-key="' + esc(klucz + '|' + typ) + '"><summary class="san-sub">' + nazwa + '</summary>' + l.map(rysuj).join('') + '</details>'
        : '<div class="san-subd"><h4 class="san-sub">' + nazwa + '</h4>' + l.map(rysuj).join('') + '</div>';
    }).join('');
  }

  /* ---------- lewa kolumna ---------- */
  function wiersz(w) {
    var id = w.typ + '|' + w.rehab + '|' + esc(w.wpis.tekst), on = stan.wybrany && stan.wybrany.id === id;
    return '<button type="button" class="san-row" data-san="pick" data-id="' + id + '" data-kod="' + esc(w.kody[0]) + '" aria-pressed="' + on + '"' +
      ' title="Kliknij, aby ustawić ' + esc(w.kody[0]) + ' jako rozpoznanie zasadnicze">' +
      komorki(w) + '<span class="san-pick" aria-hidden="true"></span></button>';
  }

  function listaPrzeciw(l) {
    return '<ul class="san-ul">' + l.map(function (e) { return '<li>' + zKodami(e.tekst) + '</li>'; }).join('') + '</ul>';
  }

  /* ta sama zwijana czerwona ramka w przeglądzie i po wpisaniu rozpoznań */
  function ramka(klucz, tytul, tresc, otwarta) {
    return '<details class="san-warn" data-key="' + esc(klucz) + '"' + (otwarta ? ' open' : '') + '><summary>' + tytul + '</summary>' + tresc + '</details>';
  }

  /* jedna ramka: na górze to, co dotyczy wpisanych kodów, pod kreską zwinięte pozostałe */
  function przeciwwskazania(k, wszystkie) {
    if (!k.przeciw.length) return wszystkie.length ? ramka(k.nazwa + '|p', 'Przeciwwskazania', listaPrzeciw(wszystkie)) : '';
    var reszta = wszystkie.filter(function (e) { return k.przeciw.indexOf(e) < 0; });
    return '<div class="san-warn san-pz"><b>Przeciwwskazania</b><div class="san-pz-h">Dotyczą wpisanych kodów</div>' + listaPrzeciw(k.przeciw) +
      (reszta.length ? '<details data-key="' + esc(k.nazwa) + '|reszta"><summary>Pozostałe w&nbsp;tym kierunku (' + reszta.length + ')</summary>' + listaPrzeciw(reszta) + '</details>' : '') + '</div>';
  }

  function karta(k, wszystkie) {
    var wprost = k.wiersze.some(function (w) { return !w.wzmianka; });
    return '<section class="card san-card"><div class="san-h"><h3>' + esc(k.nazwa) + '</h3><span class="san-m">' +
      esc(k.kody.join(', ')) + (wprost ? '' : ' wymieniony w&nbsp;opisie') + '</span></div>' +
      podlisty(k.wiersze, wiersz) +
      przeciwwskazania(k, wszystkie) +
      (k.uwaga ? '<p class="san-m">' + esc(k.uwaga) + '</p>' : '') + '</section>';
  }

  /* bez rozpoznań: przegląd wszystkich kierunków */
  function przeglad() {
    return L.kierunki(DB.uzdrowiska).map(function (k) {
        var rows = k.wiersze.filter(function (w) { return stan.dziecko || !w.wpis.dzieci; });
        return '<details class="card san-card" data-key="' + esc(k.nazwa) + '"><summary><h3>' + esc(k.nazwa) + '</h3></summary>' + podlisty(rows, function (w) {
          var tresc = komorki(w);
          return w.wpis.kody.length
            ? '<button type="button" class="san-row" data-san="add" data-kod="' + esc(w.wpis.kody[0]) + '" title="Kliknij, aby dodać ' + esc(w.wpis.kody[0]) + '">' + tresc + '</button>'
            : '<div class="san-row">' + tresc + '</div>';
        }, k.nazwa) + (k.przeciw.length ? ramka(k.nazwa + '|p', 'Przeciwwskazania', listaPrzeciw(k.przeciw)) : '') + '</details>';
      }).join('');
  }

  function brakujace(brak) {
    if (!brak.length) return '';
    var pokrewne = [];
    brak.forEach(function (b) {
      b.pokrewne.forEach(function (p) { if (pokrewne.indexOf(p) < 0) pokrewne.push(p); });
    });
    return '<div class="san-miss">Kody, które nie występują we wskazaniach: ' +
      brak.map(function (b) { return '<b' + dymek(b.kod) + '>' + esc(b.kod) + '</b>'; }).join(', ') +
      (pokrewne.length ? '<div class="san-pokrewne">Sprawdź pokrewne: ' + pokrewne.map(function (p) {
        return '<button type="button" class="san-chip" data-san="add" data-kod="' + p + '"' + dymek(p) + '>' + p + '</button>';
      }).join(' ') + '</div>' : '') + '</div>';
  }

  function lewa() {
    if (!stan.kody.length) return przeglad();
    var r = L.wyniki(DB.uzdrowiska, stan.kody, { dziecko: stan.dziecko });
    var wg = {};
    L.kierunki(DB.uzdrowiska).forEach(function (k) { wg[k.nazwa] = k.przeciw; });
    // kody spoza wykazu na samej górze – pod kartami łatwo je przeoczyć
    var h = brakujace(r.brak);
    if (r.kierunki.length) h += '<p class="san-m san-hint"><span class="san-pick" aria-hidden="true"></span>Kliknij wskazanie, aby ustawić je jako rozpoznanie zasadnicze.</p>';
    h += r.kierunki.map(function (k) { return karta(k, wg[k.nazwa]); }).join('');
    if (r.inne.length) {
      h += ramka('inne', 'Przeciwwskazania w&nbsp;innych kierunkach', '<ul class="san-ul">' + r.inne.map(function (x) {
        return '<li>' + esc(x.kierunek) + ': ' + zKodami(x.wpis.tekst) + '</li>';
      }).join('') + '</ul>', true);
    }
    return h;
  }

  /* ---------- prawa kolumna ---------- */
  function wynik(label, val, pusty, html) {
    if (!val) return '<div class="san-copy is-empty"><span class="san-m">' + label + '</span>' + pusty + '</div>';
    return '<button type="button" class="san-copy" data-san="copy" title="Kliknij, aby skopiować" data-txt="' + esc(val) + '">' +
      '<span class="san-m">' + label + icn('copy') + '</span>' + html + '</button>';
  }

  function prawa() {
    var glowny = stan.wybrany && stan.wybrany.kod;
    var inne = stan.kody.filter(function (k) { return k !== glowny; });
    var reszta = inne.map(opis).join(', ');
    var auto = L.ogolne(stan.kody);
    var t = L.terminy(stan.data);
    // pusty wynik na wąskim ekranie stoi nad listą, więc tam go chowamy
    return '<div class="card san-res' + (stan.kody.length || glowny ? '' : ' is-blank') + '"><div class="san-h"><h3>Rozpoznania</h3></div>' +
      wynik('Rozpoznanie zasadnicze', glowny && opis(glowny), 'Kliknij wskazanie na liście.', glowny && opisHtml(glowny)) +
      wynik('Choroby współistniejące', glowny ? reszta : '', glowny ? 'Brak.' : 'Pojawią się po wyborze zasadniczego.', inne.map(opisHtml).join(', ')) + '</div>' +
      '<div class="card san-card"><div class="san-h"><h3>Przeciwwskazania ogólne</h3></div>' + OGOLNE.map(function (o) {
        var jest = stan.zazn[o[0]] || auto[o[0]];
        return '<label class="san-check' + (jest ? ' is-on' : '') + '"><input type="checkbox" data-san="zazn" data-id="' + o[0] + '"' + (jest ? ' checked' : '') + '><span>' + o[1] +
          (auto[o[0]] ? ' <b>(wynika z&nbsp;kodu)</b>' : '') + '</span></label>';
      }).join('') + '</div>' +
      (stan.dziecko ? '' : '<div class="card san-card"><div class="san-h"><h3><label for="san-data">Koniec ostatniego leczenia</label></h3></div>' +
        '<p id="san-data-opis" class="san-m san-opis">Wpisz datę ostatniego zakończonego leczenia uzdrowiskowego (MM.RRRR).</p>' +
        '<input id="san-data" class="san-data" inputmode="numeric" autocomplete="off" aria-haspopup="dialog" aria-controls="san-cal" aria-describedby="san-data-opis" placeholder="np. 06.2025" value="' + esc(stan.data) + '">' +
        '<div id="san-cal" class="san-cal" role="dialog" aria-label="Wybierz miesiąc i rok" hidden></div>' +
        '<div id="san-termin" aria-live="polite">' + termin(t) + '</div></div>') +
      '<p class="san-m san-stopka">Lekarz zaznacza tylko tryb stacjonarny lub ambulatoryjny. Rodzaj zakładu i&nbsp;uzdrowisko określa lekarz specjalista w&nbsp;NFZ.' +
      '<span>Źródło: <a href="' + ZRODLO_HREF + '" target="_blank" rel="noopener">Dz.U.&nbsp;2012 poz.&nbsp;14</a>.</span>' +
      '<span>Nazwy ICD-10: <a href="' + ICD_HREF + '" target="_blank" rel="noopener">Centrum e&#8209;Zdrowia</a>, CC&nbsp;BY&nbsp;4.0.</span></p>';
  }

  function termin(t) {
    return t ? 'Skierowanie od&nbsp;<b>' + t.od + '</b>,<br>zalecane od&nbsp;<b>' + t.zalecane + '</b>.' +
      '<span class="san-m san-nie">Nie dotyczy szpitala uzdrowiskowego i&nbsp;leczenia&nbsp;ambulatoryjnego.</span>' : '';
  }

  /* ---------- picker miesiąca (koniec ostatniego leczenia) ---------- */
  var MIES = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  var rok; // rok widoczny w pickerze

  function rysujPicker() {
    var dzis = new Date(), teraz = dzis.getFullYear(), m = stan.data.match(/^\s*(\d{1,2})[.\/-](\d{4})\s*$/);
    var strzalka = function (o, opis) {
      return '<button type="button" class="san-cal-nav' + (o > 0 ? ' is-next' : '') + '" data-mp="rok" data-v="' + o + '" aria-label="' + opis + '"' +
        (o > 0 && rok >= teraz ? ' disabled' : '') + '>' + icn('chevron') + '</button>';
    };
    $('#san-cal').html('<div class="san-cal-head">' + strzalka(-1, 'Poprzedni rok') + '<b aria-live="polite">' + rok + '</b>' + strzalka(1, 'Następny rok') + '</div>' +
      '<div class="san-cal-grid">' + MIES.map(function (n, i) {
        var on = m && +m[1] === i + 1 && +m[2] === rok, przyszly = rok === teraz && i > dzis.getMonth();
        return '<button type="button" data-mp="mies" data-v="' + (i + 1) + '" aria-pressed="' + !!on + '"' + (przyszly ? ' disabled' : '') + '>' + n + '</button>';
      }).join('') + '</div>');
  }

  function otworzPicker() {
    var $c = $('#san-cal');
    if (!$c.prop('hidden')) return;
    var m = stan.data.match(/(\d{4})\s*$/), teraz = new Date().getFullYear();
    rok = m && +m[1] > 1990 && +m[1] <= teraz ? +m[1] : teraz;
    rysujPicker();
    $c.prop('hidden', false)[0].scrollIntoView({ block: 'nearest' });
  }

  function zamknijPicker() { $('#san-cal').prop('hidden', true); }

  function ustawDate(v) {
    stan.data = v;
    $('#san-termin').html(termin(L.terminy(v)));
  }

  /* ---------- całość ---------- */
  function chipy() {
    return stan.kody.map(function (k) {
      return '<button type="button" class="san-chip" data-san="del" data-kod="' + esc(k) + '"' + dymek(k) + ' aria-label="Usuń ' + esc(opis(k)) + '">' + esc(k) + ' ×</button>';
    }).join('');
  }

  function maluj() {
    App.hideTip(); // element pod dymkiem zaraz zniknie
    var rozw = {};
    $('#san-left details').each(function () { rozw[this.getAttribute('data-key')] = this.open; });
    $('#san-chips').html(chipy());
    $('#san-left').html(lewa());
    $('#san-right').html(prawa());
    $('#san-left details').each(function () { var k = this.getAttribute('data-key'); if (k in rozw) this.open = rozw[k]; });
    $('[data-san="wiek"]').each(function () { this.setAttribute('aria-pressed', String((this.getAttribute('data-id') === 'dziecko') === stan.dziecko)); });
  }

  function view() {
    var head = '<div class="page-head"><div class="grow"><h1>Leczenie uzdrowiskowe</h1>' +
      '<div class="sub">Wskazania i&nbsp;przeciwwskazania do leczenia i&nbsp;rehabilitacji uzdrowiskowej według rozpoznań ICD-10.<br>' +
      'Wpisz rozpoznania pacjenta albo rozwiń kierunek i&nbsp;kliknij wskazanie, żeby dodać jego&nbsp;kod.</div></div></div>';
    if (!DB.uzdrowiska) return head + '<div class="empty">Nie udało się wczytać wskazań uzdrowiskowych.</div>';
    return head + '<div class="san"><div class="san-bar"><div class="san-field"><span id="san-chips"></span>' +
      '<input id="san-input" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="san-sug" aria-autocomplete="list" aria-label="Dodaj rozpoznanie: kod ICD-10 lub nazwa" placeholder="Kod ICD-10 lub nazwa, Enter dodaje">' +
      '<div id="san-sug" class="san-sug" role="listbox" hidden></div></div>' +
      '<div class="san-wiek" role="group" aria-label="Wiek pacjenta">' +
      '<button type="button" class="btn" data-san="wiek" data-id="dorosly">Dorosły</button>' +
      '<button type="button" class="btn" data-san="wiek" data-id="dziecko">Dziecko</button></div>' +
      '<button type="button" class="btn btn-ghost" data-san="clear">Wyczyść</button></div>' +
      '<div class="san-cols"><div id="san-left"></div><aside id="san-right" class="san-side"></aside></div></div>';
  }

  /* ---------- dodawanie rozpoznań ---------- */
  function dodaj(k) {
    var n = L.kod(k);
    if (n && stan.kody.indexOf(n) < 0) stan.kody.push(n);
    maluj();
  }

  /* początek kodu („i1”, „I119”) -> kody; inaczej nazwa (od 3 liter) */
  function szukaj(q) {
    var m = nazwy(), k = q.trim().toUpperCase().replace(',', '.');
    if (/^[A-Z]\d(\d(\.?\d?)?)?$/.test(k)) {
      k = k.replace(/^([A-Z]\d\d)(\d)$/, '$1.$2');
      return Object.keys(m).filter(function (x) { return x.indexOf(k) === 0; }).sort().slice(0, 30)
        .map(function (x) { return { kod: x, tekst: m[x] }; });
    }
    var t = norm(q), seen = {}, out = [];
    if (t.length < 3) return out;
    var add = function (k, tekst) {
      if (!seen[k] && out.length < 12) { seen[k] = 1; out.push({ kod: k, tekst: tekst }); }
    };
    var s = sciaga();
    var zWykazu = function (lista, filtr) {
      Object.keys(lista).forEach(function (k) {
        if (out.length < 12 && filtr(k) && norm(k + ' ' + lista[k]).indexOf(t) >= 0) add(k, m[k] || lista[k]);
      });
    };
    // kolejność: częste kody ze ściągi, kategorie trzyznakowe, wskazania, na końcu podkategorie
    zWykazu(s, function () { return true; });
    zWykazu(m, function (k) { return k.length === 3; });
    L.kierunki(DB.uzdrowiska).forEach(function (g) {
      g.wiersze.forEach(function (w) {
        if (w.wpis.kody.length && norm(w.wpis.tekst).indexOf(t) >= 0) add(w.wpis.kody[0], w.wpis.tekst.replace(/^[^–-]*?\s[-–]\s/, ''));
      });
    });
    zWykazu(m, function (k) { return k.length > 3; });
    return out;
  }

  function odznacz() { $('#san-chips').removeClass('is-sel'); }

  function usunWszystkie() {
    stan.kody = [];
    stan.wybrany = null;
    maluj();
    odznacz();
    zamknij();
  }

  var strzalki = false; // czy podświetloną pozycję wybrano strzałkami

  function zamknij() {
    $('#san-sug').prop('hidden', true);
    $('#san-input').attr('aria-expanded', 'false').removeAttr('aria-activedescendant');
  }

  function podswietl(i) {
    var b = $('#san-sug button');
    if (!b.length) return;
    i = (i + b.length) % b.length;
    b.removeClass('is-on').attr('aria-selected', 'false');
    var el = b.eq(i).addClass('is-on').attr('aria-selected', 'true')[0];
    el.scrollIntoView({ block: 'nearest' });
    $('#san-input').attr('aria-activedescendant', el.id);
  }

  function podpowiedz(q) {
    var l = szukaj(q);
    strzalki = false;
    if (!l.length && norm(q).length < 3) { zamknij(); return; }
    $('#san-sug').prop('hidden', false).scrollTop(0).html(l.length ? l.map(function (s, i) {
      return '<button type="button" role="option" tabindex="-1" id="san-opt-' + i + '" data-san="add" data-kod="' + esc(s.kod) + '"><b>' +
        esc(s.kod) + '</b><span>' + esc(s.tekst) + '</span></button>';
    }).join('') : '<p class="san-m">Nic nie znaleziono.</p>');
    $('#san-input').attr('aria-expanded', 'true');
    podswietl(0);
  }

  function poDodaniu() {
    $('#san-input').val('').trigger('focus');
    zamknij();
  }

  $(document)
    .on('input', '#san-input', function () {
      // wpisanie lub wklejenie kilku kodów rozdzielonych przecinkiem, średnikiem lub spacją
      var v = this.value, czesci = v.split(/[\s,;]+/);
      if (czesci.length > 1 && czesci.slice(0, -1).every(function (c) { return L.kod(c); })) {
        czesci.slice(0, -1).forEach(dodaj);
        this.value = czesci[czesci.length - 1];
      }
      podpowiedz(this.value);
    })
    .on('mousedown', '#san-left button.san-row', function (e) { e.preventDefault(); })
    .on('beforeinput', '#san-input', function () {
      if ($('#san-chips').hasClass('is-sel')) { this.value = ''; usunWszystkie(); }
    })
    .on('blur', '#san-input', odznacz)
    .on('pointerdown', '#san-input', odznacz)
    .on('focus', '#san-input', function () { if (this.value) podpowiedz(this.value); })
    // kliknięcie lub dotknięcie poza polem i listą zamyka listę
    .on('pointerdown', function (e) { if (!$(e.target).closest('#san-input, #san-sug').length) zamknij(); })
    .on('keydown', '#san-input', function (e) {
      var otwarta = !$('#san-sug').prop('hidden');
      var zaznaczone = $('#san-chips').hasClass('is-sel');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault(); // Ctrl+A na Macu domyślnie skacze na początek pola
        this.select();
        $('#san-chips').toggleClass('is-sel', stan.kody.length > 0);
        return;
      }
      var kasuje = e.key === 'Backspace' || e.key === 'Delete';
      if (zaznaczone && kasuje) {
        e.preventDefault();
        this.value = '';
        usunWszystkie();
        return;
      }
      // znaki pisane i wklejane zastępują zaznaczenie w „beforeinput”
      if (e.key.length > 1 && ['Meta', 'Control', 'Shift', 'Alt', 'Dead', 'Process', 'Unidentified'].indexOf(e.key) < 0) odznacz();
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && otwarta) {
        e.preventDefault();
        strzalki = true;
        var b = $('#san-sug button');
        podswietl(b.index(b.filter('.is-on')) + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Tab') {
        zamknij();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var kody = this.value.split(/[\s,;]+/).filter(Boolean);
        var wskazany = $('#san-sug:not([hidden]) button.is-on').attr('data-kod');
        if (strzalki && wskazany) dodaj(wskazany);
        else if (kody.length && kody.every(function (c) { return L.kod(c); })) kody.forEach(dodaj);
        else if (wskazany) dodaj(wskazany);
        else return;
        poDodaniu();
      } else if (e.key === 'Escape') {
        zamknij();
      } else if (e.key === 'Backspace' && !this.value && stan.kody.length) {
        usun(stan.kody[stan.kody.length - 1]);
      }
    })
    .on('input', '#san-data', function () {
      ustawDate(this.value);
      if (!$('#san-cal').prop('hidden')) {
        var m = this.value.match(/(\d{4})\s*$/);
        if (m && +m[1] > 1990 && +m[1] <= new Date().getFullYear()) rok = +m[1];
        rysujPicker();
      }
    })
    .on('focus click', '#san-data', otworzPicker)
    // Safari przy kliknięciu przycisku przenosi fokus na <main tabindex="-1">, co zamykało picker przed kliknięciem
    .on('mousedown', '#san-cal', function (e) { e.preventDefault(); })
    .on('keydown', '#san-data, #san-cal', function (e) {
      if (e.key === 'Escape' || (e.key === 'Enter' && e.target.id === 'san-data')) zamknijPicker();
    })
    .on('focusin', function (e) { if (!$(e.target).closest('#san-data, #san-cal').length) zamknijPicker(); })
    .on('pointerdown', function (e) { if (!$(e.target).closest('#san-data, #san-cal').length) zamknijPicker(); })
    .on('click', '[data-mp]', function () {
      var v = +this.getAttribute('data-v');
      if (this.getAttribute('data-mp') === 'rok') {
        rok += v;
        rysujPicker();
        $('#san-cal [data-mp="rok"][data-v="' + v + '"]').trigger('focus');
        return;
      }
      var d = ('0' + v).slice(-2) + '.' + rok;
      $('#san-data').val(d);
      ustawDate(d);
      zamknijPicker();
    })
    .on('change', '[data-san="zazn"]', function () {
      stan.zazn[this.getAttribute('data-id')] = this.checked;
      $(this).closest('label').toggleClass('is-on', this.checked);
    })
    .on('click', '[data-san]', function () {
      var co = this.getAttribute('data-san'), k = this.getAttribute('data-kod'), id = this.getAttribute('data-id');
      var el = this;
      if (co === 'add') { dodaj(k); if ($(el).closest('#san-sug').length) poDodaniu(); }
      else if (co === 'del') usun(k);
      else if (co === 'pick') {
        stan.wybrany = { id: esc($(el).attr('data-id')), kod: k };
        var y = el.getBoundingClientRect().top;
        $('#san-left [data-san="pick"]').attr('aria-pressed', 'false');
        $(el).attr('aria-pressed', 'true');
        App.hideTip();
        $('#san-right').html(prawa());
        // na telefonie wynik stoi nad listą i rośnie – trzymamy kliknięty wiersz w miejscu
        window.scrollBy(0, el.getBoundingClientRect().top - y);
        // wynik poza ekranem (telefon, długa lista): potwierdzamy wybór dymkiem
        var res = $('.san-res')[0].getBoundingClientRect();
        if (res.bottom < 0 || res.top > window.innerHeight) App.toast('Rozpoznanie zasadnicze: ' + k);
      }
      else if (co === 'wiek') { stan.dziecko = id === 'dziecko'; stan.wybrany = null; maluj(); }
      else if (co === 'clear') { reset(); maluj(); poDodaniu(); }
      else if (co === 'copy') {
        App.copyText(el.getAttribute('data-txt')).then(function () { App.toast('Skopiowano'); },
          function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
      }
    });

  function usun(k) {
    stan.kody = stan.kody.filter(function (x) { return x !== k; });
    // nowe kody przesuwają wiersze, więc wybór trzymamy tylko dopóki kod jest na liście
    if (stan.wybrany && stan.wybrany.kod === k) stan.wybrany = null;
    maluj();
  }

  return { view: view, start: function () { wczytajNazwy(); maluj(); }, reset: reset };
}());
