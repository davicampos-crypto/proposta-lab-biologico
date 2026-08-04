/* Animação de background do hero — canvas 2D, sem dependências.
   Respeita prefers-reduced-motion, pausa fora da viewport e em aba oculta. */
(function () {
  'use strict';

  /* Em apps React/Next, inserir o canvas antes da hidratação causa mismatch e o
     React descarta o nó. Espera a hidratação terminar antes de montar. */
  function ready(cb) {
    var done = false;
    function go() { if (done) return; done = true; cb(); }
    var isReactApp = !!(self.__next_f || document.querySelector('script[src*="/_next/"]'));
    if (!isReactApp) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
      else go();
      return;
    }
    var tries = 0;
    (function poll() {
      var host = document.querySelector('main') || document.body;
      var hydrated = host && Object.keys(host).some(function (k) { return k.indexOf('__react') === 0; });
      if (hydrated) { setTimeout(go, 60); return; }
      if (++tries > 120) return go();
      setTimeout(poll, 50);
    })();
  }

  function boot() {
  var HERO = document.querySelector('.hero');
  if (!HERO || HERO.querySelector('canvas[data-hero-anim]')) return;
  var ctxTest = document.createElement('canvas').getContext && true;
  if (!ctxTest) return;

  var kids = Array.prototype.slice.call(HERO.children);
  if (getComputedStyle(HERO).position === 'static') HERO.style.position = 'relative';
  kids.forEach(function (el) {
    var p = getComputedStyle(el).position;
    if (p === 'absolute' || p === 'fixed') return;
    if (p === 'static') el.style.position = 'relative';
    if (getComputedStyle(el).zIndex === 'auto') el.style.zIndex = '2';
  });

  var cv = document.createElement('canvas');
  cv.setAttribute('data-hero-anim', '');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;z-index:0;pointer-events:none';
  HERO.insertBefore(cv, HERO.firstChild);

  var ctx = cv.getContext('2d');
  if (!ctx) { cv.parentNode.removeChild(cv); return; }

  var w = 1, h = 1, dpr = 1, T = 0, raf = 0, visible = true;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = HERO.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    setup();
  }

  /* ---- animação ---- */

  var cells = [], RED = '186,27,43', TEAL = '0,148,144';

  function setup() {
    cells = [];
    var n = Math.min(46, Math.max(14, Math.round(w * h / 26000)));
    for (var i = 0; i < n; i++) {
      cells.push({
        x: rnd(-.1 * w, w * 1.1), y: rnd(0, h), r: rnd(9, 26),
        vx: rnd(10, 34), vy: rnd(-5, 5), rot: rnd(0, 6.28), spin: rnd(-.5, .5),
        sq: rnd(.42, .95), teal: Math.random() < .18
      });
    }
  }

  function frame(dt) {
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt + Math.sin(T * .6 + i) * 4 * dt;
      c.rot += c.spin * dt;
      if (c.x - c.r > w + 20) { c.x = -c.r - 20; c.y = rnd(0, h); }
      var col = c.teal ? TEAL : RED;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, c.sq);
      /* corpo */
      var g = ctx.createRadialGradient(0, 0, c.r * .1, 0, 0, c.r);
      g.addColorStop(0, 'rgba(' + col + ',.02)');
      g.addColorStop(.55, 'rgba(' + col + ',.13)');
      g.addColorStop(1, 'rgba(' + col + ',.05)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(' + col + ',.20)';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 6.2832); ctx.stroke();
      /* concavidade central */
      ctx.strokeStyle = 'rgba(' + col + ',.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, c.r * .46, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
  }

  /* ---- /animação ---- */

  var last = 0;
  function loop(ts) {
    /* se o React re-renderizou o hero e descartou este canvas, encerra o laço */
    if (!cv.isConnected) { stop(); return; }
    raf = requestAnimationFrame(loop);
    var dt = ts - last;
    if (!last || dt > 100) dt = 16;
    last = ts;
    T += dt / 1000;
    ctx.clearRect(0, 0, w, h);
    frame(dt / 1000);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  try { resize(); } catch (e) { cv.parentNode.removeChild(cv); return; }

  if (window.ResizeObserver) { new ResizeObserver(function () { resize(); }).observe(HERO); }
  else { window.addEventListener('resize', resize); }

  if (reduce) {
    ctx.clearRect(0, 0, w, h);
    try { frame(0); } catch (e) {}
    return;
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !document.hidden) start(); else stop();
    }, { threshold: 0 }).observe(HERO);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else if (visible) start();
  });
  start();
  }

  /* Remonta se o canvas for descartado por um re-render do React. */
  ready(function () {
    boot();
    var checks = 0;
    var iv = setInterval(function () {
      if (++checks > 30) { clearInterval(iv); return; }
      if (!document.querySelector('.hero canvas[data-hero-anim]')) boot();
    }, 500);
  });
})();
