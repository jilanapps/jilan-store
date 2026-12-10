/* ==========================================================
   Unified — site scripts (no libraries).
   WA = WhatsApp number in international format, digits only.
   ========================================================== */
(function () {
  var WA = '923007955183'; // Unified WhatsApp
  var $ = function (s) { return document.querySelector(s); };
  function wa(text) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text); }

  document.getElementById('yr').textContent = new Date().getFullYear();

  // header shadow
  var header = $('.header');
  var bar = document.getElementById('progress');
  function onScroll() {
    header.classList.toggle('scrolled', window.scrollY > 10);
    // scroll progress
    if (bar) { var h = document.documentElement.scrollHeight - innerHeight; bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%'; }
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // mobile menu
  var burger = $('#burger'), links = $('#links');
  burger.addEventListener('click', function () { burger.classList.toggle('on'); links.classList.toggle('open'); });
  links.addEventListener('click', function (e) { if (e.target.tagName === 'A') { burger.classList.remove('on'); links.classList.remove('open'); } });

  // reveal on scroll
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var el = en.target, sib = Array.prototype.indexOf.call(el.parentNode.children, el);
          el.style.transitionDelay = Math.min(sib, 5) * 70 + 'ms';
          el.classList.add('in'); io.unobserve(el);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('in'); });

  // counters
  function count(el) {
    var end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = null, dur = 1400;
    function step(t) {
      if (!t0) t0 = t; var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e) + suf; if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var nums = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { count(x.target); co.unobserve(x.target); } }); }, { threshold: 0.5 });
    nums.forEach(function (n) { co.observe(n); });
  } else nums.forEach(count);

  // active nav link while scrolling
  var navLinks = document.querySelectorAll('.links a[href^="#"]');
  if ('IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (x.isIntersecting) navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + x.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navLinks.forEach(function (a) { var t = document.querySelector(a.getAttribute('href')); if (t) so.observe(t); });
  }

  // FAQ: one open at a time
  document.querySelectorAll('.faq details').forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open) document.querySelectorAll('.faq details').forEach(function (o) { if (o !== d) o.open = false; }); });
  });

  // pricing buttons preselect message
  document.querySelectorAll('[data-plan]').forEach(function (b) {
    b.addEventListener('click', function () { $('#fMsg').value = 'I am interested in the ' + b.dataset.plan + ' package.'; });
  });

  // contact form -> WhatsApp
  $('#send').addEventListener('click', function () {
    var name = $('#fName').value.trim(), biz = $('#fBiz').value.trim();
    if (!name) { $('#fName').focus(); $('#fName').style.borderColor = '#ef4444'; return; }
    var msg = 'Hello Unified!\nName: ' + name + (biz ? '\nBusiness: ' + biz : '') +
      '\nService: ' + $('#fSvc').value + ($('#fMsg').value.trim() ? '\nMessage: ' + $('#fMsg').value.trim() : '');
    window.open(wa(msg), '_blank');
  });
  $('#waFloat').href = wa('Hello Unified, I want a free consultation.');
  $('#waFloat').target = '_blank';
})();
