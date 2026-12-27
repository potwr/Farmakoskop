/* =========================================================
   score2.js – kalkulator SCORE2 / SCORE2-OP / SCORE2-Diabetes (narzędzie w zakładce „Narzędzia”)
   Dane: data/score2.json (karty SCORE2/SCORE2-OP, region wysokiego ryzyka).
   Trzy sekcje: formularz → fragment tabeli → symulacja interwencji.
   SCORE2 i SCORE2-OP: wynik zawsze pochodzi z komórki tabeli (bez interpolacji i wzoru).
   SCORE2-Diabetes (cukrzyca typu 2, wiek 40–69 lat): brak tabel, wynik liczy wzór modelu (Pennells i wsp., Eur Heart J 2023;44:2544),
   region wysokiego ryzyka (Polska); wynik zaokrąglony w dół do całości.
   ========================================================= */
/* global $, DB, R, App */
(function () {
  /* dane pacjenta nie są zapamiętywane: czyści je każda zmiana adresu (reset), odświeżenie i „Wyczyść formularz” – stare dane przy nowym pacjencie groziłyby pomyłką */
  var STATE = {}, TOUCH = {};
  /* jednostka cholesterolu to ustawienie pracowni, nie dane pacjenta – jako jedyna jest pamiętana */
  var UNIT_KEY = 'farmakologia.sc2.chol';
  var UNITS = { mgdl: { label: 'mg/dl', f: 1, tc: [70, 500], hdl: [10, 150] }, mmol: { label: 'mmol/l', f: 38.67, tc: [1.8, 13], hdl: [0.25, 4] } };
  function savedUnit() { try { return localStorage.getItem(UNIT_KEY) === 'mmol' ? 'mmol' : 'mgdl'; } catch (e) { return 'mgdl'; } }
  var D = null;            // data/score2.json
  var loading = null;      // obietnica wczytywania

  var NH = ['<150', '150–199', '200–249', '≥250'];     // przedziały nie-HDL, mg/dl
  var CATS = [
    { cls: 'low', name: 'Niskie–umiarkowane ryzyko', short: 'niskie–umiarkowane' },
    { cls: 'high', name: 'Wysokie ryzyko', short: 'wysokie' },
    { cls: 'vhigh', name: 'Bardzo wysokie ryzyko', short: 'bardzo wysokie' }
  ];
  /* SCORE2-Diabetes: cztery kategorie wg wytycznych ESC 2023 (cukrzyca) */
  var CATS_D = [
    { cls: 'low', name: 'Niskie ryzyko', short: 'niskie' },
    { cls: 'high', name: 'Umiarkowane ryzyko', short: 'umiarkowane' },
    { cls: 'mid', name: 'Wysokie ryzyko', short: 'wysokie' },
    { cls: 'vhigh', name: 'Bardzo wysokie ryzyko', short: 'bardzo wysokie' }
  ];
  var THR_D = [5, 10, 20];
  var DEF = { sex: '', smoke: '', age: '', sbp: '', tc: '', hdl: '', stop: false, dsbp: 0, dnh: 0,
    dm: '0', dage: '', hba: '', egm: 'egfr', egfr: '', cr: '', dhba: 0 };

  /* SCORE2-Diabetes: współczynniki (log sub-distribution HR, tabela 2 publikacji), region wysokiego ryzyka.
     S0 – przeżycie bazowe jak w SCORE2 (0,9605 M; 0,9776 K), tak jak w pakiecie R RiskScorescvd i kalkulatorze MDCalc (zgodność ±0,1 pkt proc.).
     Przypis do tabeli 2 publikacji podaje inne mediany (0,9625 M; 0,9795 K) – wyniki były wtedy niższe o ok. 1 pkt proc. */
  var COEF = {
    M: { a: 0.5368, sm: 0.4774, s: 0.1322, d: 0.6457, c: 0.1102, h: -0.1087, as: -0.0672, asb: -0.0268, ad: -0.0983, ac: -0.0181, ah: 0.0095,
         dd: -0.0998, b: 0.0955, g: -0.0591, g2: 0.0058, ba: -0.0134, ga: 0.0115, s0: 0.9605, sc1: 0.3207, sc2: 0.9360 },
    K: { a: 0.6624, sm: 0.6139, s: 0.1421, d: 0.8096, c: 0.1127, h: -0.1568, as: -0.1122, asb: -0.0167, ad: -0.1272, ac: -0.0200, ah: 0.0186,
         dd: -0.1180, b: 0.1173, g: -0.0640, g2: 0.0062, ba: -0.0196, ga: 0.0169, s0: 0.9776, sc1: 0.5710, sc2: 0.9369 }
  };
  var MGDL = 38.67;   // cholesterol: mg/dl → mmol/l

  /* spójnik/przyimek jednoliterowy nie może zostać na końcu wiersza */
  function nb(s) { return s.replace(/(^|[\s>])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function fmt2(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function fmt(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }

  /* progi ESC 2021: <50 lat: 2,5 / 7,5%; 50–69: 5 / 10%; ≥70 (SCORE2-OP): 7,5 / 15% */
  function thresholds(age) { return age < 50 ? [2.5, 7.5] : age < 70 ? [5, 10] : [7.5, 15]; }
  function catOf(v, age) { var t = thresholds(age); return v < t[0] ? 0 : v < t[1] ? 1 : 2; }

  function catOfD(v) { return v < THR_D[0] ? 0 : v < THR_D[1] ? 1 : v < THR_D[2] ? 2 : 3; }
  function hbaMol(pct) { return (pct - 2.15) * 10.929; }   // HbA1c: % (NGSP) → mmol/mol (IFCC)

  /* SCORE2-Diabetes: s = { sex, smoke, age, sbp, tc, hdl (mg/dl), dm: { dage, hb (%), egfr } }; wynik zaokrąglony w dół */
  function riskD(s) {
    var c = COEF[s.sex === 'M' ? 'M' : 'K'], sm = s.smoke ? 1 : 0;
    var A = (s.age - 60) / 5, S = (s.sbp - 120) / 20, C = s.tc / MGDL - 6, H = (s.hdl / MGDL - 1.3) / 0.5;
    var D = (s.dm.dage - 50) / 5, B = (hbaMol(s.dm.hb) - 31) / 9.34, G = (Math.log(s.dm.egfr) - 4.5) / 0.15;
    var lp = c.a * A + c.sm * sm + c.s * S + c.d + c.c * C + c.h * H + c.as * A * sm + c.asb * A * S + c.ad * A + c.ac * A * C + c.ah * A * H +
      c.dd * D + c.b * B + c.g * G + c.g2 * G * G + c.ba * B * A + c.ga * G * A;
    var r0 = 1 - Math.pow(c.s0, Math.exp(lp));
    var raw = 100 * (1 - Math.exp(-Math.exp(c.sc1 + c.sc2 * Math.log(-Math.log(1 - r0)))));
    var v = Math.floor(raw + 1e-9);
    return { v: v, raw: raw, cat: catOfD(v), dm: true };
  }
  function evalRisk(s) { return s.dm ? riskD(s) : lookup(s); }

  /* odczyt z tabeli: s = { sex: 'K'|'M', smoke: bool, age, sbp, nh } */
  function lookup(s) {
    var ai = Math.floor((s.age - 40) / 5);
    var si = Math.max(0, Math.min(3, Math.floor((s.sbp - 100) / 20)));
    var ni = s.nh < 150 ? 0 : s.nh < 200 ? 1 : s.nh < 250 ? 2 : 3;
    var g = (s.sex === 'M' ? 2 : 0) + (s.smoke ? 1 : 0);
    var v = D.wartosci[D.wiek[ai]][D.sbp[si]][g * 4 + ni];
    return { v: v, ai: ai, si: si, ni: ni, g: g, cat: catOf(v, s.age) };
  }
  function scenario(s, o) {
    var n = { sex: s.sex, age: s.age, smoke: s.smoke && !o.stop,
      sbp: s.sbp - (o.dsbp || 0), nh: Math.max(0, s.nh - (o.dnh || 0)) };
    if (s.dm) {   // nie-HDL obniżamy kosztem cholesterolu całkowitego (HDL bez zmian)
      n.tc = s.tc - (o.dnh || 0); n.hdl = s.hdl;
      n.dm = { dage: s.dm.dage, hb: s.dm.hb - (o.dhba || 0), egfr: s.dm.egfr };
    }
    return evalRisk(n);
  }
  function groupLabel(g) {
    var man = g >= 2, sm = g % 2 === 1;
    return (man ? 'mężczyzna' : 'kobieta') + ', ' + (sm ? (man ? 'palący' : 'paląca') : (man ? 'niepalący' : 'niepaląca'));
  }

  /* ---------- fragment tabeli ---------- */
  // hl: [{ si, ni, cls }] – komórki do wyróżnienia
  function tableHtml(g, ai, age, hl, title, full) {   // title: widoczny tytuł, full: pełny opis dla czytników ekranu
    var blk = D.wartosci[D.wiek[ai]];
    function hc(kind, idx) {   // klasa nagłówka wiersza/kolumny przy podświetlonej komórce
      var c = '';
      hl.forEach(function (h) { if (h[kind] === idx) c += ' ' + h.cls.replace('is-', 'hl-'); });
      return c ? ' class="' + c.trim() + '"' : '';
    }
    var t = '<div class="sc2-tbl"><div class="sc2-tbl-title" aria-hidden="true">' + title + '</div>' +
      '<table class="sc2-t"><caption class="sr-only">' + (full || title) + '. Wiersze: ciśnienie skurczowe w mmHg, kolumny: nie-HDL w mg/dl; wartości to 10-letnie ryzyko w procentach.</caption>' +
      '<thead><tr><th class="corner" rowspan="2" scope="col">Ciśnienie skurczowe<small>mmHg</small></th><th colspan="4" scope="colgroup">Nie-HDL <small>mg/dl</small></th></tr><tr>' +
      NH.map(function (n, ni) { return '<th scope="col"' + hc('ni', ni).replace('class="', ' class="') + '>' + n.replace('<', '&lt;') + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var si = 3; si >= 0; si--) {
      t += '<tr><th scope="row"' + hc('si', si) + '>' + D.sbp[si].replace('-', '–') + '</th>';
      for (var ni = 0; ni < 4; ni++) {
        var v = blk[D.sbp[si]][g * 4 + ni], cls = 'r-' + CATS[catOf(v, age)].cls;
        hl.forEach(function (h) { if (h.si === si && h.ni === ni) cls += ' ' + h.cls; });
        t += '<td class="' + cls + '">' + v + '</td>';
      }
      t += '</tr>';
    }
    return t + '</tbody></table></div>';
  }
  function legendHtml(age) {
    var th = thresholds(age);
    return '<div class="sc2-legend">' +
      pill('r-low', '&lt;&nbsp;' + fmt(th[0]) + '%', CATS[0].name) +
      pill('r-high', fmt(th[0]) + '&nbsp;–&nbsp;&lt;&nbsp;' + fmt(th[1]) + '%', CATS[1].name) +
      pill('r-vhigh', '≥&nbsp;' + fmt(th[1]) + '%', CATS[2].name) + '</div>';
  }

  function chip(cat, cats) { cats = cats || CATS; return '<span class="sc2-chip r-' + cats[cat].cls + '">' + cats[cat].name + '</span>'; }
  /* legenda: pigułka z zakresem, obok opis kategorii; wiersze jeden pod drugim */
  function pill(cls, txt, name) {
    return '<div class="sc2-lg-row"><span class="' + cls + '">' + txt + '</span><span class="sc2-lg-d">' + name + '</span></div>';
  }
  function legendDHtml() {
    return '<div class="sc2-legend">' +
      pill('r-low', '&lt;&nbsp;5%', CATS_D[0].name) +
      pill('r-high', '5&nbsp;–&nbsp;&lt;&nbsp;10%', CATS_D[1].name) +
      pill('r-mid', '10&nbsp;–&nbsp;&lt;&nbsp;20%', CATS_D[2].name) +
      pill('r-vhigh', '≥&nbsp;20%', CATS_D[3].name) + '</div>';
  }

  /* ---------- odczyt formularza i wynik ---------- */
  function readState($root) {
    return $.extend({}, DEF, { unit: savedUnit() }, STATE);
  }
  function parse(st) {
    var out = { warn: [], errs: {}, missing: [], ok: false, s: null, nh: null, partial: false, dm: false, dmOp: false, egfr: null };
    var u = UNITS[st.unit] || UNITS.mgdl, inne = UNITS[st.unit === 'mmol' ? 'mgdl' : 'mmol'];
    var age = num(st.age), sbp = num(st.sbp), tc = num(st.tc), hdl = num(st.hdl);
    /* wartość spoza zakresu to zwykle pomylona jednostka */
    var zakres = function (v, name) {
      if (v === null) return null;
      var r = u[name];
      if (v >= r[0] && v <= r[1]) return v * u.f;
      out.errs[name] = 'Zakres ' + fmt2(r[0]) + '–' + fmt2(r[1]) + ' ' + u.label + '.' + (v >= inne[name][0] && v <= inne[name][1] ? ' Czy to wynik w ' + inne.label + '?' : '');
      return null;
    };
    tc = zakres(tc, 'tc'); hdl = zakres(hdl, 'hdl');
    if (st.age !== '') {
      if (age === null || age !== Math.floor(age)) { out.errs.age = 'Podaj wiek w pełnych latach.'; age = null; }
      else if (age < 40 || age > 89) { out.errs.age = 'Tabela obejmuje wiek 40–89 lat.'; age = null; }
    }
    if (st.sbp !== '' && (sbp === null || sbp < 70 || sbp > 260)) { out.errs.sbp = 'Ciśnienie skurczowe spoza zakresu 70–260 mmHg.'; sbp = null; }
    if (tc !== null && hdl !== null) {
      if (tc <= hdl) out.errs.hdl = 'Cholesterol całkowity musi być większy od HDL.';
      else out.nh = Math.round(tc - hdl);
      if (out.nh !== null) out.nhTxt = st.unit === 'mmol' ? fmt2((tc - hdl) / u.f) + ' mmol/l (' + out.nh + ' mg/dl)' : out.nh + ' mg/dl';
    }
    if (!st.sex) out.missing.push('płeć');
    if (age === null) out.missing.push('wiek');
    if (st.smoke === '') out.missing.push('nikotynizm');
    if (sbp === null) out.missing.push('ciśnienie skurczowe');
    if (tc === null) out.missing.push('cholesterol całkowity');
    if (hdl === null || out.errs.hdl) out.missing.push('HDL');
    out.age = age;
    out.partial = age !== null && !!st.sex && st.smoke !== '';
    /* cukrzyca typu 2: SCORE2-Diabetes w wieku 40–69 lat; od 70 lat SCORE2-OP (bez poprawki na cukrzycę) */
    var dmOn = st.dm === '1';
    out.dmOp = dmOn && age !== null && age >= 70;
    out.dm = dmOn && age !== null && age < 70;
    var dm = null;
    if (out.dm) {
      var dage = num(st.dage), hb = num(st.hba), eg = null;
      if (st.dage !== '' && (dage === null || dage !== Math.floor(dage) || dage < 18 || dage > age)) { out.errs.dage = 'Wiek rozpoznania: od 18 lat do bieżącego wieku.'; dage = null; }
      if (st.hba !== '' && (hb === null || hb < 4 || hb > 15)) { out.errs.hba = 'HbA1c spoza zakresu 4,0–15,0%.'; hb = null; }
      if (st.egm === 'cr') {
        var cr = num(st.cr);
        if (st.cr !== '' && (cr === null || cr < 0.1 || cr > 20)) { out.errs.cr = 'Kreatynina spoza zakresu 0,1–20 mg/dl.'; cr = null; }
        if (cr !== null && st.sex) {
          eg = R.tools.egfr.ckdEpi(st.sex, age, cr);
          out.egfr = eg;
          if (eg < 15 || eg > 150) { out.errs.cr = 'Wyliczone eGFR (' + Math.round(eg) + ') spoza zakresu 15–150 ml/min/1,73 m².'; eg = null; }
        }
      } else {
        eg = num(st.egfr);
        if (st.egfr !== '' && (eg === null || eg < 15 || eg > 150)) { out.errs.egfr = 'eGFR spoza zakresu 15–150 ml/min/1,73 m².'; eg = null; }
      }
      if (dage === null) out.missing.push('wiek rozpoznania cukrzycy');
      if (hb === null) out.missing.push('HbA1c');
      if (eg === null) out.missing.push(st.egm === 'cr' ? 'kreatynina' : 'eGFR');
      if (dage !== null && hb !== null && eg !== null) dm = { dage: dage, hb: hb, egfr: eg };
    }
    if (out.partial && sbp !== null && out.nh !== null && (!out.dm || dm)) {
      out.ok = true;
      out.s = { sex: st.sex, smoke: st.smoke === '1', age: age, sbp: sbp, nh: out.nh };
      if (out.dm) {
        out.s.tc = tc; out.s.hdl = hdl; out.s.dm = dm;
        out.warn.push('Model dotyczy prewencji pierwotnej: nie stosować przy rozpoznanej chorobie sercowo-naczyniowej ani ciężkim uszkodzeniu narządowym (m.in. eGFR poniżej 45 ml/min/1,73 m²).');
        if (dm.egfr < 45) out.warn.push('eGFR poniżej 45 ml/min/1,73 m² to ciężkie uszkodzenie narządowe – SCORE2-Diabetes nie ma tu zastosowania, wynik traktuj orientacyjnie.');
      } else {
        if (sbp < 100) out.warn.push('Ciśnienie skurczowe poniżej 100 mmHg – tabela nie obejmuje niższych wartości, użyto przedziału 100–119.');
        if (sbp >= 180) out.warn.push('Ciśnienie skurczowe ≥ 180 mmHg – tabela nie obejmuje wyższych wartości, użyto przedziału 160–179; ryzyko może być wyższe.');
        if (out.dmOp) out.warn.push('Cukrzyca typu 2: od 70 lat nie ma modelu SCORE2-Diabetes. Podano SCORE2-OP, który nie uwzględnia cukrzycy – ryzyko może być niedoszacowane.');
      }
    }
    return out;
  }

  function update($root) {
    var st = readState($root), p = parse(st);
    $root.find('.sc2-nh').text(p.nhTxt || '—');
    $root.find('.sc2-unit').text((UNITS[st.unit] || UNITS.mgdl).label + ' ⇄');
    $root.find('.sc2-stop').prop('hidden', st.smoke !== '1');
    $root.find('.sc2-dm').prop('hidden', !(st.dm === '1' && !p.dmOp));
    $root.find('.sc2-eg-in').prop('hidden', st.egm === 'cr');
    $root.find('.sc2-eg-cr').prop('hidden', st.egm !== 'cr');
    $root.find('.sc2-s-hba').prop('hidden', !p.dm);
    $root.find('.sc2-eg').text(p.egfr !== null ? Math.round(p.egfr) + ' ml/min/1,73 m²' : '—');
    /* suwaki: zakres zależy od pacjenta (cel nie niżej niż 100 mmHg / 70 mg/dl), opis podaje wartość docelową */
    [['dsbp', 'sbp', 100, 5, 'mmHg'], ['dnh', 'nh', 70, 10, 'mg/dl'], ['dhba', 'hb', 6, 0.1, '%']].forEach(function (c) {
      var $r = $root.find('[name="' + c[0] + '"]'), cur = p.ok ? (c[1] === 'hb' ? (p.dm ? p.s.dm.hb : null) : p.s[c[1]]) : null;
      if (cur !== null) {
        var mx = Math.max(0, Math.round(Math.floor((cur - c[2]) / c[3] + 1e-9) * c[3] * 10) / 10);
        $r.attr('max', mx);
        if (+st[c[0]] > mx) { st[c[0]] = mx; STATE[c[0]] = mx; }
        $r.val(st[c[0]]);
      }
      $r.prop('disabled', cur === null);
      var v = +st[c[0]], goal = cur !== null ? cur - v : null;
      $root.find('.sc2-out-' + c[0]).html(v && goal !== null ? 'do ' + fmt(goal) + '&nbsp;' + c[4] + ' <small>(−' + fmt(v) + ')</small>' : v ? '−' + fmt(v) + '&nbsp;' + c[4] : 'bez zmiany');
      $r.attr('aria-valuetext', v && goal !== null ? 'obniżenie do ' + fmt(goal) + ' ' + c[4] : v ? 'obniżenie o ' + fmt(v) + ' ' + c[4] : 'bez zmiany');
    });
    var $meta = $root.find('.sc2-meta'), $tbl = $root.find('.sc2-tables'), $res = $root.find('.sc2-result'), $int = $root.find('.sc2-int-res');
    // błędy pokazujemy pod polem dopiero po zakończeniu wpisywania (pełna długość pola lub wyjście z pola)
    ['age', 'sbp', 'tc', 'hdl', 'dage', 'hba', 'egfr', 'cr'].forEach(function (n) {
      var $in = $root.find('[name="' + n + '"]'), full = String(st[n]).length >= (+$in.attr('maxlength') || 99);
      var msg = p.errs[n] && (TOUCH[n] || full) ? p.errs[n] : '';
      $root.find('#sc2-err-' + n).text(msg);
      $in.attr('aria-invalid', msg ? 'true' : null).attr('aria-describedby', msg ? 'sc2-err-' + n : null);
    });
    $tbl.empty(); $meta.empty(); $res.empty(); $int.empty();
    $root.data('copy', '');
    $root.find('.sc2-int').toggleClass('is-off', !p.ok);
    if (!p.partial) {
      $res.html('<div class="sc2-empty">' + nb('Do odczytu brakuje: ' + p.missing.join(', ') + '.') + '</div>');
      return;
    }
    var age = p.age, ai = Math.floor((age - 40) / 5), g, base = null, dm = p.dm;
    var op = age >= 70, name = dm ? 'SCORE2-Diabetes' : op ? 'SCORE2-OP' : 'SCORE2', cats = dm ? CATS_D : CATS;
    var label = name + ', ' + D.wiek[ai].replace('-', '–') + ' lat';
    if (!p.ok) {
      if (dm) $meta.html(legendDHtml());
      else {
        g = (st.sex === 'M' ? 2 : 0) + (st.smoke === '1' ? 1 : 0);
        $tbl.html(tableHtml(g, ai, age, [], 'Wynik wyjściowy', label + ', ' + groupLabel(g)));
        $meta.html(legendHtml(age));
      }
      $res.html('<div class="sc2-empty">' + nb('Do odczytu brakuje: ' + p.missing.join(', ') + '.') + '</div>');
      return;
    }
    base = evalRisk(p.s); g = base.g;
    var act = { stop: !!(st.stop && p.s.smoke), dsbp: +st.dsbp || 0, dnh: +st.dnh || 0, dhba: dm ? (+st.dhba || 0) : 0 };
    var any = act.stop || act.dsbp > 0 || act.dnh > 0 || act.dhba > 0;
    var fin = any ? scenario(p.s, act) : null;
    var hl = [{ si: base.si, ni: base.ni, cls: 'is-base' }];
    var html = '';
    if (dm) { /* brak tabeli: wynik z wzoru */ }
    else if (fin && fin.g === base.g) {
      hl.push({ si: fin.si, ni: fin.ni, cls: 'is-target' });
      html = tableHtml(g, ai, age, hl, fin ? 'Wynik wyjściowy i po interwencjach' : 'Wynik wyjściowy', label + ', ' + groupLabel(g));
    } else {
      html = tableHtml(g, ai, age, hl, 'Wynik wyjściowy', label + ', ' + groupLabel(g));
      if (fin) html += tableHtml(fin.g, ai, age, [{ si: fin.si, ni: fin.ni, cls: 'is-target' }], 'Wynik po interwencjach', label + ', ' + groupLabel(fin.g));
    }
    var two = !dm && !(fin && fin.g === base.g) && !!fin;
    $tbl.html(html).toggleClass('sc2-two', two);
    $meta.html(dm ? legendDHtml() : legendHtml(age) + '<div class="sc2-keys"><span class="k-base">stan wyjściowy</span>' + (fin ? '<span class="k-target">po interwencjach</span>' : '') + '</div>');
    $res.html('<button type="button" class="sc2-val" title="Kliknij, aby skopiować" aria-label="10-letnie ryzyko sercowo-naczyniowe ' + base.v + '%. Kliknij, aby skopiować">' +
      '<span class="sc2-big">' + base.v + '<small>%</small></span><span class="sc2-ico" aria-hidden="true">' + icn('copy') + '</span></button><div class="sc2-res-txt"><div class="sc2-res-lbl">10-letnie ryzyko sercowo-naczyniowe (' + name + ')</div>' + chip(base.cat, cats) +
            p.warn.map(function (x) { return '<div class="sc2-note">' + nb(x) + '</div>'; }).join('') +
      '</div>');
    var copy = name + ': ' + base.v + '% – ryzyko ' + cats[base.cat].short;

    $root.data('copy', copy);
    /* ---------- interwencje ---------- */
    if (!any) return;
    var pills = [];
    function pill(lbl, r) {   // pojedyncza interwencja: kapsułka z wynikiem (jednolite tło, bez oceny kategorii)
      var d = r.v - base.v;
      pills.push('<li class="sc2-pill"><span class="sc2-pill-l">' + lbl + '</span><span class="sc2-pill-v"><b>' + r.v + '%</b>' +
        '<span class="sc2-pill-d ' + (d < 0 ? 'down' : d > 0 ? 'up' : '') + '">' + (d === 0 ? 'bez zmiany' : (d < 0 ? '−' : '+') + Math.abs(d) + '&nbsp;pkt&nbsp;proc.') + '</span></span>' +
        '</li>');
    }
    var parts = [];
    if (act.stop) parts.push(['Bez nikotynizmu', { stop: true }]);
    if (act.dsbp) parts.push(['Ciśnienie ' + (p.s.sbp - act.dsbp) + '&nbsp;mmHg', { dsbp: act.dsbp }]);
    if (act.dnh) parts.push(['Nie-HDL ' + Math.max(0, p.s.nh - act.dnh) + '&nbsp;mg/dl', { dnh: act.dnh }]);
    if (act.dhba) parts.push(['HbA1c ' + fmt(p.s.dm.hb - act.dhba) + '&nbsp;%', { dhba: act.dhba }]);
    if (parts.length > 1) parts.forEach(function (x) { pill(x[0], scenario(p.s, x[1])); });
    var diff = base.v - fin.v, rel = Math.round(diff / base.v * 100);
    var head = '<span class="sc2-int-lbl">Po interwencjach</span><span class="sc2-int-val">' + '<span class="sc2-int-from">' + base.v + '%</span> <span aria-hidden="true">→</span><span class="sr-only"> po interwencjach </span> <b class="sc2-int-to">' + fin.v + '%</b></span>' + chip(fin.cat, cats) +
      '<span class="sc2-int-d ' + (diff > 0 ? 'down' : diff < 0 ? 'up' : '') + '">' +
      (diff > 0 ? '−' + diff + '&nbsp;pkt&nbsp;proc. (względnie −' + rel + '%)' : diff < 0 ? '+' + (-diff) + '&nbsp;pkt&nbsp;proc.' : 'bez zmiany w&nbsp;' + (dm ? 'wyniku' : 'tabeli')) + '</span>';
    var hint = '';
    if (dm) hint = '<div class="sc2-note">' + nb('Przed zaokrągleniem w dół: ' + fmt(base.raw) + '% → ' + fmt(fin.raw) + '%.') + '</div>';
    else if (diff <= 0 && fin.si === base.si && fin.ni === base.ni && fin.g === base.g)
      hint = '<div class="sc2-note">' + nb('Tabela ma przedziały (ciśnienie skurczowe co 20 mmHg, nie-HDL co 50 mg/dl), więc mniejsza zmiana nie przesuwa wyniku.' +
        (p.s.nh - act.dnh < 150 && act.dnh ? ' Poniżej 150 mg/dl nie-HDL tabela nie pokazuje dalszego spadku ryzyka.' : '')) + '</div>';
    else if (fin.ni === 0 && p.s.nh - act.dnh < 150 && act.dnh)
      hint = '<div class="sc2-note">' + nb('Poniżej 150 mg/dl nie-HDL tabela nie pokazuje dalszego spadku ryzyka.') + '</div>';
    $int.html('<h3 class="sc2-h">Efekt interwencji</h3>' + (pills.length ? '<ul class="sc2-pills" aria-label="Wynik pojedynczych interwencji">' + pills.join('') + '</ul>' : '') +
      '<div class="sc2-int-head">' + head + '</div>' + hint);
  }

  /* ---------- widok ---------- */
  function seg(name, opts) {
    return '<div class="sc2-seg" role="radiogroup" aria-labelledby="sc2-l-' + name + '">' + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"><span>' + o[1] + '</span></label>';
    }).join('') + '</div>';
  }
  // pole z etykietą powiązaną z kontrolką (for/id); grupa przełączników dostaje etykietę przez aria-labelledby
  function field(lbl, ctrl, name, group) {
    return '<div class="sc2-f">' + (group ? '<span class="sc2-l" id="sc2-l-' + name + '">' + lbl + '</span>' : '<label class="sc2-l" for="sc2-' + name + '">' + lbl + '</label>') +
      ctrl + (group ? '' : '<div class="sc2-err" id="sc2-err-' + name + '" aria-live="polite"></div>') + '</div>';
  }
  /* jednostka cholesterolu jest przyciskiem: klik przełącza mg/dl i mmol/l w obu polach */
  function cholIn(name) {
    return numIn(name, 'mg/dl', '', ' maxlength="4"').replace('<span class="sc2-u">mg/dl</span>', '<button type="button" class="sc2-u sc2-unit" title="Kliknij, aby zmienić jednostkę"></button>');
  }
  function numIn(name, unit, ph, extra) {
    return '<span class="sc2-in"><input type="text" id="sc2-' + name + '" inputmode="decimal" autocomplete="off" name="' + name + '" placeholder="' + ph + '"' + (extra || '') + '><span class="sc2-u">' + unit + '</span></span>';
  }
  function range(name, lbl, max, step) {
    return '<div class="sc2-f"><label class="sc2-l" for="sc2-' + name + '">' + lbl + ' <output class="sc2-out-' + name + '" for="sc2-' + name + '"></output></label>' +
      '<input type="range" id="sc2-' + name + '" name="' + name + '" min="0" max="' + max + '" step="' + step + '" value="0"></div>';
  }

  function render() {
    return '<div class="sc2" data-tool="score2">' +
      '<div class="sc2-grid"><div class="sc2-col">' +
      '<section class="sc2-form" aria-label="Dane pacjenta"><div class="sc2-head"><h3 class="sc2-h">Dane pacjenta</h3><button type="button" class="btn btn-sm sc2-clear">Wyczyść formularz</button></div>' +
        field('Płeć', seg('sex', [['K', 'Kobieta'], ['M', 'Mężczyzna']]), 'sex', true) +
        field('Wiek', numIn('age', 'lat', '40–89', ' maxlength="2"'), 'age') +
        field('Cukrzyca typu 2', seg('dm', [['0', 'Nie'], ['1', 'Tak']]), 'dm', true) +
        field('Nikotynizm', seg('smoke', [['0', 'Nie'], ['1', 'Tak']]), 'smoke', true) +
        field('Ciśnienie skurczowe krwi', numIn('sbp', 'mmHg', '100–179', ' maxlength="3"'), 'sbp') +
        field('Cholesterol całkowity', cholIn('tc'), 'tc') +
        field('Cholesterol HDL', cholIn('hdl'), 'hdl') +
        '<div class="sc2-f sc2-calc"><span class="sc2-l">Nie-HDL</span><b class="sc2-nh">—</b></div>' +
        '<div class="sc2-dm" hidden>' +
          field('Wiek rozpoznania cukrzycy', numIn('dage', 'lat', '', ' maxlength="2"'), 'dage') +
          field('HbA1c', numIn('hba', '%', 'np. 7,0', ' maxlength="4"'), 'hba') +
          field('eGFR', seg('egm', [['egfr', 'eGFR'], ['cr', 'Kreatynina']]), 'egm', true) +
          '<div class="sc2-eg-in">' + field('Wartość eGFR', numIn('egfr', 'ml/min/1,73 m²', '', ' maxlength="3"'), 'egfr') + '</div>' +
          '<div class="sc2-eg-cr">' + field('Stężenie kreatyniny', numIn('cr', 'mg/dl', 'np. 1,0', ' maxlength="5"'), 'cr') +
            '<div class="sc2-f sc2-calc"><span class="sc2-l">eGFR (CKD-EPI 2021)</span><b class="sc2-eg">—</b></div></div>' +
          '<p class="sc2-hint">' + nb('eGFR powinno być wyliczone wzorem CKD-EPI (w publikacji modelu: wersja 2009). Po wybraniu „Kreatynina” kalkulator liczy je wzorem CKD-EPI 2021.') + '</p>' +
        '</div>' +
      '</section>' +
      '<section class="sc2-int" aria-label="Interwencje"><h3 class="sc2-h">Symulacja interwencji</h3><div class="sc2-ctl">' +
        '<label class="sc2-stop" hidden><input type="checkbox" name="stop"><span>Zaprzestanie nikotynizmu</span></label>' +
        range('dsbp', 'Obniżenie ciśnienia skurczowego', 100, 5) + range('dnh', 'Obniżenie nie-HDL', 200, 10) +
        '<div class="sc2-s-hba" hidden>' + range('dhba', 'Obniżenie HbA1c', 10, 0.1) + '</div>' +
      '</div></section></div>' +
      '<div class="sc2-col">' +
      '<section class="sc2-res" aria-label="Odczyt z tabeli"><div class="sc2-result" aria-live="polite"></div><div class="sc2-tables"></div><div class="sc2-meta"></div></section>' +
      '<section class="sc2-int-res" aria-label="Wynik interwencji" aria-live="polite"></section>' +
      '</div></div>' +
      '<p class="sc2-foot">' + nb('Dla osób bez rozpoznanej choroby sercowo-naczyniowej i hipercholesterolemii rodzinnej; region wysokiego ryzyka (Polska). SCORE2 i SCORE2-OP: wartość z komórki karty, bez interpolacji. SCORE2-Diabetes (cukrzyca typu 2, 40–69 lat): wynik z wzoru modelu, zaokrąglony w dół do całości. Nie zastępuje oceny klinicznej.') + '</p>' +
      '</div>';
  }

  /* ---------- obsługa ---------- */
  function bind($card) {
    var $root = $card.find('.sc2');
    if (!$root.length) return;
    function restore() {
      var st = readState($root);
      $root.find('[name="sex"]').prop('checked', false).filter('[value="' + st.sex + '"]').prop('checked', true);
      $root.find('[name="smoke"]').prop('checked', false).filter('[value="' + st.smoke + '"]').prop('checked', true);
      ['dm', 'egm'].forEach(function (n) { $root.find('[name="' + n + '"]').prop('checked', false).filter('[value="' + st[n] + '"]').prop('checked', true); });
      ['age', 'sbp', 'tc', 'hdl', 'dage', 'hba', 'egfr', 'cr'].forEach(function (n) { $root.find('[name="' + n + '"]').val(st[n]); });
      $root.find('[name="stop"]').prop('checked', !!st.stop);
      $root.find('[name="dsbp"]').val(st.dsbp); $root.find('[name="dnh"]').val(st.dnh); $root.find('[name="dhba"]').val(st.dhba);
    }
    function save() {
      var st = {};
      st.sex = $root.find('[name="sex"]:checked').val() || '';
      st.smoke = $root.find('[name="smoke"]:checked').val() || '';
      st.dm = $root.find('[name="dm"]:checked').val() || '0';
      st.egm = $root.find('[name="egm"]:checked').val() || 'egfr';
      st.unit = STATE.unit || savedUnit();
      ['age', 'sbp', 'tc', 'hdl', 'dage', 'hba', 'egfr', 'cr'].forEach(function (n) { st[n] = $.trim($root.find('[name="' + n + '"]').val()); });
      st.stop = $root.find('[name="stop"]').prop('checked');
      st.dsbp = +$root.find('[name="dsbp"]').val(); st.dnh = +$root.find('[name="dnh"]').val(); st.dhba = +$root.find('[name="dhba"]').val();
      STATE = st;
    }
    $root.on('click', '.sc2-unit', function () {
      save();
      STATE.unit = STATE.unit === 'mmol' ? 'mgdl' : 'mmol';
      try { localStorage.setItem(UNIT_KEY, STATE.unit); } catch (e) { /* bez pamięci jednostki */ }
      update($root);
    });
    $root.on('input change', 'input', function (ev) {
      if (ev.type === 'change') {
        /* „change” przychodzi przy opuszczeniu pola, czyli tuż przed kliknięciem np. „Kopiuj wynik”: przerysowanie wyniku w tym momencie
           podmieniłoby przycisk i kliknięcie by przepadło. Przerysowujemy więc tylko, gdy zmienia się widoczność błędu pod polem. */
        var first = !TOUCH[this.name];
        TOUCH[this.name] = true;
        if (!first || !parse(readState($root)).errs[this.name]) return;
      }
      save(); update($root);
    });
    $root.on('click', '.sc2-clear', function () { STATE = {}; TOUCH = {}; restore(); update($root); $root.find('[name="age"]').trigger('focus'); });
    $root.on('click', '.sc2-val', function () {
      var txt = $root.data('copy') || '', btn = this;
      if (!txt) return;
      App.copyText(txt).then(function () { App.copied(btn); App.toast('Skopiowano wynik'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    if (D) { restore(); update($root); return; }
    $root.find('.sc2-result').html('<div class="sc2-empty">Wczytywanie tabeli…</div>');
    loading = loading || DB.fetchText('score2.json');
    loading.then(function (d) { D = d; restore(); update($root); },
      function () { $root.find('.sc2-result').html('<div class="sc2-empty">Nie udało się wczytać danych SCORE2.</div>'); loading = null; });
  }

  R.tools.score2 = { reset: function () { STATE = {}; TOUCH = {}; }, render: render, bind: bind, lookup: lookup, scenario: scenario, data: function () { return D; } };
})();
