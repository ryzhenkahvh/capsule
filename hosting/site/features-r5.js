// Round 5: editorial arrow draw setup. The hero marquee is built in app.js (single implementation).
(function () {
  function setup() {
    var arrow = document.querySelector('.editorial-arrow path');
    if (arrow) arrow.setAttribute('pathLength', '1');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();

// Intro: loading.mp4 plays on every page load, then fades out to reveal the site.
(function () {
  var done = false;
  function hide(overlay) {
    if (done) return; done = true;
    overlay.classList.add('is-leaving');
    setTimeout(function () { overlay.remove(); document.documentElement.classList.remove('intro-on'); }, 600);
  }
  function start() {
    var overlay = document.createElement('div');
    overlay.className = 'intro-overlay';
    overlay.setAttribute('role', 'presentation');
    // Ambient "ambilight" backlight: a blurred, cover-fit copy of the video fills the whole
    // screen behind the sharp video, so the letterbox bars glow with the video's colours.
    var glow = document.createElement('video');
    glow.className = 'intro-video-glow';
    glow.src = '/loading.mp4';
    glow.muted = true; glow.autoplay = true; glow.loop = true; glow.playsInline = true;
    glow.setAttribute('playsinline', ''); glow.setAttribute('muted', ''); glow.setAttribute('aria-hidden', 'true');
    var video = document.createElement('video');
    video.className = 'intro-video-main';
    video.src = '/loading.mp4';
    video.muted = true; video.autoplay = true; video.playsInline = true;
    video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    video.addEventListener('ended', function () { hide(overlay); });
    video.addEventListener('error', function () { hide(overlay); });
    overlay.appendChild(glow);
    overlay.appendChild(video);
    document.documentElement.classList.add('intro-on');
    document.body.appendChild(overlay);
    var pg = glow.play(); if (pg && pg.catch) pg.catch(function () {});
    var p = video.play(); if (p && p.catch) p.catch(function () { hide(overlay); });
    // Safety: never block the page for more than 8 seconds.
    setTimeout(function () { hide(overlay); }, 8000);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
