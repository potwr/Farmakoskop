/* =========================================================
   app.js – routing, widoki, interakcje
   ========================================================= */
/* global $, DB, R, Editor, esc, norm, load, store, uniq, tipAttr */
var FILTER_KEY = 'farmakologia.filtry';
var THEME_KEY = 'farmakologia.motyw';

/* filtry: domyślne + zapisane; stare klucze (hideAvoid, maxTier, sort 'pref') są porzucane */
function App_initFilters() {
  var f = $.extend({ refOnly: false, sOnly: false, kidneyOk: false, hlPL: true, producers: [], sort: 'pl' }, load(FILTER_KEY, {}), { sOnly: false, kidneyOk: false }); // S i nerki to cechy pacjenta – nie przenoszą się na następnego
  delete f.hideAvoid; delete f.maxTier;
  if (!DB_SORT_IDS.test(f.sort)) f.sort = 'pl';
  if (!$.isArray(f.producers)) f.producers = [];
  return f;
}
var DB_SORT_IDS = /^(pl|ref|nazwa|producent|cena|dostepnosc)$/;

var App = {
  route: { name: 'home', params: [], query: {} },
  filters: App_initFilters(),
  editing: false,
  /* narzędzia autora (Edycja, Eksport, Ustawienia, Sprawdź bazę) tylko na własnym komputerze; na stronie publicznej ich nie ma */
  isDev: /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /\.localhost$/.test(location.hostname)
};

App.anyFilter = function () {
  var f = App.filters;
  return f.refOnly || f.sOnly || f.kidneyOk || (f.producers || []).length > 0;
};
App.toast = function (msg) {
  var $t = $('#toast').text(msg).prop('hidden', false);
  clearTimeout(App._toastT);
  App._toastT = setTimeout(function () { $t.prop('hidden', true); }, 2600);
};

