/* =========================================================
   render.js – generowanie HTML widoków i odznak
   ========================================================= */
/* global DB, esc, norm, uniq, App */
var R = {};

/* ---------- ikony (SVG, jedna grubość kreski, kolor = kolor tekstu) ---------- */
var ICONS = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  refund: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="m9 13.5 2 2 4-4"/>',
  combo: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
  factory: '<path d="M3 21h18"/><path d="M4.5 21V10l5 3v-3l5 3V5h5v16"/>',
  sliders: '<path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  icd: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1M4 12h1M4 18h1"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  feedback: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6.5A1.5 1.5 0 0 1 5 5z"/><path d="M12 8.5v3"/><path d="M12 13.4v.1"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  doc: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="M13.5 3.5V8h4.5"/><path d="M9.5 12.5h5M9.5 16h5"/>',
  budowa: '<path d="M9.5 4h5l3.5 16H6z"/><path d="M8.2 10h7.6M7 15.5h10M3.5 20h17"/>',
  tool: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><rect x="8" y="6.5" width="8" height="3.5" rx=".8"/><path d="M8.5 13.5h.01M12 13.5h.01M15.5 13.5h.01M8.5 17h.01M12 17h.01M15.5 17h.01"/>',
  patient: '<path d="M7 3.5h10a1 1 0 0 1 1 1V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="9.5" r="2.5"/><path d="M8.5 16.5c.6-1.9 2-2.8 3.5-2.8s2.9.9 3.5 2.8"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 7.6v.1"/>',
  device: '<circle cx="10" cy="16" r="4.5"/><path d="M7 3.5v9h7.5l3 5H21"/><path d="M7 7h3"/>',
  spa: '<path d="M3 16.500q2.25-2 4.500 0t4.500 0 4.500 0 4.500 0"/><path d="M3 20.500q2.25-2 4.500 0t4.500 0 4.500 0 4.500 0"/><path d="M8 12c-1.500-1.500 1.500-3 0-5M12 12c-1.500-1.500 1.500-3 0-5M16 12c-1.500-1.500 1.500-3 0-5"/>',
  print: '<path d="M7 8.5V3.5h10v5"/><rect x="3.5" y="8.5" width="17" height="8" rx="1.5"/><path d="M7 14h10v6.5H7z"/><path d="M16.5 11.5h.01"/>'
};
function icn(name) {
  return '<svg class="icn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
}

var LEVEL_CLASS = { 'R': 'rf-R', '30%': 'rf-30', '50%': 'rf-50', '100%': 'rf-100', 'B': 'rf-B' };
var LEVEL_NAME = { 'R': 'Ryczałt', '30%': 'Odpłatność 30%', '50%': 'Odpłatność 50%', '100%': 'Odpłatność 100%', 'B': 'Bezpłatnie' };
var KIDNEY = {
  nie: { cls: 'k-nie', label: 'Bez korekty', long: 'Nie wymaga korekty dawki w niewydolności nerek' },
  tak: { cls: 'k-tak', label: 'Wymaga korekty', long: 'Wymaga korekty dawki w niewydolności nerek' },
  ostroznie: { cls: 'k-ostroznie', label: 'Ostrożnie', long: 'Ostrożnie w niewydolności nerek' },
  zalezy: { cls: 'k-zalezy', label: 'Zależnie od wskazania', long: 'Korekta zależna od wskazania / dawki' },
  'null': { cls: 'k-null', label: 'Brak danych', long: 'Brak danych o korekcie dawki' }
};

var NOREF_TIP = '<br>Lek nierefundowany – pełna odpłatność';

function tipAttr(html) { return ' data-tip="' + esc(html) + '"'; }

