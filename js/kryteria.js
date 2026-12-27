/* =========================================================
   kryteria.js – checklista kryteriów refundacji:
   składnia tekstu, drzewo wymagań, automatyczne węzły i werdykt.
   Wspólne dla aplikacji i tools/wskazania.html. Bez zależności.

   Składnia (jedna linia = jeden węzeł, wcięcie = zagnieżdżenie):
     - tekst           zwykły checkbox (jak [x])
     [x] tekst         klikalny checkbox
     [ax >=N] tekst    automatyczny, nieklikalny: zaznacza się sam,
                       gdy spełnionych jest ≥N podpunktów (>=1 = którykolwiek)
     [ax all] tekst    … gdy spełnione są wszystkie podpunkty
     [ax =0] tekst     … gdy nie spełniono żadnego podpunktu (wykluczenia)
     (x) tekst         wybór jednokrotny: z sąsiednich (x) wybiera się jedno
     /opis/            informacja w kursywie, bez checkboxa (może zajmować wiele linii)
     |uwaga|           notatka dla autora/Claude'a (logika, uwagi): NIGDY nie wyświetla się w aplikacji
     tekst kończący się „:” albo „# tekst” – nagłówek bez checkboxa
   Refundacja (werdykt) = spełnione wszystkie węzły najwyższego poziomu bloku;
   bloki rozdziela pusta linia, każdy blok z kryteriami ma osobny werdykt.
   ========================================================= */
