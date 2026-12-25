/* =========================================================
   przelicznik.js – Przelicznik jednostek parametrów – narzędzie w sekcji „Inne”
   Każdy parametr ma dwa pola: po lewej jednostka konwencjonalna, po prawej SI.
   Wpisanie w jednym wylicza drugie; kliknięcie wyniku (albo Enter) kopiuje go razem z jednostką. Dane: wpis w data/sciagi-ogolne.json ("narzedzia"). Pola współdzielą klasy .sc2-*; układ ma własne .pj-*.
   ========================================================= */
/* global $, R, App */
(function () {
  /* [id, nazwa, jednostka lewa, miejsca po lewej, jednostka prawa, miejsca po prawej, lewa → prawa, prawa → lewa] */
  function times(id, name, uL, pL, uR, pR, f) { // prawa = lewa × f
    return [id, name, uL, pL, uR, pR, function (v) { return v * f; }, function (v) { return v / f; }];
  }
  var bil = function (id, name) { return times(id, name, 'mg/dl', 2, 'µmol/l', 1, 17.1); };
  var chol = function (id, name) { return times(id, name, 'mg/dl', 0, 'mmol/l', 2, 1 / 38.67); };
  var prot = function (id, name) { return times(id, name, 'g/dl', 1, 'g/l', 0, 10); };
  var GROUPS = [
    ['Gospodarka węglowodanowa', [
      times('glu', 'Glukoza', 'mg/dl', 0, 'mmol/l', 1, 1 / 18.016),
      /* równanie IFCC–NGSP ma wyraz wolny, więc nie sam mnożnik */
      ['hba1c', 'HbA1c', '%', 1, 'mmol/mol', 0, function (v) { return (v - 2.15) * 10.929; }, function (v) { return v / 10.929 + 2.15; }]
    ]],
    ['Białka i bilirubina', [
      prot('bialko', 'Białko całkowite'), prot('alb', 'Albumina'),
      bil('bil', 'Bilirubina całkowita'), bil('bilb', 'Bilirubina bezpośrednia'), bil('bilp', 'Bilirubina pośrednia')
    ]],
    ['Gospodarka lipidowa', [
      chol('tc', 'Cholesterol całkowity'), chol('ldl', 'Cholesterol LDL'), chol('nhdl', 'Cholesterol nie-HDL'), chol('hdl', 'Cholesterol HDL'),
      times('tg', 'Triglicerydy (TG)', 'mg/dl', 0, 'mmol/l', 2, 1 / 88.57),
      times('lpa', 'Lipoproteina(a)', 'mg/dl', 0, 'nmol/l', 0, 2.5)
    ]]
  ];
  var NOTES = { lpa: 'Przeliczenie orientacyjne: w&nbsp;zależności od wielkości cząsteczki współczynnik wynosi ok.&nbsp;2–2,5. Do oceny ryzyka używaj jednostki z&nbsp;wyniku laboratorium.' };
  var ROWS = {};
  GROUPS.forEach(function (g) { g[1].forEach(function (r) { ROWS[r[0]] = r; }); });

  /* liczba dodatnia z przecinkiem albo kropką; wszystko inne to brak wartości */
  function num(v) {
    var s = String(v).trim();
    if (!/^\d+([.,]\d+)?$/.test(s)) return null;
    var n = parseFloat(s.replace(',', '.'));
    return n > 0 ? n : null;
  }

  /* side: 'l' albo 'p' – pole, w którym wpisano wartość; zwraca tekst do drugiego pola */
  function convert(id, side, value) {
    var r = ROWS[id], v = num(value);
    if (v === null) return '';
    var out = side === 'l' ? r[6](v) : r[7](v);
    return out > 0 ? out.toFixed(side === 'l' ? r[5] : r[3]).replace('.', ',') : '';
  }

  /* ---------- widok ---------- */
  function field(r, side) {
    var unit = side === 'l' ? r[2] : r[4];
    return '<span class="sc2-in pj-in"><input type="text" inputmode="decimal" autocomplete="off" maxlength="7" data-id="' + r[0] + '" data-side="' + side + '" aria-label="' + r[1] + ', ' + unit + '">' +
      '<span class="sc2-u"><span>' + unit + '</span>' +
        '<svg class="pj-tick" viewBox="0 0 24 24" aria-hidden="true"><path class="cp-tick" d="M5 12.5l4.5 4.5L19 7"/></svg></span></span>';
  }
  function row(r) {
    return '<div class="pj-row" role="group" aria-label="' + r[1] + '"><span class="sc2-l">' + r[1] + '</span>' +
      field(r, 'l') + '<span class="pj-eq" aria-hidden="true">' + (r[0] === 'lpa' ? '≈' : '=') + '</span>' + field(r, 'p') + '</div>' +
      (NOTES[r[0]] ? '<div class="sc2-note pj-note">' + NOTES[r[0]] + '</div>' : '');
  }
  function render() {
    function group(g) {
      return '<section class="pj-group" aria-label="' + g[0] + '"><h3 class="sc2-h">' + g[0] + '</h3>' + g[1].map(row).join('') + '</section>';
    }
    /* na szerokim ekranie dwie kolumny po 6–7 wierszy, żeby całość mieściła się bez przewijania: lipidy obok reszty */
    return '<div class="pj" data-tool="przelicznik"><div class="pj-cols">' + [GROUPS.slice(0, 2), GROUPS.slice(2)].map(function (col) {
      return '<div class="pj-col">' + col.map(group).join('') + '</div>';
    }).join('') + '</div><button type="button" class="btn btn-sm pj-clear">Wyczyść</button></div>';
  }

  /* ---------- obsługa (bez zapamiętywania: po każdym otwarciu pola są puste) ---------- */
  function bind($card) {
    var $root = $card.find('.pj');
    if (!$root.length) return;
    /* wyliczone pole: wyróżnione i kopiowane kliknięciem; wpisane – zwykłe */
    function mark($in, out) {
      $in.toggleClass('pj-out', out).attr('title', out ? 'Kliknij, aby skopiować' : null);
    }
    function copy($out) {
      var $box = $out.parent(), txt = $out.val() + ' ' + $box.find('.sc2-u span').text();
      App.copyText(txt).then(function () {
        clearTimeout($box.data('cpT'));
        $box.addClass('is-copied').data('cpT', setTimeout(function () { $box.removeClass('is-copied'); }, 1500));
        App.toast('Skopiowano: ' + txt);
      }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    }
    $root.on('click', '.pj-out', function () { copy($(this)); });
    $root.on('keydown', 'input', function (e) {
      if (e.key !== 'Enter') return;
      var $row = $(this).closest('.pj-row'), $out = $(this).is('.pj-out') ? $(this) : $row.find('.pj-out');
      if ($out.length) copy($out);
    });
    $root.on('input', 'input', function () {
      var $in = $(this), id = $in.data('id'), side = $in.data('side'), val = $.trim($in.val());
      var $other = $root.find('input[data-id="' + id + '"]').removeAttr('aria-invalid').not($in).val(convert(id, side, val));
      mark($in, false);
      mark($other, $other.val() !== '');
      if (val !== '' && num(val) === null) $in.attr('aria-invalid', 'true');
    });
    /* kliknięcie i wejście klawiaturą zaznaczają wartość, żeby od razu wpisać nową */
    $root.on('focus click', 'input', function () { this.select(); });
    $root.on('click', '.pj-clear', function () {
      var $all = $root.find('input').val('').removeAttr('aria-invalid');
      mark($all, false);
      $all.first().trigger('focus');
    });
    $root.find('input').val('');
  }

  R.tools.przelicznik = { render: render, bind: bind, convert: convert, num: num };
})();
