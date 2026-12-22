/* =========================================================
   depreskrypcja.js – Depreskrypcja leków nasennych (schemat standardowy / wolny)
   Narzędzie w kategorii „Nasenne i uspokajające”. Dane: wpis "narzedzia" w data/nasenne-i-uspokajajace.json.
   Obliczenia: js/depreskrypcja-logika.js (testy: tools/test-depreskrypcja.mjs).
   Wynik: edytowalna tabela (okresy 14-dniowe × dni tygodnia), kopiowanie do zaleceń i wydruk A4.
   ========================================================= */
/* global $, R, DB, App, icn, Depreskrypcja */
(function () {
  var KAT = 'nasenne-i-uspokajajace';
  var GRUPY = /zetki|benzodiazepin/i;           // grupy, z których pochodzi lista preparatów
  var DAYS = ['Pn', 'Wt', 'Śr', 'Czw', 'Pt', 'So', 'Nd'];
  var SCHEMA = {
    std: { n: 'standardowy', zalety: 'krótszy okres odstawiania leku', wady: 'większe ryzyko objawów odstawiennych',
      uwaga: 'W razie objawów odstawiennych opóźnij kolejną redukcję o 2 tygodnie lub przejdź na schemat wolny.' },
    slow: { n: 'wolny', zalety: 'niskie ryzyko objawów odstawiennych', wady: 'długi okres odstawiania leku',
      uwaga: 'W razie objawów odstawiennych opóźnij kolejną redukcję o 2 tygodnie.' }
  };
  var SRC = 'Algorytm odstawiania (depreskrypcji) leków nasennych u osób w wieku od 55 r.ż.; konsultacja merytoryczna prof. Adam Wichniak; depreskrypcja.pl';
  var uid = 0;

  var STATE = fresh();
  function fresh() { return { lek: '', mg: '', dq: 4, quarters: false, schema: 'std', start: '', edits: {} }; }
  var PLAN = [];        // okresy z obliczeń: [{ index, days: [7 ćwiartek], sum }]

  function nb(s) { return s.replace(/(^|[\s>(])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function parseMg(s) {
    s = $.trim(String(s || '')).replace(',', '.').replace(/\s*mg$/i, '');
    var v = /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
    return v > 0 && v <= 1000 ? v : null;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
  }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  /* dd.mm; z rokiem, gdy różni się od roku poprzednio podanej daty (y.last), a y0 = -1 wymusza rok */
  function dm(d, y0, y) {
    var withY = d.getFullYear() !== y0;
    if (y) { y.last = d.getFullYear(); }
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + (withY ? '.' + d.getFullYear() : '');
  }

  /* ---------- lista preparatów z bazy ---------- */
  function mgOf(d) {
    var m = String(d && d.d !== undefined ? d.d : d).match(/^\s*(\d+(?:[.,]\d+)?)\s*mg/);
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  function catalog() {
    var kat = (window.DB && DB.kat && DB.kat[KAT]) || { grupy: [] }, list = [], subst = {};
    kat.grupy.forEach(function (g) {
      if (!GRUPY.test(g.nazwa + ' ' + (g.id || '') + ' ' + (g.skrot || ''))) return;
      (g.substancje || []).forEach(function (s) {
        var su = subst[s.nazwa] || (subst[s.nazwa] = { n: s.nazwa, sub: '', mg: {} });
        (s.leki || []).forEach(function (l) {
          var mg = {};
          (l.dawki || []).forEach(function (d) { var v = mgOf(d); if (v) { mg[v] = 1; su.mg[v] = 1; } });
          list.push({ n: l.nazwa + (l.wariant ? ' ' + l.wariant : ''), sub: s.nazwa, mg: mg });
        });
      });
    });
    Object.keys(subst).forEach(function (k) { list.push(subst[k]); });
    return list;
  }
  function findLek(name) {
    var q = $.trim(name).toLowerCase();
    return q ? catalog().filter(function (x) { return x.n.toLowerCase() === q; })[0] : null;
  }
  function mgList(x) { return x ? Object.keys(x.mg).map(Number).sort(function (a, b) { return a - b; }) : []; }

  /* ---------- obliczenia ---------- */
  function recompute() {
    PLAN = Depreskrypcja.plan({ schema: STATE.schema, dayQ: STATE.dq, quarters: STATE.quarters }).periods;
  }
  function cellQ(i, d) { var e = STATE.edits[i + '-' + d]; return e === undefined ? PLAN[i].days[d] : e; }
  function rowDays(i) { var a = []; for (var d = 0; d < 7; d++) a.push(cellQ(i, d)); return a; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function edited() { return Object.keys(STATE.edits).length > 0; }

  /* wiersze do wyświetlenia/kopiowania: [{ from, to, days, sum, off }] */
  function rows() {
    var s = parseDate(STATE.start) || new Date(), y = { last: s.getFullYear() };
    return PLAN.map(function (p, i) {
      var days = rowDays(i), t = sum(days), a = addDays(s, 14 * i), b = addDays(a, 13);
      var da = dm(a, y.last, y), db = dm(b, y.last, y);
      return { i: i, a: da, b: db, days: days, sum: t, off: t === 0 };
    });
  }

  function doseTxt(q, plain) { return Depreskrypcja.fmt(q, plain); }
  function mgDay() { var v = parseMg(STATE.mg); return v ? v * STATE.dq / 4 : null; }
  function lekTxt() {
    var v = parseMg(STATE.mg), n = $.trim(STATE.lek);
    return (n || 'lek nasenny') + (v ? ' ' + num(v) + ' mg' : '');
  }

  /* ---------- widok ---------- */
  function options(cur, max, step) {
    var vals = [], q;
    for (q = 0; q <= max; q += step) vals.push(q);
    if (vals.indexOf(cur) < 0) { vals.push(cur); vals.sort(function (a, b) { return a - b; }); }
    return vals.map(function (v) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + doseTxt(v) + '</option>'; }).join('');
  }

  function table() {
    var step = STATE.quarters ? 1 : 2, r = rows();
    if (!r.length) return '<div class="sc2-empty">Wybierz liczbę tabletek dziennie.</div>';
    var h = '<div class="zd-tw dp-tw"><table class="zd-t dp-t"><thead><tr><th scope="col">Okres</th>' +
      DAYS.map(function (d) { return '<th scope="col" class="dp-d">' + d + '</th>'; }).join('') +
      '<th scope="col" class="dp-d dp-sum">Razem tbl./tydz.</th></tr></thead><tbody>';
    r.forEach(function (x) {
      h += '<tr class="' + (x.off ? 'dp-off' : '') + '"><th scope="row">' + (x.off ? 'od&nbsp;' + x.a : x.a + '–' + x.b) + '</th>';
      x.days.forEach(function (q, d) {
        var ed = STATE.edits[x.i + '-' + d] !== undefined && STATE.edits[x.i + '-' + d] !== PLAN[x.i].days[d];
        h += '<td class="dp-d' + (ed ? ' dp-ed' : '') + '"><select class="dp-c" data-i="' + x.i + '" data-d="' + d + '" aria-label="' + esc(DAYS[d] + ', okres od ' + x.a) + '">' +
          options(q, Math.max(STATE.dq, q), step) + '</select></td>';
      });
      h += '<td class="dp-d dp-sum">' + (x.off ? 'lek odstawiony' : doseTxt(x.sum)) + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  /* nagłówek wyniku: kluczowe liczby po lewej, akcje po prawej (widoczne bez przewijania tabeli) */
  function head() {
    var r = rows(), s = SCHEMA[STATE.schema], mg = mgDay(), weeks = r.length * 2;
    return '<div class="dp-head"><div class="dp-facts">' +
      '<p class="dp-lead">' + nb('Odstawienie po ok. <b>' + weeks + ' tygodniach</b> <span class="dp-dim">· ' + (r.length - 1) + ' okresów redukcji po 14 dni</span>') + '</p>' +
      '<p class="dp-dim dp-sub">' + nb('Start: ' + doseTxt(STATE.dq) + ' tabl./dobę' + (mg ? ' (' + num(mg) + ' mg)' : '') + '. Zalety: ' + s.zalety + '. Wady: ' + s.wady + '.') + '</p></div>' +
      '<div class="dp-actions">' +
      '<button type="button" class="btn btn-sm dp-copy">' + icn('copy') + 'Kopiuj do zaleceń</button>' +
      '<button type="button" class="btn btn-sm dp-print">' + icn('print') + 'Drukuj</button></div></div>';
  }

  function result() {
    return head() + '<div class="dp-tbl">' + table() + '</div>' +
      '<div class="dp-foot"><p class="dp-dim">' + nb(SCHEMA[STATE.schema].uwaga + ' Dni redukcji można dostosować do preferencji pacjenta: kliknij komórkę, aby zmienić dawkę w danym dniu.') + '</p>' +
      '<button type="button" class="btn btn-sm dp-reset"' + (edited() ? '' : ' hidden') + '>Przywróć wyliczony schemat</button></div>';
  }

  /* ---------- schowek ---------- */
  function asText() {
    var s = SCHEMA[STATE.schema], mg = mgDay(), out = [];
    out.push('Depreskrypcja: ' + lekTxt() + ', obecnie ' + doseTxt(STATE.dq, true) + ' tabl./dobę' + (mg ? ' (' + num(mg) + ' mg)' : '') +
      ' – schemat ' + s.n + ', redukcja co 2 tyg., start ' + dm(parseDate(STATE.start) || new Date(), -1) + '.');
    rows().forEach(function (x) {
      if (x.off) { out.push('Od ' + x.a + ': lek odstawiony.'); return; }
      out.push('Od ' + x.a + ' przez 2 tyg.: ' + x.days.map(function (q, d) { return DAYS[d] + ' ' + doseTxt(q, true); }).join(', ') + ' tabl.');
    });
    out.push(s.uwaga);
    return out.join('\n');
  }

  /* ---------- wydruk (A4 pionowo, wg formularza z PDF): jeden tydzień kalendarzowy (pon–nd) w wierszu ---------- */
  function printDoc() {
    var s = SCHEMA[STATE.schema], st = parseDate(STATE.start) || new Date(), mg = mgDay(), box = '<span class="dp-bx"></span>';
    var r = rows(), offI = r.length, i;
    for (i = 0; i < r.length; i++) if (r[i].off) { offI = i; break; }
    var dow = (st.getDay() + 6) % 7, m0 = addDays(st, -dow);
    var nWeeks = Math.floor((dow + 14 * offI) / 7) + 1, y = { last: st.getFullYear() };
    var h = '<div class="mat-doc dp-doc"><h1 class="dp-title">Schemat stopniowej redukcji dawki leku nasennego – <span class="dp-' + STATE.schema + '">' + s.n.toUpperCase() + '</span></h1>' +
      '<div class="dp-fields"><div><b>Data rozpoczęcia redukcji dawki leku nasennego:</b> ' + dm(st, -1) + '</div>' +
      '<div><b>Dawka dobowa w momencie rozpoczęcia redukcji (mg oraz liczba tabletek):</b> ' + (mg ? num(mg) + ' mg, ' : '') + doseTxt(STATE.dq) + ' tabl.</div>' +
      '<div><b>Nazwa leku nasennego:</b> ' + esc($.trim(STATE.lek) || '…………………………') + (parseMg(STATE.mg) ? ' ' + num(parseMg(STATE.mg)) + ' mg' : '') + '</div></div>' +
      '<table class="dp-ptbl"><thead><tr><th>Tydzień</th>' + DAYS.map(function (d) { return '<th>' + d + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var w = 0; w < nWeeks; w++) {
      var mon = addDays(m0, 7 * w), sun = addDays(mon, 6);
      h += '<tr><th>' + dm(mon, y.last, y) + '–' + dm(sun, y.last, y) + '</th>';
      for (var d = 0; d < 7; d++) {
        var k = 7 * w + d - dow;               // dzień od początku redukcji
        if (k < 0) { h += '<td class="dp-pre"></td>'; continue; }
        var pi = Math.floor(k / 14), q = pi >= offI ? 0 : r[pi].days[d];
        h += q ? '<td><b>' + doseTxt(q) + '</b>' + box + '</td>' : '<td><b>0</b></td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table><p class="dp-note">* ' + s.uwaga + ' Kratka oznacza dzień przyjęcia dawki – zaznacz ją po zażyciu leku.' +
      (offI < r.length ? ' Od ' + r[offI].a + ' lek odstawiony.' : '') + '</p>' +
      '<p class="dp-src">' + SRC + '</p></div>';
    return h;
  }

  /* ---------- obsługa ---------- */
  function readForm($root) {
    STATE.lek = $root.find('[name="lek"]').val();
    STATE.mg = $root.find('[name="mg"]').val();
    STATE.quarters = $root.find('[name="podzial"]:checked').val() === '1';
    STATE.dq = parseInt($root.find('[name="dq"]').val(), 10) || 4;
    STATE.schema = $root.find('[name="schema"]:checked').val() || 'std';
    STATE.start = $root.find('[name="start"]').val();
  }
  function dqOptions(sel) {
    var step = STATE.quarters ? 1 : 2, h = '', q;
    for (q = step; q <= 16; q += step) h += '<option value="' + q + '"' + (q === sel ? ' selected' : '') + '>' + doseTxt(q) + '</option>';
    return h;
  }
  function render() {
    var id = 'dp' + (++uid);
    var today = iso(new Date());
    return '<div class="zd dp" data-tool="depreskrypcja">' +
      '<div class="dp-form">' +
        '<div class="zd-f dp-cb"><label class="sc2-l" for="' + id + '-l">Preparat</label><input type="text" id="' + id + '-l" name="lek" autocomplete="off" spellcheck="false" placeholder="np. zolpidem, Stilnox albo inny lek"></div>' +
        '<div class="zd-f dp-cb"><label class="sc2-l" for="' + id + '-m">Dawka 1&nbsp;tabletki</label><span class="dp-mg"><input type="text" id="' + id + '-m" inputmode="decimal" autocomplete="off" name="mg"><span class="dp-u" aria-hidden="true">mg</span></span></div>' +
        '<div class="zd-f"><label class="sc2-l" for="' + id + '-d">Tabletek dziennie</label><select id="' + id + '-d" name="dq"></select></div>' +
        '<div class="zd-f"><span class="sc2-l" id="' + id + '-s">Schemat</span>' +
          '<div class="dp-seg" role="radiogroup" aria-labelledby="' + id + '-s">' +
            '<label><input type="radio" name="schema" value="std" checked><span>Standardowy <small>−25%</small></span></label>' +
            '<label><input type="radio" name="schema" value="slow"><span>Wolny <small>−10%</small></span></label></div></div>' +
        '<div class="zd-f"><label class="sc2-l" for="' + id + '-t">Początek redukcji</label><input type="date" id="' + id + '-t" name="start" value="' + today + '" class="dp-date"></div>' +
        '<div class="zd-f"><span class="sc2-l" id="' + id + '-p">Podział tabletki</span>' +
          '<div class="dp-seg" role="radiogroup" aria-labelledby="' + id + '-p">' +
            '<label><input type="radio" name="podzial" value="2" checked><span>½ tabl.</span></label>' +
            '<label><input type="radio" name="podzial" value="1"><span>¼ tabl.</span></label></div></div>' +
      '</div>' +
      '<div class="dp-result" aria-live="polite"></div>' +
      '<details class="zd-rules"><summary>Przed rozpoczęciem redukcji</summary><ul>' +
        '<li>' + nb('Algorytm dotyczy osób w wieku od 55 r.ż. przyjmujących benzodiazepiny lub niebenzodiazepinowe leki nasenne.') + '</li>' +
        '<li>' + nb('Przeciwwskazania do depreskrypcji (skieruj do specjalisty): padaczka, niestabilny stan somatyczny lub stan terminalny, ciężkie zaburzenia psychiczne (alkoholowy zespół abstynencyjny, ostry epizod psychotyczny, ciężki epizod depresyjny, epizod maniakalny, nasilony lęk lub niepokój).') + '</li>' +
        '<li>' + nb('Schemat przedstawia się pacjentowi zgodnie z jego preferencjami co do szybkości odstawiania. Do wyboru jest też zmniejszenie dawki bez całkowitego odstawienia.') + '</li>' +
        '<li>' + nb('Tabletka, której nie da się podzielić na tak małe części: rozważ lek recepturowy z tą substancją czynną.') + '</li></ul></details>' +
      '<p class="sc2-foot">' + nb('Schemat jest wskazówką i nie zastępuje oceny klinicznej ani ChPL. Dla 1 tabletki dziennie wynik odpowiada tabelom z materiału źródłowego; dla innych dawek obliczany jest tą samą regułą (redukcja o 25% lub 10% sumy tygodniowej, zaokrąglona w dół do ½ tabletki, co najmniej ½ tabletki).') + '</p></div>';
  }

  /* ---------- własna lista podpowiedzi (zamiast systemowego datalist) ---------- */
  function fold(t) {
    return String(t).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function lekItems(q) {
    q = fold($.trim(q));
    var all = catalog(), hit = all.filter(function (x) { return !q || fold(x.n).indexOf(q) >= 0 || fold(x.sub).indexOf(q) >= 0; });
    hit.sort(function (a, b) {   // trafienia od początku nazwy najpierw, potem preparaty przed substancjami
      var pa = fold(a.n).indexOf(q) === 0 ? 0 : 1, pb = fold(b.n).indexOf(q) === 0 ? 0 : 1;
      return pa - pb || (!!a.sub - !!b.sub) * -1 || a.n.localeCompare(b.n, 'pl');
    });
    return hit.slice(0, 40).map(function (x) {
      var m = mgList(x);
      return { value: x.n, label: x.n, hint: x.sub ? x.sub.toLowerCase() : 'substancja', mg: m.length ? m.map(num).join(', ') + '\u00a0mg' : '' };
    });
  }
  function mgItems($root) {
    var f = findLek($root.find('[name="lek"]').val());
    return mgList(f).map(function (v) { return { value: num(v), label: num(v) + '\u00a0mg' }; });
  }
  /* getItems(query) → [{ value, label, hint?, mg? }]; onPick(value) po wyborze */
  function combo($input, getItems, onPick, showAll) {
    var $box = $('<div class="dp-sug" role="listbox" hidden></div>').attr('id', $input[0].id + '-sug'), act = -1, items = [];
    $input.after($box).attr({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': $box[0].id });
    function close() { $box.prop('hidden', true).empty(); act = -1; $input.attr('aria-expanded', 'false').removeAttr('aria-activedescendant'); }
    function mark(i) {
      act = i;
      $box.children().removeClass('active').eq(i).addClass('active');
      if (i >= 0) {
        var el = $box.children()[i];
        $input.attr('aria-activedescendant', el.id);
        if (el.offsetTop < $box[0].scrollTop) $box[0].scrollTop = el.offsetTop;
        else if (el.offsetTop + el.offsetHeight > $box[0].scrollTop + $box[0].clientHeight) $box[0].scrollTop = el.offsetTop + el.offsetHeight - $box[0].clientHeight;
      } else $input.removeAttr('aria-activedescendant');
    }
    function open(all) {
      items = getItems(all ? '' : $input.val());
      // jedyna pozycja identyczna z wpisaną nie wymaga listy
      if (!items.length || (items.length === 1 && fold(items[0].value) === fold($input.val()))) return close();
      $box.html(items.map(function (it, i) {
        return '<div class="dp-opt" role="option" id="' + $box[0].id + '-' + i + '" data-i="' + i + '"><span class="dp-opt-n">' + esc(it.label) + '</span>' +
          (it.hint ? '<span class="dp-opt-h">' + esc(it.hint) + '</span>' : '') + (it.mg ? '<span class="dp-opt-m">' + esc(it.mg) + '</span>' : '') + '</div>';
      }).join('')).prop('hidden', false);
      $input.attr('aria-expanded', 'true');
      mark(-1);
    }
    function pick(i) { var it = items[i]; if (!it) return; $input.val(it.value); close(); onPick(it.value); }
    $input.on('input', function () { open(false); });
    $input.on('focus click', function () { if (showAll || $.trim($input.val())) open(showAll && !$.trim($input.val())); });
    $input.on('keydown', function (ev) {
      var k = ev.key, n = items.length, shown = !$box.prop('hidden');
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        if (!shown) { open(showAll); return ev.preventDefault(); }
        mark(k === 'ArrowDown' ? (act + 1) % n : (act <= 0 ? n - 1 : act - 1)); ev.preventDefault();
      } else if (k === 'Enter' && shown && act >= 0) { ev.preventDefault(); pick(act); }
      else if (k === 'Escape' && shown) { ev.preventDefault(); ev.stopPropagation(); close(); }
      else if (k === 'Tab') close();
    });
    $input.on('blur', function () { setTimeout(close, 120); });
    $box.on('mousedown', function (ev) { ev.preventDefault(); });   // fokus zostaje w polu
    $box.on('mousemove', '.dp-opt', function () { var i = +$(this).data('i'); if (i !== act) mark(i); });
    $box.on('click', '.dp-opt', function () { pick(+$(this).data('i')); });
  }

  /* po zmianie preparatu: moc uzupełnia się sama, gdy lek ma jedną moc */
  function lekChanged($root) {
    var f = findLek($root.find('[name="lek"]').val()), v = mgList(f), $mg = $root.find('[name="mg"]');
    if (f && v.length === 1) $mg.val(num(v[0]));
    readForm($root); paint($root);
  }

  function paint($root) {
    $root.find('[name="dq"]').html(dqOptions(STATE.dq));
    recompute();
    $root.find('.dp-result').html(result());
  }

  function bind($card) {
    var $root = $card.find('.dp');
    if (!$root.length) return;
    if (!STATE.start) STATE.start = $root.find('[name="start"]').val();
    $root.find('[name="lek"]').val(STATE.lek);
    $root.find('[name="mg"]').val(STATE.mg);
    $root.find('[name="podzial"][value="' + (STATE.quarters ? 1 : 2) + '"]').prop('checked', true);
    $root.find('[name="schema"][value="' + STATE.schema + '"]').prop('checked', true);
    $root.find('[name="start"]').val(STATE.start);
    paint($root);
    combo($root.find('[name="lek"]'), lekItems, function () { lekChanged($root); }, true);
    combo($root.find('[name="mg"]'), function () { return mgItems($root); }, function () { readForm($root); paint($root); }, true);

    // zmiana parametrów kasuje ręczne poprawki (z potwierdzeniem)
    function changed(auto) {
      var prev = $.extend({}, STATE);
      readForm($root);
      var calc = ['dq', 'quarters', 'schema'].some(function (k) { return prev[k] !== STATE[k]; });
      if (calc && edited()) {
        if (!window.confirm('Zmiana parametrów usunie ręczne poprawki w tabeli. Kontynuować?')) {
          STATE = prev;
          $root.find('[name="podzial"][value="' + (STATE.quarters ? 1 : 2) + '"]').prop('checked', true);
          $root.find('[name="schema"][value="' + STATE.schema + '"]').prop('checked', true);
          paint($root);
          return;
        }
        STATE.edits = {};
      }
      paint($root);
    }
    $root.on('input', '[name="lek"]', function () { lekChanged($root); });
    $root.on('input', '[name="mg"], [name="start"]', function () { readForm($root); paint($root); });
    $root.on('change', '[name="dq"], [name="schema"], [name="podzial"]', function () { changed(); });
    $root.on('change', '.dp-c', function () {
      var i = +$(this).data('i'), d = +$(this).data('d'), q = parseInt($(this).val(), 10);
      if (q === PLAN[i].days[d]) delete STATE.edits[i + '-' + d]; else STATE.edits[i + '-' + d] = q;
      $root.find('.dp-result').html(result());
    });
    $root.on('click', '.dp-reset', function () { STATE.edits = {}; paint($root); });
    $root.on('click', '.dp-copy', function () {
      var btn = this;
      App.copyText(asText()).then(function () { App.copied(btn); App.toast('Skopiowano schemat'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    $root.on('click', '.dp-print', function () { App.printNode(printDoc()); });
  }

  R.tools['depreskrypcja'] = { render: render, bind: bind, reset: function () { STATE = fresh(); } };
})();
