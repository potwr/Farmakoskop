/* =========================================================
   data.js – wczytywanie bazy, indeksy, logika domenowa
   ========================================================= */
/* global $ */
var DB = {
  kategorie: [],      // data/kategorie.json
  kraje: {},          // data/kraje.json
  producenci: [],     // data/producenci.json
  ustawienia: {},     // data/ustawienia.json
  icd: { grupy: [] }, // data/icd10.json – ściąga kodów ICD-10
  wyroby: { grupy: [], wyroby: [] }, // data/wyroby-medyczne.json – wykaz wyrobów medycznych na zlecenie
  ogolne: { sciagi: [], narzedzia: [] }, // data/sciagi-ogolne.json – ściągi i narzędzia niezwiązane z kategorią leków
  kat: {},            // id kategorii -> zawartość pliku kategorii
  original: {},       // plik -> tekst JSON z dysku (do wykrywania zmian)
  dirty: {},          // plik -> true (zmienione w trybie edycji)
  // indeksy (DB.reindex)
  prodById: {}, leki: [], lekByUid: {}, subst: [], combosBySkladnik: {}, monoBySlug: {}, searchIndex: []
};

var DRAFT_KEY = 'farmakologia.szkice'; // przy bazie zapowiedzianej dostaje końcówkę z nazwą katalogu (DB.wybierzBaze)
var BAZA_KEY = 'farmakologia.baza';    // sessionStorage: podgląd bazy zapowiedzianej, tylko w tej karcie
var RECENT_KEY = 'farmakologia.ostatnie';
var CHEAT_KEY = 'farmakologia.sciagi-otwarte'; // { idKategorii: [tytuły rozwiniętych ściąg] }
var RECENT_MAX = 8;
var OGOLNE_ID = 'ogolne'; // klucz ściąg ogólnych (spis ściąg, CHEAT_KEY)

