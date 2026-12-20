/* =========================================================
   depreskrypcja-logika.js – obliczanie schematu stopniowej redukcji leku nasennego
   Czysta logika (bez DOM), testowana w Node: tools/test-depreskrypcja.mjs.
   Źródło: „Algorytm odstawiania (depreskrypcji) leków nasennych…”, konsultacja prof. A. Wichniak.
   Jednostka wewnętrzna: ćwiartka tabletki (1 tabl. = 4). Dawki dzienne to liczby całkowite ćwiartek.
   Reguła okresu 14-dniowego (dla 1 tabl./dzień odtwarza tabele z PDF):
     redukcja sumy tygodniowej = max(½ tabl., p × poprzednia suma zaokrąglone w dół do ½ tabl.),
     p = 25% (standardowy) albo 10% (wolny); ostatni krok schematu standardowego: suma ≤ 1 tabl./tydz. → 0.
   Schemat wolny: gdy tabletka dzieli się na ćwiartki, a suma ≤ 3,5 tabl./tydz., krok to ¼ tabl. (tabele: „0 lub ¼”).
   Kolejność dni: stałe wzorce z PDF (A – wyrównywanie dawek, B – zerowanie dni).
   ========================================================= */
(function (root) {
  'use strict';
  // indeksy dni: 0 = pon … 6 = nd
  var ORDER_A = { std: [1, 3, 5, 0, 4, 2, 6], slow: [1, 4, 6, 3, 0, 2, 5] };
  var ORDER_B = [0, 3, 5, 2, 6, 1, 4];
  var PCT = { std: 0.25, slow: 0.10 };

  /* usuwa atom ćwiartek z jednego dnia wg wzorca: najpierw dni z największą dawką (kolejność A),
     gdy największa dawka ≤ ½ tabl. – kolejność B */
  function removeAtom(days, atom, schema) {
    var max = Math.max.apply(null, days);
    if (max <= 0) return 0;
    var order = max > 2 ? ORDER_A[schema] : ORDER_B, pick = -1;
    for (var i = 0; i < 7; i++) if (days[order[i]] === max) { pick = order[i]; break; }
    var take = Math.min(atom, days[pick]);
    days[pick] -= take;
    return take;
  }

  /* opts: { schema: 'std'|'slow', dayQ: ćwiartki/dobę, quarters: bool } → { periods: [{ index, days: [7], sum }] }
     okres 0 = pierwsze 14 dni po pierwszej redukcji; ostatni okres ma sumę 0 (lek odstawiony) */
  function plan(opts) {
    var schema = opts.schema === 'slow' ? 'slow' : 'std', dayQ = opts.dayQ | 0;
    if (dayQ < 1) return { periods: [] };
    var cur = [], i;
    for (i = 0; i < 7; i++) cur.push(dayQ);
    var out = [], sum = dayQ * 7, guard = 0;
    while (sum > 0 && guard++ < 400) {
      var atom = (schema === 'slow' && opts.quarters && sum <= 14) ? 1 : 2;
      var red;
      if (schema === 'std' && sum <= 4) red = sum;
      else red = Math.max(atom, Math.floor(PCT[schema] * sum / atom) * atom);
      red = Math.min(red, sum);
      var left = red;
      while (left > 0) {
        var t = removeAtom(cur, Math.min(atom, left), schema);
        if (!t) break;
        left -= t;
      }
      sum = cur.reduce(function (a, b) { return a + b; }, 0);
      out.push({ index: out.length, days: cur.slice(), sum: sum });
    }
    return { periods: out };
  }

  /* ćwiartki → tekst: 0, ¼, ½, ¾, 1, 1¼, 1½ … (ekran/druk) albo 1/4, 1/2, 1 1/2 (schowek) */
  var FR = { 1: '¼', 2: '½', 3: '¾' }, FR_PLAIN = { 1: '1/4', 2: '1/2', 3: '3/4' };
  function fmt(q, plain) {
    var w = Math.floor(q / 4), f = q % 4;
    if (!q) return '0';
    if (plain) return (w ? w + (f ? ' ' : '') : '') + (f ? FR_PLAIN[f] : '');
    return (w ? String(w) : '') + (f ? FR[f] : '');
  }

  var api = { plan: plan, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Depreskrypcja = api;
})(typeof window !== 'undefined' ? window : this);
