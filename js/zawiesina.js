/* =========================================================
   zawiesina.js – Przeliczanie dawki zawiesiny – narzędzie w sekcji „Inne”
   Ta sama substancja i ta sama dawka w mg, inne stężenie: ile ml preparatu B odpowiada dawce preparatu A.
   Dane: wpis w data/sciagi-ogolne.json ("narzedzia"). Pola współdzielą klasy .sc2-*; układ i wynik mają własne .zw-*.
   ========================================================= */
/* global $, R, App, icn */
(function () {
  var DEF = { vol: '1', mgA: '', mlA: '5', mg2A: '', mgB: '', mlB: '5', mg2B: '', two: '' };   // two: widoczne pola drugiego składnika
  var PRESETS = ['120', '200', '250', '400']; // mg w 5 ml
  var STATE = {};
  /* plus i minus w kółku; który widać, decyduje aria-expanded (CSS) */
  var TWO_ICON = '<span class="zw-dot"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="zw-v" d="M6 2v8"/><path d="M2 6h8"/></svg></span>';

  /* liczba dodatnia z przecinkiem albo kropką; wszystko inne to brak wartości */
  function num(v) {
    var s = String(v).trim();
    if (!/^\d+([.,]\d+)?$/.test(s)) return null;
    var n = parseFloat(s.replace(',', '.'));
    return n > 0 ? n : null;
  }

  /* drugi składnik porównujemy przy niezaokrąglonej objętości B – samo zaokrąglenie nie jest różnicą */
  function calc(st) {
    var vol = num(st.vol), mgA = num(st.mgA), mlA = num(st.mlA), mgB = num(st.mgB), mlB = num(st.mlB);
    var out = { dose: null, volB: null, second: null };
    if (vol === null || mgA === null || mlA === null) return out;
    out.dose = vol * mgA / mlA;
    if (mgB !== null && mlB !== null) out.volB = out.dose * mlB / mgB;
    var m2A = num(st.mg2A), m2B = num(st.mg2B);
    if (m2A !== null || m2B !== null) {
      var a = m2A !== null ? vol * m2A / mlA : null;
      var b = m2B !== null && out.volB !== null ? out.volB * m2B / mlB : null;
      var diff = a !== null && b !== null ? b - a : null;
      out.second = { a: a, b: b, diff: diff, differs: diff !== null && Math.abs(diff) >= 0.05 };
    }
    return out;
  }

  /* ---------- widok ---------- */
  function fmt(v, places) {
    var p = Math.pow(10, places === undefined ? 1 : places);
    return String(Math.round(v * p) / p).replace('.', ',');
  }
  /* objętość do 0,1 ml; bardzo małe wartości do 0,01 ml, żeby nie pokazać „0 ml” */
  function fmtVol(v) { return fmt(v, v < 0.1 ? 2 : 1); }

  function readState() { return $.extend({}, DEF, STATE); }

  function numIn(name, unit, label, ph) {
    return '<span class="sc2-in zw-in"><input type="text" inputmode="decimal" autocomplete="off" maxlength="7" name="' + name + '" aria-label="' + label + '"' +
      (ph ? ' placeholder="' + ph + '"' : '') + '>' + (unit ? '<span class="sc2-u">' + unit + '</span>' : '') + '</span>';
  }
  /* kolumny A i B to siostry: te same wiersze na tej samej wysokości (subgrid), B ma pusty wiersz w miejscu objętości dawki */
  function prep(k) {
    var n = 'Preparat ' + k;
    return '<div class="zw-prep" role="group" aria-label="' + n + '">' +
      '<div class="zw-title"><h3 class="sc2-h">' + n + '</h3><span class="muted small">' + (k === 'A' ? 'mam dawkę' : 'zamieniam na') + '</span></div>' +
      '<div class="zw-conc-row"><div class="zw-f"><span class="sc2-l">Stężenie</span>' +
        '<span class="zw-first">' + numIn('mg' + k, 'mg', n + ': zawartość w mg') +
          '<button type="button" class="zw-two" aria-expanded="false" aria-label="Dodaj drugi składnik w obu preparatach" title="Dodaj drugi składnik w obu preparatach">' + TWO_ICON + '</button></span>' +
        '<span class="zw-second-mg">' + numIn('mg2' + k, 'mg', n + ': drugi składnik w mg', '2. skł.') + '</span>' +
        '<span class="zw-per-ml"><span class="zw-slash" aria-hidden="true">/</span>' + numIn('ml' + k, 'ml', n + ': w ilu ml') + '</span></div>' +
      '<div class="zw-presets" role="group" aria-label="Częste stężenia">' + PRESETS.map(function (mg) {
        return '<button type="button" class="zw-preset" data-k="' + k + '" data-mg="' + mg + '">' + mg + '<small>/5</small></button>';
      }).join('') + '</div></div>' +
      (k === 'A' ? '<div class="zw-f"><span class="sc2-l">Objętość dawki</span>' + numIn('vol', 'ml', 'Objętość dawki preparatu A w ml') + '</div>' : '<div></div>') +
    '</div>';
  }

  function render() {
    return '<div class="zw" data-tool="zawiesina"><div class="zw-layout">' +
      '<section class="zw-form" aria-label="Preparaty">' + prep('A') + prep('B') + '</section>' +
      '<section class="zw-res" aria-label="Wynik"><div class="zw-result" aria-live="polite"></div></section></div>' +
      '<button type="button" class="btn btn-sm zw-clear">Wyczyść formularz</button>' +
      '<p class="sc2-foot">Przeliczenie dotyczy tej samej substancji i tej samej dawki w mg.</p></div>';
  }

  function result(st) {
    var r = calc(st);
    var bad = Object.keys(DEF).some(function (n) { return st[n] !== '' && num(st[n]) === null; });
    var h = bad ? '<div class="sc2-note">Wpisz liczby większe od zera, np. 62,5.</div>' : '';
    if (r.volB === null) return h + '<div class="sc2-empty">Podaj stężenie obu preparatów i objętość dawki.</div>';
    var txt = fmtVol(r.volB) + ' ml';
    /* przyciskiem (i podświetleniem) jest tylko to, co trafia do schowka; podpis i ikona stoją obok */
    h += '<div class="zw-head">' +
        '<button type="button" class="zw-vol" data-copy="' + txt + '" title="Kliknij, aby skopiować" aria-label="' + txt + ' preparatu B. Kliknij, aby skopiować">' +
          '<span class="sc2-big">' + fmtVol(r.volB) + '<small>ml</small></span></button>' +
        '<span class="sc2-res-lbl zw-tail">preparatu B<span class="zw-ico" aria-hidden="true">' + icn('copy') + '</span></span></div>' +
      '<div class="sc2-calc">Dawka: <b>' + fmt(r.dose, 2) + ' mg</b><br>' +
        fmt(num(st.vol), 2) + ' ml × ' + fmt(num(st.mgA), 2) + ' mg/' + fmt(num(st.mlA), 2) + ' ml = ' +
        fmt(r.dose, 2) + ' mg; w preparacie B to ' + fmt(r.volB, 2) + ' ml</div>';
    var s = r.second;
    if (!s) return h;
    var mg = function (v) { return v === null ? '–' : '<b>' + fmt(v) + ' mg</b>'; };
    h += '<div class="zw-second">Drugi składnik: w dawce A ' + mg(s.a) + ', w dawce B ' + mg(s.b) + '</div>';
    if (s.differs) {
      h += '<div class="sc2-note zw-warn" role="alert"><b>Różna dawka drugiego składnika:</b> ' + fmt(s.b) + ' mg zamiast ' + fmt(s.a) + ' mg (' +
        (s.diff > 0 ? '+' : '−') + fmt(Math.abs(s.diff)) + ' mg).</div>';
    } else if (s.a === null || s.b === null) {
      h += '<div class="sc2-hint">Aby porównać, podaj drugi składnik w obu preparatach.</div>';
    }
    return h;
  }

  function update($root) {
    var st = readState();
    $root.find('.zw-result').html(result(st));
    $root.toggleClass('is-two', !!st.two);
    var label = (st.two ? 'Usuń' : 'Dodaj') + ' drugi składnik w obu preparatach';
    $root.find('.zw-two').attr({ 'aria-expanded': st.two ? 'true' : 'false', 'aria-label': label, title: label });
    $root.find('.zw-preset').each(function () {
      var k = $(this).data('k');
      var on = num(st['mg' + k]) === +$(this).data('mg') && num(st['ml' + k]) === 5;
      $(this).attr('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------- obsługa ---------- */
  function bind($card) {
    var $root = $card.find('.zw');
    if (!$root.length) return;
    function restore() {
      var st = readState();
      Object.keys(DEF).forEach(function (n) { $root.find('[name="' + n + '"]').val(st[n]); });
    }
    function save() {
      var st = {};
      Object.keys(DEF).forEach(function (n) { if (n !== 'two') st[n] = $.trim($root.find('[name="' + n + '"]').val()); });
      st.two = readState().two;
      STATE = st;
    }
    $root.on('input', 'input', function () { save(); update($root); });
    /* kliknięcie i wejście klawiaturą zaznaczają wartość, żeby od razu wpisać nową */
    $root.on('focus click', 'input', function () { this.select(); });
    /* ukryte pola nie mogą dalej liczyć się w wyniku, więc zamknięcie je czyści */
    $root.on('click', '.zw-two', function () {
      var k = $(this).closest('.zw-prep').index() === 0 ? 'A' : 'B', open = !readState().two;
      if (!open) $root.find('[name="mg2A"], [name="mg2B"]').val('');
      save(); STATE.two = open ? '1' : ''; update($root);
      if (open) $root.find('[name="mg2' + k + '"]').trigger('focus');
    });
    $root.on('click', '.zw-preset', function () {
      var k = $(this).data('k');
      $root.find('[name="mg' + k + '"]').val($(this).data('mg'));
      $root.find('[name="ml' + k + '"]').val('5');
      save(); update($root);
    });
    $root.on('click', '.zw-clear', function () { STATE = {}; restore(); update($root); $root.find('[name="mgA"]').trigger('focus'); });
    $root.on('click', '.zw-vol', function () {
      var txt = $(this).attr('data-copy'), btn = this;
      App.copyText(txt).then(function () { App.copied(btn); App.toast('Skopiowano wynik'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    restore(); update($root);
  }

  R.tools.zawiesina = { reset: function () { STATE = {}; }, render: render, bind: bind, calc: calc, num: num };
})();
