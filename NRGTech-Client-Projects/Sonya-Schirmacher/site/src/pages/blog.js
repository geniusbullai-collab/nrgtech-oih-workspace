// Public blog pages: index with categories, post page with likes and comments.
import { SITE } from "../config.js";
import { page, esc } from "../layout.js";
import { ctaBand } from "./components.js";

const A = SITE.agent;
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Toronto" }) : "");

export const postCard = (p) => `<a class="post-card${p.cover ? " has-cover" : ""}" href="/blog/${esc(p.slug)}">
  ${p.cover ? `<img class="post-cover" src="${esc(p.cover)}" alt="" loading="lazy" width="400" height="225">` : ""}
  <span class="date">${p.category ? `<b>${esc(p.category)}</b> · ` : ""}${fmtDate(p.published_at)}</span>
  <h3>${esc(p.title)}</h3><p class="meta">${esc(p.excerpt || "")}</p></a>`;

export function latestPostsSection(posts) {
  if (!posts.length) return "";
  return `<section class="section-soft"><div class="wrap">
  <div class="section-head"><div><div class="eyebrow">Market insights</div><h2>From the blog</h2></div><a class="btn btn-ghost btn-sm" href="/blog">All articles</a></div>
  <div class="three">${posts.slice(0, 3).map(postCard).join("")}</div>
</div></section>`;
}

export function blogIndex(posts, cats, category) {
  const chip = (label, href, on) => `<a class="chip${on ? " chip-on" : ""}" href="${href}">${esc(label)}</a>`;
  const body = `<section class="page-head"><div class="wrap"><div class="eyebrow">Market insights</div><h1>Ottawa real estate, explained</h1>
  <p class="lead">Practical guides and local insight for Ottawa buyers, sellers and investors.</p>
  ${cats.length > 1 ? `<div class="chips" style="margin-top:20px">${chip("All", "/blog", !category)}${cats.map((c) => chip(c, "/blog?category=" + encodeURIComponent(c), c === category)).join("")}</div>` : ""}
  </div></section>
  <section style="padding-top:0"><div class="wrap">${posts.length ? `<div class="three">${posts.map(postCard).join("")}</div>` : `<p>No articles here yet. Check back soon.</p>`}</div></section>${ctaBand()}`;
  return page({ title: category ? `${category} | Market Insights` : "Market Insights", description: "Practical guides and local insight for Ottawa home buyers, sellers and investors.", path: "/blog", body, noindex: !!category });
}

const commentHtml = (c) => `<div class="comment" id="c${c.id}">
  <div class="comment-head"><strong>${esc(c.name)}</strong> <span class="meta">${fmtDate(c.created_at)}</span></div>
  <p>${esc(c.body).replace(/\n/g, "<br>")}</p>
  ${c.reply_body ? `<div class="reply"><div class="comment-head"><strong>${esc(A.name)}</strong> <span class="reply-tag">Author</span> <span class="meta">${fmtDate(c.replied_at)}</span></div><p>${esc(c.reply_body).replace(/\n/g, "<br>")}</p></div>` : ""}
</div>`;

