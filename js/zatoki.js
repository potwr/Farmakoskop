/* =========================================================
   zatoki.js – Kryteria rozpoznania ostrego bakteryjnego zapalenia zatok (kategoria „Antybiotyki”)
   Dane: wpis w data/antybiotyki.json ("narzedzia"). Układ współdzieli klasy .sc2-* i .ct-* (jak centor.js).
   ========================================================= */
/* global $, R, icn */
(function () {
  var CRIT = [
    'Gorączka',
    'Nasilenie objawów wcześniej występujących',
    'Objawy jednostronne',
    'Silny miejscowy ból w&nbsp;obrębie twarzy',
    'Przyspieszony OB lub zwiększone stężenie CRP w&nbsp;surowicy'
  ];
  var MIN = 3;

  /* ICD-10 nie ma osobnego kodu dla postaci bakteryjnej; kliknięcie obsługuje „icd-copy” z app.js */
  var icdRow = function () { return '<div class="ct-icd"><span>ICD-10:</span><button type="button" class="icd-code" data-act="icd-copy" data-kod="J01" title="Kopiuj kod J01">J01' + icn('copy') + '</button><span>Ostre zapalenie zatok przynosowych</span></div>'; };

  function met(n) { return n >= MIN; }

  function update($root) {
    var n = $root.find('.ct-crit input:checked').length;
    $root.find('.ct-result').html('<div class="eg-num">' + n + ' <span class="eg-unit">z&nbsp;' + CRIT.length + ' objawów</span></div>' +
      '<div class="ct-h ' + (met(n) ? 'ct-met' : 'ct-unmet') + '">' + (met(n) ? 'Kryteria spełnione: rozpoznaj bakteryjne OZNZP' : 'Kryteria bakteryjnego OZNZP niespełnione') + '</div>' +
      '<p class="ct-adv">Rozpoznanie kliniczne wymaga stwierdzenia ≥' + MIN + '&nbsp;objawów.</p>' + (met(n) ? icdRow() : ''));
  }

  function render() {
    return '<div class="ct" data-tool="zatoki"><div class="sc2-grid"><div class="sc2-col">' +
      '<section aria-label="Kryteria"><div class="sc2-head"><h3 class="sc2-h">Kryteria</h3><button type="button" class="btn btn-sm ct-clear">Wyczyść</button></div>' +
      '<div class="ct-crit">' + CRIT.map(function (c, i) {
        return '<label class="ct-row"><input type="checkbox" name="zt-' + i + '" autocomplete="off"><span class="ct-txt">' + c + '</span></label>';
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

  /* stan żyje tylko w polach formularza: każde przerysowanie widoku daje puste kryteria */
  R.tools.zatoki = { render: render, bind: bind, met: met };
})();
