/* =========================================================
   editor.js – tryb Edycji: formularze, walidacja, eksport
   ========================================================= */
/* global $, DB, R, App, esc, norm, slugify, uniq */
var Editor = {};
var LEVELS = ['R', '30%', '50%', '100%', 'B'];

/* ---------- pomocnicze ---------- */
Editor.ctx = function () {
  var katId = App.route.params[0], gid = App.route.params[1];
  var kat = DB.kategorie.find(function (k) { return k.id === katId; });
  return { kat: kat, data: kat && DB.kat[kat.id], g: kat && gid ? DB.groupOf(katId, gid) : null };
};
Editor.save = function (file, msg) {
  DB.markDirty(file);
  App.closeModal();
  App.toast((msg || 'Zapisano') + ' – pamiętaj o eksporcie (' + DB.dirtyFiles().length + ')');
};
function field(label, inner, cls) { return '<div class="form-row ' + (cls || '') + '"><label>' + label + '</label>' + inner + '</div>'; }
function input(name, val, ph) { return '<input type="text" name="' + name + '" value="' + esc(val === undefined || val === null ? '' : val) + '" placeholder="' + esc(ph || '') + '">'; }
function textarea(name, val, ph) { return '<textarea name="' + name + '" placeholder="' + esc(ph || '') + '">' + esc(val || '') + '</textarea>'; }
function errorAt($form, name, msg) {
  var $row = $form.find('[name="' + name + '"]').closest('.form-row');
  $row.addClass('has-err').append('<div class="form-err">' + esc(msg) + '</div>');
}
function clearErr($form) { $form.find('.has-err').removeClass('has-err'); $form.find('.form-err').remove(); }
function confirmBtn($btn, fn) {
  if ($btn.data('armed')) { fn(); return; }
  $btn.data('armed', true).text('Na pewno? Kliknij ponownie');
  setTimeout(function () { $btn.data('armed', false).text($btn.data('label')); }, 3000);
}
function priceToText(c) {
  if (c === null || c === undefined) return '';
  if (typeof c === 'object') return c.min + '-' + c.max;
  return String(c);
}

/* ---------- pole z tagami (dawki, tagi) ---------- */
Editor.tagInput = function (name, values, ph) {
  return '<div class="tag-input" data-name="' + name + '">' + (values || []).map(Editor.tagChip).join('') +
    '<input type="text" placeholder="' + esc(ph || 'wpisz i naciśnij Enter') + '"></div>';
};
Editor.tagChip = function (v) { return '<span class="chip" data-v="' + esc(v) + '">' + esc(v) + '<button type="button" tabindex="-1">×</button></span>'; };
Editor.tagValues = function ($ti) {
  var vals = $ti.find('.chip').map(function () { return $(this).attr('data-v'); }).get();
  var rest = $ti.find('input').val().trim();
  if (rest) vals.push(rest);
  return vals;
};
$(document).on('keydown', '.tag-input:not(.subst-picker) input', function (ev) {
  if (ev.key === 'Enter' || ev.key === ';') {
    ev.preventDefault();
    var v = this.value.trim();
    if (v) $(this).before(Editor.tagChip(v));
    this.value = '';
  } else if (ev.key === 'Backspace' && !this.value) {
    $(this).prev('.chip').remove();
  }
});
$(document).on('click', '.tag-input .chip button', function () { $(this).parent().remove(); });
$(document).on('click', '.tag-input', function (ev) { if (ev.target === this) $(this).find('input').focus(); });

/* ---------- wybór składników preparatu złożonego (podpowiedzi po nazwie) ---------- */
Editor.substChip = function (id) {
  var m = DB.monoBySlug[id];
  return '<span class="chip' + (m ? '' : ' chip-warn') + '" data-v="' + esc(id) + '" title="' + esc(m ? 'ID: ' + id + ' · ' + m.g.skrot : 'Brak substancji o ID „' + id + '” w monoterapii') + '">' +
    esc(m ? m.s.nazwa : id) + '<button type="button" tabindex="-1">×</button></span>';
};
Editor.substPicker = function (ids) {
  return '<div class="sp-wrap"><div class="tag-input subst-picker">' + (ids || []).map(Editor.substChip).join('') +
    '<input type="text" name="sklad" placeholder="zacznij pisać nazwę, np. amlo…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false"></div>' +
    '<div class="search-results sp-list" role="listbox" hidden></div></div>';
};
Editor.substMatches = function (q, exclude) {
  var nq = norm(q).trim();
  if (!nq) return [];
  exclude = exclude || [];
  var out = [];
  Object.keys(DB.monoBySlug).forEach(function (id) {
    if (exclude.indexOf(id) >= 0) return;
    var se = DB.monoBySlug[id], n = norm(se.s.nazwa), i = n.indexOf(nq), j = id.indexOf(slugify(q));
    var pos = i >= 0 ? i : j >= 0 ? j + 0.5 : -1;
    if (pos < 0) return;
    out.push({ se: se, s: se.s, rank: (pos === 0 ? 0 : n.split(/[\s-]+/).some(function (w) { return w.indexOf(nq) === 0; }) ? 1 : 2) });
  });
  out.sort(function (a, b) { return a.rank - b.rank || a.s.nazwa.localeCompare(b.s.nazwa, 'pl'); });
  return out.slice(0, 12);
};
Editor.spRender = function ($inp) {
  var $wrap = $inp.closest('.sp-wrap'), $list = $wrap.find('.sp-list');
  var taken = $wrap.find('.chip').map(function () { return $(this).attr('data-v'); }).get();
  var q = $inp.val().trim();
  if (!q) { $list.prop('hidden', true).empty(); $inp.attr('aria-expanded', 'false'); return; }
  var res = Editor.substMatches(q, taken);
  $list.html(res.length ? res.map(function (r, i) {
    return '<div class="sr-item' + (i === 0 ? ' active' : '') + '" role="option" data-id="' + esc(r.s.id) + '"><div class="sr-main"><span class="sr-label">' + esc(r.s.nazwa) +
      '</span><span class="sr-sub">' + esc(r.se.g.skrot || r.se.g.nazwa) + ' · ' + esc(r.se.kat.nazwa) + ' · ID: ' + esc(r.s.id) + '</span></div></div>';
  }).join('') : '<div class="sr-empty">Brak substancji „' + esc(q) + '” w monoterapii. Najpierw dodaj ją w odpowiedniej grupie.</div>').prop('hidden', false).each(window.fitList);
  $inp.attr('aria-expanded', 'true');
};
Editor.spPick = function ($inp, id) {
  $inp.before(Editor.substChip(id)).val('');
  Editor.spRender($inp);
  $inp.closest('.form-row').removeClass('has-err').find('.form-err').remove();
  $inp.focus();
};
$(document).on('input focus', '.subst-picker input', function () { Editor.spRender($(this)); });
$(document).on('keydown', '.subst-picker input', function (ev) {
  var $inp = $(this), $list = $inp.closest('.sp-wrap').find('.sp-list'), $items = $list.find('.sr-item'), $act = $items.filter('.active');
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    if (!$items.length) return;
    ev.preventDefault();
    var i = $items.index($act) + (ev.key === 'ArrowDown' ? 1 : -1);
    i = (i + $items.length) % $items.length;
    $items.removeClass('active').eq(i).addClass('active')[0].scrollIntoView({ block: 'nearest' });
  } else if (ev.key === 'Enter' || ev.key === 'Tab' && $act.length && this.value.trim()) {
    if (ev.key === 'Enter' && !this.value.trim()) return; // pusty input – Enter zapisuje formularz
    ev.preventDefault();
    if ($act.length) Editor.spPick($inp, $act.attr('data-id'));
  } else if (ev.key === 'Escape') {
    if (!$list.prop('hidden')) { ev.preventDefault(); ev.stopPropagation(); $list.prop('hidden', true); }
  } else if (ev.key === 'Backspace' && !this.value) {
    $inp.prev('.chip').remove();
  }
});
$(document).on('mousedown', '.sp-list .sr-item[data-id]', function (ev) {
  ev.preventDefault();
  Editor.spPick($(this).closest('.sp-wrap').find('.subst-picker input'), $(this).attr('data-id'));
});
$(document).on('mouseenter', '.sp-list .sr-item', function () { $(this).addClass('active').siblings().removeClass('active'); });
$(document).on('blur', '.subst-picker input', function () { var $l = $(this).closest('.sp-wrap').find('.sp-list'); setTimeout(function () { $l.prop('hidden', true); }, 150); });

