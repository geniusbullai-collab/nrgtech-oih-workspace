// Phases E/F preview add-on: ?open=drawer opens the phone drawer (the grouped sidebar). Preview only.
(function () {
  if (new URLSearchParams(location.search).get('open') !== 'drawer') return;
  window.addEventListener('load', function () { setTimeout(function () { var b = document.getElementById('m-menu-btn'); if (b) b.click(); }, 1500); });
})();
