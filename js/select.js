/* =========================================================
   Własna lista rozwijana dla <select> – jedna implementacja dla
   Chrome, Safari i Firefoksa (bez zależności od `appearance: base-select`,
   którą Safari obsługuje inaczej niż Chrome).
   – działa na wszystkich selectach, także wstawianych później (delegacja),
   – oryginalny <select> zostaje: wartość, name, zdarzenie 'change' bez zmian,
   – na urządzeniach dotykowych zostaje systemowy picker (wygodniejszy).
   ========================================================= */
(function ($) {
  'use strict';

  var SelectUI = window.SelectUI = { enabled: false };
  var $pop = null, sel = null, active = -1, typed = '', typedAt = 0;

  function isTouch() { return window.matchMedia && matchMedia('(pointer: coarse)').matches; }
  function usable(s) { return !s.disabled && !s.multiple && !(s.size > 1); }

  function items() { return $pop ? $pop.children('.sel-opt') : $(); }

  function setActive(i, scroll) {
    var $it = items();
    if (!$it.length) return;
    i = Math.max(0, Math.min($it.length - 1, i));
    // pomiń wyłączone opcje w kierunku ruchu
    var dir = i >= active ? 1 : -1, guard = 0;
    while ($it.eq(i).hasClass('disabled') && guard++ < $it.length) { i += dir; if (i < 0 || i >= $it.length) { i = active; break; } }
    active = i;
    $it.removeClass('active').eq(i).addClass('active');
    sel.setAttribute('aria-activedescendant', $it.eq(i).attr('id'));
    if (scroll) { var el = $it[i], p = $pop[0]; if (el.offsetTop < p.scrollTop) p.scrollTop = el.offsetTop - 4; else if (el.offsetTop + el.offsetHeight > p.scrollTop + p.clientHeight) p.scrollTop = el.offsetTop + el.offsetHeight - p.clientHeight + 4; }
  }

  function place() {
    var r = sel.getBoundingClientRect(), vh = window.innerHeight, vw = window.innerWidth, gap = 4;
    $pop.css({ minWidth: r.width, maxHeight: '', left: 0, top: 0 });
    var h = $pop.outerHeight(), w = $pop.outerWidth();
    var below = vh - r.bottom - gap - 8, above = r.top - gap - 8;
    var up = h > below && above > below;
    var maxH = Math.max(60, Math.min(360, up ? above : below));   // nigdy poza okno
    $pop.css({ maxHeight: maxH, left: Math.max(8, Math.min(r.left, vw - w - 8)) });
    h = $pop.outerHeight();
    $pop.css('top', up ? r.top - gap - h : r.bottom + gap).toggleClass('up', up);
  }

  function open(s) {
    close();
    sel = s;
    var uid = 'sel-pop-' + Date.now();
    $pop = $('<div class="sel-pop" role="listbox" tabindex="-1"></div>').attr('id', uid);
    $.each(s.options, function (i, o) {
      if (o.hidden) return;
      var $o = $('<div class="sel-opt" role="option"></div>')
        .attr({ id: uid + '-' + i, 'data-i': i, 'aria-selected': o.selected ? 'true' : 'false' })
        .toggleClass('selected', o.selected).toggleClass('disabled', o.disabled)
        .text(o.text).appendTo($pop);
      // flaga kraju (ta sama SVG co w listach leków), gdy <option data-flag="PL">
      var fl = o.getAttribute('data-flag');
      if (fl) $o.prepend(window.DB && DB.flag ? DB.flag(fl) : '');
    });
    $pop.appendTo('body');
    s.setAttribute('aria-expanded', 'true');
    s.setAttribute('aria-controls', uid);
    $(s).addClass('sel-open');
    active = -1;
    var cur = items().index(items().filter('.selected'));
    setActive(cur < 0 ? 0 : cur, false);
    place();
    // wybrana opcja widoczna od razu
    var $a = items().eq(active);
    if ($a.length) $pop[0].scrollTop = Math.max(0, $a[0].offsetTop - ($pop[0].clientHeight - $a[0].offsetHeight) / 2);
    requestAnimationFrame(function () { if ($pop) $pop.addClass('show'); });
  }

  function close(refocus) {
    if (!$pop) return;
    $pop.remove(); $pop = null;
    if (sel) {
      sel.removeAttribute('aria-activedescendant'); sel.removeAttribute('aria-controls');
      sel.setAttribute('aria-expanded', 'false');
      $(sel).removeClass('sel-open');
      if (refocus) sel.focus();
    }
    sel = null; active = -1;
  }

  function choose(i) {
    var $it = items().eq(i);
    if (!$it.length || $it.hasClass('disabled')) return;
    var s = sel, idx = +$it.attr('data-i');
    close(true);
    if (s.selectedIndex !== idx) {
      s.selectedIndex = idx;
      $(s).trigger('input').trigger('change');
    }
  }

  function typeAhead(ch) {
    var now = Date.now();
    typed = (now - typedAt > 700 ? '' : typed) + ch.toLowerCase(); typedAt = now;
    var $it = items(), n = $it.length, start = typed.length === 1 ? active + 1 : active;
    for (var k = 0; k < n; k++) {
      var i = (start + k) % n;
      if (!$it.eq(i).hasClass('disabled') && $it.eq(i).text().trim().toLowerCase().indexOf(typed) === 0) return i;
    }
    return -1;
  }

  SelectUI.enable = function () {
    if (SelectUI.enabled) return;
    SelectUI.enabled = true;
    $('html').addClass('sel-fallback');

    $(document)
      .on('mousedown.selui', 'select', function (ev) {
        if (ev.button !== 0 || !usable(this)) return;
        ev.preventDefault();            // blokuje systemową listę
        this.focus();
        if (sel === this) close(); else open(this);
      })
      .on('keydown.selui', 'select', function (ev) {
        if (!usable(this)) return;
        var k = ev.key, isOpen = sel === this;
        if (!isOpen) {
          if (k === ' ' || k === 'Enter' || k === 'F4' || ((k === 'ArrowDown' || k === 'ArrowUp') && (ev.altKey || /Mac/.test(navigator.platform)))) {
            ev.preventDefault(); open(this);
          }
          return;                       // strzałki / litery bez otwierania – natywna zmiana wartości
        }
        var handled = true;
        if (k === 'ArrowDown') setActive(active + 1, true);
        else if (k === 'ArrowUp') setActive(active - 1, true);
        else if (k === 'Home' || k === 'PageUp') setActive(0, true);
        else if (k === 'End' || k === 'PageDown') setActive(items().length - 1, true);
        else if (k === 'Enter' || k === ' ') choose(active);
        else if (k === 'Escape') close(true);
        else if (k === 'Tab') { close(); handled = false; }
        else if (k.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { var i = typeAhead(k); if (i >= 0) setActive(i, true); }
        else handled = false;
        if (handled) { ev.preventDefault(); ev.stopImmediatePropagation(); }   // np. Escape nie zamyka modala
      })
      .on('blur.selui', 'select', function () { if (sel === this) setTimeout(function () { if (sel && document.activeElement !== sel) close(); }, 0); })
      .on('mousedown.selui', '.sel-pop', function (ev) { ev.preventDefault(); })   // focus zostaje na selekcie
      .on('mousemove.selui', '.sel-opt', function () { var i = items().index(this); if (i !== active && !$(this).hasClass('disabled')) setActive(i, false); })
      .on('click.selui', '.sel-opt', function () { choose(items().index(this)); })
      .on('mousedown.selui', function (ev) { if ($pop && !$(ev.target).closest('.sel-pop').length && ev.target !== sel) close(); });

    // przewinięcie strony / modala albo zmiana rozmiaru – zamknij listę
    window.addEventListener('scroll', function (ev) { if ($pop && !$pop[0].contains(ev.target)) close(); }, true);
    $(window).on('resize.selui blur.selui', function () { close(); });
  };


  /* Listy wyników (.search-results) – dopasowanie do wysokości okna:
     max-height = miejsce do dolnej krawędzi; gdy pod polem jest za ciasno,
     a nad nim więcej miejsca – lista otwiera się w górę. */
  var EDGE = 12;
  window.fitList = function () {
    var el = this && this.nodeType ? this : arguments[1];
    if (!el || el.hidden) return;
    var $el = $(el).removeClass('up').css('max-height', '');
    var cssMax = parseFloat(getComputedStyle(el).maxHeight) || Infinity;
    var anchor = (el.offsetParent || el.parentNode).getBoundingClientRect();
    var gap = 6, vh = window.innerHeight;
    var below = vh - anchor.bottom - gap - EDGE, above = anchor.top - gap - EDGE;
    var want = Math.min(cssMax, el.scrollHeight + 2);
    var up = want > below && above > below;
    $el.toggleClass('up', up).css('max-height', Math.max(80, Math.min(cssMax, up ? above : below)));
  };
  $(window).on('resize.fitlist', function () { $('.search-results:not([hidden])').each(window.fitList); });

  if (!isTouch()) $(SelectUI.enable);
})(jQuery);