/* ---------- wybór producenta (podpowiedzi po nazwie) ---------- */
Editor.prodMatches = function (q) {
  var nq = norm(q).trim(), out = [];
  DB.producenci.forEach(function (x) {
    var n = norm(x.nazwa), i = nq ? n.indexOf(nq) : 0;
    if (i < 0) return;
    out.push({ p: x, rank: i === 0 ? 0 : n.split(/[\s-]+/).some(function (w) { return w.indexOf(nq) === 0; }) ? 1 : 2 });
  });
  out.sort(function (a, b) { return a.rank - b.rank || a.p.nazwa.localeCompare(b.p.nazwa, 'pl'); });
  return out.slice(0, 50);
};
Editor.prodRender = function ($inp) {
  var $list = $inp.closest('.sp-wrap').find('.sp-list'), q = $inp.val().trim();
  var res = Editor.prodMatches(q);
  var exact = res.some(function (r) { return norm(r.p.nazwa) === norm(q); });
  if (exact && res.length === 1) { $list.prop('hidden', true).empty(); $inp.attr('aria-expanded', 'false'); return; }
  var html = res.map(function (r, i) {
    var c = DB.country(r.p.kraj);
    return '<div class="sr-item' + (i === 0 && q ? ' active' : '') + '" role="option" data-v="' + esc(r.p.nazwa) + '">' + DB.flag(r.p.kraj) +
      '<div class="sr-main"><span class="sr-label">' + esc(r.p.nazwa) + '</span><span class="sr-sub">' + esc(c.nazwa) + (c.ue ? ' (UE)' : '') + '</span></div></div>';
  }).join('');
  // pozycja „dodaj nowego” – na końcu listy, aktywna od razu, gdy nic nie pasuje
  if (q && !exact) html += '<div class="sr-item sr-add' + (res.length ? '' : ' active') + '" role="option" data-add="' + esc(q) + '">' +
    '<div class="sr-main"><span class="sr-label">+ Dodaj producenta „' + esc(q) + '”…</span><span class="sr-sub">nie ma go w bazie – otworzy się formularz</span></div></div>';
  $list.html(html).prop('hidden', false).each(window.fitList);
  $inp.attr('aria-expanded', 'true');
};
Editor.prodPick = function ($inp, v) {
  $inp.val(v).trigger('input');
  $inp.closest('.sp-wrap').find('.sp-list').prop('hidden', true).empty();
  $inp.attr('aria-expanded', 'false');
};
$(document).on('input focus', '.prod-ac', function () { Editor.prodRender($(this)); });
$(document).on('keydown', '.prod-ac', function (ev) {
  var $inp = $(this), $list = $inp.closest('.sp-wrap').find('.sp-list'), $items = $list.find('.sr-item'), $act = $items.filter('.active');
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    if ($list.prop('hidden')) Editor.prodRender($inp);
    $items = $list.find('.sr-item'); $act = $items.filter('.active');
    if (!$items.length) return;
    ev.preventDefault();
    var i = $act.length ? $items.index($act) + (ev.key === 'ArrowDown' ? 1 : -1) : (ev.key === 'ArrowDown' ? 0 : -1);
    i = (i + $items.length) % $items.length;
    $items.removeClass('active').eq(i).addClass('active')[0].scrollIntoView({ block: 'nearest' });
  } else if ((ev.key === 'Enter' || ev.key === 'Tab') && !$list.prop('hidden') && $act.length) {
    if ($act.is('[data-add]')) {
      if (ev.key !== 'Enter') return; // Tab nie otwiera formularza
      ev.preventDefault();
      $list.prop('hidden', true);
      Editor.prodAddFor($inp, $act.attr('data-add'));
      return;
    }
    if (ev.key === 'Enter') ev.preventDefault();
    Editor.prodPick($inp, $act.attr('data-v'));
  } else if (ev.key === 'Escape' && !$list.prop('hidden')) {
    ev.preventDefault(); ev.stopPropagation(); $list.prop('hidden', true);
  }
});
$(document).on('mousedown', '.sp-wrap .sp-list .sr-item[data-v]', function (ev) {
  ev.preventDefault();
  Editor.prodPick($(this).closest('.sp-wrap').find('.prod-ac'), $(this).attr('data-v'));
});
$(document).on('mousedown', '.sp-wrap .sp-list .sr-item[data-add]', function (ev) {
  ev.preventDefault();
  var $inp = $(this).closest('.sp-wrap').find('.prod-ac');
  $(this).closest('.sp-list').prop('hidden', true);
  Editor.prodAddFor($inp, $(this).attr('data-add'));
});
/* otwiera formularz nowego producenta nad formularzem leku; po zapisie wstawia go do pola */
Editor.prodAddFor = function ($inp, name) {
  Editor.prodForm(null, { nazwa: name, onCreate: function (np) {
    Editor.prodPick($inp, np.nazwa);
    $inp.closest('.form-row').removeClass('has-err').find('.form-err').remove();
    $inp.closest('form').find('[name=wariant]').focus();
  } });
};
$(document).on('click', '[data-act="prod-add-inline"]', function () {
  var $inp = $(this).closest('.form-row').find('.prod-ac'), v = $inp.val().trim();
  var known = v && DB.producenci.some(function (x) { return norm(x.nazwa) === norm(v); });
  Editor.prodAddFor($inp, known ? '' : v);
});
$(document).on('blur', '.prod-ac', function () { var $l = $(this).closest('.sp-wrap').find('.sp-list'); setTimeout(function () { $l.prop('hidden', true); }, 150); });

/* =========================================================
   LEK
   ========================================================= */
/* ---------- zestaw refundacyjny leku: poziomy + wskazania, S, uwaga do S (+ DZ/C przy szczepionkach) ---------- */
Editor.REF_KEYS = ['refundacja', 'senior', 'seniorUwaga', 'dzieci', 'ciaza'];
Editor.refOf = function (l) {
  var o = {};
  Editor.REF_KEYS.forEach(function (k) { if (l && l[k] !== undefined) o[k] = JSON.parse(JSON.stringify(l[k])); });
  o.refundacja = o.refundacja || [];
  if (!o.senior) o.senior = false;
  return o;
};
/* podpis do porównań – kolejność poziomów i numerów wskazań nie ma znaczenia */
Editor.refSig = function (l) {
  var rf = (l.refundacja || []).map(function (r) { return r.poziom + ':' + (r.wskazania || []).slice().sort(function (a, b) { return a - b; }).join(','); }).sort();
  var sn = Array.isArray(l.senior) ? l.senior.slice().sort(function (a, b) { return a - b; }).join(',') : String(!!l.senior && l.senior);
  return JSON.stringify([rf, sn, l.seniorUwaga || '', !!l.dzieci, !!l.ciaza]);
};
/* najczęstszy zestaw wśród leków substancji (przy remisie – ostatnio dodany) */
Editor.refSource = function (s, skip) {
  var cnt = {}, best = null;
  (s && s.leki || []).forEach(function (l) {
    if (l === skip) return;
    var k = Editor.refSig(l);
    cnt[k] = (cnt[k] || 0) + 1;
    if (!best || cnt[k] >= cnt[Editor.refSig(best)]) best = l;
  });
  return best ? { lek: best, same: cnt[Editor.refSig(best)] - 1 } : null;
};
Editor.seniorHtml = function (ws, lek) {
  var mode = !lek.senior ? 'none' : (Array.isArray(lek.senior) ? 'list' : 'auto');
  return '<div class="radios">' +
    '<label><input type="radio" name="seniorMode" value="none"' + (mode === 'none' ? ' checked' : '') + '> nie przysługuje</label>' +
    '<label><input type="radio" name="seniorMode" value="auto"' + (mode === 'auto' ? ' checked' : '') + '> we wszystkich wskazaniach refundacyjnych</label>' +
    '<label><input type="radio" name="seniorMode" value="list"' + (mode === 'list' ? ' checked' : '') + '> tylko w wybranych (S*)</label></div>' +
    '<div class="checks" id="senior-checks" style="margin-top:6px"' + (mode === 'list' ? '' : ' hidden') + '>' + ws.map(function (w) {
      return '<label><input type="checkbox" name="seniorNr" value="' + w.nr + '"' + (Array.isArray(lek.senior) && lek.senior.indexOf(w.nr) >= 0 ? ' checked' : '') + '> ' + R.wskNo(w.nr) + ' ' + esc(w.etykieta) + '</label>';
    }).join('') + '</div><div class="preview-line" id="senior-preview"></div>';
};
/* wstawia zestaw refundacyjny do formularza; src = { label, kind: 'copy'|'carry' } albo null (pasek znika) */
Editor.rfFill = function ($f, ref, src) {
  var g = $f.data('g'), ws = g.wskazania || [];
  ref = ref || Editor.refOf(null);
  $('#rf-rows').html((ref.refundacja || []).map(function (r) { return Editor.rfRow(ws, r); }).join(''));
  $('#senior-box').html(Editor.seniorHtml(ws, ref));
  $f.find('[name=seniorUwaga]').val(ref.seniorUwaga || '');
  $f.find('[name=dzieci]').prop('checked', !!ref.dzieci);
  $f.find('[name=ciaza]').prop('checked', !!ref.ciaza);
  $f.data({ rfTouched: false, rfSrc: src || null });
  clearErr($('#rf-rows').closest('.form-row'));
  Editor.rfSrcBanner($f);
  Editor.updateSeniorPreview();
};
Editor.rfSrcBanner = function ($f) {
  var g = $f.data('g'), src = $f.data('rfSrc'), cur = $f.data('uid') ? DB.lekByUid[$f.data('uid')].l : null;
  var sid = $f.find('[name=sid]').val();
  var opts = [];
  g.substancje.forEach(function (s) {
    (s.leki || []).forEach(function (l, i) {
      if (l === cur) return;
      var own = s.id === sid;
      opts.push({ own: own, v: s.id + '|' + i, t: l.nazwa + (l.wariant ? ' ' + l.wariant : '') + (own ? '' : ' – ' + s.nazwa) });
    });
  });
  opts.sort(function (a, b) { return (b.own - a.own) || a.t.localeCompare(b.t, 'pl'); });
  var txt = !src ? '' : src.kind === 'carry' ? 'Refundację przeniesiono z poprzedniego leku: <b>' + esc(src.label) + '</b>'
    : 'Refundację skopiowano z: <b>' + esc(src.label) + '</b>' + (src.same ? ' <span class="muted">(taką samą ma jeszcze ' + plural(src.same, 'lek') + ')</span>' : '');
  $('#rf-src').html((txt ? '<span class="rf-src-txt">' + txt + '</span>' : '') +
    (opts.length ? '<select data-act="rf-copy"><option value="">Kopiuj refundację z innego leku…</option>' + opts.map(function (o) {
      return '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>';
    }).join('') + '</select>' : '') +
    '<button type="button" class="btn btn-sm" data-act="rf-clear" title="Usuń poziomy refundacji, S i uwagę do S">Wyczyść refundację</button>');
};

