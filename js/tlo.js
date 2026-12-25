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
  function play() { if (!still) v.play().catch(function () {}); }
  v.addEventListener('loadeddata', function () { v.classList.add('widac'); play(); });
  /* wygaszenie, potem następny film */
  v.addEventListener('ended', function () {
    v.classList.remove('widac');
    setTimeout(function () { i = (i + 1) % clips.length; load(); }, 800);
  });
  /* filmy są pobierane tylko tam, gdzie je widać: strona startowa na szerokim ekranie */
  var wide = window.matchMedia('(min-width: 861px)');
  function put() {
    if (!wide.matches || !document.body.classList.contains('route-home')) { v.pause(); return; }
    if (!v.getAttribute('src')) load();
    if (v.parentNode !== view) { view.appendChild(v); view.appendChild(wzor); }
    play();
  }
  wide.addEventListener('change', put);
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
