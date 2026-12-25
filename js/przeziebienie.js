/* =========================================================
   przeziebienie.js – kategoria „Przeziębienie”: ściągi generowane z rekordów + narzędzie doboru preparatów dla dzieci
   Dane: data/przeziebienie.json → "preparaty" (jedno źródło prawdy), "sciagi" (układ tabel: kolumny, dymki), "ostrzezenia".
   Trzy ściągi nie mają własnych komórek: R.cheat wywołuje R.pz.expand(), które składa tabelę z rekordów.
   Narzędzie (R.tools['przeziebienie-dzieci']) filtruje te same rekordy wg wieku, masy ciała, objawów i postaci.
   ========================================================= */
/* global $, DB, R, App, esc, icn */
(function () {
  var KAT = 'przeziebienie';
  var TOOL = 'przeziebienie-dzieci';
  var STATE = {};

  function data() { return DB.kat[KAT] || { preparaty: {}, sciagi: [], ostrzezenia: [], postaci: [] }; }

  /* ---------- rekordy: zagnieżdżony zapis z JSON → płaska lista ----------
     "preparaty": { objaw: { substancja: { "postać" | "postać · grupa": { "etykieta wieku": [ pozycja, … ] } } } }
     pozycja = "**Nazwa** opis" (tekst jak w tabeli) albo { "t": "**Nazwa** opis", dodatek?, skladnik?, wiekOd?, wiekDo?, masaOd?, masaDo?, ograniczenie?, uwaga? } */
  var FLAT = { src: null, list: [] };
  function recs() {
    var src = data().preparaty;
    if (FLAT.src === src) return FLAT.list;
    var out = [];
    Object.keys(src || {}).forEach(function (objaw) {
      Object.keys(src[objaw]).forEach(function (subst) {
        Object.keys(src[objaw][subst]).forEach(function (pk) {
          var pp = pk.split(' · '), postac = pp[0], grupa = pp[1];
          Object.keys(src[objaw][subst][pk]).forEach(function (wiek) {
            src[objaw][subst][pk][wiek].forEach(function (it) {
              var o = typeof it === 'string' ? { t: it } : it, m = String(o.t).match(/^\*\*(.+?)\*\*(?: ?([\s\S]*))?$/);
              var r = { nazwa: m ? m[1] : o.t, objaw: objaw, substancja: subst, postac: postac, wiek: typo(wiek) };
              if (m && m[2]) r.opis = m[2];
              if (grupa) r.grupa = grupa;
              ['dodatek', 'skladnik', 'wiekOd', 'wiekDo', 'masaOd', 'masaDo', 'ograniczenie', 'uwaga'].forEach(function (k) { if (o[k] != null) r[k] = o[k]; });
              out.push(r);
            });
          });
        });
      });
    });
    FLAT = { src: src, list: out };
    return out;
  }
  /* typografia etykiety wieku (twarde spacje), żeby w JSON wystarczały zwykłe: „od 2 lat” → „od\u00a02 lat”, „2–6 lat” → „2–6\u00a0lat” */
  function typo(w) { return /^od /.test(w) ? 'od\u00a0' + w.slice(3) : w.replace(/ /g, '\u00a0'); }

  /* ---------- wiek: etykieta z rekordu → zakres w miesiącach ----------
     „do N lat” oznacza wiek N lat włącznie (do dnia przed N+1. urodzinami), „1 rok” – do ukończenia 1. r.ż. */
  function parseWiek(s) {
    var m;
    s = String(s || '').replace(/ /g, ' ').trim();
    if (s === 'od urodzenia') return { od: 0, do: Infinity };
    if ((m = s.match(/^od (\d+) mies\.$/))) return { od: +m[1], do: Infinity };
    if (s === 'od 1 roku') return { od: 12, do: Infinity };
    if ((m = s.match(/^od (\d+) lat$/))) return { od: m[1] * 12, do: Infinity };
    if ((m = s.match(/^< (\d+) mies\.$/))) return { od: 0, do: m[1] - 1 };
    if ((m = s.match(/^> (\d+) lat$/))) return { od: m[1] * 12, do: Infinity };
    if ((m = s.match(/^(\d+) mies\.–(\d+) (rok|lat)$/))) return { od: +m[1], do: m[3] === 'rok' ? m[2] * 12 - 1 : m[2] * 12 + 11 };
    if ((m = s.match(/^(\d+)–(\d+) lat$/))) return { od: m[1] * 12, do: m[2] * 12 + 11 };
    return null;
  }
  function lat(s) { var m = String(s).replace(/\u00a0/g, ' ').match(/^(\d+) lat$/); return m ? +m[1] : null; }
  function shortLat(s) { return String(s).replace(/[\s\u00a0]lat$/, ' l.'); }
  function kg(n) { return String(n).replace('.', ','); }

  /* zakres wieku preparatu w miesiącach: wiek (etykieta) zawężony przez opcjonalne wiekOd / wiekDo */
  function range(r) {
    var w = parseWiek(r.wiek) || { od: 0, do: Infinity }, od = w.od, dd = w.do;
    if (r.wiekOd && lat(r.wiekOd) !== null) od = Math.max(od, lat(r.wiekOd) * 12);
    if (r.wiekDo && lat(r.wiekDo) !== null) dd = Math.min(dd, lat(r.wiekDo) * 12 + 11);
    return { od: od, do: dd };
  }

  /* ograniczenia preparatu poza wiekiem z etykiety: ["do 12 l.", "≥ 30 kg", "na zlecenie lekarza"] */
  function limits(r) {
    var p = [];
    if (r.wiekDo) p.push('do ' + shortLat(r.wiekDo));
    if (r.wiekOd) p.push('od ' + shortLat(r.wiekOd));
    if (r.masaOd != null && r.masaDo != null) p.push(kg(r.masaOd) + '–' + kg(r.masaDo) + ' kg');
    else if (r.masaOd != null) p.push('≥ ' + kg(r.masaOd) + ' kg');
    else if (r.masaDo != null) p.push('do ' + kg(r.masaDo) + ' kg');
    if (r.ograniczenie) p.push(r.ograniczenie);
    return p;
  }
  /* kursywa w tabeli: „+ dodatek (ograniczenia)” */
  function inline(r) {
    var p = limits(r), t = [];
    if (r.dodatek) t.push(r.dodatek);
    if (p.length) t.push('(' + p.join(', ') + ')');
    return t.join(' ');
  }
  function line(r, withOpis) {
    var i = inline(r);
    return '**' + r.nazwa + '**' + (withOpis && r.opis ? (r.opis.charAt(0) === '\u00a0' ? '' : ' ') + r.opis : '') + (i ? ' *' + i + '*' : '');
  }

  /* ---------- generator ściąg ---------- */
  function colMatch(col, r) {
    return (!col.objaw || col.objaw === r.objaw) && (!col.substancja || col.substancja === r.substancja) && (!col.postac || col.postac === r.postac);
  }
  function inObjaw(def, r) { return def.zRekordow.objaw.indexOf(r.objaw) >= 0; }
  function sortRows(a, b) { return a.od - b.od || (a.do === b.do ? 0 : a.do < b.do ? -1 : 1); }

  /* dymek preparatu w ściądze: dawkowanie z "dawkowanieKaszlu" (te same dane co lista Zalecenia) */
  function dosTip(r) {
    var e = (data().dawkowanieKaszlu || {})[r.nazwa + (r.opis ? ' ' + r.opis : '') + '|' + r.postac];
    if (!e) return '';
    var t = ['### ' + e.nazwa];
    e.pasma.forEach(function (b) { t.push('- ' + b.t); });
    if (e.czas) t.push('', 'Czas stosowania: ' + e.czas);
    if (e.uw && e.uw.length) t.push('', e.uw.join('; '));
    return t.join('\n');
  }
  function cellText(rs) {
    var lines = [], groups = {}, notes = [];
    rs.forEach(function (r) {
      if (r.grupa) {
        if (!groups[r.grupa]) { groups[r.grupa] = { g: r.grupa, names: [] }; lines.push(groups[r.grupa]); }
        groups[r.grupa].names.push(line(r, false));
      } else {
        var tip = dosTip(r);   // dawkowanie z ChPL w dymku po najechaniu na preparat ({{tekst|dymek}})
        lines.push(tip ? '{{' + line(r, true) + '|' + tip + '}}' : line(r, true));
        if (r.skladnik) lines.push('*' + r.skladnik + '*');
      }
      if (r.uwaga && notes.indexOf(r.uwaga) < 0) notes.push(r.uwaga);
    });
    return lines.map(function (l) { return typeof l === 'string' ? l : l.g + ': ' + l.names.join(', '); })
      .concat(notes.map(function (n) { return '*' + n + '*'; })).join('\n');
  }

  /* wiersze i komórki ściągi: [{ label, od, do, cells: [[rekordy] na kolumnę] }] */
  function grid(def) {
    var d = data(), rows = {}, list = [];
    function row(label) {
      if (!rows[label]) {
        var w = parseWiek(label) || { od: 0, do: Infinity };
        rows[label] = { label: label, od: w.od, do: w.do, cells: def.kolumny.map(function () { return []; }) };
        list.push(rows[label]);
      }
      return rows[label];
    }
    (def.wierszeDodatkowe || []).forEach(row);
    recs().filter(function (r) { return inObjaw(def, r); }).forEach(function (r) {
      def.kolumny.forEach(function (col, ci) { if (ci && colMatch(col, r)) row(r.wiek).cells[ci].push(r); });
    });
    return list.sort(sortRows);
  }

  function infoOf(def, label, ci) {
    var f = (def.komorki || []).filter(function (k) { return k.wiek === label && k.kolumna === ci; })[0];
    return f ? f.info : '';
  }

  function expand(def) {
    var d = data(), ost = d.ostrzezenia.filter(function (o) {
      return o.objaw.some(function (x) { return def.zRekordow.objaw.indexOf(x) >= 0; });
    }).map(function (o) { return o.tekst; });
    var out = {
      tytul: def.tytul, kolumny: def.kolumny.map(function (c) { return c.tekst; }),
      wiersze: grid(def).map(function (row) {
        return ['**' + row.label + '**'].concat(row.cells.slice(1).map(function (rs, i) {
          if (!rs.length) return '—';
          var txt = cellText(rs), info = infoOf(def, row.label, i + 1);
          return info ? { tekst: txt, info: info } : txt;
        }));
      }),
      uwagi: [def.uwagi].concat(ost).filter(Boolean).join('\n'),
      zrodlo: def.zrodlo
    };
    ['podtytul', 'szerokosci', 'grupyKolumn'].forEach(function (k) { if (def[k]) out[k] = def[k]; });
    return out;
  }

  /* dymek z dawkowaniem komórki, w której stoi rekord (ten sam tekst co w ściądze) */
  function infoFor(r) {
    var res = '';
    d_each(function (def) {
      if (res || !inObjaw(def, r)) return;
      def.kolumny.forEach(function (col, ci) { if (ci && !res && colMatch(col, r)) res = infoOf(def, r.wiek, ci); });
    });
    return res;
  }
  function d_each(fn) { data().sciagi.forEach(function (c) { if (c.zRekordow) fn(c); }); }

  /* rekordy, które nie trafiają do żadnej kolumny żadnej ściągi, i błędy etykiet wieku – dla „Sprawdź bazę” */
  function problems() {
    var out = [], pos = [];
    (data().postaci || []).forEach(function (q) { pos = pos.concat(q[2] || [q[0]]); });
    recs().forEach(function (r) {
      var name = r.nazwa + (r.opis ? ' ' + r.opis : '') + ' (' + r.wiek + ')';
      if (!parseWiek(r.wiek)) out.push([name, 'Nierozpoznana etykieta wieku „' + r.wiek + '”']);
      if (pos.indexOf(r.postac) < 0) out.push([name, 'Nieznana postać „' + r.postac + '”']);
      var placed = false;
      d_each(function (def) { if (inObjaw(def, r) && def.kolumny.some(function (c, ci) { return ci && colMatch(c, r); })) placed = true; });
      if (!placed) out.push([name, 'Preparat nie pasuje do żadnej kolumny ściągi (objaw / substancja / postać)']);
    });
    return out;
  }

  R.pz = { recs: recs, expand: expand, parseWiek: parseWiek, range: range, limits: limits, infoFor: infoFor, problems: problems, data: data };

  /* =========================================================
     narzędzie
     ========================================================= */
  /* name = pole formularza, id = objaw w danych; kolejność = kolejność sekcji wyniku */
  var OBJAWY = [
    { name: 'gardlo', id: 'gardlo', nazwa: 'Ból gardła', btn: 'Ból gardła' },
    { name: 'katar', id: 'katar', nazwa: 'Katar', btn: 'Katar' },
    { name: 'suchy', id: 'kaszel-suchy', nazwa: 'Kaszel suchy', btn: 'Kaszel suchy' },
    { name: 'mokry', id: 'kaszel-mokry', nazwa: 'Kaszel produktywny', btn: 'Kaszel produktywny' },
    { name: 'goraczka', id: 'goraczka', nazwa: 'Gorączka lub leczenie przeciwzapalne', btn: 'Gorączka / przeciwzapalne' }
  ];
  var DEF = { lat: '', mies: '', kg: '', gardlo: false, katar: false, suchy: false, mokry: false, goraczka: false, postaci: [] };

  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function nb(s) { return s.replace(/(^|[\s>])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function pl(n) { var m = n % 100, k = n % 10; return n + ' ' + (n === 1 ? 'preparat' : k >= 2 && k <= 4 && (m < 12 || m > 14) ? 'preparaty' : 'preparatów'); }
  function fmtWiek(m) {
    var y = Math.floor(m / 12), r = m % 12, t = [];
    if (y) t.push(y + ' ' + (y === 1 ? 'rok' : y < 5 ? 'lata' : 'lat'));
    if (r || !y) t.push(r + ' mies.');
    return t.join(' ');
  }

  function numIn(name, unit, ph, max) {
    return '<label class="pz-num"><input type="text" name="' + name + '" inputmode="decimal" autocomplete="off" placeholder="' + ph + '" maxlength="' + max + '" aria-label="' + unit + '"><span>' + unit + '</span></label>';
  }
  function row(label, ctl, id) {
    return '<div class="pz-row" role="group" aria-labelledby="pz-l-' + id + '"><div class="pz-lbl" id="pz-l-' + id + '">' + label + '</div><div class="pz-ctl">' + ctl + '</div></div>';
  }

  function render() {
    var post = data().postaci.map(function (q) {
      return '<button type="button" class="pz-tog pz-pos" data-p="' + q[0] + '" aria-pressed="false">' + esc(q[1]) + '</button>';
    }).join('');
    var sym = OBJAWY.map(function (o) {
      return '<label class="pz-tog"><input type="checkbox" name="' + o.name + '"><span>' + esc(o.btn) + '</span></label>';
    }).join('');
    return '<div class="pz" data-tool="' + TOOL + '">' +
      '<section class="pz-form" aria-label="Dane dziecka">' +
        row('Wiek', '<div class="pz-pair">' + numIn('lat', 'lat', '0–17', 2) + numIn('mies', 'mies.', '0–11', 2) + '</div><button type="button" class="btn btn-sm pz-clear">Wyczyść formularz</button><div class="pz-err pz-err-age"></div>', 'wiek') +
        row('Masa ciała', numIn('kg', 'kg', '', 5) + '<span class="pz-hint">opcjonalnie, do progów masy i dawek</span><div class="pz-err pz-err-kg"></div>', 'masa') +
        row('Objawy', '<div class="pz-togs">' + sym + '</div>', 'objawy') +
        row('Postać', '<div class="pz-togs">' + post + '</div>', 'postac') +
      '</section>' +
      '<section class="pz-res" aria-label="Propozycje preparatów" aria-live="polite"></section>' +
      '<p class="pz-foot">' + nb('Propozycje pochodzą z tych samych rekordów co cztery ściągi kategorii Przeziębienie; wiek i masę ciała zestawiono z zakresami z ulotek i ChPL. Narzędzie nie zastępuje oceny klinicznej.') + '</p>' +
      '</div>';
  }

  /* ---------- stan formularza ---------- */
  function read($root) {
    var st = $.extend({}, DEF);
    st.lat = $.trim($root.find('[name="lat"]').val());
    st.mies = $.trim($root.find('[name="mies"]').val());
    st.kg = $.trim($root.find('[name="kg"]').val());
    OBJAWY.forEach(function (o) { st[o.name] = $root.find('[name="' + o.name + '"]').prop('checked'); });
    st.postaci = $root.find('.pz-pos.on').map(function () { return $(this).data('p'); }).get();
    return st;
  }
  function restore($root, st) {
    $root.find('[name="lat"]').val(st.lat); $root.find('[name="mies"]').val(st.mies); $root.find('[name="kg"]').val(st.kg);
    OBJAWY.forEach(function (o) { $root.find('[name="' + o.name + '"]').prop('checked', !!st[o.name]); });
    $root.find('.pz-pos').each(function () {
      var on = st.postaci.indexOf($(this).data('p')) >= 0;
      $(this).toggleClass('on', on).attr('aria-pressed', on);
    });
  }

  function parse(st) {
    var out = { errs: {}, wiek: null, kg: null };
    var l = st.lat === '' ? null : num(st.lat), m = st.mies === '' ? null : num(st.mies);
    if (st.lat !== '' && (l === null || l < 0 || l > 17 || l % 1)) out.errs.age = 'Lata: liczba całkowita 0–17 (narzędzie dotyczy dzieci).';
    else if (st.mies !== '' && (m === null || m < 0 || m > 11 || m % 1)) out.errs.age = 'Miesiące: liczba całkowita 0–11.';
    else if (st.lat !== '' || st.mies !== '') out.wiek = (l || 0) * 12 + (m || 0);
    if (st.kg !== '') {
      var k = num(st.kg);
      if (k === null || k < 1 || k > 120) out.errs.kg = 'Masa ciała: 1–120 kg.';
      else out.kg = k;
    }
    return out;
  }

  /* ---------- wynik ---------- */
  function limitText(r, kgGiven) {
    var p = limits(r);
    if (!kgGiven && (r.masaOd != null || r.masaDo != null)) p = p.map(function (x) { return /kg/.test(x) ? '<mark>' + esc(x) + '</mark>' : esc(x); });
    else p = p.map(esc);
    return p.join(', ');
  }
  /* jedna pozycja = jedna linia: **nazwa** opis (ograniczenia; uwaga). Wiek pomijamy – wynik jest już przefiltrowany po wieku. */
  function item(r, kgGiven, orig) {
    var x = limits(r).map(function (t) { return !kgGiven && /kg/.test(t) ? '<mark>' + esc(t) + '</mark>' : esc(t); });
    if (r.uwaga) x.push(esc(r.uwaga));
    var sub = [r.grupa, r.skladnik, r.dodatek].filter(Boolean).map(esc).join(' · ');
    return '<li class="pz-item">' + addBtn(orig || r) + '<b>' + esc(r.nazwa) + '</b>' + (r.opis ? esc(' ' + r.opis).replace(/^\s+/, ' ') : '') +
      (sub ? ' <i>' + sub + '</i>' : '') + (x.length ? ' <span class="pz-x">' + x.join(' · ') + '</span>' : '') + '</li>';
  }

  /* filtr postaci: chip = kilka postaci naraz (np. „Aerozol / żel”, „Tabletki / kapsułki”); definicja w "postaci": [id, etykieta, [postacie]] */
  function chipOf(postac) {
    return data().postaci.filter(function (q) { return (q[2] || [q[0]]).indexOf(postac) >= 0; })[0] || [postac, postac];
  }
  function wanted(st) {
    var out = [];
    data().postaci.forEach(function (q) { if (st.postaci.indexOf(q[0]) >= 0) out = out.concat(q[2] || [q[0]]); });
    return out;
  }

  /* ---------- dawkowanie (data "dawki"): tabela postać × moc z dawką pod każdą kolumną ----------
     kolumna: { klucz: "postać · grupa" z "preparaty", postac, moc, mgMl? (płynne – dawka z masy ciała) | pasma? (tabletki) }
     pasmo: { masaOd?, masaDo? (bez górnej granicy), wiekOd?, wiekDo? (lata, włącznie), tekst } – masa ciała ma pierwszeństwo przed wiekiem */
  function keyOf(r) { return r.postac + (r.grupa ? ' · ' + r.grupa : ''); }
  function fnum(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
  function floor1(x) { return Math.floor(x * 10 + 1e-9) / 10; }
  function ceil1(x) { return Math.ceil(x * 10 - 1e-9) / 10; }

  function bandFor(col, wiekM, kgv) {
    var y = Math.floor(wiekM / 12);
    function byAge(b) { return (b.wiekOd == null || y >= b.wiekOd) && (b.wiekDo == null || y <= b.wiekDo); }
    var hit = (col.pasma || []).filter(function (b) {
      var hasMass = b.masaOd != null || b.masaDo != null;
      if (kgv !== null && hasMass) return (b.masaOd == null || kgv >= b.masaOd) && (b.masaDo == null || kgv < b.masaDo);
      return byAge(b);
    })[0];
    return hit || null;
  }
  function bandMass(b) {
    if (b.masaOd != null && b.masaDo != null) return kg(b.masaOd) + '–' + kg(b.masaDo - 1) + ' kg';
    if (b.masaOd != null) return '≥ ' + kg(b.masaOd) + ' kg';
    return b.masaDo != null ? '< ' + kg(b.masaDo) + ' kg' : '';
  }

  /* dawka dla kolumny: { main, sub?, maks?, note? } albo null, gdy postać/moc nie jest zalecana w tym przedziale
     main – pogrubiona linia (ml / tabl. co N h), sub – drobnym (≈ mg co N h), maks – drobnym, note – żółty dopisek */
  function doseFor(rule, col, wiekM, kgv) {
    if (col.pasma) {
      var b = bandFor(col, wiekM, kgv);
      if (!b) return null;
      var m = kgv === null ? bandMass(b) : '';
      return { main: b.dawka, sub: b.mg ? '(' + b.mg + ')' : '', maks: b.maks || '', note: m ? 'dla ' + m : '', copy: true };
    }
    var pr = rule.plynne, lo = pr.mgKg[0], hi = pr.mgKg[1], co = ' co ' + pr.co + ' h';
    if (kgv === null) {
      return {
        main: (lo === hi ? lo : lo + '–' + hi) + ' mg/kg' + co,
        maks: pr.maksDawka ? 'maks. ' + pr.maksDawka + ' mg na dawkę' : pr.maksMgKgDoba ? 'maks. ' + pr.maksMgKgDoba + ' mg/kg i ' + pr.maksDoba + ' mg na dobę' : '',
        note: 'podaj masę ciała'
      };
    }
    var mgLo = lo * kgv, mgHi = hi * kgv, doba = null;
    if (pr.maksDawka) { mgLo = Math.min(mgLo, pr.maksDawka); mgHi = Math.min(mgHi, pr.maksDawka); }
    if (pr.maksMgKgDoba || pr.maksDoba) {
      doba = Math.min(pr.maksMgKgDoba ? pr.maksMgKgDoba * kgv : Infinity, pr.maksDoba || Infinity);
      var cap = doba / Math.floor(24 / pr.co);
      mgHi = Math.min(mgHi, cap); mgLo = Math.min(mgLo, mgHi);
    }
    // objętość: górna granica w dół, dolna w górę (do 0,1 ml) – nigdy powyżej dawki maksymalnej
    var mlHi = floor1(mgHi / col.mgMl), mlLo = Math.min(ceil1(mgLo / col.mgMl), mlHi);
    var ml = mlLo === mlHi ? fnum(mlHi) : fnum(mlLo) + '–' + fnum(mlHi);
    var mg = mlLo === mlHi ? Math.round(mlHi * col.mgMl) : Math.round(mlLo * col.mgMl) + '–' + Math.round(mlHi * col.mgMl);
    return { main: ml + ' ml' + co, sub: '(≈ ' + mg + ' mg' + co + ')', maks: doba !== null ? 'maks. ' + fnum(Math.floor(doba)) + ' mg na dobę' : '', copy: true,
      range: { lo: mlLo, hi: mlHi, co: co, mgMl: col.mgMl } };
  }

  /* wybór dawki płynnej z wyliczonego przedziału (w panelu Zalecenia): co 0,5 ml w przedziale + zaokrąglenie w dół do pełnych ml
     i do wielokrotności 5 ml liczone od górnej granicy; nigdy powyżej dawki maksymalnej */
  function fevOpts(rg) {
    var e = 1e-9, lo = rg.lo, hi = rg.hi, steps = [], st;
    if (hi > lo + e) for (st = Math.ceil(lo * 2 - e) / 2; st <= hi + e; st += 0.5) steps.push(Math.round(st * 10) / 10);
    var ok = function (v) { return v > 0 && v <= hi + e && (hi - lo <= e || v >= lo - e) && Math.abs(v - hi) > e; };
    var fi = Math.floor(hi + e), f5 = Math.floor(hi / 5 + e) * 5, all = steps.slice();
    fi = ok(fi) ? fi : null; f5 = ok(f5) ? f5 : null;
    [fi, f5].forEach(function (v) { if (v !== null && all.indexOf(v) < 0) all.push(v); });
    all.sort(function (a, b) { return a - b; });
    return { all: all };
  }
  function applyFev(d, v) {
    if (!d || !d.range || v === undefined || fevOpts(d.range).all.indexOf(v) < 0) return d;
    d.main = fnum(v) + ' ml' + d.range.co; d.sub = '(≈ ' + Math.round(v * d.range.mgMl) + ' mg' + d.range.co + ')'; d.chosen = v;
    return d;
  }
  /* przycisk „kliknij, aby skopiować” (DESIGN.md: The Click-To-Copy Result Rule) */
  function copyBtn(cls, txt, label, inner) {
    return '<button type="button" class="pz-cp ' + cls + '" data-copy="' + esc(txt) + '" title="Kliknij, aby skopiować" aria-label="' + esc(label + ': ' + txt) + '. Kliknij, aby skopiować">' +
      inner + '<span class="pz-cp-ico" aria-hidden="true">' + icn('copy') + '</span></button>';
  }
  /* wyświetlanie dawki: twarda spacja między liczbą a jednostką; „co N h” w osobnej linii (kopiowany tekst zostaje ze zwykłymi spacjami) */
  function nbU(t) { return t.replace(/(\d|½)[ \u00a0](?=(ml|mg|h|tabl|kaps|szt|past|sasz)\b)/g, '$1\u00a0'); }
  function mainHtml(t) {
    var m = String(t).match(/^(.*?)\s+(co\s.+)$/);
    return m ? nbU(esc(m[1])) + '<span class="pz-dose-co">' + nbU(esc(m[2])) + '</span>' : nbU(esc(t));
  }
  /* dawka: kopiowana jest linia główna + maks. (gotowa do sygnatury); reguła mg/kg bez masy ciała nie jest kopiowana */
  function doseHtml(d, label) {
    var inner = '<span class="pz-dose-main">' + mainHtml(d.main) + '</span>' +
      (d.sub ? '<span class="pz-dose-sub">' + nbU(esc(d.sub)) + '</span>' : '') +
      (d.maks ? '<span class="pz-dose-max">' + nbU(esc(d.maks)) + '</span>' : '');
    var note = d.note ? '<div class="pz-dose-max"><mark>' + esc(d.note) + '</mark></div>' : '';
    if (!d.copy) return '<div class="pz-dosev">' + inner + '</div>' + note;
    return copyBtn('pz-dosev', d.main + (d.maks ? ', ' + d.maks : ''), label, inner) + note;
  }

  /* kolumny jednej substancji: tylko z preparatami dopuszczonymi dla wieku/masy i z zaleceniem dawki */
  function doseCols(rule, rs, p) {
    var cols = [];
    rule.kolumny.forEach(function (c) {
      var list = rs.filter(function (r) { return keyOf(r) === c.klucz; });
      if (!list.length) return;
      var d = doseFor(rule, c, p.wiek, p.kg);
      if (d) cols.push({ c: c, recs: list, d: d });
    });
    return cols;
  }
  /* tabela: kolumna opisów wierszy = LBL % szerokości wyniku, każda kolumna postaci = (100 − LBL) / maxN % –
     te same szerokości w tabelach paracetamolu i ibuprofenu */
  var LBL = 13;
  function doseTable(subst, cols, p, maxN) {
    var heads = [];
    cols.forEach(function (x, i) {
      var last = heads[heads.length - 1];
      x.start = !last || last.lbl !== x.c.postac;
      if (x.start) heads.push({ lbl: x.c.postac, n: 1, i: i }); else last.n++;
    });
    function cls(x) { return x.start && x !== cols[0] ? ' class="pz-dt-start"' : ''; }
    var w = LBL + cols.length * (100 - LBL) / maxN;
    function lbl(t) { return '<th scope="row" class="pz-dt-lbl sticky">' + t + '</th>'; }
    return '<div class="pz-dt-wrap"><h4 class="pz-dt-h">' + esc(subst) + '</h4><div class="table-wrap pz-dt-scroll" style="width:' + w.toFixed(3) + '%">' +
      '<table class="tbl pz-dt" style="min-width:' + (110 + cols.length * 150) + 'px"><colgroup><col style="width:' + (LBL / w * 100).toFixed(3) + '%">' +
      cols.map(function () { return '<col>'; }).join('') + '</colgroup><thead><tr>' + lbl('Postać') +
      heads.map(function (g) { return '<th colspan="' + g.n + '"' + (g.i ? ' class="pz-dt-start"' : '') + '>' + esc(g.lbl) + '</th>'; }).join('') +
      '</tr><tr>' + lbl('Stężenie/<wbr>dawka') + cols.map(function (x) { return '<th' + cls(x) + '>' + esc(x.c.moc) + '</th>'; }).join('') + '</tr></thead><tbody><tr>' + lbl('Preparaty') +
      cols.map(function (x) {
        return '<td' + cls(x) + '><ul class="pz-list">' + x.recs.map(function (r) {
          // uwaga „< N mies. …” nieistotna dla starszego dziecka
          var u = r.uwaga && r.uwaga.match(/^<\s(\d+)\smies\./), uw = u && p.wiek >= +u[1] ? null : r.uwaga;
          return item($.extend({}, r, { grupa: null, uwaga: uw }), p.kg !== null, r);
        }).join('') + '</ul></td>';
      }).join('') + '</tr><tr class="pz-dt-dose">' + lbl('Wyliczona dawka') +
      cols.map(function (x) { return '<td' + cls(x) + '>' + doseHtml(x.d, subst + ' ' + x.c.postac.toLowerCase() + ' ' + x.c.moc) + '</td>'; }).join('') + '</tr></tbody></table></div></div>';
  }


  /* =========================================================
     zalecenia: wybór preparatów → dawka z wieku/masy → numerowana lista do skopiowania
     Dane kaszlu: "dawkowanieKaszlu" { "Nazwa opis|postać": { nazwa, czas?, odstepMin?, pasma: [{ wiekOd?, wiekDo? (lata, Do wyłącznie), masaOd?, masaDo? (kg, Do wyłącznie),
       ml | krople | tabl: [min, max], razy: [min, max], maksDoba?, maksDobaMl?, odstep? (tekst gotowy), mgKg/mgMl (Tussi Drill) }] } }
     Gorączka i katar: dawka z istniejących reguł ("dawki", "dawkowanieObjawu").
     ========================================================= */
  var LSTYLE = 'num';
  try { var ls0 = localStorage.getItem('fk-pz-lstyle'); if (ls0 === 'num' || ls0 === 'dash' || ls0 === 'dot') LSTYLE = ls0; } catch (e) {}   // styl listy zaleceń: num (1. ), dash (– ), dot (. ) – bez numeracji, do doklejenia do własnej listy
  var LST = { num: ['1.', 'numerowana'], dash: ['-', 'myślniki'], dot: ['.', 'kropki'] };
  var INDENT = false;   // wcięcie: 4 spacje przed każdą linią kopiowanej listy
  try { INDENT = localStorage.getItem('fk-pz-indent') === '1'; } catch (e) {}
  function mark(n) { return LSTYLE === 'num' ? (n + 1) + '. ' : LSTYLE === 'dash' ? '- ' : '. '; }
  var SEL = [];   // [{ id, d, r }] – d: wybrana dawka jednorazowa, r: wybrana liczba dawek na dobę
  function recId(r) { return [r.objaw, r.nazwa, r.opis || '', r.postac, r.wiek].join('|'); }
  function recById(id) { return recs().filter(function (r) { return recId(r) === id; })[0] || null; }
  function dosEntry(r) { return (data().dawkowanieKaszlu || {})[r.nazwa + (r.opis ? ' ' + r.opis : '') + '|' + r.postac] || null; }
  function feverCol(r) {
    var rule = ((data().dawki || {})[r.objaw] || {})[r.substancja];
    if (!rule) return null;
    var c = rule.kolumny.filter(function (k) { return k.klucz === keyOf(r); })[0];
    return c ? { rule: rule, col: c } : null;
  }
  /* kaszel i ból gardła: dawkowanie osobne dla każdego preparatu ("dawkowanieKaszlu") */
  function zBazyDawek(r) { return r.objaw === 'kaszel-suchy' || r.objaw === 'kaszel-mokry' || r.objaw === 'gardlo'; }
  function canAdd(r) {
    if (zBazyDawek(r)) return !!dosEntry(r);
    if (r.objaw === 'goraczka') return !!feverCol(r);
    return !!(data().dawkowanieObjawu || {})[r.objaw];
  }
  function addBtn(r) {
    if (!canAdd(r)) return '';
    var id = recId(r), on = SEL.some(function (x) { return x.id === id; });
    return '<button type="button" class="pz-add' + (on ? ' on' : '') + '" data-id="' + esc(id) + '" aria-pressed="' + on + '" title="' + (on ? 'Usuń z zaleceń' : 'Dodaj do zaleceń') +
      '" aria-label="' + (on ? 'Usuń z zaleceń: ' : 'Dodaj do zaleceń: ') + esc(r.nazwa) + '">' + (on ? '✓' : '+') + '</button>';
  }
  function plKr(n) { var m = n % 100, k = n % 10; return n === 1 ? 'kropla' : k >= 2 && k <= 4 && (m < 12 || m > 14) ? 'krople' : 'kropli'; }
  var JEDN = { tabletki: 'tabl.', kapsulki: 'kaps.', saszetki: 'sasz.', pastylki: 'past.' };
  function fmtDose(v, unit, postac) {
    if (unit === 'ml') return String(Math.round(v * 100) / 100).replace('.', ',') + ' ml';
    if (unit === 'krople') return v + ' ' + plKr(v);
    return (v === 0.5 ? '½' : fnum(v)) + ' ' + (JEDN[postac] || 'szt.');
  }
  function dosOpts(lo, hi) {
    var o = [lo];
    if (hi !== lo) { var mid = (lo + hi) / 2; if (hi - lo > 2.5 && mid % 1 === 0) o.push(mid); o.push(hi); }
    return o;
  }
  function pick(vals, cur) { return vals.indexOf(cur) >= 0 ? cur : vals[0]; }

  /* pasmo dla wieku (miesiące) i masy; { b } | { why } */
  function pickBand(e, p) {
    var hits = e.pasma.filter(function (b) {
      var od = b.wiekOd != null ? Math.round(b.wiekOd * 12) : 0, dd = b.wiekDo != null ? Math.round(b.wiekDo * 12) : Infinity;
      return p.wiek >= od && p.wiek < dd;
    });
    if (!hits.length) return { why: 'brak dawkowania z ChPL dla tego wieku' };
    var hasMass = function (b) { return b.masaOd != null || b.masaDo != null; };
    if (p.kg === null) {
      if (hits.some(hasMass)) return { why: 'podaj masę ciała' };
    } else {
      hits = hits.filter(function (b) { return (b.masaOd == null || p.kg >= b.masaOd) && (b.masaDo == null || p.kg < b.masaDo); });
      if (!hits.length) return { why: 'brak dawkowania z ChPL dla tej masy ciała' };
    }
    return { b: hits[0] };
  }

  /* linia zalecenia: { name, text, why?, opts: [{ k, vals, cur, fmt }] } */
  function lineFor(r, p, sel) {
    var out = { name: (r.nazwa + (r.opis ? ' ' + r.opis : '')).replace(/[\s\u00a0]+/g, ' '), opts: [], text: '', why: '' };
    var e, d, rz, t;
    if (zBazyDawek(r)) {
      e = dosEntry(r); out.name = e.nazwa;
      var pb = pickBand(e, p);
      if (!pb.b) { out.why = pb.why; return out; }
      var b = pb.b, unit = b.krople ? 'krople' : b.tabl ? 'tabl' : 'ml', dose, tail = '';
      if (b.mgKg) {
        if (p.kg === null) { out.why = 'podaj masę ciała'; return out; }
        dose = fmtDose(floor1(b.mgKg[0] * p.kg / b.mgMl), 'ml');
        tail = ', nie częściej niż co ' + b.odstepMin + ' h' + (b.maksMgKgDoba ? ', maks. ' + fnum(b.maksMgKgDoba * p.kg) + ' mg na dobę' : '');
        rz = b.razy; t = rz[0] === 1 ? 'do ' + rz[1] + ' × dz.' : rz[1] + ' × dz.';
        out.text = out.name + ' – ' + dose + ', ' + t + tail + (e.czas ? ', ' + e.czas : '');
        return out;
      }
      if (b.naKg) {   // aerozol na gardło u małych dzieci: 1 rozpylenie na naKg kg masy ciała
        if (p.kg === null) { out.why = 'podaj masę ciała'; return out; }
        var n = Math.min(b.maksNaRaz, Math.floor(p.kg / b.naKg));
        if (!n) { out.why = 'masa ciała poniżej ' + b.naKg + ' kg'; return out; }
        out.text = out.name + ' – ' + n + ' ' + (n === 1 ? 'rozpylenie' : 'rozpylenia') + ' ' + b.odstep + (e.czas ? ', ' + e.czas : '');
        return out;
      }
      var rg = b[unit === 'tabl' ? 'tabl' : unit];
      if (b.odstep) {
        out.text = out.name + ' – ' + b.odstep + (b.maksDoba ? ', maks. ' + b.maksDoba + ' na dobę' : '') + (e.czas ? ', ' + e.czas : '');
        return out;
      }
      var dv = dosOpts(rg[0], rg[1]), cm = sel.dx != null, cust = typeof sel.dx === 'number', dcur = cust ? sel.dx : pick(dv, sel.d);
      if (dv.length > 1) out.opts.push({ k: 'd', vals: dv, cur: cm ? undefined : dcur, fmt: function (v) { return fmtDose(v, unit, r.postac); },
        cx: 'dx', cv: cm ? sel.dx : null, unit: unit === 'ml' ? 'ml' : unit === 'krople' ? 'kr.' : (JEDN[r.postac] || 'szt.') });
      rz = b.razy || [1, 1];
      if (rz[0] === rz[1]) t = rz[0] + ' × dz.';
      else if (rz[0] === 1) t = 'do ' + rz[1] + ' × dz.';
      else {
        var rv = []; for (var i = rz[0]; i <= rz[1]; i++) rv.push(i);
        var rcur = pick(rv, sel.r); t = rcur + ' × dz.';
        out.opts.push({ k: 'r', vals: rv, cur: rcur, fmt: function (v) { return v + ' × dz.'; } });
      }
      var om = b.odstepMin || e.odstepMin;
      tail = (b.maksDobaMl ? ', maks. ' + fnum(b.maksDobaMl) + ' ml na dobę' : '') + (b.maksDoba ? ', maks. ' + b.maksDoba + ' na dobę' : '') + (om ? ', odstęp ≥ ' + om + ' h' : '');
      out.text = out.name + ' – ' + fmtDose(dcur, unit, r.postac) + (b.miarka && !cust && dcur === rg[0] ? ' (' + b.miarka + ')' : '') + ' ' + t + tail + (e.czas ? ', ' + e.czas : '');
      return out;
    }
    if (r.objaw === 'goraczka') {
      var fc = feverCol(r);
      d = fc && doseFor(fc.rule, fc.col, p.wiek, p.kg);
      if (d && d.range) {
        var fo = fevOpts(d.range);
        if (fo.all.indexOf(sel.f) < 0) delete sel.f;
        d = applyFev(d, sel.f);
        var fcm = sel.fx != null, fcust = typeof sel.fx === 'number';
        if (fcust) { d.main = fnum(sel.fx) + ' ml' + d.range.co; d.sub = '(≈ ' + Math.round(sel.fx * d.range.mgMl) + ' mg' + d.range.co + ')'; }
        if (fo.all.length) out.opts.push({ k: 'f', vals: fo.all, cur: fcm ? undefined : sel.f, fmt: function (v) { return fnum(v) + ' ml'; },
          cx: 'fx', cv: fcm ? sel.fx : null, unit: 'ml' });
      }
      out.name += ' (' + fc.col.postac.toLowerCase() + ' ' + fc.col.moc + ')';
      if (!d) { out.why = 'brak zalecenia dawki dla tego wieku/masy'; return out; }
      if (!d.copy) { out.why = 'podaj masę ciała'; return out; }
      out.text = out.name + ' – ' + d.main + (d.maks ? ', ' + d.maks : '');
      return out;
    }
    out.text = out.name + ' – ' + (data().dawkowanieObjawu || {})[r.objaw];
    return out;
  }

  function renderRec($root) {
    var $box = $root.find('.pz-rec');
    if (!$box.length) return;
    if (!SEL.length) { $box.removeClass('is-on').html('<div class="pz-rec-h"><b>Zalecenia</b><span class="pz-hint">kliknij „+” przy preparacie, aby dodać go do listy</span></div>'); return; }
    var p = parse(read($root)), lines = [], h = '';
    SEL.forEach(function (x, i) {
      var r = recById(x.id);
      if (!r) return;
      var l = lineFor(r, p, x); l.i = i; lines.push(l);
      l.opts.forEach(function (o) { if (o.k !== 'f' && o.cur !== undefined) x[o.k] = o.cur; });
    });
    var ok = lines.filter(function (l) { return l.text; });
    $box.addClass('is-on');
    h += '<div class="pz-rec-h"><b>Zalecenia</b><span class="pz-rec-act"><span class="pz-rec-st" role="group" aria-label="Styl listy">' +
      Object.keys(LST).map(function (k) { return '<button type="button" class="pz-tog pz-rec-s' + (k === LSTYLE ? ' on' : '') + '" data-s="' + k + '" aria-pressed="' + (k === LSTYLE) + '" title="Styl listy: ' + LST[k][1] + '">' + LST[k][0] + ' ' + LST[k][1] + '</button>'; }).join('') + '</span>' +
      '<button type="button" class="pz-tog pz-rec-s pz-rec-in' + (INDENT ? ' on' : '') + '" aria-pressed="' + INDENT + '" title="4 spacje przed każdą linią kopiowanej listy">Wcięcie</button>' +
      '<button type="button" class="btn btn-sm btn-accent pz-rec-copy"' + (ok.length ? '' : ' disabled') + '>' + icn('copy') + 'Kopiuj listę</button>' +
      '<button type="button" class="btn btn-sm pz-rec-clear">Wyczyść listę</button></span></div><ol class="pz-rec-list pz-st-' + LSTYLE + (INDENT ? ' pz-indent' : '') + '">';
    lines.forEach(function (l) {
      h += '<li class="pz-rec-li" data-i="' + l.i + '">';
      if (l.text) h += copyBtn('pz-rec-txt', l.text, 'Zalecenie', '<span>' + esc(l.text) + '</span>');
      else h += '<div class="pz-rec-txt"><b>' + esc(l.name) + '</b> <mark>' + esc(l.why) + '</mark></div>';
      if (l.opts.length) {
        h += '<div class="pz-rec-opts">' + l.opts.map(function (o) {
          return '<span class="pz-rec-grp">' + o.vals.map(function (v) {
            return '<button type="button" class="pz-tog pz-rec-o' + (v === o.cur ? ' on' : '') + '" data-i="' + l.i + '" data-k="' + o.k + '" data-v="' + v + '" aria-pressed="' + (v === o.cur) + '">' + esc(o.fmt(v)) + '</button>';
          }).join('') + (o.cx ? (o.cv != null ?
            '<label class="pz-tog pz-rec-o pz-rec-cu on"><input type="text" inputmode="decimal" autocomplete="off" placeholder="…" value="' + esc(String(o.cv).replace('.', ',')) + '" data-i="' + l.i + '" data-cx="' + o.cx + '" aria-label="Własna dawka, ' + o.unit + '"><span>' + o.unit + '</span></label>' :
            '<button type="button" class="pz-tog pz-rec-o pz-rec-cb" data-i="' + l.i + '" data-cx="' + o.cx + '" data-cur="' + (o.cur != null ? o.cur : o.vals[0]) + '" title="Wpisz własną dawkę">inna…</button>') : '') + '</span>';
        }).join('') + '</div>';
      }
      if (lines.length > 1) h += '<button type="button" class="pz-rec-mv" data-i="' + l.i + '" title="Przeciągnij, aby zmienić kolejność (lub ↑ ↓ na uchwycie)" aria-label="Zmień kolejność: ' + esc(l.name) + '. Strzałki w górę i w dół przesuwają pozycję">⋮⋮</button>';
      h += '<button type="button" class="pz-rec-rm" data-i="' + l.i + '" title="Usuń z zaleceń" aria-label="Usuń z zaleceń: ' + esc(l.name) + '">' + icn('close') + '</button></li>';
    });
    h += '</ol>';
    $box.html(h).data('text', ok.map(function (l, n) { return (INDENT ? '    ' : '') + mark(n) + l.text; }).join('\n'));
  }

  function compute($root, st) {
    var p = parse(st), d = data(), $res = $root.find('.pz-res');
    $root.find('.pz-err-age').text(p.errs.age || ''); $root.find('.pz-err-kg').text(p.errs.kg || '');
    $root.find('[name="lat"],[name="mies"]').attr('aria-invalid', p.errs.age ? 'true' : null);
    $root.find('[name="kg"]').attr('aria-invalid', p.errs.kg ? 'true' : null);
    if (p.errs.age) { $res.html('<div class="pz-empty">Popraw wiek dziecka.</div>'); return; }
    if (p.wiek === null) { $res.html('<div class="pz-empty">Wpisz wiek dziecka i zaznacz objawy, aby zobaczyć propozycje preparatów.</div>'); return; }
    var sel = OBJAWY.filter(function (o) { return st[o.name]; });
    if (!sel.length) { $res.html('<div class="pz-empty">Zaznacz co najmniej jeden objaw.</div>'); return; }

    var anyMass = false, hiddenKg = 0;
    var h = '<div class="pz-sum"><span class="pz-sum-who"><b>' + esc(fmtWiek(p.wiek)) + '</b>' + (p.kg ? ' · ' + esc(kg(p.kg)) + ' kg' : '') + '</span><!--nav--></div>', nav = [];

    // ostrzeżenia ze ściąg dla wybranych objawów (bez powtórzeń)
    var ost = [];
    d.ostrzezenia.forEach(function (o) {
      if (o.objaw.some(function (x) { return sel.some(function (q) { return q.id === x; }); }) && ost.indexOf(o.tekst) < 0) ost.push(o.tekst);
    });
    if (ost.length) h += '<ul class="pz-warn">' + ost.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';

    OBJAWY.forEach(function (ob) {
      if (!st[ob.name]) return;
      var all = recs().filter(function (r) { return r.objaw === ob.id; }), ok = [];
      // objaw z regułami dawkowania: tylko postacie/moce z "dawki" (np. bez czopków)
      var dz = (d.dawki || {})[ob.id], inDz = function (r) {
        var rule = dz[r.substancja];
        return !!rule && rule.kolumny.some(function (c) { return c.klucz === keyOf(r); });
      };
      all.forEach(function (r) {
        if (dz && !inDz(r)) return;
        var rg = range(r);
        if (p.wiek < rg.od || p.wiek > rg.do) return;
        if (p.kg !== null && ((r.masaOd != null && p.kg < r.masaOd) || (r.masaDo != null && p.kg > r.masaDo))) { hiddenKg++; return; }
        if (st.postaci.length && !wanted(st).some(function (x) { return x === r.postac; })) return;
        if (p.kg === null && (r.masaOd != null || r.masaDo != null)) anyMass = true;
        ok.push(r);
      });
      // tabele z dawkami: kolumna bez zalecenia dla tego wieku/masy znika razem z preparatami
      var tables = [], nOk = 0;
      if (dz && ok.length) {
        var bySub = Object.keys(dz).map(function (s) {
          return { s: s, cols: doseCols(dz[s], ok.filter(function (r) { return r.substancja === s; }), p) };
        }).filter(function (x) { return x.cols.length; });
        var maxN = Math.max.apply(null, bySub.map(function (x) { return x.cols.length; }).concat(1));
        bySub.forEach(function (x) {
          tables.push(doseTable(x.s, x.cols, p, maxN));
          x.cols.forEach(function (c) { nOk += c.recs.length; });
        });
        if (!nOk) ok = [];   // żadna kolumna nie ma zalecenia → komunikat „brak preparatów”
      }
      var shown = dz ? nOk : ok.length;
      nav.push('<button type="button" class="pz-jump" data-go="pz-s-' + ob.id + '">' + esc(ob.btn) + ' <small>' + shown + '</small></button>');
      h += '<section class="pz-sec" id="pz-s-' + ob.id + '"><h3 class="pz-h">' + esc(ob.nazwa) + ' <small>' + pl(shown) + '</small></h3>';
      if (dz && ok.length) {
        h += (p.kg !== null ? '<p class="pz-dt-note">Objętości zaokrąglone do 0,1&nbsp;ml w&nbsp;granicach dawki.</p>' : '') + tables.join('') + '</section>';
        return;
      }
      if (!ok.length) {
        h += '<div class="pz-empty">Brak preparatów dla podanego wieku' + (p.kg !== null ? ', masy ciała' : '') + (st.postaci.length ? ' i wybranej postaci' : '') + '.</div></section>';
        return;
      }
      // grupowanie: katar wg postaci, kaszel i gorączka wg substancji
      var groups = [], idx = {};
      ok.forEach(function (r) {
        var key = ob.id === 'katar' ? chipOf(r.postac)[0] : r.substancja;
        if (!(key in idx)) {
          var lbl = ob.id === 'katar' ? chipOf(key)[1] : key;
          idx[key] = groups.length; groups.push({ lbl: lbl, recs: [] });
        }
        groups[idx[key]].recs.push(r);
      });
      groups.forEach(function (g) {
        h += '<div class="pz-grp"><div class="pz-grp-h">' + esc(g.lbl) + '</div><div><ul class="pz-list">' + g.recs.map(function (r) { return item(r, p.kg !== null); }).join('') + '</ul>';
        // dawkowanie (dymek ze ściągi) – tylko dla komórek, w których stoją pokazane preparaty
        if (ob.id === 'goraczka') {
          var infos = [];
          g.recs.forEach(function (r) { var i = infoFor(r); if (i && infos.indexOf(i) < 0) infos.push(i); });
          if (infos.length) h += '<details class="pz-dose"><summary>Dawkowanie</summary>' + infos.map(function (i) { return R.md(i); }).join('') + '</details>';
        }
        h += '</div></div>';
      });
      // wspólne dawkowanie objawu (np. katar: krople, aerozole, żele)
      var dw = (d.dawkowanieObjawu || {})[ob.id];
      if (dw) h += '<div class="pz-dw"><span class="pz-dw-h">Dawkowanie</span>' + copyBtn('pz-dw-val', dw, 'Dawkowanie', '<span>' + nb(esc(dw)) + '</span>') + '</div>';
      h += '</section>';
    });
    if (hiddenKg) h += '<p class="pz-hid">Pominięto ' + pl(hiddenKg) + ' niedopasowanych do masy ciała.</p>';
    if (anyMass) h += '<p class="pz-hid">Bez masy ciała nie sprawdzono progów masy (zaznaczone na żółto).</p>';
    h += '<section class="pz-rec" aria-label="Zalecenia"></section>';
    h = h.replace('<!--nav-->', nav.length > 1 ? '<nav class="pz-nav" aria-label="Przejdź do objawu">' + nav.join('') + '</nav>' : '');
    $res.html(h);
    renderRec($root);
  }

  function bind($card) {
    var $root = $card.find('.pz');
    if (!$root.length) return;
    restore($root, $.extend({}, DEF, STATE));
    compute($root, read($root));
    function upd() { STATE = read($root); compute($root, STATE); }
    $root.on('input change', 'input', function () { if (!$(this).closest('.pz-rec').length) upd(); });   // pola panelu Zalecenia nie przeliczają formularza
    $root.on('focus click', '.pz-rec-cu input', function () { this.select(); });
    $root.on('click', '.pz-pos', function () {
      var on = !$(this).hasClass('on');
      $(this).toggleClass('on', on).attr('aria-pressed', on); upd();
    });
    $root.on('click', '.pz-jump', function () {   // router na hashu: przewijamy skryptem, nie kotwicą
      var el = document.getElementById($(this).attr('data-go'));
      if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
    $root.on('click', '.pz-cp', function () {
      var t = $(this).attr('data-copy') || '', btn = this;
      if (!t) return;
      App.copyText(t).then(function () { App.copied(btn); App.toast('Skopiowano wynik'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    $root.on('click', '.pz-clear', function () {
      STATE = {}; SEL = []; restore($root, $.extend({}, DEF)); compute($root, read($root)); $root.find('[name="lat"]').trigger('focus');
    });
    $root.on('click', '.pz-add', function () {
      var id = $(this).attr('data-id'), at = -1;
      SEL.forEach(function (x, i) { if (x.id === id) at = i; });
      if (at >= 0) SEL.splice(at, 1); else SEL.push({ id: id });
      var on = at < 0, r = recById(id);
      $root.find('.pz-add').filter(function () { return $(this).attr('data-id') === id; }).toggleClass('on', on).attr('aria-pressed', on)
        .attr('title', on ? 'Usuń z zaleceń' : 'Dodaj do zaleceń').text(on ? '✓' : '+');
      renderRec($root);
    });
    $root.on('click', '.pz-rec-in', function () { INDENT = !INDENT; try { localStorage.setItem('fk-pz-indent', INDENT ? '1' : '0'); } catch (e) {} renderRec($root); });
    $root.on('click', '.pz-rec-s:not(.pz-rec-in)', function () { LSTYLE = $(this).attr('data-s'); try { localStorage.setItem('fk-pz-lstyle', LSTYLE); } catch (e) {} renderRec($root); });
    /* kolejność zaleceń: przeciąganie uchwytu (mysz i dotyk) albo strzałki ↑ ↓ na uchwycie */
    function reorder($li, to) {
      var from = +$li.attr('data-i'); to = Math.max(0, Math.min(SEL.length - 1, to));
      if (from === to) return;
      SEL.splice(to, 0, SEL.splice(from, 1)[0]);
    }
    $root.on('keydown', '.pz-rec-mv', function (e) {
      var d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      var i = +$(this).attr('data-i'), j = i + d;
      if (j < 0 || j >= SEL.length) return;
      reorder($(this).closest('.pz-rec-li'), j); renderRec($root);
      $root.find('.pz-rec-mv[data-i="' + j + '"]').trigger('focus');
    });
    $root.on('pointerdown', '.pz-rec-mv', function (e) {
      if (e.button) return;
      e.preventDefault();
      var $li = $(this).closest('.pz-rec-li'), $ol = $li.parent(), $d = $(document);
      $li.addClass('is-drag');
      function move(ev) {
        var y = ev.clientY, el = $li[0], sib = null;
        $ol.children('.pz-rec-li').not(el).each(function () {
          var r = this.getBoundingClientRect();
          if (y < r.top + r.height / 2 && !sib) sib = this;
        });
        if (sib) { if (el.nextSibling !== sib) $ol[0].insertBefore(el, sib); } else if ($ol[0].lastChild !== el) $ol[0].appendChild(el);
      }
      function up() {
        $d.off('pointermove', move).off('pointerup pointercancel', up);   // nasłuch na document: przesunięcie węzła w DOM kasuje przechwycenie wskaźnika
        var order = $ol.children('.pz-rec-li').map(function () { return +$(this).attr('data-i'); }).get();
        SEL = order.map(function (i) { return SEL[i]; });
        renderRec($root);
      }
      $d.on('pointermove', move).on('pointerup pointercancel', up);
    });
    $root.on('click', '.pz-rec-cb', function () {   // „inna…”: własna dawka w tej samej jednostce
      var x = SEL[+$(this).attr('data-i')];
      if (!x) return;
      x[$(this).attr('data-cx')] = '';   // tryb własnej dawki, pole puste i aktywne
      renderRec($root);
      $root.find('.pz-rec-cu input[data-i="' + $(this).attr('data-i') + '"]').trigger('focus');
    });
    $root.on('change', '.pz-rec-cu input', function () {
      var x = SEL[+$(this).attr('data-i')], v = num($(this).val()), cx = $(this).attr('data-cx');
      if (!x) return;
      if (v !== null && v > 0) x[cx] = Math.round(v * 100) / 100; else delete x[cx];   // puste lub błędne → wraca „inna…”
      renderRec($root);
    });
    $root.on('click', '.pz-rec-o:not(.pz-rec-cb):not(.pz-rec-cu)', function () {
      var x = SEL[+$(this).attr('data-i')];
      if (!x) return;
      var k = $(this).attr('data-k'), v = parseFloat($(this).attr('data-v'));
      delete x[k + 'x'];
      if (k === 'f' && x.f === v) delete x.f; else x[k] = v;   // dawka płynna: ponowny klik wraca do przedziału
      renderRec($root);
    });
    $root.on('click', '.pz-rec-rm', function () {
      var x = SEL.splice(+$(this).attr('data-i'), 1)[0];
      if (x) $root.find('.pz-add').filter(function () { return $(this).attr('data-id') === x.id; }).removeClass('on').attr('aria-pressed', 'false').text('+');
      renderRec($root);
    });
    $root.on('click', '.pz-rec-clear', function () {
      SEL = []; $root.find('.pz-add').removeClass('on').attr('aria-pressed', 'false').text('+'); renderRec($root);
    });
    $root.on('click', '.pz-rec-copy', function () {
      var t = $root.find('.pz-rec').data('text') || '', btn = this;
      if (!t) return;
      App.copyText(t).then(function () { App.copied(btn); App.toast('Skopiowano zalecenia'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
  }

  // dane dziecka i lista zaleceń nie są zapamiętywane: czyści je każda zmiana adresu – stare dane przy nowym pacjencie groziłyby pomyłką
  R.tools[TOOL] = { render: render, bind: bind, reset: function () { STATE = {}; SEL = []; } };
})();
