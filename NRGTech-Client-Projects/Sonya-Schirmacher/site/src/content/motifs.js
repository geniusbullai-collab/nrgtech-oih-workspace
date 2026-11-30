// Animated community graphics (2026-10-20), after the OIH Community Hub mosaics: one real, local
// landmark per community, line art, ONE slow motion that rests between loops. Restyled for Sonya's
// Airbnb-style kit: navy line art on a soft tint, her red on the moving element only.
// Pure inline SVG + CSS (no images); every class is prefixed `mo-` so they can share a page.

const N = "#283048", R = "#E00828", W = "#8FB0D4"; // navy, red, water
export const MOTIF_TINT = {
  stittsville: "#FDECEE", kanata: "#ECEEF5", nepean: "#E8F0F7", "downtown-ottawa": "#F4F1EA",
  arnprior: "#FDECEE", pakenham: "#E8F0F7", "constance-bay": "#FFF1E8", "white-lake": "#E8F0F7",
};

const svg = (slug, body, clip = false) =>
  `<svg class="mo-svg${clip ? " mo-clip" : ""}" viewBox="0 0 200 140" role="img" aria-hidden="true" focusable="false">${body}</svg>`;

export const MOTIFS = {
  // Main Street storefronts + the Trans Canada Trail on the old rail line; a cyclist rides through.
  stittsville: svg("stittsville", `
    <g class="mo-line">
      <path d="M26 96V54h46v42M26 54l-2-6h50l-2 6"/><path d="M30 66h38"/><rect x="34" y="72" width="12" height="14" rx="1"/><path d="M54 96V76h10v20"/>
      <path d="M72 96V44l20-12 20 12v52"/><rect x="82" y="58" width="9" height="10" rx="1"/><rect x="95" y="58" width="9" height="10" rx="1"/><path d="M86 96V78h12v18"/>
      <path d="M140 96V78"/><path d="M140 80c-14 0-16-20-4-24 2-10 14-10 16 0 12 4 10 24-4 24"/>
      <path d="M12 96h176"/><path d="M172 116v-18M166 98h12v-7h-12z"/>
    </g>
    <path class="mo-awning" d="M28 66l4-6h34l4 6M74 52h36" />
    <path class="mo-trail" d="M8 116h184"/>
    <g class="mo-st-bike">
      <g class="mo-wheel"><circle cx="-9" cy="0" r="6"/><path d="M-9-6v12M-15 0h12"/></g>
      <g class="mo-wheel"><circle cx="9" cy="0" r="6"/><path d="M9-6v12M3 0h12"/></g>
      <path class="mo-red" d="M-9 0l6-10h11l1 10M-3-10l-2-4M7-12l-3 2M1-12l5-8"/><circle class="mo-red-fill" cx="7" cy="-23" r="3"/>
    </g>`),

  // Kanata North tech park: the office lights come on one by one, hold, go dark. A house beside it.
  kanata: svg("kanata", `
    <g class="mo-line">
      <path d="M22 70l24-22 24 22"/><path d="M28 66v30h36V66"/><path d="M40 96V80h10v16"/><rect x="54" y="74" width="6" height="6"/>
      <rect x="92" y="22" width="76" height="74" rx="2"/><path d="M92 34h76"/>
      <path d="M180 96V82"/><path d="M180 84l-8 0 8-16 8 16zM180 72l-6 0 6-12 6 12z"/>
      <path d="M12 96h182"/>
    </g>
    ${[...Array(15)].map((_, i) => { const c = i % 5, r = Math.floor(i / 5); return `<rect class="mo-k-win" x="${100 + c * 13}" y="${44 + r * 16}" width="9" height="8" rx="1" style="animation-delay:${[0, 6, 2, 9, 4, 11, 1, 7, 13, 3, 10, 5, 12, 8, 14][i] * 0.22}s"/>`; }).join("")}`),

  // Nepean Sailing Club on the Ottawa River: a sailboat rocks gently while the water moves by.
  nepean: svg("nepean", `
    <path class="mo-faint" d="M0 76c30-8 50-6 80-2s60 6 120-4"/>
    <g class="mo-ne-boat">
      <path class="mo-line" d="M68 92h64l-10 12H78z"/><path class="mo-line" d="M100 92V28"/>
      <path class="mo-sail" d="M102 32l0 56h34z"/><path class="mo-line" d="M98 40v48H72z"/>
    </g>
    <g class="mo-water mo-flow"><path d="M-40 110c10-4 20-4 30 0s20 4 30 0 20-4 30 0 20 4 30 0 20-4 30 0 20 4 30 0 20-4 30 0 20 4 30 0"/>
    <path d="M-60 122c10-4 20-4 30 0s20 4 30 0 20-4 30 0 20 4 30 0 20-4 30 0 20 4 30 0 20-4 30 0 20 4 30 0"/></g>`, true),

  // Peace Tower and the Rideau Canal Skateway: a skater glides along the ice.
  "downtown-ottawa": svg("downtown-ottawa", `
    <path class="mo-copper" d="M86 40l14-26 14 26zM50 70l6-10 6 10zM138 70l6-10 6 10z"/>
    <g class="mo-line">
      <path d="M100 14V6"/><path d="M86 40l14-26 14 26"/><rect x="88" y="40" width="24" height="58"/><circle cx="100" cy="54" r="6"/><path d="M100 54v-3M100 54h3"/>
      <path d="M94 98V82h12v16"/><path d="M44 98V70h44M112 70h44v28"/><path d="M50 70l6-10 6 10M138 70l6-10 6 10"/>
      <path d="M58 80v8M70 80v8M130 80v8M142 80v8"/><path d="M10 98h180"/>
    </g>
    <path class="mo-ice" d="M0 106h200v20H0z"/><path class="mo-water" d="M0 106h200M0 126h200"/>
    <g class="mo-dt-skater">
      <circle class="mo-red-fill" cx="3" cy="-20" r="3"/>
      <path class="mo-red" d="M2-16l-4 10 8 6M-2-6l-8 6M0-13l8 3M0-13l-8 1"/><path class="mo-red" d="M-14 1h8M3 1h9"/>
    </g>`, true),

  // Arnprior's historic stone clock tower on John Street: the minute hand sweeps an hour, rests.
  arnprior: svg("arnprior", `
    <g class="mo-line">
      <path d="M84 30l16-20 16 20"/><rect x="86" y="30" width="28" height="38"/><circle cx="100" cy="46" r="9"/>
      <path d="M100 46l-4 3"/>
      <rect x="54" y="68" width="92" height="30"/><path d="M50 68h100"/>
      <path d="M64 98V84a5 5 0 0 1 10 0v14M80 98V84a5 5 0 0 1 10 0v14M110 98V84a5 5 0 0 1 10 0v14M126 98V84a5 5 0 0 1 10 0v14"/>
      <path d="M95 98V86h10v12"/><path d="M14 98h172"/>
    </g>
    <path class="mo-water" d="M14 112c14-4 28-4 42 0s28 4 42 0 28-4 42 0 28 4 42 0M30 122c14-4 28-4 42 0s28 4 42 0 28-4 42 0"/>
    <path class="mo-ar-hand" d="M100 46v-7"/><circle class="mo-red-fill" cx="100" cy="46" r="1.6"/>`),

  // Pakenham's five-span stone bridge over the Mississippi River: the water flows under the arches.
  pakenham: svg("pakenham", `
    <g class="mo-line">
      <path d="M12 60H188V96H182V84A14 12 0 0 0 154 84V96H148V84A14 12 0 0 0 120 84V96H114V84A14 12 0 0 0 86 84V96H80V84A14 12 0 0 0 52 84V96H46V84A14 12 0 0 0 18 84V96H12Z"/>
      <path d="M12 54h176M12 54v6M188 54v6"/>
      <path d="M26 66h8M60 70h8M96 66h8M128 70h8M162 66h8"/>
    </g>
    <g class="mo-water mo-flow mo-flow-fast"><path d="M-40 104c10-3 20-3 30 0s20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0"/>
    <path class="mo-current" d="M-60 116c10-3 20-3 30 0s20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0"/>
    <path d="M-50 128c10-3 20-3 30 0s20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0 20-3 30 0 20 3 30 0"/></g>`, true),

  // Constance Bay's sandy beach on the Ottawa River: the sun sets into the water, rests, rises.
  "constance-bay": svg("constance-bay", `
    <defs><clipPath id="mo-cb-sky"><rect x="0" y="0" width="200" height="86"/></clipPath></defs>
    <g clip-path="url(#mo-cb-sky)"><circle class="mo-cb-sun" cx="118" cy="60" r="16"/></g>
    <g class="mo-line">
      <path d="M150 86l8-18 8 18M162 86l8-24 8 24M174 86l7-14 7 14"/>
      <path d="M0 86h200"/><path d="M0 118c40-10 90-14 200-8"/>
    </g>
    <path class="mo-cb-glow" d="M104 94h28M108 100h20M112 106h12"/>
    <path class="mo-sand" d="M0 118c40-10 90-14 200-8V140H0z"/>
    <g class="mo-line"><path d="M44 128V100"/><path d="M24 101c4-13 36-13 40 0z"/></g>`, true),

  // White Lake cottage country: a canoe paddles across toward the dock, then slips away again.
  "white-lake": svg("white-lake", `
    <g class="mo-line">
      <path d="M18 84l22-34 22 34"/><path d="M24 84V96h32V84"/><path d="M36 96V84h8v12"/><path d="M34 70h12"/>
      <path d="M56 98h34M62 98v8M84 98v8"/>
      <path d="M170 98l-10 0 10-22 10 22zM186 98l-8 0 8-16 8 16z"/>
      <path d="M8 98h48M90 98h104"/>
    </g>
    <path class="mo-water" d="M0 112c12-3 24-3 36 0s24 3 36 0M120 118c12-3 24-3 36 0s24 3 36 0M40 128c12-3 24-3 36 0s24 3 36 0"/>
    <g class="mo-wl-canoe">
      <path class="mo-red-fill" d="M-18 0h36c-4 6-10 8-18 8s-14-2-18-8z"/>
      <circle class="mo-line-fill" cx="2" cy="-12" r="3"/><path class="mo-line" d="M2-9v8"/>
      <path class="mo-wl-paddle mo-line" d="M2-6l10 12"/>
    </g>`, true),
};

