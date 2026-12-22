/* =========================================================
   ciaza.js – Kalkulator wieku ciążowego (szczepienia w ciąży) – narzędzie w kategorii „Szczepionki”
   Dane: wpis "narzedzia" w data/szczepionki.json; okna szczepień zapisane w WINDOWS poniżej.
   Układ i pola formularza współdzielą klasy .sc2-* ze SCORE2; wynik ma własne klasy .gw-*.
   ========================================================= */
/* global $, R */
(function () {
  /* dane trzymamy tylko w pamięci strony; data odniesienia = dziś, dopóki użytkownik jej nie zmieni */
  var STATE = {}, TOUCH = {}, REF_SET = false;
  var DAY = 86400000;
  var FIELDS = ['td', 'tm', 'ty', 'rd', 'rm', 'ry'];

  /* okna szczepień: tygodnie od–do włącznie (do = do końca tygodnia, czyli +6) */
  var WINDOWS = [
    { name: 'Boostrix (dTpa)', from: 27, to: 36, note: 'W ciąży zagrożonej przedwczesnym porodem już po&nbsp;20.&nbsp;tc. (decyduje lekarz prowadzący ciążę).' },
    { name: 'Abrysvo', parts: [{ lbl: 'ChPL', from: 24, to: 36 }, { lbl: 'rekomendacja ginekologiczna', from: 32, to: 36 }] }
  ];

  /* spójnik/przyimek jednoliterowy nie może zostać na końcu wiersza */
  function nb(s) { return s.replace(/(^|[\s>])([aiouwzAIOUWZ]) /g, '$1$2&nbsp;'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(ms) { var d = new Date(ms); return pad(d.getUTCDate()) + '.' + pad(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + '&nbsp;r.'; }
  function today() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function plDays(n) { return n + (n === 1 ? ' dzień' : ' dni'); }

  /* data z trzech pól → ms UTC albo komunikat błędu */
  function readDate(d, m, y, what) {
    var r = { empty: !d && !m && !y, ms: null, err: '' };
    if (r.empty) return r;
    if (!d || !m || y.length < 4) return r; /* jeszcze nie wpisano całości */
    var dd = +d, mm = +m, yy = +y, ms = Date.UTC(yy, mm - 1, dd), c = new Date(ms);
    if (!/^\d+$/.test(d + m + y) || yy < 1900 || yy > 2100 || c.getUTCFullYear() !== yy || c.getUTCMonth() !== mm - 1 || c.getUTCDate() !== dd) {
      r.err = 'Nieprawidłowa ' + what + '.';
    } else r.ms = ms;
    return r;
  }

  function parse(st) {
    var t = readDate(st.td, st.tm, st.ty, 'data terminu porodu');
    var r = REF_SET ? readDate(st.rd, st.rm, st.ry, 'data odniesienia') : { ms: today(), err: '', empty: false };
    return { t: t, r: r, ok: t.ms !== null && r.ms !== null };
  }

  function trimester(d) { return d < 98 ? 'I trymestr' : d < 196 ? 'II trymestr' : 'III trymestr'; }

  /* stan okna względem daty odniesienia */
  function winState(x, start, ref) {
    var from = start + x.from * 7 * DAY, to = start + (x.to * 7 + 6) * DAY, r = { from: from, to: to, now: false };
    if (ref < from) r.st = 'za ' + plDays(Math.round((from - ref) / DAY));
    else if (ref > to) r.st = 'okno minęło';
    else { r.st = 'teraz, jeszcze ' + plDays(Math.round((to - ref) / DAY) + 1); r.now = true; }
    return r;
  }
  /* wiersz szczepionki; „parts” = kilka okien jednej szczepionki (np. ChPL i rekomendacja) w jednym wierszu */
  function windowRow(w, start, ref) {
    var parts = w.parts || [{ from: w.from, to: w.to }], any = false;
    var cells = parts.map(function (x) {
      var s = winState(x, start, ref), lbl = x.lbl ? '<span class="gw-pl">' + x.lbl + '</span>' : '';
      any = any || s.now;
      return {
        wk: '<div class="gw-part">' + lbl + '<span class="gw-wks">' + x.from + '+0&nbsp;–&nbsp;' + x.to + '+6&nbsp;tc.</span><span class="gw-dt">' + fmt(s.from) + ' – ' + fmt(s.to) + '</span></div>',
        st: '<div class="gw-part">' + lbl + '<span class="gw-s' + (s.now ? ' is-now' : '') + '">' + s.st + '</span></div>'
      };
    });
    var cls = any ? ' is-now' : '';
    return '<tr class="gw-w' + cls + '"><th scope="row"><span class="gw-n">' + w.name + '</span>' + (w.tag ? ' <span class="gw-tag">' + w.tag + '</span>' : '') + '</th>' +
      '<td class="gw-wk">' + cells.map(function (c) { return c.wk; }).join('') + '</td>' +
      '<td class="gw-st">' + cells.map(function (c) { return c.st; }).join('') + '</td></tr>' +
      (w.note ? '<tr class="gw-note-row' + cls + '"><td colspan="3">' + nb(w.note) + '</td></tr>' : '');
  }
  /* grypa i COVID-19: bez ograniczeń tygodniowych, więc w trakcie ciąży zawsze „teraz” */
  function anyRow() {
    return ['Grypa', 'COVID-19'].map(function (name) {
      return '<tr class="gw-w is-now"><th scope="row"><span class="gw-n">' + name + '</span></th>' +
        '<td class="gw-wk"><span class="gw-wks">każdy okres ciąży</span></td><td class="gw-st"><span class="gw-s is-now">teraz</span></td></tr>';
    }).join('');
  }

  function update($root) {
    var st = $.extend({}, STATE), p = parse(st), $res = $root.find('.gw-result');
    [['t', 'td', 'tm', 'ty'], ['r', 'rd', 'rm', 'ry']].forEach(function (g) {
      var full = st[g[1]] && st[g[2]] && String(st[g[3]] || '').length >= 4;
      var msg = p[g[0]].err && (TOUCH[g[0]] || full) ? p[g[0]].err : '';
      $root.find('#gw-err-' + g[0]).text(msg);
      $root.find('[data-g="' + g[0] + '"] input').attr('aria-invalid', msg ? 'true' : null).attr('aria-describedby', msg ? 'gw-err-' + g[0] : null);
    });
    var $vax = $root.find('.gw-vax'), $info = $root.find('.gw-info');
    function empty(msg) { $res.html('<div class="sc2-empty">' + nb(msg) + '</div>'); $vax.empty(); $info.empty(); }
    if (!p.ok) { empty(p.t.ms === null ? 'Wpisz termin porodu wyznaczony w USG (dzień, miesiąc, rok).' : 'Uzupełnij datę odniesienia.'); return; }
    var start = p.t.ms - 280 * DAY, d = Math.round((p.r.ms - start) / DAY);
    if (d < 0) { empty('Data odniesienia jest sprzed początku ciąży (' + fmt(start) + '). Sprawdź termin porodu.'); return; }
    if (d > 294) { empty('Od terminu porodu minęły ponad 2 tygodnie (powyżej 42 tc.). Sprawdź daty.'); return; }
    var wk = Math.floor(d / 7), dd = d % 7, txt = wk + '+' + dd + ' Hbd';
    $res.html('<button type="button" class="gw-val" data-copy="' + txt + '" title="Kliknij, aby skopiować" aria-label="Wiek ciążowy ' + txt + '. Kliknij, aby skopiować">' +
        '<span class="gw-num">' + wk + '<sup>+' + dd + '</sup></span><span class="gw-unit">Hbd</span><span class="gw-ico" aria-hidden="true">' + icn('copy') + '</span></button>');
    $info.html('<div class="gw-list"><div><b>' + wk + '+' + dd + '</b> tydzień ciąży' + (d > 280 ? ' (po terminie porodu)' : '') + '</div>' +
      '<div>' + trimester(d) + '</div>' +
      '<div>Data poczęcia: <b>' + fmt(start + 14 * DAY) + '</b></div></div>');
    $vax.html('<h3 class="sc2-h">Szczepienia w ciąży</h3><div class="gw-tw"><table class="gw-t"><thead><tr><th>Szczepionka</th><th>Okno i daty</th><th>Status</th></tr></thead><tbody>' +
      WINDOWS.map(function (w) { return windowRow(w, start, p.r.ms); }).join('') + anyRow() + '</tbody></table></div>');
  }

  /* ---------- widok ---------- */
  function dateIn(g, lbl) {
    return '<div class="gw-f"><span class="sc2-l" id="gw-l-' + g + '">' + lbl + '</span>' +
      '<span class="gw-date" data-g="' + g + '" role="group" aria-labelledby="gw-l-' + g + '">' +
      '<input type="text" inputmode="numeric" autocomplete="off" maxlength="2" name="' + g + 'd" placeholder="dd" aria-label="dzień">' +
      '<input type="text" inputmode="numeric" autocomplete="off" maxlength="2" name="' + g + 'm" placeholder="mm" aria-label="miesiąc">' +
      '<input type="text" inputmode="numeric" autocomplete="off" maxlength="4" name="' + g + 'y" placeholder="rrrr" aria-label="rok"></span>' +
      '<div class="sc2-err" id="gw-err-' + g + '" aria-live="polite"></div></div>';
  }

  function render() {
    return '<div class="gw" data-tool="wiek-ciazowy"><div class="sc2-grid"><div class="sc2-col">' +
      '<section class="sc2-form gw-form" aria-label="Daty"><div class="sc2-head"><h3 class="sc2-h">Daty</h3><button type="button" class="btn btn-sm gw-clear">Wyczyść formularz</button></div>' +
        dateIn('t', 'Termin porodu <small>(USG)</small>') +
        dateIn('r', 'Data odniesienia <small>(domyślnie dziś)</small>') +
      '</section><div class="gw-info" aria-live="polite"></div></div>' +
      '<div class="sc2-col"><section class="sc2-res" aria-label="Wynik"><div class="gw-result" aria-live="polite"></div>' +
      '<section class="gw-vax" aria-label="Szczepienia w ciąży"></section></section></div></div>' +
      '<p class="sc2-foot">' + nb('Wiek ciążowy liczony od terminu porodu z USG (280 dni ciąży). Wynik jest oszacowaniem i nie zastępuje oceny klinicznej.') + '</p></div>';
  }

  /* ---------- obsługa ---------- */
  function bind($card) {
    var $root = $card.find('.gw');
    if (!$root.length) return;
    function setToday() {
      var n = new Date();
      $root.find('[name="rd"]').val(pad(n.getDate())); $root.find('[name="rm"]').val(pad(n.getMonth() + 1)); $root.find('[name="ry"]').val(n.getFullYear());
    }
    function save() {
      FIELDS.forEach(function (f) { STATE[f] = $.trim($root.find('[name="' + f + '"]').val()); });
    }
    function restore() {
      FIELDS.forEach(function (f) { if (STATE[f] !== undefined) $root.find('[name="' + f + '"]').val(STATE[f]); });
      if (!REF_SET) setToday();
    }
    $root.on('input', 'input[type="text"]', function () {
      var v = this.value.replace(/\D/g, ''), g = this.name.charAt(0);
      if (v !== this.value) this.value = v;
      if (g === 'r') REF_SET = true;
      save(); update($root);
      /* po wpisaniu pełnego pola przejdź do następnego */
      if (v.length >= (+this.maxLength) && this.name.charAt(1) !== 'y') $(this).next('input').trigger('focus').trigger('select');
    });
    $root.on('keydown', 'input[type="text"]', function (ev) {
      if (ev.key === 'Backspace' && !this.value) $(this).prev('input').trigger('focus');
    });
    $root.on('change', 'input[type="text"]', function () {
      var g = this.name.charAt(0), n = this.name.charAt(1);
      /* jednocyfrowy dzień/miesiąc uzupełniamy zerem po opuszczeniu pola */
      if (n !== 'y' && this.value.length === 1 && this.value !== '0') { this.value = '0' + this.value; save(); }
      TOUCH[g] = true; update($root);
    });
    $root.on('click', '.gw-clear', function () {
      STATE = {}; TOUCH = {}; REF_SET = false;
      $root.find('input[type="text"]').val(''); setToday(); update($root);
      $root.find('[name="td"]').trigger('focus');
    });
    $root.on('click', '.gw-val', function () {
      var txt = $(this).attr('data-copy') || '', btn = this;
      if (!txt) return;
      App.copyText(txt).then(function () { App.copied(btn); App.toast('Skopiowano wynik'); }, function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
    });
    restore(); update($root);
  }

  R.tools['wiek-ciazowy'] = { render: render, bind: bind, reset: function () { STATE = {}; TOUCH = {}; REF_SET = false; } };
})();
