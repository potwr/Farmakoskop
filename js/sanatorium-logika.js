/* =========================================================
   sanatorium-logika.js – dopasowanie rozpoznań do wskazań uzdrowiskowych
   (data/uzdrowiska.json). Bez DOM, testowane w tools/test-sanatorium.mjs.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SanatoriumLogika = factory();
}(this, function () {
  'use strict';

  var TYPY = ['szpital', 'sanatorium', 'przychodnia'];
  // kody spoza rozporządzenia -> kody, które warto sprawdzić (podpowiedź, nigdy podmiana)
  var POKREWNE = {
    M54: ['M47', 'M51', 'G55'],
    M53: ['M47', 'M50'],
    M48: ['M47', 'M51'],
    I20: ['I25'],
    I63: ['I64', 'G81'],
    I69: ['I64', 'G81']
  };

  function kod(s) {
    var m = String(s || '').trim().toUpperCase().match(/^([A-Z]\d\d)(\.\d)?$/);
    return m ? m[1] + (m[2] || '') : null;
  }

  function pasuje(pacjent, zRozp) {
    return pacjent === zRozp || pacjent.split('.')[0] === zRozp || zRozp.indexOf(pacjent + '.') === 0;
  }

  function trafione(kody, lista) {
    return kody.filter(function (k) { return (lista || []).some(function (z) { return pasuje(k, z); }); });
  }

  function klucz(nazwa) { return nazwa.replace(/ \(.*\)$/, ''); }

  /* kierunki z załączników 1 i 2 połączone po nazwie */
  function kierunki(dane) {
    var out = [], wg = {};
    dane.kierunki.forEach(function (k) {
      var id = klucz(k.nazwa), g = wg[id];
      if (!g) { g = wg[id] = { nazwa: k.nazwa, wiersze: [], przeciw: [], uwaga: k.uwaga }; out.push(g); }
      var rehab = k.zal === 2;
      TYPY.forEach(function (t) {
        (k.wskazania[t] || []).forEach(function (e) { g.wiersze.push({ typ: t, rehab: rehab, wpis: e }); });
      });
      k.przeciw.forEach(function (e) {
        if (!g.przeciw.some(function (x) { return x.tekst.replace(/\W/g, '') === e.tekst.replace(/\W/g, ''); })) g.przeciw.push(e);
      });
    });
    out.forEach(function (g) {
      g.wiersze.sort(function (a, b) { return TYPY.indexOf(a.typ) - TYPY.indexOf(b.typ) || a.rehab - b.rehab; });
    });
    return out;
  }

  /* pod-lista „sanatorium i przychodnia”: wiersz o tej samej treści w obu zostaje raz (oba: true),
     różniące się kryteria zostają osobno i stoją obok siebie, bo sortujemy po kodzie */
  function scal(wiersze) {
    var tresc = function (w) { return w.rehab + '|' + w.wpis.tekst.toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, ''); };
    var sanatorium = {}, out = [];
    wiersze.forEach(function (w) {
      if (w.typ === 'sanatorium') {
        var kopia = Object.assign({}, w);
        sanatorium[tresc(w)] = kopia;
        out.push(kopia);
      }
    });
    wiersze.forEach(function (w) {
      if (w.typ !== 'przychodnia') return;
      var taki = sanatorium[tresc(w)];
      if (taki) taki.oba = true; else out.push(w);
    });
    var kod1 = function (w) { return w.wpis.kody[0] || '~'; };
    return out.sort(function (a, b) {
      return a.rehab - b.rehab || (kod1(a) < kod1(b) ? -1 : kod1(a) > kod1(b) ? 1 : 0) || TYPY.indexOf(a.typ) - TYPY.indexOf(b.typ);
    });
  }

  function wyniki(dane, kody, opcje) {
    kody = kody.map(kod).filter(Boolean);
    var dziecko = !!(opcje && opcje.dziecko), znalezione = {}, wynik = [], inne = [];
    kierunki(dane).forEach(function (g) {
      var wiersze = [], pacjenta = {}, bezposrednie = 0;
      g.wiersze.forEach(function (w) {
        if (w.wpis.dzieci && !dziecko) return;
        var wprost = trafione(kody, w.wpis.kody), wzm = wprost.length ? [] : trafione(kody, w.wpis.wzmianki);
        var t = wprost.length ? wprost : wzm;
        if (!t.length) return;
        t.forEach(function (k) { pacjenta[k] = 1; znalezione[k] = 1; });
        if (wprost.length) bezposrednie++;
        wiersze.push({ typ: w.typ, rehab: w.rehab, wpis: w.wpis, kody: t, wzmianka: !wprost.length });
      });
      var przeciw = g.przeciw.filter(function (e) { return trafione(kody, e.kody).length; });
      if (wiersze.length) {
        wynik.push({ nazwa: g.nazwa, uwaga: g.uwaga, kody: Object.keys(pacjenta), wiersze: wiersze, przeciw: przeciw, wprost: bezposrednie > 0 });
      } else {
        przeciw.forEach(function (e) { inne.push({ kierunek: g.nazwa, wpis: e }); });
      }
    });
    wynik.sort(function (a, b) { return b.wprost - a.wprost || b.kody.length - a.kody.length; });
    var brak = kody.filter(function (k) { return !znalezione[k]; }).map(function (k) {
      return { kod: k, pokrewne: POKREWNE[k.split('.')[0]] || [] };
    });
    return { kierunki: wynik, brak: brak, inne: inne };
  }

  /* § 5: to, co widać po samych kodach */
  function ogolne(kody) {
    var ma = function (re) { return kody.some(function (k) { return re.test(k); }); };
    return { nowotwor: ma(/^C/), ciaza: ma(/^O/) };
  }

  /* „MM.RRRR” końca ostatniego leczenia -> najwcześniejszy i zalecany termin (dorośli) */
  function terminy(s) {
    var m = String(s || '').trim().match(/^(\d{1,2})[.\/-](\d{4})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) return null;
    var za = function (n) {
      var i = +m[2] * 12 + (+m[1] - 1) + n;
      return ('0' + (i % 12 + 1)).slice(-2) + '.' + Math.floor(i / 12);
    };
    return { od: za(12), zalecane: za(18) };
  }

  return { kod: kod, kierunki: kierunki, wyniki: wyniki, ogolne: ogolne, terminy: terminy, scal: scal, TYPY: TYPY };
}));
