/* =========================================================
   kalendarz-doroslych.js – Kalendarz szczepień dorosłych wg wieku – narzędzie w kategorii „Szczepionki”
   Dane: wpis "narzedzia" w data/szczepionki.json (id, tytul, opis, zrodlo); sama tabela jest w ROWS poniżej.
   Układ współdzieli klasy .sc2-* (siatka, nagłówki, stopka); reszta ma prefiks .kd-.
   Kategorie zaleceń to kod danych z parą kolorów --vk-* (css/style.css).
   Podstawą jest kalendarz PTMR i Fundacji My Pacjenci; rozbieżności z kalendarzem szczepienia.info trafiają do pola "nz".
   ========================================================= */
/* global $, R */
(function () {
  var AGES = ['19–26', '27–49', '50–59', '60–64', '65+'];
  var CATS = {
    pref: 'Szczególnie zalecane w tym wieku',
    all: 'Zalecane wszystkim nieuodpornionym',
    risk: 'Przy czynnikach ryzyka',
    shared: 'Po wspólnej decyzji z pacjentem',
    ci: 'Przeciwwskazane w ciąży',
    def: 'Odroczyć do czasu po porodzie'
  };
  var CAT_ORDER = ['ci', 'def', 'pref', 'all', 'risk', 'shared'];
  /* szczepionki żywe (VZV, MMR): w trybie „ciąża” nigdy jako zalecenie */
  var LIVE_TXT = 'Szczepionka żywa – przeciwwskazana w ciąży. Zaszczepić przed planowaną ciążą lub po porodzie; po szczepieniu unikać zajścia w ciążę przez 1 miesiąc (ChPL).';
  /* tryb „ciąża”: zamiana zalecenia na przeciwwskazanie (ci) albo odroczenie (def) */
  function pregSeg(r, s) {
    if (r.live) return [s[0], s[1], 'ci', LIVE_TXT, 0];
    if (r.defer) return [s[0], s[1], 'def', r.defer, 0];
    return null;
  }

  /* przypisy z kalendarza PTMR: tytuł + lista (podlista w "sub") */
  var FN = {
    1: { t: 'Szczepionka przeciw grypie', text: 'Jeśli szczepionka o zwiększonej dawce antygenów jest niedostępna lub nieakceptowana, osoby w wieku 60 lat i starsze mogą otrzymać szczepionkę o standardowej dawce.' },
    2: { t: 'Pneumokoki, 19–49 lat: zalecane dla osób', items: ['z cukrzycą', 'z przewlekłą chorobą serca', 'z przewlekłą chorobą płuc', 'z przewlekłą chorobą wątroby', 'z przewlekłą chorobą nerek', 'z wyciekiem płynu mózgowo-rdzeniowego', 'z implantem ślimakowym lub zakwalifikowanym do jego wszczepienia', 'bez śledziony lub z upośledzonym jej działaniem', 'z zaburzeniami odporności', 'po przeszczepieniu', 'z chorobą układu krwiotwórczego', 'uzależnionych od alkoholu i palących papierosy'] },
    3: { t: 'Półpasiec, 19–49 lat: zalecane dla osób', items: ['z wrodzonym lub nabytym niedoborem odporności', 'z przewlekłą chorobą serca', 'z przewlekłą chorobą płuc', 'z przewlekłą chorobą wątroby', 'z przewlekłą chorobą nerek', 'z chorobą autoimmunologiczną', 'z cukrzycą', 'z depresją'] },
    4: { t: 'Kleszczowe zapalenie mózgu: zalecane dla osób', items: ['zatrudnionych przy eksploatacji lasu', 'stacjonującego wojska', 'funkcjonariuszy straży pożarnej i granicznej', 'rolników', 'młodzieży odbywającej staże i praktyki zawodowe', 'szczególnie często podejmujących aktywność fizyczną poza pomieszczeniami na świeżym powietrzu'] },
    5: { t: 'Meningokoki, 27–65+ lat: zalecane dla osób', items: ['z bliskim kontaktem z chorym lub materiałem zakaźnym (personel medyczny, pracownicy laboratorium)', 'przebywających w zbiorowiskach (przedszkola, żłobki, domy studenckie, internaty, koszary)', 'z zachowaniem sprzyjającym zakażeniu (intymne kontakty z nosicielem lub osobą chorą, np. głęboki pocałunek)', 'podróżujących', 'z wrodzonymi niedoborami odporności oraz z: dysfunkcją śledziony, nowotworem złośliwym, chorobą reumatyczną, przewlekłą chorobą nerek i wątroby, zakażonych wirusem HIV, leczonych ekulizumabem, przed i po przeszczepieniu szpiku leczonych immunosupresyjnie'] },
    6: { t: 'WZW A: zalecane dla osób', items: ['wyjeżdżających do krajów o wysokiej i pośredniej endemiczności zachorowań na WZW A', 'zatrudnionych przy produkcji i dystrybucji żywności, usuwaniu odpadów komunalnych i płynnych nieczystości oraz przy konserwacji urządzeń służących temu celowi', 'pracowników medycznych, w szczególności oddziałów zakaźnych, gastroenterologicznych, pediatrycznych'] },
    7: { t: 'WZW B: obowiązkowe dla osób', items: ['wcześniej nieszczepionych uczniów i studentów szkół i uczelni medycznych lub innych szkół prowadzących kształcenie związane z wykonywaniem zawodów w zakresie nauk medycznych lub nauk o zdrowiu', 'wcześniej nieszczepionych osób szczególnie narażonych na zakażenie w wyniku styczności z osobą zakażoną WZW typu B', 'osób zakażonych wirusem zapalenia wątroby typu C', 'wcześniej nieszczepionych osób wykonujących zawód medyczny narażonych na zakażenie', 'osób w fazie zaawansowanej choroby nerek oraz osób dializowanych', 'osób przed lub po przeszczepieniu komórek krwiotwórczych, narządów wewnętrznych, splenektomii, albo z asplenią, z zaburzeniami czynności śledziony', 'wcześniej nieszczepionych kobiet planujących ciążę'] }
  };

  /* segment: [od, do (indeksy AGES), kategoria, schemat, przypis, uwaga wg szczepienia.info] */
  var ROWS = [
    { id: 'grypa', n: 'Grypa', ab: 'IIV', segs: [
      [0, 1, 'all', '1 dawka co sezon', 0, 'najlepiej na początku sezonu infekcyjnego'],
      [2, 2, 'pref', '1 dawka co sezon', 0, 'najlepiej na początku sezonu infekcyjnego'],
      [3, 4, 'pref', '1 dawka szczepionki wysokodawkowej co sezon', 1, 'w przypadku niedostępności lub braku akceptacji: szczepionka standardowa'] ] },
    { id: 'pneumokoki', n: 'Pneumokoki', ab: 'PCV, PPSV', segs: [
      [0, 1, 'risk', '1 lub 2 dawki', 2],
      [2, 2, 'pref', '1 lub 2 dawki', 0, '1 dawka PCV-13 lub PCV-20'],
      [3, 3, 'pref', '1 lub 2 dawki', 0, '1 dawka PCV-13 lub PCV-20'],
      [4, 4, 'pref', '1 lub 2 dawki', 0, '1 dawka PCV-13 + PPSV-23 lub 1 dawka PCV-20'] ] },
    { id: 'covid', n: 'COVID-19', ab: '', segs: [
      [0, 2, 'all', 'schemat zależy od dostępnych obecnie preparatów'],
      [3, 4, 'pref', 'schemat zależy od dostępnych obecnie preparatów'] ] },
    { id: 'rsv', n: 'RSV', ab: 'syncytialny wirus oddechowy', segs: [
      [2, 2, 'risk', '1 dawka u osób ze zwiększonym ryzykiem zachorowania'],
      [3, 4, 'all', '1 dawka'] ],
      preg: [0, 1, 'risk', '1 dawka w 32.–36. tygodniu ciąży'] },
    { id: 'tdap', n: 'Tężec, błonica, krztusiec', ab: 'Tdap', segs: [
      [0, 4, 'all', 'Tdap co 10 lat'] ],
      preg: [0, 1, 'risk', '1 dawka Tdap w III trymestrze każdej ciąży'] },
    { id: 'ospa', n: 'Ospa wietrzna', ab: 'VZV', live: true, segs: [
      [0, 4, 'all', '2 dawki (osoby, które nie chorowały na ospę wietrzną i nie były szczepione)'] ] },
    { id: 'polpasiec', n: 'Półpasiec', ab: 'RZV', defer: 'Brak danych o stosowaniu w ciąży – zaszczepić po porodzie (ChPL).', segs: [
      [0, 1, 'risk', '2 dawki', 3, 'w odstępie 2–6 miesięcy'],
      [2, 4, 'pref', '2 dawki', 0, 'w odstępie 2–6 miesięcy'] ] },
    { id: 'hpv', n: 'HPV', ab: 'ludzki wirus brodawczaka', defer: 'Nie szczepić w ciąży – rozpocząć lub dokończyć schemat po porodzie (ChPL).', segs: [
      [0, 0, 'all', '3 dawki'],
      [1, 1, 'shared', '3 dawki (po rozmowie z lekarzem o korzyściach ze szczepienia)'] ] },
    { id: 'mmr', n: 'Odra, świnka, różyczka', ab: 'MMR', live: true, segs: [
      [0, 4, 'all', '1 lub 2 dawki (osoby nieszczepione wcześniej)', 0, 'wg szczepienia.info: 2 dawki u osób, które nie chorowały na odrę lub różyczkę i nie były szczepione'] ] },
    { id: 'kzm', n: 'Kleszczowe zapalenie mózgu', ab: 'KZM', segs: [
      [0, 4, 'risk', '3 dawki, następnie dawka przypominająca co 3–5 lat', 4] ] },
    { id: 'mening', n: 'Meningokoki', ab: 'MenB, MenACWY', segs: [
      [0, 0, 'pref', 'liczba dawek zależy od preparatu', 0, 'wg szczepienia.info: 1 lub 2 dawki, tylko przy czynnikach ryzyka'],
      [1, 4, 'risk', 'liczba dawek zależy od preparatu', 5, 'wg szczepienia.info: 1 lub 2 dawki'] ] },
    { id: 'wzwa', n: 'WZW A', ab: 'HAV', segs: [
      [0, 4, 'risk', '2 dawki (lub 3 dawki przy preparacie łączonym WZW A + WZW B)', 6] ] },
    { id: 'wzwb', n: 'WZW B', ab: 'HBV', segs: [
      [0, 4, 'all', '3 dawki (lub 4 dawki w schemacie przyspieszonym); dla wybranych grup obowiązkowe', 7] ] }
  ];

  var STATE = { age: -1, view: 'tabela', preg: false };

  /* spójnik/przyimek jednoliterowy nie może zostać na końcu wiersza */
  function nb(s) { return s.replace(/(^|[\s>(])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function esc(s) { return R.esc ? R.esc(s) : String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* numer przypisu z dymkiem: tytuł + treść przypisu (dymek obsługuje App.showTip przez data-tip) */
  function sup(n) {
    if (!n) return '';
    var f = FN[n];
    var tip = '<div class="cheat-tip"><div class="md-h">' + esc(f.t) + '</div>' +
      (f.text ? '<p>' + nb(esc(f.text)) + '</p>' : '<ul>' + f.items.map(function (i) { return '<li>' + nb(esc(i)) + '</li>'; }).join('') + '</ul>') + '</div>';
    return '<sup class="kd-sup" data-tip="' + esc(tip) + '">' + n + '</sup>';
  }

  function ageOf(years) { return years < 19 ? -1 : years <= 26 ? 0 : years <= 49 ? 1 : years <= 59 ? 2 : years <= 64 ? 3 : 4; }

  function fnBlock(n, open) {
    var f = FN[n];
    return '<details class="kd-fn"' + (open ? ' open' : '') + '><summary>' + esc(f.t) + '</summary>' +
      (f.text ? '<p>' + nb(esc(f.text)) + '</p>' : '<ul>' + f.items.map(function (i) { return '<li>' + nb(esc(i)) + '</li>'; }).join('') + '</ul>') + '</details>';
  }

  /* ---------- widok „dla wieku” ---------- */
  function items(a) {
    var out = [];
    ROWS.forEach(function (r) {
      r.segs.forEach(function (s) {
        if (a < s[0] || a > s[1]) return;
        var ps = STATE.preg && pregSeg(r, s);
        out.push({ r: r, s: ps || s, preg: false });
      });
      if (STATE.preg && r.preg && a >= r.preg[0] && a <= r.preg[1]) out.push({ r: r, s: r.preg.concat([0]), preg: true });
    });
    return out;
  }
  function itemHtml(it) {
    var s = it.s, r = it.r;
    return '<li class="kd-it"><div class="kd-it-h"><span class="kd-it-n">' + esc(r.n) + (it.preg ? ' <span class="kd-preg">w ciąży</span>' : '') + '</span>' +
      (r.ab ? '<span class="kd-it-ab">' + esc(r.ab) + '</span>' : '') + '</div>' +
      '<div class="kd-it-s">' + nb(esc(s[3])) + sup(s[4]) + '</div>' +
      (s[5] ? '<div class="kd-it-nz">' + nb(esc(s[5])) + '</div>' : '') +
      (s[4] ? fnBlock(s[4]) : '') + '</li>';
  }
  function listView() {
    var a = STATE.age, its = items(a);
    if (a < 0) return '<div class="sc2-empty">Wybierz wiek pacjenta po lewej, a pokażę szczepienia zalecane w tym przedziale.</div>';
    var h = '<h3 class="sc2-h">Wiek ' + AGES[a] + ' lat</h3>';
    CAT_ORDER.forEach(function (c) {
      var g = its.filter(function (x) { return x.s[2] === c; });
      if (!g.length) return;
      h += '<section class="kd-grp kd-' + c + '" aria-label="' + CATS[c] + '"><h4 class="kd-grp-h"><span class="kd-dot" aria-hidden="true"></span>' + CATS[c] + '<span class="kd-n">' + g.length + '</span></h4>' +
        '<ul class="kd-its">' + g.map(itemHtml).join('') + '</ul></section>';
    });
    return h;
  }

  /* ---------- widok „cała tabela” ---------- */
  function rowCells(segs, a) {
    var h = '', i = 0;
    segs.slice().sort(function (x, y) { return x[0] - y[0]; }).forEach(function (s) {
      if (s[0] > i) h += '<td colspan="' + (s[0] - i) + '" class="kd-void"></td>';
      var sel = a >= s[0] && a <= s[1];
      h += '<td colspan="' + (s[1] - s[0] + 1) + '" class="kd-c kd-' + s[2] + (a >= 0 && !sel ? ' is-dim' : '') + '">' +
        '<span class="kd-c-t">' + nb(esc(s[3])) + sup(s[4]) + '</span><span class="kd-c-k">' + CATS[s[2]] + '</span></td>';
      i = s[1] + 1;
    });
    if (i < 5) h += '<td colspan="' + (5 - i) + '" class="kd-void"></td>';
    return h;
  }
  function tableView() {
    var a = STATE.age;
    var h = '<div class="kd-tw"><table class="kd-t"><thead><tr><th class="kd-corner">Szczepienie</th>' +
      AGES.map(function (g, i) { return '<th scope="col" class="' + (i === a ? 'is-sel' : '') + '">' + g + '</th>'; }).join('') + '</tr></thead><tbody>';
    ROWS.forEach(function (r) {
      var segs = !STATE.preg ? r.segs : r.live ? [[0, 4, 'ci', 'szczepionka żywa – przeciwwskazana w ciąży']] :
        r.defer ? r.segs.map(function (x) { return [x[0], x[1], 'def', 'odroczyć do czasu po porodzie']; }) : r.segs;
      h += '<tr><th scope="row"><span class="kd-rn">' + esc(r.n) + '</span>' + (r.ab ? '<span class="kd-ra">' + esc(r.ab) + '</span>' : '') + '</th>' + rowCells(segs, a) + '</tr>';
      if (r.preg) h += '<tr class="kd-pr"><th scope="row"><span class="kd-preg">w ciąży</span></th>' + rowCells([r.preg], a) + '</tr>';
    });
    h += '</tbody></table></div><h3 class="sc2-h kd-fnh">Przypisy: kto się kwalifikuje</h3><div class="kd-fns">' +
      [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<div class="kd-fnw"><span class="kd-fnn">' + n + '</span>' + fnBlock(n) + '</div>'; }).join('') + '</div>';
    return h;
  }

  function legend() {
    return '<ul class="kd-legend" aria-label="Znaczenie kolorów">' + CAT_ORDER.map(function (c) {
      return '<li class="kd-' + c + '"' + (c === 'ci' || c === 'def' ? ' hidden' : '') + '><span class="kd-dot" aria-hidden="true"></span>' + CATS[c] + (c === 'ci' ? ' (szczepionki żywe)' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function update($root) {
    $root.find('.kd-age input').each(function () { this.checked = (+this.value === STATE.age); });
    $root.find('.kd-tab').each(function () { var on = $(this).data('v') === STATE.view; $(this).toggleClass('is-on', on).attr('aria-selected', on ? 'true' : 'false'); });
    $root.attr('data-view', STATE.view);
    $root.find('.kd-legend .kd-ci, .kd-legend .kd-def').prop('hidden', !STATE.preg);
    $root.find('.kd-out').html(STATE.view === 'wiek' ? listView() : tableView());
    var hint = STATE.preg && STATE.age > 1;
    $root.find('.kd-pg-hint').text(hint ? 'Szczepienia w ciąży dotyczą wieku 19–49 lat.' : '').prop('hidden', !hint);
  }

  function render() {
    return '<div class="kd sc2" data-view="' + STATE.view + '"><div class="sc2-grid"><div class="sc2-col">' +
      '<section class="sc2-form kd-form" aria-label="Pacjent"><div class="sc2-head"><h3 class="sc2-h">Wiek pacjenta</h3><button type="button" class="btn btn-sm kd-clear">Wyczyść</button></div>' +
        '<div class="kd-age" role="radiogroup" aria-label="Przedział wieku">' + AGES.map(function (g, i) {
          return '<label><input type="radio" name="kd-age" value="' + i + '"><span>' + g + (i === 4 ? '' : '') + ' <small>lat</small></span></label>';
        }).join('') + '</div>' +
        '<label class="kd-yrs"><span class="sc2-l">lub wpisz wiek</span><input type="text" inputmode="numeric" autocomplete="off" maxlength="3" name="kd-yrs" placeholder="np. 58" aria-label="Wiek w latach"></label>' +
        '<div class="kd-yrs-err sc2-err" aria-live="polite"></div>' +
        '<label class="kd-pg"><input type="checkbox" name="kd-preg"><span>Pacjentka w ciąży</span></label><div class="kd-pg-hint sc2-note" aria-live="polite" hidden></div>' +
      '</section>' + legend() + '</div>' +
      '<div class="sc2-col"><div class="kd-tabs" role="tablist" aria-label="Widok">' +
        '<button type="button" role="tab" class="kd-tab" data-v="wiek">Dla wybranego wieku</button><button type="button" role="tab" class="kd-tab" data-v="tabela">Cała tabela</button></div>' +
      '<section class="sc2-res kd-out" aria-live="polite"></section></div></div>' +
      '<p class="sc2-foot">' + nb('Zalecenia wg kalendarzy PTMR i szczepienia.info; nie zastępują oceny klinicznej ani aktualnego Programu Szczepień Ochronnych. Schematy podane orientacyjnie, szczegóły w ChPL preparatu.') + '</p></div>';
  }

  function bind($card) {
    var $root = $card.find('.kd');
    if (!$root.length) return;
    $root.on('change', '.kd-age input', function () {
      STATE.age = +this.value; STATE.view = 'wiek'; $root.find('[name="kd-yrs"]').val(''); $root.find('.kd-yrs-err').text(''); update($root);
    });
    $root.on('input', '[name="kd-yrs"]', function () {
      var v = this.value.replace(/\D/g, ''), n = +v;
      if (v !== this.value) this.value = v;
      if (!v) { $root.find('.kd-yrs-err').text(''); return; }
      if (n < 19 || n > 120) { $root.find('.kd-yrs-err').text(n < 19 && v.length >= 2 ? 'Kalendarz dotyczy osób od 19. roku życia.' : (n > 120 ? 'Nieprawidłowy wiek.' : '')); return; }
      $root.find('.kd-yrs-err').text('');
      STATE.age = ageOf(n); STATE.view = 'wiek'; update($root);
    });
    $root.on('change', '[name="kd-preg"]', function () { STATE.preg = this.checked; update($root); });
    $root.on('click', '.kd-tab', function () { STATE.view = $(this).data('v'); update($root); });
    $root.on('click', '.kd-clear', function () {
      STATE = { age: -1, view: 'tabela', preg: false };
      $root.find('[name="kd-yrs"]').val(''); $root.find('[name="kd-preg"]').prop('checked', false); update($root);
    });
    $root.find('[name="kd-preg"]').prop('checked', STATE.preg);
    update($root);
  }

  R.tools['kalendarz-doroslych'] = { render: render, bind: bind };
})();