/* opts: { preset: dane nowego leku (np. z „Zapisz i dodaj kolejny”), src: opis źródła refundacji } */
Editor.lekForm = function (g, sid, lek, uid, opts) {
  opts = opts || {};
  var isNew = !uid;
  var src = opts.src || null;
  if (!lek) {
    lek = opts.preset || { nazwa: '', producent: '', dawki: [], refundacja: [], senior: false, cena: null };
    if (!opts.preset) {
      var rs = Editor.refSource(g.substancje.find(function (x) { return x.id === sid; }));
      if (rs) { $.extend(lek, Editor.refOf(rs.lek)); src = { kind: 'copy', label: rs.lek.nazwa + (rs.lek.wariant ? ' ' + rs.lek.wariant : ''), same: rs.same }; }
    }
  }
  var p = DB.prodById[lek.producent];
  var vacc = g.typ === 'szczepionki';
  /* edycja: inne leki tej substancji z identycznym zestawem refundacyjnym */
  var orig = uid && DB.lekByUid[uid] ? DB.lekByUid[uid] : null;
  var twins = orig ? (orig.s.leki || []).filter(function (l) { return l !== orig.l && Editor.refSig(l) === Editor.refSig(orig.l); }) : [];
  var h = '<h2>' + (isNew ? 'Nowy lek' : 'Edycja: ' + esc(lek.nazwa)) + '</h2><form id="f-lek" autocomplete="off">' +
    '<div class="form-grid">' +
    field('Nazwa handlowa *', input('nazwa', lek.nazwa, 'np. Amlozek')) +
    field('Substancja *', '<select name="sid">' + g.substancje.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (s.id === sid ? ' selected' : '') + '>' + esc(s.nazwa) + '</option>';
    }).join('') + '</select>') +
    field('Producent *', '<div class="prod-row"><div class="sp-wrap"><input type="text" name="producent" class="prod-ac" value="' + esc(p ? p.nazwa : lek.producent || '') + '" placeholder="zacznij pisać…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false">' +
      '<div class="search-results sp-list" role="listbox" hidden></div></div>' +
      '<button type="button" class="btn" data-act="prod-add-inline" title="Dodaj producenta, którego nie ma w bazie">+ Nowy</button></div>' +
      '<div id="new-prod" class="new-prod-hint" hidden></div>') +
    field('Wariant / opakowanie', input('wariant', lek.wariant, 'opcjonalnie, np. 180 szt.')) +
    '</div>' +
    (vacc ? '' : field('Dawki / postacie (Enter dodaje kolejną)', Editor.tagInput('dawki', lek.dawki, 'np. 5 mg ⏎ 10 mg ⏎')) +
      '<div class="form-row"><label class="checks"><input type="checkbox" name="otc"' + (lek.otc ? ' checked' : '') + '> OTC – lek bez recepty</label>' +
      '<label class="checks"><input type="checkbox" name="sd"' + (lek.sd ? ' checked' : '') + '> SD – suplement diety</label>' +
      '<label class="checks"><input type="checkbox" name="rpw"' + (lek.rpw ? ' checked' : '') + '> Rpw. – recepta „Rpw.”</label></div>') +
    (vacc ? '<div class="form-grid">' +
      field('Rodzaj', input('rodzaj', lek.rodzaj, 'martwa / żywa')) +
      field('Dla kogo (wskazania kliniczne)', textarea('wskazaniaKliniczne', lek.wskazaniaKliniczne)) +
      field('Schemat szczepienia (każda linia osobno)', textarea('schemat', lek.schemat, 'np. 0, 1, 6 M')) +
      field('Schemat alternatywny', input('schematUwaga', lek.schematUwaga, 'np. 0, 7, 21 D + 12 M')) +
      field('Etykieta schematu alternatywnego', input('schematEtykieta', lek.schematEtykieta, 'domyślnie: przysp.')) + '</div>' : '') +
    '<div class="form-row rf-section"><span class="form-label">Refundacja – poziom i wskazania grupy</span>' +
    '<div class="rf-src" id="rf-src"></div><div id="rf-rows"></div>' +
    '<div class="rf-actions"><button type="button" class="btn btn-sm" data-act="rf-add">+ poziom refundacji</button>' +
    '<button type="button" class="btn btn-sm" data-act="wsk-add-inline" title="Dodaj do grupy wskazanie, którego brakuje – formularz leku zostaje otwarty">+ nowe wskazanie</button>' +
    '<span class="small muted" id="rf-no-wsk"' + ((g.wskazania || []).length ? ' hidden' : '') + '>Ta grupa nie ma jeszcze wskazań.</span></div></div>' +
    '<div class="form-row"><span class="form-label">Bezpłatnie dla 65+ (S)</span><div id="senior-box"></div></div>' +
    (vacc ? '<div class="form-row"><div class="checks"><label><input type="checkbox" name="dzieci"> DZ – bezpłatnie dla dzieci</label>' +
      '<label><input type="checkbox" name="ciaza"> C – bezpłatnie w ciąży</label></div></div>' : '') +
    '<div class="form-grid">' + field('Cena (zł)', input('cena', priceToText(lek.cena), 'np. 60 lub 19-28')) +
    (vacc ? field('Cena po refundacji (zł)', input('cenaPoRefundacji', priceToText(lek.cenaPoRefundacji))) : field('Uwaga do S (opcjonalnie)', input('seniorUwaga', ''))) + '</div>' +
    field('Uwagi', textarea('uwagi', lek.uwagi)) +
    (vacc ? '' : '<details class="form-row"' + ((lek.chpl || {}).tekst ? ' open' : '') + '><summary class="form-label">ChPL – link i wskazania tego preparatu</summary>' +
      field('Link do ChPL (PDF z Rejestru albo EMA)', input('chplUrl', (lek.chpl || {}).url, 'https://…')) +
      field('Tytuł wskazań – tylko gdy inny niż dla substancji', input('chplTytul', (lek.chpl || {}).tytul)) +
      field('Treść wskazań z ChPL tego preparatu (pkt 4.1)', textarea('chplTekst', (lek.chpl || {}).tekst)) + '</details>') +
    (twins.length ? '<div class="form-row rf-bulk"><label class="checks"><input type="checkbox" name="rfBulk"> Zmień refundację i S także w pozostałych lekach tej substancji, które mają dziś taką samą refundację (' + twins.length + ')' +
      '</label><div class="small muted">' + twins.map(function (l) { return esc(l.nazwa + (l.wariant ? ' ' + l.wariant : '')); }).join(', ') + '</div></div>' : '') +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="lek-del" data-label="Usuń lek">Usuń lek</button>') +
    '<button type="button" class="btn' + (isNew ? ' left' : '') + '" data-act="lek-clear" data-label="Wyczyść pola" title="Czyści wszystkie pola oprócz substancji">Wyczyść pola</button>' +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button>' +
    '<button type="submit" class="btn" data-next="1" title="Zapisuje lek i otwiera formularz kolejnego z tą samą substancją i refundacją">Zapisz i dodaj kolejny</button>' +
    '<button type="submit" class="btn btn-primary">Zapisz</button></div></form>';
  App.openModal(h);
  var $f = $('#f-lek');
  $f.data({ g: g, uid: uid, isNew: isNew, orig: lek, twins: twins, origSig: orig ? Editor.refSig(orig.l) : null });
  Editor.rfFill($f, Editor.refOf(lek), src);
  Editor.updateNewProdHint();
  $f.find('[name=nazwa]').focus();
};
Editor.updateNewProdHint = function () {
  var v = ($('#f-lek [name=producent]').val() || '').trim();
  var known = !v || DB.producenci.some(function (x) { return norm(x.nazwa) === norm(v); });
  $('#new-prod').prop('hidden', known).html(known ? '' : 'Producenta „' + esc(v) + '” nie ma w bazie. <button type="button" class="btn btn-sm" data-act="prod-add-inline">Dodaj producenta</button>');
};
Editor.rfRow = function (ws, r) {
  r = r || { poziom: '30%', wskazania: [] };
  return '<div class="rf-row"><select name="rfLevel">' + LEVELS.map(function (lv) {
    return '<option value="' + lv + '"' + (r.poziom === lv ? ' selected' : '') + '>' + (lv === 'R' ? 'R – ryczałt' : lv === 'B' ? 'B – bezpłatnie' : lv) + '</option>';
  }).join('') + '</select><div class="checks">' + (ws.length ? ws.map(function (w) {
    return '<label><input type="checkbox" name="rfNr" value="' + w.nr + '"' + ((r.wskazania || []).indexOf(w.nr) >= 0 ? ' checked' : '') + '> ' + R.wskNo(w.nr) + ' ' + esc(w.etykieta) + '</label>';
  }).join('') : '<span class="small muted">brak wskazań</span>') +
    '<button type="button" class="btn btn-sm wsk-add-inline" data-act="wsk-add-inline" title="Nowe wskazanie – zostanie od razu zaznaczone w tym poziomie">+ nowe</button>' +
    '</div><button type="button" class="btn btn-sm" data-act="rf-del">✕</button></div>';
};
/* po dodaniu wskazania z formularza leku: przebudowuje listy wskazań (refundacja i S*), zachowując zaznaczenia;
   nowe wskazanie zaznacza w poziomie, z którego je dodano (albo w nowym poziomie, gdy nie ma żadnego) */
