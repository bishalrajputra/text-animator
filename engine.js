// Text Animator engine: turns the settings from the app into one HyperFrames page.
// The same page is used for the live preview (in the app) and for the render (MOV with alpha),
// so what you see in the preview is what you get in the file.

export const FONTS = {
  // id: [label, folder, file, has Devanagari]
  "mukta-xb": ["Mukta ExtraBold", "Nepali", "Mukta-ExtraBold.ttf", true],
  "mukta-b": ["Mukta Bold", "Nepali", "Mukta-Bold.ttf", true],
  "mukta-r": ["Mukta Regular", "Nepali", "Mukta-Regular.ttf", true],
  // Poppins: English letters only here (its Nepali digits look English), Nepali falls back to Mukta
  "poppins-xb": ["Poppins ExtraBold (English + Mukta)", "Nepali", "Poppins-ExtraBold.ttf", false],
  "poppins-b": ["Poppins Bold (English + Mukta)", "Nepali", "Poppins-Bold.ttf", false],
  "baloo2": ["Baloo 2 (round)", "Nepali", "Baloo2[wght].ttf", true],
  "noto": ["Noto Sans Devanagari", "Nepali", "NotoSansDevanagari[wdth,wght].ttf", true],
  "hind-b": ["Hind Bold", "Nepali", "Hind-Bold.ttf", true],
  "khand-b": ["Khand Bold (tall)", "Nepali", "Khand-Bold.ttf", true],
  "teko": ["Teko (condensed)", "Nepali", "Teko[wght].ttf", true],
  "laila-b": ["Laila Bold", "Nepali", "Laila-Bold.ttf", true],
  "martel-b": ["Martel Bold (serif)", "Nepali", "Martel-Bold.ttf", true],
  "yatra": ["Yatra One (festive)", "Nepali", "YatraOne-Regular.ttf", true],
  "rozha": ["Rozha One (heavy serif)", "Nepali", "RozhaOne-Regular.ttf", true],
  "kalam-b": ["Kalam Bold (handwritten)", "Nepali", "Kalam-Bold.ttf", true],
  "anton": ["Anton (English)", "English", "Anton-Regular.ttf", false],
  "bebas": ["Bebas Neue (English)", "English", "BebasNeue-Regular.ttf", false],
  "archivo": ["Archivo Black (English)", "English", "ArchivoBlack-Regular.ttf", false],
  "montserrat": ["Montserrat (English)", "English", "Montserrat[wght].ttf", false],
  "oswald": ["Oswald (English)", "English", "Oswald[wght].ttf", false],
  "inter": ["Inter (English)", "English", "Inter[opsz,wght].ttf", false],
  "playfair": ["Playfair Display (English)", "English", "PlayfairDisplay[wght].ttf", false],
  "cinzel": ["Cinzel (English, epic)", "English", "Cinzel[wght].ttf", false],
};
export const FALLBACK_FONT = "mukta-xb"; // Nepali letters in an English-only font fall back to this

export const CANVAS = {
  "9x16": { w: 1080, h: 1920, label: "9:16 Reel / Story (1080x1920)", left: 90, right: 140 },
  "16x9": { w: 1920, h: 1080, label: "16:9 YouTube (1920x1080)", left: 160, right: 160 },
  "1x1": { w: 1080, h: 1080, label: "1:1 Square (1080x1080)", left: 90, right: 90 },
  "4x5": { w: 1080, h: 1350, label: "4:5 Feed (1080x1350)", left: 90, right: 90 },
};

export const STYLES = {
  card: "Title Card (white card + pill)",
  glass: "Glass Pill",
  solid: "Solid Colour Card",
  bold: "3D Bold Words (no box)",
  neon: "Neon Glow Box",
  ribbon: "Slanted Ribbon",
  price: "Price / Offer Tag",
  lower: "Lower Third (name + title)",
};

