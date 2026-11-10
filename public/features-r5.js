// Round 5: hero marquee duplication and editorial arrow draw setup.
(function () {
  function setup() {
    var c = document.querySelector('.hero-bottom > .container');
    if (c && !c.querySelector('.marquee-track')) {
      var items = Array.prototype.slice.call(c.children);
      var track = document.createElement('div');
      track.className = 'marquee-track';
      items.forEach(function (n) { track.appendChild(n); });
      items.forEach(function (n) {
        var k = n.cloneNode(true);
        k.setAttribute('aria-hidden', 'true');
        track.appendChild(k);
      });
      c.appendChild(track);
    }
    var arrow = document.querySelector('.editorial-arrow path');
    if (arrow) arrow.setAttribute('pathLength', '1');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
