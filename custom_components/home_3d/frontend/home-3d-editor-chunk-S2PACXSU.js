import{a as c,b as l,c as $,f as T}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var h={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},P=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"realistic",base:"realistic",group:"neon",aliases:["realistic","real","photo"]}],x=[{id:"focus",ref:"amluto.style-night/focus",base:"neon",group:"used",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",ref:"amluto.style-night/synthwave",base:"neon",group:"used",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"cozy",ref:"amluto.style-cozy/cozy",base:"day",group:"used",...h,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",ref:"amluto.style-cozy/evening",base:"neon",group:"used",...h,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",ref:"amluto.style-cozy/winter",base:"neon",group:"used",...h,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",ref:"amluto.style-studio/model",base:"day",group:"used",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",ref:"amluto.style-studio/pastel",base:"day",group:"used",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",ref:"amluto.style-studio/warm",base:"day",group:"used",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var I=new Map(P.map(e=>[e.id,e])),b=new Map(x.map(e=>[e.id,e])),z=new Map(x.map(e=>[e.ref,e])),U=()=>globalThis[Symbol.for("home3d.pack-styles")]??={list:[],hear:new Set},O=null,C=[];function F(e,t){let{name:n,palette:r,...o}=t,a=`${e.id}/${t.id}`,s=z.get(a);return{signal:!0,...o,palette:r?{hue:0,lift:.2,contrast:2.5,...r}:null,id:s?.id??`${a}@${t.base}`,group:"pack",pack:{id:e.id,name:e.name},...s?{}:{names:n},aliases:[...new Set([...s?.aliases??[a],...Object.values(n)])]}}function g(){let{list:e}=U();return e!==O&&(O=e,C=e.flatMap(t=>t.styles.map(n=>F(t,n)))),C}var S=/^([a-z0-9][a-z0-9_-]{0,29}\.[a-z0-9][a-z0-9_-]{0,29}\/([a-z0-9_]{1,30}))(?:@(neon|day|blueprint|realistic))?$/;function se(e){return typeof e=="string"&&(I.has(e)||b.has(e)||R(e)||S.test(e))}function B(e){let[,t,n,r]=S.exec(e)??[];if(!t)return;let o=z.get(t),a=g().find(s=>o?s.id===o.id:s.id.startsWith(`${t}@`));return a??o?a??o:r?{id:e,base:r,group:"used",names:{en:n.replace(/_+/g," ").trim().replace(/^./,s=>s.toUpperCase())},aliases:[]}:void 0}function R(e){return typeof e=="string"&&/^my_[a-z0-9]{1,24}$/i.test(e)}var L=[];var K=/^#[0-9a-f]{6}$/i,d=(e,t,n,r)=>typeof e=="number"&&Number.isFinite(e)?Math.min(n,Math.max(t,e)):r,p=(e,t)=>typeof e=="string"&&K.test(e)?e:t;function ae(e){let t=e;if(!t||typeof t!="object"||!R(t.id)||typeof t.name!="string"||!t.name.trim())return null;let n={id:t.id,name:t.name.trim().slice(0,40),base:t.base==="day"||t.base==="blueprint"||t.base==="realistic"?t.base:"neon"},r=t.palette;r&&typeof r=="object"&&!t.natural&&(n.palette={line:p(r.line,"#8a8f98"),dark:p(r.dark,"#202020"),light:p(r.light,"#f0f0f0"),hue:d(r.hue,0,1,0),lift:d(r.lift,0,.6,.2),contrast:d(r.contrast,.5,4,2.5)}),t.natural&&(n.natural=!0,n.floors=d(t.floors,0,1,1),n.cutDark=t.cutDark!==!1,n.dim=d(t.dim,0,.9,0)),n.signal=t.signal!==!1,n.shadows=t.shadows!==!1,n.sun=d(t.sun,0,.7,.3),n.ao=d(t.ao,0,.7,0);let o=t.bg;return Array.isArray(o)&&o.length===2&&(n.bg=[p(o[0],"#202020"),p(o[1],"#101010")]),n}function V(){let e=new Set(g().map(t=>t.id));return[...P,...x.filter(t=>!e.has(t.id)),...g(),...L]}function m(e){if(!e)return;let t=I.get(e)??L.find(n=>n.id===e);return t||(b.has(e)?g().find(n=>n.id===e)??b.get(e):B(e))}function ie(e){return m(e)?.id??e}function J(e){return m(e)?.base??"neon"}function y(e){let t=/^(\d{1,2}):(\d{2})$/.exec(e?.trim()??"");if(!t)return null;let n=Number(t[1]),r=Number(t[2]);return n<24&&r<60?n*60+r:null}function W(e,t,n){let r=t.getHours()*60+t.getMinutes(),o=y(e?.style_morning_at)??420,a=y(e?.style_evening_at)??1080,s=y(e?.style_night_at)??1380,u=s>o?r>=s||r<o:r>=s&&r<o;return(e?.style_switch??"sun")==="sun"&&n!==null?n?"day":t.getHours()<12||u?"night":"evening":u?"night":r>=a||s<o&&r<s?"evening":"day"}function f(e){return e.toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g,"")}function X(e,t={}){if(!e)return null;let n=f(e);if(!n)return null;let r=S.test(e.trim())?m(e.trim()):void 0;if(r)return r.id;for(let o of V())if(f(o.id)===n||o.aliases.some(a=>f(a)===n)||(t[o.id]??[]).some(a=>f(a)===n))return o.id;return null}function le(e){let t=i=>m(i)?i:null,n=t(e.override);if(n)return n;let r=X(e.entityState,e.names);if(r)return r;let o=e.choice||"theme";if(o==="auto")return e.sunUp===!0?"day":"neon";let a=(i,_,H,Y)=>{let D=W(Y,e.now,e.sunUp);return D==="night"?H??_??i??"neon":D==="evening"?_??i??"neon":i??"neon"};if(o==="house"){let i=e.plan;return a(t(i?.style_day),t(i?.style_evening),t(i?.style_night),i)}let s=t(o)??(e.darkMode===!1?"day":"neon"),u=t(e.evening),k=t(e.night);return u||k?a(s,u,k,e.plan):s}function Z(e,t){return(e??"").trim().toLowerCase()===(t??"").trim().toLowerCase()}function q(e,t){return!!e&&!Z(e,t)}function ce(e){return q(e.value,e.fallback)?$`<button
    type="button"
    class="fp3d-colour-reset"
    title=${e.label}
    aria-label=${e.label}
    ?disabled=${e.disabled}
    @click=${t=>{t.preventDefault(),t.stopPropagation(),e.onReset()}}
  >
    ↺
  </button>`:T}var A=l`
  .fp3d-colour-reset {
    flex: none;
    border: none;
    background: none;
    color: var(--fp3d-muted, #8aa0b8);
    cursor: pointer;
    font: inherit;
    font-size: 15px;
    line-height: 1;
    padding: 4px 5px;
    border-radius: 6px;
  }
  .fp3d-colour-reset:hover:not(:disabled),
  .fp3d-colour-reset:focus-visible {
    color: var(--fp3d-accent, #37e0ff);
  }
  .fp3d-colour-reset:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;var Q={1:4,2:8,3:12,4:16,5:20,6:24,8:32},ee={control:6,card:8,pill:999},te={section:18,card:15,body:14,hint:12,label:12},ne=44;function M(){let e=[];for(let[t,n]of Object.entries(Q))e.push(`--fp3d-space-${t}: ${n}px;`);for(let[t,n]of Object.entries(ee))e.push(`--fp3d-radius-${t}: ${n}px;`);for(let[t,n]of Object.entries(te))e.push(`--fp3d-type-${t}: ${n}px;`);return e.push(`--fp3d-touch: ${ne}px;`),e.join(`
`)}var E=l`
  b,
  h2,
  h3,
  small,
  span {
    unicode-bidi: plaintext;
    text-align: -webkit-match-parent;
    text-align: match-parent;
  }
  button {
    unicode-bidi: plaintext;
  }
`;var w={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",switchOff:"rgba(255, 255, 255, 0.1)",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},j={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",switchOff:"#75849a",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},N={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",switchOff:"#6b7280",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function v(e){let t=n=>n.replace(/[A-Z]/g,r=>`-${r.toLowerCase()}`);return Object.entries(e).map(([n,r])=>`--fp3d-s-${t(n)}: ${r};`).join(`
`)}var G=e=>e.replace(/[A-Z]/g,t=>`-${t.toLowerCase()}`),re=Object.keys(w).filter(e=>e!=="colorScheme").map(e=>`--fp3d-${G(e)}: var(--fp3d-s-${G(e)}, ${w[e]});`).join(`
`),oe=M(),ke=l`
  ${E}
  :host {
    ${c(re)}
    ${c(oe)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${c(v(j))}
  }
  :host([contrast]) {
    ${c(v(N))}
  }
`,_e=l`
  .fp3d-seg {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    border-radius: 999px;
    background: var(--fp3d-chrome);
    box-shadow: var(--fp3d-shadow);
  }
  .fp3d-seg button,
  .fp3d-chip {
    font: inherit;
    font-weight: 500;
    border: none;
    background: none;
    color: var(--fp3d-muted);
    padding: 7px 13px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    min-height: 34px;
  }
  /* a chosen choice is a fill: the primary blue with its own text (#246); cyan stays for text, icons and outlines */
  .fp3d-seg button[aria-pressed="true"],
  .fp3d-chip[aria-pressed="true"] {
    background: var(--fp3d-primary);
    color: var(--fp3d-primary-text);
  }
  .fp3d-seg button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .fp3d-chip {
    background: var(--fp3d-chrome);
    color: var(--fp3d-text);
    box-shadow: var(--fp3d-shadow);
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--fp3d-accent);
    outline-offset: 2px;
  }
  .fp3d-btn {
    font: inherit;
    font-weight: 600;
    border: 1px solid var(--fp3d-line);
    background: rgba(55, 224, 255, 0.06);
    color: var(--fp3d-text);
    border-radius: 10px;
    padding: 7px 12px;
    cursor: pointer;
    min-height: 34px;
  }
  .fp3d-btn:hover {
    border-color: var(--fp3d-accent);
  }
  /* a link or a file label drawn as a button centres its text like a real button does (#236) */
  a.fp3d-btn,
  label.fp3d-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    text-decoration: none;
    line-height: 1.2;
  }
  /* buttons under a hint line or a form get room above them (#236) */
  .fp3d-sub + .fp3d-actions {
    margin-top: 12px;
  }
  .fp3d-form + .fp3d-actions {
    margin-top: 12px;
  }
  .fp3d-btn.fp3d-danger {
    color: var(--fp3d-danger);
  }
  .fp3d-btn.fp3d-primary {
    background: var(--fp3d-primary);
    color: var(--fp3d-primary-text);
    border-color: transparent;
  }
  .fp3d-field {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--fp3d-muted);
  }
  .fp3d-field input,
  .fp3d-field select {
    font: inherit;
    font-size: 14px;
    color: var(--fp3d-text);
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    padding: 7px 9px;
    min-width: 0;
  }
  .fp3d-field input[type="range"] {
    padding: 0;
    accent-color: var(--fp3d-primary);
  }
  input[type="checkbox"],
  input[type="radio"] {
    accent-color: var(--fp3d-primary);
  }
  /* a round colour swatch to pick (#12) */
  .fp3d-swatch {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.35);
    cursor: pointer;
  }
  .fp3d-swatch[aria-pressed="true"] {
    border-color: var(--fp3d-accent, #37e0ff);
    box-shadow: 0 0 0 2px var(--fp3d-accent, #37e0ff);
  }
  /* a picker with its reset (#230) on a line of its own: the swatch takes the width */
  .fp3d-colour-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .fp3d-field select option,
  select option {
    /* the opened list keeps the dark look (else light text on the browser's white list) */
    background: var(--fp3d-chrome-solid);
    color: var(--fp3d-text);
  }
  /* a list to edit line by line (a module's sentences): ✕ per line, a field to add one */
  .fp3d-lines {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--fp3d-muted);
  }
  .fp3d-lines-row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 4px 4px 9px;
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    font-size: 14px;
    color: var(--fp3d-text);
  }
  .fp3d-lines-row span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .fp3d-lines-row button {
    border: 0;
    background: none;
    color: var(--fp3d-muted);
    font: inherit;
    cursor: pointer;
    padding: 2px 8px;
    border-radius: 6px;
  }
  .fp3d-lines-row button:hover:not(:disabled) {
    color: var(--fp3d-danger);
  }
  .fp3d-lines-add {
    display: flex;
    gap: 6px;
  }
  .fp3d-lines-add input {
    flex: 1;
    min-width: 0;
    font: inherit;
    font-size: 14px;
    color: var(--fp3d-text);
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    padding: 7px 9px;
  }
  /* fingers need 44 px (#181, the --fp3d-touch token #246): buttons, chips, fields and swatches */
  @media (pointer: coarse) {
    .fp3d-seg button,
    .fp3d-chip,
    .fp3d-btn,
    .fp3d-field select,
    .fp3d-field input:not([type="checkbox"]):not([type="radio"]):not([type="range"]) {
      min-height: var(--fp3d-touch, 44px);
    }
    .fp3d-seg button,
    .fp3d-btn {
      min-width: var(--fp3d-touch, 44px);
    }
    .fp3d-swatch {
      width: var(--fp3d-touch, 44px);
      height: var(--fp3d-touch, 44px);
    }
  }
  ${A}
`;export{ce as a,P as b,F as c,se as d,ae as e,m as f,ie as g,J as h,le as i,ke as j,_e as k};