export const ANIM_IN = {
  slam: "Slam (big to normal, blur)",
  pop: "Pop (bounce)",
  slideUp: "Slide up",
  slideLeft: "Slide in from left",
  slideRight: "Slide in from right",
  flip: "3D Flip down",
  swing: "3D Swing (door)",
  drop: "Drop + bounce",
  zoom: "Zoom from far (blur)",
  words: "Word by word",
};

export const ANIM_OUT = {
  scale: "Shrink + fade",
  fade: "Fade",
  slideDown: "Slide down",
  slideLeft: "Slide out left",
  blur: "Blur away",
  none: "None (stay till the end)",
};

export const DEFAULTS = {
  canvas: "9x16", fps: 25, duration: 3.6,
  top: "अब धमाधम्", main: "JULY INTAKE", pill: "Apply गर्न सक्नुहुन्छ ✓",
  style: "card", animIn: "slam", animOut: "scale", speed: 1,
  fontMain: "poppins-xb", fontSmall: "mukta-b",
  sizeMain: 134, sizeSmall: 62, sizePill: 66,
  colMain: "#1f3fae", colAccent: "#f2b81f", colText: "#0f1733", colBox: "#ffffff",
  posY: 30, align: "center",
  depth: true, glow: false, shine: true, float: true, bar: true, nepDigits: false,
  fit: 1,
};

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lines = (t) => esc(t).split(/\r?\n/).join("<br>");
const words = (t) => String(t ?? "").split(/\r?\n/).map((ln) => ln.split(/\s+/).filter(Boolean).map((w) => `<span class="w">${esc(w)}</span>`).join(" ")).join("<br>");

function face(name, id, url) {
  const f = FONTS[id] || FONTS[FALLBACK_FONT];
  // fonts not used for Nepali skip the Devanagari letters, so Mukta draws them (correct digits and joins)
  const range = f[3] ? "" : ";unicode-range:U+0000-08FF,U+0980-1CCF,U+1D00-A8DF,U+A900-10FFFF";
  return `@font-face{font-family:"${name}";src:url("${url(f[1], f[2])}");font-weight:100 900;font-display:block${range}}`;
}

// colours: mix with black/white so every style stays in the chosen brand colours
const shade = (c, pct) => `color-mix(in srgb, ${c} ${100 - pct}%, black)`;
const tint = (c, pct) => `color-mix(in srgb, ${c} ${100 - pct}%, white)`;
const alpha = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

function textShadow(color, s, depthPx) {
  const parts = [];
  if (s.depth) {
    for (let i = 1; i <= depthPx; i++) parts.push(`0 ${i}px 0 ${shade(color, 38)}`);
    parts.push(`0 ${depthPx + 8}px 18px rgba(0,0,0,.28)`);
  } else {
    parts.push(`0 6px 16px rgba(0,0,0,.22)`);
  }
  if (s.glow) parts.push(`0 0 22px ${alpha(s.colAccent, 75)}`, `0 0 55px ${alpha(s.colAccent, 45)}`);
  return parts.join(",");
}

