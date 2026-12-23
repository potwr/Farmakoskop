/* =========================================================
   centor.js – Skala Centora w modyfikacji McIsaaca (narzędzie w kategorii „Antybiotyki”)
   Dane: wpis w data/antybiotyki.json ("narzedzia"); punkty liczone w przeglądarce.
   Układ współdzieli klasy .sc2-* i .eg-*; lista kryteriów ma własne klasy .ct-*.
   ========================================================= */
/* global $, R */
(function () {
  var CRIT = [
    ['temp', 'Temperatura ciała &gt;38&nbsp;°C'],
    ['kaszel', 'Nie występuje kaszel'],
    ['wezly', 'Powiększone węzły chłonne szyjne przednie'],
    ['migdalki', 'Wysięk na&nbsp;migdałkach i&nbsp;ich obrzęk']
  ];
  var AGES = [['1', '3–14 lat', '+1'], ['0', '15–44 lat', '0'], ['-1', '≥45 lat', '−1']];
  var PBHA = 'wykonaj „szybki” test na&nbsp;obecność antygenu PBHA (gdy niedostępny&nbsp;→ zleć posiew wymazu z&nbsp;gardła); decyzja o&nbsp;leczeniu zależnie od&nbsp;wyniku';

  function score(checked, age) { return checked + (+age); }
  function advice(n) {
    if (n <= 1) return '<p class="ct-adv">Leczenie objawowe, diagnostyka bakteriologiczna niepotrzebna.</p>';
    if (n <= 3) return '<p class="ct-adv">W' + PBHA.slice(1) + '.</p>';
    return '<ul class="ct-adv"><li><b>Objawy nasilone</b>&nbsp;→ zleć antybiotyk</li><li><b>Objawy łagodne</b>&nbsp;→ ' + PBHA + '</li></ul>';
  }
  function points(n) {
    var a = Math.abs(n);
    return a === 1 ? 'punkt' : (a >= 2 && a <= 4 ? 'punkty' : 'punktów');
  }

  function update($root) {
    var age = $root.find('[name="ct-age"]:checked').val(), $res = $root.find('.ct-result');
    if (age === undefined) { $res.html('<div class="sc2-empty">Zaznacz objawy i&nbsp;wybierz wiek pacjenta.</div>'); return; }
    var n = score($root.find('.ct-crit input:checked').length, age);
    $res.html('<div class="eg-num">' + String(n).replace('-', '−') + ' <span class="eg-unit">' + points(n) + '</span></div>' +
      '<div class="ct-h">Zalecane postępowanie</div>' + advice(n));
  }

  function render() {
    return '<div class="ct" data-tool="centor"><div class="sc2-grid"><div class="sc2-col">' +
      '<section aria-label="Kryteria"><div class="sc2-head"><h3 class="sc2-h">Kryteria</h3><button type="button" class="btn btn-sm ct-clear">Wyczyść</button></div>' +
      '<div class="ct-crit">' + CRIT.map(function (c) {
        return '<label class="ct-row"><input type="checkbox" name="ct-' + c[0] + '" autocomplete="off"><span class="ct-txt">' + c[1] + '</span><span class="ct-pts">+1</span></label>';
      }).join('') + '</div>' +
      '<h3 class="sc2-h ct-age-h">Wiek</h3><div class="ct-age" role="radiogroup" aria-label="Wiek">' + AGES.map(function (a) {
        return '<label class="ct-row"><input type="radio" name="ct-age" value="' + a[0] + '" autocomplete="off"><span class="ct-txt">' + a[1] + '</span><span class="ct-pts">' + a[2] + '</span></label>';
      }).join('') + '</div></section></div>' +
      '<div class="sc2-col"><section class="sc2-res" aria-label="Wynik"><div class="ct-result" aria-live="polite"></div></section></div></div></div>';
  }

  function bind($card) {
    var $root = $card.find('.ct');
    if (!$root.length) return;
    $root.on('change', 'input', function () { update($root); });
    $root.on('click', '.ct-clear', function () { $root.find('input').prop('checked', false); update($root); });
    update($root);
  }

  /* stan żyje tylko w polach formularza: każde przerysowanie widoku daje puste kryteria, więc „reset” nie jest potrzebny */
  R.tools.centor = { render: render, bind: bind, score: score };
})();
