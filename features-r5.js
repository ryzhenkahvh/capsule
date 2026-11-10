// Round 5: editorial arrow draw setup. The hero marquee is built in app.js (single implementation).
(function () {
  function setup() {
    var arrow = document.querySelector('.editorial-arrow path');
    if (arrow) arrow.setAttribute('pathLength', '1');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
