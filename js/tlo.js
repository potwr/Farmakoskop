/* #view jest przerysowywany przez app.js, więc tło trzeba wstawiać po każdym renderze */
(function () {
  var view = document.getElementById('view');
  var clips = ['witaminy', 'maska', 'kroplowka', 'blistry', 'kapsulki', 'organizer', 'cukrzyca', 'wizyta', 'otoskop'];
  var i = Math.floor(Math.random() * clips.length);
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var v = document.createElement('video');
  v.className = 'tlo-wideo';
  v.muted = v.playsInline = true;
  v.setAttribute('aria-hidden', 'true');
  var wzor = document.createElement('div');
  wzor.className = 'tlo-wzor';
  wzor.setAttribute('aria-hidden', 'true');
  function load() { v.dataset.clip = clips[i]; v.src = 'img/tlo-' + clips[i] + '.mp4'; }
  /* pauza i wyłączenie filmu, pamiętane między wizytami */
  var PAUZA = 'farmakologia.tlo-pauza', BEZ = 'farmakologia.tlo-wylaczone';
  function read(k) { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }
  function save(k, on) { try { localStorage.setItem(k, on ? '1' : '0'); } catch (e) {} }
  var paused = read(PAUZA), off = read(BEZ);
  var ster = document.createElement('div');
  ster.className = 'tlo-ster';
  function button(onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.addEventListener('click', onClick);
    ster.appendChild(b);
    return b;
  }
  var bPauza = button(function () {
    paused = !paused;
    save(PAUZA, paused);
    label();
    if (paused) v.pause(); else play();
  });
  var bFilm = button(function () {
    off = !off;
    save(BEZ, off);
    label();
    put();
  });
  function set(b, text, path) {
    b.title = text;
    b.setAttribute('aria-label', text);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  function label() {
    bPauza.hidden = off || still;
    set(bPauza, paused ? 'Wznów film w tle' : 'Zatrzymaj film w tle', paused ? '<path d="M8 5v14l11-7z"/>' : '<path d="M9 5v14M15 5v14"/>');
    set(bFilm, off ? 'Włącz film w tle' : 'Wyłącz film w tle', off
      ? '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l6-3v10l-6-3"/>'
      : '<path d="M6 6l12 12M18 6L6 18"/>');
  }
  label();
  function play() { if (!still && !paused) v.play().catch(function () {}); }
  v.addEventListener('loadeddata', function () { v.classList.add('widac'); play(); });
  /* wygaszenie, potem następny film */
  v.addEventListener('ended', function () {
    v.classList.remove('widac');
    setTimeout(function () { i = (i + 1) % clips.length; load(); }, 800);
  });
  /* filmy są pobierane tylko na stronie startowej */
  function put() {
    if (!document.body.classList.contains('route-home')) { v.pause(); return; }
    if (ster.parentNode !== view) view.appendChild(ster);
    /* wyłączony film nie jest pobierany ani pokazywany */
    if (off) { v.pause(); if (v.parentNode) { v.remove(); wzor.remove(); } return; }
    if (!v.getAttribute('src')) load();
    if (v.parentNode !== view) { view.appendChild(v); view.appendChild(wzor); }
    play();
  }
  /* punkt przypięcia: tam, gdzie blok stoi przed przewinięciem; wyższy niż okno najpierw się dosuwa */
  var pinned = null;
  function pin() {
    if (!pinned || !pinned.isConnected) return;
    var start = view.offsetTop + parseFloat(getComputedStyle(view).paddingTop);
    /* liczy się dół ostatniego napisu, nie pusty margines pod nim */
    var last = pinned.querySelector('.recent') || pinned.querySelector('.home-stats') || pinned;
    var needed = last.getBoundingClientRect().bottom - pinned.getBoundingClientRect().top + 12;
    pinned.style.top = Math.min(start, window.innerHeight - needed) + 'px';
  }
  var sizes = new ResizeObserver(pin);
  function watch() {
    var body = view.querySelector('.view-body');
    if (body === pinned) return;
    sizes.disconnect();
    pinned = body;
    if (body) sizes.observe(body);
  }
  window.addEventListener('resize', pin);
  new MutationObserver(watch).observe(view, { childList: true });
  watch();
  new MutationObserver(put).observe(view, { childList: true });
  put();
})();