export function postPage(p, comments) {
  const body = `<article><section class="page-head"><div class="wrap prose">
    <p class="meta"><a href="/blog">← Market insights</a> · ${p.category ? `${esc(p.category)} · ` : ""}${fmtDate(p.published_at)}</p>
    <h1>${esc(p.title)}</h1>${p.excerpt ? `<p class="lead">${esc(p.excerpt)}</p>` : ""}</div></section>
    <section style="padding-top:0"><div class="wrap prose">
    ${p.cover ? `<img class="post-hero" src="${esc(p.cover)}" alt="" width="740" height="416">` : ""}
    ${p.body}
    <p class="meta" style="margin-top:32px">Written by ${esc(A.registeredName)}, ${esc(A.title)}, ${esc(SITE.brokerage.name)}. General information only, not legal, tax or financial advice. Confirm details for your own situation.</p>
    <p><button type="button" class="like-btn" id="likeBtn" aria-pressed="false"><span class="heart" aria-hidden="true">♥</span> <span id="likeLabel">Helpful</span> <span id="likeCount">${p.likes || 0}</span></button></p>
    </div></section></article>

<section class="section-soft" id="comments"><div class="wrap prose">
  <h2><span id="commentCount">${comments.length}</span> comment<span id="commentPlural">${comments.length === 1 ? "" : "s"}</span></h2>
  <div id="commentList">${comments.map(commentHtml).join("")}</div>
  <h3 style="margin-top:32px">Leave a comment</h3>
  <form class="form" id="commentForm" style="max-width:none">
    <label>Name<input name="name" required maxlength="60" autocomplete="name"></label>
    <label>Email (optional, never shown)<input name="email" type="email" maxlength="200" autocomplete="email" placeholder="So ${esc(A.firstName)} can reply to you"></label>
    <label>Comment<textarea name="text" required maxlength="1000"></textarea></label>
    <label class="hp" aria-hidden="true">Leave empty<input name="hp" tabindex="-1" autocomplete="off"></label>
    ${globalThis.__TURNSTILE_SITEKEY ? `<div class="cf-turnstile" data-sitekey="${esc(globalThis.__TURNSTILE_SITEKEY)}"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ""}
    <button class="btn" type="submit">Post comment</button>
    <div class="form-msg" role="status" hidden></div>
  </form>
</div></section>
${ctaBand()}
<script>
(function(){
  var slug=${JSON.stringify(p.slug)}, key='liked:'+slug;
  var btn=document.getElementById('likeBtn'), cnt=document.getElementById('likeCount'), liked=false;
  try{liked=localStorage.getItem(key)==='1';}catch(e){}
  function paint(){btn.setAttribute('aria-pressed',String(liked));btn.classList.toggle('liked',liked);}
  paint();
  btn.addEventListener('click',function(){
    liked=!liked;paint();try{liked?localStorage.setItem(key,'1'):localStorage.removeItem(key);}catch(e){}
    fetch('/blog/api/like',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:slug,delta:liked?1:-1})})
      .then(function(r){return r.json();}).then(function(j){if(typeof j.likes==='number')cnt.textContent=j.likes;}).catch(function(){});
  });
  var f=document.getElementById('commentForm'), msg=f.querySelector('.form-msg'), list=document.getElementById('commentList');
  function say(ok,t){msg.hidden=false;msg.className='form-msg '+(ok?'ok':'err');msg.textContent=t;}
  f.addEventListener('submit',function(e){
    e.preventDefault();var b=f.querySelector('button');b.disabled=true;msg.hidden=true;
    var el=f.elements,d={slug:slug,name:el['name'].value,email:el['email'].value,text:el['text'].value,hp:el['hp'].value,ts:(el['cf-turnstile-response']||{}).value||''};
    fetch('/blog/api/comment',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)})
      .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j};});})
      .then(function(x){
        if(!x.ok){say(false,x.j.error||'Could not post your comment.');return;}
        var c=document.createElement('div');c.className='comment';
        var h=document.createElement('div');h.className='comment-head';var s=document.createElement('strong');s.textContent=x.j.comment.name;h.appendChild(s);
        var m=document.createElement('span');m.className='meta';m.textContent=' Just now';h.appendChild(m);
        var p=document.createElement('p');p.textContent=x.j.comment.body;p.style.whiteSpace='pre-wrap';c.appendChild(h);c.appendChild(p);list.appendChild(c);
        var n=list.children.length;document.getElementById('commentCount').textContent=n;document.getElementById('commentPlural').textContent=n===1?'':'s';
        f.reset();if(window.turnstile)try{turnstile.reset();}catch(e){}say(true,'Thanks! Your comment is posted.');
      })
      .catch(function(){say(false,'Could not post your comment. Please check your connection and try again.');})
      .finally(function(){b.disabled=false;});
  });
})();
</script>`;
  return page({
    title: p.title, description: p.excerpt || p.title, path: `/blog/${p.slug}`, body,
    head: p.cover ? `<meta property="og:image" content="${esc(p.cover.startsWith("/") ? (globalThis.__SITE_URL || "") + p.cover : p.cover)}">` : "",
    schema: [{ "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.published_at, dateModified: p.updated_at, image: p.cover || undefined,
      author: { "@type": "Person", name: A.registeredName, alternateName: A.name }, commentCount: comments.length }],
  });
}
