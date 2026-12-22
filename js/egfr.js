/* =========================================================
   egfr.js – Kalkulator eGFR (CKD-EPI 2021, MDRD, Cockroft-Gault) – narzędzie w sekcji „Inne”
   Dane: wpis w data/sciagi-ogolne.json ("narzedzia"); wzory liczone w przeglądarce.
   Układ i pola formularza współdzielą klasy .sc2-* ze SCORE2; wynik ma własne klasy .eg-*.
   ========================================================= */
/* global $, R, App, icn */
(function () {
  /* dane pacjenta trzymamy tylko w pamięci strony: po odświeżeniu nie wracają, a „Wyczyść formularz” czyści je od razu */
  var STATE = {}, TOUCH = {};
  var DEF = { sex: '', race: 'N', age: '', cr: '', wt: '' };

  /* kategorie G wg KDIGO (eGFR w ml/min/1,73 m²) */
  var CATS = [
    { min: 90, g: 'G1', txt: 'prawidłowy lub zwiększony eGFR' },
    { min: 60, g: 'G2', txt: 'nieznacznie zmniejszony eGFR' },
    { min: 45, g: 'G3a', txt: 'nieznacznie do umiarkowanie zmniejszony eGFR' },
    { min: 30, g: 'G3b', txt: 'umiarkowanie do znacznie zmniejszonego eGFR' },
    { min: 15, g: 'G4', txt: 'znacznie zmniejszony eGFR' },
    { min: -Infinity, g: 'G5', txt: 'schyłkowa niewydolność nerek' }
  ];
  function catOf(v) { for (var i = 0; i < CATS.length; i++) if (v >= CATS[i].min) return CATS[i]; return CATS[CATS.length - 1]; }

  /* spójnik/przyimek jednoliterowy nie może zostać na końcu wiersza */
  function nb(s) { return s.replace(/(^|[\s>])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  /* CKD-EPI 2021 (Inker i wsp.), kreatynina w mg/dl, wynik w ml/min/1,73 m² */
  function ckdEpi(sex, age, cr) {
    var k = sex === 'K' ? 0.7 : 0.9, a = sex === 'K' ? -0.241 : -0.302, r = cr / k;
    return 142 * Math.pow(Math.min(r, 1), a) * Math.pow(Math.max(r, 1), -1.200) * Math.pow(0.9938, age) * (sex === 'K' ? 1.012 : 1);
  }
  /* MDRD (4-zmienne, 175), kreatynina w mg/dl, wynik w ml/min/1,73 m² */
  function mdrd(sex, age, cr, black) {
    return 175 * Math.pow(cr, -1.154) * Math.pow(age, -0.203) * (sex === 'K' ? 0.742 : 1) * (black ? 1.212 : 1);
  }
  /* Cockroft-Gault, masa w kg, kreatynina w mg/dl, wynik w ml/min (bez normalizacji do 1,73 m²) */
  function cockroftGault(sex, age, cr, wt) {
    return (140 - age) * wt / (72 * cr) * (sex === 'K' ? 0.85 : 1);
  }

  function readState() { return $.extend({}, DEF, STATE); }
  function parse(st) {
    var out = { errs: {}, missing: [], sex: st.sex, age: null, cr: null, wt: null, ok: false };
    var age = num(st.age), cr = num(st.cr), wt = num(st.wt);
    if (st.age !== '') {
      if (age === null || age !== Math.floor(age)) { out.errs.age = 'Podaj wiek w pełnych latach.'; age = null; }
      else if (age < 18) { out.errs.age = 'Wzór dotyczy osób dorosłych (od 18 lat).'; age = null; }
      else if (age > 120) { out.errs.age = 'Wiek spoza zakresu 18–120 lat.'; age = null; }
    }
    if (st.cr !== '' && (cr === null || cr < 0.1 || cr > 20)) { out.errs.cr = 'Kreatynina spoza zakresu 0,1–20 mg/dl.'; cr = null; }
    if (st.wt !== '' && (wt === null || wt < 20 || wt > 300)) { out.errs.wt = 'Masa ciała spoza zakresu 20–300 kg.'; wt = null; }
    if (!st.sex) out.missing.push('płeć');
    if (age === null) out.missing.push('wiek');
    if (cr === null) out.missing.push('kreatynina');
    out.age = age; out.cr = cr; out.wt = wt;
    out.black = st.race === 'T';
    out.ok = !!st.sex && age !== null && cr !== null;
    return out;
  }

  function row(name, v, unit) {
    var n = Math.round(v), c = catOf(n), txt = n + ' ' + unit;
    return '<div class="eg-row"><div class="eg-name">' + name + '</div>' +
      '<button type="button" class="eg-val" data-copy="' + txt + '" title="Kliknij, aby skopiować" aria-label="' + name + ': ' + txt + '. Kliknij, aby skopiować">' +
        '<span class="eg-num">' + n + '</span><span class="eg-unit">' + unit + '</span><span class="eg-ico" aria-hidden="true">' + icn('copy') + '</span></button>' +
      '<div class="eg-cat"><span class="eg-chip">' + c.g + '</span><span class="eg-cat-txt">' + c.txt + '</span></div></div>';
  }

  function update($root) {
    var st = readState(), p = parse(st), $res = $root.find('.eg-result');
    ['age', 'cr', 'wt'].forEach(function (n) {
      var $in = $root.find('[name="' + n + '"]'), full = String(st[n]).length >= (+$in.attr('maxlength') || 99);
      var msg = p.errs[n] && (TOUCH[n] || full) ? p.errs[n] : '';
      $root.find('#eg-err-' + n).text(msg);
      $in.attr('aria-invalid', msg ? 'true' : null).attr('aria-describedby', msg ? 'eg-err-' + n : null);
    });
    if (!p.ok) {
      $res.html('<div class="sc2-empty">' + nb('Do odczytu brakuje: ' + p.missing.join(', ') + '.') + '</div>');
      return;
    }
    var h = row('CKD-EPI 2021', ckdEpi(p.sex, p.age, p.cr), 'ml/min/1,73 m²') +
      row('MDRD', mdrd(p.sex, p.age, p.cr, p.black), 'ml/min/1,73 m²');
    if (p.wt !== null) {
      h += row('Cockroft-Gault', cockroftGault(p.sex, p.age, p.cr, p.wt), 'ml/min') +
        '<div class="sc2-note">' + nb('Wzór Cockrofta-Gaulta daje klirens w ml/min, bez normalizacji do 1,73 m²; liczony z aktualnej masy ciała. Kategorię G przypisano wg tych samych progów.') + '</div>';
    } else if (st.wt === '') {
      h += '<div class="eg-hint">' + nb('Podaj masę ciała, aby obliczyć eGFR ze wzoru Cockrofta-Gaulta.') + '</div>';
    }
    $res.html(h);
  }

  /* ---------- widok ---------- */
  function seg(name, opts) {
    return '<div class="sc2-seg" role="radiogroup" aria-labelledby="eg-l-' + name + '">' + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"><span>' + o[1] + '</span></label>';
    }).join('') + '</div>';
  }
  function field(lbl, ctrl, name, group) {
    return '<div class="sc2-f">' + (group ? '<span class="sc2-l" id="eg-l-' + name + '">' + lbl + '</span>' : '<label class="sc2-l" for="eg-' + name + '">' + lbl + '</label>') +
      ctrl + (group ? '' : '<div class="sc2-err" id="eg-err-' + name + '" aria-live="polite"></div>') + '</div>';
  }
  function numIn(name, unit, ph, extra) {
    return '<span class="sc2-in"><input type="text" id="eg-' + name + '" inputmode="decimal" autocomplete="off" name="' + name + '" placeholder="' + ph + '"' + (extra || '') + '><span class="sc2-u">' + unit + '</span></span>';
  }

  function render() {
    return '<div class="eg" data-tool="egfr"><div class="sc2-grid"><div class="sc2-col">' +
      '<section class="sc2-form" aria-label="Dane pacjenta"><div class="sc2-head"><h3 class="sc2-h">Dane pacjenta</h3><button type="button" class="btn btn-sm eg-clear">Wyczyść formularz</button></div>' +
        field('Płeć', seg('sex', [['K', 'Kobieta'], ['M', 'Mężczyzna']]), 'sex', true) +
        field('Rasa czarna<br><small>(MDRD)</small>', seg('race', [['N', 'Nie'], ['T', 'Tak']]), 'race', true) +
        field('Wiek', numIn('age', 'lat', '18–120', ' maxlength="3"'), 'age') +
        field('Stężenie kreatyniny', numIn('cr', 'mg/dl', 'np. 1,0', ' maxlength="5"'), 'cr') +
        field('Masa ciała<br><small>(Cockroft-Gault)</small>', numIn('wt', 'kg', 'opcjonalnie', ' maxlength="5"'), 'wt') +
      '</section></div>' +
      '<div class="sc2-col"><section class="sc2-res" aria-label="Wynik"><div class="eg-result" aria-live="polite"></div></section></div></div>' +
      '<p class="sc2-foot">' + nb('Wzory dla osób dorosłych. Wynik jest oszacowaniem i nie zastępuje oceny klinicznej.') + '</p></div>';
  }

  /* ---------- obsługa ---------- */
  function bind($card) {
    var $root = $card.find('.eg');
    if (!$root.length) return;
    function restore() {
      var st = readState();
      $root.find('[name="sex"]').prop('checked', false).filter('[value="' + st.sex + '"]').prop('checked', true);
      $root.find('[name="race"]').prop('checked', false).filter('[value="' + st.race + '"]').prop('checked', true);
      ['age', 'cr', 'wt'].forEach(function (n) { $root.find('[name="' + n + '"]').val(st[n]); });
    }
    function save() {
      var st = {};
      st.sex = $root.find('[name="sex"]:checked').val() || '';
      st.race = $root.find('[name="race"]:checked').val() || 'N';
      ['age', 'cr', 'wt'].forEach(function (n) { st[n] = $.trim($root.find('[name="' + n + '"]').val()); });
      STATE = st;
    }
    $root.on('input change', 'input', function (ev) {
      if (ev.type === 'change') {
        /* „change” przychodzi przy opuszczeniu pola, czyli tuż przed kliknięciem wyniku do skopiowania: przerysowanie w tym momencie
           podmieniłoby przycisk i kliknięcie by przepadło. Przerysowujemy więc tylko, gdy zmienia się widoczność błędu pod polem. */
        var first = !TOUCH[this.name];
        TOUCH[this.name] = true;
        if (this.type === 'radio') { save(); update($root); return; }
        if (!first || !parse(readState()).errs[this.name]) return;
      }
      save(); update($root);
    });
    $root.on('click', '.eg-clear', function () { STATE = {}; TOUCH = {}; restore(); update($root); $root.find('[name="age"]').trigger('focus'); });
    $root.on('click', '.eg-val', function () {
      var txt = $(this).attr('data-copy') || '', btn = this;
      if (!txt) return;
      App.copyText(txt).then(function () { App.copied(btn); App.toast('Skopiowano wynik'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    restore(); update($root);
  }

  R.tools.egfr = { reset: function () { STATE = {}; TOUCH = {}; }, render: render, bind: bind, ckdEpi: ckdEpi, mdrd: mdrd, cockroftGault: cockroftGault, catOf: catOf };
})();
