(function () {
  var t = document.body.getAttribute('data-token'), kind = document.body.getAttribute('data-kind'), out = document.getElementById('out');
  function go(decision) {
    var note = document.getElementById('note').value;
    if (decision === 'changes' && kind !== 'boost' && !note.trim()) { out.className = 'note warn'; out.textContent = 'Tell the executive what to change.'; return; }
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (b) { b.disabled = true; });
    fetch('/api/social/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: t, decision: decision, note: note }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || j.error || 'Something went wrong.'); out.className = 'note ok'; out.textContent = j.message ? j.message : decision === 'approve' ? (j.when ? 'Approved. It will post itself at ' + j.when + ' (Ottawa time).' : 'Approved. You get one email per boost once its post is live.') : 'Sent back with your note.'; document.getElementById('acts').style.display = 'none'; }); })
      .catch(function (x) { out.className = 'note err'; out.textContent = x.message; Array.prototype.forEach.call(document.querySelectorAll('button'), function (b) { b.disabled = false; }); });
  }
  document.getElementById('ok').addEventListener('click', function () { go('approve'); });
  document.getElementById('ch').addEventListener('click', function () { go('changes'); });
})();