function styleCss(s) {
  const M = s.colMain, A = s.colAccent, T = s.colText, B = s.colBox;
  const pillBlue = `background:linear-gradient(180deg, ${tint(M, 12)} 0%, ${shade(M, 12)} 100%);color:#fff;box-shadow:0 18px 40px ${alpha(M, 40)}, inset 0 2px 0 rgba(255,255,255,.35);`;
  const pillGold = `background:linear-gradient(180deg, ${tint(A, 25)} 0%, ${A} 100%);color:${T};box-shadow:0 18px 40px ${alpha(A, 40)}, inset 0 2px 0 rgba(255,255,255,.6);`;
  const css = {
    card: `
      .box{background:${B};border-radius:30px;padding:22px 46px 22px;box-shadow:0 24px 60px rgba(20,32,90,.22)}
      .l1{color:${T}} .l2{color:${M};text-shadow:${textShadow(M, s, 3)}}
      .pill{${pillBlue}}`,
    glass: `
      .box{background:${alpha(B, 88)};border:2px solid ${alpha(B, 95)};border-radius:80px;padding:20px 56px 18px;box-shadow:0 22px 50px rgba(20,32,90,.22), inset 0 2px 0 #fff}
      .l1{color:${T}} .l2{color:${M};text-shadow:${textShadow(M, s, 3)}}
      .pill{${pillGold}}`,
    solid: `
      .box{background:linear-gradient(180deg, ${tint(M, 10)} 0%, ${shade(M, 15)} 100%);border-radius:30px;padding:22px 50px 24px;box-shadow:0 24px 60px ${alpha(M, 40)}, inset 0 2px 0 rgba(255,255,255,.3)}
      .l1{color:rgba(255,255,255,.92)} .l2{color:#fff;text-shadow:${textShadow(shade(M, 30), s, 4)}}
      .pill{${pillGold}}`,
    bold: `
      .l1{color:#fff;background:${T};border-radius:16px;padding:8px 26px 6px;box-shadow:0 10px 24px rgba(0,0,0,.3)}
      .l2{color:${B};text-shadow:${textShadow(M, s, 7)};-webkit-text-stroke:2px ${shade(M, 20)};paint-order:stroke fill}
      .pill{${pillGold}}`,
    neon: `
      .box{background:rgba(8,12,30,.74);border:4px solid ${A};border-radius:28px;padding:22px 50px 22px;box-shadow:0 0 26px ${alpha(A, 70)}, 0 0 70px ${alpha(A, 35)}, inset 0 0 24px ${alpha(A, 35)}}
      .l1{color:rgba(255,255,255,.88)} .l2{color:#fff;text-shadow:0 0 12px ${A},0 0 34px ${alpha(A, 80)},0 0 70px ${alpha(A, 50)}}
      .pill{background:rgba(8,12,30,.74);border:3px solid ${A};color:#fff;text-shadow:0 0 12px ${A};box-shadow:0 0 24px ${alpha(A, 60)}}`,
    ribbon: `
      .box{padding:18px 70px 20px}
      .box::before{content:"";position:absolute;inset:0;transform:skewX(-10deg);border-radius:14px;background:linear-gradient(180deg, ${tint(M, 10)}, ${shade(M, 15)});box-shadow:0 22px 50px ${alpha(M, 45)};z-index:-1}
      .l1{color:${T};background:${A};padding:6px 26px 4px;border-radius:10px;margin-bottom:8px}
      .l2{color:#fff;text-shadow:${textShadow(shade(M, 30), s, 4)}}
      .pill{${pillGold}}`,
    price: `
      .box{padding:22px 56px 24px}
      .box::before{content:"";position:absolute;inset:0;transform:rotate(-3deg);border-radius:28px;background:linear-gradient(180deg, ${tint(A, 25)}, ${A});box-shadow:0 24px 60px ${alpha(A, 45)};z-index:-1}
      .box::after{content:"";position:absolute;inset:12px;transform:rotate(-3deg);border-radius:20px;border:3px dashed ${alpha(T, 45)};z-index:-1}
      .l1{color:${T}} .l2{color:${M};text-shadow:${textShadow(M, s, 4)}}
      .pill{${pillBlue}}`,
    lower: `
      .stack{align-items:flex-start}
      .box{background:${B};border-left:16px solid ${A};border-radius:8px 22px 22px 8px;padding:16px 44px 14px 32px;box-shadow:0 20px 50px rgba(0,0,0,.25);align-items:flex-start}
      .l1{order:2;color:#fff;background:${M};padding:6px 26px 4px;border-radius:0 0 14px 14px;margin:0 0 0 16px}
      .l2{color:${M};text-shadow:${textShadow(M, s, 3)}}
      .bar{display:none}
      .pill{${pillGold}}`,
  };
  return css[s.style] || css.card;
}

