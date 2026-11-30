import { SITE } from "../config.js";
import { esc } from "../layout.js";
import { money } from "../mls.js";

export function listingCard(l) {
  const meta = [l.beds != null && `${l.beds} bed`, l.baths && `${l.baths} bath`, l.typeLabel].filter(Boolean).join(" · ");
  return `<a class="card" href="/listing/${esc(l.mlsId)}">
  <div class="card-img">${l.photo ? `<img src="${esc(l.photo)}" alt="${esc(l.address)}" loading="lazy" width="400" height="300">` : ""}</div>
  <div class="card-body">
    <div class="price">${money(l.price)}</div>
    <div class="addr">${esc(l.address)}</div>
    <div class="meta">${esc(meta)}${l.city ? ` · ${esc(l.city)}` : ""}</div>
    ${l.mlsNumber ? `<div class="mlsno">MLS® ${esc(l.mlsNumber)}</div>` : ""}
    ${l.office ? `<div class="office">Listed by ${esc(l.office)}</div>` : ""}
  </div>
</a>`;
}

const CONSENT_TEXT = `Yes, ${SITE.agent.name} may email me market updates and new listings. I can unsubscribe at any time.`;
export { CONSENT_TEXT };

// Every lead form posts to /api/lead. CASL: the inquiry itself needs no consent box (it's a
// request the visitor started); ongoing marketing does, so that's a separate, UNticked box.
// `extra` = additional labelled fields (HTML) shown before the message; `hidden` = {name: value}.
export function leadForm({ kind = "contact", listing = null, heading = "", button = "Send", messagePlaceholder = "", extra = "", hidden = {}, messageLabel = "Message" } = {}) {
  return `<form class="form lead-form" method="post" action="/api/lead">
  ${heading ? `<h3>${esc(heading)}</h3>` : ""}
  <input type="hidden" name="kind" value="${esc(kind)}">
  ${Object.entries(hidden).filter(([, v]) => v).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("")}
  ${listing ? `<input type="hidden" name="listing_id" value="${esc(listing.mlsNumber || "")}"><input type="hidden" name="listing_address" value="${esc(listing.address)}">` : ""}
  <label>Name<input name="name" required autocomplete="name" maxlength="100"></label>
  <label>Email<input name="email" type="email" required autocomplete="email" maxlength="160"></label>
  <label>Phone (optional)<input name="phone" type="tel" autocomplete="tel" maxlength="30"></label>
  ${extra}
  <label>${esc(messageLabel)}<textarea name="message" maxlength="3000" placeholder="${esc(messagePlaceholder)}"></textarea></label>
  <label class="hp" aria-hidden="true">Leave empty<input name="website" tabindex="-1" autocomplete="off"></label>
  <label class="check"><input type="checkbox" name="marketing_consent" value="1"> <span>${esc(CONSENT_TEXT)}</span></label>
  ${globalThis.__TURNSTILE_SITEKEY ? `<div class="cf-turnstile" data-sitekey="${esc(globalThis.__TURNSTILE_SITEKEY)}"></div>` : ""}
  <button class="btn" type="submit">${esc(button)}</button>
  <div class="form-msg" role="status" hidden></div>
  <p class="meta" style="font-size:.78rem;margin:0">Your details go only to ${esc(SITE.agent.name)}. See our <a href="/privacy">privacy policy</a>.</p>
</form>`;
}

// Progressive enhancement: forms work as a normal POST without JS; with JS they submit in place.
export const LEAD_FORM_JS = `<script>
if(document.querySelector('.cf-turnstile')){var t=document.createElement('script');t.src='https://challenges.cloudflare.com/turnstile/v0/api.js';t.async=true;document.head.appendChild(t);}
document.querySelectorAll('.lead-form').forEach(function(f){
  f.addEventListener('submit',function(e){
    e.preventDefault();var btn=f.querySelector('button[type=submit]'),msg=f.querySelector('.form-msg');
    btn.disabled=true;msg.hidden=true;
    fetch('/api/lead',{method:'POST',headers:{'accept':'application/json'},body:new FormData(f)})
      .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j};});})
      .then(function(x){msg.hidden=false;msg.className='form-msg '+(x.ok?'ok':'err');
        msg.textContent=x.ok?'Thanks! Your message is on its way. Expect a reply soon.':(x.j.error||'Something went wrong. Please call or email instead.');
        if(x.ok)f.reset();})
      .catch(function(){msg.hidden=false;msg.className='form-msg err';msg.textContent='Could not send. Please check your connection, or call or email instead.';})
      .finally(function(){btn.disabled=false;});
  });
});
</script>`;

export function ctaBand(title = "Thinking about your next move?", text = `Buying or selling, call or text ${SITE.agent.firstName} at ${SITE.agent.phone}, seven days a week.`) {
  return `<section><div class="wrap"><div class="cta-band">
  <div><h2>${esc(title)}</h2><p>${esc(text)}</p></div>
  <a class="btn" href="/contact">Start a conversation</a>
</div></div></section>`;
}
