/* =========================================================
   zamiana-depresja.js – Zmiana leczenia przeciwdepresyjnego (schematy zamiany i odstawienia)
   Narzędzie w kategorii „Przeciwdepresyjne”. Dane: wpis "narzedzia" w data/leki-przeciwdepresyjne.json;
   same schematy są niżej, wg tabeli psychiatrienet.nl (Switching Antidepressants).
   Treść jest wierna źródłu – rozbieżności i niejasności spisane w tools/zamiana-depresja-uwagi.md.
   Układ i pola korzystają z klas .sc2-*, reszta ma prefiks .zd-.
   ========================================================= */
/* global $, R, DB, App, icn */
(function () {
  var SRC = 'https://www.psychiatrienet.nl/switchdetail/';

  /* t – bezpieczna dawka docelowa (mg) wg źródła; brak = źródło jej nie podaje */
  var DRUGS = {
    am: { id: 'amitryptylina', n: 'Amitryptylina', en: 'amitriptyline' },
    bu: { id: 'bupropion', n: 'Bupropion', en: 'bupropion' },
    ci: { id: 'citalopram', n: 'Citalopram', en: 'citalopram', t: 20 },
    du: { id: 'duloksetyna', n: 'Duloksetyna', en: 'duloxetine', t: 60 },
    es: { id: 'escitalopram', n: 'Escitalopram', en: 'escitalopram', t: 10 },
    fl: { id: 'fluoksetyna', n: 'Fluoksetyna', en: 'fluoxetine', t: 20 },
    mi: { id: 'mirtazapina', n: 'Mirtazapina', en: 'mirtazapine', t: 15 },
    se: { id: 'sertralina', n: 'Sertralina', en: 'sertraline', t: 100 },
    tr: { id: 'trazodon', n: 'Trazodon', en: 'trazodone', t: 150 },
    ve: { id: 'wenlafaksyna', n: 'Wenlafaksyna', en: 'venlafaxine', t: 75 },
    vo: { id: 'wortioksetyna', n: 'Wortioksetyna', en: 'vortioxetine', t: 10 }
  };
  var ORDER = ['am', 'bu', 'ci', 'du', 'es', 'fl', 'mi', 'se', 'tr', 've', 'vo'];

  /* krok: [dzień, dawka, dopisek]
     dzień: 0 = przed dniem 1; '9+' = od dnia 9
     dawka: liczba (mg) | '50%' | 'x0.5' (krotność dawki starego leku) | 'stop' | '+' (zwiększaj wg potrzeb)
            | 'tyg20' (zmniejszaj o ok. 20 mg na tydzień do 20 mg) | inny tekst (mg) */
  var UP = 'w razie potrzeby stopniowo zwiększaj';
  var X50 = [[1, '50%'], [8, 'stop']];
  var X25 = [[1, '75%'], [4, '50%'], [7, '25%'], [10, 'stop']];
  var STOP1 = [[1, 'stop']];
  var FLTAPER = [[0, 'tyg20'], [1, 'stop']];
  var A50 = [[1, '50%'], [8, '100%'], ['9+', '+']];
  var A50_5 = [[5, '50%'], [10, '100%'], ['15+', '+']];
  var A25 = [[1, '25%'], [4, '50%'], [7, '75%'], [10, '100%']];
  var ATCA = [['6+', '100%', 'gdy stary lek jest na ok. 50–25% dawki wyjściowej'], ['22+', '+', 'po 3 tygodniach']];
  function fixed(d1, day2, d2) { return [[1, d1], [day2, d2 === undefined ? '+' : d2]]; }
  function ramp(d1, d2) { return [[5, d1], [15, d2], ['20+', '+']]; }

  /* zamiany inne niż domyślna (X50 → A50): [stary, nowy, pary] */
  var SWITCHES = [
    [[[0, 100], [1, 50], [8, 25], [15, 'stop']], [[8, 150]], 'am-bu'],
    [X25, A50, 'am-ci am-du am-es am-mi am-tr am-se am-vo am-ve'],
    [X25, ATCA, 'am-fl ve-fl vo-fl'],
    [X25, A25, 'ci-am du-am es-am mi-am se-am tr-am ve-am'],
    [STOP1, fixed(10, 4), 'bu-ci'],
    [STOP1, fixed(25, 8, 50), 'bu-am'],
    [STOP1, fixed(5, 4), 'bu-es'],
    [STOP1, fixed(30, 4), 'bu-du'],
    [STOP1, fixed(10, 8), 'bu-fl'],
    [STOP1, fixed('7,5–15', 4), 'bu-mi'],
    [[[0, 150], [1, 'stop']], A50, 'bu-se'],
    [STOP1, A50, 'bu-tr'],
    [STOP1, fixed(37.5, 8, 75), 'bu-ve'],
    [STOP1, fixed(5, 8, 10), 'bu-vo'],
    [[[1, 20], [8, 10], [15, 'stop']], [[16, 150], ['23+', '+']], 'ci-bu'],
    [STOP1, [[2, 'x0.5']], 'ci-es'],
    [[[0, 60], [1, 30], [8, 'stop']], [[1, 150]], 'du-bu'],
    [[[0, 10], [1, 5], [8, 'stop']], [[9, 150], ['16+', '+']], 'es-bu'],
    [STOP1, [[2, 'x2']], 'es-ci'],
    [FLTAPER, ramp(25, 50), 'fl-am'],
    [FLTAPER, [[2, 150], ['30+', '+', 'w razie potrzeby do 300 mg']], 'fl-bu'],
    [STOP1, A50_5, 'fl-du fl-se fl-tr'],
    [STOP1, [[5, '50%'], [10, '100%'], ['11+', '+']], 'fl-ci fl-es'],
    [FLTAPER, A50, 'fl-mi'],
    [STOP1, ramp(37.5, 75), 'fl-ve'],
    [FLTAPER, ramp(5, 10), 'fl-vo'],
    [[[0, 30], [1, 15], [8, 'stop']], [[1, 150]], 'mi-bu'],
    [[[0, 50], [1, 25], [8, 'stop']], [[9, 150], ['16+', '+']], 'se-bu'],
    [[[0, 150], [1, 100], [3, 50], [8, 'stop']], [[8, 150], [15, 300]], 'tr-bu'],
    [[[0, 75], [1, 37.5, 'lub 75 mg o przedłużonym uwalnianiu'], [8, 'stop']], [[9, 150]], 've-bu'],
    [[[0, 75], [1, 37.5, 'lub 75 mg o przedłużonym uwalnianiu'], [8, 'stop']], [[1, 15], [8, 30]], 've-mi'],
    [[[1, 5], [8, 'stop']], [[9, 150]], 'vo-bu'],
    [STOP1, A25, 'vo-am']
  ];

  /* uwagi do par; {A} – odstawiany lek, {B} – włączany */
  var NOTES = {
    sero: 'Zespół serotoninowy jest mało prawdopodobny, ale teoretycznie możliwy – zachowaj ostrożność.',
    stst: 'Możliwa jest też zamiana z dnia na dzień (stop–start), ale objawy odstawienne i działania niepożądane są wtedy bardziej prawdopodobne.',
    enant: 'Lek racemiczny i jego enancjomer (cytalopram i escytalopram) działają bardzo podobnie, dlatego ta zamiana na ogół nie jest zalecana.',
    cypAB: '{B} silnie hamuje CYP2D6, przez który metabolizowany jest lek {A}.',
    cypLow: 'Ze względu na małe dawki w trakcie zamiany interakcja przez CYP2D6 nie ma znaczenia.',
    seizB: 'Lek {B} stosowany razem z TLPD może zwiększać ryzyko drgawek – oba leki obniżają próg drgawkowy.',
    seizA: 'Lek {A} stosowany razem z TLPD może zwiększać ryzyko drgawek – oba leki obniżają próg drgawkowy.',
    nortr: 'Lek {B} i jego metabolit silnie hamują CYP2D6, przez który metabolizowana jest nortryptylina (metabolit amitryptyliny).',
    cypBA: '{A} spowalnia metabolizm leku {B} przez CYP2D6.',
    cypBAm: 'Lek {A} i jego metabolity spowalniają metabolizm leku {B} przez CYP2D6.',
    tdm: 'Warto monitorować stężenie TLPD w osoczu (zależność stężenie–odpowiedź, polimorfizm genetyczny, ryzyko zbyt małej lub zbyt dużej dawki).',
    ssri7: 'Redukcja dawki SSRI w ciągu 7–14 dni może powodować chwiejność emocjonalną, ból głowy i objawy grypopodobne. Ten okres można wydłużyć.',
    low: 'Zaczynaj od małej dawki leku {B} i zwiększaj powoli.',
    cypB: '{B} hamuje CYP2D6, przez który metabolizowany jest lek {A}.',
    halfl: 'Fluoksetyna i jej aktywny metabolit mają bardzo długi okres półtrwania (ok. 1&nbsp;tygodnia), dlatego nie trzeba jej stopniowo wycofywać.',
    halfl4: 'Ze względu na ok. tygodniowy okres półtrwania metabolitu fluoksetyny przez 4&nbsp;tygodnie utrzymuj małą dawkę leku {B}.',
    notaper: 'Nie trzeba przed odstawieniem redukować fluoksetyny do 20&nbsp;mg – lek docelowy ma silne działanie serotoninergiczne.',
    none: 'Nie są znane istotne interakcje.',
    content: 'Dokładne dawki zależą od mocy tabletek leku {A} (np. 100 lub 150&nbsp;mg).',
    prolong: 'Lek {B} i jego metabolit silnie hamują CYP2D6, przez który metabolizowany jest lek {A}. Wydłuża to okres półtrwania odstawianego leku i zmniejsza ryzyko objawów odstawiennych.',
    cypM: 'Lek {B} i jego metabolit silnie hamują CYP2D6, przez który metabolizowany jest lek {A}.',
    voAE: '{B} silnie hamuje CYP2D6, przez który metabolizowana jest wortioksetyna – połączenie może nasilać jej działania niepożądane.',
    vo66: 'Wortioksetyna ma okres półtrwania 66&nbsp;godzin. Redukcja do najmniejszej skutecznej dawki zapobiega działaniom niepożądanym; po tygodniu na 5&nbsp;mg interakcja z lekiem {B} nie będzie groźna.',
    c4: 'Zachowaj ostrożność przez co najmniej 4&nbsp;tygodnie.',
    nowash: 'Bez okresu wypłukiwania (wash-out).',
    washok: 'Okres wypłukiwania (wash-out) nie jest konieczny, ale potrzebna jest ostrożność.',
    abrupt: '{A} można odstawić od razu, niezależnie od dawki.'
  };
  var PAIR_NOTES = {
    'ci-am': 'tdm', 'du-am': 'tdm', 'es-am': 'tdm', 'mi-am': 'tdm', 'se-am': 'tdm', 'tr-am': 'tdm', 've-am': 'tdm',
    'am-bu': 'cypAB cypLow seizB', 'am-fl': 'nortr', 'bu-am': 'abrupt cypBA seizA tdm', 'bu-ci': 'abrupt', 'bu-es': 'abrupt', 'bu-du': 'abrupt', 'bu-fl': 'abrupt', 'bu-mi': 'abrupt',
    'bu-tr': 'abrupt cypBAm', 'bu-ve': 'abrupt cypBA', 'bu-vo': 'abrupt cypBA',
    'ci-bu': 'ssri7', 'ci-du': 'sero', 'ci-fl': 'sero', 'ci-se': 'stst', 'ci-tr': 'sero', 'ci-ve': 'sero', 'ci-vo': 'sero', 'ci-es': 'nowash enant',
    'du-ci': 'sero', 'du-es': 'sero', 'du-fl': 'sero', 'du-tr': 'sero', 'du-ve': 'sero', 'du-vo': 'sero',
    'es-fl': 'stst sero', 'es-du': 'sero', 'es-se': 'stst', 'es-tr': 'sero', 'es-ve': 'sero', 'es-vo': 'sero', 'es-bu': 'ssri7', 'es-ci': 'nowash enant',
    'mi-tr': 'sero', 'mi-ve': 'sero', 'mi-vo': 'sero', 'mi-bu': 'none',
    'se-ci': 'stst sero', 'se-du': 'sero', 'se-es': 'stst sero', 'se-fl': 'stst sero', 'se-tr': 'sero', 'se-ve': 'sero', 'se-vo': 'sero', 'se-bu': 'ssri7',
    'tr-ci': 'sero', 'tr-du': 'sero', 'tr-es': 'sero', 'tr-fl': 'sero', 'tr-se': 'sero', 'tr-ve': 'sero', 'tr-vo': 'sero', 'tr-bu': 'washok cypAB content',
    've-ci': 'sero', 've-du': 'sero', 've-es': 'sero', 've-tr': 'sero', 've-vo': 'sero', 've-fl': 'prolong',
    'vo-ci': 'sero', 'vo-du': 'sero', 'vo-es': 'sero', 'vo-tr': 'sero', 'vo-ve': 'sero', 'vo-fl': 'cypM', 'vo-bu': 'voAE vo66', 'vo-am': 'abrupt tdm',
    'fl-am': 'c4 tdm cypBAm low sero', 'fl-bu': 'cypB halfl halfl4', 'fl-du': 'halfl', 'fl-se': 'halfl sero', 'fl-tr': 'halfl cypBA c4', 'fl-ci': 'halfl sero', 'fl-es': 'halfl sero',
    'fl-mi': 'halfl', 'fl-ve': 'c4 cypBAm notaper halfl', 'fl-vo': 'c4 cypBAm halfl'
  };

  /* odstawienie: h – dawka, dla której źródło opisuje schemat; gen – obowiązuje też ogólna zasada 25% */
  var STOPS = {
    am: { h: 100, gen: true, s: [[1, 75], [8, 50], [15, 25], [22, 10], [29, 'stop']] },
    bu: { h: 300, gen: true, s: [[1, 150], [15, 'stop']] },
    ci: { h: 40, gen: true, s: [[1, 30], [8, 20], [15, 10], [22, 'stop']] },
    du: { s: [[1, 60], [8, 30], [29, 'stop', 'w dniu 29 lub później']] },
    es: { h: 20, gen: true, s: [[1, 10], [15, 'stop']] },
    fl: { h: 40, s: [[1, 20], [15, 'stop']] },
    mi: { h: 45, gen: true, s: [[1, 30], [15, 15], [29, 'stop']] },
    se: { h: 150, gen: true, s: [[1, 100], [15, 50], [29, 'stop']] },
    tr: { h: 400, gen: true, s: [[1, 300], [8, 200], [15, 100], [22, 50], [29, 'stop']] },
    ve: { h: 150, gen: true, s: [[1, 75], [15, 37.5], [29, 'stop']] },
    vo: { gen: true, step: 5 }
  };
  var STOP_GEN = 'Po długim leczeniu podtrzymującym najlepiej zmniejszać dawkę o ok. 25% co 4–6&nbsp;tygodni (nie zawsze istnieje odpowiednia postać leku). Poniższy schemat jest szybszy i obarczony większym ryzykiem.';

  var RULES = [
    'Schematy są ogólną wskazówką. Nietypowy metabolizm, choroby współistniejące i starszy wiek wymagają indywidualnego doboru.',
    'Większość leków przeciwdepresyjnych odstawia się stopniowo – ze względu na ostre objawy odstawienne (np. „cholinergiczny efekt z odbicia”) i ryzyko nawrotu.',
    'Stan stacjonarny albo pełna eliminacja leku trwa ok. 3–5 okresów półtrwania; uwzględniono to w schematach (nie dotyczy inhibitorów MAO).',
    'Uwagi i ostrzeżenia dotyczą tylko samej zamiany, nie wszystkich właściwości leków.',
    'Uwzględniono interakcje przez cytochrom P450, działanie antycholinergiczne i ryzyko zespołu serotoninowego, gdy mają znaczenie.'
  ];

  var SW = {};
  SWITCHES.forEach(function (x) { x[2].split(' ').forEach(function (p) { SW[p] = [x[0], x[1]]; }); });

  var STATE = { from: '', to: '', cur: '', tgt: null };

  /* spójnik/przyimek jednoliterowy nie może zostać na końcu wiersza */
  function nb(s) { return s.replace(/(^|[\s>(])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function num(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function mg(v) { return num(v) + '&nbsp;mg'; }
  function parseDose(s) {
    s = $.trim(String(s || '')).replace(',', '.');
    var v = /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
    return v > 0 && v <= 2000 ? v : null;
  }
  function fill(s, a, b) { return s.replace(/\{A\}/g, DRUGS[a].n).replace(/\{B\}/g, b ? DRUGS[b].n : ''); }

  /* moce z bazy, rosnąco, bez powtórzeń */
  function strengths(k) {
    var kat = (window.DB && DB.kat['leki-przeciwdepresyjne']) || { grupy: [] }, set = {};
    kat.grupy.forEach(function (g) {
      (g.substancje || []).forEach(function (s) {
        if (s.id !== DRUGS[k].id) return;
        (s.leki || []).forEach(function (l) {
          (l.dawki || []).forEach(function (d) {
            var m = String(d && d.d !== undefined ? d.d : d).match(/^\s*(\d+(?:[.,]\d+)?)\s*mg/);
            if (m) set[parseFloat(m[1].replace(',', '.'))] = 1;
          });
        });
      });
    });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  /* ---------- obliczenie schematu ---------- */
  function cell(step, base, cur) {
    var d = step[1], extra = step[2], txt;
    if (d === 'stop') txt = '<b class="zd-stop">STOP</b>';
    else if (d === '+') txt = UP;
    else if (d === 'tyg20') txt = 'zmniejszaj o&nbsp;ok. 20&nbsp;mg na tydzień do 20&nbsp;mg';
    else if (typeof d === 'number') txt = step[0] === 0 ? 'zredukuj do maks. ' + mg(d) + (cur ? '' : ' (jeśli dawka jest większa)') : mg(d);
    else if (d === 'x0.5' || d === 'x2') {
      var k = d === 'x2' ? 2 : 0.5;
      txt = cur ? mg(cur * k) : (k === 2 ? 'podwójna' : 'połowa') + ' dawki odstawianego leku';
      if (cur) txt += ' <span class="zd-pct">(' + (k === 2 ? '2×' : '½') + ' dawki odstawianego)</span>';
    } else if (d.slice(-1) === '%') {
      var p = parseFloat(d);
      txt = base ? mg(base * p / 100) + ' <span class="zd-pct">(' + d + ')</span>' : d + '&nbsp;dawki';
    } else txt = d + '&nbsp;mg';
    return txt + (extra ? ' <span class="zd-pct">(' + extra + ')</span>' : '');
  }

  /* kroki w mg równe lub wyższe od aktualnej dawki nie mają sensu */
  function keep(step, cur) {
    if (!cur) return true;
    var d = step[1];
    if (d === 'tyg20') return cur > 20;
    if (typeof d !== 'number') return true;
    return step[0] === 0 ? cur > d : d < cur;
  }

  function stopSteps(k, cur) {
    var s = STOPS[k], out, skipped = false;
    if (s.step) { /* wortioksetyna: co 2 tygodnie o 5 mg */
      if (!cur) return { steps: [[1, 'co 2&nbsp;tygodnie zmniejszaj o&nbsp;5']], skipped: false };
      out = [];
      var day = 1, v = cur - s.step;
      for (; v > 0; v -= s.step, day += 14) out.push([day, v]);
      out.push([day, 'stop']);
      return { steps: out, skipped: false };
    }
    out = s.s.filter(function (x) { var ok = keep(x, cur); if (!ok) skipped = true; return ok; });
    if (cur && s.h && cur > s.h) out = [[0, s.h]].concat(out);
    else if (skipped) { /* pierwsza redukcja od dnia 1, odstępy bez zmian */
      var off = parseInt(out[0][0], 10) - 1;
      out = out.map(function (x) { return [x[0] - off, x[1], out.length === 1 ? undefined : x[2]]; });
    }
    return { steps: out, skipped: skipped };
  }

  function plan(from, to, cur, tgt) {
    if (to === 'stop') {
      var st = stopSteps(from, cur);
      return { old: st.steps, nw: [], skipped: st.skipped, notes: [] };
    }
    var key = from + '-' + to, x = SW[key] || [X50, A50], skipped = false;
    var old = x[0].filter(function (s) { var ok = keep(s, cur); if (!ok) skipped = true; return ok; });
    return { old: old, nw: x[1], skipped: skipped, notes: (PAIR_NOTES[key] || '').split(' ').filter(Boolean) };
  }

  function rows(p, cur, tgt) {
    var map = {};
    function add(list, col, base) {
      list.forEach(function (s) {
        var d = String(s[0]), sort = parseInt(d, 10) + (d.slice(-1) === '+' ? 0.5 : 0);
        var r = map[sort] || (map[sort] = { sort: sort, day: d === '0' ? 'przed 1' : d.slice(-1) === '+' ? 'od ' + parseInt(d, 10) : d, old: '', nw: '' });
        r[col] = cell(s, base, cur);
      });
    }
    add(p.old, 'old', cur);
    add(p.nw, 'nw', tgt);
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.sort - b.sort; });
  }

  function usesPct(steps) { return steps.some(function (s) { return String(s[1]).slice(-1) === '%'; }); }

  /* ---------- widok ---------- */
  function values($root) {
    var from = $root.find('[name="from"]').val(), to = $root.find('[name="to"]').val();
    var tgtTxt = $root.find('[name="tgt"]').val();
    return { from: from, to: to, cur: parseDose($root.find('[name="cur"]').val()), tgt: parseDose(tgtTxt) };
  }

  function result(v) {
    if (!v.from || !v.to) return '<div class="sc2-empty">Wybierz lek odstawiany i&nbsp;lek docelowy (albo odstawienie).</div>';
    if (v.from === v.to) return '<div class="sc2-empty">To ten sam lek – wybierz inny lek docelowy.</div>';
    var stop = v.to === 'stop', a = v.from, b = stop ? null : v.to;
    var p = plan(a, v.to, v.cur, v.tgt), h = '';
    var warn = [];
    if (p.skipped) warn.push('Pominięto kroki równe lub wyższe od aktualnej dawki' + (stop && STOPS[a].h ? ' (źródło opisuje schemat dla ' + mg(STOPS[a].h) + '/d; dni przesunięte, odstępy bez zmian)' : '') + '.');
    if (stop && STOPS[a].gen) h += '<p class="sc2-note">' + nb(STOP_GEN) + '</p>';
    h += '<div class="zd-tw"><table class="zd-t"><thead><tr><th scope="col">Dzień</th><th scope="col"><span class="zd-role">odstawiany</span>' + DRUGS[a].n + '</th>' +
      (stop ? '' : '<th scope="col"><span class="zd-role">włączany</span>' + DRUGS[b].n + '</th>') + '</tr></thead><tbody>' +
      rows(p, v.cur, v.tgt).map(function (r) {
        return '<tr><th scope="row">' + r.day + '</th><td>' + nb(r.old) + '</td>' + (stop ? '' : '<td>' + nb(r.nw) + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div>';
    h += warn.map(function (w) { return '<p class="sc2-note">' + nb(w) + '</p>'; }).join('');
    var moce = [a, b].filter(Boolean).map(function (k) {
      var s = strengths(k);
      return s.length ? '<span><b>' + DRUGS[k].n + ':</b> ' + s.map(num).join(', ') + '&nbsp;mg</span>' : '';
    }).join('');
    if (moce) h += '<div class="zd-moce"><span class="zd-moce-l">Dostępne dawki</span>' + moce + '</div>';
    if (p.notes.length) h += '<h3 class="sc2-h zd-h">Uwagi</h3><ul class="zd-notes">' + p.notes.map(function (n) { return '<li>' + nb(fill(NOTES[n], a, b)) + '</li>'; }).join('') + '</ul>';
    var slug = stop ? 'stop-' + DRUGS[a].en : DRUGS[a].en + '-' + DRUGS[b].en;
    h += '<div class="zd-actions"><button type="button" class="btn btn-sm zd-copy">' + icn('copy') + 'Kopiuj</button>' +
      '<a class="md-link" href="' + SRC + slug + '" target="_blank" rel="noopener noreferrer">Ta para w&nbsp;źródle (ang.)</a></div>';
    return h;
  }

  /* wersja tekstowa bieżącego wyniku – do schowka */
  function asText($root) {
    var v = values($root), stop = v.to === 'stop', a = DRUGS[v.from], b = stop ? null : DRUGS[v.to];
    var $res = $root.find('.zd-result');
    function t($el) { return $.trim($el.text().replace(/ /g, ' ')); }
    var out = [stop ? 'Odstawienie: ' + a.n + (v.cur ? ' ' + num(v.cur) + ' mg' : '') : 'Zmiana leczenia: ' + a.n + (v.cur ? ' ' + num(v.cur) + ' mg' : '') + ' → ' + b.n];
    $res.find('.zd-t tbody tr').each(function () {
      var $td = $(this).children('td'), parts = [];
      if (t($td.eq(0))) parts.push(a.n + ': ' + t($td.eq(0)));
      if (b && t($td.eq(1))) parts.push(b.n + ': ' + t($td.eq(1)));
      var day = t($(this).children('th'));
      out.push((day === 'przed 1' ? 'Przed dniem 1' : /^od /.test(day) ? 'Od dnia ' + day.slice(3) : 'Dzień ' + day) + ' – ' + parts.join('; '));
    });
    $res.find('.sc2-note').each(function () { out.push(t($(this))); });
    $res.find('.zd-notes li').each(function () { out.push('• ' + t($(this))); });
    return out.join('\n');
  }

  function update($root) {
    var v = values($root), $cur = $root.find('[name="cur"]'), $tgt = $root.find('[name="tgt"]');
    var needTgt = !!(v.from && v.to && v.to !== 'stop' && v.from !== v.to && usesPct(plan(v.from, v.to, v.cur).nw));
    $tgt.prop('disabled', !needTgt);
    $root.find('.zd-swap').prop('disabled', !v.from || !v.to || v.to === 'stop');
    $root.find('#zd-err-cur').text($.trim($cur.val()) && !v.cur ? 'Podaj liczbę mg.' : '');
    $root.find('#zd-err-tgt').text(needTgt && $.trim($tgt.val()) && !v.tgt ? 'Podaj liczbę mg.' : '');
    if (!needTgt) v.tgt = null;
    $root.find('.zd-result').html(result(v));
    STATE = { from: v.from, to: v.to, cur: $cur.val(), tgt: $tgt.val() };
  }

  /* dawka docelowa ze źródła dla wybranego leku */
  function defTgt($root) {
    var to = $root.find('[name="to"]').val();
    $root.find('[name="tgt"]').val(DRUGS[to] && DRUGS[to].t ? DRUGS[to].t : '');
  }

  function options(first, extra) {
    return '<option value="">' + first + '</option>' + ORDER.map(function (k) { return '<option value="' + k + '">' + DRUGS[k].n + '</option>'; }).join('') + (extra || '');
  }
  function doseIn(name, label) {
    return '<label class="zd-f zd-f-dose"><span class="sc2-l">' + label + '</span><span class="zd-in"><input type="text" inputmode="decimal" autocomplete="off" name="' + name + '"><span class="sc2-u">mg/d</span></span>' +
      '<span class="sc2-err" id="zd-err-' + name + '" aria-live="polite"></span></label>';
  }

  function render() {
    return '<div class="zd" data-tool="zmiana-leczenia">' +
      '<div class="zd-form">' +
        '<div class="zd-side"><label class="zd-f"><span class="sc2-l">Zamiana z:</span><select name="from">' + options('— wybierz lek —') + '</select></label>' + doseIn('cur', 'Aktualna dawka') + '</div>' +
        '<button type="button" class="btn btn-sm zd-swap" title="Zamień leki miejscami" aria-label="Odwróć: zamień leki miejscami">⇄ Odwróć</button>' +
        '<div class="zd-side"><label class="zd-f"><span class="sc2-l">Zamiana na:</span><select name="to">' + options('— wybierz lek —', '<option value="stop">— odstawienie leku</option>') + '</select></label>' + doseIn('tgt', 'Dawka docelowa') + '</div>' +
      '</div>' +
      '<div class="zd-result" aria-live="polite"></div>' +
      '<details class="zd-rules"><summary>Ogólne zasady zamiany</summary><ul>' + RULES.map(function (r) { return '<li>' + nb(r) + '</li>'; }).join('') + '</ul></details>' +
      '<p class="sc2-foot">' + nb('Źródło nie obejmuje reboksetyny ani mianseryny. Schemat jest wskazówką i nie zastępuje oceny klinicznej ani ChPL.') + '</p></div>';
  }

  /* ---------- obsługa ---------- */
  function bind($card) {
    var $root = $card.find('.zd');
    if (!$root.length) return;
    $root.find('[name="from"]').val(STATE.from);
    $root.find('[name="to"]').val(STATE.to);
    $root.find('[name="cur"]').val(STATE.cur);
    if (STATE.tgt === null) defTgt($root); else $root.find('[name="tgt"]').val(STATE.tgt);
    $root.on('change', 'select', function () {
      if (this.name === 'from') $root.find('[name="cur"]').val(''); else defTgt($root);
      update($root);
    });
    $root.on('input', 'input', function () { update($root); });
    $root.on('click', '.zd-swap', function () {
      var $f = $root.find('[name="from"]'), $t = $root.find('[name="to"]'), f = $f.val();
      $f.val($t.val()); $t.val(f);
      $root.find('[name="cur"]').val(''); defTgt($root); update($root);
    });
    $root.on('click', '.zd-copy', function () {
      var btn = this;
      App.copyText(asText($root)).then(function () { App.copied(btn); App.toast('Skopiowano schemat'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    update($root);
  }

  R.tools['zmiana-leczenia'] = { render: render, bind: bind };
})();