Editor.refreshLekWsk = function ($f, newNr, $row) {
  var g = $f.data('g'), ws = g.wskazania || [];
  var rowIdx = $row && $row.length ? $f.find('.rf-row').index($row) : -1;
  $f.find('.rf-row').each(function (i) {
    var r = { poziom: $(this).find('[name=rfLevel]').val(), wskazania: $(this).find('[name=rfNr]:checked').map(function () { return +this.value; }).get() };
    if (i === rowIdx) r.wskazania.push(newNr);
    $(this).replaceWith(Editor.rfRow(ws, r));
  });
  if (rowIdx < 0 && !$f.find('.rf-row').length) $('#rf-rows').append(Editor.rfRow(ws, { poziom: '30%', wskazania: [newNr] }));
  var sel = $f.find('[name=seniorNr]:checked').map(function () { return +this.value; }).get();
  $('#senior-checks').html(ws.map(function (w) {
    return '<label><input type="checkbox" name="seniorNr" value="' + w.nr + '"' + (sel.indexOf(w.nr) >= 0 ? ' checked' : '') + '> ' + R.wskNo(w.nr) + ' ' + esc(w.etykieta) + '</label>';
  }).join(''));
  $('#rf-no-wsk').prop('hidden', ws.length > 0);
  $f.data('rfTouched', true);
  $('#rf-rows').closest('.form-row').removeClass('has-err').find('.form-err').remove();
  Editor.updateSeniorPreview();
};
$(document).on('click', '[data-act="wsk-add-inline"]', function () {
  var $f = $('#f-lek'), $row = $(this).closest('.rf-row');
  Editor.wskForm($f.data('g'), null, { onCreate: function (w) { Editor.refreshLekWsk($f, w.nr, $row); } });
});
Editor.readLek = function ($f) {
  var g = $f.data('g');
  var o = {};
  o.nazwa = $f.find('[name=nazwa]').val().trim();
  var prodTxt = $f.find('[name=producent]').val().trim();
  var p = DB.producenci.find(function (x) { return norm(x.nazwa) === norm(prodTxt); });
  o._prodTxt = prodTxt; o._prod = p;
  o.producent = p ? p.id : slugify(prodTxt);
  var wariant = $f.find('[name=wariant]').val().trim();
  if (wariant) o.wariant = wariant;
  if (g.typ === 'szczepionki') {
    ['rodzaj', 'wskazaniaKliniczne', 'schemat', 'schematUwaga', 'schematEtykieta'].forEach(function (k) { var v = $f.find('[name=' + k + ']').val().trim(); o[k] = v || null; });
    o.dawki = [];
  } else {
    o.dawki = Editor.tagValues($f.find('.tag-input[data-name=dawki]'));
    if ($f.find('[name=otc]').prop('checked')) o.otc = true;
    if ($f.find('[name=sd]').prop('checked')) o.sd = true;
    if ($f.find('[name=rpw]').prop('checked')) o.rpw = true;
  }
  o.refundacja = $f.find('.rf-row').map(function () {
    return { poziom: $(this).find('[name=rfLevel]').val(), wskazania: $(this).find('[name=rfNr]:checked').map(function () { return +this.value; }).get() };
  }).get();
  var mode = $f.find('[name=seniorMode]:checked').val();
  o.senior = mode === 'auto' ? 'auto' : mode === 'list' ? $f.find('[name=seniorNr]:checked').map(function () { return +this.value; }).get() : false;
  if (g.typ === 'szczepionki') {
    o.dzieci = $f.find('[name=dzieci]').prop('checked');
    o.ciaza = $f.find('[name=ciaza]').prop('checked');
    o.cenaPoRefundacji = DB.parsePrice($f.find('[name=cenaPoRefundacji]').val());
  } else {
    var su = $f.find('[name=seniorUwaga]').val().trim();
    if (su) o.seniorUwaga = su;
  }
  o.cena = DB.parsePrice($f.find('[name=cena]').val());
  var uw = $f.find('[name=uwagi]').val().trim();
  if (uw) o.uwagi = uw;
  if ($f.find('[name=chplUrl]').length) {
    var cu = $f.find('[name=chplUrl]').val().trim(), ct = $f.find('[name=chplTytul]').val().trim(), cx = $f.find('[name=chplTekst]').val().trim();
    if (cu || ct || cx) { o.chpl = {}; if (cu) o.chpl.url = cu; if (ct) o.chpl.tytul = ct; if (cx) o.chpl.tekst = cx; }
  }
  return o;
};
Editor.updateSeniorPreview = function () {
  var $f = $('#f-lek');
  if (!$f.length) return;
  var o = Editor.readLek($f), si = DB.seniorInfo(o);
  var badge = R.senior({ l: o, g: $f.data('g') });
  $('#senior-preview').html('Podgląd: ' + (badge || '<span class="muted">brak S</span>') +
    (si.typ === 'partial' ? ' <span>bez S we wskazaniach: ' + si.nie.map(function (n) { return R.wskNo(n); }).join(' ') + '</span>' : ''));
};
$(document).on('change input', '#f-lek', Editor.updateSeniorPreview);
/* ręczna zmiana refundacji = nie nadpisuj jej przy zmianie substancji */
$(document).on('change input', '#f-lek #rf-rows, #f-lek #senior-box, #f-lek [name=seniorUwaga], #f-lek [name=dzieci], #f-lek [name=ciaza]', function () {
  $('#f-lek').data('rfTouched', true);
});
$(document).on('change', '#f-lek [name=sid]', function () {
  var $f = $('#f-lek'), g = $f.data('g');
  if ($f.data('isNew') && !$f.data('rfTouched') && (!$f.data('rfSrc') || $f.data('rfSrc').kind === 'copy')) {
    var rs = Editor.refSource(g.substancje.find(function (x) { return x.id === this.value; }, this));
    if (rs) Editor.rfFill($f, Editor.refOf(rs.lek), { kind: 'copy', label: rs.lek.nazwa + (rs.lek.wariant ? ' ' + rs.lek.wariant : ''), same: rs.same });
    else Editor.rfFill($f, null, null);
  } else Editor.rfSrcBanner($f);
});
$(document).on('change', '#f-lek [data-act="rf-copy"]', function () {
  if (!this.value) return;
  var $f = $('#f-lek'), g = $f.data('g'), parts = this.value.split('|');
  var s = g.substancje.find(function (x) { return x.id === parts[0]; }), l = s && s.leki[+parts[1]];
  if (l) Editor.rfFill($f, Editor.refOf(l), { kind: 'copy', label: l.nazwa + (l.wariant ? ' ' + l.wariant : '') + (s.id === $f.find('[name=sid]').val() ? '' : ' (' + s.nazwa + ')') });
  $f.data('rfTouched', true);
});
$(document).on('click', '#f-lek [data-act="rf-clear"]', function () {
  var $f = $('#f-lek');
  Editor.rfFill($f, null, null);
  $f.data('rfTouched', true);
});
$(document).on('click', '#f-lek [data-act="lek-clear"]', function () {
  var $b = $(this), $f = $('#f-lek');
  var doClear = function () {
    $f.find('input[type=text], textarea').val('');
    $f.find('.tag-input .chip').remove();
    Editor.rfFill($f, null, null);
    $f.data('rfTouched', true);
    clearErr($f);
    Editor.updateNewProdHint();
    $f.find('[name=nazwa]').focus();
    $b.data('armed', false).text($b.data('label'));
  };
  if ($f.data('isNew')) doClear(); else confirmBtn($b, doClear);
});
$(document).on('click', '#f-lek [type=submit]', function () { $('#f-lek').data('next', !!$(this).data('next')); });
$(document).on('change', '#f-lek [name=seniorMode]', function () { $('#senior-checks').prop('hidden', this.value !== 'list'); });
$(document).on('input', '#f-lek [name=producent]', Editor.updateNewProdHint);
$(document).on('click', '[data-act="rf-add"]', function () { $('#rf-rows').append(Editor.rfRow($('#f-lek').data('g').wskazania || [])); $('#f-lek').data('rfTouched', true); Editor.updateSeniorPreview(); });
$(document).on('click', '[data-act="rf-del"]', function () { $(this).closest('.rf-row').remove(); $('#f-lek').data('rfTouched', true); Editor.updateSeniorPreview(); });
$(document).on('submit', '#f-lek', function (ev) {
  ev.preventDefault();
  var $f = $(this), g = $f.data('g'), uid = $f.data('uid'), ctx = Editor.ctx();
  clearErr($f);
  var o = Editor.readLek($f), ok = true;
  if (!o.nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); ok = false; }
  if (!o._prodTxt) { errorAt($f, 'producent', 'Podaj producenta'); ok = false; }
  if (o._prodTxt && !o._prod) { errorAt($f, 'producent', 'Nie ma takiego producenta w bazie – dodaj go przyciskiem „+ Nowy” albo popraw nazwę'); ok = false; }
  var nrs = (g.wskazania || []).map(function (w) { return w.nr; });
  o.refundacja.forEach(function (r) {
    if (!r.wskazania.length) { ok = false; $('#rf-rows').closest('.form-row').addClass('has-err').append('<div class="form-err">Każdy poziom refundacji musi mieć zaznaczone co najmniej jedno wskazanie.</div>'); }
    r.wskazania.forEach(function (n) { if (nrs.indexOf(n) < 0) ok = false; });
  });
  var allN = [];
  o.refundacja.forEach(function (r) { allN = allN.concat(r.wskazania); });
  if (uniq(allN).length !== allN.length) { ok = false; $('#rf-rows').closest('.form-row').addClass('has-err').append('<div class="form-err">To samo wskazanie zaznaczone w dwóch poziomach refundacji.</div>'); }
  if (Array.isArray(o.senior) && !o.senior.length) { ok = false; $('#senior-checks').closest('.form-row').addClass('has-err').append('<div class="form-err">Zaznacz wskazania z S albo wybierz inną opcję.</div>'); }
  var sid = $f.find('[name=sid]').val();
  var s = g.substancje.find(function (x) { return x.id === sid; });
  var orig = uid && DB.lekByUid[uid] ? DB.lekByUid[uid].l : null; // oryginalny obiekt (formularz edytuje kopię)
  var dup = (s.leki || []).some(function (l) {
    return l !== orig && l.nazwa === o.nazwa && (l.wariant || '') === (o.wariant || '') && (l.dawki || []).join(',') === (o.dawki || []).join(',');
  });
  if (dup) { errorAt($f, 'nazwa', 'Taki lek już jest przy tej substancji'); ok = false; }
  if (!ok) { $f.find('.has-err')[0] && $f.find('.has-err')[0].scrollIntoView({ block: 'center' }); return; }
  delete o._prod; delete o._prodTxt;
  if (orig && orig.dostepnosc) o.dostepnosc = orig.dostepnosc; // formularz tego pola nie edytuje
  if (orig && orig.tagiChpl) o.tagiChpl = orig.tagiChpl;
  if (!o.senior && o.senior !== false) o.senior = false;
  // zapis
  var oldEntry = uid ? DB.lekByUid[uid] : null;
  if (oldEntry) {
    var idx = oldEntry.s.leki.indexOf(oldEntry.l);
    if (oldEntry.s === s) { oldEntry.s.leki[idx] = o; }
    else { oldEntry.s.leki.splice(idx, 1); s.leki.push(o); }
  } else s.leki.push(o);
  /* ta sama zmiana refundacji w lekach, które miały identyczny zestaw */
  var bulkN = 0;
  if ($f.find('[name=rfBulk]').prop('checked') && Editor.refSig(o) !== $f.data('origSig')) {
    var ref = Editor.refOf(o);
    ($f.data('twins') || []).forEach(function (l) {
      Editor.REF_KEYS.forEach(function (k) { delete l[k]; });
      $.extend(l, JSON.parse(JSON.stringify(ref)));
      ['seniorUwaga', 'dzieci', 'ciaza'].forEach(function (k) { if (!l[k]) delete l[k]; });
      bulkN++;
    });
  }
  var next = $f.data('next');
  var drawerOpen = !$('#drawer').prop('hidden');
  App.drawerUid = null;
  Editor.save(ctx.kat.plik, 'Zapisano lek ' + o.nazwa + (bulkN ? ' (refundację zmieniono też w: ' + plural(bulkN, 'lek') + ')' : ''));
  if (next) {
    var preset = $.extend({ nazwa: '', producent: '', dawki: [], cena: null }, Editor.refOf(o));
    Editor.lekForm(g, sid, null, null, { preset: preset, src: { kind: 'carry', label: o.nazwa + (o.wariant ? ' ' + o.wariant : '') } });
    return;
  }
  if (drawerOpen) {
    var ne = DB.leki.find(function (x) { return x.l === o; });
    if (ne) App.openDrawer(ne.uid); else App.closeDrawer();
  }
});
$(document).on('click', '[data-act="lek-del"]', function () {
  var $b = $(this), $f = $('#f-lek');
  confirmBtn($b, function () { Editor.deleteLek($f.data('uid')); });
});
Editor.deleteLek = function (uid) {
  var e = DB.lekByUid[uid];
  if (!e) return;
  e.s.leki.splice(e.s.leki.indexOf(e.l), 1);
  App.closeDrawer();
  Editor.save(e.kat.plik, 'Usunięto ' + e.l.nazwa);
};

