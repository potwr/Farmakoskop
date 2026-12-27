/* =========================================================
   wyroby.js – strona „Wyroby medyczne”: wykaz wyrobów medycznych wydawanych
   na zlecenie, refundowanych przez NFZ (data/wyroby-medyczne.json, powstaje
   ze skryptu tools/parsuj_wyroby.py z obwieszczenia MZ, Dz.U. 2025 poz. 1038).
   Widok: grupy A–Z, zwijane pozycje, filtr „kto może wystawić”, własna wyszukiwarka.
   ========================================================= */
/* global $, DB, App, R, esc, norm, icn, plural */
window.Wyroby = (function () {
  'use strict';

  var ZRODLO_HREF = 'https://eli.gov.pl/eli/DU/2025/1038/ogl';
  // lista pozycji „kto może wystawić”: POZ i MED RODZ zawsze na początku, potem kolejność z obwieszczenia
  var PIERWSI = ['POZ', 'MED RODZ'];
  var NIE_LEKARZE = ['PIEL POŁ', 'PIEL POŁ KONT', 'FIZJO', 'FIZJO SPEC', 'FELCZER'];
  var KTO = [
    { id: 'pozmr', txt: 'POZ lub MED RODZ' },
    { id: 'mr', txt: 'MED RODZ' },
    { id: 'poz', txt: 'POZ' },
    { id: 'all', txt: 'Wszystkie' }
  ];
  var STAN = { kto: 'pozmr', grupa: '', spec: '', q: '' };
  var cache = null;

  /* twarde spacje po krótkich przyimkach i przed jednostkami (polska typografia) */
  function pl(s) {
    return String(s || '')
      .replace(/(^|[\s(;])([aiouwzAIOUWZ]) (?=\S)/g, '$1$2\u00a0')
      .replace(/(\d) (zł|%|sztuk|sztuki|sztukę|lat|lata|miesięcy|miesiące|miesiąc)/g, '$1\u00a0$2');
  }

  function dane() {
    if (cache && cache.src === DB.wyroby) return cache;
    var d = DB.wyroby || {};
    var list = (d.wyroby || []).map(function (w) {
      var poz = w.uprawnieni.indexOf('POZ') >= 0, mr = w.uprawnieni.indexOf('MED RODZ') >= 0;
      var rows = (w.wiersze || []).filter(function (r) { return r.limit || r.udzial || r.okres || r.naprawy; });
      return {
        w: w, poz: poz, mr: mr, rows: rows,
        key: norm([w.kod, w.kod.replace(/\./g, ''), w.nazwa, w.wiersze.map(function (r) { return r.kryteria; }).join(' '),
          w.uprawnieni.join(' ')].join(' '))
      };
    });
    var grupy = {};
    (d.grupy || []).forEach(function (g) { grupy[g.id] = g; });
    cache = { src: DB.wyroby, list: list, grupy: grupy, byKod: {} };
    list.forEach(function (it) { cache.byKod[it.w.kod] = it; });
    return cache;
  }

  function opisSkrotu(skrot, uwaga) {
    var opis = ((DB.wyroby || {}).uprawnieni || {})[skrot] || '';
    return '<b>' + esc(skrot) + '</b><br>' + esc(opis) + (uwaga ? '<br><i>' + esc(uwaga) + '</i>' : '');
  }

  function kto(it) {
    if (it.poz && it.mr) return { txt: ['POZ', 'MED RODZ'], cls: 'wm-ok', tip: 'Zlecenie może wystawić lekarz POZ oraz specjalista medycyny rodzinnej.' };
    if (it.poz) return { txt: 'POZ', cls: 'wm-ok', tip: 'Zlecenie może wystawić lekarz POZ. Specjalista medycyny rodzinnej nie jest tu wymieniony osobno.' };
    if (it.mr) return { txt: 'MED RODZ', cls: 'wm-ok', tip: 'Zlecenie może wystawić specjalista medycyny rodzinnej. Lekarz POZ bez tej specjalizacji nie jest tu wymieniony.' };
    return { txt: 'bez POZ', cls: 'wm-no', tip: 'Ani lekarz POZ, ani specjalista medycyny rodzinnej nie jest na liście osób uprawnionych. Pacjenta trzeba skierować do specjalisty z listy.' };
  }

  /* pastylki stoją jedna pod drugą, w 1–3 kolumnach zależnie od liczby */
  function kolumnyPastylek(n) { return n <= 6 ? 1 : n <= 18 ? 2 : 3; }

  function chips(it) {
    var w = it.w, lista = [];
    PIERWSI.forEach(function (s) { if (w.uprawnieni.indexOf(s) >= 0) lista.push(s); });
    w.uprawnieni.forEach(function (s) { if (lista.indexOf(s) < 0) lista.push(s); });
    var uw = w.uprawnieni_uwagi || {};
    return '<div class="wm-chips">' + lista.map(function (s) {
      var cls = 'wm-chip' + (PIERWSI.indexOf(s) >= 0 ? ' wm-chip-on' : '') + (NIE_LEKARZE.indexOf(s) >= 0 ? ' wm-chip-nl' : '');
      return '<span class="' + cls + '" tabindex="0" data-tip="' + esc(opisSkrotu(s, uw[s])) + '">' + esc(s) + (uw[s] ? '<sup>*</sup>' : '') + '</span>';
    }).join('') + '</div>' +
      (Object.keys(uw).length ? '<div class="wm-note">* ' + Object.keys(uw).map(function (s) { return esc(s) + ' ' + esc(uw[s]); }).join('; ') + '</div>' : '');
  }

  /* limity, udziały (oraz okres i limit napraw, gdy różnią się między wariantami) jako osobne małe tabele */
  function limitUdzial(it) {
    var rows = it.rows;
    function uniq(f) {
      var out = [];
      rows.forEach(function (r) { if (r[f] && out.indexOf(r[f]) < 0) out.push(r[f]); });
      return out;
    }
    function tabela(tytul, wartosci) {
      if (!wartosci.length) return '';
      return '<table class="wm-tab"><thead><tr><th>' + esc(tytul) + '</th></tr></thead><tbody>' +
        wartosci.map(function (v) { return '<tr><td>' + esc(pl(v)) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    var okresy = uniq('okres'), naprawy = uniq('naprawy');
    var h = '<div class="wm-tabs">' + tabela('Limit finansowania', uniq('limit')) + tabela('Udział własny pacjenta', uniq('udzial')) +
      (okresy.length > 1 ? tabela('Okres użytkowania', okresy) : '') + (naprawy.length > 1 ? tabela('Limit cen napraw', naprawy) : '') + '</div>';
    var dl = '';
    if (okresy.length === 1) dl += '<div><dt>Okres użytkowania</dt><dd>' + esc(pl(okresy[0])) + '</dd></div>';
    if (naprawy.length === 1) dl += '<div><dt>Limit cen napraw</dt><dd>' + esc(pl(naprawy[0])) + '</dd></div>';
    return h + (dl ? '<dl class="wm-dl">' + dl + '</dl>' : '');
  }

  function kryteria(it) {
    var txt = it.w.wiersze.map(function (r) { return r.kryteria; }).filter(Boolean).join('\n');
    if (!txt) return '';
    return '<h3>Kryteria przyznawania</h3><div class="wm-kryt">' + txt.split('\n').map(function (l) {
      return '<p>' + esc(pl(l)) + '</p>';
    }).join('') + '</div>';
  }

  function przypisy(it) {
    var P = (DB.wyroby || {}).przypisy || {}, out = [];
    (it.w.przypisy || []).forEach(function (n) {
      var p = P[n];
      if (!p) return;
      if (n === '5' && p.wiersze) {
        out.push('<details class="wm-fn"><summary>Klasyfikacja poziomu mobilności</summary><table class="wm-tab"><thead><tr><th>Poziom</th><th>Definicja</th><th>Opis</th></tr></thead><tbody>' +
          p.wiersze.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(pl(r[1])) + '</td><td>' + esc(pl(r[2])) + '</td></tr>'; }).join('') + '</tbody></table></details>');
      } else if (n === '4') {
        out.push('<details class="wm-fn"><summary>Skrócenie okresu użytkowania</summary><p>' + esc(pl(String(p).replace(/^Okres użytkowania wyrobu medycznego może ulec skróceniu:\s*/, 'Może ulec skróceniu: '))) + '</p></details>');
      } else if (n === '6') {
        out.push('<span class="wm-fn-line">' + esc(pl(p)) + '</span>');
      }
    });
    return out.length ? '<div class="wm-fns">' + out.join('') + '</div>' : '';
  }

  function ogolneUwagi() {
    var P = (DB.wyroby || {}).przypisy || {};
    return '<p>' + esc(pl(P['2'] || '')) + '</p><p>' + esc(pl(P['3'] || '')) + '</p>';
  }

  /* kod X.NN.NN: litera grupy wyraźna, kropki przygaszone, cyfry równe; klik kopiuje kod */
  function kodHtml(kod) {
    var p = kod.split('.');
    return '<button type="button" class="wm-kod" data-act="wm-copy" data-kod="' + esc(kod) + '" title="Kopiuj kod ' + esc(kod) + '" aria-label="Kopiuj kod ' + esc(kod) + '">' +
      '<span class="wm-kl">' + esc(p[0]) + '</span>' +
      p.slice(1).map(function (x) { return '<span class="wm-kd">.</span><span class="wm-kn">' + esc(x) + '</span>'; }).join('') + '</button>';
  }

  function pozycja(it, widoczna, otwarta) {
    var w = it.w, k = kto(it);
    var pelny = (it.rows[0] || {}).limit || '';
    var m = /^(\d[\d\s\u00a0,.]*\s?zł(?:\s+za\s+\S+)?)/.exec(pelny);
    var krotki = m ? m[1] : pelny.slice(0, 48);
    var wiecej = krotki.length < pelny.length || it.rows.filter(function (r) { return r.limit; }).length > 1;
    return '<details class="wm-item" id="wm-' + esc(w.kod) + '" data-kod="' + esc(w.kod) + '" data-g="' + esc(w.grupa) + '"' + (otwarta ? ' open' : '') + (widoczna ? '' : ' hidden') + '>' +
      '<summary>' + kodHtml(w.kod) +
      '<span class="wm-nazwa">' + esc(pl(w.nazwa)) + '</span>' +
      '<span class="wm-limit">' + esc(pl(krotki)) + (wiecej ? ' <i>i&nbsp;więcej</i>' : '') + '</span>' +
      '<span class="wm-ktos">' + [].concat(k.txt).map(function (t) { return '<span class="wm-kto ' + k.cls + '" data-tip="' + esc(k.tip) + '">' + esc(t) + '</span>'; }).join('') + '</span>' + icn('chevron') + '</summary>' +
      '<div class="wm-body" style="--wm-cols:' + kolumnyPastylek(w.uprawnieni.length) + '">' +
        '<section class="wm-cell wm-who"><h3>Kto może wystawić zlecenie</h3>' + chips(it) + '</section>' +
        (kryteria(it) ? '<section class="wm-cell wm-crit">' + kryteria(it) + '</section>' : '') +
        '<section class="wm-cell wm-wide"><h3>Limit i udział własny</h3>' + limitUdzial(it) + '</section>' +
        (przypisy(it) ? '<section class="wm-cell wm-wide">' + przypisy(it) + '</section>' : '') +
      '</div></details>';
  }

  function pasuje(it, s) {
    if (s.kto === 'mr' && !it.mr) return false;
    if (s.kto === 'poz' && !it.poz) return false;
    if (s.kto === 'pozmr' && !(it.poz || it.mr)) return false;
    if (s.grupa && it.w.grupa !== s.grupa) return false;
    if (s.spec && it.w.uprawnieni.indexOf(s.spec) < 0) return false;
    var terms = norm(s.q).split(/\s+/).filter(Boolean);
    return terms.every(function (t) { return it.key.indexOf(t) >= 0; });
  }

  function licz(id) {
    var c = 0;
    dane().list.forEach(function (it) { if (pasuje(it, { kto: id, grupa: '', spec: '', q: '' })) c++; });
    return c;
  }

  function modalRezydenci() {
    return '<h2>Kto może wystawić zlecenie: POZ i&nbsp;MED RODZ</h2><div class="wm-modal">' +
      '<p><b>POZ</b> – lekarz podstawowej opieki zdrowotnej. W&nbsp;obwieszczeniu nie ma tu wymogu specjalizacji.</p>' +
      '<p><b>MED RODZ</b> – lekarz posiadający specjalizację w&nbsp;dziedzinie medycyny rodzinnej. Obejmuje to także lekarza w&nbsp;trakcie tej specjalizacji (§&nbsp;2 ust.&nbsp;1 rozporządzenia), jeśli kierownik specjalizacji stwierdził, że ma umiejętności samodzielnego udzielania świadczeń zdrowotnych i&nbsp;spełnia warunek etapu szkolenia (§&nbsp;2 ust.&nbsp;2).</p>' +
      '<h3>Etap szkolenia (nabór po 30.09.2014 r.)</h3>' +
      '<p>Medycyna rodzinna jest specjalizacją jednomodułową (<a href="https://api.sejm.gov.pl/eli/acts/DU/2023/975/text.html" target="_blank" rel="noopener">rozporządzenie MZ z&nbsp;4&nbsp;maja 2023&nbsp;r. w&nbsp;sprawie specjalizacji lekarzy i&nbsp;lekarzy dentystów, Dz.&nbsp;U. poz.&nbsp;975, załącznik nr&nbsp;4&nbsp;↗</a>) i&nbsp;trwa 4&nbsp;lata (<a href="https://www.cmkp.edu.pl/wp-content/uploads/2023/02/0713-program-1.pdf" target="_blank" rel="noopener">program specjalizacji CMKP, 2023&nbsp;↗</a>). Dla szkolenia jednomodułowego, które nie trwa dłużej niż 5&nbsp;lat, wystarczy ukończony pierwszy rok szkolenia (§&nbsp;2 ust.&nbsp;2 pkt&nbsp;2 lit.&nbsp;c). Dla szkolenia jednomodułowego dłuższego niż 5&nbsp;lat wymagany jest ukończony drugi rok (lit.&nbsp;d).</p>' +
      '<h3>Rezydenci przed 30.09.2014 r.</h3>' +
      '<p>Dla szkolenia rozpoczętego przed tą datą obowiązują odrębne warunki z&nbsp;§&nbsp;2 ust.&nbsp;2 pkt&nbsp;1 rozporządzenia.</p>' +
      '<p class="wm-note">Źródło: <a href="' + ZRODLO_HREF + '" target="_blank" rel="noopener">Obwieszczenie Ministra Zdrowia z&nbsp;16&nbsp;czerwca 2025&nbsp;r., Dz.&nbsp;U. poz.&nbsp;1038, §&nbsp;2&nbsp;↗</a>.</p>' +
      '</div><div class="modal-actions"><button class="btn btn-primary" data-act="close-modal">Zamknij</button></div>';
  }

  /* ---------- widok ---------- */
  function view(q) {
    var D = dane();
    if (!D.list.length) {
      return '<div class="page-head"><div class="grow"><h1>Wyroby medyczne</h1></div></div><div class="empty">Brak pliku <code>data/wyroby-medyczne.json</code> albo jest pusty.</div>';
    }
    // przejście z wyszukiwarki ogólnej do pozycji, której domyślny filtr nie pokazuje
    var cel = q && q.kod && D.byKod[q.kod];
    if (cel && !pasuje(cel, STAN)) { STAN.kto = 'all'; STAN.grupa = ''; STAN.spec = ''; STAN.q = ''; }
    var spec = {};
    D.list.forEach(function (it) { it.w.uprawnieni.forEach(function (s) { spec[s] = 1; }); });
    var h = '<div class="page-head"><div class="grow"><h1>Wyroby medyczne</h1>' +
      '<div class="sub">Refundowane przez NFZ, wystawia się je na zlecenie.</div></div></div>';
    h += '<div class="wm-top"><div class="icd-filter wm-search"><span class="hs-ico">' + icn('search') + '</span>' +
        '<input id="wm-q" type="search" value="' + esc(STAN.q) + '" placeholder="Szukaj wyrobu, kodu lub wskazania, np. stomia, pasek, R.05.01" autocomplete="off" spellcheck="false" aria-label="Szukaj w wykazie wyrobów medycznych"></div>' +
      '<div class="wm-seg" role="group" aria-label="Kto może wystawić zlecenie"><span class="wm-lab">Wystawia</span>' +
        KTO.map(function (k) {
          return '<button type="button" class="wm-segb' + (STAN.kto === k.id ? ' on' : '') + '" data-kto="' + k.id + '" aria-pressed="' + (STAN.kto === k.id) + '">' + esc(k.txt) + '<span class="wm-n">' + licz(k.id) + '</span></button>';
        }).join('') + '</div></div>' +
      '<div class="wm-toolbar"><div class="wm-row filters">' +
        '<label>Grupa <select id="wm-grupa"><option value="">wszystkie</option>' + Object.keys(D.grupy).map(function (id) {
          return '<option value="' + id + '"' + (STAN.grupa === id ? ' selected' : '') + '>' + id + ' – ' + esc(pl(D.grupy[id].nazwa).slice(0, 70)) + '</option>';
        }).join('') + '</select></label>' +
        '<label>Specjalność <select id="wm-spec"><option value="">dowolna</option>' + Object.keys(spec).sort(function (a, b) { return a.localeCompare(b, 'pl'); }).map(function (s) {
          return '<option value="' + esc(s) + '"' + (STAN.spec === s ? ' selected' : '') + '>' + esc(s) + '</option>';
        }).join('') + '</select></label>' +
        '<button type="button" class="btn btn-sm wm-info" data-act="wm-rezydenci" aria-label="Kto to MED RODZ i POZ, także rezydenci">' + icn('info') + '<span>MED RODZ i&nbsp;rezydenci</span></button>' +
        '<span class="wm-count" id="wm-count" role="status" aria-live="polite">' + plural(D.list.filter(function (it) { return pasuje(it, STAN); }).length, 'pozycja') + '</span></div></div>';
    var ids = Object.keys(D.grupy);
    ids.forEach(function (id) {
      var g = D.grupy[id], pozycje = D.list.filter(function (it) { return it.w.grupa === id; });
      var wid = pozycje.filter(function (it) { return pasuje(it, STAN); }).length;
      h += '<section class="wm-group" data-g="' + id + '"' + (wid ? '' : ' hidden') + '><h2 class="wm-gh"><span class="wm-gid">' + id + '</span>' + esc(pl(g.nazwa)) + '</h2><div class="wm-list card">' +
        pozycje.map(function (it) { return pozycja(it, pasuje(it, STAN), cel && cel.w.kod === it.w.kod); }).join('') + '</div></section>';
    });
    h += '<div class="empty wm-none" hidden>Brak wyrobów pasujących do filtrów. Spróbuj przycisku „Wszystkie”.</div>';
    h += '<div class="wm-src"><h2>Jak czytać limity</h2>' + ogolneUwagi() + '</div>';
    return h;
  }

  function zastosuj() {
    var D = dane(), n = 0;
    D.list.forEach(function (it) {
      var ok = pasuje(it, STAN);
      $('#wm-' + $.escapeSelector(it.w.kod)).prop('hidden', !ok);
      if (ok) n++;
    });
    $('.wm-group').each(function () { $(this).prop('hidden', !$(this).find('.wm-item:not([hidden])').length); });
    $('.wm-none').prop('hidden', n > 0);
    $('#wm-count').text(plural(n, 'pozycja'));
  }

  function odczyt() {
    STAN.q = $('#wm-q').val() || '';
    STAN.grupa = $('#wm-grupa').val() || '';
    STAN.spec = $('#wm-spec').val() || '';
  }

  function skup(kod) {
    var $it = $('#wm-' + $.escapeSelector(kod));
    if (!$it.length) return;
    $it.prop('open', true);
    $it[0].scrollIntoView({ block: 'center' });
    $it.addClass('flash');
    zastosuj();
  }

  /* nagłówki grup przyklejają się pod przyklejoną wyszukiwarką: jej wysokość mierzymy po wyrenderowaniu */
  function uklad() {
    var $t = $('.wm-top');
    if ($t.length) document.documentElement.style.setProperty('--wm-top-h', $t.outerHeight() + 'px');
  }

  function bind() {
    $(window).on('resize', function () { if (App.route && App.route.name === 'wyroby') uklad(); });
    $(document).on('input', '#wm-q', function () { STAN.q = this.value; zastosuj(); });
    $(document).on('change', '#wm-grupa, #wm-spec', function () { odczyt(); zastosuj(); });
    $(document).on('click', '.wm-segb', function () {
      STAN.kto = String($(this).data('kto'));
      $('.wm-segb').removeClass('on').attr('aria-pressed', 'false');
      $(this).addClass('on').attr('aria-pressed', 'true');
      zastosuj();
    });
    $(document).on('click', '[data-act="wm-copy"]', function (e) {
      e.preventDefault(); e.stopPropagation();
      App.copyIcd(String($(this).data('kod')), this);
    });
    $(document).on('click', '[data-act="wm-rezydenci"]', function () { App.openModal(modalRezydenci(), 'modal-wm'); });
  }

  return { view: view, bind: bind, layout: uklad, focus: skup, apply: zastosuj, source: ZRODLO_HREF };
})();