/* ---------- routing ---------- */
App.parseHash = function () {
  var h = location.hash.replace(/^#\/?/, '');
  var qi = h.indexOf('?'), query = {};
  if (qi >= 0) {
    h.slice(qi + 1).split('&').forEach(function (p) {
      var kv = p.split('='); if (kv[0]) query[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    h = h.slice(0, qi);
  }
  var parts = h.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'home', params: parts.slice(1), query: query };
};
/* stopka z zastrzeżeniem – widoczna na każdej stronie */
App.version = '1.2';
/* obwieszczenie, na którym opiera się wczytana baza (data/ustawienia.json → „obwieszczenie”) */
App.OBWIESZCZENIE_DOMYSLNE = { od: '01/10/2026', href: 'https://www.gov.pl/web/zdrowie/obwieszczenie-ministra-zdrowia-z-dnia-16-wrzesnia-2026-r-w-sprawie-wykazu-refundowanych-lekow-srodkow-spozywczych-specjalnego-przeznaczenia-zywieniowego-oraz-wyrobow-medycznych-na-1-pazdziernika-2026-r' };
App.footerHtml = function () {
  var o = $.extend({}, App.OBWIESZCZENIE_DOMYSLNE, (DB.ustawienia || {}).obwieszczenie);
  var f = App.footer.replace('{{OD}}', esc(o.od)).replace('{{HREF}}', esc(o.href));
  // wykaz wyrobów medycznych ma własną podstawę prawną (nie lista refundacyjna leków)
  if (App.route && App.route.name === 'wyroby') {
    f = f.replace(/(<h2 id="foot-h2">Podstawa danych<\/h2><p>)[\s\S]*?(<\/p><\/section>)/,
      '$1Wykaz wyrobów medycznych wydawanych na&nbsp;zlecenie na&nbsp;podstawie tekstu jednolitego rozporządzenia Ministra Zdrowia z&nbsp;29&nbsp;maja 2017&nbsp;r. (obwieszczenie z&nbsp;16&nbsp;czerwca 2025&nbsp;r., Dz.&nbsp;U. poz.&nbsp;1038).<br>' +
      '<a href="' + Wyroby.source + '" target="_blank" rel="noopener">Obwieszczenie Ministra Zdrowia&nbsp;↗</a>$2');
  }
  return f;
};
/* pasek podglądu bazy zapowiedzianej (?baza=…) – widoczny tylko przed datą wejścia listy w życie */
App.podgladHtml = function () {
  if (!DB.podglad || !DB.zapowiedz) return '';
  return '<div class="baza-pasek" role="status"><b>Podgląd bazy</b><span>Dane według listy refundacyjnej obowiązującej od&nbsp;' +
    esc(DB.zapowiedz.etykieta || DB.zapowiedz.od) + ' (dane robocze, jeszcze nie obowiązują).</span>' +
    '<a class="btn btn-sm" href="?baza=biezaca' + esc(location.hash) + '">Wróć do bieżącej bazy</a></div>';
};
App.footer = '<footer class="page-foot" role="contentinfo">' +
  '<div class="foot-cols">' +
    '<section class="foot-col" aria-labelledby="foot-h1"><h2 id="foot-h1">Zastrzeżenie</h2><p>' +
      '<b>Farmakoskop</b> to&nbsp;aplikacja pomagająca lekarzowi w&nbsp;codziennej pracy. ' +
      'Dane mogą nie odzwierciedlać aktualnego stanu prawnego. ' +
      'Refundację należy potwierdzić w&nbsp;obowiązującym obwieszczeniu Ministra Zdrowia, a&nbsp;dawkowanie&nbsp;– w&nbsp;ChPL. ' +
      'Serwis nie zastępuje indywidualnej oceny&nbsp;klinicznej.</p></section>' +
    '<section class="foot-col" aria-labelledby="foot-h2"><h2 id="foot-h2">Podstawa danych</h2><p>' +
      'Lista leków i&nbsp;refundacje na&nbsp;podstawie listy refundacyjnej obowiązującej od&nbsp;dnia <b>{{OD}}&nbsp;r.</b><br>' +
      '<a href="{{HREF}}" target="_blank" rel="noopener">Obwieszczenie Ministra Zdrowia&nbsp;↗</a></p></section>' +
  '</div>' +
  '<div class="foot-bar">' +
    '<span class="foot-copy"><b>Farmakoskop</b> wersja&nbsp;' + App.version + '</span>' +
    '<nav class="foot-links" aria-label="Informacje dodatkowe">' +
      '<a href="#/regulamin">Regulamin</a><a href="#/prywatnosc">Polityka prywatności</a><a href="#/konflikt-interesow">Konflikt interesów</a>' +
    '</nav>' +
  '</div></footer>';

/* przerysowanie startowe nie gubi tego, co już wpisano w polu szukania, ani kursora w nim */
App.keepTyped = function (draw) {
  var old = document.getElementById('home-search');
  var val = old ? old.value : '', focused = old && document.activeElement === old;
  draw();
  var el = document.getElementById('home-search');
  if (!el) return;
  if (val) el.value = val;
  if (focused) el.focus();
  if (focused && val) App.renderSearch($(el));
};

/* błędny albo nieaktualny adres */
App.notFound = function (msg) {
  return '<div class="empty">' + msg + ' Wróć na <a href="#/">stronę startową</a> i wyszukaj lek lub rozpoznanie.</div>';
};
App.render = function (keepScroll) {
  App.route = App.parseHash();
  var r = App.route, html;
  var y = window.scrollY;
  var wskY = $('#wsk-panel').scrollTop(); // panel wskazań ma własny scroll – render go zeruje
  var prodY = $('.prodf-list').scrollTop(); // lista producentów też
  try {
    if (r.name === 'k' && r.params.length >= 2) html = App.viewGroup(r.params[0], r.params[1], r.params[2], r.query);
    else if (r.name === 'k' && r.params.length === 1) html = App.viewCategory(r.params[0], r.query);
    else if (r.name === 'refundacja') html = App.viewByTag(r.query);
    else if (r.name === 'polaczenia') html = App.viewCombos(r.query);
    else if (r.name === 'wyroby') html = Wyroby.view(r.query);
    else if (r.name === 'sanatorium') html = Sanatorium.view();
    else if (r.name === 'icd') html = App.viewIcd(r.query);
    else if (r.name === 'sciagi') html = App.viewCheats(r.query);
    else if (r.name === 'narzedzia') html = App.viewTools(r.query);
    else if (r.name === 'materialy') html = App.viewMaterials(r.query);
    else if (Dokumenty.has(r.name)) html = Dokumenty.view(r.name);
    else if (r.name === 'producenci') html = App.viewProducers();
    else if (r.name === 'producent') html = App.viewProducer(r.params[0]);
    else if (r.name === 'ustawienia' && App.isDev) html = App.viewSettings();
    else if (r.name === 'sprawdz' && App.isDev) html = App.viewValidate();
    else if (r.name === 'home') html = App.viewHome();
    else html = App.notFound('Nie ma takiej strony.');
  } catch (err) {
    console.error(err);
    html = '<div class="empty">Nie udało się wyświetlić tej strony. Odśwież ją lub wróć na <a href="#/">stronę startową</a>. Szczegóły: ' + esc(err.message) + '</div>';
  }
  $('body').toggleClass('route-home', r.name === 'home');
  $('#view').html('<div class="view-body">' + App.podgladHtml() + html + '</div>' + App.footerHtml());
  App.renderSidebar();
  App.hideTip();
  // narzędzia (kalkulatory): podpięcie obsługi zarejestrowanych formularzy
  $('#view .tool-card').each(function () {
    var impl = R.tools[$(this).data('tool')];
    if (impl && impl.bind) impl.bind($(this));
  });
  Statystyki.hit();
  if (r.name === 'refundacja') App.tagPickerLayout();
  if (r.name === 'wyroby') Wyroby.layout();
  if (r.name === 'sanatorium') Sanatorium.start(); else Sanatorium.reset();
  $('.prodf-list').scrollTop(prodY || 0);
  if (keepScroll) window.scrollTo(0, y);
  if (r.name === 'k') App.wskPanelScroll(keepScroll ? wskY : 0);
  if (keepScroll) { /* bez przewijania strony */ }
  else if (r.name === 'icd' && r.query.kod) {
    var $row = $('.icd-row[data-kod="' + $.escapeSelector(r.query.kod) + '"]');
    if (r.query.nazwa) $row = $row.filter(function () { return $(this).data('nazwa') === r.query.nazwa; });
    if ($row.length) {
      $row[0].scrollIntoView({ block: 'center' });
      $row.addClass('flash');
    }
  } else if (r.name === 'wyroby' && r.query.kod) {
    Wyroby.focus(r.query.kod);
  } else if ((r.name === 'k' && r.query.tab === 'sciagi' || r.name === 'sciagi') && r.query.sciaga) {
    var $sc = $('#sciaga-' + $.escapeSelector(r.query.sciaga));
    if ($sc.length) {
      $sc[0].scrollIntoView({ block: 'start' });
      $sc.addClass('flash');
    }
  } else if ((r.name === 'k' && r.query.tab === 'materialy' || r.name === 'materialy') && r.query.material) {
    var $mt = $('.mat-card.mat-target').first(); // po id albo po pozycji (R.material, matMatch)
    if ($mt.length) { $mt[0].scrollIntoView({ block: 'start' }); $mt.addClass('flash'); }
  } else if ((r.name === 'k' && r.query.tab === 'narzedzia' || r.name === 'narzedzia') && r.query.narzedzie) {
    var $nt = $('#narzedzie-' + $.escapeSelector(r.query.narzedzie));
    if ($nt.length) { $nt[0].scrollIntoView({ block: 'start' }); $nt.addClass('flash'); }
  } else if (r.name === 'k' && r.params[2] && r.query.lek != null &&
      $('.drug[data-uid="' + $.escapeSelector(r.params.slice(0, 3).join('|') + '|' + r.query.lek) + '"]').length) {
    var $d = $('.drug[data-uid="' + $.escapeSelector(r.params.slice(0, 3).join('|') + '|' + r.query.lek) + '"]').first();
    $d[0].scrollIntoView({ block: 'center' });
    $d.addClass('flash');
  } else if (r.name === 'k' && r.params[2]) {
    var $c = $('#s-' + $.escapeSelector(r.params[2]));
    if ($c.length) {
      $c[0].scrollIntoView({ block: 'start' });
      $c.addClass('flash');
    }
  } else window.scrollTo(0, 0);
  if (r.name === 'home' && !keepScroll && !window.matchMedia('(pointer: coarse)').matches) $('#home-search').trigger('focus');
  App.homeHints(r.name === 'home');
  $('body').removeClass('nav-open');
};
// przywraca scroll panelu wskazań i dopilnowuje, by zaznaczone wskazanie było w całości widoczne
App.wskPanelScroll = function (y) {
  var $p = $('#wsk-panel');
  if (!$p.length) return;
  $p.scrollTop(y);
  var $on = $p.find('.wsk-item.on').first();
  if (!$on.length || $p[0].scrollHeight <= $p[0].clientHeight) return;
  var pr = $p[0].getBoundingClientRect(), ir = $on[0].getBoundingClientRect();
  if (ir.top < pr.top) $p.scrollTop($p.scrollTop() - (pr.top - ir.top));
  else if (ir.bottom > pr.bottom) $p.scrollTop($p.scrollTop() + Math.min(ir.bottom - pr.bottom, ir.top - pr.top));
};

App.setQuery = function (q) {
  var r = App.route, base = '#/' + [r.name].concat(r.params).map(encodeURIComponent).join('/');
  var qs = Object.keys(q).filter(function (k) { return q[k] !== '' && q[k] !== undefined && q[k] !== null; })
    .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
  history.replaceState(null, '', base + (qs ? '?' + qs : ''));
  App.render(true);
};

/* ---------- pasek boczny ---------- */
App.renderSidebar = function () {
  var r = App.route, activeKat = r.name === 'k' ? r.params[0] : null, activeG = r.params[1];
  // count: liczba do klasy is-empty (0); hide: bez wyświetlania liczby
  function link(href, label, active, count, hide) {
    return '<a class="nav-link' + (active ? ' active' : '') + (count === 0 ? ' is-empty' : '') + '" href="' + href + '">' + label + (count !== undefined && !hide ? '<span class="count">' + count + '</span>' : '') + '</a>';
  }
  // wyszukiwarki w wierszach z dopiskiem zaraz po nazwie; Start na górze, ściąga ICD-10 na końcu
  function mode(href, ico, label, hint, title, active) {
    return '<a class="nav-link' + (active ? ' active' : '') + '" href="' + href + '" title="' + title + '"' + (active ? ' aria-current="page"' : '') + '>' +
      icn(ico) + '<span>' + label + (hint ? ' <span class="hint">' + hint + '</span>' : '') + '</span></a>';
  }
  function sub(label) { return '<span class="nav-sub-txt">' + label + '</span>'; }
  var onRef = r.name === 'refundacja', onComb = r.name === 'polaczenia', onWyr = r.name === 'wyroby';
  var nTools = App.toolSections().reduce(function (n, s) { return n + s.list.length; }, 0);
  var nCheats = DB.kategorie.reduce(function (n, k) { return n + ((DB.kat[k.id] || {}).sciagi || []).length; }, (DB.ogolne.sciagi || []).length);
  var nMats = DB.kategorie.reduce(function (n, k) { return n + ((DB.kat[k.id] || {}).materialy || []).length; }, (DB.ogolne.materialy || []).length);
  var h = '<div class="nav-main">' +
    '<div class="nav-modes">' +
      mode('#/', 'home', 'Start', '', 'Strona startowa', r.name === 'home') +
      mode('#/polaczenia', 'combo', 'Leki złożone', 'wg składu', 'Leki złożone wg składników', onComb) +
      (DB.wyroby.wyroby.length ? mode('#/wyroby', 'device', 'Wyroby medyczne', 'kto wystawia', 'Wyroby medyczne refundowane przez NFZ', onWyr) : '') +
      mode('#/sanatorium', 'spa', 'Sanatorium', 'wg wskazań', 'Leczenie uzdrowiskowe wg wskazań', r.name === 'sanatorium') +
      mode('#/refundacja', 'refund', 'Refundacja', 'wg rozpoznania', 'Refundacja wg rozpoznania', onRef) +
      mode('#/icd', 'icd', 'Kody ICD-10', '', 'Ściąga kodów ICD-10', r.name === 'icd') +
    '</div>' +
    '<div class="nav-section">Leki</div>';
  var nByKat = {};
  DB.leki.forEach(function (e) { nByKat[e.kat.id] = (nByKat[e.kat.id] || 0) + 1; });
  // „w przygotowaniu” = bez leków, ściąg, narzędzi i materiałów (kategoria tylko ze ściągami/narzędziami, np. Przeziębienie, jest w menu normalnie)
  var pending = App.editing ? [] : DB.kategorie.filter(function (k) { return !nByKat[k.id] && !((DB.kat[k.id] || {}).sciagi || []).length && !DB.narzedzia(k.id).length && !((DB.kat[k.id] || {}).materialy || []).length; });
  DB.kategorie.forEach(function (k) {
    if (pending.indexOf(k) >= 0) return;
    var d = DB.kat[k.id] || { grupy: [] };
    var n = nByKat[k.id] || 0;
    var nSciag = (d.sciagi || []).length;
    var nNarz = DB.narzedzia(k.id).length;
    var nMat = (d.materialy || []).length;
    h += link('#/k/' + k.id, '<span class="nav-name">' + esc(k.nazwa) + (nSciag ? ' <span class="nav-badge" data-kat="' + k.id + '" data-tab="sciagi" title="Kliknij, aby otworzyć ściągi tej kategorii" aria-label="Ściągi">' + icn('doc') + '</span>' : '') +
      (nNarz ? ' <span class="nav-badge" data-kat="' + k.id + '" data-tab="narzedzia" title="Kliknij, aby otworzyć narzędzia tej kategorii" aria-label="Narzędzia">' + icn('tool') + '</span>' : '') +
      (nMat ? ' <span class="nav-badge" data-kat="' + k.id + '" data-tab="materialy" title="Kliknij, aby otworzyć materiały dla pacjentów tej kategorii" aria-label="Materiały dla pacjentów">' + icn('patient') + '</span>' : '') + '</span>',
      activeKat === k.id && !activeG, n || (nSciag || nNarz || nMat ? undefined : 0), true);
    if (activeKat === k.id && d.grupy.length) {
      h += '<div class="nav-sub">';
      var mono = DB.grupy(k.id).filter(function (g) { return g.typ !== 'zlozone'; });
      var comb = DB.grupy(k.id).filter(function (g) { return g.typ === 'zlozone'; });
      mono.forEach(function (g) {
        if (g.odnosnik) { var tk = DB.kategorie.find(function (x) { return x.id === g.odnosnik; }); if (tk) { h += link('#/k/' + tk.id, sub('<b>' + esc(g.nazwa) + '</b> <span class="mono-arrow" aria-hidden="true">↗</span>'), false); return; } }
        var wip = (g.substancje || []).length ? '' : '<span class="nav-wip" role="img" title="W budowie" aria-label="W budowie">' + icn('budowa') + '</span> ';
        h += link('#/k/' + k.id + '/' + g.id, sub(wip + (g.skrot !== g.nazwa ? '<b>' + esc(g.skrot) + '</b> <span class="skrot">' + esc(g.nazwa) + '</span>' : '<b>' + esc(g.nazwa) + '</b>')), activeG === g.id);
      });
      if (comb.length) {
        h += '<div class="nav-section" style="margin-left:4px">Preparaty złożone</div>';
        comb.forEach(function (g) { h += link('#/k/' + k.id + '/' + g.id, sub('<b>' + esc(g.skrot) + '</b>'), activeG === g.id); });
      }
      h += '</div>';
    }
  });
  // puste kategorie zebrane pod jedną zwiniętą pozycją (rozwinięta, gdy jedna z nich jest otwarta)
  if (pending.length) {
    var openPending = pending.some(function (k) { return k.id === activeKat; });
    h += '<details class="nav-pending"' + (openPending ? ' open' : '') + '><summary class="nav-link is-empty">' + icn('chevron') +
      'W przygotowaniu<span class="count">' + pending.length + '</span></summary><div class="nav-sub">' +
      pending.map(function (k) { return link('#/k/' + k.id, sub(esc(k.nazwa)), activeKat === k.id); }).join('') + '</div></details>';
  }
  h += '<div class="nav-section">Baza</div>' +
    (nCheats ? link('#/sciagi', icn('doc') + 'Ściągi', r.name === 'sciagi') : '') +
    (nTools ? link('#/narzedzia', icn('tool') + 'Narzędzia', r.name === 'narzedzia') : '') +
    (nMats ? link('#/materialy', icn('patient') + 'Materiały dla pacjentów', r.name === 'materialy') : '') +
    link('#/producenci', icn('factory') + 'Producenci', r.name === 'producenci' || r.name === 'producent') +
    (App.isDev ? link('#/ustawienia', icn('sliders') + 'Ustawienia', r.name === 'ustawienia') +
      link('#/sprawdz', icn('check') + 'Sprawdź bazę', r.name === 'sprawdz') : '') +
    '<div class="nav-section">Kontakt</div>' +
    '<a class="nav-link" href="' + R.tallyUrl('feedback') + '" data-tally="feedback" target="_blank" rel="noopener noreferrer">' + icn('feedback') + 'Zgłoś uwagę</a>' +
    '<a class="nav-link" href="' + R.tallyUrl('contact') + '" data-tally="contact" target="_blank" rel="noopener noreferrer">' + icn('mail') + 'Napisz do autora</a>' +
    '</div>';
  App.navFlyHide();
  $('#sidebar').html(h);
};

/* ucięta nazwa w .nav-sub: kopia wiersza w warstwie nad stroną, wysunięta poza krawędź paska */
App.navFlyShow = function (a) {
  App.navFlyHide();
  var txt = a.querySelector('.nav-sub-txt');
  if (!txt || txt.scrollWidth <= txt.clientWidth) return;
  var r = a.getBoundingClientRect();
  App.$navFly = $('<div class="nav-fly" aria-hidden="true"></div>').toggleClass('active', $(a).hasClass('active'))
    .html('<span class="nav-fly-txt">' + txt.innerHTML + '</span>').appendTo('body')
    .css({ left: r.left - 1, top: r.top - 1, minWidth: r.width + 2, height: r.height + 2, maxWidth: window.innerWidth - r.left - 12 });
};
App.navFlyHide = function () { if (App.$navFly) { App.$navFly.remove(); App.$navFly = null; } };

/* wskazówka skrótu w polu wyszukiwania (tylko z klawiaturą, znika po kliknięciu w pole) */
App.kbdHint = function () {
  return '<span class="kbd-hint" aria-hidden="true"><span class="kbd">/</span><span class="kbd">' + KBD_SEARCH + '</span></span>';
};

/* ---------- widoki ---------- */
App.viewHome = function () {
  var h = '<div class="home">' +
    '<svg class="home-logo" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">' +
      '<circle cx="10" cy="10" r="7.25" stroke-width="2"/>' +
      '<path d="M15.4 15.4 21 21" stroke-width="2.75" stroke-linecap="round"/>' +
      '<g transform="rotate(-45 10 10)"><g class="logo-pill">' +
        '<path d="M10 8.25H7.75a1.75 1.75 0 0 0 0 3.5H10Z" fill="currentColor" stroke="none"/>' +
        '<rect x="6" y="8.25" width="8" height="3.5" rx="1.75" stroke-width="1.5"/>' +
      '</g></g></svg>' +
    '<h1 class="home-title">Farmakoskop</h1>';
  // 1. duże pole wyszukiwania na środku
  h += '<div class="home-search"><label for="home-search" class="sr-only">Szukaj w bazie</label>' +
    '<span class="hs-ico">' + icn('search') + '</span>' +
    '<input id="home-search" class="js-search" data-results="#home-search-results" type="search" placeholder="Lek, substancja, rozpoznanie, kod ICD-10" autocomplete="off" spellcheck="false">' +
    App.kbdHint() + '<div id="home-search-results" class="search-results" hidden></div></div>' +
    '<div class="home-stats">' + (App.ready ? 'W bazie: ' + plural(DB.leki.length, 'lek') + '\u00a0| ' + plural(DB.subst.length, 'substancja') + '\u00a0| ' + plural(DB.producenci.length, 'producent') : '&nbsp;') + '</div>';
  // 2. ostatnio otwierane (localStorage); pusta historia = sama wyszukiwarka
  var recent = App.ready ? DB.recent() : [];
  App.recentRes = recent;
  if (recent.length) {
    h += '<nav class="recent" aria-label="Ostatnio otwierane"><div class="recent-head"><span class="recent-label">Ostatnio otwierane</span>' +
      '<button type="button" class="recent-clear" id="recent-clear">Wyczyść</button></div><div class="recent-list">' +
      recent.map(function (it, i) {
        return '<button type="button" class="recent-item" data-ri="' + i + '"' + (it.sub ? ' title="' + esc(it.sub) + '"' : '') + '>' +
          '<span class="ri-type">' + esc(it.type) + '</span><span class="ri-label">' + (it.nr ? R.wskNo(it.nr) + ' ' : '') + esc(it.label) + '</span></button>';
      }).join('') + '</div></nav>';
  }
  h += '</div>';
  return h;
};

App.viewCategory = function (katId, q) {
  var k = DB.kategorie.find(function (x) { return x.id === katId; });
  if (!k) return App.notFound('Nie ma takiej kategorii.');
  var d = DB.kat[k.id] || { grupy: [], sciagi: [] };
  // kategoria bez grup leków (np. Przeziębienie: tylko ściągi i narzędzia) otwiera się od narzędzi albo ściąg
  var mats = d.materialy || [];
  var noGroups = !d.grupy.length && ((d.sciagi || []).length || DB.narzedzia(k.id).length || mats.length);
  var tab = q.tab || (noGroups ? (DB.narzedzia(k.id).length ? 'narzedzia' : (d.sciagi || []).length ? 'sciagi' : 'materialy') : 'grupy');
  var h = '<div class="crumbs"><a href="#/">Start</a></div><div class="page-head"><div class="grow"><h1>' + esc(k.nazwa) + '</h1></div>' +
    '<button class="btn edit-only" data-act="add-grupa" data-kat="' + k.id + '">+ Grupa</button></div>';
  h += '<div class="tabs">' + (noGroups ? '' : '<div tabindex="0" role="button" class="tab' + (tab === 'grupy' ? ' active' : '') + '" data-tab="grupy">Grupy leków</div>') +
    ((d.sciagi || []).length ? '<div tabindex="0" role="button" class="tab' + (tab === 'sciagi' ? ' active' : '') + '" data-tab="sciagi">Ściągi (' + d.sciagi.length + ')</div>' : '') +
    (DB.narzedzia(k.id).length ? '<div tabindex="0" role="button" class="tab' + (tab === 'narzedzia' ? ' active' : '') + '" data-tab="narzedzia">Narzędzia (' + DB.narzedzia(k.id).length + ')</div>' : '') +
    (mats.length ? '<div tabindex="0" role="button" class="tab' + (tab === 'materialy' ? ' active' : '') + '" data-tab="materialy">Materiały dla pacjentów (' + mats.length + ')</div>' : '') + '</div>';
  if (tab === 'materialy' && mats.length) {
    return h + '<ul class="mat-list">' + mats.map(function (m, i) { return R.material(m, matKey(m, i), matMatch(q.material, m, i)); }).join('') + '</ul>';
  }
  if (tab === 'narzedzia' && DB.narzedzia(k.id).length) {
    var tl = DB.narzedzia(k.id);
    return h + '<div class="tool-list" data-kat="' + k.id + '">' + tl.map(function (t, i) {
      return R.tool(t, i, tl.length === 1 || q.narzedzie === t.id);
    }).join('') + '</div>';
  }
  if (tab === 'sciagi') {
    // rozwinięte ściągi pamiętamy per kategoria; jedyna ściąga w kategorii jest rozwinięta od razu
    var list = d.sciagi || [], saved = load(CHEAT_KEY, {})[k.id];
    var isOpen = function (c, i) { return saved ? saved.indexOf(c.tytul) >= 0 || q.sciaga === String(i) : list.length === 1 || q.sciaga === String(i); };
    var allOpen = list.every(isOpen);
    return h + (list.length > 1 ? '<div class="cheat-bar"><button class="btn btn-sm" data-act="cheat-all">' + (allOpen ? 'Zwiń wszystkie' : 'Rozwiń wszystkie') + '</button></div>' : '') +
      '<div class="cheat-list" data-kat="' + k.id + '">' + list.map(function (c, i) { return R.cheat(c, i, isOpen(c, i)); }).join('') + '</div>';
  }
  if (!d.grupy.length) return h + '<div class="empty">Ta kategoria jest jeszcze pusta. Włącz tryb Edycji, aby dodać grupę.</div>';
  // dwie kolumny: monoterapia zawsze po lewej, preparaty złożone zawsze po prawej (także gdy ich brak)
  // bez refundacji: grupa ma leki, ale żaden nie jest refundowany
  function noRefund(g) {
    var n = DB.leki.filter(function (e) { return e.g === g; });
    return n.length > 0 && !n.some(function (e) { return DB.isRefunded(e.l); });
  }
  function substLinks(g) {
    var grpNo = noRefund(g);
    return DB.substOrder(g).map(function (s) {
      var ls = DB.leki.filter(function (e) { return e.g === g && e.s.id === s.id; });
      var pct = !grpNo && ls.length && !ls.some(function (e) { return DB.isRefunded(e.l); });
      return '<span class="subst-item"><a href="#/k/' + k.id + '/' + g.id + '/' + s.id + '">' + esc(s.nazwa) + '</a>' + (pct ? '<span class="subst-pct">100%</span>' : '') + '</span>';
    }).join('');
  }
  var mono = DB.grupy(k.id).filter(function (g) { return g.typ !== 'zlozone'; });
  var comb = DB.grupy(k.id).filter(function (g) { return g.typ === 'zlozone'; });
  var left = mono.length ? mono.map(function (g) {
    var tk = g.odnosnik && DB.kategorie.find(function (x) { return x.id === g.odnosnik; });
    if (tk) return '<section class="card mono-card mono-ref"><div class="mono-head"><a href="#/k/' + tk.id + '"><h2>' + esc(g.nazwa) + ' <span class="mono-arrow" aria-hidden="true">↗</span></h2></a></div></section>';
    var meta = [];
    if (g.skrot !== g.nazwa) meta.push(esc(g.skrot));
    if (noRefund(g)) meta.push('<span class="no-ref">bez refundacji</span>');
    if (!(g.substancje || []).length) meta.push('w budowie');
    return '<section class="card mono-card"><div class="mono-head"><a href="#/k/' + k.id + '/' + g.id + '"><h2>' + esc(g.nazwa) + '</h2></a>' +
      (meta.length ? '<span class="mono-meta">' + meta.join('\u00a0| ') + '</span>' : '') + '</div>' +
      '<div class="mono-subst">' + substLinks(g) + '</div></section>';
  }).join('') : '<div class="cat-none">Brak leków w monoterapii w bazie.</div>';
  var right = comb.length ? '<ul class="card comb-list">' + comb.map(function (g) {
    return '<li><a class="comb-head" href="#/k/' + k.id + '/' + g.id + '"><b>' + esc(g.skrot) + '</b>' + (noRefund(g) ? '<span class="no-ref">bez refundacji</span>' : '') + '</a>' +
      '<div class="comb-subst">' + substLinks(g) + '</div></li>';
  }).join('') + '</ul>' : '';
  h += '<div class="cat-cols' + (right ? '' : ' single') + '">' +
    '<div class="cat-mono"><h2 class="cat-h2">' + (k.id === 'szczepionki' ? 'Grupy' : 'Monoterapia') + '</h2>' + left + '</div>' +
    (right ? '<aside class="cat-comb"><h2 class="cat-h2">Preparaty złożone</h2>' + right + '</aside>' : '') + '</div>';
  return h;
};

App.viewGroup = function (katId, gid, sid, q) {
  var k = DB.kategorie.find(function (x) { return x.id === katId; });
  var g = k && DB.groupOf(katId, gid);
  if (!g) return App.notFound('Nie ma takiej grupy.');
  if (g.odnosnik) { location.replace('#/k/' + g.odnosnik); return ''; }
  var hlNr = q.wsk ? parseInt(q.wsk, 10) : null;
  var tab = q.tab || 'leki';
  var f = App.filters;
  var anyPartial = DB.leki.some(function (e) { return e.g === g && DB.seniorInfo(e.l).typ === 'partial'; });
  var h = '<div class="crumbs"><a href="#/">Start</a> › <a href="#/k/' + k.id + '">' + esc(k.nazwa) + '</a></div>' +
    '<div class="page-head"><div class="grow"><h1>' + esc(g.nazwa) + (g.skrot !== g.nazwa ? ' <span class="muted">(' + esc(g.skrot) + ')</span>' : '') + '</h1></div>' +
    '<button class="btn edit-only" data-act="edit-grupa">' + icn('edit') + 'Grupa</button><button class="btn edit-only" data-act="add-subst">+ Substancja</button></div>';
  // grupa jeszcze bez treści: bez zakładek i filtrów (nie ma czego poluzować)
  if (!(g.substancje || []).length) return h + '<div class="empty">Ta sekcja jest w budowie.</div>';
  h += '<div class="tabs"><div tabindex="0" role="button" class="tab' + (tab === 'leki' ? ' active' : '') + '" data-tab="leki">Leki</div>' +
    '<div tabindex="0" role="button" class="tab' + (tab === 'matryca' ? ' active' : '') + '" data-tab="matryca">Matryca refundacji</div></div>';
  if (anyPartial) h += '<div class="banner"><b>⚠ S tylko w wybranych wskazaniach</b><span>Leki oznaczone <span class="badge s-badge s-part">S</span> są bezpłatne dla 65+ tylko w niektórych wskazaniach. Najedź lub dotknij, aby zobaczyć, w których.</span></div>';
  if (hlNr) {
    var w = DB.wskOf(g, hlNr);
    h += '<div class="banner info"><b>Podświetlone wskazanie ' + R.wskNo(hlNr) + '</b><span>' + esc(w ? w.etykieta : '') + ' – leki bez refundacji w tym wskazaniu są przygaszone.</span>' +
      '<button class="btn btn-sm" style="margin-left:auto" data-act="clear-wsk">Wyczyść</button></div>';
  }
  h += R.filters(f, { noKidney: g.typ === 'szczepionki', prodIds: uniq(DB.leki.filter(function (e) { return e.g === g; }).map(function (e) { return e.l.producent; })) });
  var main;
  if (tab === 'matryca') main = R.matrix(k, g, f);
  else {
    main = DB.substOrder(g).map(function (s) { return R.substCard(k, g, s, f, hlNr); }).join('');
    if (!main.trim()) main = '<div class="empty">Żaden lek nie spełnia wybranych filtrów. Poluzuj filtry (np. „tylko S” lub producentów).</div>';
  }
  var ukryte = DB.leki.filter(function (e) { return e.g === g && !R.passes(e, f, tab === 'matryca' ? null : hlNr); }).length;
  if (ukryte) main = '<div class="filtr-info">Filtry ukrywają preparaty: <b>' + ukryte + '</b> <button type="button" class="btn btn-sm" data-act="clear-filters">Pokaż wszystkie</button></div>' + main;
  return h + '<div class="group-layout" data-kat="' + k.id + '" data-g="' + g.id + '"><div>' + main + '</div>' + R.wskPanel(k, g, hlNr) + '</div>' +
    '<div style="margin-top:16px">' + R.tierLegend() + '</div>';
};

/* tagi rozpoznań: filtr z wyszukiwarki + zwinięcie do dwóch rzędów */
App.tagPickerLayout = function () {
  var $p = $('.tag-picker');
  if (!$p.length) return;
  var terms = norm(App.tagQ || '').split(/\s+/).filter(Boolean);
  var $chips = $p.find('.chip');
  $chips.each(function () {
    var key = String($(this).data('key'));
    $(this).prop('hidden', !terms.every(function (t) { return key.indexOf(t) >= 0; })).removeClass('over');
  });
  var $vis = $chips.filter(':not([hidden])');
  $('.tag-none').prop('hidden', !!$vis.length);
  var $btn = $('[data-act="tags-toggle"]');
  // podczas wyszukiwania pokazujemy wszystkie trafienia
  if (terms.length) { $btn.prop('hidden', true); return; }
  var rows = [], over = 0;
  $vis.each(function () {
    var top = this.offsetTop;
    if (rows.indexOf(top) < 0) rows.push(top);
    if (rows.length > 2) { over++; if (!App.tagsOpen) $(this).addClass('over'); }
  });
  $btn.prop('hidden', !over).html(App.tagsOpen ? 'Zwiń' : 'Pokaż wszystkie (' + $vis.length + ')');
};

/* klikalny przykład w pustym stanie */
App.exLink = function (t) { return '<button type="button" class="ex-link" data-ex="' + esc(t) + '">' + esc(t) + '</button>'; };

App.viewByTag = function (q) {
  var sel = (q.tagi || '').split(',').filter(Boolean);
  var onlyS = q.s === '1';
  var counts = DB.tagCounts();
  // wg liczby wskazań (malejąco), potem alfabetycznie; wybór nie zmienia miejsca
  var tags = DB.allTags().filter(function (t) { return counts[t]; }).sort(function (a, b) {
    return counts[b] - counts[a] || a.localeCompare(b, 'pl');
  });
  var h = '<div class="page-head"><div class="grow"><h1>Refundacja wg rozpoznania</h1><div class="sub">Wybierz jedno lub kilka rozpoznań. Wyniki obejmują wszystkie kategorie i są posortowane wg preferencji producenta.</div></div></div>';
  // ta sama struktura i klasy co pole w „Lekach złożonych” – identyczny wygląd i rozmiar
  h += '<div class="cb-search tag-filter"><div class="cb-field"><span class="hs-ico">' + icn('search') + '</span>' +
    '<input id="tag-filter" type="text" value="' + esc(App.tagQ || '') + '" placeholder="Wpisz rozpoznanie lub jego skrót, np. nadciśnienie, AF, cukrzyca…" autocomplete="off" spellcheck="false" aria-label="Szukaj rozpoznania"></div></div>';
  h += '<div class="tag-picker' + (App.tagsOpen ? ' open' : '') + '">' + tags.map(function (t) {
    var al = DB.tagAlias(t);
    return '<button type="button" class="chip click' + (sel.indexOf(t) >= 0 ? ' on' : '') + '" data-tag="' + esc(t) + '" data-key="' + esc(norm(t + ' ' + al)) + '"' +
      (al ? ' title="' + esc(al) + '"' : '') + ' aria-pressed="' + (sel.indexOf(t) >= 0) + '">' + esc(t) + '</button>';
  }).join('') + '</div>' +
    '<div class="tag-more"><button type="button" class="btn btn-sm btn-ghost" data-act="tags-toggle" hidden></button><span class="tag-none muted small" hidden>Brak rozpoznań pasujących do wyszukiwania.</span></div>';
  h += '<div class="filters"><label><input type="checkbox" id="only-s"' + (onlyS ? ' checked' : '') + '> Tylko z S (pacjent 65+)</label>' +
    R.plCheck(App.filters) + R.sortSelect(App.filters) +
    (sel.length ? '<button class="btn btn-sm" data-act="clear-tags">Wyczyść wybór</button>' : '') + '</div>';
  if (!sel.length) return h + '<div class="empty">Wybierz rozpoznanie powyżej, np. ' + ['Niewydolność serca', 'Migotanie przedsionków', 'Cukrzyca'].map(App.exLink).join(', ') + '.</div>';
  var any = false;
  DB.kategorie.forEach(function (k) {
    DB.grupy(k.id).forEach(function (g) {
      var wybrany = function (t) { return sel.indexOf(t) >= 0; };
      /* „Wszystkie z ChPL” pasuje też przez rozpoznania z ChPL danego preparatu (lek.tagiChpl) */
      var pasuje = function (l, w) { return (w.tagi || []).some(wybrany) || (/^Wszystkie/.test(w.etykieta) && (l.tagiChpl || []).some(wybrany)); };
      var lekiG = DB.leki.filter(function (e) { return e.g === g; });
      var ws = (g.wskazania || []).filter(function (w) { return (w.tagi || []).some(wybrany) || lekiG.some(function (e) { return pasuje(e.l, w); }); });
      if (!ws.length) return;
      var entries = lekiG.filter(function (e) {
        return ws.some(function (w) { return pasuje(e.l, w) && DB.levelFor(e.l, w.nr) && (!onlyS || DB.seniorFor(e.l, w.nr)); });
      });
      if (!entries.length) return;
      any = true;
      entries = DB.sortLeki(entries, App.filters.sort);
      h += '<div class="card result-group"><div class="head"><div class="grow"><div class="crumbs" style="margin:0">' + esc(k.nazwa) + '</div>' +
        '<h2><a href="#/k/' + k.id + '/' + g.id + '">' + esc(g.nazwa) + '</a></h2></div></div>' +
        '<div class="table-wrap" style="border:0;border-radius:0"><table class="tbl matrix"><thead><tr><th class="sticky">Lek</th>' +
        ws.map(function (w) { return '<th class="wcol"' + tipAttr(R.wskTip(g, w)) + '>' + R.wskNo(w.nr) + ' ' + esc(w.etykieta) + '</th>'; }).join('') + '<th class="fill"></th></tr></thead><tbody>' +
        entries.map(function (e) {
          return '<tr class="' + R.plCls(e.l).trim() + '" data-uid="' + esc(e.uid) + '" style="cursor:pointer">' + R.matrixLek(e) +
            ws.map(function (w) {
              var lv = pasuje(e.l, w) && DB.levelFor(e.l, w.nr);
              if (!lv) return '<td class="cell muted">·</td>';
              return '<td class="cell">' + R.levelBadge(lv) + (DB.seniorFor(e.l, w.nr) ? ' <span class="badge s-full">S</span>' : (DB.seniorInfo(e.l).typ !== 'none' ? '<span class="no-s">bez S</span>' : '')) + '</td>';
            }).join('') + '<td class="fill"></td></tr>';
        }).join('') + '</tbody></table></div></div>';
    });
  });
  if (!any) h += '<div class="empty">Brak refundowanych leków dla wybranych rozpoznań' + (onlyS ? ' z S' : '') + '.</div>';
  return h;
};

/* ---------- leki złożone wg składników ----------
   Wpisy (substancje albo całe grupy, np. ACEI) trzymamy w adresie (#/polaczenia?s=amlodypina,g.leki-hipotensyjne.acei).
   Dodawanie i usuwanie odświeża tylko chipy i wyniki, żeby pole wpisywania nie traciło fokusu. */
App.comboSel = function () {
  return uniq((App.route.query.s || '').split(',').filter(function (c) { return c && DB.tokenOf(c); }));
};
App.viewCombos = function () {
  var sel = App.comboSel();
  var h = '<div class="page-head"><div class="grow"><h1>Leki złożone</h1><div class="sub">Wpisz substancję, grupę (np. <b>ACEI</b>) albo nazwę handlową leku i zatwierdź Enterem, potem kolejną. ' +
    'Lista pokazuje preparaty złożone zawierające wszystkie wybrane pozycje, a gdy takich nie ma – najlepsze zestawy.</div></div></div>';
  h += '<div class="cb-search"><div class="cb-field" id="cb-field"><span class="hs-ico">' + icn('search') + '</span>' +
    '<span id="cb-chips">' + App.comboChips(sel) + '</span>' +
    '<input id="cb-input" type="text" placeholder="' + App.comboPlaceholder(sel) + '" autocomplete="off" spellcheck="false" aria-label="Dodaj substancję, grupę lub lek" aria-autocomplete="list" aria-controls="cb-sugg">' +
    '<button type="button" class="cb-clear-btn" data-act="cb-clear" aria-label="Wyczyść wszystkie pozycje" title="Wyczyść wszystko"' + (sel.length ? '' : ' hidden') + '>' + icn('close') + '</button>' +
    '</div><div id="cb-sugg" class="search-results" role="listbox" hidden></div></div>';
  h += R.filters(App.filters);
  return h + '<div id="cb-results">' + App.comboResults(sel) + '</div>';
};
App.comboPlaceholder = function (sel) {
  return sel.length ? 'Dodaj kolejną substancję, grupę lub lek…' : 'Wpisz substancję, grupę lub lek, np. ACEI, amlodypina, Co-Prestarium…';
};
/* nazwy handlowe wybrane zamiast składników: ?n=Co-Prestarium~peryndopryl+amlodypina|…
   Wyszukiwanie działa na składnikach z „s”, „n” zmienia tylko wygląd chipów. */
App.comboNames = function (sel, list) {
  var used = {};
  list = list || String(App.route.query.n || '').split('|').map(function (p) {
    var i = p.lastIndexOf('~');
    return { name: p.slice(0, i), keys: i > 0 ? p.slice(i + 1).split('+') : [] };
  });
  return list.filter(function (x) {
    var ok = x.name && x.keys.length && x.keys.every(function (k) { return sel.indexOf(k) >= 0 && !used[k]; });
    if (ok) x.keys.forEach(function (k) { used[k] = 1; });
    return ok;
  });
};
App.comboChips = function (sel) {
  var names = App.comboNames(sel);
  return sel.map(function (key) {
    var x = names.find(function (n) { return n.keys.indexOf(key) >= 0; });
    var t = DB.tokenOf(key), grp = !x && t.typ === 'grupa', label = x ? x.name : t.name;
    // preparat: jeden chip w miejscu pierwszego składnika
    if (x && sel.filter(function (k) { return x.keys.indexOf(k) >= 0; })[0] !== key) return '';
    var title = x ? x.keys.map(function (k) { return DB.tokenOf(k).name; }).join(' + ') : grp ? 'Grupa: ' + t.sub : '';
    return '<span class="chip on cb-chip' + (grp ? ' is-group' : '') + (x ? ' is-trade' : '') + '" data-c="' + esc(x ? x.keys.join('+') : key) + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(label) +
      '<button type="button" data-act="cb-remove" aria-label="Usuń ' + esc(label) + '">' + icn('close') + '</button></span>';
  }).join('');
};
/* nazwa połączenia z wyróżnionymi składnikami, które pokrywają wpisy */
App.comboName = function (s, tokens) {
  var parts = s.nazwa.split(/\s*\+\s*/);
  if (parts.length !== s.sklad.length) return esc(s.nazwa);
  var hit = function (c) { return tokens.some(function (t) { return t.slugs.indexOf(c) >= 0; }); };
  return parts.map(function (p, i) { return hit(s.sklad[i]) ? '<mark>' + esc(p) + '</mark>' : esc(p); }).join(' + ');
};
/* karta jednego połączenia z jego lekami; { html, n } – n = liczba pokazanych leków (0 = ukryte filtrami) */
App.comboCard = function (se, tokens, extras) {
  var f = App.filters;
  var all = DB.leki.filter(function (e) { return e.s === se.s; });
  var entries = DB.sortLeki(all.filter(function (e) { return R.passes(e, f); }), f.sort);
  if (!entries.length) return { html: '', n: 0, all: all.length };
  return { n: entries.length, all: all.length, html: '<section class="card subst-card cb-card"><div class="subst-head"><a class="subst-name" href="#/k/' + se.kat.id + '/' + se.g.id + '/' + se.s.id + '">' +
    App.comboName(se.s, tokens) + '</a><span class="cb-where">' + esc(se.kat.nazwa) + '\u00a0| ' + esc(se.g.skrot || se.g.nazwa) + '</span>' +
    (extras && extras.length ? '<span class="cb-extra"' + tipAttr('Ten preparat zawiera też substancje, których nie wybrano') + '>+ dodatkowo: ' + esc(extras.map(DB.skladName).join(', ')) + '</span>' : '') +
    '<span class="right">' + R.kidney(se.s) + '</span></div>' +
    '<div class="drug-list">' + R.drugHead(false) + entries.map(function (e) { return R.drugRow(e); }).join('') +
    (entries.length < all.length ? '<div class="empty small">Ukryto ' + (all.length - entries.length) + ' z ' + all.length + ' (filtry)</div>' : '') + '</div></section>' };
};
/* wpis „osobno”: leki monoterapii tej substancji / grupy, zwinięte */
App.comboSolo = function (t) {
  var f = App.filters;
  var all = DB.leki.filter(function (e) { return !(e.s.sklad && e.s.sklad.length) && e.kat.id !== 'szczepionki' && t.slugs.indexOf(e.s.id) >= 0; });
  var entries = DB.sortLeki(all.filter(function (e) { return R.passes(e, f); }), f.sort);
  return '<details class="cb-solo"><summary>' + icn('chevron') + '<span class="cb-tag">osobno</span><b>' + esc(t.name) + '</b>' +
    '<span class="cb-where">' + esc(t.sub) + '</span><span class="comb-n">' + plural(entries.length, 'lek') + '</span>' +
    (t.href ? '<a class="cb-open" href="' + t.href + '">otwórz ' + icn('arrow') + '</a>' : '') + '</summary>' +
    '<div class="drug-list">' + (entries.length ? R.drugHead(false) + entries.map(function (e) { return R.drugRow(e, { showSubst: t.typ === 'grupa' }); }).join('') :
      '<div class="empty small">Brak leków' + (all.length ? ' spełniających filtry' : ' w monoterapii w bazie') + '</div>') + '</div></details>';
};
App.comboSet = function (set, tokens, title) {
  var formula = set.pieces.map(function (p) {
    return p.kind ? tokens.filter(function (t, i) { return p.kind.mask & (1 << i); }).map(function (t) { return t.name; }).join(' + ') : tokens[p.solo].name;
  });
  var h = '<section class="cb-set' + (set.extra ? ' has-extra' : '') + '"><div class="cb-set-head"><h2>' + title + '</h2>' +
    '<span class="cb-formula">' + formula.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('<i>+</i>') + '</span>' +
    '<span class="comb-n">' + plural(set.n, 'preparat') + '</span></div>';
  set.pieces.forEach(function (p, pi) {
    if (!p.kind) { h += App.comboSolo(tokens[p.solo]); return; }
    var cards = p.kind.items.slice().sort(function (a, b) { return a.se.s.nazwa.localeCompare(b.se.s.nazwa, 'pl'); })
      .map(function (x) { return App.comboCard(x.se, tokens, x.m.extras); });
    var shown = cards.filter(function (c) { return c.n; });
    h += '<div class="cb-piece"><div class="cb-piece-head"><span class="cb-tag">' + (shown.length > 1 ? 'do wyboru' : 'połączenie') + '</span><b>' + esc(formula[pi]) + '</b>' +
      '<span class="comb-n">' + plural(p.kind.items.length, 'polaczenie') + '</span></div>' +
      (shown.length ? shown.map(function (c) { return c.html; }).join('') : '<div class="empty small">Wszystkie leki tego połączenia ukryte przez filtry.</div>') + '</div>';
  });
  return h + '</section>';
};
App.comboResults = function (sel) {
  if (!sel.length) return '<div class="empty">Zacznij wpisywać nazwę substancji, grupy lub leku, np. ' + App.exLink('amlodypina') + ', ' + App.exLink('ACEI') + ' albo ' + App.exLink('Co-Prestarium') + ', i zatwierdź Enterem.</div>';
  var tokens = sel.map(DB.tokenOf);
  var plan = DB.comboPlan(tokens);
  var clear = '<button class="btn btn-sm" data-act="cb-clear">Wyczyść wybór</button>';
  if (plan.exact) {
    var hidden = 0, nLek = 0;
    var cards = plan.exact.sort(function (a, b) {
      return a.s.sklad.length - b.s.sklad.length || a.s.nazwa.localeCompare(b.s.nazwa, 'pl');
    }).map(function (se) {
      var c = App.comboCard(se, tokens);
      if (!c.n && c.all) hidden++;
      nLek += c.n;
      return c.html;
    }).join('');
    var shown = plan.exact.length - hidden;
    return '<div class="cb-summary">' + (shown ? plural(shown, 'polaczenie') + ', ' + plural(nLek, 'lek') : 'Brak leków') +
      (hidden ? ' <span class="muted">(' + hidden + ' ukryte przez filtry)</span>' : '') + clear + '</div>' + cards;
  }
  if (plan.none) {
    return '<div class="cb-summary">Brak preparatów złożonych' + clear + '</div>' +
      '<div class="banner"><b>Brak połączeń</b><span>Żaden preparat złożony nie łączy co najmniej dwóch z wybranych pozycji – każdą trzeba podać osobno.</span></div>' +
      tokens.map(App.comboSolo).join('');
  }
  var h = '<div class="cb-summary">Brak jednego preparatu ze wszystkimi pozycjami – najlepsze zestawy' + clear + '</div>';
  h += plan.best.map(function (s, i) { return App.comboSet(s, tokens, plan.best.length > 1 ? 'Najlepszy zestaw ' + (i + 1) : 'Najlepszy zestaw'); }).join('');
  if (plan.rest.length) {
    var rest = plan.rest.slice(0, 10);
    h += '<details class="cb-more"><summary>' + icn('chevron') + 'Pokaż inne zestawy (' + plan.rest.length + ')</summary>' +
      rest.map(function (s, i) { return App.comboSet(s, tokens, 'Zestaw ' + (plan.best.length + i + 1) + (s.extra ? ' <span class="cb-extra">z dodatkowymi substancjami</span>' : '')); }).join('') +
      (plan.rest.length > rest.length ? '<div class="empty small">Pokazano 10 z ' + plan.rest.length + '.</div>' : '') + '</details>';
  }
  return h;
};
App.comboApply = function (sel, names) {
  var n = App.comboNames(sel, names).map(function (x) { return x.name + '~' + x.keys.join('+'); }).join('|');
  App.route.query = sel.length ? { s: sel.join(',') } : {};
  if (n) App.route.query.n = n;
  history.replaceState(null, '', '#/polaczenia' + (sel.length ? '?s=' + sel.map(encodeURIComponent).join(',') : '') + (n ? '&n=' + encodeURIComponent(n) : ''));
  $('#cb-chips').html(App.comboChips(sel));
  $('.cb-clear-btn').prop('hidden', !sel.length);
  $('#cb-results').html(App.comboResults(sel));
  $('#cb-input').val('').attr('placeholder', App.comboPlaceholder(sel)).trigger('focus');
  App.comboSuggest();
};
/* podpowiedzi: substancje, grupy i nazwy handlowe; bez już wybranych i nakładających się z nimi (np. peryndopryl, gdy wybrano ACEI) */
App.comboCovered = function (selT, key) {
  var t = DB.tokenOf(key);
  return !t || selT.some(function (s) { return DB.tokensOverlap(s, t); });
};
App.comboSuggest = function () {
  var $in = $('#cb-input'), q = norm($in.val().trim());
  var selT = App.comboSel().map(DB.tokenOf);
  var list = DB.comboTokens().filter(function (t) {
    if (selT.some(function (s) { return DB.tokensOverlap(s, t); })) return false;
    return q ? t.search.indexOf(q) >= 0 : t.n > 0;
  });
  // nazwy handlowe (dopiero po wpisaniu czegoś); lek, którego wszystkie składniki są już wybrane, nic nie doda
  if (q) {
    DB.comboTradeNames().forEach(function (l) {
      if (l.search.indexOf(q) < 0) return;
      var add = l.keys.filter(function (k) { return !App.comboCovered(selT, k); });
      if (add.length) list.push($.extend({}, l, { add: add }));
    });
  }
  var ord = { grupa: 0, substancja: 1, lek: 2 };
  list.sort(function (a, b) {
    var pa = q && norm(a.name).indexOf(q) === 0 ? 0 : 1, pb = q && norm(b.name).indexOf(q) === 0 ? 0 : 1;
    return pa - pb || ord[a.typ] - ord[b.typ] || a.name.localeCompare(b.name, 'pl') || a.sub.localeCompare(b.sub, 'pl');
  });
  list = list.slice(0, 60);
  App.cbList = list;
  App.cbSel = 0;
  var $s = $('#cb-sugg');
  if (!list.length && !q) { $s.prop('hidden', true); return; }
  $s.html(list.length ? list.map(function (t, i) {
    var type = t.typ === 'grupa' ? 'Grupa' : t.typ === 'lek' ? 'Lek' : 'Substancja';
    var n = t.typ !== 'lek' ? (t.n ? plural(t.n, 'polaczenie') : 'brak połączeń') :
      t.add.length < t.keys.length ? 'doda ' + t.add.map(function (k) { return DB.tokenOf(k).name; }).join(' + ') :
      t.combo ? plural(t.keys.length, 'skladnik') : '';
    return '<div class="sr-item' + (i === 0 ? ' active' : '') + '" role="option" data-i="' + i + '"><span class="sr-type">' + type + '</span>' +
      '<span class="sr-main"><span class="sr-label">' + esc(t.name) + '</span><span class="sr-sub">' + esc(t.sub) + '</span></span>' +
      '<span class="comb-n">' + esc(n) + '</span></div>';
  }).join('') : '<div class="sr-empty">' + App.comboNoHit(q, selT, $in.val()) + '</div>').prop('hidden', false).each(window.fitList);
};
/* pusta lista podpowiedzi: brak w bazie czy już objęte wybraną grupą / substancją */
App.comboNoHit = function (q, selT, raw) {
  var hit = DB.comboTokens().find(function (t) { return t.search.indexOf(q) >= 0; });
  var owner = hit && selT.find(function (s) { return DB.tokensOverlap(s, hit); });
  if (owner) {
    // składnik schowany pod nazwą preparatu: wskazujemy preparat, nie substancję
    var x = App.comboNames(App.comboSel()).find(function (n) { return n.keys.indexOf(owner.key) >= 0; });
    if (x) return esc(hit.name) + ' – w składzie wybranego preparatu <b>' + esc(x.name) + '</b>';
    if (owner.key === hit.key) return '<b>' + esc(hit.name) + '</b> – już na liście';
    return esc(hit.name) + ' – już objęte wybraną pozycją <b>' + esc(owner.name) + '</b>';
  }
  var lek = DB.comboTradeNames().find(function (l) { return l.search.indexOf(q) >= 0; });
  if (lek) return esc(lek.name) + ' (' + esc(lek.subst) + ') – wszystkie składniki już wybrane';
  return 'Brak substancji, grupy ani leku „' + esc(raw) + '”';
};
App.comboPick = function (i) {
  var t = (App.cbList || [])[i];
  if (!t) return;
  var sel = App.comboSel(), names = App.comboNames(sel);
  if (t.typ === 'lek') names.push({ name: t.name, keys: t.add });
  App.comboApply(sel.concat(t.typ === 'lek' ? t.add : t.key), names);
};

/* ściąga kodów ICD-10: klik w kod kopiuje go do schowka */
App.viewIcd = function (q) {
  var grupy = DB.icd.grupy || [];
  var n = 0;
  grupy.forEach(function (g) { n += (g.kody || []).length; });
  var h = '<div class="page-head"><div class="grow"><h1>Kody ICD-10</h1><div class="sub">Kliknij kod, aby go skopiować.</div></div>' +
    '<button class="btn edit-only" data-act="icd-grupa-add">+ Grupa</button></div>';
  if (!n && !App.editing) return h + '<div class="empty">Brak pliku <code>data/icd10.json</code> albo jest pusty.</div>';
  h += '<div class="icd-filter"><span class="hs-ico">' + icn('search') + '</span>' +
    '<input id="icd-filter" type="search" placeholder="Filtruj po kodzie lub nazwie, np. N39 albo rwa" autocomplete="off" spellcheck="false" aria-label="Filtruj kody ICD-10"></div>';
  function section(g) {
    return '<section class="card icd-group" data-g="' + esc(g.id) + '"><div class="icd-head"><h2>' + esc(g.nazwa) + '</h2>' +
      '<button class="btn btn-sm edit-only" data-act="icd-grupa-edit" aria-label="Edytuj grupę">' + icn('edit') + '</button>' +
      '<button class="btn btn-sm edit-only" data-act="icd-add">+ kod</button></div><ul>' + (g.kody || []).map(function (c) {
      return '<li class="icd-row" data-kod="' + esc(c.kod) + '" data-key="' + esc(norm(c.kod + ' ' + c.kod.replace(/\./g, '') + ' ' + c.nazwa + ' ' + (c.notatka || '') + ' ' + (c.szukaj || ''))) + '" data-nazwa="' + esc(c.nazwa) + '">' +
        '<button class="icd-code" data-act="icd-copy" data-kod="' + esc(c.kod) + '" title="Kopiuj kod ' + esc(c.kod) + '">' + esc(c.kod) + icn('copy') + '</button>' +
        '<div class="icd-txt"><span class="icd-name">' + esc(c.nazwa) + '</span>' +
        (c.notatka ? '<span class="icd-note">' + esc(c.notatka) + '</span>' : '') +
        '</div>' +
        '<button class="btn btn-sm edit-only icd-edit" data-act="icd-edit" aria-label="Edytuj kod ' + esc(c.kod) + '">' + icn('edit') + '</button></li>';
    }).join('') + '</ul></section>';
  }
  // dwie kolumny o podobnej wysokości: grupy zostają w kolejności, szukamy najlepszego punktu podziału
  var total = 0, acc = 0, cut = grupy.length, best = Infinity;
  grupy.forEach(function (g) { total += (g.kody || []).length + 2; });
  grupy.forEach(function (g, i) {
    acc += (g.kody || []).length + 2;
    var diff = Math.abs(total - 2 * acc);
    if (diff < best) { best = diff; cut = i + 1; }
  });
  h += '<div class="icd-groups"><div class="icd-col">' + grupy.slice(0, cut).map(section).join('') + '</div>' +
    '<div class="icd-col">' + grupy.slice(cut).map(section).join('') + '</div></div>' +
    '<div class="empty icd-none" hidden>Brak kodów pasujących do filtra.</div>';
  return h;
};
App.copyText = function (txt) {
  // zapasowo: stara metoda przez ukryte pole tekstowe
  function legacy() {
    var $t = $('<textarea readonly>').val(txt).css({ position: 'fixed', top: 0, opacity: 0 }).appendTo('body');
    $t[0].select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    $t.remove();
    return ok;
  }
  var d = $.Deferred();
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(txt).then(d.resolve, function () { if (legacy()) d.resolve(); else d.reject(); });
  } else if (legacy()) d.resolve(); else d.reject();
  return d.promise();
};
/* ptaszek zamiast ikony kopiowania na klikniętym przycisku; po chwili wraca ikona */
App.copied = function (el) {
  var $b = $(el), $s = $b.find('svg').first();
  if (!$s.length) return;
  clearTimeout($b.data('cpT'));
  if ($b.data('cpOrig') === undefined) $b.data('cpOrig', $s.html());
  $s.html('<path class="cp-tick" d="M5 12.5l4.5 4.5L19 7"/>');
  $b.addClass('is-copied');
  $b.data('cpT', setTimeout(function () {
    $s.html($b.data('cpOrig')); $b.removeData('cpOrig').removeClass('is-copied');
  }, 1500));
};
/* strona startowa: pusty placeholder co kilka sekund podaje przykład zapytania (bez ruchu przy „ogranicz ruch”) */
App.homeHints = function (on) {
  clearInterval(App._hintT);
  var $in = $('#home-search');
  if (!on || !$in.length) return;
  // wąski ekran: długi opis się nie mieści, zaczynamy od samego „Szukaj”
  if (window.matchMedia('(max-width: 860px)').matches) $in.attr('placeholder', 'Szukaj leku lub rozpoznania');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var base = $in.attr('placeholder'), last = -1,
    ex = ['amlodypina', 'I50', 'PChN', 'Co-Prestarium', 'metformina', 'N39', 'Adamed', 'eGFR', 'SCORE2', 'Eliquis', 'cukrzyca', 'kaszel', 'prednizolon', 'atorwastatyna'];
  // losowo, bez powtórzenia z rzędu; opis domyślny też w puli (3 z 17 miejsc)
  App._hintT = setInterval(function () {
    var el = document.getElementById('home-search');
    if (!el || el.value || document.hidden) return;
    var i;
    do { i = Math.floor(Math.random() * (ex.length + 3)); } while (i === last);
    last = i;
    el.placeholder = i >= ex.length ? base : 'np. ' + ex[i];
  }, 2500);
};
App.copyIcd = function (kod, el) {
  App.copyText(kod).then(function () { App.copied(el); App.toast('Skopiowano kod ' + kod); },
    function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
};

/* spis wszystkich ściąg, pogrupowany wg kategorii; ściągi rozwijane na miejscu.
   Stan rozwinięcia jest wspólny z zakładką „Ściągi” kategorii (CHEAT_KEY). */
App.viewCheats = function (q) {
  q = q || {};
  // sekcje: ściągi ogólne (bez kategorii leków) na końcu, po kategoriach
  var secs = DB.kategorie.map(function (k) {
    return { id: k.id, nazwa: k.nazwa, href: '#/k/' + k.id + '?tab=sciagi', list: (DB.kat[k.id] || {}).sciagi || [] };
  }).concat([{ id: OGOLNE_ID, nazwa: 'Inne', href: '', list: DB.ogolne.sciagi || [] }])
    .filter(function (s) { return s.list.length; });
  var n = secs.reduce(function (s, x) { return s + x.list.length; }, 0);
  var h = '<div class="crumbs"><a href="#/">Start</a></div><div class="page-head"><div class="grow"><h1>Ściągi</h1>' +
    '<div class="sub">Zobacz też <a href="#/icd">ściągę kodów ICD-10</a></div></div></div>';
  if (!n) return h + '<div class="empty">Brak ściąg w bazie.</div>';
  var saved = load(CHEAT_KEY, {}), allOpen = true;
  var body = secs.map(function (s) {
    var open = saved[s.id] || [];
    return '<div class="section-title"><h2>' + (s.href ? '<a href="' + s.href + '">' + esc(s.nazwa) + '</a>' : esc(s.nazwa)) + '</h2><span class="line"></span></div>' +
      '<div class="cheat-list" data-kat="' + s.id + '">' + s.list.map(function (c, i) {
        var isOpen = open.indexOf(c.tytul) >= 0 || q.sciaga === s.id + '-' + i;
        if (!isOpen) allOpen = false;
        // id ściągi musi być unikalny na stronie z wieloma sekcjami
        return R.cheat(c, i, isOpen).replace('id="sciaga-' + i + '"', 'id="sciaga-' + s.id + '-' + i + '"');
      }).join('') + '</div>';
  }).join('');
  return h + '<div class="cheat-bar"><button class="btn btn-sm" data-act="cheat-all">' + (allOpen ? 'Zwiń wszystkie' : 'Rozwiń wszystkie') + '</button></div>' + body;
};

/* spis materiałów dla pacjentów, pogrupowany wg kategorii; bez kategorii → „Pozostałe” (na końcu). */
App.viewMaterials = function (q) {
  q = q || {};
  var secs = DB.kategorie.map(function (k) {
    return { id: k.id, nazwa: k.nazwa, href: '#/k/' + k.id + '?tab=materialy', list: (DB.kat[k.id] || {}).materialy || [] };
  }).concat([{ id: OGOLNE_ID, nazwa: 'Pozostałe', href: '', list: DB.ogolne.materialy || [] }])
    .filter(function (s) { return s.list.length; });
  var n = secs.reduce(function (s, x) { return s + x.list.length; }, 0);
  var h = '<div class="crumbs"><a href="#/">Start</a></div><div class="page-head"><div class="grow"><h1>Materiały dla pacjentów</h1>' +
    '<div class="sub">PDF do wydruku.</div></div></div>';
  if (!n) return h + '<div class="empty">Brak materiałów w bazie.</div>';
  return h + secs.map(function (s) {
    return '<div class="section-title"><h2>' + (s.href ? '<a href="' + s.href + '">' + esc(s.nazwa) + '</a>' : esc(s.nazwa)) + '</h2><span class="line"></span></div>' +
      '<ul class="mat-list">' + s.list.map(function (m, i) {
        return R.material(m, s.id + '-' + matKey(m, i), matMatch(q.material, m, i, s.id + '-'));
      }).join('') + '</ul>';
  }).join('');
};

/* druk z danych materiału – tylko do przygotowania PDF-ów (tools/materialy-pdf.mjs): treść w #print-root,
   reszta strony ukryta (@media print, body.printing); na czas druku jasny motyw */
App.printMaterial = function (m) { App.printNode(R.matDoc(m)); };
/* druk dowolnego bloku HTML (materiał, schemat z narzędzia) przez #print-root */
App.printNode = function (node) {
  var root = document.documentElement, prevTheme = root.getAttribute('data-theme');
  $('#print-root').remove();
  $('<div id="print-root"></div>').append(node).appendTo('body');
  // materiał poziomy w Safari (WebKit nie ustawia orientacji z CSS): kartka zostaje pionowa, a treść jest obracana o 90°
  var $doc = $('#print-root > .mat-land');
  if ($doc.length && /^Apple/.test(navigator.vendor || '')) $('#print-root').addClass('rot');
  $('body').addClass('printing');
  root.setAttribute('data-theme', 'light');
  var done = false;
  var cleanup = function () {
    if (done) return; done = true;
    $('body').removeClass('printing');
    $('#print-root').remove();
    if (prevTheme) root.setAttribute('data-theme', prevTheme); else root.removeAttribute('data-theme');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  // Safari bywa bez „afterprint” – sprzątanie także po powrocie z okna druku
  setTimeout(cleanup, 1000);
};

/* narzędzia pogrupowane wg kategorii; wpis z odnośnikiem (ta sama karta w drugiej kategorii) pomijany, by karta była jedna */
App.toolSections = function () {
  return DB.kategorie.map(function (k) {
    var own = ((DB.kat[k.id] || {}).narzedzia || []).filter(function (t) { return !t.odnosnik; });
    var ids = own.map(function (t) { return t.id; });
    return { id: k.id, nazwa: k.nazwa, href: '#/k/' + k.id + '?tab=narzedzia', list: DB.narzedzia(k.id).filter(function (t) { return ids.indexOf(t.id) >= 0; }) };
  }).concat([{ id: OGOLNE_ID, nazwa: 'Inne', href: '', list: DB.ogolne.narzedzia || [] }]).filter(function (s) { return s.list.length; });
};

/* spis wszystkich narzędzi (kalkulatorów), pogrupowany wg kategorii; karty rozwijane na miejscu */
App.viewTools = function (q) {
  q = q || {};
  var secs = App.toolSections();
  var n = secs.reduce(function (s, x) { return s + x.list.length; }, 0);
  var h = '<div class="crumbs"><a href="#/">Start</a></div><div class="page-head"><div class="grow"><h1>Narzędzia</h1>' +
    '<div class="sub">Kalkulatory i formularze.</div></div></div>';
  if (!n) return h + '<div class="empty">Brak narzędzi w bazie.</div>';
  return h + secs.map(function (s) {
    return '<div class="section-title"><h2>' + (s.href ? '<a href="' + s.href + '">' + esc(s.nazwa) + '</a>' : esc(s.nazwa)) + '</h2><span class="line"></span></div>' +
      '<div class="tool-list" data-kat="' + s.id + '">' + s.list.map(function (t, i) {
        return R.tool(t, i, n === 1 || q.narzedzie === t.id);
      }).join('') + '</div>';
  }).join('');
};

App.viewProducers = function () {
  var list = DB.producenci.slice().sort(function (a, b) { return a.nazwa.localeCompare(b.nazwa, 'pl'); });
  var h = '<div class="page-head"><div class="grow"><h1>Producenci</h1><div class="sub">Posortowani alfabetycznie.</div></div>' +
    '<button class="btn edit-only" data-act="add-prod">+ Producent</button></div>' + R.tierLegend() +
    '<div class="filters">' + R.plCheck(App.filters) + '</div>' +
    '<div class="prod-cols">';
  var ile = function (p) { return DB.leki.filter(function (e) { return e.l.producent === p.id; }).length; };
  if (!App.editing) list = list.filter(ile); // bez leków w bazie – widoczni tylko w trybie edycji
  var rows = list.map(function (p) {
    var c = DB.country(p.kraj);
    var n = ile(p);
    return '<tr' + (App.filters.hlPL && DB.isPolish(p.id) ? ' class="pl"' : '') + '><td><a href="#/producent/' + p.id + '"><b>' + esc(p.nazwa) + '</b></a></td>' +
      '<td class="nowrap">' + DB.flag(p.kraj) + esc(c.nazwa) + R.ueTag(p.kraj) + '</td><td>' + n + '</td>' +
      '<td class="edit-only"><button class="btn btn-sm" data-act="edit-prod" data-pid="' + p.id + '" aria-label="Edytuj producenta">' + icn('edit') + '</button></td></tr>';
  });
  // alfabetycznie: w dół lewej kolumny, potem prawej
  var half = Math.ceil(rows.length / 2);
  [rows.slice(0, half), rows.slice(half)].forEach(function (col) {
    h += '<div class="table-wrap"><table class="tbl"><thead><tr><th>Producent</th><th>Kraj</th><th>Leki</th><th class="edit-only"></th></tr></thead><tbody>' + col.join('') + '</tbody></table></div>';
  });
  return h + '</div>';
};

App.viewProducer = function (pid) {
  var p = DB.prodById[pid];
  if (!p) return App.notFound('Nie ma takiego producenta.');
  var c = DB.country(p.kraj);
  var entries = DB.leki.filter(function (e) { return e.l.producent === pid; });
  var h = '<div class="crumbs"><a href="#/producenci">Producenci</a></div><div class="page-head"><div class="grow"><h1>' + esc(p.nazwa) + '</h1>' +
    '<div class="sub">' + DB.flag(p.kraj) + esc(c.nazwa) + R.ueTag(p.kraj) + '\u00a0| ' + plural(entries.length, 'lek') + '</div></div>' +
    '<button class="btn edit-only" data-act="edit-prod" data-pid="' + p.id + '">' + icn('edit') + 'Edytuj</button></div>';
  DB.kategorie.forEach(function (k) {
    var es = entries.filter(function (e) { return e.kat === k; });
    if (!es.length) return;
    h += '<div class="section-title"><h3>' + esc(k.nazwa) + '</h3><span class="line"></span></div><div class="card drug-list" style="border-top:0">' +
      R.drugHead(R.isVaccList(es)) + es.map(function (e) { return R.drugRow(e, { showSubst: true, vacc: R.isVaccList(es) }); }).join('') + '</div>';
  });
  if (!entries.length) h += '<div class="empty">Brak leków tego producenta.</div>';
  return h;
};

App.viewSettings = function () {
  var h = '<div class="page-head"><div class="grow"><h1>Ustawienia</h1><div class="sub">Zmiany zapisz eksportem <code>ustawienia.json</code>.</div></div></div>';
  h += '<div class="card card-pad"><h3 style="margin-bottom:6px">Tagi rozpoznań</h3><div class="small muted" style="margin-bottom:8px">Lista podpowiadana przy edycji wskazań. Tagi używane w danych są dodawane automatycznie.</div>' +
    '<div class="chips">' + DB.allTags().map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div>' +
    '<div style="margin-top:10px;display:flex;gap:6px"><input type="text" id="new-tag" placeholder="Nowy tag, np. POChP" style="font:inherit;padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text)"><button class="btn" data-act="add-tag">Dodaj tag</button></div></div>';
  return h;
};
App.viewValidate = function () {
  var issues = DB.validate();
  var lv = { err: 'Błąd', warn: 'Uwaga', info: 'Info' };
  var h = '<div class="page-head"><div class="grow"><h1>Sprawdź bazę</h1><div class="sub">' +
    issues.filter(function (i) { return i.lvl === 'err'; }).length + ' błędów · ' + issues.filter(function (i) { return i.lvl === 'warn'; }).length + ' uwag · ' +
    issues.filter(function (i) { return i.lvl === 'info'; }).length + ' informacji</div></div></div>';
  if (!issues.length) return h + '<div class="empty">Baza jest spójna. ✓</div>';
  ['err', 'warn', 'info'].forEach(function (l) {
    var list = issues.filter(function (i) { return i.lvl === l; });
    if (!list.length) return;
    h += '<div class="section-title"><h3>' + lv[l] + ' (' + list.length + ')</h3><span class="line"></span></div><div class="card card-pad"><ul class="issues">' +
      list.map(function (i) { return '<li class="lvl-' + l + '"><a href="' + i.href + '">' + esc(i.where) + '</a> – ' + esc(i.msg).replace('{nr}', i.nr != null ? R.wskNo(i.nr) : '') + '</li>'; }).join('') + '</ul></div>';
  });
  return h;
};

/* ---------- szuflada i modal ---------- */
/* ---------- fokus w oknach (klawiatura) ---------- */
// przy otwarciu fokus wchodzi do okna, przy zamknięciu wraca tam, skąd okno otwarto
var openers = {};
function focusIn(id, el) {
  if ($('#' + id).prop('hidden')) openers[id] = document.activeElement;
  return function () { $(el).attr('tabindex', '-1').trigger('focus'); };
}
function focusBack(id) {
  var el = openers[id];
  delete openers[id];
  if (el && el.isConnected && el !== document.body) el.focus({ preventScroll: true });
}

App.openDrawer = function (uid) {
  var e = DB.lekByUid[uid];
  if (!e) return;
  App.drawerUid = uid;
  DB.addRecent({ uid: uid });
  var enter = focusIn('drawer', '#drawer');
  $('#drawer').html(R.drugDetail(e)).prop('hidden', false).scrollTop(0);
  $('#backdrop').prop('hidden', false);
  enter();
};
App.closeDrawer = function () {
  App.drawerUid = null;
  $('#drawer').prop('hidden', true);
  if ($('#modal').prop('hidden')) $('#backdrop').prop('hidden', true);
  focusBack('drawer');
};
App.openModal = function (html, cls) {
  var enter = focusIn('modal', '#modal .modal-box');
  $('#modal .modal-box').attr('class', 'modal-box ' + (cls || '')).html(html);
  $('#modal').prop('hidden', false).scrollTop(0);
  enter();
};
App.closeModal = function () { App.closeSubModal(); $('#modal').prop('hidden', true).find('.modal-box').empty(); focusBack('modal'); };
/* drugi poziom: mały formularz nad otwartym modalem (np. nowy producent z formularza leku) */
App.openSubModal = function (html, cls) {
  var enter = focusIn('modal-sub', '#modal-sub .modal-box');
  $('#modal-sub .modal-box').attr('class', 'modal-box ' + (cls || '')).html(html);
  $('#modal-sub').toggleClass('sub-wide', cls === 'wide').prop('hidden', false).scrollTop(0);
  enter();
};
App.closeSubModal = function () { $('#modal-sub').prop('hidden', true).find('.modal-box').empty(); focusBack('modal-sub'); };

/* ---------- dymki ---------- */
App.showTip = function (el) {
  var html = $(el).attr('data-tip');
  if (!html) return;
  // dymek w dymku (np. rozwinięcie skrótu w treści przypisu) – drugi poziom #tip2, pierwszy zostaje
  var nested = !!$(el).closest('#tip').length;
  if (!nested) $('#tip2').prop('hidden', true);
  var $t = $(nested ? '#tip2' : '#tip').html(html).prop('hidden', false);
  $t.css({ maxHeight: '', overflowY: '' });
  var r = el.getBoundingClientRect(), tw = $t.outerWidth(), th = $t.outerHeight();
  var left = Math.min(Math.max(8, r.left), window.innerWidth - tw - 8);
  // dymek nigdy nie zasłania elementu: pod nim, a gdy się nie mieści – nad nim; za wysoki dostaje przewijanie
  var below = window.innerHeight - r.bottom - 14, above = r.top - 14, top;
  if (th <= below) top = r.bottom + 6;
  else if (th <= above) top = r.top - th - 6;
  else {
    var useBelow = below >= above, room = Math.max(120, useBelow ? below : above);
    $t.css({ maxHeight: room, overflowY: 'auto' });
    th = $t.outerHeight();
    top = useBelow ? r.bottom + 6 : r.top - th - 6;
  }
  $t.css({ left: left, top: top });
  if (nested) App.tip2El = el; else App.tipEl = el;
};
App.hideTip = function () { $('#tip, #tip2').prop('hidden', true); App.tipEl = App.tip2El = null; };

/* ---------- wyszukiwarka ---------- */
App.searchSel = 0;
App.resultsOf = function ($in) { return $($in.data('results')); };
App.renderSearch = function ($in) {
  $in = $in && $in.jquery ? $in : $(this);
  var q = $in.val();
  var $r = App.resultsOf($in);
  if (!App.ready) return; // baza jeszcze się wczytuje – wyniki po wczytaniu
  if (!q.trim()) { $r.prop('hidden', true); return; }
  var LIMIT = 40;
  var res = DB.search(q, LIMIT + 1), note = '', more = res.length > LIMIT;
  if (more) res = res.slice(0, LIMIT);
  if (!res.length) {
    var fz = DB.fuzzySearch(q, LIMIT);
    if (fz) { res = fz.res; note = '<div class="sr-note">Brak wyników dla „' + esc(q) + '”. Pokazuję wyniki dla „<b>' + esc(fz.text) + '</b>”.</div>'; }
  }
  App.searchRes = res;
  App.searchSel = 0;
  $r.html(res.length ? note + res.map(function (it, i) {
    return '<div class="sr-item' + (i === 0 ? ' active' : '') + '" data-i="' + i + '"><span class="sr-type">' + esc(it.type) + '</span>' +
      '<span class="sr-main"><span class="sr-label">' + (it.nr ? R.wskNo(it.nr) + ' ' : '') + esc(it.label) + '</span>' + (it.sub ? '<span class="sr-sub">' + (it.kraj ? DB.flag(it.kraj) : '') + esc(it.sub) + '</span>' : '') + '</span>' +
      R.searchBadges(it) + '</div>';
  }).join('') + (more ? '<div class="sr-more">Pokazano ' + LIMIT + ' – doprecyzuj zapytanie.</div>' : '')
    : '<div class="sr-empty"><div>Brak wyników dla „' + esc(q) + '”</div>' +
      '<div class="sr-hint">Wpisz nazwę leku, substancję, producenta, kod ICD-10, wskazanie lub ściągę.</div>' +
      '<div class="sr-links"><a href="#/refundacja">Refundacja wg rozpoznania</a>\u00a0| <a href="#/icd">Kody ICD-10</a>\u00a0| ' +
      '<a href="' + R.tallyUrl('feedback') + '" data-tally="feedback" target="_blank" rel="noopener noreferrer">Zgłoś brakujący lek</a></div></div>').prop('hidden', false).each(window.fitList);
};
App.pickSearch = function (i, $in) {
  var it = (App.searchRes || [])[i];
  if (!it) return;
  $('.search-results').prop('hidden', true);
  App.hideTip();
  if ($in) $in.blur();
  App.openItem(it);
};
/* otwarcie pozycji z wyszukiwarki lub z „Ostatnio otwierane” */
App.openItem = function (it) {
  if (it.icd) App.copyIcd(it.icd);
  // lek: strona grupy z wycentrowanym preparatem (bez szuflady); w historii zapisywany po kluczu leku
  DB.addRecent(it.uid ? { uid: it.uid } : it);
  if (location.hash === it.href) App.render(); else location.hash = it.href;
};

/* ---------- eksport ---------- */
App.updateDirty = function () {
  var n = DB.dirtyFiles().length;
  $('#dirty-count').text(n);
  $('#btn-export').prop('hidden', !App.isDev || (!n && !App.editing));
};

/* ---------- zdarzenia ---------- */
$(function () {
  Wyroby.bind();
  // motyw
  var theme = load(THEME_KEY, null);
  if (theme) document.documentElement.setAttribute('data-theme', theme);
  // kolor paska przeglądarki: przy motywie wybranym ręcznie ten sam w obu wariantach meta
  var barColor = function (t) {
    if (t) $('meta[name="theme-color"]').attr('content', t === 'dark' ? '#1b1916' : '#fffefb');
  };
  barColor(theme);
  $('#btn-theme').on('click', function () {
    var cur = document.documentElement.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    var apply = function () {
      document.documentElement.setAttribute('data-theme', next);
      store(THEME_KEY, next);
      barColor(next);
    };
    // nowy motyw rozchodzi się kołem od przycisku (View Transitions); bez obsługi lub przy „ogranicz ruch” przełącza od razu
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
    var b = this.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var vt = document.startViewTransition(apply);
    vt.ready.then(function () {
      document.documentElement.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 500, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' });
    });
  });
  $('#btn-menu').on('click', function () { $('body').toggleClass('nav-open'); });
  $(document).on('click', function (ev) {
    if (!$(ev.target).closest('#sidebar, #btn-menu, .nav-fly').length) $('body').removeClass('nav-open');
  });
  if (IS_MAC) document.documentElement.style.setProperty('--kbd-pad', '66px');
  $('#search').after(App.kbdHint());
  $('#btn-legend').on('click', function () { App.openModal(R.legendModal(), 'modal-legend'); });
  Powiadomienia.init();
  Dokumenty.init();
  $(document).on('focus', '.js-search', function () { $(this).attr('aria-keyshortcuts', '/ ' + (IS_MAC ? 'Meta' : 'Control') + '+K'); });

  // strona startowa: pole szukania od razu, zanim wczyta się baza
  if (App.parseHash().name === 'home') {
    App.keepTyped(function () { $('#view').html('<div class="view-body">' + App.viewHome() + '</div>' + App.footerHtml()); });
  }

  DB.load().then(function () {
    App.ready = true;
    App.keepTyped(function () { App.render(); });
    App.updateDirty();
    if (App.isDev && DB.dirtyFiles().length) App.toast('Masz niewyeksportowane zmiany (' + plural(DB.dirtyFiles().length, 'plik') + ') – przycisk Eksport.');
  }, function (err) {
    var fileProto = location.protocol === 'file:';
    var detail = err && err.file ? '<b>data/' + esc(err.file) + '</b>: ' + esc(err.msg) : esc(err && (err.message || err.statusText) || String(err));
    if (err && err.stack) console.error(err);
    $('#view').html('<div class="card card-pad"><h2>Nie udało się wczytać bazy</h2><p>' +
      (fileProto ? 'Przeglądarka blokuje wczytywanie plików JSON, gdy strona jest otwarta bezpośrednio z dysku (file://). Uruchom lokalny serwer, np. w terminalu w katalogu projektu: <code>python3 -m http.server 8000</code> i otwórz <code>http://localhost:8000</code>.'
        : 'Sprawdź połączenie z internetem i odśwież stronę. Szczegóły: ' + detail) + '</p></div>');
  });

  $(window).on('hashchange', function () {
    App.closeDrawer(); App.closeModal();
    $.each(R.tools, function (id, tool) { if (tool.reset) tool.reset(); });   // kalkulatory z danymi pacjenta startują puste
    App.render();
  });
  $(document).on('db:changed', function () {
    App.updateDirty();
    App.render(true);
    if (App.drawerUid) {
      if (DB.lekByUid[App.drawerUid]) App.openDrawer(App.drawerUid); else App.closeDrawer();
    }
  });

  // edycja (tylko na localhost)
  $('#btn-edit').prop('hidden', !App.isDev);
  $('#btn-edit').on('click', function () {
    App.editing = !App.editing;
    $('body').toggleClass('editing', App.editing);
    App.updateDirty();
    App.render(true);
    App.toast(App.editing ? 'Tryb edycji włączony – przyciski edycji i „+” są widoczne' : 'Tryb edycji wyłączony');
  });
  $('#btn-export').on('click', function () { Editor.exportDialog(); });

  // ponowne kliknięcie w nieaktywne pole zaznacza jego tekst
  $(document).on('mousedown', '.js-search, #icd-filter, #tag-filter', function () { this._wasFocused = document.activeElement === this; })
    .on('mouseup', '.js-search, #icd-filter, #tag-filter', function (ev) {
      if (!this._wasFocused && this.value) { ev.preventDefault(); this.select(); }
    });

  // wyszukiwarka
  $(document).on('input', '.js-search', function () { App.renderSearch($(this)); })
    .on('focus', '.js-search', function () { if (this.value) App.renderSearch($(this)); })
    .on('keydown', '.js-search', function (ev) {
      var $in = $(this), $items = App.resultsOf($in).find('.sr-item');
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!$items.length) return;
        App.searchSel = (App.searchSel + (ev.key === 'ArrowDown' ? 1 : -1) + $items.length) % $items.length;
        $items.removeClass('active').eq(App.searchSel).addClass('active')[0].scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter') { ev.preventDefault(); App.pickSearch(App.searchSel, $in); }
      else if (ev.key === 'Escape') { App.resultsOf($in).prop('hidden', true); this.blur(); }
    })
    .on('blur', '.js-search', function () { var $r = App.resultsOf($(this)); setTimeout(function () { $r.prop('hidden', true); }, 150); })
    .on('mousedown', '.search-results .sr-item', function (ev) {
      ev.preventDefault();
      App.pickSearch(+$(this).data('i'), $(this).closest('.search, .home-search').find('.js-search'));
    });
  // linki w pustym wyniku: mousedown nie zabiera fokusu (lista nie znika przed kliknięciem), po kliknięciu lista się zamyka
  $(document).on('mousedown', '.search-results .sr-empty a', function (ev) { ev.preventDefault(); })
    .on('click', '.search-results .sr-empty a', function () {
      $('.search-results').prop('hidden', true);
      $('.js-search').blur();
    });
  // strona startowa: ostatnio otwierane
  $(document).on('click', '.recent-item', function () {
    var it = (App.recentRes || [])[+$(this).data('ri')];
    if (it) App.openItem(it);
  }).on('click', '#recent-clear', function () {
    DB.clearRecent();
    App.render(true);
    $('#home-search').trigger('focus');
  });
  $(document).on('keydown', function (ev) {
    var tag = (ev.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    // Tab nie wychodzi poza otwarte okno
    if (ev.key === 'Tab') {
      var box = $(['#gate:not([hidden]) #gate-box', '#modal-sub:not([hidden]) .modal-box', '#modal:not([hidden]) .modal-box', '#drawer:not([hidden])']
        .filter(function (sel) { return $(sel).length; })[0] || []);
      if (!box.length) return;
      var els = box.find('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])').filter(':visible:not(:disabled)');
      var i = els.index(document.activeElement);
      if (els.length && (i < 0 ? !box.is(document.activeElement) || ev.shiftKey : (ev.shiftKey ? i === 0 : i === els.length - 1))) {
        ev.preventDefault(); els.eq(ev.shiftKey ? -1 : 0).trigger('focus');
      }
      return;
    }
    if ((ev.key === '/' && !typing) || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k')) {
      ev.preventDefault(); $($('body').hasClass('route-home') ? '#home-search' : '#search').focus().select();
    } else if (ev.key === 'Escape') {
      if (!$('#modal-sub').prop('hidden')) App.closeSubModal();
      else if (!$('#modal').prop('hidden')) App.closeModal();
      else if (!$('#drawer').prop('hidden')) App.closeDrawer();
      App.hideTip();
    }
  });

  // dymki: najechanie (mysz) lub dotknięcie
  // czy kursor jest nad elementem (selektor albo element); natywne matches, bo jQuery 3.7 rzuca błąd przy .is(':hover'),
  // gdy wynik jest fałszywy – wyjątek w setTimeout przerywał chowanie dymka i dymek zostawał na ekranie
  function hov(x) {
    if (!x) return false;
    var els = typeof x === 'string' ? document.querySelectorAll(x) : [x];
    return Array.prototype.some.call(els, function (e) { return e.matches(':hover'); });
  }
  $(document).on('mouseenter', '[data-tip]', function (ev) {
    if (ev.originalEvent && ev.originalEvent.pointerType === 'touch') return;
    App.showTip(this);
  }).on('mouseleave', '[data-tip]', function () {
    var el = this;
    setTimeout(function () {
      if (App.tip2El === el && !hov('#tip2')) { $('#tip2').prop('hidden', true); App.tip2El = null; }
      if (App.tipEl === el && !hov('#tip, #tip2')) App.hideTip();
    }, 120);
  });
  // zabezpieczenie: mouseleave nie przychodzi, gdy element pod kursorem zniknie z DOM (przerysowanie widoku,
  // zwinięcie karty) albo przesunie się spod kursora przy przewijaniu – wtedy dymek chowamy przy ruchu myszy poza nim
  var tipGuard = null;
  function tipStale(t) {
    if ($('#tip').prop('hidden') && $('#tip2').prop('hidden')) return false;
    var $own = $(t).closest('[data-tip], #tip, #tip2');
    return !$own.length || ($own[0] !== App.tipEl && $own[0] !== App.tip2El && !$own.is('#tip, #tip2'));
  }
  $(document).on('mousemove', function (ev) {
    if (tipGuard || !tipStale(ev.target)) return;
    var t = ev.target;
    tipGuard = setTimeout(function () { tipGuard = null; if (tipStale(t) && !hov('#tip, #tip2')) App.hideTip(); }, 150);
  });
  $(window).on('scroll', function () { if (App.tipEl && !hov(App.tipEl)) App.hideTip(); });
  $('#tip').on('mouseleave', function () { setTimeout(function () { if (!hov('#tip, #tip2')) App.hideTip(); }, 120); });
  $('#tip2').on('mouseleave', function () {
    setTimeout(function () {
      if (!hov('#tip')) App.hideTip();
      else if (!hov(App.tip2El)) { $('#tip2').prop('hidden', true); App.tip2El = null; }
    }, 120);
  });

  // ucięte nazwy grup w pasku bocznym
  $(document).on('mouseenter focusin', '.nav-sub .nav-link', function () { App.navFlyShow(this); })
    .on('mouseleave focusout', '.nav-sub .nav-link', App.navFlyHide);
  $('#sidebar').on('scroll', App.navFlyHide);
  $(window).on('resize', App.navFlyHide);
  $(document).on('touchstart', function (ev) {
    var el = $(ev.target).closest('[data-tip]')[0];
    if (!el && !$(ev.target).closest('#tip, #tip2').length) App.hideTip();
  });

  // filtry
  $(document).on('change', '[data-f]', function () {
    var k = $(this).data('f');
    App.filters[k] = this.type === 'checkbox' ? this.checked : $(this).val();
    store(FILTER_KEY, App.filters);
    App.render(true);
  });

  // filtr producentów (lista wielokrotnego wyboru z wyszukiwarką)
  App.filtersChanged = function () { store(FILTER_KEY, App.filters); App.render(true); };
  App.prodFocus = function () { var el = document.getElementById('prodf-q'); if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); } };
  $(document).on('click', '[data-act="prodf-toggle"]', function (ev) {
    ev.stopPropagation();
    App.prodOpen = !App.prodOpen;
    var $f = $(this).closest('.prodf').toggleClass('open', App.prodOpen);
    $f.find('.prodf-pop').prop('hidden', !App.prodOpen);
    $(this).attr('aria-expanded', App.prodOpen).toggleClass('sel-open', App.prodOpen);
    if (App.prodOpen) App.prodFocus();
  });
  $(document).on('click', function (ev) {
    if (App.prodOpen && !$(ev.target).closest('.prodf').length) { App.prodOpen = false; $('.prodf').removeClass('open').find('.prodf-pop').prop('hidden', true); $('.prodf-btn').removeClass('sel-open'); }
  });
  $(document).on('keydown', function (ev) {
    if (ev.key === 'Escape' && App.prodOpen) { App.prodOpen = false; $('.prodf').removeClass('open').find('.prodf-pop').prop('hidden', true); $('.prodf-btn').removeClass('sel-open'); }
  });
  $(document).on('input', '#prodf-q', function () {
    App.prodQ = this.value;
    var q = norm(this.value), n = 0;
    $(this).closest('.prodf-pop').find('.prodf-opt').each(function () {
      var hide = q && String($(this).data('key')).indexOf(q) < 0;
      $(this).prop('hidden', !!hide);
      if (!hide) n++;
    });
    $(this).closest('.prodf-pop').find('.prodf-none').prop('hidden', n > 0);
  });
  $(document).on('change', '[data-prod]', function () {
    if (this.type !== 'checkbox') return;
    var id = String($(this).data('prod')), a = App.filters.producers.filter(function (x) { return x !== id; });
    if (this.checked) a.push(id);
    App.filters.producers = a;
    App.prodOpen = true;
    App.filtersChanged();
    App.prodFocus();
  });
  $(document).on('click', '[data-act="prodf-clear"]', function () {
    App.filters.producers = [];
    App.prodOpen = true;
    App.filtersChanged();
    App.prodFocus();
  });
  $(document).on('click', '[data-act="filters-toggle"]', function () {
    App.filtersOpen = !App.filtersOpen;
    $(this).attr('aria-expanded', App.filtersOpen).closest('.filters').toggleClass('open', App.filtersOpen);
  });
  $(document).on('click', '[data-act="clear-filters"]', function () {
    $.extend(App.filters, { refOnly: false, sOnly: false, kidneyOk: false, producers: [] });
    App.prodQ = ''; App.prodOpen = false;
    App.filtersChanged();
  });

  // zakładki
  // elementy klikalne niebędące przyciskiem ani linkiem: Enter i spacja działają jak kliknięcie
  $(document).on('keydown', '[role="button"]', function (ev) {
    if (ev.target !== this || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    var tab = $(this).data('tab');
    $(this).trigger('click');
    // zmiana zakładki rysuje widok od nowa – fokus zostaje na tej samej zakładce
    if (tab) setTimeout(function () { $('.tab[data-tab="' + tab + '"]').trigger('focus'); }, 50);
  });
  $(document).on('click', '.tab[data-tab]', function () {
    var q = $.extend({}, App.route.query, { tab: $(this).data('tab') });
    App.setQuery(q);
  });

  // kliknięcia w widoku
  $(document).on('click', '.wsk[data-nr], .rf-n[data-nr]', function (ev) {
    ev.stopPropagation();
    var k = DB.kategorie.find(function (x) { return x.id === $(ev.currentTarget).data('kat'); });
    var g = DB.groupOf($(this).data('kat'), $(this).data('g'));
    App.hideTip();
    if (k && g) App.openModal(R.wskModal(k, g, +$(this).data('nr')));
  });
  $(document).on('click', '.wsk-item', function (ev) {
    if ($(ev.target).closest('button, a, details').length) return;
    var nr = +$(this).data('nr');
    var q = $.extend({}, App.route.query);
    q.wsk = String(App.route.query.wsk) === String(nr) ? '' : nr;
    App.setQuery(q);
  });
  $(document).on('click', '[data-act="wsk-toggle"]', function (ev) {
    if ($(ev.target).closest('button').length || !$('.wsk-toggle').is(':visible')) return;
    App.wskOpen = !$('#wsk-panel').hasClass('open');
    $('#wsk-panel').toggleClass('open', App.wskOpen).find('.wsk-toggle').text(App.wskOpen ? 'zwiń ▴' : 'pokaż ▾');
  });
  // ściągi: rozwijanie/zwijanie zapisuje stan kategorii („toggle” nie bubbluje – nasłuch w fazie capture)
  document.addEventListener('toggle', function (ev) {
    var $list = $(ev.target).closest('.cheat-list');
    if (!$(ev.target).is('.cheat-card') || !$list.length) return;
    var all = load(CHEAT_KEY, {}), $cards = $list.children('.cheat-card');
    all[$list.data('kat')] = $cards.filter('[open]').map(function () { return $(this).attr('data-tytul'); }).get();
    store(CHEAT_KEY, all);
    // w spisie (#/sciagi) list jest kilka – przycisk patrzy na wszystkie
    $('[data-act="cheat-all"]').text($('.cheat-list .cheat-card').not('[open]').length ? 'Rozwiń wszystkie' : 'Zwiń wszystkie');
  }, true);
  // szukajka w ściądze: zostają wiersze, których pierwsza komórka zawiera wpisany tekst (bez polskich znaków)
  $(document).on('input', '.cheat-find', function () {
    var q = norm(this.value.trim()), $body = $(this).closest('.cheat-body'), n = 0;
    $body.find('tbody tr').each(function () {
      var hit = norm(this.cells[0].textContent.replace(/\u00a0/g, ' ')).indexOf(q) >= 0;
      this.hidden = !hit;
      if (hit) n++;
    });
    $body.find('.table-wrap').prop('hidden', !n);
    $body.find('.cheat-none').prop('hidden', !!n);
  });
  $(document).on('click', '[data-act="cheat-all"]', function () {
    var $cards = $('.cheat-list .cheat-card');
    $cards.prop('open', $cards.not('[open]').length > 0);
  });
  // znacznik „ściągi” w menu otwiera od razu zakładkę ze ściągami
  $(document).on('click', '.nav-badge', function (ev) {
    ev.preventDefault();
    location.hash = '#/k/' + $(this).data('kat') + '?tab=' + ($(this).data('tab') || 'sciagi');
  });
  $(document).on('click', '[data-act="clear-wsk"]', function () {
    App.setQuery($.extend({}, App.route.query, { wsk: '' }));
  });
  $(document).on('click', '[data-act="wsk-open"]', function (ev) {
    ev.stopPropagation();
    var katId = $(this).data('kat') || App.route.params[0], gid = $(this).data('g') || App.route.params[1];
    var k = DB.kategorie.find(function (x) { return x.id === katId; }), g = DB.groupOf(katId, gid);
    if (k && g) App.openModal(R.wskModal(k, g, +$(this).data('nr')));
  });
  $(document).on('click', '.drug, .matrix tr[data-uid], .alt[data-uid]', function (ev) {
    if ($(ev.target).closest('a, button, .wsk, .rf, .rf-n, .s-badge, .info-dot').length) return;
    if ($(this).closest('#modal').length) App.closeModal();
    App.openDrawer($(this).data('uid'));
  });
  $(document).on('click', '[data-act="close-drawer"]', App.closeDrawer);
  $('#backdrop').on('click', function () { App.closeDrawer(); App.closeModal(); });
  $(document).on('click', '#modal', function (ev) { if (ev.target === this) App.closeModal(); });
  $(document).on('click', '#modal-sub', function (ev) { if (ev.target === this) App.closeSubModal(); });
  $(document).on('click', '[data-tally]', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // z modyfikatorem – zwykłe otwarcie w nowej karcie
    ev.preventDefault();
    $('body').removeClass('nav-open');
    App.openModal(R.tallyModal($(this).data('tally')), 'modal-feedback');
  });
  $(document).on('click', '[data-act="close-modal"]', function () {
    if ($(this).closest('#modal-sub').length) App.closeSubModal(); else App.closeModal();
  });
  $(document).on('click', '[data-act="ck-reset"]', function () { $('#modal .kr').each(function () { K.reset(this); }); });
  $(document).on('change', '.kr input', function () { K.update($(this).closest('.kr')[0]); });
  $(document).on('click', '.kr-copy', function () {
    App.copyText(K.summary($(this).closest('.kr')[0], $(this).data('bi'))).then(function () { App.toast('Skopiowano kryteria do schowka'); },
      function () { App.toast('Nie udało się skopiować – zaznacz tekst ręcznie'); });
  });

  // kody ICD-10
  $(document).on('click', '[data-act="icd-copy"]', function () { App.copyIcd(String($(this).data('kod')), this); });
  $(document).on('input', '#icd-filter', function () {
    var terms = norm(this.value).split(/\s+/).filter(Boolean);
    $('.icd-row').each(function () {
      var key = $(this).data('key');
      $(this).prop('hidden', !terms.every(function (t) { return key.indexOf(t) >= 0; }));
    });
    $('.icd-group').each(function () { $(this).prop('hidden', !$(this).find('.icd-row:not([hidden])').length); });
    $('.icd-none').prop('hidden', !!$('.icd-row:not([hidden])').length);
  });

  // refundacja wg rozpoznania
  $(document).on('click', '.tag-picker .chip', function () {
    var t = $(this).data('tag'), sel = (App.route.query.tagi || '').split(',').filter(Boolean);
    var i = sel.indexOf(t);
    if (i >= 0) sel.splice(i, 1); else sel.push(t);
    App.setQuery($.extend({}, App.route.query, { tagi: sel.join(',') }));
  });
  $(document).on('click', '.empty .ex-link', function () {
    var ex = String($(this).data('ex'));
    if (App.route.name === 'refundacja') {
      $('.tag-picker .chip').filter(function () { return $(this).data('tag') === ex; }).trigger('click');
    } else {
      // jak wpisanie nazwy i Enter
      $('#cb-input').val(ex).trigger('focus');
      App.comboSuggest();
      App.comboPick(0);
    }
  });
  $(document).on('input', '#tag-filter', function () { App.tagQ = this.value; App.tagPickerLayout(); });
  $(document).on('keydown', '#tag-filter', function (ev) {
    if (ev.key === 'Enter') {
      // Enter wybiera pierwsze pasujące rozpoznanie
      var $first = $('.tag-picker .chip:not([hidden])').first();
      if (!App.tagQ || !$first.length) return;
      ev.preventDefault();
      App.tagQ = '';
      $first.trigger('click');
      $('#tag-filter').trigger('focus');
    } else if (ev.key === 'Escape' && this.value) {
      ev.stopPropagation();
      this.value = App.tagQ = '';
      App.tagPickerLayout();
    }
  });
  $(document).on('click', '.tag-filter .cb-field', function (ev) {
    if (ev.target !== this) return;
    var inp = document.getElementById('tag-filter'), was = document.activeElement === inp;
    inp.focus();
    if (!was && inp.value) inp.select();
  });
  $(document).on('click', '[data-act="tags-toggle"]', function () {
    App.tagsOpen = !App.tagsOpen;
    $('.tag-picker').toggleClass('open', App.tagsOpen);
    App.tagPickerLayout();
  });
  $(window).on('resize', function () { if (App.route && App.route.name === 'refundacja') App.tagPickerLayout(); });
  $(document).on('change', '#only-s', function () { App.setQuery($.extend({}, App.route.query, { s: this.checked ? '1' : '' })); });
  $(document).on('click', '[data-act="clear-tags"]', function () { App.setQuery({}); });

  // leki złożone wg składników
  $(document).on('input', '#cb-input', function () { $('.cb-clear-btn').prop('hidden', !this.value && !App.comboSel().length); });
  $(document).on('input focus', '#cb-input', App.comboSuggest)
    .on('keydown', '#cb-input', function (ev) {
      var $items = $('#cb-sugg .sr-item');
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if ($('#cb-sugg').prop('hidden')) { App.comboSuggest(); return; }
        if (!$items.length) return;
        App.cbSel = (App.cbSel + (ev.key === 'ArrowDown' ? 1 : -1) + $items.length) % $items.length;
        $items.removeClass('active').eq(App.cbSel).addClass('active')[0].scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (this.value.trim() && $items.length) App.comboPick(App.cbSel);
      } else if (ev.key === 'Backspace' && !this.value) {
        $('#cb-chips [data-act="cb-remove"]').last().trigger('click');
      } else if (ev.key === 'Escape') { $('#cb-sugg').prop('hidden', true); }
    })
    .on('blur', '#cb-input', function () { setTimeout(function () { $('#cb-sugg').prop('hidden', true); }, 150); })
    .on('mousedown', '#cb-sugg .sr-item', function (ev) { ev.preventDefault(); App.comboPick(+$(this).data('i')); })
    .on('click', '#cb-field', function (ev) { if (!$(ev.target).closest('button').length) $('#cb-input').trigger('focus'); })
    .on('click', '[data-act="cb-remove"]', function () {
      var c = String($(this).closest('.cb-chip').data('c')).split('+');
      App.comboApply(App.comboSel().filter(function (x) { return c.indexOf(x) < 0; }));
    })
    .on('click', '[data-act="cb-clear"]', function () { App.comboApply([]); });

  // ustawienia
  $(document).on('click', '[data-act="add-tag"]', function () {
    var t = $('#new-tag').val().trim();
    if (!t) return;
    DB.ustawienia.tagi = DB.ustawienia.tagi || [];
    if (DB.ustawienia.tagi.indexOf(t) < 0) DB.ustawienia.tagi.push(t);
    DB.markDirty('ustawienia.json');
  });
});
