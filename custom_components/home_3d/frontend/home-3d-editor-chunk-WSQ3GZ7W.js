import{a as z}from"./home-3d-editor-chunk-WEGR7SIX.js";import{a as K}from"./home-3d-editor-chunk-FUIEQT6V.js";import{a as $,b as L}from"./home-3d-editor-chunk-3LWRBFAR.js";import{a as u,b as T,c as A,d as _,g as O}from"./home-3d-editor-chunk-E3OKGABR.js";import{j as H,k as R}from"./home-3d-editor-chunk-S2PACXSU.js";import{a as S}from"./home-3d-editor-chunk-TAAEQO2A.js";import{a as C}from"./home-3d-editor-chunk-SSQVEAZZ.js";import{$a as E}from"./home-3d-editor-chunk-FLA44D5B.js";import{b as I,c as p,e as h,f as a,i as F}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var ne=["fun_pets","fun_seasons"],j=["pool"];function W(){try{let t=new URLSearchParams(location.search).get("fp3d_lab");return t==="1"?localStorage.setItem("home3d.lab","1"):t==="0"&&localStorage.removeItem("home3d.lab"),localStorage.getItem("home3d.lab")==="1"}catch{return!1}}function oe(t){return!j.includes(t)||W()}function ie(t,e,n=[]){let o=new Set(e),r=t.furniture.filter(s=>o.has(s.id)).map(s=>structuredClone(s)),d=new Set(n),l=t.outdoor.filter(s=>d.has(s.id)).map(s=>structuredClone(s));return!r.length&&!l.length?null:l.length?{floor:t.id,items:r,areas:l,pastes:{}}:{floor:t.id,items:r,pastes:{}}}function se(t){return t.items.length+(t.areas?.length??0)}function Y(t){let e=[...t.items.map(r=>[r.x,r.z]),...(t.areas??[]).flatMap(r=>r.points)];if(!e.length)return[0,0];let n=e.map(r=>r[0]),o=e.map(r=>r[1]);return[(Math.min(...n)+Math.max(...n))/2,(Math.min(...o)+Math.max(...o))/2]}function le(t,e,n,o=null,r=0){let d=t.pastes[e]??0;t.pastes[e]=d+1;let l=(d+(e===t.floor?1:0))*.3,s=l;if(o){let[i,c]=Y(t),g=f=>r>0?Math.round(f/r)*r:f;l=g(o[0]-i),s=g(o[1]-c)}let P=new Map,N=i=>P.get(i)??P.set(i,n("block")).get(i),B=t.items.map(i=>({...structuredClone(i),id:n("furniture"),x:m(i.x+l),z:m(i.z+s),group:i.group?N(i.group):null,locked:null})),V=(t.areas??[]).map(i=>{let c={...structuredClone(i),id:n("outdoor"),area_id:null,points:i.points.map(([g,f])=>[m(g+l),m(f+s)])};if(c.pool){let{pipes:g,joints:f,...y}=c.pool;c.pool=y,y.ports&&(y.ports=y.ports.map(v=>({...v,id:n("port"),x:m(v.x+l),z:m(v.z+s)})))}return c});return{items:B,areas:V}}var m=t=>Math.round(t*1e3)/1e3,ae=[{keys:["Ctrl+C"],text:"help_key_copy"},{keys:["Ctrl+V"],text:"help_key_paste"},{keys:["Ctrl+A"],text:"help_key_select_all"}];function ue(t,e){return`${t} (${e.join(", ")})`}function de(t){if(!(t.ctrlKey||t.metaKey)||t.shiftKey||t.altKey)return null;let e=t.key.toLowerCase();return e==="c"?"copy":e==="v"?"paste":e==="a"?"select_all":null}var k=new Map;function pe(t,e){return w(n=>n.areaFields?.(t,e))}function me(t,e){return w(n=>n.furnitureFields?.(t,e))}function ge(t,e,n){return w(o=>o.roomFields?.(t,e,n))}function fe(){return[...k.values()].filter(t=>!!t.module.settings).map(t=>t.id)}function he(t,e){let n=k.get(t);if(!n?.module.settings)return[];try{return n.module.settings(e)??[]}catch(o){return console.warn(`Home 3D: module ${n.id} failed`,o),[]}}function be(){for(let t of k.values())if(t.module.pipes)return t.module.pipes;return null}function w(t){let e=[];for(let n of k.values())try{e.push(...t(n.module)??[])}catch(o){console.warn(`Home 3D: module ${n.id} failed`,o)}return e}var q=T(class extends A{constructor(t){if(super(t),t.type!==u.PROPERTY&&t.type!==u.ATTRIBUTE&&t.type!==u.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!_(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===h||e===a)return e;let n=t.element,o=t.name;if(t.type===u.PROPERTY){if(e===n[o])return h}else if(t.type===u.BOOLEAN_ATTRIBUTE){if(!!e===n.hasAttribute(o))return h}else if(t.type===u.ATTRIBUTE&&n.getAttribute(o)===e+"")return h;return O(t),e}});var D="fp3d-ask-dialog";function G(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function Q(t=typeof document>"u"?null:document.activeElement){let e=null;for(let n=t;n;n=n.shadowRoot?.activeElement??null)n.hasAttribute("contrast")?e="contrast":n.hasAttribute("light")&&(e="light");return e}function J(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function X(t,e){let n=J(e)??Q();t.toggleAttribute("light",n==="light"),t.toggleAttribute("contrast",n==="contrast"),C(t)}function Z(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var M=class extends F{queue=new $;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let n=this.queue.current;if(n){if(e&&n.matches&&!n.matches(this.typed)){this.showWrong();return}this.queue.answer(e||n.cancel===void 0,n.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):K(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=G(),X(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,n=globalThis.__fp3dNavOpen;if(e&&!this.backRelease&&n)this.backRelease=n(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let r=this.backRelease;this.backRelease=null,r()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let o=this.renderRoot.querySelector("input");o?(o.focus(),o.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?p`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${n=>this.key(n)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?p`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:a}
        ${e.input!==void 0?p`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${q(this.typed)} @input=${n=>{this.typed=n.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?p`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:a}`:a}
        <div class="buttons">
          ${e.cancel!==void 0?p`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:a}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:a}static styles=[H,R,I`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: none;
        touch-action: pan-x pan-y;
      }
      :host([open]) {
        display: block;
      }
      .backdrop {
        position: absolute;
        inset: 0;
        background: rgba(4, 8, 16, 0.55);
      }
      .box {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(400px, calc(100% - 32px));
        max-height: calc(100% - 40px);
        overflow-y: auto;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 18px 18px 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 18px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
      }
      .box.wide {
        width: min(720px, calc(100% - 32px));
      }
      .detail {
        font: 12px/1.45 ui-monospace, monospace;
        color: var(--fp3d-text);
        background: rgba(127, 127, 127, 0.08);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        padding: 8px 10px;
        min-height: 160px;
        max-height: 55vh;
        resize: vertical;
      }
      .text {
        margin: 0;
        font-size: 1rem;
        line-height: 1.45;
        white-space: pre-line;
        overflow-wrap: anywhere;
      }
      .fp3d-field input {
        font-size: 16px; /* 16 px: phones do not zoom into the field */
        padding: 9px 10px;
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
      }
      .buttons .fp3d-btn {
        min-height: 48px;
        min-width: 88px;
      }
      .ask-error {
        margin: -6px 0 0;
        font-size: 0.9rem;
        line-height: 1.4;
        color: var(--fp3d-danger);
      }
      .ask-ok[aria-disabled="true"] {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .ask-danger {
        /* the danger colour of a light look is too dark for dark words: one red for all looks, 5.9:1 */
        background: #c2204c;
        color: #fff;
        border-color: transparent;
      }
      button:focus-visible,
      textarea:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
    `]};S(D,M);var b=null;L(()=>typeof document>"u"?null:{ask(t){b??=document.createElement(D);let e=Z();return b.parentNode!==e&&!b.queue?.current&&e.appendChild(b),b.ask(t)}});function $e(t){let e=/^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec((t??"").trim());if(!e)return null;let n=Number(e[1]),o=Number(e[2]);return n<24&&o<60?n*60+o:null}function Le(t){let e=(Math.round(t)%1440+1440)%1440;return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}var ze=[{id:"stairs",icon:"\u{1FA9C}",follows:"rise"},{id:"kitchen",icon:"\u{1F373}"},{id:"wardrobe",icon:"\u{1F6AA}"},{id:"bathroom",icon:"\u{1F6C1}"}];var x=t=>Math.round(t*1e3)/1e3;function Ue(t,e){for(let n of e){let o={x:x(n.x),z:x(n.z),rotation:n.rotation,w:x(n.w),d:x(n.d),h:x(n.h)},r=t.furniture.find(d=>d.type===n.type);r?Object.assign(r,o):t.furniture.push({id:E("furniture"),type:n.type,...o,variant:null})}}function U(t){let e=/kitchen|küche|kueche|cuisine|keuken|cocina|cucina|kök|kjøkken|køkken|keittiö|kuchnia|kuchyň|cozinha|konyha/i;return(t.find(n=>n.rooms?.some(o=>e.test(o.name)))??t.find(n=>n.rooms?.length))?.id??null}function ee(t){let e=/bed|schlaf|chambre|slaap|dormitorio|camera|sovrum|soverom|soveværelse|makuu|sypialnia|ložnice|quarto|háló|nursery/i;return(t.find(n=>n.rooms?.some(o=>e.test(o.name)))??t.find(n=>n.rooms?.length))?.id??null}function te(t){let e=/bath|en.?suite|shower|wc|toilet|cloak|badezimmer|dusche|salle de bain|salle d.eau|badkamer|baño|bagno|łazienka|koupelna|banheiro|fürdő/i;return t.find(n=>n.rooms?.some(o=>e.test(o.name)))?.id??U(t)}function Ne(t,e){return e==="wardrobe"?ee(t):e==="bathroom"?te(t):U(t)}var je=z("home-3d-kits",()=>"a13ae9fc4378");export{ne as a,W as b,oe as c,ie as d,se as e,le as f,ae as g,ue as h,de as i,pe as j,me as k,ge as l,fe as m,he as n,be as o,q as p,$e as q,Le as r,ze as s,Ue as t,Ne as u,je as v};