export const MOTIF_CSS = `
.mo{position:relative;width:100%;height:100%;display:grid;place-items:center;overflow:hidden}
.mo-svg{width:86%;height:auto;overflow:visible}.mo-svg.mo-clip{overflow:hidden}
.mo-line{fill:none;stroke:${N};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.mo-line-fill{fill:${N}}.mo-faint{fill:none;stroke:${N};stroke-width:1.6;stroke-linecap:round;opacity:.25}
.mo-red{fill:none;stroke:${R};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.mo-red-fill{fill:${R}}
.mo-water{fill:none;stroke:${W};stroke-width:2;stroke-linecap:round}.mo-ice{fill:#fff;opacity:.7}
.mo-copper{fill:#9CC3B4;opacity:.75}.mo-sand{fill:#F3DDBF;opacity:.7}.mo-awning{fill:none;stroke:${R};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.mo-trail{fill:none;stroke:${N};stroke-width:2;stroke-dasharray:2 5;stroke-linecap:round;opacity:.45}
.mo-sail{fill:${R};opacity:.9}
/* Stittsville: the cyclist rides through, then the trail is quiet for a beat */
.mo-st-bike{transform:translate(-30px,108px);animation:moStBike 9s linear infinite}
.mo-st-bike .mo-wheel{fill:none;stroke:${N};stroke-width:1.8;transform-box:fill-box;transform-origin:center;animation:moSpin .9s linear infinite}
@keyframes moStBike{0%{transform:translate(-30px,108px)}70%,100%{transform:translate(230px,108px)}}
@keyframes moSpin{to{transform:rotate(360deg)}}
/* Kanata: office lights come on one by one, hold, go dark together */
.mo-k-win{fill:#fff;stroke:${N};stroke-width:1.2;animation:moKWin 8s ease-in-out infinite}
@keyframes moKWin{0%,8%{fill:#fff}14%,78%{fill:${R}}86%,100%{fill:#fff}}
.mo-k-win{animation-name:moKWin}
/* Nepean: the boat rocks, the river moves */
.mo-ne-boat{transform-box:fill-box;transform-origin:50% 100%;animation:moRock 5s ease-in-out infinite}
@keyframes moRock{0%,100%{transform:rotate(-3deg) translateY(0)}50%{transform:rotate(3deg) translateY(2px)}}
.mo-flow{animation:moFlow 6s linear infinite}.mo-flow-fast{animation-duration:3.5s}.mo-current{stroke:${R};opacity:.55}
@keyframes moFlow{to{transform:translateX(60px)}}
/* Downtown: a skater glides along the canal, rests off-stage */
.mo-dt-skater{transform:translate(-20px,118px);animation:moSkate 8s cubic-bezier(.35,.1,.4,1) infinite}
@keyframes moSkate{0%{transform:translate(-20px,118px)}62%,100%{transform:translate(222px,118px)}}
/* Arnprior: the minute hand sweeps once round the clock, then rests */
.mo-ar-hand{fill:none;stroke:${R};stroke-width:2;stroke-linecap:round;transform-origin:100px 46px;animation:moHand 7s cubic-bezier(.55,0,.35,1) infinite}
@keyframes moHand{0%{transform:rotate(0)}70%,100%{transform:rotate(360deg)}}
/* Constance Bay: the sun sinks into the river, holds, comes back up */
.mo-cb-sun{fill:${R};opacity:.9;animation:moSun 10s ease-in-out infinite}
@keyframes moSun{0%,12%{transform:translateY(0)}48%,62%{transform:translateY(34px)}98%,100%{transform:translateY(0)}}
.mo-cb-glow{fill:none;stroke:${R};stroke-width:2;stroke-linecap:round;opacity:.45;animation:moGlow 10s ease-in-out infinite}
@keyframes moGlow{0%,12%{opacity:.45}48%,62%{opacity:.1}98%,100%{opacity:.45}}
/* White Lake: the canoe paddles in toward the dock, then slips away again */
.mo-wl-canoe{transform:translate(220px,121px);animation:moCanoe 11s ease-in-out infinite}
@keyframes moCanoe{0%{transform:translate(220px,121px)}45%,60%{transform:translate(120px,121px)}100%{transform:translate(-30px,121px)}}
.mo-wl-paddle{transform-origin:2px -6px;animation:moPaddle 1.4s ease-in-out infinite}
@keyframes moPaddle{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(18deg)}}
@media(prefers-reduced-motion:reduce){.mo *{animation:none!important}
 .mo-st-bike{transform:translate(150px,108px)}.mo-dt-skater{transform:translate(150px,118px)}.mo-wl-canoe{transform:translate(120px,121px)}.mo-k-win:nth-child(3n){fill:${R}}}
`;