/* ---------- narzędzia ---------- */
function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function norm(s) {
  return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFKD').replace(/[̀-ͯ]/g, '');
}
function slugify(s) {
  return norm(s).replace(/β/g, 'b').replace(/α/g, 'a').replace(/\+/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function store(key, val) {
  try {
    if (val === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
  } catch (e) { /* brak dostępu do localStorage – działamy bez */ }
}
function load(key, def) {
  try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
}
/* klucz materiału dla pacjentów w linkach (?material=): stałe "id" z danych, bez niego pozycja na liście */
function matKey(m, i) { return m && m.id ? String(m.id) : String(i); }
/* czy ?material= wskazuje ten materiał – po id albo po pozycji (starsze linki); prefix np. „antybiotyki-” w spisie */
function matMatch(q, m, i, prefix) { prefix = prefix || ''; return q != null && (q === prefix + matKey(m, i) || q === prefix + i); }
function uniq(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }); }

/* odmiana liczebników: plural(5, 'lek') → „5 leków” */
var PLURALS = {
  lek: ['lek', 'leki', 'leków'],
  substancja: ['substancja', 'substancje', 'substancji'],
  grupa: ['grupa', 'grupy', 'grup'],
  producent: ['producent', 'producenci', 'producentów'],
  wskazanie: ['wskazanie', 'wskazania', 'wskazań'],
  polaczenie: ['połączenie', 'połączenia', 'połączeń'],
  preparat: ['preparat', 'preparaty', 'preparatów'],
  plik: ['plik', 'pliki', 'plików'],
  kod: ['kod', 'kody', 'kodów'],
  wiersz: ['wiersz', 'wiersze', 'wierszy'],
  stopien: ['stopień', 'stopnie', 'stopni'],
  sciaga: ['ściąga', 'ściągi', 'ściąg'],
  material: ['materiał', 'materiały', 'materiałów'],
  narzedzie: ['narzędzie', 'narzędzia', 'narzędzi'],
  kategoria: ['kategoria', 'kategorie', 'kategorii'],
  sekcja: ['sekcja', 'sekcje', 'sekcji'],
  skladnik: ['składnik', 'składniki', 'składników'],
  pozycja: ['pozycja', 'pozycje', 'pozycji']
};
function plural(n, word) {
  var f = PLURALS[word] || [word, word, word];
  var d = n % 10, dd = n % 100;
  var form = n === 1 ? f[0] : (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) ? f[1] : f[2];
  return n + ' ' + form;
}
/* skrót klawiszowy wg systemu: „Ctrl + K” albo „⌘K” na Macu */
var IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
var KBD_SEARCH = IS_MAC ? '⌘K' : 'Ctrl + K';

/* ---------- wczytywanie ---------- */
DB.fileOfKat = function (katId) { return katId + '.json'; };

/* ---------- wybór bazy ----------
   data/ – baza obowiązująca. data/ustawienia.json może mieć „zapowiedz”: { katalog: "data-2027-01", od: "2027-01-01", etykieta, obwieszczenie }.
   Katalog zapowiedzi zawiera tylko pliki, które różnią się od data/; ich nazwy wymienia „pliki” (reszta jest brana z data/).
   Zapowiedź staje się bazą z dniem „od” (czas lokalny) albo w podglądzie: ?baza=<katalog bez „data-”>, zapamiętane w tej karcie; ?baza=biezaca wraca. */
DB.dir = 'data';
DB.zapowiedz = null;   // wpis „zapowiedz” z data/ustawienia.json
DB.podglad = false;    // true: oglądamy zapowiedź przed datą wejścia w życie
DB.zapowiedzAktywna = function (z) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(z && z.od || '');
  return !!m && Date.now() >= new Date(+m[1], +m[2] - 1, +m[3]).getTime();
};
DB.wybierzBaze = function () {
  return $.ajax({ url: 'data/ustawienia.json', dataType: 'json', cache: false }).then(function (u) {
    var z = u && u.zapowiedz;
    if (!z || !/^data-[\w-]+$/.test(z.katalog || '')) return;
    DB.zapowiedz = z;
    var id = z.katalog.replace(/^data-/, '');
    var q = /[?&]baza=([^&#]*)/.exec(location.search);
    var arg = q ? decodeURIComponent(q[1]) : null;
    try {
      if (arg === id) sessionStorage.setItem(BAZA_KEY, id);
      else if (arg === 'biezaca') sessionStorage.removeItem(BAZA_KEY);
    } catch (e) { /* brak sessionStorage – podgląd tylko z adresu */ }
    var zapamietane = null;
    try { zapamietane = sessionStorage.getItem(BAZA_KEY); } catch (e) {}
    if (DB.zapowiedzAktywna(z)) DB.dir = z.katalog;
    else if (arg === id || (arg !== 'biezaca' && zapamietane === id)) { DB.dir = z.katalog; DB.podglad = true; }
    if (DB.dir !== 'data') DRAFT_KEY = 'farmakologia.szkice.' + DB.dir;
  }, function () { /* brak ustawień – błąd zgłosi właściwe wczytywanie */ });
};

DB.fetchText = function (file, attempt, dir) {
  attempt = attempt || 1;
  dir = dir || DB.dir;
  if (dir !== 'data' && DB.zapowiedz && DB.zapowiedz.pliki && DB.zapowiedz.pliki.indexOf(file) < 0) dir = 'data';
  return $.ajax({ url: dir + '/' + file, dataType: 'text', cache: false }).then(function (txt) {
    DB.original[file] = txt;
    try { return JSON.parse(txt); } catch (e) {
      return $.Deferred().reject({ file: file, msg: 'błąd składni JSON: ' + e.message });
    }
  }, function (xhr) {
    // przerwane połączenie (status 0) – spróbuj ponownie do 3 razy
    if (!xhr.status && attempt < 3 && location.protocol !== 'file:') {
      var d = $.Deferred();
      setTimeout(function () { DB.fetchText(file, attempt + 1, dir).then(d.resolve, d.reject); }, 300 * attempt);
      return d.promise();
    }
    // plik, którego nie ma w katalogu zapowiedzi, jest taki sam jak w data/
    if (xhr.status === 404 && dir !== 'data') return DB.fetchText(file, 1, 'data');
    return $.Deferred().reject({ file: file, msg: 'nie można pobrać pliku (HTTP ' + (xhr.status || '—') + ' ' + (xhr.statusText || '') + ')' });
  });
};

/* narzędzia kategorii; wpis z "odnosnik" (id innej kategorii) bierze treść z jej wpisu o tym samym id */
DB.narzedzia = function (katId) {
  var d = DB.kat[katId] || {};
  return (d.narzedzia || []).map(function (t) {
    if (!t.odnosnik) return t;
    var src = ((DB.kat[t.odnosnik] || {}).narzedzia || []).filter(function (x) { return x.id === t.id && !x.odnosnik; })[0];
    return src ? $.extend({}, src, { odnosnik: t.odnosnik }) : null;
  }).filter(Boolean);
};

DB.load = function () {
  return DB.wybierzBaze().then(function () { return DB.loadFiles(); });
};
DB.loadFiles = function () {
  return $.when(
    DB.fetchText('kategorie.json'), DB.fetchText('kraje.json'),
    DB.fetchText('producenci.json'), DB.fetchText('ustawienia.json')
  ).then(function (kat, kraje, prod, ust) {
    DB.kategorie = kat; DB.kraje = kraje; DB.producenci = prod; DB.ustawienia = ust;
    var reqs = kat.map(function (k) {
      return DB.fetchText(k.plik).then(function (d) { DB.kat[k.id] = d; });
    });
    // ściąga ICD-10 jest dodatkiem – jej brak nie blokuje aplikacji
    var icdReq = $.Deferred();
    DB.fetchText('icd10.json').then(function (d) { DB.icd = d; icdReq.resolve(); },
      function (err) { console.warn('Ściąga ICD-10 niewczytana', err); icdReq.resolve(); });
    reqs.push(icdReq.promise());
    // wykaz wyrobów medycznych – też opcjonalny
    var wyReq = $.Deferred();
    DB.fetchText('wyroby-medyczne.json').then(function (d) { DB.wyroby = d; wyReq.resolve(); },
      function (err) { console.warn('Wykaz wyrobów medycznych niewczytany', err); wyReq.resolve(); });
    reqs.push(wyReq.promise());
    // wskazania uzdrowiskowe – też opcjonalne
    var uzReq = $.Deferred();
    DB.fetchText('uzdrowiska.json').then(function (d) { DB.uzdrowiska = d; uzReq.resolve(); },
      function (err) { console.warn('Wskazania uzdrowiskowe niewczytane', err); uzReq.resolve(); });
    reqs.push(uzReq.promise());
    // ściągi ogólne (bez kategorii) – też opcjonalne
    var ogReq = $.Deferred();
    DB.fetchText('sciagi-ogolne.json').then(function (d) { DB.ogolne = d; ogReq.resolve(); },
      function (err) { console.warn('Ściągi ogólne niewczytane', err); ogReq.resolve(); });
    reqs.push(ogReq.promise());
    return $.when.apply($, reqs);
  }).then(function () {
    DB.applyDrafts();
    DB.reindex();
  });
};

/* ---------- pliki i szkice (zmiany z trybu edycji) ---------- */
DB.getFile = function (file) {
  if (file === 'producenci.json') return DB.producenci;
  if (file === 'ustawienia.json') return DB.ustawienia;
  if (file === 'kategorie.json') return DB.kategorie;
  if (file === 'icd10.json') return DB.icd;
  if (file === 'sciagi-ogolne.json') return DB.ogolne;
  var k = DB.kategorie.find(function (k) { return k.plik === file; });
  return k ? DB.kat[k.id] : null;
};
DB.setFile = function (file, data) {
  if (file === 'producenci.json') DB.producenci = data;
  else if (file === 'ustawienia.json') DB.ustawienia = data;
  else if (file === 'kategorie.json') DB.kategorie = data;
  else if (file === 'icd10.json') DB.icd = data;
  else if (file === 'sciagi-ogolne.json') DB.ogolne = data;
  else {
    var k = DB.kategorie.find(function (k) { return k.plik === file; });
    if (k) DB.kat[k.id] = data;
  }
};
DB.serialize = function (file) { return JSON.stringify(DB.getFile(file), null, 2) + '\n'; };

DB.applyDrafts = function () {
  var drafts = load(DRAFT_KEY, {});
  Object.keys(drafts).forEach(function (file) {
    var orig = DB.original[file];
    var draftTxt = JSON.stringify(drafts[file]);
    // jeśli plik na dysku ma już tę treść (np. po podmianie) – szkic jest zbędny
    if (orig && JSON.stringify(JSON.parse(orig)) === draftTxt) { delete drafts[file]; return; }
    DB.setFile(file, drafts[file]);
    DB.dirty[file] = true;
  });
  store(DRAFT_KEY, drafts);
};
DB.markDirty = function (file) {
  DB.dirty[file] = true;
  var drafts = load(DRAFT_KEY, {});
  drafts[file] = DB.getFile(file);
  store(DRAFT_KEY, drafts);
  DB.reindex();
  $(document).trigger('db:changed');
};
DB.discardDrafts = function () {
  store(DRAFT_KEY, undefined);
  Object.keys(DB.dirty).forEach(function (file) {
    if (DB.original[file]) DB.setFile(file, JSON.parse(DB.original[file]));
  });
  DB.dirty = {};
  DB.reindex();
  $(document).trigger('db:changed');
};
DB.dirtyFiles = function () { return Object.keys(DB.dirty); };

/* ---------- indeksy ---------- */
DB.reindex = function () {
  DB.prodById = {};
  DB.producenci.forEach(function (p) { DB.prodById[p.id] = p; });
  DB.leki = []; DB.lekByUid = {}; DB.subst = []; DB.combosBySkladnik = {}; DB.monoBySlug = {}; DB._cbTokens = null; DB._cbTrade = null;
  DB.kategorie.forEach(function (k) {
    var data = DB.kat[k.id];
    if (!data) return;
    DB.grupy(k.id).forEach(function (g) {
      (g.substancje || []).forEach(function (s) {
        var se = { kat: k, g: g, s: s, uid: k.id + '|' + g.id + '|' + s.id };
        DB.subst.push(se);
        if (s.sklad && s.sklad.length) {
          s.sklad.forEach(function (c) { (DB.combosBySkladnik[c] = DB.combosBySkladnik[c] || []).push(se); });
        } else if (!s.lekiZ && !DB.monoBySlug[s.id]) {
          DB.monoBySlug[s.id] = se;
        }
        (s.leki || []).forEach(function (l, i) {
          var e = { uid: se.uid + '|' + i, kat: k, g: g, s: s, l: l, idx: i };
          DB.leki.push(e); DB.lekByUid[e.uid] = e;
        });
      });
    });
  });
  DB.buildSearch();
};

/* grupy widoczne w aplikacji; "ukryta": true zostaje w pliku, ale nie ma jej na listach, w wyszukiwarce ani pod adresem */
DB.grupy = function (katId) {
  return ((DB.kat[katId] || {}).grupy || []).filter(function (g) { return !g.ukryta; });
};
DB.groupOf = function (katId, gid) {
  return DB.grupy(katId).find(function (g) { return g.id === gid; }) || null;
};
DB.wskOf = function (g, nr) { return DB.wskazania(g).find(function (w) { return w.nr === nr; }); };

/* ---------- leki złożone: wyszukiwanie po składnikach ---------- */
/* nazwa składnika: z monoterapii, a gdy jej brak – z nazwy połączenia („A + B”) */
DB.skladName = function (slug) {
  var m = DB.monoBySlug[slug];
  if (m) return m.s.nazwa;
  var combos = DB.combosBySkladnik[slug] || [];
  for (var i = 0; i < combos.length; i++) {
    var s = combos[i].s, parts = s.nazwa.split(/\s*\+\s*/);
    if (parts.length === s.sklad.length) return parts[s.sklad.indexOf(slug)];
  }
  var t = slug.replace(/-/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/* wszystkie połączenia (substancje ze składem) */
DB.combos = function () {
  return DB.subst.filter(function (se) { return se.s.sklad && se.s.sklad.length; });
};

/* Wpis w wyszukiwarce leków złożonych: substancja („amlodypina”) albo cała grupa
   monoterapii („g.leki-hipotensyjne.acei”). slugs = substancje, które ten wpis pokrywa. */
DB.comboTokens = function () {
  if (DB._cbTokens) return DB._cbTokens;
  var list = [], seen = {}, combos = DB.combos();
  function searchKey(parts) {
    var n = norm(parts.filter(Boolean).join(' '));
    return n + ' ' + n.replace(/β-?/g, 'beta-') + ' ' + n.replace(/β/g, 'b').replace(/α/g, 'a');
  }
  function nCombos(slugs) {
    return combos.filter(function (se) { return se.s.sklad.some(function (c) { return slugs.indexOf(c) >= 0; }); }).length;
  }
  function slugsOf(id) { var base = id.replace(/-sr$/, ''); return base !== id ? [id, base] : [id]; }
  DB.kategorie.forEach(function (k) {
    if (k.id === 'szczepionki') return;
    DB.grupy(k.id).forEach(function (g) {
      if (g.typ === 'zlozone' || g.typ === 'szczepionki') return;
      var subs = (g.substancje || []).filter(function (s) { return !(s.sklad && s.sklad.length); });
      // grupa z jedną substancją niczego nie dodaje – wystarczy sama substancja
      if (subs.length < 2) return;
      var slugs = uniq([].concat.apply([], subs.map(function (s) { return slugsOf(s.id); })));
      list.push({ key: 'g.' + k.id + '.' + g.id, typ: 'grupa', name: g.skrot || g.nazwa, sub: (g.skrot !== g.nazwa ? g.nazwa + '\u00a0| ' : '') + k.nazwa,
        slugs: slugs, href: '#/k/' + k.id + '/' + g.id, n: nCombos(slugs), search: searchKey([g.skrot, g.nazwa].concat(g.aliasy || [])) });
    });
  });
  DB.subst.forEach(function (se) {
    if (se.kat.id === 'szczepionki' || (se.s.sklad && se.s.sklad.length) || seen[se.s.id]) return;
    seen[se.s.id] = true;
    var slugs = slugsOf(se.s.id);
    list.push({ key: se.s.id, typ: 'substancja', name: se.s.nazwa, sub: (se.g.skrot || se.g.nazwa) + '\u00a0| ' + se.kat.nazwa,
      slugs: slugs, href: '#/k/' + se.kat.id + '/' + se.g.id + '/' + se.s.id, n: nCombos(slugs), search: searchKey([se.s.nazwa, se.s.id]) });
  });
  // składniki występujące tylko w połączeniach (bez monoterapii w bazie)
  Object.keys(DB.combosBySkladnik).forEach(function (c) {
    if (seen[c] || list.some(function (t) { return t.typ === 'substancja' && t.slugs.indexOf(c) >= 0; })) return;
    seen[c] = true;
    var name = DB.skladName(c);
    list.push({ key: c, typ: 'substancja', name: name, sub: 'tylko w połączeniach', slugs: [c], href: null, n: nCombos([c]), search: searchKey([name, c]) });
  });
  DB._cbTokens = list;
  return list;
};
/* token, który pokrywa składnik (substancja o tym slugu, albo jej wersja -sr) */
DB.tokenForSklad = function (c) {
  return DB.tokenOf(c) || DB.comboTokens().find(function (t) { return t.typ === 'substancja' && t.slugs.indexOf(c) >= 0; }) || null;
};
/* Nazwy handlowe w wyszukiwarce leków złożonych: wybranie leku dodaje jego składniki
   (jeden dla monoterapii, dwa–trzy dla preparatu złożonego). Jedna pozycja na parę nazwa + substancja. */
DB.comboTradeNames = function () {
  if (DB._cbTrade) return DB._cbTrade;
  var list = [], seen = {};
  DB.leki.forEach(function (e) {
    if (e.kat.id === 'szczepionki' || !e.l.nazwa) return;
    var id = norm(e.l.nazwa) + '|' + e.s.id;
    if (seen[id]) return;
    seen[id] = true;
    var sklad = e.s.sklad && e.s.sklad.length ? e.s.sklad : [e.s.id];
    var keys = uniq(sklad.map(function (c) { var t = DB.tokenForSklad(c); return t ? t.key : null; }).filter(Boolean));
    if (!keys.length) return;
    list.push({ typ: 'lek', name: e.l.nazwa, subst: e.s.nazwa, sub: e.s.nazwa + '\u00a0| ' + e.kat.nazwa, keys: keys,
      combo: sklad.length > 1, search: norm(e.l.nazwa) });
  });
  DB._cbTrade = list;
  return list;
};
DB.tokenOf = function (key) {
  return DB.comboTokens().find(function (t) { return t.key === key; }) || null;
};
DB.tokensOverlap = function (a, b) {
  return a.slugs.some(function (c) { return b.slugs.indexOf(c) >= 0; });
};
/* przypisanie składników połączenia do wpisów: mask = pokryte wpisy (bity), extras = składniki spoza wpisów */
DB.comboMatch = function (s, tokens) {
  var mask = 0, extras = [];
  s.sklad.forEach(function (c) {
    var i = tokens.findIndex(function (t, j) { return !(mask & (1 << j)) && t.slugs.indexOf(c) >= 0; });
    if (i >= 0) mask |= 1 << i; else extras.push(c);
  });
  return { mask: mask, extras: extras };
};
function bitCount(m) { var n = 0; while (m) { n += m & 1; m >>= 1; } return n; }
/* Plan dla wpisów:
   – exact: połączenia zawierające wszystkie wpisy (mogą mieć dodatkowe składniki);
   – inaczej sets: zestawy preparatów pokrywające każdy wpis dokładnie raz, najmniej preparatów najpierw.
     Kawałek zestawu to { solo: i } (wpis i osobno) albo { kind } (połączenia pokrywające ≥ 2 wpisy). */
DB.comboPlan = function (tokens) {
  var full = (1 << tokens.length) - 1;
  var matched = DB.combos().map(function (se) { return { se: se, m: DB.comboMatch(se.s, tokens) }; });
  var exact = matched.filter(function (x) { return x.m.mask === full; }).map(function (x) { return x.se; });
  if (exact.length) return { exact: exact };
  var kinds = {};
  matched.forEach(function (x) {
    if (bitCount(x.m.mask) < 2) return;
    var key = x.m.mask + (x.m.extras.length ? 'x' : 'c');
    (kinds[key] = kinds[key] || { mask: x.m.mask, extra: !!x.m.extras.length, items: [] }).items.push(x);
  });
  kinds = Object.keys(kinds).map(function (k) { return kinds[k]; });
  var sets = [];
  (function rec(covered, pieces) {
    if (covered === full) { sets.push(pieces); return; }
    var i = 0;
    while (covered & (1 << i)) i++;
    var bit = 1 << i;
    rec(covered | bit, pieces.concat({ solo: i }));
    kinds.forEach(function (k) {
      if ((k.mask & bit) && !(k.mask & covered)) rec(covered | k.mask, pieces.concat({ kind: k }));
    });
  })(0, []);
  sets = sets.map(function (p) {
    // połączenia najpierw, „osobno” na końcu
    p.sort(function (a, b) { return (a.kind ? 0 : 1) - (b.kind ? 0 : 1) || (a.solo || 0) - (b.solo || 0); });
    var solo = p.filter(function (x) { return !x.kind; }).length;
    return { pieces: p, n: p.length, solo: solo, extra: p.some(function (x) { return x.kind && x.kind.extra; }) };
  });
  var withCombo = sets.filter(function (s) { return s.solo < s.n; });
  if (!withCombo.length) return { sets: [], none: true };
  withCombo.sort(function (a, b) { return (a.extra - b.extra) || a.n - b.n || a.solo - b.solo; });
  var clean = withCombo.filter(function (s) { return !s.extra; });
  var pool = clean.length ? clean : withCombo;
  var min = pool[0].n;
  var best = pool.filter(function (s) { return s.n === min; });
  var rest = withCombo.filter(function (s) { return best.indexOf(s) < 0; });
  return { best: best, rest: rest };
};

/* ---------- kraje i preferencje ---------- */
DB.country = function (code) { return DB.kraje[code] || { nazwa: code || '?', flaga: '🏳️', ue: false }; };
// płaska flaga SVG (img/flagi/xx.svg) – używana wszędzie, także w wyborze kraju w edytorze (pole `flaga` w kraje.json nieużywane w UI)
DB.flag = function (code) {
  if (!code || !DB.kraje[code]) return '<span class="flag flag-none" aria-hidden="true"></span>';
  return '<img class="flag" src="img/flagi/' + code.toLowerCase() + '.svg" alt="" width="18" height="13" loading="lazy">';
};

/** czy producent jest polski (kraj PL) */
DB.isPolish = function (pid) { var p = DB.prodById[pid]; return !!p && p.kraj === 'PL'; };
DB.prodName = function (pid) { var p = DB.prodById[pid]; return p ? p.nazwa : ''; };

/* ---------- refundacja i S ---------- */
DB.refundNrs = function (l) {
  var out = [];
  (l.refundacja || []).forEach(function (r) { (r.wskazania || []).forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); }); });
  return out.sort(function (a, b) { return a - b; });
};
DB.levelFor = function (l, nr) {
  var r = (l.refundacja || []).find(function (r) { return (r.wskazania || []).indexOf(nr) >= 0; });
  return r ? r.poziom : null;
};
DB.isRefunded = function (l) { return (l.refundacja || []).length > 0; };
/** typ: 'full' | 'partial' | 'none'; tak/nie: numery wskazań */
DB.seniorInfo = function (l) {
  var nrs = DB.refundNrs(l);
  if (!l.senior || (!nrs.length && l.senior !== true)) return { typ: 'none', tak: [], nie: nrs };
  if (l.senior === 'auto' || l.senior === true) return { typ: 'full', tak: nrs, nie: [] };
  var tak = l.senior.filter(function (n) { return nrs.indexOf(n) >= 0; });
  var nie = nrs.filter(function (n) { return l.senior.indexOf(n) < 0; });
  if (!tak.length) return { typ: 'none', tak: [], nie: nrs };
  return { typ: nie.length ? 'partial' : 'full', tak: tak, nie: nie };
};
DB.seniorFor = function (l, nr) { return DB.seniorInfo(l).tak.indexOf(nr) >= 0; };
DB.levelRank = function (lv) { return { 'B': 0, 'R': 1, '30%': 2, '50%': 3, '100%': 4 }[lv] !== undefined ? { 'B': 0, 'R': 1, '30%': 2, '50%': 3, '100%': 4 }[lv] : 5; };
DB.bestLevel = function (l) {
  var best = null;
  (l.refundacja || []).forEach(function (r) { if (best === null || DB.levelRank(r.poziom) < DB.levelRank(best)) best = r.poziom; });
  return best;
};

/* ---------- ceny ---------- */
DB.priceText = function (c) {
  if (c === null || c === undefined || c === '') return '';
  if (typeof c === 'number') return c.toLocaleString('pl-PL') + ' zł';
  if (typeof c === 'object') return c.min.toLocaleString('pl-PL') + '–' + c.max.toLocaleString('pl-PL') + ' zł';
  return String(c);
};
DB.priceValue = function (c) {
  if (typeof c === 'number') return c;
  if (c && typeof c === 'object') return c.min;
  return Infinity;
};
DB.parsePrice = function (txt) {
  txt = String(txt || '').trim();
  if (!txt) return null;
  var nums = (txt.match(/\d+(?:[.,]\d+)?/g) || []).map(function (n) { return parseFloat(n.replace(',', '.')); });
  if (nums.length === 1) return nums[0];
  if (nums.length === 2) return { min: nums[0], max: nums[1] };
  return txt;
};

/* ---------- sortowanie leków ---------- */
DB.SORTS = [
  ['pl', 'Preferuj polskich producentów'],
  ['ref', 'Preferuj refundację'],
  ['nazwa', 'Alfabetycznie wg leku'],
  ['producent', 'Alfabetycznie wg producenta'],
  ['cena', 'Cena rosnąco'],
  ['dostepnosc', 'Najlepiej dostępne']
];
DB.sortLeki = function (entries, mode) {
  var pl = function (a, b) { return a.localeCompare(b, 'pl'); };
  var flag = function (x) { return x ? 0 : 1; };
  var full = function (l) { return DB.seniorInfo(l).typ === 'full' ? 0 : 1; };
  var ref = function (l) { return DB.isRefunded(l) ? 0 : 1; };
  return entries.slice().sort(function (a, b) {
    var la = a.l, lb = b.l, d;
    switch (mode) {
      case 'nazwa': return pl(la.nazwa, lb.nazwa);
      case 'producent':
        d = pl(DB.prodName(la.producent), DB.prodName(lb.producent));
        return d || pl(la.nazwa, lb.nazwa);
      case 'cena':
        d = DB.priceValue(la.cena) - DB.priceValue(lb.cena);
        if (d) return d;
        return pl(la.nazwa, lb.nazwa);
      case 'dostepnosc':
        // brak danych → na końcu
        d = (lb.dostepnosc ? lb.dostepnosc.poziom : -1) - (la.dostepnosc ? la.dostepnosc.poziom : -1);
        return d || pl(la.nazwa, lb.nazwa);
      case 'ref':
        d = DB.levelRank(DB.bestLevel(la)) - DB.levelRank(DB.bestLevel(lb));
        if (d) return d;
        d = full(la) - full(lb);
        return d || pl(la.nazwa, lb.nazwa);
      default: // 'pl'
        d = flag(DB.isPolish(la.producent)) - flag(DB.isPolish(lb.producent));
        if (d) return d;
        d = ref(la) - ref(lb);
        if (d) return d;
        d = full(la) - full(lb);
        return d || pl(la.nazwa, lb.nazwa);
    }
  });
};
/* Dane współdzielone między kategoriami – jedno źródło, dwa miejsca wyświetlania:
   substancja „lekiZ”: „kategoria/grupa/substancja” (preparaty i nerki), grupa „wskazaniaZ”: „kategoria/grupa” (wskazania,
   do których odnosi się refundacja tych preparatów). Wpisy w DB.leki należą tylko do źródła, więc nic się nie dubluje. */
DB.zrodloGrupy = function (ref) {
  var p = String(ref || '').split('/');
  return ((DB.kat[p[0]] || {}).grupy || []).find(function (g) { return g.id === p[1]; }) || null;
};
DB.zrodlo = function (s) {
  if (!s.lekiZ) return s;
  var g = DB.zrodloGrupy(s.lekiZ), id = s.lekiZ.split('/')[2];
  return (g && g.substancje.find(function (x) { return x.id === id; })) || s;
};
DB.wskazania = function (g) {
  var z = g.wskazaniaZ && DB.zrodloGrupy(g.wskazaniaZ);
  return z ? (z.wskazania || []).concat(g.wskazania || []) : g.wskazania || [];
};
/* preparaty widoczne w grupie: własne i pożyczone */
DB.lekiGrupy = function (g) {
  var obce = (g.substancje || []).filter(function (s) { return s.lekiZ; }).map(DB.zrodlo);
  return DB.leki.filter(function (e) { return e.g === g || obce.indexOf(e.s) >= 0; });
};
/* substancje z preparatami przed pustymi (kolejność wewnątrz obu części bez zmian) */
DB.substOrder = function (g) {
  var all = g.substancje || [];
  var ma = function (s) { return (DB.zrodlo(s).leki || []).length; };
  return all.filter(ma).concat(all.filter(function (s) { return !ma(s); }));
};
DB.entriesOfSubst = function (katId, gid, sid) {
  var g = DB.groupOf(katId, gid), s = g && (g.substancje || []).find(function (x) { return x.id === sid; });
  if (s && s.lekiZ) { var z = DB.zrodlo(s); return DB.leki.filter(function (e) { return e.s === z; }); }
  return DB.leki.filter(function (e) { return e.kat.id === katId && e.g.id === gid && e.s.id === sid; });
};

/* ---------- tagi rozpoznań ---------- */
DB.allTags = function () {
  var tags = (DB.ustawienia.tagi || []).slice();
  DB.kategorie.forEach(function (k) {
    DB.grupy(k.id).forEach(function (g) {
      (g.wskazania || []).forEach(function (w) { (w.tagi || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
    });
  });
  return tags;
};
/* skrót tagu (np. „Nadciśnienie tętnicze” → „NT”) – do wyszukiwania i podpowiedzi */
DB.tagAlias = function (t) { return ((DB.ustawienia.tagiSkroty || {})[t]) || ''; };
DB.tagKey = function (t) { return t + ' ' + DB.tagAlias(t); };
DB.tagCounts = function () {
  var c = {};
  DB.kategorie.forEach(function (k) {
    DB.grupy(k.id).forEach(function (g) {
      (g.wskazania || []).forEach(function (w) { (w.tagi || []).forEach(function (t) { c[t] = (c[t] || 0) + 1; }); });
    });
  });
  return c;
};

/* ---------- klucz leku (stabilny po edycji) – używany przez „ostatnio otwierane" ---------- */
DB.lekKey = function (e) {
  var k = e.kat.id + '|' + e.g.id + '|' + e.s.id + '|' + e.l.nazwa + '|' + (e.l.wariant || '');
  /* ten sam lek rozdzielony na dawki (bez wariantu) – rozróżniamy po dawkach */
  var twins = (e.s.leki || []).filter(function (x) { return x.nazwa === e.l.nazwa && (x.wariant || '') === (e.l.wariant || ''); });
  return twins.length > 1 ? k + '|' + (e.l.dawki || []).join(',') : k;
};
store('farmakologia.ulubione', undefined); // sprzątanie po usuniętej funkcji „Ulubione"

/* ---------- ostatnio otwierane (strona startowa) ----------
   Zapis: lek jako klucz leku (stabilny po edycji), reszta jako href z indeksu wyszukiwarki.
   Przy odczycie pozycje są dopasowywane do aktualnego indeksu – usunięte z bazy po prostu znikają. */
DB.recentRaw = function () { return load(RECENT_KEY, []); };
DB.addRecent = function (it) {
  var id;
  if (it.uid) { var e = DB.lekByUid[it.uid]; if (!e) return; id = 'lek:' + DB.lekKey(e); }
  else if (it.href) id = it.href;
  else return;
  var list = DB.recentRaw().filter(function (x) { return x !== id; });
  list.unshift(id);
  store(RECENT_KEY, list.slice(0, RECENT_MAX));
};
DB.clearRecent = function () { store(RECENT_KEY, undefined); };
DB.recent = function () {
  return DB.recentRaw().map(function (id) {
    if (id.indexOf('lek:') === 0) {
      var e = DB.leki.find(function (x) { return 'lek:' + DB.lekKey(x) === id; });
      return e && DB.searchIndex.find(function (it) { return it.uid === e.uid; });
    }
    return DB.searchIndex.find(function (it) { return it.href === id; });
  }).filter(Boolean);
};

/* ---------- wyszukiwarka ---------- */
DB.buildSearch = function () {
  var idx = [];
  DB.subst.forEach(function (se) {
    idx.push({ type: 'Substancja', label: se.s.nazwa, sub: se.kat.nazwa + ' › ' + se.g.nazwa,
      key: norm(se.s.nazwa + ' ' + (se.s.sklad || []).join(' ')), href: '#/k/' + se.kat.id + '/' + se.g.id + '/' + se.s.id, subst: se.s, rank: se.s.sklad ? 2 : 0 });
  });
  DB.leki.forEach(function (e) {
    var p = DB.prodById[e.l.producent];
    idx.push({ type: 'Lek', label: e.l.nazwa + (e.l.wariant ? ' (' + e.l.wariant + ')' : ''),
      sub: e.s.nazwa + '\u00a0| ' + (p ? p.nazwa : '?'), key: norm(e.l.nazwa), uid: e.uid, rank: 1,
      href: '#/k/' + e.kat.id + '/' + e.g.id + '/' + e.s.id + '?lek=' + e.idx });
  });
  DB.producenci.forEach(function (p) {
    idx.push({ type: 'Producent', label: p.nazwa, sub: DB.country(p.kraj).nazwa, kraj: p.kraj,
      key: norm(p.nazwa), href: '#/producent/' + p.id, rank: 2 });
  });
  (DB.ogolne.sciagi || []).forEach(function (c, i) {
    if (!c.tytul) return;
    idx.push({ type: 'Ściąga', label: c.tytul, sub: 'Inne', key: norm(c.tytul + ' sciaga tabela'),
      href: '#/sciagi?sciaga=' + OGOLNE_ID + '-' + i, rank: 2 });
  });
  (DB.ogolne.materialy || []).forEach(function (m, i) {
    if (!m.tytul) return;
    idx.push({ type: 'Materiał', label: m.tytul, sub: 'Pozostałe', key: norm(m.tytul + ' material dla pacjenta wydruk'),
      href: '#/materialy?material=' + OGOLNE_ID + '-' + matKey(m, i), rank: 2 });
  });
  (DB.ogolne.narzedzia || []).forEach(function (t) {
    if (!t.tytul) return;
    idx.push({ type: 'Narzędzie', label: t.tytul, sub: 'Inne', key: norm(t.tytul + ' ' + (t.opis || '') + ' narzedzie kalkulator'),
      href: '#/narzedzia?narzedzie=' + encodeURIComponent(t.id), rank: 2 });
  });
  DB.kategorie.forEach(function (k) {
    // ściągi (tabele) – wyszukiwalne po tytule
    ((DB.kat[k.id] || {}).sciagi || []).forEach(function (c, i) {
      if (!c.tytul) return;
      // "szukaj": hasła, po których ściąga ma być znajdowana i stać na górze wyników (np. rodzaje insulin)
      idx.push({ type: 'Ściąga', label: c.tytul, sub: k.nazwa, key: norm([c.tytul, 'sciaga tabela'].concat(c.szukaj || []).join(' ')),
        hasla: (c.szukaj || []).map(norm), href: '#/k/' + k.id + '?tab=sciagi&sciaga=' + i, rank: 2 });
    });
    ((DB.kat[k.id] || {}).materialy || []).forEach(function (m, i) {
      if (!m.tytul) return;
      // "szukaj": jak w ściągach – hasła, po których materiał ma być znajdowany i stać na górze wyników
      idx.push({ type: 'Materiał', label: m.tytul, sub: k.nazwa, key: norm([m.tytul, 'material dla pacjenta wydruk'].concat(m.szukaj || []).join(' ')),
        hasla: (m.szukaj || []).map(norm), href: '#/k/' + k.id + '?tab=materialy&material=' + matKey(m, i), rank: 2 });
    });
    // narzędzie z odnośnikiem (ta sama karta w kilku kategoriach) – jeden wpis, przy kategorii-właścicielu
    ((DB.kat[k.id] || {}).narzedzia || []).forEach(function (t) {
      if (!t.tytul || t.odnosnik) return;
      var also = DB.kategorie.filter(function (x) {
        return ((DB.kat[x.id] || {}).narzedzia || []).some(function (y) { return y.id === t.id && y.odnosnik === k.id; });
      }).map(function (x) { return x.nazwa; });
      idx.push({ type: 'Narzędzie', label: t.tytul, sub: [k.nazwa].concat(also).join(', '), key: norm([t.tytul, t.opis || '', 'narzedzie kalkulator'].concat(t.szukaj || []).join(' ')),
        hasla: (t.szukaj || []).map(norm), href: '#/narzedzia?narzedzie=' + encodeURIComponent(t.id), rank: 2 });
    });
    idx.push({ type: 'Kategoria', label: k.nazwa, sub: '', key: norm(k.nazwa + ' ' + k.skrot), href: '#/k/' + k.id, rank: 3, kat: k.id });
    DB.grupy(k.id).forEach(function (g) {
      idx.push({ type: 'Grupa', label: g.nazwa, sub: k.nazwa, key: norm(g.nazwa + ' ' + g.skrot), href: '#/k/' + k.id + '/' + g.id, rank: 2 });
      (g.wskazania || []).forEach(function (w) {
        idx.push({ type: 'Wskazanie', label: w.etykieta, nr: w.nr, sub: g.skrot + '\u00a0| ' + k.skrot, kat: k.id, tagi: w.tagi || [],
          nazwaKey: norm(w.etykieta + ' ' + (w.tagi || []).map(DB.tagKey).join(' ')),
          key: norm(w.etykieta + ' ' + K.plain(w.tekst) + ' ' + (w.tagi || []).map(DB.tagKey).join(' ')),
          href: '#/k/' + k.id + '/' + g.id + '?wsk=' + w.nr, rank: 4 });
      });
    });
  });
  (DB.icd.grupy || []).forEach(function (g) {
    (g.kody || []).forEach(function (c) {
      idx.push({ type: 'ICD-10', label: c.kod + '\u00a0| ' + c.nazwa, sub: g.nazwa + (c.notatka ? '\u00a0| ' + c.notatka : ''),
        key: norm(c.kod + ' ' + c.kod.replace(/\./g, '') + ' ' + c.nazwa + ' ' + (c.notatka || '') + ' ' + (c.szukaj || '')),
        href: '#/icd?kod=' + encodeURIComponent(c.kod) + '&nazwa=' + encodeURIComponent(c.nazwa), icd: c.kod, rank: 3 });
    });
  });
  // wyroby medyczne: po nazwie i kodzie (z kropkami i bez)
  var wg = {};
  ((DB.wyroby || {}).grupy || []).forEach(function (g) { wg[g.id] = g; });
  ((DB.wyroby || {}).wyroby || []).forEach(function (w) {
    idx.push({ type: 'Wyrób medyczny', label: w.kod + '\u00a0| ' + w.nazwa, sub: 'Wyroby medyczne\u00a0| grupa ' + w.grupa,
      key: norm(w.kod + ' ' + w.kod.replace(/\./g, '') + ' ' + w.nazwa + ' wyrob medyczny zlecenie'),
      href: '#/wyroby?kod=' + encodeURIComponent(w.kod), rank: 3 });
  });
  DB.searchIndex = idx;
  VOCAB = null;
};
var VOCAB = null;
/* słownik słów z nazw (leki, substancje, grupy, producenci…) do podpowiedzi przy literówce */
function vocab() {
  if (VOCAB) return VOCAB;
  var seen = {};
  VOCAB = [];
  DB.searchIndex.forEach(function (it) {
    if (it.type === 'Wskazanie') return;
    String(it.label).toLowerCase().split(/[\s|·,;:()\/+]+/).forEach(function (o) {
      var n = norm(o);
      if (n.length < 4 || seen[n]) return;
      seen[n] = 1;
      var p = phon(n);
      VOCAB.push({ n: n, o: o, p: p, k: skel(p) });
    });
  });
  return VOCAB;
}
/* uproszczona fonetyka polsko-angielska nazw leków: rywaroksaban = rivaroxaban = ryvaroxaban */
function phon(w) {
  return w.replace(/cz/g, '#').replace(/sz/g, '$').replace(/ch/g, 'h').replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'k')
    .replace(/x/g, 'ks').replace(/q/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i').replace(/j/g, 'i').replace(/c/g, 'k').replace(/z/g, 's')
    .replace(/ó/g, 'u').replace(/(.)\1+/g, '$1');
}
/* szkielet spółgłoskowy: pierwsza litera + spółgłoski (łapie pomylone samogłoski i przestawki) */
function skel(p) {
  return p.charAt(0) + p.slice(1).replace(/[aeiou]/g, '');
}
/* odległość edycyjna z zamianą sąsiednich liter (rywyarobaksan → rywaroksaban) */
function lev(a, b) {
  var d = [], i, j, c;
  for (i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (j = 1; j <= b.length; j++) d[0][j] = j;
  for (i = 1; i <= a.length; i++) {
    for (j = 1; j <= b.length; j++) {
      c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
/* zapytanie bez wyników: słowa, których nie ma w indeksie, zamieniamy na najbliższe słowo z bazy (zapis i wymowa) */
DB.fuzzySearch = function (q, limit) {
  var terms = norm(q).split(/\s+/).filter(Boolean), shown = [], changed = false;
  if (!terms.length) return null;
  var fixed = terms.map(function (t) {
    if (t.length < 5 || DB.searchIndex.some(function (it) { return it.key.indexOf(t) >= 0; })) { shown.push(t); return t; }
    var tp = phon(t), tk = skel(tp), max = Math.max(1, Math.floor(t.length * .3)), best = null, bd = 99;
    vocab().forEach(function (w) {
      var d = 99, kd, n = t.length;
      // cały wyraz: pisownia, wymowa, szkielet spółgłoskowy
      if (Math.abs(w.n.length - n) <= max + 3) {
        d = Math.min(lev(t, w.n), lev(tp, w.p) + (tp === w.p ? 0 : .5));
        if (tk.length >= 4 && w.k.length >= 4 && tk.charAt(0) === w.k.charAt(0)) {
          kd = lev(tk, w.k);
          if (kd <= Math.floor(Math.min(tk.length, w.k.length) / 3)) d = Math.min(d, kd + 1);
        }
      }
      // początek wyrazu (wpisane do połowy): te same trzy miary, ale względem początku słowa z bazy
      if (w.n.length > n) {
        d = Math.min(d, lev(t, w.n.slice(0, n)) + .25);
        if (w.p.length > tp.length) d = Math.min(d, lev(tp, w.p.slice(0, tp.length)) + .75);
        if (tk.length >= 4 && w.k.length > tk.length && tk.charAt(0) === w.k.charAt(0)) {
          kd = lev(tk, w.k.slice(0, tk.length));
          if (kd <= Math.floor(tk.length / 3)) d = Math.min(d, kd + 1.25);
        }
      }
      if (d < bd || (d === bd && best && w.n.length < best.n.length)) { bd = d; best = w; }
    });
    if (best && bd <= max) { changed = true; shown.push(best.o); return best.n; }
    shown.push(t); return t;
  });
  if (!changed) return null;
  var res = DB.search(fixed.join(' '), limit);
  return res.length ? { text: shown.join(' '), res: res } : null;
};
/* dawka w zapytaniu („xarelto 20”, „10mg”): nie zawęża wyników, tylko wysuwa na górę preparaty w tej mocy */
var DOSE_RE = /^(\d+(?:[.,]\d+)?)(mg|g|mcg|ug|µg|ml|j\.?m\.?|%)?$/;
var UNIT_RE = /^(mg|mcg|ug|µg|ml|j\.m\.|tabl\.?|kaps\.?)$/;
function hasDose(dawki, n) {
  var re = new RegExp('(^|[^\\d.])' + n.replace('.', '\\.') + '($|[^\\d.])');
  return (dawki || []).filter(function (d) { return re.test(String(d).replace(/,/g, '.')); })[0];
}
/* skrót rozpoznania wpisany w całości: najpierw kod ICD-10, potem wskazania refundacyjne, potem ich kategorie, dalej reszta */
var SKROTY_ROZPOZNAN = {
  AF: { tag: 'Migotanie przedsionków', icd: 'I48' },
  HF: { tag: 'Niewydolność serca', icd: 'I50' },
  NT: { tag: 'Nadciśnienie tętnicze', icd: 'I10' },
  DM2: { tag: 'Cukrzyca', icd: 'E11' },
  PChN: { tag: 'Niewydolność nerek', icd: 'N18' },
  BPH: { tag: 'Przerost prostaty', icd: 'N40' },
  ChNS: { tag: 'Choroba niedokrwienna serca', icd: 'I25' },
  'ŻChZZ': { tag: 'Żylna choroba zakrzepowo-zatorowa', icd: ['I26', 'I80'] },
  POChP: { tag: 'POChP', icd: 'J44.8' },
  GERD: { tag: 'Choroba refluksowa', icd: 'K21' },
  RZS: { tag: 'Choroby reumatyczne', icd: 'M05/M06' }
};
function rozpoznanie(q) {
  var skrot = Object.keys(SKROTY_ROZPOZNAN).filter(function (s) { return norm(s) === q; })[0];
  if (!skrot) return null;
  var r = SKROTY_ROZPOZNAN[skrot], kat = {};
  DB.searchIndex.forEach(function (it) { if (it.type === 'Wskazanie' && it.tagi.indexOf(r.tag) >= 0) kat[it.kat] = true; });
  return function (it) {
    if (it.icd) return [].concat(r.icd).indexOf(it.icd) >= 0 ? -300 : 0;
    if (it.type === 'Wskazanie') return it.tagi.indexOf(r.tag) >= 0 ? -200 : 0;
    return it.type === 'Kategoria' && kat[it.kat] ? -100 : 0;
  };
}
DB.search = function (q, limit) {
  var terms = norm(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  var doses = [], words = [];
  terms.forEach(function (t) {
    var m = DOSE_RE.exec(t);
    if (m) doses.push(m[1].replace(',', '.'));
    else if (!UNIT_RE.test(t)) words.push(t);
  });
  if (doses.length && words.length) terms = words; else doses = [];
  var res = [], first = rozpoznanie(terms.join(' '));
  DB.searchIndex.forEach(function (it) {
    var has = function (key) { return terms.every(function (t) { return key.indexOf(t) >= 0; }); };
    var ok = has(it.key), dose = 0;
    if (doses.length) {
      var e = it.uid && DB.lekByUid[it.uid], hit;
      if (e) {
        doses.some(function (n) { hit = hasDose(e.l.dawki, n); return hit; });
        // z dawką preparat można znaleźć także po substancji („amlodypina 10”)
        if (hit && (ok || has(it.key + ' ' + norm(e.s.nazwa)))) { ok = true; dose = e.s.sklad ? -14 : -15; it = $.extend({}, it, { sub: hit + '\u00a0| ' + it.sub }); }
      } else if (doses.some(function (n) { return it.key.indexOf(n) >= 0; })) dose = -15;
    }
    var top = first ? first(it) : 0;
    if (!ok && !top) return;
    var starts = it.key.indexOf(terms[0]) === 0 ? 0 : 1;
    var exact = norm(it.label) === terms.join(' ') ? -20 : 0;
    var q3 = terms.join(' ');
    var haslo = q3.length >= 3 && (it.hasla || []).some(function (h) { return h.indexOf(q3) === 0; }) ? -40 : 0;
    /* wskazanie znalezione tylko w treści kryteriów schodzi poniżej trafień w nazwie */
    var wTresci = it.nazwaKey && !terms.every(function (t) { return it.nazwaKey.indexOf(t) >= 0; }) ? 30 : 0;
    res.push({ it: it, score: top || haslo + exact + dose + wTresci + starts * 10 + it.rank });
  });
  res.sort(function (a, b) { return a.score - b.score || a.it.label.localeCompare(b.it.label, 'pl'); });
  return res.slice(0, limit || 30).map(function (r) { return r.it; });
};

/* ---------- walidacja bazy ---------- */
DB.validate = function () {
  var issues = [];
  function add(lvl, where, msg, href, nr) { issues.push({ lvl: lvl, where: where, msg: msg, href: href, nr: nr }); } // {nr} w msg → odznaka numeru wskazania
  var usedProd = {};
  DB.kategorie.forEach(function (k) {
    var d = DB.kat[k.id];
    if (!d) { add('err', k.nazwa, 'Brak pliku ' + k.plik); return; }
    DB.grupy(k.id).forEach(function (g) {
      var href = '#/k/' + k.id + '/' + g.id;
      var where = k.skrot + ' › ' + g.nazwa;
      var nrs = (g.wskazania || []).map(function (w) { return w.nr; });
      if (uniq(nrs).length !== nrs.length) add('err', where, 'Powtórzony numer wskazania', href);
      (g.wskazania || []).forEach(function (w) {
        if (!w.etykieta) add('warn', where, 'Wskazanie {nr} bez etykiety', href, w.nr);
        if (!w.tagi || !w.tagi.length) add('warn', where, 'Wskazanie {nr} bez tagów rozpoznań', href, w.nr);
      });
      if (g.wskazaniaZ) {
        var nry = DB.wskazania(g).map(function (w) { return w.nr; });
        if (nry.length !== uniq(nry).length) add('warn', where, 'Numery własnych wskazań powtarzają numery wskazań pożyczonych', href);
      }
      if (!(g.substancje || []).length) add('info', where, 'Grupa bez substancji', href);
      (g.substancje || []).forEach(function (s) {
        if (!s.lekiZ && !(s.leki || []).length) add('info', where + ' › ' + s.nazwa, 'Substancja bez leków', href);
        var names = {};
        (s.leki || []).forEach(function (l) {
          var w2 = where + ' › ' + s.nazwa + ' › ' + l.nazwa;
          var key = l.nazwa + '|' + (l.wariant || '') + '|' + (l.dawki || []).join(',');
          if (names[key]) add('warn', w2, 'Zdublowany lek w tej substancji', href);
          names[key] = true;
          if (!l.producent) add('err', w2, 'Brak producenta', href);
          else if (!DB.prodById[l.producent]) add('err', w2, 'Nieznany producent „' + l.producent + '”', href);
          else usedProd[l.producent] = true;
          (l.refundacja || []).forEach(function (r) {
            if (!r.wskazania || !r.wskazania.length) add('warn', w2, 'Refundacja ' + r.poziom + ' bez wskazań', href);
            (r.wskazania || []).forEach(function (n) {
              if (nrs.indexOf(n) < 0) add('err', w2, 'Odwołanie do nieistniejącego wskazania {nr}', href, n);
            });
          });
          if (Array.isArray(l.senior)) {
            var rn = DB.refundNrs(l);
            l.senior.forEach(function (n) {
              if (rn.indexOf(n) < 0) add('warn', w2, 'S we wskazaniu {nr}, w którym lek nie jest refundowany', href, n);
            });
          }
        });
      });
    });
  });
  // ściągi: każda powinna mieć źródło (pole "zrodlo")
  DB.kategorie.forEach(function (k) {
    ((DB.kat[k.id] || {}).sciagi || []).forEach(function (c, i) {
      if (!c.zrodlo) add('info', k.skrot + ' › Ściąga „' + c.tytul + '”', 'Ściąga bez źródła', '#/k/' + k.id + '?tab=sciagi&sciaga=' + i);
    });
    ((DB.kat[k.id] || {}).materialy || []).forEach(function (m, i) {
      // źródło w materiałach opcjonalne – brak nie jest zgłaszany
      var href = '#/k/' + k.id + '?tab=materialy&material=' + matKey(m, i), nm = k.skrot + ' › Materiał „' + m.tytul + '”';
      if (!(m.tresc || []).length) add('err', nm, 'Materiał bez treści', href);
    });
  });
  // rekordy preparatów (Przeziębienie): etykiety wieku, postacie, przynależność do kolumn ściągi
  if (window.R && R.pz) R.pz.problems().forEach(function (p) { add('err', 'Przeziębienie › ' + p[0], p[1], '#/k/przeziebienie?tab=sciagi'); });
  (DB.ogolne.sciagi || []).forEach(function (c, i) {
    if (!c.zrodlo) add('info', 'Inne › Ściąga „' + c.tytul + '”', 'Ściąga bez źródła', '#/sciagi?sciaga=' + OGOLNE_ID + '-' + i);
  });
  (DB.ogolne.materialy || []).forEach(function (m, i) {
    var href = '#/materialy?material=' + OGOLNE_ID + '-' + matKey(m, i), nm = 'Pozostałe › Materiał „' + m.tytul + '”';
    if (!(m.tresc || []).length) add('err', nm, 'Materiał bez treści', href);
  });
  (DB.ogolne.narzedzia || []).forEach(function (t) {
    if (!t.zrodlo) add('info', 'Inne › Narzędzie „' + t.tytul + '”', 'Narzędzie bez źródła', '#/narzedzia?narzedzie=' + encodeURIComponent(t.id));
  });
  DB.producenci.forEach(function (p) {
    var href = '#/producent/' + p.id;
    if (!p.kraj) add('err', p.nazwa, 'Producent bez kraju', href);
    else if (!DB.kraje[p.kraj]) add('err', p.nazwa, 'Nieznany kod kraju „' + p.kraj + '”', href);
    if (!usedProd[p.id]) add('info', p.nazwa, 'Producent nieużywany w żadnym leku', href);
  });
  return issues;
};