(function (global) {
  'use strict';
  var uid = 0;
  var BULLET = /^([-–•*])\s+(.*)$/;
  var INERT = { info: 1, note: 1 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function stripMd(s) { return String(s || '').replace(/\*\*|==|__/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\^([^^\n]+)\^/g, '$1'); }
  function indentOf(raw) { return raw.match(/^[ \t]*/)[0].replace(/\t/g, '  ').length; }

  function parseCond(s) {
    s = String(s || '').trim().replace(/≥/g, '>=');
    if (/^(all|wszystkie)$/i.test(s)) return { op: 'all' };
    if (/^(=\s*0|0|none|zaden|żaden)$/i.test(s)) return { op: 'none' };
    var m = s.match(/^>=?\s*(\d+)$/);
    if (m) return { op: 'min', n: +m[1] };
    return { op: 'bad', raw: s };
  }
  function condLabel(c) {
    if (c.op === 'all') return 'wszystkie';
    if (c.op === 'none') return 'żaden';
    if (c.op === 'min') return c.n === 1 ? 'którykolwiek' : 'co najmniej ' + c.n;
    return '? ' + c.raw;
  }
  function condTitle(c) {
    if (c.op === 'all') return 'Zaznacza się samo, gdy zaznaczysz wszystkie podpunkty poniżej';
    if (c.op === 'none') return 'Zaznacza się samo, dopóki nie zaznaczysz żadnego z podpunktów poniżej';
    if (c.op === 'min') return c.n === 1 ? 'Zaznacza się samo, gdy zaznaczysz którykolwiek z podpunktów poniżej' : 'Zaznacza się samo, gdy zaznaczysz co najmniej ' + c.n + ' z podpunktów poniżej';
    return 'Nieznany warunek „' + c.raw + '” – popraw znacznik';
  }

  /* ---------- parsowanie ---------- */
  function parseBlock(src, bi) {
    var nodes = [], open = false, k = 0;
    String(src).split('\n').forEach(function (raw) {
      if (!raw.trim()) return;
      var ind = indentOf(raw), body = raw.trim(), m;
      if (open) {                                    // ciąg dalszy opisu /…/
        var end = /\/$/.test(body);
        if (end) body = body.slice(0, -1).trim();
        var b = body.match(BULLET);
        if (body || end) nodes.push({ kind: 'info', indent: ind, text: b ? b[2] : body, bullet: !!b });
        if (end) open = false;
        return;
      }
      var bullet = false;
      if ((m = body.match(BULLET))) { bullet = true; body = m[2]; }
      var marked = false;
      if (body.charAt(0) === '/' && body.length > 1) {
        if (/\/$/.test(body) && body.length > 2) nodes.push({ kind: 'info', indent: ind, text: body.slice(1, -1).trim(), bullet: bullet });
        else { open = true; if (body.slice(1).trim()) nodes.push({ kind: 'info', indent: ind, text: body.slice(1).trim(), bullet: bullet }); }
        return;
      }
      if ((m = body.match(/^\|(.*)\|$/))) { nodes.push({ kind: 'note', indent: ind, text: m[1].trim() }); return; }
      var n = { id: bi + '.' + k++, indent: ind, kind: 'leaf', no: '', text: '', bullet: bullet };
      if ((m = body.match(/^\[ax(?:\s+([^\]]*))?\]\s*(.*)$/i))) { n.kind = 'auto'; n.bullet = true; n.cond = parseCond(m[1]); body = m[2]; }
      else if ((m = body.match(/^\[x\]\s*(.*)$/i))) { n.bullet = true; body = m[1]; }
      else if ((m = body.match(/^\(x\)\s*(.*)$/i))) { n.kind = 'radio'; n.bullet = true; body = m[1]; }
      else if ((m = body.match(/^#{1,6}\s+(.*)$/))) { n.kind = 'head'; body = m[1]; }
      else if (!bullet && /:$/.test(body.replace(/\*\*|==/g, ''))) n.kind = 'head';
      if (n.kind !== 'head' && (m = body.match(/^(\d+[.)])\s+(.*)$/))) { n.no = m[1]; body = m[2]; }
      n.text = body;
      nodes.push(n);
    });
    // drzewo: rodzic = najbliższy wcześniejszy węzeł z mniejszym wcięciem (informacje nie są rodzicami)
    var stack = [], roots = [];
    nodes.forEach(function (n) {
      n.children = [];
      var parent = null, i;
      if (INERT[n.kind]) {
        for (i = stack.length - 1; i >= 0; i--) if (stack[i].indent < n.indent) { parent = stack[i]; break; }
        n.depth = parent ? parent.depth + 1 : 0;
      } else {
        while (stack.length && stack[stack.length - 1].indent >= n.indent) stack.pop();
        parent = stack.length ? stack[stack.length - 1] : null;
        n.depth = stack.length;
        stack.push(n);
      }
      (parent ? parent.children : roots).push(n);
    });
    (function groups(list) {                         // grupy (x): kolejne radio jednego rodzica
      var g = null;
      list.forEach(function (n) {
        if (INERT[n.kind]) return;
        if (n.kind === 'radio') { if (!g) g = n.id; n.group = g; } else g = null;
        groups(n.children);
      });
    })(roots);
    var first = nodes.filter(function (n) { return !INERT[n.kind]; })[0], lab = first && first.text.match(/^\*\*([^*]+?):?\*\*/);
    return { bi: bi, nodes: nodes, roots: roots, extra: [], label: lab ? lab[1].replace(/:$/, '') : '' };
  }
  function parse(text) {
    var blocks = String(text || '').split(/\n[ \t]*\n/).filter(function (b) { return b.trim(); }).map(parseBlock);
    blocks.forEach(function (b) { b.units = units(b.roots); });
    var out = [];
    blocks.forEach(function (b) {                    // blok z samą notatką |…| dopinamy do poprzedniego bloku z kryteriami
      var prev = out[out.length - 1];
      if (!b.units.length && b.nodes.length && b.nodes.every(function (n) { return n.kind === 'note'; }) && prev && prev.units.length && !prev.extra.length) prev.extra = b.nodes;
      else out.push(b);
    });
    return out;
  }
  function units(list) {                             // jednostki wymagań: węzeł albo grupa (x); nagłówki są przezroczyste
    var out = [], last = null;
    list.forEach(function (n) {
      if (INERT[n.kind]) return;
      if (n.kind === 'head') { out = out.concat(units(n.children)); last = null; return; }
      if (n.kind === 'radio') { if (last) last.radios.push(n); else { last = { group: true, radios: [n] }; out.push(last); } return; }
      last = null; out.push({ node: n });
    });
    return out;
  }

  /* ---------- obliczanie ---------- */
  function compute(blocks, st) {
    var sat = {}, cnt = {};
    function satNode(n) {
      if (n.id in sat) return sat[n.id];
      var u = units(n.children), r;
      if (n.kind === 'auto') {
        var c = 0; u.forEach(function (x) { if (unitSat(x)) c++; });
        cnt[n.id] = { n: c, m: u.length };
        r = n.cond.op === 'min' ? c >= n.cond.n : n.cond.op === 'all' ? (u.length > 0 && c === u.length) : n.cond.op === 'none' ? (u.length > 0 && c === 0) : false;
      } else r = !!st[n.id] && u.every(unitSat);
      sat[n.id] = r;
      return r;
    }
    function unitSat(u) { return u.group ? u.radios.reduce(function (a, r) { return satNode(r) || a; }, false) : satNode(u.node); }
    function label(u) {
      if (u.group) return u.radios.map(function (r) { return stripMd(r.text); }).join(' albo ');
      if (u.node.kind === 'auto' && u.node.cond.op === 'none' && cnt[u.node.id]) return 'zaznaczono ' + cnt[u.node.id].n + ' z ' + cnt[u.node.id].m + ' cech wykluczających';
      var t = stripMd(u.node.text);
      return (t.length > 90 ? t.slice(0, 88) + '…' : t) + (u.node.kind === 'auto' && cnt[u.node.id] ? ' (' + cnt[u.node.id].n + ' z ' + cnt[u.node.id].m + ')' : '');
    }
    var touched = Object.keys(st).some(function (k) { return st[k]; });
    var ver = blocks.map(function (b) {
      if (!b.units.length) return null;
      var bad = b.units.filter(function (u) { return !unitSat(u); });
      return { ok: !bad.length, missing: bad.map(label) };
    });
    blocks.forEach(function (b) { b.nodes.forEach(function (n) { if (!INERT[n.kind] && n.kind !== 'head') satNode(n); }); });
    return { sat: sat, cnt: cnt, ver: ver, touched: touched };
  }

  function verdictHtml(v, b, multi, touched) {
    if (!v) return '';
    var who = multi ? '<b>' + esc(b.label || 'Sekcja ' + (b.bi + 1)) + ':</b> ' : '';
    if (v.ok) return '<div class="kr-verdict ok" role="status"><span class="kr-vtext">' + who + '<b>Wskazanie refundacyjne spełnione</b></span>' +
      '<button type="button" class="kr-copy" data-bi="' + b.bi + '" title="Skopiuj spełnione kryteria do dokumentacji">Kopiuj kryteria</button></div>';
    if (!touched) return '<div class="kr-verdict idle" role="status">' + who + 'Zaznacz kryteria, aby sprawdzić, czy wskazanie jest spełnione.</div>';
    return '<div class="kr-verdict no" role="status">' + who + '<b>Wskazanie niespełnione.</b> Brakuje: ' + esc(v.missing.join('; ')) + '</div>';
  }
  /* osobne kryteria dla kilku leków: jedno wspólne pole z nazwą leku, dla którego spełniono refundację */
  function verdictAll(ver, blocks, st) {
    var lista = blocks.filter(function (b) { return b.units.length; });
    var nazwa = function (b) { return b.label || 'Sekcja ' + (b.bi + 1); };
    var wynik = function (b) { return ver[blocks.indexOf(b)]; };
    var ok = lista.filter(function (b) { return wynik(b).ok; });
    if (ok.length) return '<div class="kr-verdict ok" role="status"><span class="kr-vtext"><b>Refundacja spełniona: ' + esc(ok.map(nazwa).join(', ')) + '</b></span>' +
      ok.map(function (b) { return '<button type="button" class="kr-copy" data-bi="' + b.bi + '" title="Skopiuj spełnione kryteria do dokumentacji">Kopiuj kryteria' + (ok.length > 1 ? ': ' + esc(nazwa(b)) : '') + '</button>'; }).join('') + '</div>';
    var ruszone = lista.filter(function (b) { return b.nodes.some(function (n) { return n.id && st[n.id]; }); });
    if (!ruszone.length) return '<div class="kr-verdict idle" role="status">Zaznacz kryteria, aby sprawdzić, dla którego leku przysługuje refundacja.</div>';
    return '<div class="kr-verdict no" role="status"><span>' + ruszone.map(function (b) { return '<b>' + esc(nazwa(b)) + ': niespełnione.</b> Brakuje: ' + esc(wynik(b).missing.join('; ')); }).join('<br>') + '</span></div>';
  }
  /* zmienne CSS licznika (do pasków postępu w wariantach wyglądu): --n spełnione, --m wszystkie, --t wymagane */
  function meter(n, c) {
    c = c || { n: 0, m: 0 };
    var t = n.cond.op === 'min' ? n.cond.n : n.cond.op === 'all' ? c.m : 0;
    return '--n:' + c.n + ';--m:' + c.m + ';--t:' + t;
  }
  function countHtml(n, c) { return c ? '<b>' + c.n + ' z ' + c.m + '</b>' : ''; }

  /* ---------- widok ---------- */
  function render(text, o) {
    o = o || {};
    var inline = o.inline || esc, id = 'kr' + (++uid);
    var blocks = parse(text), cp = compute(blocks, {});
    var multi = blocks.filter(function (b) { return b.units.length; }).length > 1;
    var html = blocks.map(function (b, bi) {
      var lis = b.nodes.map(function (n) {
        var st = 'style="--lvl:' + n.depth + '"';
        if (n.kind === 'info') return '<li class="kr-info" ' + st + '><i>' + (n.bullet ? '•&nbsp;' : '') + inline(n.text) + '</i></li>';
        if (n.kind === 'note') return '';
        if (n.kind === 'head') return '<li class="plain" ' + st + '><span>' + inline(n.text) + '</span></li>';
        var no = n.no ? '<span class="ck-no">' + esc(n.no) + '</span>' : '';
        if (n.kind === 'auto') {
          var on = cp.sat[n.id], c = cp.cnt[n.id];
          return '<li class="kr-auto' + (on ? ' done' : '') + '" data-id="' + n.id + '" style="--lvl:' + n.depth + ';' + meter(n, c) + '">' + no +
            '<span class="kr-ax" role="checkbox" aria-checked="' + !!on + '" aria-disabled="true" title="' + esc(condTitle(n.cond)) + '"></span>' +
            '<span class="kr-text">' + inline(n.text) + '</span>' +
            '<span class="kr-rule" title="' + esc(condTitle(n.cond)) + '"><span class="kr-n">' + countHtml(n, c) + '</span></span></li>';
        }
        var type = n.kind === 'radio' ? 'radio' : 'checkbox', eid = id + '-' + n.id;
        return '<li class="kr-' + n.kind + '" ' + st + '>' + no + '<input type="' + type + '" id="' + eid + '" data-id="' + n.id + '"' +
          (n.kind === 'radio' ? ' name="' + id + '-g' + n.group + '"' : '') + '><label for="' + eid + '"><span>' + inline(n.text) + '</span></label></li>';
      }).join('');
      var extra = '';
      return '<div class="kr-block" data-bi="' + bi + '"><ul class="checklist">' + lis + extra + '</ul>' +
        (b.units.length && !multi ? '<div class="kr-vslot">' + verdictHtml(cp.ver[bi], b, multi, false) + '</div>' : '') + '</div>';
    }).join('');
    var any = blocks.some(function (b) { return b.units.length; });
    return '<div class="kr" data-src="' + esc(text) + '"' + '>' + html +
      (multi ? '<div class="kr-vslot kr-vall">' + verdictAll(cp.ver, blocks, {}) + '</div>' : '') +
      (any ? '<div class="kr-disc small muted">Weryfikacja ma charakter pomocniczy i nie zastępuje oceny lekarza.</div>' : '') + '</div>';
  }

  function update(el) {
    el = el && el.jquery ? el[0] : el;
    if (!el) return;
    var blocks = parse(el.getAttribute('data-src')), st = {};
    Array.prototype.forEach.call(el.querySelectorAll('input[data-id]'), function (i) { st[i.getAttribute('data-id')] = i.checked; });
    var cp = compute(blocks, st), index = {};
    blocks.forEach(function (b) { b.nodes.forEach(function (n) { if (n.id) index[n.id] = n; }); });
    var multi = blocks.filter(function (b) { return b.units.length; }).length > 1;
    Array.prototype.forEach.call(el.querySelectorAll('li[data-id]'), function (li) {
      var idn = li.getAttribute('data-id');
      if (li.classList.contains('kr-auto')) {
        var on = !!cp.sat[idn], ax = li.querySelector('.kr-ax');
        li.classList.toggle('done', on); ax.setAttribute('aria-checked', on);
        var nEl = li.querySelector('.kr-n'), c = cp.cnt[idn]; if (nEl) nEl.innerHTML = countHtml(null, c);
        var node = index[idn]; if (node && c) { li.style.setProperty('--n', c.n); li.style.setProperty('--m', c.m); }
      } else li.classList.toggle('done', !!st[idn]);
    });
    var all = el.querySelector('.kr-vall');
    if (all) all.innerHTML = verdictAll(cp.ver, blocks, st);
    blocks.forEach(function (b, bi) {
      var slot = el.querySelector('.kr-block[data-bi="' + bi + '"] .kr-vslot');
      if (slot) slot.innerHTML = verdictHtml(cp.ver[bi], b, multi, cp.touched);
    });
  }
  /* tekst do dokumentacji: spełnione kryteria (bez tytułu wskazania) (zaznaczone pola, spełnione węzły automatyczne) w układzie hierarchicznym */
  function summary(el, bi) {
    el = el && el.jquery ? el[0] : el;
    var blocks = parse(el.getAttribute('data-src')), st = {};
    Array.prototype.forEach.call(el.querySelectorAll('input[data-id]'), function (i) { st[i.getAttribute('data-id')] = i.checked; });
    var cp = compute(blocks, st), multi = blocks.filter(function (b) { return b.units.length; }).length > 1;
    var b = blocks.filter(function (x) { return x.bi === +bi; })[0] || blocks[0];
    var head = 'Spełnione kryteria refundacyjne' + (multi && b.label ? ' (' + b.label + ')' : '') + ':';
    var lines = [];
    b.nodes.forEach(function (n) {
      if (INERT[n.kind]) return;
      var pad = new Array(n.depth + 1).join('  '), t = stripMd(n.text).replace(/\s+/g, ' ').trim();
      if (n.kind !== 'head') t = t.replace(/[,;]?\s+(lub|oraz)$/i, '').replace(/[,;]$/, '');
      if (n.kind === 'head') { lines.push(pad + t); return; }
      var on = n.kind === 'auto' ? cp.sat[n.id] : st[n.id];
      if (!on) return;
      if (n.kind === 'auto' && n.cond.op === 'none') t += ' (nie wystąpiła żadna)';
      else if (n.kind === 'auto' && cp.cnt[n.id]) t += ' (spełnione: ' + cp.cnt[n.id].n + ' z ' + cp.cnt[n.id].m + ')';
      lines.push(pad + (n.no ? n.no + ' ' : '- ') + t);
    });
    return head + '\n' + lines.join('\n');
  }
  function reset(el) {
    el = el && el.jquery ? el[0] : el;
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('input[data-id]'), function (i) { i.checked = false; });
    update(el);
  }

  /* ---------- widoki tylko do czytania (dymki, listy), bez pól i bez notatek |…| ---------- */
  function ruleSuffix(n) {
    if (n.kind !== 'auto' || !n.cond) return '';
    var c = n.cond, t = c.op === 'min' ? (c.n === 1 ? 'którykolwiek z poniższych' : 'co najmniej ' + c.n + ' z poniższych') : c.op === 'all' ? 'wszystkie poniższe' : c.op === 'none' ? 'żaden z poniższych' : '';
    return t ? ' <span class="kv-rule">(' + t + ')</span>' : '';
  }
  function view(text, o) {
    var inline = (o && o.inline) || esc;
    var html = String(text || '').split(/\n[ \t]*\n/).filter(function (x) { return x.trim(); }).map(function (raw, i) {
      var lines = parseBlock(raw, i).nodes.filter(function (n) { return n.kind !== 'note'; }).map(function (n) {
        var st = ' style="--lvl:' + n.depth + '"';
        if (n.kind === 'info') return '<div class="kv-line kv-info"' + st + '><i>' + inline(n.text) + '</i></div>';
        if (n.kind === 'head') return '<div class="kv-line"' + st + '>' + inline(n.text) + '</div>';
        var b = n.bullet && !n.no ? '<span class="kv-b" aria-hidden="true">•</span>' : '';
        return '<div class="kv-line kv-item"' + st + '>' + b + (n.no ? '<span class="kv-no">' + esc(n.no) + '</span>' : '') + '<span>' + inline(n.text) + ruleSuffix(n) + '</span></div>';
      });
      return lines.length ? '<div class="kv-block">' + lines.join('') + '</div>' : '';
    }).join('');
    return '<div class="kv">' + html + '</div>';
  }

  /* ---------- tekst w starym formacie (dla R.wskRozpoznania: skrót rozpoznanie + liczba kryteriów) ---------- */
  function legacy(text) {
    var out = [];
    String(text || '').split(/\n[ \t]*\n/).filter(function (x) { return x.trim(); }).forEach(function (raw, i) {
      var nodes = parseBlock(raw, i).nodes.filter(function (n) { return n.kind !== 'note'; });
      if (!nodes.length) return;
      if (out.length) out[out.length - 1] += ';';   // kolejny blok = osobne rozpoznanie
      var lead = [], k = 0, base = null;
      while (k < nodes.length && nodes[k].depth === 0 && !nodes[k].no && !(nodes[k].kind === 'info' && nodes[k].bullet)) { lead.push(nodes[k].text); k++; }
      if (lead.length) out.push(lead.join(' '));
      for (; k < nodes.length; k++) {
        var n = nodes[k];
        if (base === null) base = n.depth;
        var pad = n.depth - base >= 1 ? '     ' : '';
        out.push(n.no ? n.no + ' ' + n.text : pad + '- ' + n.text);
      }
    });
    return out.join('\n');
  }

  /* ---------- zwykły tekst (wyszukiwarka) ---------- */
  function plain(text) {
    var t = [];
    String(text || '').split(/\n[ \t]*\n/).forEach(function (raw, i) {
      parseBlock(raw, i).nodes.forEach(function (n) { if (n.kind !== 'note') t.push(n.text); });
    });
    return t.join(' ').replace(/\*\*|==/g, '').replace(/\s+/g, ' ').trim();
  }

  global.K = { render: render, update: update, reset: reset, summary: summary, parse: parse, compute: compute, view: view, legacy: legacy, plain: plain };
})(window);
