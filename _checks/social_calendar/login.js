(function () {
  var f = document.getElementById('lf'), e = document.getElementById('err'), b = document.getElementById('go');
  f.addEventListener('submit', function (ev) {
    ev.preventDefault(); e.textContent = ''; b.disabled = true;
    fetch('/api/social/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: document.getElementById('pw').value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || 'Could not sign in.'); location.reload(); }); })
      .catch(function (x) { e.textContent = x.message; b.disabled = false; });
  });
})();
