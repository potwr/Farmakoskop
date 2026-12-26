/* =========================================================
   Powiadomienia „Co nowego” – dzwonek w topbarze i dymek z listą
   Dane: data/powiadomienia.json (edycja ręczna)
   Wpis: { typ, tytul, data (ISO ze strefą), grafika?: { src, alt }, opis (ograniczony HTML), link?: { href, tekst? }, przypiete? }
   Planowanie: „data” z przyszłości – wpis jest ukryty do tej chwili, potem pojawia się sam.
   Przypięcie: „przypiete” – wpis na górze panelu, w zwartym układzie (bez typu, daty i grafiki), poza limitem MAX:
     true                         – do ręcznego usunięcia pola,
     "2027-01-15"                 – do końca tego dnia (czas lokalny),
     "2027-01-15T12:00:00+01:00"  – do podanej chwili.
   Po terminie wpis wraca do zwykłej listy. Inne wartości są pomijane (wpis zwykły).
   Przykład – pojawi się 1 stycznia, przypięty do końca 15 stycznia:
     { "typ": "Aktualizacja danych", "tytul": "Nowa lista refundacyjna", "data": "2027-01-01T00:00:00+01:00",
       "przypiete": "2027-01-15", "opis": "Obowiązuje od&nbsp;1&nbsp;stycznia.", "link": { "href": "#/", "tekst": "Zobacz" } }
   „Nowe” = wpisy nowsze niż ostatnie otwarcie panelu (localStorage).
   ========================================================= */