// layout + timing shared by preview and render
export function plan(s0) {
  const s = { ...DEFAULTS, ...s0 };
  const cv = CANVAS[s.canvas] || CANVAS["9x16"];
  const sp = Math.max(0.4, Math.min(2.5, Number(s.speed) || 1));
  const k = (x) => x / sp;
  const D = Math.max(1, Number(s.duration) || 3.6);
  const outDur = s.animOut === "none" ? 0 : k(0.3);
  const outAt = D - outDur - 0.04;
  return { s, cv, k, D, outDur, outAt, maxW: cv.w - cv.left - cv.right };
}

const NE_DIGITS = "०१२३४५६७८९";
const toNepaliDigits = (t) => String(t ?? "").replace(/[0-9]/g, (d) => NE_DIGITS[Number(d)]);

export function buildPage(input, opt) {
  const { s: s0, cv, k, D, outAt } = plan(input);
  const s = s0.nepDigits ? { ...s0, top: toNepaliDigits(s0.top), main: toNepaliDigits(s0.main), pill: toNepaliDigits(s0.pill) } : s0;
  const url = opt.fontUrl;
  const hasBox = s.style !== "bold";
  const showBar = s.bar && hasBox && s.style !== "lower" && s.main;
  const leftAlign = s.style === "lower" || s.align === "left";
  const mainHtml = s.animIn === "words" ? words(s.main) : lines(s.main);
  const shine = s.shine && s.main ? `<span class="shine" aria-hidden="true">${lines(s.main)}</span>` : "";

  const inner = [
    s.top ? `<div class="l1" id="l1">${lines(s.top)}</div>` : "",
    s.main ? `<div class="l2" id="l2">${mainHtml}${shine}</div>` : "",
    showBar ? `<div class="bar" id="bar"></div>` : "",
  ].join("");
  const body = (hasBox ? `<div class="box" id="box">${inner}</div>` : inner)
    + (s.pill ? `<div class="pill" id="pill">${lines(s.pill)}</div>` : "");

  const css = `
    ${face("FM", s.fontMain, url)}${face("FS", s.fontSmall, url)}${face("DV", FALLBACK_FONT, url)}
    @font-face{font-family:"EMO";src:url("${opt.emojiUrl}")}
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{width:${cv.w}px;height:${cv.h}px;overflow:hidden;background:transparent}
    #root{position:relative;width:${cv.w}px;height:${cv.h}px;overflow:hidden}
    #gfx{position:absolute;inset:0;perspective:1600px}
    .zone{position:absolute;left:${cv.left}px;right:${cv.right}px;top:${s.posY}%;display:flex;justify-content:${leftAlign ? "flex-start" : "center"}}
    .fit{transform:translateY(-50%) scale(${s.fit});transform-origin:${leftAlign ? "0% 50%" : "50% 50%"};perspective:1600px}
    .stack{display:flex;flex-direction:column;align-items:${leftAlign ? "flex-start" : "center"};gap:${Math.round(s.sizeMain * 0.42)}px;perspective:1600px}
    .box{position:relative;display:flex;flex-direction:column;align-items:center;white-space:nowrap;text-align:center;isolation:isolate}
    .l1{position:relative;font-family:"FS","DV","EMO";font-weight:700;font-size:${s.sizeSmall}px;line-height:1.12;white-space:nowrap;text-align:center}
    .l2{position:relative;font-family:"FM","DV","EMO";font-weight:800;font-size:${s.sizeMain}px;line-height:1.04;white-space:nowrap;text-align:${leftAlign ? "left" : "center"};letter-spacing:-0.005em}
    .l2 .w{display:inline-block}
    .shine{position:absolute;inset:0;color:transparent;text-shadow:none;-webkit-text-stroke:0;background:linear-gradient(100deg, transparent 38%, rgba(255,255,255,.85) 50%, transparent 62%);background-size:300% 100%;background-repeat:no-repeat;background-position:150% 0;-webkit-background-clip:text;background-clip:text;pointer-events:none}
    .bar{height:${Math.max(6, Math.round(s.sizeMain * 0.075))}px;width:80%;margin-top:8px;border-radius:8px;background:linear-gradient(90deg, ${tint(s.colAccent, 25)}, ${s.colAccent});transform-origin:0 50%}
    .pill{position:relative;font-family:"FS","DV","EMO";font-weight:800;font-size:${s.sizePill}px;line-height:1.12;white-space:nowrap;text-align:center;border-radius:90px;padding:${Math.round(s.sizePill * 0.28)}px ${Math.round(s.sizePill * 0.72)}px ${Math.round(s.sizePill * 0.22)}px}
    ${styleCss(s)}`;

  // --- animation (GSAP). Everything is a function of the timeline time, so renders are exact.
  const W = cv.w;
  const t0 = 0.08;
  const G = hasBox ? "#box" : (s.main ? "#l2" : (s.top ? "#l1" : "#pill"));
  const fx = {
    slam: [`{opacity:0,y:-50}`, `{opacity:1,y:0,duration:${k(0.32)},ease:"power2.out"}`],
    pop: [`{opacity:0,scale:0.4}`, `{opacity:1,scale:1,duration:${k(0.45)},ease:"back.out(1.8)"}`],
    slideUp: [`{opacity:0,y:160}`, `{opacity:1,y:0,duration:${k(0.5)},ease:"power3.out"}`],
    slideLeft: [`{opacity:0,x:${-W * 0.7}}`, `{opacity:1,x:0,duration:${k(0.5)},ease:"power3.out"}`],
    slideRight: [`{opacity:0,x:${W * 0.7}}`, `{opacity:1,x:0,duration:${k(0.5)},ease:"power3.out"}`],
    flip: [`{opacity:0,rotationX:-100,transformOrigin:"50% 0%"}`, `{opacity:1,rotationX:0,duration:${k(0.65)},ease:"back.out(1.4)"}`],
    swing: [`{opacity:0,rotationY:-85,transformOrigin:"0% 50%"}`, `{opacity:1,rotationY:0,duration:${k(0.65)},ease:"back.out(1.3)"}`],
    drop: [`{opacity:0,y:-320}`, `{opacity:1,y:0,duration:${k(0.75)},ease:"bounce.out"}`],
    zoom: [`{opacity:0,scale:0.15,filter:"blur(18px)"}`, `{opacity:1,scale:1,filter:"blur(0px)",duration:${k(0.55)},ease:"expo.out"}`],
    words: [`{opacity:0,scale:0.6}`, `{opacity:1,scale:1,duration:${k(0.3)},ease:"back.out(1.7)"}`],
  };
  const [from, to] = fx[s.animIn] || fx.pop;
  const js = [];
  js.push(`const tl = gsap.timeline({paused:true});`);
  js.push(`tl.fromTo("${G}", ${from}, ${to}, ${t0});`);
  let tMain = t0 + k(0.3);
  if (s.main) {
    if (s.animIn === "slam") {
      tMain = t0 + k(0.38);
      js.push(`tl.fromTo("#l2", {scale:2.4,opacity:0,filter:"blur(14px)"}, {scale:1,opacity:1,filter:"blur(0px)",duration:${k(0.32)},ease:"power4.out"}, ${tMain});`);
      tMain += k(0.32);
    } else if (s.animIn === "words") {
      js.push(`tl.fromTo("#l2 .w", {y:70,opacity:0,scale:0.5}, {y:0,opacity:1,scale:1,duration:${k(0.34)},ease:"back.out(1.8)",stagger:${k(0.1)}}, ${t0 + k(0.2)});`);
      const n = String(s.main).split(/\s+/).filter(Boolean).length;
      tMain = t0 + k(0.2) + k(0.1) * Math.max(0, n - 1) + k(0.34);
    } else if (hasBox) {
      js.push(`tl.fromTo("#l2", {opacity:0,y:30}, {opacity:1,y:0,duration:${k(0.35)},ease:"power3.out"}, ${t0 + k(0.18)});`);
      tMain = t0 + k(0.53);
    } else {
      tMain = t0 + k(0.55);
    }
  }
  if (s.top && (hasBox || G !== "#l1")) js.push(`tl.fromTo("#l1", {opacity:0,y:-24}, {opacity:1,y:0,duration:${k(0.3)},ease:"power2.out"}, ${t0 + k(hasBox ? 0.14 : 0.0)});`);
  if (showBar) js.push(`tl.fromTo("#bar", {scaleX:0}, {scaleX:1,duration:${k(0.5)},ease:"power3.out"}, ${tMain - k(0.05)});`);
  let inEnd = tMain + k(0.25);
  if (s.pill) {
    const tp = Math.max(t0 + k(0.5), tMain + k(0.05));
    js.push(`tl.fromTo("#pill", {opacity:0,scale:0.4,y:40}, {opacity:1,scale:1,y:0,duration:${k(0.42)},ease:"back.out(1.8)"}, ${tp});`);
    inEnd = Math.max(inEnd, tp + k(0.42));
  }
  // hold: light sweep across the main words, gentle float
  if (s.shine && s.main) {
    for (let t = inEnd + 0.15; t + k(0.9) < outAt - 0.05; t += 2.6) {
      js.push(`tl.fromTo("#l2 .shine", {backgroundPosition:"150% 0"}, {backgroundPosition:"-50% 0",duration:${k(0.9)},ease:"power1.inOut",immediateRender:false}, ${t.toFixed(3)});`);
    }
  }
  if (s.float) {
    const hold = outAt - inEnd - 0.05, half = 1.1;
    let reps = Math.floor(hold / half) - 1;
    if (reps % 2 === 0) reps -= 1;
    if (reps >= 1) js.push(`tl.fromTo(".floater", {y:0}, {y:-10,duration:${half},ease:"sine.inOut",yoyo:true,repeat:${reps}}, ${inEnd.toFixed(3)});`);
  }
  const outs = {
    scale: `{scale:0.85,opacity:0,duration:${k(0.3)},ease:"power2.in"}`,
    fade: `{opacity:0,duration:${k(0.3)},ease:"power1.in"}`,
    slideDown: `{y:180,opacity:0,duration:${k(0.3)},ease:"power2.in"}`,
    slideLeft: `{x:${-W * 0.8},opacity:0,duration:${k(0.3)},ease:"power2.in"}`,
    blur: `{scale:1.12,opacity:0,filter:"blur(16px)",duration:${k(0.3)},ease:"power2.in"}`,
  };
  if (outs[s.animOut]) js.push(`tl.to(".exit", ${outs[s.animOut]}, ${outAt.toFixed(3)});`);

  const tail = opt.mode === "render"
    ? `window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl;`
    : `window.__tl = tl; window.__inEnd = ${inEnd.toFixed(3)};
       document.fonts.ready.then(() => { const st = document.querySelector(".stack"); parent.postMessage({type:"measure", w: st.offsetWidth, h: st.offsetHeight}, "*"); });`;

  return `<!doctype html>
<html lang="ne"><head><meta charset="UTF-8">
<meta name="viewport" content="width=${cv.w}, height=${cv.h}">
<script src="${opt.gsapUrl}"></script>
<style>${css}</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-fps="${s.fps}" data-width="${cv.w}" data-height="${cv.h}">
  <div id="gfx" class="clip" data-start="0" data-duration="${D}" data-track-index="0">
    <div class="zone"><div class="fit"><div class="exit"><div class="floater"><div class="stack">${body}</div></div></div></div></div>
  </div>
</div>
<script>
${js.join("\n")}
${tail}
</script>
</body></html>`;
}

export function fontFilesFor(s) {
  return [...new Set([s.fontMain, s.fontSmall, FALLBACK_FONT])].map((id) => FONTS[id] || FONTS[FALLBACK_FONT]);
}