/* =========================================================
   SUBSTANCJA
   ========================================================= */
Editor.substForm = function (g, s) {
  var isNew = !s;
  s = s || { nazwa: '', nerki: { korekta: null } };
  var zl = g.typ === 'zlozone';
  var nerki = s.nerki || { korekta: null };
  var h = '<h2>' + (isNew ? 'Nowa substancja' : 'Edycja: ' + esc(s.nazwa)) + '</h2><form id="f-subst" autocomplete="off">' +
    field((g.typ === 'szczepionki' ? 'Patogen' : 'Nazwa substancji') + ' *', input('nazwa', s.nazwa, zl ? 'np. Peryndopryl + Amlodypina' : 'np. Amlodypina')) +
    (zl ? field('Składniki (wpisz nazwę substancji i wybierz z listy – łączą preparat z monoterapią)', Editor.substPicker(s.sklad)) : '') +
    (g.typ === 'szczepionki' ? '' : field('Dawkowanie', textarea('dawkowanie', s.dawkowanie, 'np. 2,5–10 mg 1 × dz.')) +
      field('Uwaga do dawkowania (pokazywana w dymku ⓘ)', textarea('dawkowanieUwaga', s.dawkowanieUwaga)) +
      '<div class="form-grid">' + field('Korekta dawki w niewydolności nerek', '<select name="korekta">' +
        [['', 'Brak danych'], ['nie', 'Bez korekty'], ['tak', 'Wymaga korekty'], ['ostroznie', 'Ostrożnie'], ['zalezy', 'Zależnie od wskazania/dawki']].map(function (o) {
          return '<option value="' + o[0] + '"' + ((nerki.korekta || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>') +
      field('Szczegóły (progi eGFR/CrCl – każdy w nowej linii, np. „eGFR 30–44: maks. 1000 mg”)', textarea('nerkiOpis', nerki.opis)) + '</div>') +
    (g.typ === 'szczepionki' ? '' : field('Wskazania z ChPL – krótki tytuł (dymek „ChPL ↗”)', input('chplTytul', (s.chpl || {}).tytul, 'np. NT, HF, ChNS – prewencja')) +
      field('Wskazania z ChPL (pkt 4.1) – treść wspólna dla preparatów tej substancji', textarea('chplTekst', (s.chpl || {}).tekst))) +
    field('Uwagi', textarea('uwagi', s.uwagi)) +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="subst-del" data-label="Usuń substancję">Usuń substancję</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">Zapisz</button></div></form>';
  App.openModal(h);
  $('#f-subst').data({ g: g, s: isNew ? null : s });
};
$(document).on('submit', '#f-subst', function (ev) {
  ev.preventDefault();
  var $f = $(this), g = $f.data('g'), s = $f.data('s'), ctx = Editor.ctx();
  clearErr($f);
  var nazwa = $f.find('[name=nazwa]').val().trim();
  if (!nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); return; }
  var id = slugify(nazwa);
  var clash = g.substancje.some(function (x) { return x !== s && x.id === id; });
  if (clash) { errorAt($f, 'nazwa', 'Taka substancja już jest w tej grupie'); return; }
  var o = s || { leki: [] };
  o.nazwa = nazwa;
  if (!s || s.id !== id) o.id = id;
  if (g.typ === 'szczepionki') o.patogen = nazwa;
  var $sp = $f.find('.subst-picker');
  if ($sp.length) {
    var list = uniq($sp.find('.chip').map(function () { return $(this).attr('data-v'); }).get());
    var rest = $sp.find('input').val().trim();
    if (rest) {
      var hit = Editor.substMatches(rest, list)[0];
      if (!hit) { errorAt($f, 'sklad', 'Nie znaleziono substancji „' + rest + '” – wybierz z listy albo wyczyść pole'); return; }
      list.push(hit.s.id);
    }
    if (list.length) o.sklad = list; else delete o.sklad;
  }
  ['dawkowanie', 'dawkowanieUwaga', 'uwagi'].forEach(function (k) {
    var $i = $f.find('[name=' + k + ']');
    if (!$i.length) return;
    var v = $i.val().trim();
    if (v) o[k] = v; else delete o[k];
  });
  if ($f.find('[name=korekta]').length) {
    o.nerki = { korekta: $f.find('[name=korekta]').val() || null };
    var op = $f.find('[name=nerkiOpis]').val().trim();
    if (op) o.nerki.opis = op;
  }
  if ($f.find('[name=chplTekst]').length) {
    var ct = $f.find('[name=chplTytul]').val().trim(), cx = $f.find('[name=chplTekst]').val().trim();
    if (ct || cx) { o.chpl = {}; if (ct) o.chpl.tytul = ct; if (cx) o.chpl.tekst = cx; } else delete o.chpl;
  }
  if (!s) g.substancje.push(o);
  // kolejność kluczy: id, nazwa na początku
  var ordered = { id: o.id, nazwa: o.nazwa };
  Object.keys(o).forEach(function (k) { if (k !== 'leki' && !(k in ordered)) ordered[k] = o[k]; });
  ordered.leki = o.leki || [];
  var i = g.substancje.indexOf(o);
  g.substancje[i] = ordered;
  Editor.save(ctx.kat.plik, 'Zapisano substancję ' + nazwa);
});
$(document).on('click', '[data-act="subst-del"]', function () {
  var $b = $(this), $f = $('#f-subst'), g = $f.data('g'), s = $f.data('s');
  if ((s.leki || []).length) { App.toast('Najpierw usuń lub przenieś leki tej substancji (' + s.leki.length + ')'); return; }
  confirmBtn($b, function () { g.substancje.splice(g.substancje.indexOf(s), 1); Editor.save(Editor.ctx().kat.plik, 'Usunięto substancję'); });
});

/* =========================================================
   WSKAZANIE REFUNDACYJNE
   ========================================================= */
/* opts (tylko nowe wskazanie z formularza leku): { onCreate(w) } – otwiera się nad bieżącym modalem */
Editor.wskForm = function (g, w, opts) {
  var isNew = !w, sub = !!(opts && opts.onCreate);
  var next = (g.wskazania || []).reduce(function (m, x) { return Math.max(m, x.nr); }, 0) + 1;
  w = w || { nr: next, etykieta: '', tekst: '', tagi: [] };
  var tags = DB.allTags();
  var used = DB.leki.filter(function (e) { return e.g === g && (DB.levelFor(e.l, w.nr) || (Array.isArray(e.l.senior) && e.l.senior.indexOf(w.nr) >= 0)); });
  var h = '<h2>' + (isNew ? 'Nowe wskazanie refundacyjne' : 'Wskazanie ' + R.wskNo(w.nr)) + '</h2><div class="muted small" style="margin-bottom:10px">Grupa: ' + esc(g.nazwa) + '</div>' +
    '<form id="f-wsk" autocomplete="off"><div class="form-grid">' +
    field('Numer *', '<input type="number" name="nr" min="1" value="' + w.nr + '">') +
    field('Krótka etykieta * (pokazywana na odznakach)', input('etykieta', w.etykieta, 'np. HF NYHA II–IV')) + '</div>' +
    '<div class="form-row"><label>Pełna treść wskazania</label>' +
    '<div class="md-toolbar">' +
    '<button type="button" class="btn btn-sm" data-md="bold" title="Pogrubienie (Ctrl+B)"><b>B</b></button>' +
    '<button type="button" class="btn btn-sm" data-md="italic" title="Kursywa (Ctrl+I)"><i>I</i></button>' +
    '<button type="button" class="btn btn-sm" data-md="mark" title="Wyróżnienie"><mark>A</mark></button>' +
    '<button type="button" class="btn btn-sm" data-md="h" title="Nagłówek">Nagłówek</button>' +
    '<button type="button" class="btn btn-sm" data-md="li" title="Punkt listy">• Lista</button>' +
    '<button type="button" class="btn btn-sm" data-md="li2" title="Podpunkt">↳ Podpunkt</button></div>' +
    '<textarea name="tekst" id="wsk-tekst" style="min-height:170px">' + esc(w.tekst || '') + '</textarea>' +
    '<div class="md-help">**pogrubienie** · *kursywa* · ==wyróżnienie== · ### nagłówek · „- ” punkt listy · „   - ” (wcięcie) podpunkt. Punkty listy stają się polami checklisty. Znaczniki logiki: [x] checkbox · [ax &gt;=N] automatyczny (N podpunktów; &gt;=1 którykolwiek, all wszystkie, =0 żaden) · (x) wybór jednokrotny · /opis/ informacja (kursywa) · |warunek| wyjaśnienie refundacji. Pełny podgląd z weryfikacją: tools/wskazania.html.</div>' +
    '<span class="form-label" style="margin-top:8px">Podgląd</span><div class="md-preview" id="wsk-preview">' + R.wskMd(w.tekst) + '</div></div>' +
    '<div class="form-row"><span class="form-label">Tagi rozpoznań (do wyszukiwania „Refundacja wg rozpoznania”)</span><div class="checks">' +
    tags.map(function (t) { return '<label><input type="checkbox" name="tag" value="' + esc(t) + '"' + ((w.tagi || []).indexOf(t) >= 0 ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('') +
    '</div><div style="margin-top:6px">' + input('nowyTag', '', 'inny tag (opcjonalnie)') + '</div></div>' +
    '<div class="form-row"><label class="checks"><input type="checkbox" name="pozaChPL"' + (w.pozaChPL ? ' checked' : '') + '> refundacja poza ChPL (off-label)</label></div>' +
    (!isNew && used.length ? '<div class="small muted">Używane przez ' + used.length + ' lek(ów). Zmiana numeru zaktualizuje odwołania automatycznie.</div>' : '') +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="wsk-del" data-label="Usuń wskazanie">Usuń wskazanie</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">' + (sub ? 'Dodaj i zaznacz' : 'Zapisz') + '</button></div></form>';
  if (sub) App.openSubModal(h, 'wide'); else App.openModal(h);
  $('#f-wsk').data({ g: g, w: isNew ? null : w, used: used, onCreate: sub ? opts.onCreate : null });
  if (sub) $('#f-wsk [name=etykieta]').focus();
};
$(document).on('submit', '#f-wsk', function (ev) {
  ev.preventDefault();
  var $f = $(this), g = $f.data('g'), w = $f.data('w'), ctx = Editor.ctx();
  clearErr($f);
  var nr = parseInt($f.find('[name=nr]').val(), 10);
  var etykieta = $f.find('[name=etykieta]').val().trim();
  var ok = true;
  if (!nr || nr < 1) { errorAt($f, 'nr', 'Podaj numer'); ok = false; }
  if ((g.wskazania || []).some(function (x) { return x !== w && x.nr === nr; })) { errorAt($f, 'nr', 'Ten numer jest już zajęty'); ok = false; }
  if (!etykieta) { errorAt($f, 'etykieta', 'Podaj krótką etykietę'); ok = false; }
  if (!ok) return;
  var tagi = $f.find('[name=tag]:checked').map(function () { return this.value; }).get();
  var nt = $f.find('[name=nowyTag]').val().trim();
  if (nt && tagi.indexOf(nt) < 0) tagi.push(nt);
  var o = { nr: nr, etykieta: etykieta, tekst: $f.find('[name=tekst]').val().trim(), tagi: tagi };
  if ($f.find('[name=pozaChPL]').prop('checked')) o.pozaChPL = true;
  g.wskazania = g.wskazania || [];
  if (w) {
    var oldNr = w.nr;
    g.wskazania[g.wskazania.indexOf(w)] = o;
    if (oldNr !== nr) {
      g.substancje.forEach(function (s) {
        (s.leki || []).forEach(function (l) {
          (l.refundacja || []).forEach(function (r) { r.wskazania = r.wskazania.map(function (n) { return n === oldNr ? nr : n; }); });
          if (Array.isArray(l.senior)) l.senior = l.senior.map(function (n) { return n === oldNr ? nr : n; });
        });
      });
    }
  } else g.wskazania.push(o);
  g.wskazania.sort(function (a, b) { return a.nr - b.nr; });
  var onCreate = $f.data('onCreate');
  if (onCreate && !w) {
    var kat = DB.kategorie.find(function (k) { return DB.kat[k.id] && DB.kat[k.id].grupy.indexOf(g) >= 0; }) || ctx.kat;
    DB.markDirty(kat.plik);
    App.closeSubModal();
    App.toast('Dodano wskazanie ' + nr + ' – pamiętaj o eksporcie (' + DB.dirtyFiles().length + ')');
    onCreate(o);
    return;
  }
  Editor.save(ctx.kat.plik, 'Zapisano wskazanie ' + nr);
});
$(document).on('click', '[data-act="wsk-del"]', function () {
  var $b = $(this), $f = $('#f-wsk'), g = $f.data('g'), w = $f.data('w'), used = $f.data('used');
  if (used.length) { App.toast('Wskazanie jest używane przez: ' + used.map(function (e) { return e.l.nazwa; }).join(', ')); return; }
  confirmBtn($b, function () { g.wskazania.splice(g.wskazania.indexOf(w), 1); Editor.save(Editor.ctx().kat.plik, 'Usunięto wskazanie'); });
});

/* ---------- pasek formatowania treści wskazania ---------- */
Editor.mdApply = function (ta, kind) {
  var v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, sel = v.slice(a, b);
  var wrap = { bold: '**', italic: '*', mark: '==' }[kind];
  var nv, ca, cb;
  if (wrap) {
    var inner = sel || 'tekst';
    nv = v.slice(0, a) + wrap + inner + wrap + v.slice(b);
    ca = a + wrap.length; cb = ca + inner.length;
  } else {
    var prefix = { h: '### ', li: '- ', li2: '   - ' }[kind];
    var ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', b); if (le < 0) le = v.length;
    var block = v.slice(ls, le).split('\n').map(function (line) {
      return prefix + line.replace(/^\s*(#{1,6}\s+|[-–•*]\s+)?/, '');
    }).join('\n');
    nv = v.slice(0, ls) + block + v.slice(le);
    ca = ls; cb = ls + block.length;
  }
  ta.value = nv; ta.focus(); ta.setSelectionRange(ca, cb);
  $(ta).trigger('input');
};
$(document).on('click', '.md-toolbar [data-md]', function () { Editor.mdApply(document.getElementById('wsk-tekst'), $(this).data('md')); });
$(document).on('keydown', '#wsk-tekst', function (ev) {
  if (!(ev.ctrlKey || ev.metaKey)) return;
  var k = ev.key.toLowerCase();
  if (k === 'b' || k === 'i') { ev.preventDefault(); Editor.mdApply(this, k === 'b' ? 'bold' : 'italic'); }
});
$(document).on('input', '#wsk-tekst', function () { $('#wsk-preview').html(R.wskMd(this.value)); });

/* =========================================================
   GRUPA
   ========================================================= */
Editor.grupaForm = function (kat, g) {
  var isNew = !g;
  g = g || { nazwa: '', skrot: '', typ: 'mono' };
  var h = '<h2>' + (isNew ? 'Nowa grupa w: ' + esc(kat.nazwa) : 'Edycja grupy') + '</h2><form id="f-grupa" autocomplete="off">' +
    field('Pełna nazwa *', input('nazwa', g.nazwa, 'np. Inhibitory konwertazy angiotensyny')) +
    '<div class="form-grid">' + field('Skrót *', input('skrot', g.skrot, 'np. ACEI')) +
    field('Typ', '<select name="typ">' + [['mono', 'Monoterapia'], ['zlozone', 'Preparaty złożone'], ['szczepionki', 'Szczepionki']].map(function (o) {
      return '<option value="' + o[0] + '"' + (g.typ === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('') + '</select>') + '</div>' +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="grupa-del" data-label="Usuń grupę">Usuń grupę</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">Zapisz</button></div></form>';
  App.openModal(h);
  $('#f-grupa').data({ kat: kat, g: isNew ? null : g });
};
$(document).on('submit', '#f-grupa', function (ev) {
  ev.preventDefault();
  var $f = $(this), kat = $f.data('kat'), g = $f.data('g'), data = DB.kat[kat.id];
  clearErr($f);
  var nazwa = $f.find('[name=nazwa]').val().trim(), skrot = $f.find('[name=skrot]').val().trim();
  if (!nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); return; }
  if (!skrot) { errorAt($f, 'skrot', 'Podaj skrót'); return; }
  if (g) { g.nazwa = nazwa; g.skrot = skrot; g.typ = $f.find('[name=typ]').val(); Editor.save(kat.plik, 'Zapisano grupę'); return; }
  var id = slugify(skrot.length <= 20 ? skrot : nazwa), base = id, i = 2;
  while (data.grupy.some(function (x) { return x.id === id; })) id = base + '-' + (i++);
  data.grupy.push({ id: id, nazwa: nazwa, skrot: skrot, typ: $f.find('[name=typ]').val(), wskazania: [], substancje: [] });
  Editor.save(kat.plik, 'Dodano grupę ' + skrot);
  location.hash = '#/k/' + kat.id + '/' + id;
});
$(document).on('click', '[data-act="grupa-del"]', function () {
  var $b = $(this), $f = $('#f-grupa'), kat = $f.data('kat'), g = $f.data('g');
  if (g.substancje.length) { App.toast('Grupa zawiera substancje – najpierw je usuń'); return; }
  confirmBtn($b, function () {
    var d = DB.kat[kat.id]; d.grupy.splice(d.grupy.indexOf(g), 1);
    Editor.save(kat.plik, 'Usunięto grupę'); location.hash = '#/k/' + kat.id;
  });
});

/* =========================================================
   PRODUCENT
   ========================================================= */
/* lista krajów z tymi samymi flagami SVG co przy lekach (DB.flag):
   flaga przed polem + data-flag na <option> – rysuje ją lista z select.js */
Editor.countrySelect = function (name, val) {
  var codes = Object.keys(DB.kraje).sort(function (a, b) { return DB.kraje[a].nazwa.localeCompare(DB.kraje[b].nazwa, 'pl'); });
  return '<span class="flag-select">' + DB.flag(val) + '<select name="' + name + '"><option value="">– wybierz kraj –</option>' + codes.map(function (c) {
    return '<option value="' + c + '" data-flag="' + c + '"' + (c === val ? ' selected' : '') + '>' + esc(DB.kraje[c].nazwa) + (DB.kraje[c].ue ? ' (UE)' : '') + '</option>';
  }).join('') + '</select></span>';
};
$(document).on('change', '.flag-select select', function () {
  $(this).siblings('.flag').replaceWith(DB.flag(this.value));
});
/* opts (tylko nowy producent z innego formularza): { nazwa, onCreate(np) } – otwiera się nad bieżącym modalem */
Editor.prodForm = function (p, opts) {
  var isNew = !p, sub = !!(opts && opts.onCreate);
  p = p || { nazwa: (opts && opts.nazwa) || '', kraj: '' };
  var n = isNew ? 0 : DB.leki.filter(function (e) { return e.l.producent === p.id; }).length;
  var h = '<h2>' + (isNew ? 'Nowy producent' : 'Edycja: ' + esc(p.nazwa)) + '</h2><form id="f-prod" autocomplete="off"><div class="form-grid">' +
    field('Nazwa *', input('nazwa', p.nazwa)) + field('Kraj *', Editor.countrySelect('kraj', p.kraj)) + '</div>' +
    '<div class="small muted">Kraj służy do oznaczenia flagą i do sortowania „Preferuj polskich producentów”.' + (n ? ' Producent ma ' + plural(n, 'lek') + '.' : '') + '</div>' +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="prod-del" data-label="Usuń producenta">Usuń producenta</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">' + (sub ? 'Dodaj i wybierz' : 'Zapisz') + '</button></div></form>';
  if (sub) App.openSubModal(h); else App.openModal(h);
  var $f = $('#f-prod');
  $f.data({ p: isNew ? null : p, n: n, onCreate: sub ? opts.onCreate : null });
  $f.find(sub && p.nazwa ? '[name=kraj]' : '[name=nazwa]').focus();
};
$(document).on('submit', '#f-prod', function (ev) {
  ev.preventDefault();
  var $f = $(this), p = $f.data('p');
  clearErr($f);
  var nazwa = $f.find('[name=nazwa]').val().trim(), kraj = $f.find('[name=kraj]').val();
  if (!nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); return; }
  if (!kraj) { errorAt($f, 'kraj', 'Wybierz kraj'); return; }
  if (DB.producenci.some(function (x) { return x !== p && norm(x.nazwa) === norm(nazwa); })) { errorAt($f, 'nazwa', 'Taki producent już istnieje'); return; }
  var np = null;
  if (p) { p.nazwa = nazwa; p.kraj = kraj; }
  else {
    var id = slugify(nazwa), base = id, i = 2;
    while (DB.prodById[id]) id = base + '-' + i++;
    np = { id: id, nazwa: nazwa, kraj: kraj };
    DB.producenci.push(np);
  }
  DB.producenci.sort(function (a, b) { return a.nazwa.localeCompare(b.nazwa, 'pl'); });
  var onCreate = $f.data('onCreate');
  if (onCreate && np) {
    DB.markDirty('producenci.json');
    App.closeSubModal();
    App.toast('Dodano producenta ' + nazwa + ' – pamiętaj o eksporcie (' + DB.dirtyFiles().length + ')');
    onCreate(np);
    return;
  }
  Editor.save('producenci.json', 'Zapisano producenta ' + nazwa);
});
$(document).on('click', '[data-act="prod-del"]', function () {
  var $b = $(this), $f = $('#f-prod'), p = $f.data('p');
  if ($f.data('n')) { App.toast('Producent ma przypisane leki – nie można go usunąć'); return; }
  confirmBtn($b, function () { DB.producenci.splice(DB.producenci.indexOf(p), 1); Editor.save('producenci.json', 'Usunięto producenta'); location.hash = '#/producenci'; });
});

/* =========================================================
   KODY ICD-10
   ========================================================= */
Editor.icdSort = function (g) {
  g.kody.sort(function (a, b) { return a.kod.localeCompare(b.kod, 'pl', { numeric: true }); });
};
Editor.icdForm = function (g, c) {
  var isNew = !c;
  c = c || { kod: '', nazwa: '', notatka: '' };
  var h = '<h2>' + (isNew ? 'Nowy kod ICD-10' : 'Kod ' + esc(c.kod)) + '</h2><form id="f-icd" autocomplete="off"><div class="form-grid">' +
    field('Kod *', input('kod', c.kod, 'np. I10 albo M80/M81')) +
    field('Grupa', '<select name="grupa">' + DB.icd.grupy.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x === g ? ' selected' : '') + '>' + esc(x.nazwa) + '</option>';
    }).join('') + '</select>') + '</div>' +
    field('Nazwa *', input('nazwa', c.nazwa, 'np. Nadciśnienie tętnicze')) +
    field('Notatka', input('notatka', c.notatka, 'opcjonalnie, np. nie trzeba zgłaszać do sanepidu')) +
    field('Hasła do wyszukiwania', input('szukaj', c.szukaj, 'opcjonalnie, niewidoczne: skróty i nazwy handlowe, np. MMR Priorix')) +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="icd-del" data-label="Usuń kod">Usuń kod</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">Zapisz</button></div></form>';
  App.openModal(h);
  $('#f-icd').data({ g: g, c: isNew ? null : c });
  $('#f-icd [name=kod]').trigger('focus');
};
$(document).on('submit', '#f-icd', function (ev) {
  ev.preventDefault();
  var $f = $(this), g = $f.data('g'), c = $f.data('c');
  clearErr($f);
  var kod = $f.find('[name=kod]').val().trim().toUpperCase().replace(/\s+/g, '');
  var nazwa = $f.find('[name=nazwa]').val().trim();
  var notatka = $f.find('[name=notatka]').val().trim();
  var dest = DB.icd.grupy.find(function (x) { return x.id === $f.find('[name=grupa]').val(); }) || g;
  if (!kod) { errorAt($f, 'kod', 'Podaj kod'); return; }
  if (!/^[A-Z][0-9]{2}(\.[0-9]{1,2})?(\/[A-Z][0-9]{2}(\.[0-9]{1,2})?)*$/.test(kod)) { errorAt($f, 'kod', 'Format: litera i dwie cyfry, opcjonalnie kropka (np. N39.0); kilka kodów przez „/”'); return; }
  if (!nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); return; }
  var dup = null;
  DB.icd.grupy.forEach(function (x) { (x.kody || []).forEach(function (y) { if (y !== c && y.kod === kod && y.nazwa === nazwa) dup = x; }); });
  if (dup) { errorAt($f, 'kod', 'Taki kod z tą nazwą już jest w grupie „' + dup.nazwa + '”'); return; }
  var szukaj = $f.find('[name=szukaj]').val().trim();
  var o = { kod: kod, nazwa: nazwa };
  if (notatka) o.notatka = notatka;
  if (szukaj) o.szukaj = szukaj;
  if (c) g.kody.splice(g.kody.indexOf(c), 1);
  dest.kody = dest.kody || [];
  dest.kody.push(o);
  Editor.icdSort(dest);
  Editor.save('icd10.json', (c ? 'Zapisano kod ' : 'Dodano kod ') + kod);
});
$(document).on('click', '[data-act="icd-del"]', function () {
  var $b = $(this), $f = $('#f-icd'), g = $f.data('g'), c = $f.data('c');
  confirmBtn($b, function () { g.kody.splice(g.kody.indexOf(c), 1); Editor.save('icd10.json', 'Usunięto kod ' + c.kod); });
});

Editor.icdGroupForm = function (g) {
  var isNew = !g;
  g = g || { nazwa: '' };
  var n = (g.kody || []).length;
  var h = '<h2>' + (isNew ? 'Nowa grupa kodów ICD-10' : 'Edycja grupy') + '</h2><form id="f-icd-grupa" autocomplete="off">' +
    field('Nazwa *', input('nazwa', g.nazwa, 'np. Układ nerwowy')) +
    (isNew ? '' : field('Pozycja na liście', '<select name="poz">' + DB.icd.grupy.map(function (x, i) {
      return '<option value="' + i + '"' + (x === g ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(x.nazwa) + '</option>';
    }).join('') + '</select>')) +
    (n ? '<div class="small muted">Grupa ma ' + plural(n, 'kod') + '. Usunąć można tylko pustą grupę.</div>' : '') +
    '<div class="modal-actions">' + (isNew ? '' : '<button type="button" class="btn btn-danger left" data-act="icd-grupa-del" data-label="Usuń grupę">Usuń grupę</button>') +
    '<button type="button" class="btn" data-act="close-modal">Anuluj</button><button type="submit" class="btn btn-primary">Zapisz</button></div></form>';
  App.openModal(h);
  $('#f-icd-grupa').data({ g: isNew ? null : g });
};
$(document).on('submit', '#f-icd-grupa', function (ev) {
  ev.preventDefault();
  var $f = $(this), g = $f.data('g'), list = DB.icd.grupy;
  clearErr($f);
  var nazwa = $f.find('[name=nazwa]').val().trim();
  if (!nazwa) { errorAt($f, 'nazwa', 'Podaj nazwę'); return; }
  if (list.some(function (x) { return x !== g && norm(x.nazwa) === norm(nazwa); })) { errorAt($f, 'nazwa', 'Taka grupa już istnieje'); return; }
  if (g) {
    g.nazwa = nazwa;
    var poz = +$f.find('[name=poz]').val();
    list.splice(list.indexOf(g), 1);
    list.splice(poz, 0, g);
    Editor.save('icd10.json', 'Zapisano grupę');
    return;
  }
  var id = slugify(nazwa) || 'grupa', base = id, i = 2;
  while (list.some(function (x) { return x.id === id; })) id = base + '-' + (i++);
  list.push({ id: id, nazwa: nazwa, kody: [] });
  Editor.save('icd10.json', 'Dodano grupę ' + nazwa);
});
$(document).on('click', '[data-act="icd-grupa-del"]', function () {
  var $b = $(this), g = $('#f-icd-grupa').data('g');
  if ((g.kody || []).length) { App.toast('Grupa zawiera kody – najpierw je usuń lub przenieś'); return; }
  confirmBtn($b, function () { DB.icd.grupy.splice(DB.icd.grupy.indexOf(g), 1); Editor.save('icd10.json', 'Usunięto grupę'); });
});
function icdGroupOf(el) { return DB.icd.grupy.find(function (x) { return x.id === $(el).closest('.icd-group').data('g'); }); }
$(document).on('click', '[data-act="icd-add"]', function () { var g = icdGroupOf(this); if (g) Editor.icdForm(g); });
$(document).on('click', '[data-act="icd-edit"]', function () {
  var g = icdGroupOf(this), $r = $(this).closest('.icd-row'), kod = String($r.data('kod')), nazwa = String($r.data('nazwa'));
  var c = g && g.kody.find(function (x) { return x.kod === kod && x.nazwa === nazwa; });
  if (c) Editor.icdForm(g, c);
});
$(document).on('click', '[data-act="icd-grupa-add"]', function () { Editor.icdGroupForm(); });
$(document).on('click', '[data-act="icd-grupa-edit"]', function () { var g = icdGroupOf(this); if (g) Editor.icdGroupForm(g); });

/* =========================================================
   EKSPORT
   ========================================================= */
Editor.exportDialog = function () {
  var files = DB.dirtyFiles();
  var h = '<h2>Eksport zmian</h2>';
  if (!files.length) {
    h += '<p class="muted">Brak zmian do wyeksportowania. Włącz tryb Edycji, aby dodawać i zmieniać dane.</p>';
  } else {
    h += '<p class="small">Zmiany są na razie zapisane tylko w tej przeglądarce. Aby trafiły do bazy: pobierz lub skopiuj każdy plik i podmień go w katalogu <code>' + esc(DB.dir) + '/</code>, a potem zrób commit i push (GitHub Pages opublikuje zmiany). Po podmianie i odświeżeniu strony szkic zniknie automatycznie.</p>';
    files.forEach(function (f) {
      var txt = DB.serialize(f);
      h += '<div class="export-file"><span class="name">' + esc(DB.dir) + '/' + esc(f) + '</span><span class="grow small muted">' + Math.round(txt.length / 1024) + ' KB</span>' +
        '<button class="btn btn-sm" data-act="exp-copy" data-file="' + esc(f) + '">Kopiuj</button>' +
        '<button class="btn btn-sm btn-primary" data-act="exp-dl" data-file="' + esc(f) + '">Pobierz</button>' +
        '<button class="btn btn-sm" data-act="exp-show" data-file="' + esc(f) + '">Pokaż</button></div>';
    });
    h += '<textarea class="code-box" id="exp-code" hidden readonly></textarea>';
  }
  h += '<div class="modal-actions">' + (files.length ? '<button class="btn btn-danger left" data-act="exp-discard" data-label="Odrzuć wszystkie zmiany">Odrzuć wszystkie zmiany</button>' : '') +
    '<button class="btn btn-primary" data-act="close-modal">Zamknij</button></div>';
  App.openModal(h);
};
$(document).on('click', '[data-act="exp-copy"]', function () {
  var txt = DB.serialize($(this).data('file'));
  var done = function () { App.toast('Skopiowano ' + txt.length.toLocaleString('pl-PL') + ' znaków'); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, function () { Editor.fallbackCopy(txt); done(); });
  else { Editor.fallbackCopy(txt); done(); }
});
Editor.fallbackCopy = function (txt) {
  var $t = $('#exp-code').val(txt).prop('hidden', false);
  $t[0].select();
  try { document.execCommand('copy'); } catch (e) { /* zaznaczony tekst – skopiuj ręcznie */ }
};
$(document).on('click', '[data-act="exp-dl"]', function () {
  var f = $(this).data('file');
  var blob = new Blob([DB.serialize(f)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = f;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
});
$(document).on('click', '[data-act="exp-show"]', function () { $('#exp-code').val(DB.serialize($(this).data('file'))).prop('hidden', false); });
$(document).on('click', '[data-act="exp-discard"]', function () {
  var $b = $(this);
  confirmBtn($b, function () { DB.discardDrafts(); App.closeModal(); App.toast('Odrzucono zmiany – przywrócono dane z plików'); });
});

/* =========================================================
   PODPIĘCIE PRZYCISKÓW
   ========================================================= */
$(document).on('click', '[data-act="add-lek"]', function () {
  var c = Editor.ctx(); if (c.g) Editor.lekForm(c.g, $(this).data('sid'));
});
$(document).on('click', '[data-act="edit-lek"]', function () {
  var e = DB.lekByUid[$(this).data('uid')]; if (!e) return;
  if (App.route.name !== 'k' || App.route.params[0] !== e.kat.id || App.route.params[1] !== e.g.id) {
    history.replaceState(null, '', '#/k/' + e.kat.id + '/' + e.g.id); App.route = App.parseHash(); App.render(true);
  }
  Editor.lekForm(e.g, e.s.id, JSON.parse(JSON.stringify(e.l)), e.uid);
});
$(document).on('click', '[data-act="del-lek"]', function () {
  var $b = $(this);
  if (!$b.data('label')) $b.data('label', $b.text());
  confirmBtn($b, function () { Editor.deleteLek($b.data('uid')); });
});
$(document).on('click', '[data-act="add-subst"]', function () { var c = Editor.ctx(); if (c.g) Editor.substForm(c.g); });
$(document).on('click', '[data-act="edit-subst"]', function () {
  var c = Editor.ctx(), sid = $(this).data('sid');
  if (c.g) Editor.substForm(c.g, c.g.substancje.find(function (s) { return s.id === sid; }));
});
$(document).on('click', '[data-act="add-wsk"]', function () { var c = Editor.ctx(); if (c.g) Editor.wskForm(c.g); });
$(document).on('click', '[data-act="edit-wsk"]', function (ev) {
  ev.stopPropagation();
  var c = Editor.ctx(); if (c.g) Editor.wskForm(c.g, DB.wskOf(c.g, +$(this).data('nr')));
});
$(document).on('click', '[data-act="add-grupa"]', function () {
  var k = DB.kategorie.find(function (x) { return x.id === $(this).data('kat'); }.bind(this)); if (k) Editor.grupaForm(k);
});
$(document).on('click', '[data-act="edit-grupa"]', function () { var c = Editor.ctx(); if (c.g) Editor.grupaForm(c.kat, c.g); });
$(document).on('click', '[data-act="add-prod"]', function () { Editor.prodForm(); });
$(document).on('click', '[data-act="edit-prod"]', function () { Editor.prodForm(DB.prodById[$(this).data('pid')]); });