var Powiadomienia = (function () {
  var SEEN_KEY = 'farmakologia.powiadomienia-widziane';
  var MAX = 15;
  var MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  var TYPY = { 'Nowość': 'nowosc', 'Aktualizacja danych': 'aktualizacja', 'Korekta': 'korekta' };
  var LABEL = 'Co nowego';

  // pinezka przy tytule przypiętego wpisu
  var PIN = '<span class="notif-pin" role="img" aria-label="Przypięte" title="Przypięte"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 7 4 4H6l4-4z"/><path d="M12 14v7"/></svg></span> ';

  var raw = [];        // wszystkie wpisy z pliku
  var items = [];      // wpisy do pokazania (opublikowane: przypięte + najnowsze MAX)
  var failed = false;  // błąd wczytania pliku
  var loaded = false;
  var seenAt = 0;      // znacznik czasu, względem którego liczymy „nowe” w bieżącym otwarciu
  var isOpen = false;

  function ts(s) { var t = Date.parse(s); return isNaN(t) ? null : t; }

  // „9&nbsp;grudnia 2026&nbsp;r.” – bez godziny
  function fmtDate(t) {
    var d = new Date(t);
    return d.getDate() + '&nbsp;' + MIESIACE[d.getMonth()] + ' ' + d.getFullYear() + '&nbsp;r.';
  }

  // Czy przypięcie obowiązuje w chwili „now”; wartości nieprawidłowe = brak przypięcia
  function isPinned(v, now) {
    if (v === true) return true;
    var m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})(T.+)?$/.exec(v);
    if (!m) return false;
    var y = +m[1], mies = +m[2] - 1, dzien = +m[3];
    var d = new Date(y, mies, dzien);
    if (d.getMonth() !== mies || d.getDate() !== dzien) return false; // np. 31 lutego
    if (!m[4]) return now < new Date(y, mies, dzien + 1).getTime();    // do końca dnia, czas lokalny
    var t = ts(v);
    return t !== null && now < t;
  }

  function prepare(list) {
    var now = Date.now();
    var all = (Array.isArray(list) ? list : [])
      .map(function (p) { return $.extend({}, p, { _t: ts(p.data), _pin: isPinned(p.przypiete, now) }); })
      .filter(function (p) { return p._t !== null && p._t <= now; }) // wpisy z przyszłą datą czekają na publikację
      .sort(function (a, b) { return b._t - a._t; });
    // przypięte zawsze na górze i poza limitem
    return all.filter(function (p) { return p._pin; })
      .concat(all.filter(function (p) { return !p._pin; }).slice(0, MAX));
  }

  function hasNew() {
    var seen = ts(load(SEEN_KEY, null)) || 0;
    return items.some(function (p) { return p._t > seen; });
  }

  function updateDot() {
    var on = !failed && hasNew();
    $('#btn-notif').toggleClass('has-new', on)
      .attr('aria-label', LABEL + (on ? ' – nowe wpisy' : ''));
  }

  function isInternal(href) { return /^#/.test(href || ''); }

  function renderItem(p) {
    var cls = 'notif-item' + (p._t > seenAt ? ' is-new' : '') + (p._pin ? ' is-pinned' : '');
    var h = '<li class="' + cls + '">';
    if (p.typ && !p._pin) h += '<span class="notif-type notif-type-' + (TYPY[p.typ] || 'inny') + '">' + esc(p.typ) + '</span>';
    // bez sierotek: twarda spacja po krótkich słowach oraz przed „stycznia”, „r.” itp.
    var title = esc(p.tytul)
      .replace(/(^|\s)([aiouwz]|do|od|na|po|za|ku|we|ze|dla) (?=\S)/gi, '$1$2\u00a0')
      .replace(/(\d) (?=r\.|stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia)/g, '$1\u00a0');
    // „PHQ-9”, „SCORE2-2” nie łamią się na łączniku
    title = title.replace(/[^\s\u00a0]+-\d+/g, '<span class="nowrap">$&</span>');
    // kropka „nowe” sklejona z ostatnim słowem – nie zostaje sama w nowej linii
    if (p._t > seenAt) title = title.replace(/(\S+)\s*$/, '<span class="nowrap">$1<span class="notif-new-dot" aria-hidden="true"></span></span>');
    h += '<h3 class="notif-title">' + (p._pin ? PIN : '') + title + '</h3>';
    if (!p._pin) h += '<time class="notif-date" datetime="' + esc(p.data) + '">' + fmtDate(p._t) + '</time>';
    if (!p._pin && p.grafika && p.grafika.src) {
      h += '<img class="notif-img" src="' + esc(p.grafika.src) + '" alt="' + esc(p.grafika.alt || '') + '" loading="lazy" decoding="async">';
    }
    if (p.opis) h += '<div class="notif-desc">' + p.opis + '</div>'; // ograniczony HTML: &nbsp; <b> <i> <u> <a>
    if (p.link && p.link.href) {
      var ext = !isInternal(p.link.href);
      h += '<a class="notif-link" href="' + esc(p.link.href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
        esc(p.link.tekst || 'Zobacz') + (ext ? ' <span aria-hidden="true">↗</span>' : '') + '</a>';
    }
    return h + '</li>';
  }

  function renderPanel() {
    var body;
    if (failed) body = '<p class="notif-empty">Nie udało się wczytać powiadomień. Spróbuj ponownie później.</p>';
    else if (!loaded) body = '<p class="notif-empty">Wczytywanie…</p>';
    else if (!items.length) body = '<p class="notif-empty">Brak powiadomień.</p>';
    else body = '<ul class="notif-list">' + items.map(renderItem).join('') + '</ul>';
    $('#notif-pop').html('<div class="notif-head"><h2 id="notif-title">' + LABEL + '</h2></div>' + body);
  }

  function open() {
    isOpen = true;
    items = prepare(raw);                     // karta otwarta od dawna: przypięcia po terminie i wpisy zaplanowane
    seenAt = ts(load(SEEN_KEY, null)) || 0;   // poprzednia wartość – do wyróżnień w tym otwarciu
    if (!failed) store(SEEN_KEY, new Date().toISOString()); // zapis od razu, nie przy zamknięciu
    renderPanel();
    $('#notif-pop').prop('hidden', false);
    $('#btn-notif').attr('aria-expanded', 'true');
    updateDot();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    $('#notif-pop').prop('hidden', true);
    $('#btn-notif').attr('aria-expanded', 'false');
  }

  function init() {
    // pierwsza wizyta: punkt odniesienia „teraz” – historia nie świeci się jako nowa
    if (!load(SEEN_KEY, null)) store(SEEN_KEY, new Date().toISOString());

    $('#btn-notif').on('click', function (ev) {
      ev.stopPropagation();
      if (isOpen) close(); else open();
    });
    $(document).on('click', function (ev) {
      if (isOpen && !$(ev.target).closest('#notif-pop, #btn-notif').length) close();
    });
    $(document).on('keydown', function (ev) {
      // stopImmediatePropagation: Escape zamyka tylko dymek, nie szufladę/modal pod spodem (init przed innymi handlerami)
      if (ev.key === 'Escape' && isOpen) { ev.stopImmediatePropagation(); close(); $('#btn-notif').trigger('focus'); }
    });
    // link wewnętrzny (#/...) – zamknięcie panelu; nawigację robi hashchange
    $(document).on('click', '#notif-pop a', function () {
      if (isInternal($(this).attr('href'))) close();
    });
    $(window).on('hashchange', close);

    DB.fetchText('powiadomienia.json').then(function (list) {
      raw = list;
      items = prepare(raw);
      loaded = true;
      updateDot();
      if (isOpen) renderPanel();
    }, function (err) {
      console.warn('Powiadomienia niewczytane', err);
      failed = true; loaded = true;
      updateDot();
      if (isOpen) renderPanel();
    });
  }

  return { init: init, open: open, close: close };
})();