/* ---------- odznaki ---------- */
/* cichy dopisek „poza ChPL”: pełne zdanie pod treścią wskazania, nie osobna odznaka w toku czytania */
R.chplNote = function (w) {
  if (!w || !w.pozaChPL) return '';
  return '<div class="chpl-note"><span class="ico">ⓘ</span><span>Obejmuje stosowanie poza wskazaniami rejestracyjnymi (ChPL).</span></div>';
};
R.wskTip = function (g, w, bezNr) {
  if (!w) return '<b>Brak opisu wskazania w tej grupie</b>';
  return '<h4 class="wsk-head">' + (bezNr ? '' : R.wskNo(w.nr)) + '<span>' + esc(w.etykieta) + '</span></h4>' +
    R.wskMd(w.tekst) +
    ((w.tagi || []).length ? '<div class="tagchips">' + w.tagi.map(function (t) { return '<span class="tagchip">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
    '<div class="muted small" style="margin-top:6px">Kliknij, aby otworzyć szczegóły i checklistę kryteriów.</div>' +
    R.chplNote(w);
};
/* numer wskazania jako odznaka (jak w panelu wskazań po prawej) */
R.wskNo = function (n) { return '<span class="wsk-no">' + esc(String(n)) + '</span>'; };
R.levelBadge = function (lv, extraTip) {
  return '<span class="badge rf ' + (LEVEL_CLASS[lv] || 'rf-100') + '"' + tipAttr('<b>' + esc(LEVEL_NAME[lv] || lv) + '</b>' + (extraTip || '')) + '>' + esc(lv) + '</span>';
};
R.wskChip = function (kat, g, nr, on) {
  var w = DB.wskOf(g, nr);
  return '<span tabindex="0" role="button" class="wsk' + (on ? ' on' : '') + '" data-kat="' + kat.id + '" data-g="' + g.id + '" data-nr="' + nr + '"' + tipAttr(R.wskTip(g, w)) + '>' +
    R.wskNo(nr) + esc(w ? w.etykieta : '?') + '</span>';
};
/* kapsuła poziomu: poziom + numery wskazań w jednej odznace; etykiety w dymku, klik numeru otwiera wskazanie */
R.refunds = function (e, hlNr) {
  var l = e.l;
  if (!DB.isRefunded(l)) return R.levelBadge('100%', NOREF_TIP);
  return (l.refundacja || []).map(function (r) {
    var nrs = r.wskazania || [];
    var list = nrs.map(function (n) { var w = DB.wskOf(e.g, n); return '<div class="wsk-line">' + R.wskNo(n) + '<span>' + esc(w ? w.etykieta : '?') + '</span></div>'; }).join('');
    return '<span class="rf-cap ' + (LEVEL_CLASS[r.poziom] || 'rf-100') + '">' +
      '<span class="rf rf-lv"' + tipAttr('<b>' + esc(LEVEL_NAME[r.poziom] || r.poziom) + '</b>' + list) + '>' + esc(r.poziom) + '</span>' +
      nrs.map(function (n) {
        return '<span tabindex="0" role="button" class="rf-n' + (hlNr === n ? ' on' : '') + '" data-kat="' + e.kat.id + '" data-g="' + e.g.id + '" data-nr="' + n + '"' +
          tipAttr(R.wskTip(e.g, DB.wskOf(e.g, n), true)) + '>' + n + '</span>';
      }).join('') + '</span>';
  }).join('');
};
R.seniorTip = function (e) {
  var si = DB.seniorInfo(e.l), g = e.g;
  function li(n, yes) {
    var w = DB.wskOf(g, n), lv = DB.levelFor(e.l, n);
    return '<li class="wsk-line ' + (yes ? 'yes' : 'no') + '"><span class="mark">' + (yes ? '✓' : '✗') + '</span>' + R.wskNo(n) + '<span>' + esc(w ? w.etykieta : '?') +
      (yes ? '' : ' <span class="muted">– płatne wg poziomu ' + esc(lv) + '</span>') + '</span></li>';
  }
  var h = '<h4>' + (si.typ === 'full' ? 'S – bezpłatnie dla seniorów 65+' : 'S – bezpłatne dla 65+ tylko w części wskazań') + '</h4>';
  if (si.typ === 'full') h += '<div>We wszystkich wskazaniach refundacyjnych:</div><ul>' + si.tak.map(function (n) { return li(n, true); }).join('') + '</ul>';
  else h += '<div>S przysługuje:</div><ul>' + si.tak.map(function (n) { return li(n, true); }).join('') + '</ul>' +
    '<div>S <b>nie</b> przysługuje:</div><ul>' + si.nie.map(function (n) { return li(n, false); }).join('') + '</ul>';
  if (e.l.seniorUwaga) h += '<div class="pre muted">' + esc(e.l.seniorUwaga) + '</div>';
  return h;
};
R.otcBadge = function (l) {
  if (l.sd) return '<span class="badge otc-badge"' + tipAttr('<b>SD</b> – suplement diety') + '>SD</span>';
  if (l.rpw) return '<span class="badge otc-badge"' + tipAttr('<b>Rpw.</b> – lek wydawany na receptę z oznaczeniem „Rpw.” (substancja psychotropowa lub środek odurzający)') + '>Rpw.</span>';
  return l.otc ? '<span class="badge otc-badge"' + tipAttr('<b>OTC</b> – lek bez recepty') + '>OTC</span>' : '';
};
R.senior = function (e) {
  var si = DB.seniorInfo(e.l), h = '';
  if (si.typ === 'full') h += '<span class="badge s-badge s-full"' + tipAttr(R.seniorTip(e)) + '>S</span>';
  else if (si.typ === 'partial') h += '<span class="badge s-badge s-part"' + tipAttr(R.seniorTip(e)) + '>S</span>';
  if (e.l.dzieci) h += '<span class="badge dz-badge"' + tipAttr('<b>DZ</b> – bezpłatnie dla dzieci i młodzieży do 18 r.ż.') + '>DZ</span>';
  if (e.l.ciaza) h += '<span class="badge c-badge"' + tipAttr('<b>C</b> – bezpłatnie dla kobiet w ciąży') + '>C</span>';
  return h;
};
R.kidneyTip = function (s) {
  var n = s.nerki || { korekta: null }, k = KIDNEY[n.korekta] || KIDNEY['null'];
  var h = '<h4>Korekta dawki w niewydolności nerek (CrCl/eGFR)</h4><div><b>' + esc(k.long) + '</b></div>';
  if (n.opis) {
    var rows = [], paras = [];
    n.opis.split('\n').forEach(function (line) {
      line = line.replace(/^\s*[-–•]\s*/, '').trim();
      if (!line) return;
      var m = line.match(/^((?:e?GFR|CrCl|klirens)[^:]{0,30}):\s*(.+)$/i);
      if (m) rows.push('<tr><td>' + esc(m[1]) + '</td><td>' + esc(m[2]) + '</td></tr>');
      else paras.push('<div>' + esc(line) + '</div>');
    });
    if (rows.length) h += '<table>' + rows.join('') + '</table>';
    h += paras.join('');
  }
  return h;
};
R.kidney = function (s) {
  if (!s.nerki) return '';
  var k = KIDNEY[s.nerki.korekta] || KIDNEY['null'];
  return '<span class="badge kidney ' + k.cls + '"' + tipAttr(R.kidneyTip(s)) + '>Nerki: ' + k.label +
    (s.nerki.opis ? ' <span class="info-dot">ⓘ</span>' : '') + '</span>';
};
/* odznaki w wierszu wyniku wyszukiwania: od razu odpowiedź bez otwierania leku */
R.searchBadges = function (it) {
  var h = '';
  if (it.uid) {
    var e = DB.lekByUid[it.uid];
    if (!e) return '';
    if (DB.isRefunded(e.l)) {
      uniq((e.l.refundacja || []).map(function (r) { return r.poziom; }))
        .sort(function (a, b) { return DB.levelRank(a) - DB.levelRank(b); })
        .forEach(function (lv) { h += R.levelBadge(lv); });
    } else h += R.levelBadge('100%', NOREF_TIP);
    h += R.otcBadge(e.l) + R.senior(e) + R.kidney(e.s);
  } else if (it.subst) h += R.kidney(it.subst);
  return h ? '<span class="sr-badges">' + h + '</span>' : '';
};
R.ueTag = function (code) {
  return code && DB.country(code).ue ? '<span class="ue-tag">UE</span>' : '';
};
/** klasa ' pl' (tło) dla polskiego producenta, o ile włączono wyróżnianie w filtrach */
R.plCls = function (l) { return App.filters.hlPL && DB.isPolish(l.producent) ? ' pl' : ''; };
R.prod = function (pid, compact) {
  var p = DB.prodById[pid];
  if (!p) return '<div class="prod"><span class="muted">' + esc(pid || '—') + '</span><span class="ctry">nieznany producent</span></div>';
  var c = DB.country(p.kraj);
  var name = '<span class="pname">' + esc(p.nazwa) + '</span>';
  // na wąskim ekranie długie nazwy krajów skracamy (USA, UK); pełna nazwa zostaje na szerokim
  var SHORT = { US: 'USA', GB: 'UK', KR: 'Korea Pd.' };
  var ctry = DB.flag(p.kraj) + (SHORT[p.kraj] ? '<span class="c-full">' + esc(c.nazwa) + '</span><span class="c-short" aria-hidden="true">' + SHORT[p.kraj] + '</span>' : esc(c.nazwa));
  if (compact) return '<span class="ctry-c">' + ctry + R.ueTag(p.kraj) + '</span> ' + name;
  // kraj na pierwszym planie, producent pod spodem
  return '<div class="prod"><span class="ctry">' + ctry + R.ueTag(p.kraj) + '</span>' +
    '<a href="#/producent/' + p.id + '" class="plink">' + name + '</a></div>';
};
R.doses = function (l) {
  return '<div class="doses">' + (l.dawki || []).map(function (d) {
    return '<span class="dose' + (d.length > 18 ? ' long' : '') + '">' + esc(d) + '</span>';
  }).join('') + '</div>';
};
R.tierLegend = function () {
  return '<div class="legend"><span><span class="sw sw-pl"></span>polski producent (wyróżnienie włączysz w filtrach)</span>' +
    '<span><span class="ue-tag">UE</span> producent z kraju Unii Europejskiej</span></div>';
};

/* pełna legenda oznaczeń – strona startowa i okno „Oznaczenia” */
R.legend = function () {
  function row(badge, txt) { return '<dt>' + badge + '</dt><dd>' + txt + '</dd>'; }
  var badge = function (cls, t) { return '<span class="badge ' + cls + '">' + t + '</span>'; };
  return '<div class="legend-grid">' +
    '<section><h3>Odpłatność</h3><dl class="legend-dl">' +
      row(R.levelBadge('B'), 'bezpłatnie') +
      row(R.levelBadge('R'), 'ryczałt – stała, niska opłata') +
      row(R.levelBadge('30%'), 'pacjent płaci 30% limitu') +
      row(R.levelBadge('50%'), 'pacjent płaci 50% limitu') +
      row(R.levelBadge('100%'), 'pełna odpłatność') +
    '</dl></section>' +
    '<section><h3>Seniorzy 65+</h3><dl class="legend-dl">' +
      row(badge('s-badge s-full', 'S'), 'bezpłatnie we wszystkich wskazaniach') +
      row(badge('s-badge s-part', 'S'), 'bezpłatnie tylko w części wskazań') +
    '</dl></section>' +
    '<section><h3>Nerki – korekta dawki</h3><div class="legend">' +
      ['nie', 'tak', 'ostroznie', 'zalezy'].map(function (key) {
        var k = KIDNEY[key];
        return '<span class="badge kidney ' + k.cls + '"' + tipAttr('<b>' + k.long + '</b><div>Przy leku dymek pokaże progi CrCl/eGFR, jeśli są w&nbsp;bazie.</div>') + '>' + k.label + '</span>';
      }).join('') +
    '</div></section>' +
    '<section><h3>Wskazania refundacyjne</h3><dl class="legend-dl">' +
      row(R.wskNo(1), 'numer wskazania w grupie – przy leku pokazuje, w których wskazaniach jest refundowany') +
    '</dl></section>' +
    '<section><h3>Ikony przy kategoriach w menu</h3><dl class="legend-dl">' +
      row('<span class="legend-ico">' + icn('doc') + '</span>', 'ściągi') +
      row('<span class="legend-ico">' + icn('tool') + '</span>', 'narzędzia i kalkulatory') +
      row('<span class="legend-ico">' + icn('patient') + '</span>', 'materiały dla pacjentów') +
    '</dl></section>' +
    '<section><h3>Tabela i ceny</h3><dl class="legend-dl">' +
      [3, 2, 1, 0].map(function (p) { return row('<span class="legend-ico">' + R.availIcon(p) + '</span>', esc(R.AVAIL[p])); }).join('') +
      row('·', 'w matrycy: brak refundacji w tym wskazaniu') +
      row('≈', 'średnia cena 100%; zakres po najechaniu') +
      row('<span class="small">poza ChPL</span>', 'refundacja obejmuje stosowanie poza wskazaniami rejestracyjnymi') +
    '</dl></section>' +
    '<section class="legend-wide"><h3>Producenci</h3>' + R.tierLegend() + '</section>' +
  '</div>';
};
R.legendModal = function () {
  return '<h2>Oznaczenia</h2>' + R.legend() +
    '<div class="modal-actions"><button class="btn btn-primary" data-act="close-modal">Zamknij</button></div>';
};

/* Formularze Tally osadzone w oknie (Zgłoś uwagę, Kontakt); ramka powstaje dopiero po kliknięciu – nic z zewnątrz nie ładuje się wcześniej */
R.TALLY = {
  feedback: { id: 'rDA275', title: 'Zgłoś uwagę', frame: 'Formularz: zgłoś uwagę do Farmakoskopu' },
  contact:  { id: 'dbxQLD', title: 'Napisz do autora', frame: 'Formularz kontaktowy do autora Farmakoskopu' }
};
R.tallyUrl = function (key) { return 'https://tally.so/r/' + R.TALLY[key].id; };
R.tallyModal = function (key) {
  var f = R.TALLY[key];
  return '<h2>' + f.title + '</h2><iframe class="feedback-frame" src="https://tally.so/embed/' + f.id + '?alignLeft=1&hideTitle=1" aria-label="' + f.frame + '" loading="lazy"></iframe>' +
    '<div class="modal-actions"><a class="btn btn-ghost left" href="' + R.tallyUrl(key) + '" target="_blank" rel="noopener noreferrer">Otwórz w nowej karcie</a>' +
    '<button class="btn btn-primary" data-act="close-modal">Zamknij</button></div>';
};

/* ---------- wiersz leku ---------- */
R.schedule = function (l) {
  if (!l.schemat) return '<div class="schedule"><span class="muted small">—</span></div>';
  return '<div class="schedule">' + l.schemat.split('\n').map(function (line) {
    return '<span class="sched">' + esc(line.trim()) + '</span>';
  }).join('') +
    (l.schematUwaga ? '<span class="sched sched-alt"><span class="sched-lbl">' + esc(l.schematEtykieta || 'przysp.') + '</span>' +
      '<span>' + esc(l.schematUwaga).replace(/\n/g, '; ') + '</span></span>' : '') + '</div>';
};
R.isVaccList = function (entries) {
  return entries.length > 0 && entries.every(function (e) { return e.g.typ === 'szczepionki'; });
};
R.drugHead = function (vacc) {
  return '<div class="drug-head' + (vacc ? ' vacc' : '') + '"><span>Lek</span><span class="c">ChPL</span><span>' + (vacc ? 'Producent' : 'Kraj, producent') + '</span>' + (vacc ? '<span>Dla kogo</span>' : '') + '<span>' + (vacc ? 'Schemat' : 'Dawki') + '</span><span>Refundacja</span><span' + (vacc ? ' title="Bezpłatnie: S – 65+, DZ – dzieci, C – w ciąży">Bezpł.' : '>65+') + '</span><span class="r"><span' + tipAttr('<b>Cena 100%</b><br>Pełna cena w aptece, bez refundacji') + ' tabindex="0">Cena</span></span>' +
    '<span class="avail-head" title="Dostępność w aptekach">' + R.availIcon(3) + '</span></div>';
};
/* dostępność w aptekach: 3 słupki jak zasięg, lek.dostepnosc = { poziom: 0–3, data: "RRRR-MM-DD" } */
R.AVAIL = ['Trudno dostępny', 'Dostępny w mniej niż połowie aptek', 'Dostępny w ponad połowie aptek', 'Dostępny w większości aptek'];
R.availIcon = function (n) {
  return '<svg class="avail-ico" viewBox="0 0 13 13" aria-hidden="true">' + [5, 9, 13].map(function (h, i) {
    return '<rect' + (i < n ? ' class="on"' : '') + ' x="' + i * 5 + '" y="' + (13 - h) + '" width="3" height="' + h + '" rx="1"/>';
  }).join('') + '</svg>';
};
R.availCell = function (l) {
  var a = l.dostepnosc;
  if (!a) return '<div class="avail"><span class="muted"' + tipAttr('Brak danych o dostępności') + '>–</span></div>';
  var d = String(a.data || '').split('-').reverse().join('.');
  return '<div class="avail"><span class="avail-tip" role="img" aria-label="' + esc(R.AVAIL[a.poziom]) + '"' +
    tipAttr('<b>' + esc(R.AVAIL[a.poziom]) + '</b>' + (d ? '<br>Stan na ' + esc(d) + '&nbsp;r.' : '')) + '>' + R.availIcon(a.poziom) + '</span></div>';
};
/* cena w wierszu: zakres pokazany jako średnia (≈), pełny zakres w tooltipie */
R.priceCell = function (c) {
  var txt = DB.priceText(c);
  if (!c || typeof c !== 'object') return '<div class="price">' + (txt ? '<span class="price-avg"' + tipAttr('Cena pełna (100%), bez refundacji') + '>' + esc(txt) + '</span>' : '') + '</div>';
  var avg = Math.round((c.min + c.max) / 2).toLocaleString('pl-PL');
  return '<div class="price"><span class="price-avg"' +
    tipAttr('<b>' + esc(txt) + '</b><br>Cena pełna (100%), bez refundacji – zakres zależy od dawki i opakowania') +
    '>≈' + avg + ' zł</span></div>';
};
/* ---------- ChPL: link do druku + wskazania z pkt 4.1 ----------
   substancja.chpl = { tytul, tekst } – domyślne dla wszystkich preparatów substancji,
   lek.chpl = { url, tytul?, tekst? } – link do ChPL; tytul/tekst tylko gdy ChPL preparatu się różni */
R.chplInfo = function (e) {
  var lc = e.l.chpl || {}, sc = e.s.chpl || {};
  return { url: lc.url || '', tytul: lc.tytul || sc.tytul || '', tekst: lc.tekst || sc.tekst || '', proza: e.g.typ === 'szczepionki' };
};
/* tekst ChPL z PDF często traci wcięcia podpunktów: punkt zaczynający się małą literą,
   który następuje po punkcie zakończonym „:”, staje się podpunktem (aż do punktu od wielkiej litery) */
/* kolejne wskazania zapisane jako osobne akapity (bez myślników) zamieniamy na punkty listy:
   co najmniej 2 akapity z rzędu albo akapity po zdaniu wprowadzającym zakończonym „:”.
   Zostają akapitami: zdania wprowadzające (z „:”), uwagi (oficjalne zalecenia, „patrz punkt” itp.),
   nagłówki i tekst już będący listą. */
R.CHPL_NOTE = /zgodn\w* z (oficjaln|aktualn|lokaln|krajow|zalecen)|należy (stosować|uwzględni|rozważy|przerwać)|powin\w* (być )?(stosowan|zgodn)|^(informacje|wyniki|dane) |patrz punkt|wytyczn/i;
R.CHPL_LIST_AVG = 180;   // dłuższe akapity (średnio) to proza, nie lista – chyba że stoją po zdaniu z „:”
R.chplListify = function (lines) {
  var out = lines.slice(), grp = [], intro = false;
  function flush() {
    var avg = grp.reduce(function (s, i) { return s + lines[i].trim().length; }, 0) / (grp.length || 1);
    if ((grp.length >= 2 && avg <= R.CHPL_LIST_AVG) || (intro && grp.length)) grp.forEach(function (i) { out[i] = '- ' + out[i].trim(); });
    grp = [];
  }
  lines.forEach(function (line, i) {
    var t = line.trim(), next = (lines[i + 1] || '').trim();
    if (!t || /^\s*-\s/.test(line) || /^\*\*.*\*\*$/.test(t) || /^#/.test(t)) { flush(); intro = false; return; }
    /* krótka linia („Nadciśnienie tętnicze.”), pod którą jest dłuższy opis TEGO SAMEGO rozpoznania
       (następna linia powtarza główne słowo, np. „…nadciśnienia…”) → nagłówek */
    var key = (t.toLowerCase().match(/[a-ząćęłńóśźż]{5,}/g) || []).filter(function (w) { return !/^(leczeni|zapobieg|profilakt|przewlek|stabiln|objawow)/.test(w); })[0];
    if (key && !intro && !/^(leczeni|zapobieg|profilakt|stosowan|prewencj|w leczeniu)/i.test(t) &&
        t.length <= 45 && t.split(/\s+/).length <= 6 && next.length > t.length + 20 && !/^\s*-\s/.test(lines[i + 1] || '') &&
        next.toLowerCase().indexOf(key.slice(0, 6)) >= 0) {
      flush(); intro = false; out[i] = '**' + t.replace(/[.:]\s*$/, '') + '**'; return;
    }
    if (/:\s*$/.test(t)) { flush(); intro = true; return; }
    if (R.CHPL_NOTE.test(t)) { flush(); intro = false; return; }
    grp.push(i);
  });
  flush();
  return out;
};
R.chplNest = function (text, noList) {
  var sub = false;
  var lines = String(text || '').split('\n').filter(function (l) { return !/^\s*\d*\s*[A-Z]{2}\/H\/\S+/.test(l); }); // numery procedur z PDF
  return (noList ? lines : R.chplListify(lines)).map(function (line) {
    var m = line.match(/^-\s+(.*)$/);              // tylko punkty 1. poziomu (bez wcięcia)
    if (!m) { if (!/^\s+-\s/.test(line)) sub = false; return line; }
    var body = m[1], first = body.charAt(0);
    if (sub && first && first === first.toLowerCase() && first !== first.toUpperCase()) return '   - ' + body;
    sub = /:\s*$/.test(body);
    return line;
  }).join('\n');
};
R.CHPL_TIP_MAX = 900;
R.chplTip = function (c) {
  var t = R.chplNest(c.tekst, c.proza), cut = t.length > R.CHPL_TIP_MAX;
  if (cut) t = t.slice(0, t.lastIndexOf('\n', R.CHPL_TIP_MAX) > 300 ? t.lastIndexOf('\n', R.CHPL_TIP_MAX) : R.CHPL_TIP_MAX) + ' …';
  return '<h4>Wskazania z ChPL (pkt 4.1)</h4>' +
    (c.tytul ? '<div><b>' + esc(c.tytul) + '</b></div>' : '') +
    (t ? '<div class="chpl-tip-txt">' + R.md(t) + '</div>' : '<div class="muted">Treść wskazań nie jest jeszcze uzupełniona.</div>') +
    (cut ? '<div class="muted small" style="margin-top:4px">Pełny tekst w szczegółach leku.</div>' : '') +
    (c.url ? '<div class="muted small" style="margin-top:6px">Kliknij, aby otworzyć ChPL.</div>' : '');
};
R.chplLink = function (e) {
  var c = R.chplInfo(e);
  if (!c.url && !c.tekst) return '';
  var tip = tipAttr(R.chplTip(c));
  return c.url ? '<a class="chpl-link" href="' + esc(c.url) + '" target="_blank" rel="noopener" aria-label="Otwórz ChPL"' + tip + '>' + icn('doc') + '</a>'
    : '<span class="chpl-link no-url"' + tip + '>' + icn('doc') + '</span>';
};
R.drugRow = function (e, o) {
  o = o || {};
  var l = e.l;
  var cls = 'drug' + R.plCls(l);
  if (o.hlNr) cls += DB.levelFor(l, o.hlNr) ? ' hl' : ' dim';
  var vaccine = e.g.typ === 'szczepionki', extra = '';
  if (o.vacc) cls += ' vacc';
  else if (vaccine) {   // lista mieszana (wyszukiwarka, producent): brak kolumn szczepionkowych, dane w dopisku pod wierszem
    var parts = [];
    if (l.rodzaj) parts.push('Rodzaj: <b>' + esc(l.rodzaj) + '</b>');
    if (l.wskazaniaKliniczne) parts.push('Dla kogo: ' + esc(l.wskazaniaKliniczne).replace(/\n/g, '; '));
    extra = '<div class="vacc-extra">' + parts.join('<span>|</span>') + '</div>';
  }
  return '<div class="' + cls + '" data-uid="' + esc(e.uid) + '">' +
    '<div class="drug-name"><div class="dn" tabindex="0" role="button">' + R.words(l.nazwa) +
    (l.wariant ? ' <span class="var">' + R.words(l.wariant) + '</span>' : '') +
    (l.otc || l.sd || l.rpw ? ' ' + R.otcBadge(l) : '') +
    (l.uwagi ? ' <span class="info-dot"' + tipAttr('<div class="pre">' + esc(l.uwagi) + '</div>') + '>ⓘ</span>' : '') +
    (o.showSubst ? '<div class="var">' + esc(e.s.nazwa) + '</div>' : '') +
    '</div>' + R.chplLink(e).replace('class="chpl-link', 'class="chpl-link chpl-inl') +
    (o.vacc && l.rodzaj ? '<div class="vtype' + (l.rodzaj === 'żywa' ? ' live' : '') + '">' + esc(l.rodzaj) + '</div>' : '') + '</div>' +
    '<div class="chpl-cell">' + R.chplLink(e) + '</div>' +
    R.prod(l.producent) +
    (o.vacc ? R.forWhom(l) : '') +
    (vaccine ? R.schedule(l) : R.doses(l)) +
    '<div class="refunds">' + R.refunds(e, o.hlNr) + '</div>' +
    '<div class="s-cell">' + R.senior(e) + '</div>' +
    R.priceCell(l.cena) +
    R.availCell(l) +
    extra +
    '</div>';
};

/* kolumny tylko dla szczepionek: grupa docelowa */
R.forWhom = function (l) {
  if (!l.wskazaniaKliniczne) return '<div class="whom"><span class="muted small">—</span></div>';
  return '<div class="whom">' + l.wskazaniaKliniczne.split('\n').map(function (line) {
    return '<span>' + esc(line.trim()) + '</span>';
  }).join('') + '</div>';
};

/* słowa jako niepodzielne klocki: przy braku miejsca cały wyraz idzie do nowej linii;
   dzielony z łącznikiem jest tylko wyraz szerszy niż całe pole (patrz .w w CSS) */
R.words = function (t) {
  return String(t == null ? '' : t).split(/ +/).map(function (w) {
    return w ? '<span class="w">' + esc(w) + '</span>' : '';
  }).join(' ');
};

/* ---------- filtry ---------- */
R.sortSelect = function (f) {
  return '<label>Sortuj: <select data-f="sort">' + DB.SORTS.map(function (o) {
    return '<option value="' + o[0] + '"' + (f.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('') + '</select></label>';
};
R.plCheck = function (f) {
  return '<label><input type="checkbox" data-f="hlPL"' + (f.hlPL ? ' checked' : '') + '> Wyróżnij polskich producentów</label>';
};
/* lista wielokrotnego wyboru producentów z wyszukiwarką; ids – producenci do wyboru (domyślnie wszyscy z lekami) */
R.prodFilter = function (f, ids) {
  var sel = f.producers || [];
  if (!ids) {
    var used = {};
    DB.leki.forEach(function (e) { used[e.l.producent] = 1; });
    ids = DB.producenci.filter(function (p) { return used[p.id]; }).map(function (p) { return p.id; });
  }
  var list = uniq(ids.concat(sel)).map(function (id) { return DB.prodById[id]; }).filter(Boolean)
    .sort(function (a, b) { return a.nazwa.localeCompare(b.nazwa, 'pl'); });
  var q = norm(App.prodQ || '');
  var open = !!App.prodOpen;
  var h = '<div class="prodf' + (open ? ' open' : '') + '"><span class="prodf-lbl">Producent:</span><button type="button" class="prodf-btn' + (open ? ' sel-open' : '') + '" data-act="prodf-toggle" aria-expanded="' + open + '" aria-haspopup="listbox">' +
    (sel.length ? sel.length : 'Wszyscy') + '</button>' +
    '<div class="prodf-pop"' + (open ? '' : ' hidden') + '><input type="text" id="prodf-q" class="prodf-q" placeholder="Szukaj producenta…" value="' + esc(App.prodQ || '') + '" autocomplete="off" spellcheck="false" aria-label="Szukaj producenta">' +
    '<div class="prodf-list">' + list.map(function (p) {
      var key = norm(p.nazwa + ' ' + DB.country(p.kraj).nazwa);
      return '<label class="prodf-opt" data-key="' + esc(key) + '"' + (q && key.indexOf(q) < 0 ? ' hidden' : '') + '><input type="checkbox" data-prod="' + esc(p.id) + '"' + (sel.indexOf(p.id) >= 0 ? ' checked' : '') + '> ' +
        DB.flag(p.kraj) + '<span>' + esc(p.nazwa) + '</span></label>';
    }).join('') + '<div class="prodf-none muted small" hidden>Brak pasujących producentów.</div></div>' +
    (sel.length ? '<button type="button" class="btn btn-sm btn-ghost" data-act="prodf-clear">Wyczyść wybór</button>' : '') + '</div></div>';
  return h;
};
R.filters = function (f, opts) {
  opts = opts || {};
  var ile = [f.refOnly, f.sOnly, !opts.noKidney && f.kidneyOk, (f.producers || []).length].filter(Boolean).length;
  return '<div class="filters' + (App.filtersOpen ? ' open' : '') + '" id="filters">' +
    '<button type="button" class="btn btn-sm filters-toggle" data-act="filters-toggle" aria-expanded="' + !!App.filtersOpen + '">Filtry i sortowanie' + (ile ? ' (' + ile + ')' : '') + '</button>' +
    '<label><input type="checkbox" data-f="refOnly"' + (f.refOnly ? ' checked' : '') + '> Tylko refundowane</label>' +
    '<label><input type="checkbox" data-f="sOnly"' + (f.sOnly ? ' checked' : '') + '> Tylko z S (65+)</label>' +
    (opts.noKidney ? '' : '<label><input type="checkbox" data-f="kidneyOk"' + (f.kidneyOk ? ' checked' : '') + '> Bez korekty w PChN</label>') +
    R.plCheck(f) +
    R.prodFilter(f, opts.prodIds) +
    R.sortSelect(f) +
    (App.anyFilter() ? '<button type="button" class="btn btn-sm" data-act="clear-filters">Wyczyść filtry</button>' : '') +
    '</div>';
};
R.passes = function (e, f, nr) {
  var l = e.l;
  if (f.refOnly && !(nr ? DB.levelFor(l, nr) : DB.isRefunded(l))) return false;
  if (f.sOnly && !(nr ? DB.seniorFor(l, nr) : DB.seniorInfo(l).typ !== 'none')) return false;
  if (f.kidneyOk && !(e.s.nerki && e.s.nerki.korekta === 'nie')) return false;
  if ((f.producers || []).length && f.producers.indexOf(l.producent) < 0) return false;
  return true;
};

/* ---------- dawkowanie substancji ----------
   Pole „dawkowanie” dzielone na odcinki { label, lines }:
   linia kończąca się „:” to wskazanie, „AF: 5 mg…” to wskazanie z dawką,
   linia bez cyfr przed linią z dawką to też wskazanie, linia małą literą
   („na noc”) dokleja się do poprzedniej dawki. Średnik na końcu linii znika. */
R.parseDose = function (txt) {
  var LOWER = /^[a-ząćęłńóśźż]/, FREQ = /^\d+(\s?–\s?\d+)?\s?×/;
  var raw = String(txt || '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var segs = [], cur = null;
  raw.forEach(function (r, i) {
    var l = r.replace(/;$/, ''), semi = i > 0 && /;$/.test(raw[i - 1]);
    var head = l.match(/^(.{2,45}?):$/), pair = l.match(/^([^\d:]{2,40}):\s+(.+)$/), next = raw[i + 1];
    var join = function () { cur.lines[cur.lines.length - 1] += (semi ? '; ' : ' ') + l; };
    if (head) { cur = { label: head[1], lines: [] }; segs.push(cur); return; }
    if (pair) { cur = { label: pair[1], lines: [pair[2]] }; segs.push(cur); return; }
    if (!/\d/.test(l) && next && /\d/.test(next) && !LOWER.test(l)) { cur = { label: l, lines: [] }; segs.push(cur); return; }
    if (cur && cur.label && cur.lines.length && LOWER.test(l)) { join(); return; }
    if (cur && cur.label && !cur.lines.length) { cur.lines.push(l); return; }
    /* bez wskazania: sama częstość („3 – 4 × dz.”) i „lub …” doklejają się do poprzedniej dawki */
    if (cur && !cur.label && cur.lines.length && !semi && (FREQ.test(l) || /^lub\s/.test(l))) { join(); return; }
    if (!cur || cur.label) { cur = { label: null, lines: [] }; segs.push(cur); }
    cur.lines.push(l);
  });
  return segs;
};
/* „1 × dz.”, „co 12 h”, „20 mg” nie łamią się w środku */
R.doseText = function (t) {
  return esc(t).replace(/(\d[\d,]*(?:\(\d+\))?)\s(×|mg|g|h|mln|j\.m\.|ml)/g, '$1 $2').replace(/×\s/g, '× ')
    .replace(/(co\s\d+\s?h|\d\s?×\s?\/?(?:dz|tydz)\.?)/g, '<span class="nowrap">$1</span>')
    .replace(/\[([^\]]+)\]\((#\/[^)\s]*)\)/g, '<a class="md-link" href="$2">$1</a>');   // [tekst](#/…) – link np. do ściągi
};
/* proste dawkowanie (jedna linia bez wskazania) zostaje obok nazwy,
   rozbudowane schodzi do paska pod nagłówkiem */
R.substDose = function (s) {
  if (!s.dawkowanie) return { inline: '', strip: '' };
  var segs = R.parseDose(s.dawkowanie);
  var dot = s.dawkowanieUwaga ? ' <span class="info-dot"' + tipAttr('<div class="cheat-tip">' + R.md(s.dawkowanieUwaga) + '</div>') + '>ⓘ</span>' : '';
  if (!segs.length) return { inline: '', strip: '' };
  if (segs.length === 1 && !segs[0].label && segs[0].lines.length === 1)
    return { inline: '<span class="subst-dose">' + R.doseText(segs[0].lines[0]) + dot + '</span>', strip: '' };
  return { inline: '', strip: '<div class="dose-strip">' + segs.map(function (g, i) {
    return '<span class="seg">' + (g.label ? '<span class="l">' + esc(g.label) + '</span>' : '') +
      g.lines.map(function (ln) { return '<span class="d">' + R.doseText(ln) + '</span>'; }).join('') +
      (i === segs.length - 1 ? dot : '') + '</span>';
  }).join('') + '</div>' };
};

/* ---------- karta substancji ---------- */
R.substCard = function (kat, g, s, f, hlNr) {
  var entries = DB.sortLeki(DB.entriesOfSubst(kat.id, g.id, s.id).filter(function (e) { return R.passes(e, f, hlNr); }), f.sort);
  var src = DB.zrodlo(s), all = (src.leki || []).length;
  if (!entries.length && all && App.anyFilter()) return '';
  var combos = !s.sklad ? (DB.combosBySkladnik[s.id] || []) : [];
  var skladLinks = s.sklad ? s.sklad.map(function (c) {
    var m = DB.monoBySlug[c];
    return m ? '<a class="chip" href="#/k/' + m.kat.id + '/' + m.g.id + '/' + m.s.id + '">' + esc(m.s.nazwa) + '</a>' : '';
  }).join('') : '';
  var dz = R.substDose(s);
  var h = '<section class="card subst-card" id="s-' + esc(s.id) + '" data-sid="' + esc(s.id) + '">' +
    '<div class="subst-head"><h2 class="subst-name">' + esc(s.patogen || s.nazwa) + '</h2>' + dz.inline +
    '<span class="right">' + R.kidney(src) +
    '<button class="btn btn-sm edit-only" data-act="edit-subst" data-sid="' + esc(s.id) + '" aria-label="Edytuj substancję">' + icn('edit') + '</button>' +
    (s.lekiZ ? '' : '<button class="btn btn-sm edit-only" data-act="add-lek" data-sid="' + esc(s.id) + '">+ lek</button>') + '</span></div>' + dz.strip;
  if (s.uwagi || skladLinks || combos.length) {
    h += '<div class="subst-extra">';
    if (s.uwagi) h += '<div class="pre">' + esc(s.uwagi) + '</div>';
    if (skladLinks) h += '<div class="chips">Składniki: ' + skladLinks + '</div>';
    if (combos.length) {
      h += '<div class="chips">Preparaty złożone z tą substancją: ' + combos.map(function (c) {
        return '<a class="chip" href="#/k/' + c.kat.id + '/' + c.g.id + '/' + c.s.id + '">' + esc(R.comboRest(c.s, s.id)) + '</a>';
      }).join('') + '</div>';
    }
    h += '</div>';
  }
  h += '<div class="drug-list">' + R.drugHead(g.typ === 'szczepionki') + entries.map(function (e) { return R.drugRow(e, { hlNr: hlNr, vacc: g.typ === 'szczepionki' }); }).join('') +
    (!entries.length ? '<div class="empty small">Brak leków' + (all ? ' spełniających filtry' : '') + '</div>' : '') +
    (all && entries.length < all ? '<div class="empty small">Ukryto ' + (all - entries.length) + ' z ' + all + ' (filtry)</div>' : '') + '</div>';
  return h + '</section>';
};

/* chip na karcie substancji: tylko pozostałe składniki połączenia (tę substancję widać w nagłówku) */
R.comboRest = function (combo, sid) {
  var parts = combo.nazwa.split(/\s*\+\s*/);
  if (parts.length !== combo.sklad.length) parts = combo.sklad.map(DB.skladName);
  return parts.filter(function (p, i) { return combo.sklad[i] !== sid; })
    .map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(' + ');
};

/* ---------- tekst wskazania podzielony na rozpoznania ----------
   Rozpoznanie kończy się średnikiem na końcu linii. Pierwsza linia to opis,
   kolejne to kryteria: "- " punkt, "1." numer, wcięcie = poziom niżej.
   Punkty po kryterium numerowanym są jego podpunktami. */
R.wskSegmenty = function (tekst) {
  var segs = [], cur = null;
  R.mdPlain(tekst).split('\n').forEach(function (raw) {
    var s = raw.trim(), m;
    if (!s) return;
    var ind = /^\s{3,}/.test(raw), closes = /;$/.test(s);
    s = s.replace(/\.;$/, '.').replace(/;$/, '');
    if (!cur || cur.closed) { cur = { lead: s, items: [], hasNum: false }; segs.push(cur); }
    else if ((m = s.match(/^[-–•]\s*(.*)$/))) cur.items.push({ t: m[1], k: 'b', lvl: (ind || cur.hasNum) ? 2 : 1 });
    else if ((m = s.match(/^(\d+)[.)]\s*(.*)$/))) { cur.hasNum = true; cur.items.push({ t: m[2], k: 'n', n: m[1], lvl: 1 }); }
    else cur.items.push({ t: s, k: 'c', lvl: ind ? 2 : 1 });
    if (closes) cur.closed = true;
  });
  return segs;
};
R.wskRozpoznania = function (tekst) {
  var segs = R.wskSegmenty(tekst);
  if (!segs.length) return '';
  return '<ul class="wsk-rz">' + segs.map(function (s) {
    // nazwa rozpoznania = początek opisu, do pierwszego przecinka / „u …” / „w zakresie”
    var m = s.lead.match(/^(.+?)(?=,| u | w zakresie| – )(.*)$/);
    var name = m ? m[1] : s.lead, rest = m ? m[2] : '';
    var n = s.items.length;
    var forma = n === 1 ? 'kryterium' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'kryteria' : 'kryteriów';
    return '<li><span class="rz-name">' + esc(name) + '</span>' + esc(rest) +
      (n ? '<span class="rz-more">+ ' + n + ' ' + forma + '</span><ul class="rz-crit">' + s.items.map(function (it) {
        var cls = (it.k === 'n' ? 'num' : it.k === 'c' ? 'cont' : '') + (it.lvl === 2 ? ' lvl-2' : '');
        return '<li class="' + cls + '"' + (it.k === 'n' ? ' data-n="' + it.n + '"' : '') + '>' + esc(it.t) + '</li>';
      }).join('') + '</ul>' : '') + '</li>';
  }).join('') + '</ul>';
};

/* ---------- panel wskazań ---------- */
/* treść rozpisana na substancje („**Apiksaban:** …”): każda rozwijana osobno; w przeciwnym razie krótka lista rozpoznań */
R.wskSkrot = function (w) {
  var czesci = [], cur = null;
  String(w.tekst || '').split('\n').forEach(function (line) {
    var m = line.match(/^(?:\[ax[^\]]*\]\s*)?\*\*([^*:]{3,40}):\*\*\s*(.*)$/);
    if (m) { cur = { nazwa: m[1], linie: [line.replace(/\*\*[^*]+:\*\*\s*/, '')] }; czesci.push(cur); }
    else if (cur && !/^\s*\|.*\|\s*$/.test(line)) cur.linie.push(line);
  });
  if (czesci.length < 2) return R.wskRozpoznania(K.legacy(w.tekst));
  return '<div class="wsk-subst">' + czesci.map(function (c) {
    return '<details><summary>' + esc(c.nazwa) + '</summary><div class="wsk-subst-txt">' + R.wskMd(c.linie.join('\n')) + '</div></details>';
  }).join('') + '</div>';
};
R.wskPanel = function (kat, g, hlNr) {
  var list = DB.wskazania(g);
  var open = App.wskOpen || !!hlNr;
  var h = '<aside class="card wsk-panel' + (open ? ' open' : '') + '" id="wsk-panel"><h2 data-act="wsk-toggle">Wskazania refundacyjne <span class="muted small">' + list.length + '</span>' +
    '<span class="wsk-toggle">' + (open ? 'zwiń ▴' : 'pokaż ▾') + '</span>' +
    '<button class="btn btn-sm edit-only" data-act="add-wsk" style="margin-left:auto">+ wskazanie</button></h2>' +
    '<div class="hint">Kliknij wskazanie, aby podświetlić leki refundowane w tym wskazaniu.</div>';
  if (!list.length) h += '<div class="empty small">Brak wskazań w tej grupie</div>';
  list.forEach(function (w) {
    var cnt = DB.lekiGrupy(g).filter(function (e) { return DB.levelFor(e.l, w.nr); });
    h += '<div class="wsk-item' + (hlNr === w.nr ? ' on' : '') + '" data-nr="' + w.nr + '">' +
      '<div class="lbl" tabindex="0" role="button"><span class="nr">' + w.nr + '</span><span>' + esc(w.etykieta) + '</span>' +
      '<span class="cnt">' + plural(cnt.length, 'preparat') + '</span></div>' +
      R.wskSkrot(w) +
      ((w.tagi || []).length ? '<div class="tagchips">' + w.tagi.map(function (t) { return '<a class="tagchip" href="#/refundacja?tagi=' + encodeURIComponent(t) + '">' + esc(t) + '</a>'; }).join('') + '</div>' : '') +
      '<div class="acts"><button class="btn btn-sm" data-act="wsk-open" data-nr="' + w.nr + '">Szczegóły i checklista</button>' +
      ((g.wskazania || []).indexOf(w) < 0 ? '' : '<button class="btn btn-sm edit-only" data-act="edit-wsk" data-nr="' + w.nr + '">' + icn('edit') + 'Edytuj</button>') + '</div>' +
      R.chplNote(w) + '</div>';
  });
  return h + '</aside>';
};

/* ---------- matryca refundacji ---------- */
/* lek, substancja i producent w jednej kolumnie – więcej miejsca na wskazania */
R.matrixLek = function (e) {
  return '<td class="sticky"><b tabindex="0" role="button">' + esc(e.l.nazwa) + '</b>' + (e.l.wariant ? ' <span class="muted small">' + esc(e.l.wariant) + '</span>' : '') +
    '<div class="muted small">' + esc(e.s.nazwa) + '</div><div class="small">' + R.prod(e.l.producent, true) + '</div></td>';
};
R.matrix = function (kat, g, f) {
  var ws = DB.wskazania(g);
  var entries = DB.lekiGrupy(g).filter(function (e) { return R.passes(e, f); });
  entries = DB.sortLeki(entries, f.sort);
  if (!ws.length) return '<div class="empty">Ta grupa nie ma wskazań refundacyjnych.</div>';
  var h = '<div class="table-wrap"><table class="tbl matrix"><thead><tr><th class="sticky">Lek</th>' +
    ws.map(function (w) { return '<th class="wcol"' + tipAttr(R.wskTip(g, w)) + '>' + R.wskNo(w.nr) + ' ' + esc(w.etykieta) + '</th>'; }).join('') + '<th class="fill"></th></tr></thead><tbody>';
  entries.forEach(function (e) {
    h += '<tr class="' + R.plCls(e.l).trim() + '" data-uid="' + esc(e.uid) + '" style="cursor:pointer">' + R.matrixLek(e) +
      ws.map(function (w) {
        var lv = DB.levelFor(e.l, w.nr);
        if (!lv) return '<td class="cell muted">·</td>';
        var s = DB.seniorFor(e.l, w.nr);
        return '<td class="cell">' + R.levelBadge(lv) + (s ? ' <span class="badge s-full"' + tipAttr('S – bezpłatnie dla 65+ w tym wskazaniu') + '>S</span>' :
          (DB.seniorInfo(e.l).typ !== 'none' ? '<span class="no-s"' + tipAttr('S nie przysługuje w tym wskazaniu') + '>bez S</span>' : '')) + '</td>';
      }).join('') + '<td class="fill"></td></tr>';
  });
  return h + '</tbody></table></div>';
};

/* ---------- ściągi ---------- */
R.cheatClass = function (v) {
  var n = norm(v);
  if (/^leczenie farm/.test(n) || /nie stosowac|bez wskazan/.test(n) || /wieksze ryzyko|zwiekszone ryzyko/.test(n)) return 'c-bad';
  if (/^zsz \+|ew\. leczenie/.test(n)) return 'c-mid';
  if (/^zmiana stylu/.test(n) || /^najkorzystniejszy|^male ryzyko/.test(n) || v === '+') return 'c-good';
  if (v === '—' || v === 'n/d') return 'c-na';
  return '';
};
// ściąga: jedna tabela ({ kolumny, wiersze }) albo kilka obok siebie ({ tabele: [{ kolumny, wiersze }, …] })
// zwinięta do tytułu (akordeon); open = rozwinięta na starcie
R.cheat = function (c, i, open) {
  if (c.zRekordow && R.pz) c = R.pz.expand(c);   // ściąga składana z rekordów (data/przeziebienie.json)
  var body = c.etapy ? R.cheatStages(c) : c.drabina ? R.cheatLadder(c) : c.tabele
    ? '<div class="cheat-multi">' + c.tabele.map(R.cheatTable).join('') + '</div>'
    : c.panel ? '<div class="cheat-with-side">' + R.cheatTable(c) + R.cheatSide(c.panel) + '</div>' : R.cheatTable(c);
  // "szukajka": "podpowiedź" – pole nad tabelą filtrujące wiersze po pierwszej kolumnie
  if (c.szukajka) body = '<div class="icd-filter cheat-filter"><span class="hs-ico">' + icn('search') + '</span><input type="search" class="cheat-find" placeholder="' + esc(c.szukajka) + '" aria-label="' + esc(c.szukajka) + '" autocomplete="off" spellcheck="false"></div>' +
    body + '<div class="cheat-none small muted" hidden>Brak wyników.</div>';
  return '<details class="card cheat-card" id="sciaga-' + i + '" data-tytul="' + esc(c.tytul) + '"' + (open ? ' open' : '') + '>' +
    '<summary class="cheat-sum">' + icn('chevron') + '<span class="cheat-title">' + esc(c.tytul) + '</span>' +
    (c.podtytul ? '<span class="cheat-meta">' + esc(c.podtytul) + '</span>' : '') + '</summary>' +
    '<div class="cheat-body">' + body +
    (c.uwagi ? '<div class="small muted pre" style="margin-top:8px;white-space:pre-line">' + R.mdInline(c.uwagi) + '</div>' : '') +
    // zrodlo: osobna linia pod notatkami, oddzielona kreską, np. "ulotki i ChPL (mp.pl, doz.pl), grudzień 2026 r."
    (c.zrodlo ? '<div class="cheat-src"><b>Źródło:</b> ' + R.mdInline(c.zrodlo) + '</div>' : '') + '</div></details>';
};
/* ---------- materiały dla pacjentów (do druku) ----------
   Dane: w pliku kategorii (albo sciagi-ogolne.json → „Pozostałe”) tablica "materialy":
   [{ "id"?, "tytul", "podtytul"?, "poziomo"?, "tresc": [blok, …], "zrodlo"? }] (źródło opcjonalne).
   "poziomo": true – druk na A4 w poziomie (Safari ignoruje – orientację wybiera się w oknie druku).
   "id" (slug, np. "posiew-moczu") daje stały link ?material=<id>, niezależny od kolejności; bez niego link używa pozycji. Bloki (tekst: prosty Markdown jak w ściągach):
     { "typ": "naglowek", "tekst" }            { "typ": "akapit", "tekst" }
     { "typ": "lista", "elementy": [], "numerowana"? }
     { "typ": "tabela", "kolumny", "wiersze", … }  – jak tabela ściągi
     { "typ": "ramka", "tytul"?, "tekst", "kolor"?: "uwaga|info" }
     { "typ": "linki", "tytul"?, "tekst"?, "linki": [{ "nazwa", "adres", "url", "qr"? (ścieżka do SVG) }] } – ramka info z odnośnikami i kodami QR
     { "typ": "dzienniczek", "dni", "okladka"?, "podtytul"?, "nowaStrona"?, "rodzaj"?: "glikemia" } – strona książeczki (A4 poziomo, dwie połówki) z tabelami pomiarów ciśnienia (lub skróconego profilu glikemii); "okladka": tytuł nad prawą połówką (o 2 wiersze mniej)
   Na wydruku tylko tytuł i treść (bez źródła i stopki). */
R.matBlock = function (b) {
  var t = function (s) { return R.mdInline(s).replace(/\n/g, '<br>'); };
  switch (b && b.typ) {
    case 'naglowek': return '<h2 class="mat-h">' + t(b.tekst) + '</h2>';
    case 'akapit': return '<p class="mat-p">' + t(b.tekst) + '</p>';
    case 'lista':
      var tag = b.numerowana ? 'ol' : 'ul';
      return '<' + tag + ' class="mat-list-items">' + (b.elementy || []).map(function (e) { return '<li>' + t(e) + '</li>'; }).join('') + '</' + tag + '>';
    case 'tabela': return '<div class="mat-table">' + R.cheatTable(b) + '</div>';
    case 'ramka':
      return '<div class="mat-box' + (b.kolor === 'info' ? ' mat-box-info' : ' mat-box-uwaga') + '">' +
        (b.tytul ? '<div class="mat-box-t">' + t(b.tytul) + '</div>' : '') + '<div>' + t(b.tekst) + '</div></div>';
    case 'linki':   // ramka informacyjna z odnośnikami i kodami QR (do druku)
      return '<div class="mat-box mat-box-info mat-links">' + (b.tytul ? '<div class="mat-box-t">' + t(b.tytul) + '</div>' : '') +
        (b.tekst ? '<div>' + t(b.tekst) + '</div>' : '') + '<div class="mat-links-row">' + (b.linki || []).map(function (l) {
          return '<div class="mat-link">' + (l.qr ? '<img class="mat-qr" src="' + esc(l.qr) + '" alt="Kod QR: ' + esc(l.adres || l.nazwa) + '">' : '') +
            '<div><div class="mat-link-n">' + t(l.nazwa) + '</div><div class="mat-link-u">' + esc(l.adres || l.url) + '</div></div></div>';
        }).join('') + '</div></div>';
    case 'dzienniczek': return R.matDiary(b);
    default: return '';
  }
};
R.matDiary = function (b) {
  var gl = b.rodzaj === 'glikemia';
  var head = gl ? '<colgroup><col span="5" class="dz-g"></colgroup>' +
    '<thead><tr><th rowspan="2">Data</th><th rowspan="2" class="dz-sep">Na czczo</th><th colspan="3" class="dz-sep">2\u00a0godziny po posiłku</th></tr>' +
    '<tr><th class="dz-sep">śniadaniu</th><th>obiedzie</th><th>kolacji</th></tr></thead>' : '<colgroup><col class="dz-d"><col class="dz-c"><col class="dz-t"><col class="dz-c"><col class="dz-t"></colgroup>' +
    '<thead><tr><th rowspan="2">Data</th><th colspan="2" class="dz-sep">Rano</th><th colspan="2" class="dz-sep">Wieczór</th></tr>' +
    '<tr><th class="dz-sep">Ciśnienie</th><th>Tętno</th><th class="dz-sep">Ciśnienie</th><th>Tętno</th></tr></thead>';
  var row = gl ? '<tr><td></td><td class="dz-sep"></td><td class="dz-sep"></td><td></td><td></td></tr>'
    : '<tr><td></td><td class="dz-sep"></td><td></td><td class="dz-sep"></td><td></td></tr>';
  var table = function (n) { return '<table class="dz-table">' + head + '<tbody>' + new Array(n + 1).join(row) + '</tbody></table>'; };
  var n = b.dni || 0;
  // okładka: lewa połówka to tył książeczki, prawa – przód z tytułem
  var right = b.okladka ? '<div><div class="dz-title">' + esc(b.okladka) + (b.podtytul ? '<div class="dz-sub">' + esc(b.podtytul) + '</div>' : '') + '</div>' + table(n - 2) + '</div>' : '<div>' + table(n) + '</div>';
  return '<div class="dz' + (b.nowaStrona ? ' dz-new' : '') + '"><div class="dz-sheet"><div>' + table(n) + '</div>' + right + '</div></div>';
};
/* treść materiału – źródło gotowych PDF-ów; na stronie jej nie pokazujemy */
R.matDoc = function (m) {
  return '<div class="mat-doc' + (m.poziomo ? ' mat-land' : '') + '"><h1 class="mat-title">' + esc(m.tytul) + '</h1>' +
    (m.tresc || []).map(R.matBlock).join('') + '</div>';
};
/* wiersze listy: po jednym na plik z "pliki" [{ "plik", "opis"? }]; id wiersza trafia w link ?material= */
R.material = function (m, id, target) {
  var files = m.pliki && m.pliki.length ? m.pliki : [null];
  return files.map(function (f, i) {
    var name = m.tytul + (f && f.opis ? (f.opis.charAt(0) === '(' ? ' ' : ' – ') + f.opis : '');
    var btns = f ? '<a class="btn btn-sm" href="' + esc(f.plik) + '" target="_blank" rel="noopener" aria-label="Otwórz: ' + esc(name) + '">Otwórz</a>' +
      '<a class="btn btn-sm" href="' + esc(f.plik) + '" download aria-label="Pobierz: ' + esc(name) + '">Pobierz</a>'
      : '<span class="muted small">PDF w przygotowaniu</span>';
    return '<li class="card mat-card mat-row' + (target && !i ? ' mat-target' : '') + '"' + (i ? '' : ' id="material-' + esc(id) + '"') + '>' +
      '<span class="mat-btns">' + btns + '</span><span class="mat-name">' + esc(name) + '</span></li>';
  }).join('');
};
/* ---------- narzędzia (kalkulatory-formularze) ----------
   Dane: w pliku kategorii tablica "narzedzia": [{ "id", "tytul", "opis", "zrodlo" }].
   Sam formularz rejestruje się w R.tools[id] = { render: function (t) { return html; }, bind: function ($root, t) {} }.
   Bez zarejestrowanego formularza karta pokazuje „w przygotowaniu”. */
R.tools = {};
R.tool = function (t, i, open) {
  var impl = R.tools[t.id];
  return '<details class="card cheat-card tool-card" id="narzedzie-' + esc(t.id || i) + '" data-tytul="' + esc(t.tytul) + '" data-tool="' + esc(t.id || '') + '"' + (open ? ' open' : '') + '>' +
    '<summary class="cheat-sum">' + icn('chevron') + '<span class="cheat-title">' + esc(t.tytul) + '</span>' +
    (t.opis ? '<span class="cheat-meta tool-desc">' + esc(t.opis) + '</span>' : '') + '</summary>' +
    '<div class="cheat-body">' + (impl ? impl.render(t) : '<div class="muted small">Narzędzie w przygotowaniu.</div>') +
    (t.zrodlo ? '<div class="cheat-src"><b>Źródło:</b> ' + R.mdInline(t.zrodlo) + '</div>' : '') + '</div></details>';
};
// schemat stopniowany z góry na dół (np. leczenie astmy): { "etapy": [{ "tytul", "stopnie": [{ "nazwa", "wiersze": [] }] }],
// "przejscie": { "w_dol", "w_gore" } } – etap obejmuje swoje stopnie, między stopniami strzałki w obie strony
R.cheatStages = function (c) {
  var t = function (s) { return R.mdInline(s || '').replace(/\n/g, '<br>'); };
  var p = c.przejscie || {};
  var arrows = '<div class="stage-move"><span><span class="stage-arrow" aria-hidden="true">↓</span> ' + t(p.w_dol) + '</span>' +
    '<span><span class="stage-arrow" aria-hidden="true">↑</span> ' + t(p.w_gore) + '</span></div>';
  return '<div class="stages">' + c.etapy.map(function (e) {
    return '<section class="stage-group"><h4 class="stage-group-title">' + t(e.tytul) + '</h4><div class="stage-steps">' +
      e.stopnie.map(function (s) {
        return '<div class="stage-step"><div class="stage-name">' + t(s.nazwa) + '</div>' +
          s.wiersze.map(function (w) {   // wiersz: tekst albo { "tekst", "odnosnik" } – odnośnik osobno po prawej
            return w && w.odnosnik ? '<div class="stage-row stage-row-link"><span>' + t(w.tekst) + '</span><span class="stage-link">' + t(w.odnosnik) + '</span></div>'
              : '<div class="stage-row">' + t(w) + '</div>';
          }).join('') + '</div>';
      }).join(arrows) + '</div></section>';
  }).join(arrows) + '</div>';
};
// drabina (np. analgetyczna): { "drabina": [{ "stopien", "tytul", "tekst" }, …], "przejscie": "…" }
// stopnie od lewej do prawej, każdy wyżej od poprzedniego; między nimi strzałka z opisem przejścia
R.cheatLadder = function (c) {
  var n = c.drabina.length;
  return '<div class="ladder" style="--steps:' + n + '">' + c.drabina.map(function (st, k) {
    var step = '<div class="ladder-step" style="--k:' + k + '">' +
      '<div class="ladder-num">' + esc(st.stopien || String(k + 1)) + '</div>' +
      '<div class="ladder-title">' + R.mdInline(st.tytul || '') + '</div>' +
      (st.tekst ? '<div class="ladder-text">' + R.mdInline(st.tekst) + '</div>' : '') + '</div>';
    var arrow = k < n - 1 ? '<div class="ladder-arrow" style="--k:' + k + '"><span class="ladder-arrow-icon" aria-hidden="true">→</span>' +
      (c.przejscie ? '<span class="ladder-arrow-label">' + R.mdInline(c.przejscie) + '</span>' : '') + '</div>' : '';
    return step + arrow;
  }).join('') + '</div>';
};
// panel obok tabeli (jak scalona kolumna po prawej): { "tytul", "opis", "elementy": [ … ] }
R.cheatSide = function (p) {
  return '<aside class="cheat-side">' + (p.tytul ? '<div class="cheat-side-title">' + R.mdInline(p.tytul) + '</div>' : '') +
    (p.opis ? '<div class="cheat-side-desc">' + R.mdInline(p.opis) + '</div>' : '') +
    '<ul class="cheat-side-grid">' + (p.elementy || []).map(function (e) { return '<li>' + R.mdInline(e) + '</li>'; }).join('') + '</ul></aside>';
};
// nagłówek ściągi: jeden wiersz z „kolumny” albo dwa, gdy jest „grupyKolumn”:
// [{ "tekst": "", "span": 1 }, { "tekst": "Kaszel suchy", "span": 5 }, …] – grupa z pustym tekstem
// bierze nagłówek z „kolumny” na wysokość obu wierszy (rowspan), pozostałe łączą kolumny (colspan)
R.cheatHead = function (c) {
  var th = function (k, attrs) { return '<th' + (attrs || '') + '>' + esc(k).replace(/\n/g, '<br>') + '</th>'; };
  if (!c.grupyKolumn) return '<thead><tr>' + c.kolumny.map(function (k) { return th(k); }).join('') + '</tr></thead>';
  var top = '', mid = '', sub = '', col = 0, nad = 0;
  c.grupyKolumn.forEach(function (g, gi) {
    var span = g.span || 1, start = gi ? ' cheat-grp-start' : '';
    if (!g.tekst) {
      for (var j = 0; j < span; j++) top += th(c.kolumny[col + j], ' rowspan="' + (c.nadNaglowek ? 3 : 2) + '" class="' + (col + j === 0 ? 'sticky' : '') + (j ? '' : start) + '"');
    } else {
      var grp = th(g.tekst, ' colspan="' + span + '" class="cheat-grp' + start + '"');
      if (c.nadNaglowek) { mid += grp; nad += span; } else top += grp;
      for (var k = 0; k < span; k++) sub += th(c.kolumny[col + k], k ? '' : ' class="' + start.trim() + '"');
    }
    col += span;
  });
  if (c.nadNaglowek) top += th(c.nadNaglowek, ' colspan="' + nad + '" class="cheat-grp cheat-grp-start"');
  return '<thead class="cheat-head2"><tr>' + top + '</tr>' + (mid ? '<tr>' + mid + '</tr>' : '') + '<tr>' + sub + '</tr></thead>';
};
R.cheatTable = function (c) {
  // indeksy kolumn rozpoczynających grupę (pionowa linia między grupami); pierwsza kolumna przyklejona przy przewijaniu
  var starts = {}, col = 0;
  (c.grupyKolumn || []).forEach(function (g, gi) { if (gi) starts[col] = 1; col += g.span || 1; });
  var grpCls = function (i) { return (starts[i] ? ' cheat-grp-start' : '') + (c.grupyKolumn && i === 0 ? ' sticky' : ''); };
  return '<div class="table-wrap"><table class="tbl cheat' + (c.kolumnyNaglowkowe ? ' cheat-rowheads' : '') + (c.grupyKolumn ? ' cheat-grouped' : '') + (c.paski ? ' cheat-striped' : '') + (c.klasa ? ' ' + esc(c.klasa) : '') + '">' +
    // paski: true – co drugi wiersz z lekkim tłem (długie listy tekstu)
    // szerokosci: opcjonalne szerokości kolumn, np. ["28%", "30%", "42%"]
    (c.szerokosci ? '<colgroup>' + c.szerokosci.map(function (w) { return '<col style="width:' + esc(w) + '">'; }).join('') + '</colgroup>' : '') +
    R.cheatHead(c) + '<tbody>' +
    // kolumnyNaglowkowe: ile pierwszych kolumn to nagłówki wierszy (domyślnie 1; 0 = sama lista bez nagłówków wierszy)
    // zajete: ile jeszcze wierszy każdej kolumny przykrywa scalona komórka z góry – bez tego linie grup trafiają w złe komórki
    (function (zajete) { return c.wiersze.map(function (r) {
      // { "sekcja": "CIĄGŁE" } – wiersz-śródtytuł na całą szerokość
      if (r.sekcja) return '<tr class="cheat-section"><th colspan="' + c.kolumny.length + '">' + R.mdInline(r.sekcja) + '</th></tr>';
      var kol = 0;
      var nh = c.kolumnyNaglowkowe != null ? c.kolumnyNaglowkowe : 1;
      return '<tr>' + r.map(function (v, i) {
        // komórka: tekst albo { "tekst": "…", "dopisek": "…", "info": "dymek po najechaniu", "kolor": "niebieski|zolty|pomaranczowy|rozowy|czerwony|zielony", "wiersze": 2 }
        var txt = v && typeof v === 'object' ? v.tekst : v, info = v && typeof v === 'object' ? v.info : '';
        var cls = v && typeof v === 'object' && v.kolor ? 'c-' + v.kolor : R.cheatClass(String(txt).replace(/\{\{([^|]*)\|[\s\S]*?\}\}/g, '$1'));   // dymki {{tekst|dymek}} nie wpływają na kolor komórki
        var inner = R.mdInline(txt).replace(/\n/g, '<br>') + (info ? ' <span class="info-dot">ⓘ</span>' : '');
        // { "lista": ["…", …], "uwaga"?: "…" } – komórka z listą punktowaną (wcięcie przy zawijaniu), pod nią mniejsza uwaga
        if (v && typeof v === 'object' && v.lista) inner = '<ul class="cell-list">' + v.lista.map(function (x) { return '<li>' + R.mdInline(x) + '</li>'; }).join('') + '</ul>' +
          (v.uwaga ? '<div class="cheat-note">' + R.mdInline(v.uwaga) + '</div>' : '');
        // { "tekst": "…", "ikona": "img/….svg" } – piktogram pod tekstem komórki (np. nagłówek wiersza)
        if (v && typeof v === 'object' && v.ikona) inner = inner + '<img class="cell-ico" src="' + esc(v.ikona) + '" alt="">';
        // { "dopisek": "…" } – mniejsza linijka pod wyróżnionym tekstem głównym
        var note = v && typeof v === 'object' ? v.dopisek : '';
        if (note) inner = '<div class="cheat-main">' + inner + '</div><div class="cheat-note">' + R.mdInline(note) + '</div>';
        // dymek: prosty Markdown (### nagłówek, - lista, **pogrubienie**, *kursywa*, pusta linia = odstęp)
        var tip = info ? tipAttr('<div class="cheat-tip">' + R.md(info) + '</div>') + ' style="cursor:help"' : '';
        while (zajete[kol] > 0) zajete[kol++]--;
        var gc = grpCls(kol);
        if (v && typeof v === 'object' && v.wiersze) zajete[kol] = v.wiersze - 1;
        // { "kolumny": n } – komórka scalona w prawo na n kolumn; kolejne komórki w tym wierszu się pomija
        var span = v && typeof v === 'object' && v.kolumny ? Number(v.kolumny) : 1;
        if (span > 1) tip += ' colspan="' + span + '"';
        kol += span;
        // { "wiersze": n } – komórka scalona w dół na n wierszy; w kolejnych wierszach pomija się ją (tylko ostatnie kolumny)
        if (v && typeof v === 'object' && v.wiersze) tip += ' rowspan="' + Number(v.wiersze) + '"';
        return i < nh ? '<th' + (gc ? ' class="' + gc.trim() + '"' : '') + tip + '>' + inner + '</th>' : '<td class="' + (cls + gc).trim() + '"' + tip + '>' + inner + '</td>';
      }).join('') + (function () { while (kol < zajete.length) { if (zajete[kol] > 0) zajete[kol]--; kol++; } return '</tr>'; })();
    }).join(''); })([]) + '</tbody></table></div>';
};

/* ---------- prosty Markdown dla treści wskazań ----------
   **pogrubienie**, *kursywa*, __podkreślenie__, ==wyróżnienie==, ### nagłówek,
   "- " lista, wcięcie (2+ spacje) = podpunkt, pusta linia = odstęp,
   [tekst](#/k/…) – link wewnątrz aplikacji (tylko adresy zaczynające się od „#/”),
   {{tekst|dymek}} – podkreślony kropkami tekst z dymkiem po najechaniu (zamiast przypisu);
   dymek to pełny Markdown (lista „- ”, pogrubienie, \n) i może zawierać własne {{…|…}} (dymek w dymku) */
R.mdTips = function (s, tips) {
  var out = '', i = 0;
  while (i < s.length) {
    var a = s.indexOf('{{', i);
    if (a < 0) { out += s.slice(i); break; }
    // dopasuj zamykające }} z uwzględnieniem zagnieżdżeń; podział na tekst|dymek przy pierwszym | na poziomie 1
    var d = 0, j = a, bar = -1, end = -1;
    while (j < s.length) {
      if (s.substr(j, 2) === '{{') { d++; j += 2; continue; }
      if (s.substr(j, 2) === '}}') { d--; if (!d) { end = j; break; } j += 2; continue; }
      if (s[j] === '|' && d === 1 && bar < 0) bar = j;
      j++;
    }
    if (end < 0 || bar < 0) { out += s.slice(i, a + 2); i = a + 2; continue; }
    tips.push('<span class="md-tip"' + tipAttr('<div class="cheat-tip">' + R.md(s.slice(bar + 1, end)) + '</div>') + '>' + R.mdInline(s.slice(a + 2, bar)) + '</span>');
    out += s.slice(i, a) + '\u0000' + (tips.length - 1) + '\u0000';
    i = end + 2;
  }
  return out;
};
R.mdInline = function (s) {
  var tips = [];
  s = R.mdTips(String(s == null ? '' : s), tips);
  return esc(s)
    .replace(/\[([^\]]+)\]\((#\/[\w\/.?=&;,-]*)\)/g, '<a class="md-link" href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/__(.+?)__/g, '<u>$1</u>')   // __podkreślenie__ (przed _kursywą_)
    .replace(/\^([^^\n]+)\^/g, '<sup>$1</sup>')   // ^indeks górny^
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/(^|[^_\w])_(?!\s)(.+?)_(?!\w)/g, '$1<i>$2</i>')
    .replace(/\u0000(\d+)\u0000/g, function (m, n) { return tips[n]; });
};
R.mdLine = function (line) {
  var m = line.match(/^(\s*)([-–•*])\s+(.*)$/);
  if (m) return { type: 'li', lvl: m[1].length >= 2 ? 2 : 1, text: m[3] };
  m = line.match(/^\s*#{1,6}\s+(.*)$/);
  if (m) return { type: 'h', text: m[1] };
  return { type: line.trim() ? 'p' : 'blank', text: line.trim() };
};
R.md = function (text) {
  var out = '', open = 0;
  function close(to) { while (open > to) { out += '</ul>'; open--; } }
  String(text || '').split('\n').forEach(function (line) {
    var l = R.mdLine(line);
    if (l.type === 'li') {
      if (open < l.lvl) { while (open < l.lvl) { out += '<ul>'; open++; } } else close(l.lvl);
      out += '<li>' + R.mdInline(l.text) + '</li>';
      return;
    }
    close(0);
    if (l.type === 'h') out += '<div class="md-h">' + R.mdInline(l.text) + '</div>';
    else if (l.type === 'p') out += '<div>' + R.mdInline(l.text) + '</div>';
    else out += '<div class="md-gap"></div>';
  });
  close(0);
  return '<div class="md">' + out + '</div>';
};
/** tekst bez znaczników – do skróconych podglądów */
R.mdPlain = function (text) {
  return String(text || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/==(.+?)==/g, '$1')
    .replace(/(^|\s)[*_](\S.*?)[*_](?=\s|$|[.,;:])/g, '$1$2').replace(/^\s*#{1,6}\s+/gm, '');
};

/* ---------- checklista kryteriów ---------- */
R.checklist = function (text) { return K.render(text, { inline: R.mdInline }); };
/** tekst wskazania jako zwykły markdown (bez pól checklisty): podpowiedzi, listy leków */
R.wskMd = function (text) { return K.view(text, { inline: R.mdInline }); };

/* ---------- szczegóły leku (szuflada) ---------- */
/* dawkowanie substancji w szufladzie: te same odcinki co w pasku karty substancji, jeden pod drugim, z uwagą do dawkowania */
R.drawerDose = function (s) {
  if (!s.dawkowanie) return '';
  var segs = R.parseDose(s.dawkowanie);
  if (!segs.length) return '';
  return '<dt>Dawkowanie</dt><dd><div class="dd-dose">' + segs.map(function (g) {
    return '<div class="seg">' + (g.label ? '<span class="l">' + esc(g.label) + '</span>' : '') +
      g.lines.map(function (ln) { return '<span class="d">' + R.doseText(ln) + '</span>'; }).join('') + '</div>';
  }).join('') + '</div>' +
    (s.dawkowanieUwaga ? '<div class="small muted" style="margin-top:4px">' + R.md(s.dawkowanieUwaga) + '</div>' : '') + '</dd>';
};
R.drugDetail = function (e) {
  var l = e.l, p = DB.prodById[l.producent];
  var c = p ? DB.country(p.kraj) : null;
  var si = DB.seniorInfo(l);
  var h = '<button class="icon-btn close" data-act="close-drawer" aria-label="Zamknij">' + icn('close') + '</button>' +
    '<div class="crumbs"><a href="#/k/' + e.kat.id + '">' + esc(e.kat.nazwa) + '</a> › <a href="#/k/' + e.kat.id + '/' + e.g.id + '">' + esc(e.g.nazwa) + '</a></div>' +
    '<h2>' + esc(l.nazwa) + (l.wariant ? ' <span class="muted">' + esc(l.wariant) + '</span>' : '') + '</h2>' +
    '<div class="chips" style="margin-top:8px">' +
    '<button class="btn btn-sm edit-only" data-act="edit-lek" data-uid="' + esc(e.uid) + '">' + icn('edit') + 'Edytuj</button>' +
    '<button class="btn btn-sm btn-danger edit-only" data-act="del-lek" data-uid="' + esc(e.uid) + '">Usuń</button></div>' +
    '<dl class="dl">' +
    '<dt>Substancja</dt><dd><a href="#/k/' + e.kat.id + '/' + e.g.id + '/' + e.s.id + '" data-act="close-drawer">' + esc(e.s.nazwa) + '</a>' +
    '</dd>' + R.drawerDose(e.s) +
    '<dt>Producent</dt><dd>' + (p ? '<a href="#/producent/' + p.id + '" data-act="close-drawer">' + esc(p.nazwa) + '</a>\u00a0| ' + DB.flag(p.kraj) + esc(c.nazwa) : esc(l.producent)) +
    (p ? R.ueTag(p.kraj) : '') + '</dd>';
  if (l.sd) h += '<dt>Rodzaj produktu</dt><dd>' + R.otcBadge(l) + ' <span class="small muted">suplement diety</span></dd>';
  else if (l.rpw) h += '<dt>Wydawanie</dt><dd>' + R.otcBadge(l) + ' <span class="small muted">na receptę „Rpw.”</span></dd>';
  else if (l.otc) h += '<dt>Wydawanie</dt><dd>' + R.otcBadge(l) + ' <span class="small muted">bez recepty</span></dd>';
  if (e.g.typ === 'szczepionki') h += '<dt>Schemat szczepienia</dt><dd>' + R.schedule(l) + '</dd>';
  else if ((l.dawki || []).length) h += '<dt>Dawki / postacie</dt><dd>' + R.doses(l) + '</dd>';
  if (e.s.nerki) h += '<dt>Nerki</dt><dd>' + R.kidney(e.s) + (e.s.nerki.opis ? '<div class="small pre" style="white-space:pre-line;margin-top:4px">' + esc(e.s.nerki.opis) + '</div>' : '') + '</dd>';
  if (l.rodzaj) h += '<dt>Rodzaj</dt><dd>' + esc(l.rodzaj) + '</dd>';
  if (l.wskazaniaKliniczne) h += '<dt>Dla kogo</dt><dd class="pre" style="white-space:pre-line">' + esc(l.wskazaniaKliniczne) + '</dd>';
  h += '<dt>Cena</dt><dd>' + (esc(DB.priceText(l.cena)) || '<span class="muted">—</span>') + '</dd>';
  h += '<dt>65+ (S)</dt><dd>' + (si.typ === 'none' ? '<span class="muted">nie przysługuje</span>' : R.senior(e) + ' <span class="small muted">' + (si.typ === 'full' ? 'we wszystkich wskazaniach refundacyjnych' : 'tylko w części wskazań') + '</span>') + '</dd>';
  if (l.uwagi) h += '<dt>Uwagi</dt><dd style="white-space:pre-line">' + esc(l.uwagi) + '</dd>';
  var ch = R.chplInfo(e);
  if (ch.url || ch.tekst) h += '<dt>ChPL</dt><dd>' + (ch.url ? '<a href="' + esc(ch.url) + '" target="_blank" rel="noopener">Otwórz ChPL&nbsp;↗</a>' : '') +
    (ch.tekst ? '<details class="chpl-more"><summary>' + esc(ch.tytul || 'Wskazania z ChPL') + '</summary><div class="small chpl-full">' + R.md(R.chplNest(ch.tekst, ch.proza)) + '</div></details>'
      : ch.tytul ? '<div style="margin-top:4px"><b>' + esc(ch.tytul) + '</b></div>' : '') + '</dd>';
  h += '</dl><h3 style="margin:8px 0">Refundacja</h3>';
  if (!DB.isRefunded(l)) h += '<div class="rf-block"><div class="head">' + R.levelBadge('100%', NOREF_TIP) + '<span class="muted">pełna odpłatność</span></div></div>';
  (l.refundacja || []).forEach(function (r) {
    (r.wskazania || []).forEach(function (n) {
      var w = DB.wskOf(e.g, n), s = DB.seniorFor(l, n);
      h += '<div class="rf-block"><div class="head">' + R.levelBadge(r.poziom) + R.wskNo(n) + '<b>' + esc(w ? w.etykieta : '?') + '</b>' +
        (s ? '<span class="badge s-full">S</span>' : (si.typ !== 'none' ? '<span class="no-s">bez S</span>' : '')) +
        '<button class="btn btn-sm" style="margin-left:auto" data-act="wsk-open" data-kat="' + e.kat.id + '" data-g="' + e.g.id + '" data-nr="' + n + '">Checklista</button></div>' +
        (w ? '<div class="txt">' + R.wskMd(w.tekst) + '</div>' : '') + R.chplNote(w) + '</div>';
    });
  });
  // zamienniki
  var alts = DB.sortLeki(DB.entriesOfSubst(e.kat.id, e.g.id, e.s.id).filter(function (x) { return x.uid !== e.uid; }), 'pl');
  if (alts.length) {
    var myNrs = DB.refundNrs(l);
    // najlepszy = pokrywa najwięcej wskazań tego leku (remis → wyższy w sortowaniu domyślnym)
    var best = null, bestCov = -1;
    alts.forEach(function (x) {
      var cov = myNrs.filter(function (n) { return DB.levelFor(x.l, n); }).length;
      if (myNrs.length && !cov) return;
      if (cov > bestCov) { best = x; bestCov = cov; }
    });
    h += '<h3 style="margin:18px 0 8px">Zamienniki (' + esc(e.s.nazwa) + ')</h3><div class="alt-list">' + alts.map(function (x) {
      return '<div class="alt' + R.plCls(x.l) + (x === best ? ' best' : '') + '" data-uid="' + esc(x.uid) + '"><div class="grow"><b tabindex="0" role="button">' + esc(x.l.nazwa) + '</b>' +
        (x.l.wariant ? ' <span class="muted small">' + esc(x.l.wariant) + '</span>' : '') +
        (x === best ? ' <span class="badge k-nie">najlepszy zamiennik</span>' : '') +
        '<div class="small">' + R.prod(x.l.producent, true) + '</div></div>' +
        (DB.bestLevel(x.l) ? R.levelBadge(DB.bestLevel(x.l)) : R.levelBadge('100%', NOREF_TIP)) + ' ' + R.senior(x) +
        '<span class="small nowrap">' + esc(DB.priceText(x.l.cena)) + '</span></div>';
    }).join('') + '</div>';
  }
  var mono = !e.s.sklad ? (DB.combosBySkladnik[e.s.id] || []) : [];
  if (mono.length) {
    h += '<h3 style="margin:18px 0 8px">Preparaty złożone z tą substancją</h3><div class="chips">' + mono.map(function (c) {
      return '<a class="chip" data-act="close-drawer" href="#/k/' + c.kat.id + '/' + c.g.id + '/' + c.s.id + '">' + esc(R.comboRest(c.s, e.s.id)) + '</a>';
    }).join('') + '</div>';
  }
  return h;
};

/* ---------- modal wskazania ---------- */
R.wskModal = function (kat, g, nr) {
  var w = DB.wskOf(g, nr);
  if (!w) return '<h2>Brak wskazania</h2><div class="modal-actions"><button class="btn" data-act="close-modal">Zamknij</button></div>';
  var entries = DB.sortLeki(DB.lekiGrupy(g).filter(function (e) { return DB.levelFor(e.l, nr); }), 'pl');
  return '<div class="wsk-top"><div class="grow"><div class="crumbs">' + esc(kat.nazwa) + ' › ' + esc(g.nazwa) + '</div>' +
    '<h2 class="wsk-head">' + R.wskNo(w.nr) + '<span>' + esc(w.etykieta) + '</span></h2></div>' +
    '<button type="button" class="icon-btn modal-x" data-act="close-modal" aria-label="Zamknij">' + icn('close') + '</button></div>' +
    ((w.tagi || []).length ? '<div class="tagchips">' + w.tagi.map(function (t) { return '<span class="tagchip">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
    '<h3 style="margin:14px 0 4px">Kryteria <span class="muted small">(zaznaczenia nie są zapisywane)</span></h3>' +
    R.checklist(w.tekst) +
    R.chplNote(w) +
    '<h3 style="margin:14px 0 6px">Leki refundowane w tym wskazaniu (' + entries.length + ')</h3>' +
    '<div class="alt-list">' + entries.map(function (x) {
      var s = DB.seniorFor(x.l, nr);
      return '<div class="alt' + R.plCls(x.l) + '" data-uid="' + esc(x.uid) + '"><div class="grow"><b tabindex="0" role="button">' + esc(x.l.nazwa) + '</b> <span class="muted small">' + esc(x.s.nazwa) + '</span>' +
        '<div class="small">' + R.prod(x.l.producent, true) + '</div></div>' + R.levelBadge(DB.levelFor(x.l, nr)) +
        (s ? ' <span class="badge s-full">S</span>' : (DB.seniorInfo(x.l).typ !== 'none' ? ' <span class="no-s">bez S</span>' : '')) + '</div>';
    }).join('') + '</div>' +
    '<div class="modal-actions"><button class="btn left" data-act="ck-reset">Wyczyść zaznaczenia</button>' +
    '<a class="btn" href="#/k/' + kat.id + '/' + g.id + '?wsk=' + nr + '" data-act="close-modal">Pokaż w grupie</a>' +
    '<button class="btn btn-primary" data-act="close-modal">Zamknij</button></div>';
};
