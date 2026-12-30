import{a as S}from"./home-3d-editor-chunk-KCQ3MQ5B.js";import{a as I,b as F}from"./home-3d-editor-chunk-VSFTOW4F.js";import{a as T}from"./home-3d-editor-chunk-ST6I2KKU.js";import{a as i,b,c as x,d as M,g as P}from"./home-3d-editor-chunk-2JATPXE7.js";import{i as y,j as v}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as g}from"./home-3d-editor-chunk-TAAEQO2A.js";import{a as w}from"./home-3d-editor-chunk-TL5GR3UK.js";import{db as k}from"./home-3d-editor-chunk-ER4WXAAO.js";import{b as f,c as s,e as l,f as r,i as h}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var z=["fun_pets","fun_seasons"],_=["pool"];function $(){try{let t=new URLSearchParams(location.search).get("fp3d_lab");return t==="1"?localStorage.setItem("home3d.lab","1"):t==="0"&&localStorage.removeItem("home3d.lab"),localStorage.getItem("home3d.lab")==="1"}catch{return!1}}function B(t){return!_.includes(t)||$()}var c=new Map;function V(t,e){return p(n=>n.areaFields?.(t,e))}function j(t,e){return p(n=>n.furnitureFields?.(t,e))}function W(t,e,n){return p(o=>o.roomFields?.(t,e,n))}function Y(){return[...c.values()].filter(t=>!!t.module.settings).map(t=>t.id)}function G(t,e){let n=c.get(t);if(!n?.module.settings)return[];try{return n.module.settings(e)??[]}catch(o){return console.warn(`Home 3D: module ${n.id} failed`,o),[]}}function Q(){for(let t of c.values())if(t.module.pipes)return t.module.pipes;return null}function p(t){let e=[];for(let n of c.values())try{e.push(...t(n.module)??[])}catch(o){console.warn(`Home 3D: module ${n.id} failed`,o)}return e}var A=b(class extends x{constructor(t){if(super(t),t.type!==i.PROPERTY&&t.type!==i.ATTRIBUTE&&t.type!==i.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!M(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===l||e===r)return e;let n=t.element,o=t.name;if(t.type===i.PROPERTY){if(e===n[o])return l}else if(t.type===i.BOOLEAN_ATTRIBUTE){if(!!e===n.hasAttribute(o))return l}else if(t.type===i.ATTRIBUTE&&n.getAttribute(o)===e+"")return l;return P(t),e}});var H="fp3d-ask-dialog";function O(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function L(t=typeof document>"u"?null:document.activeElement){let e=null;for(let n=t;n;n=n.shadowRoot?.activeElement??null)n.hasAttribute("contrast")?e="contrast":n.hasAttribute("light")&&(e="light");return e}function q(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function C(t,e){let n=q(e)??L();t.toggleAttribute("light",n==="light"),t.toggleAttribute("contrast",n==="contrast"),w(t)}function D(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var m=class extends h{queue=new I;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let n=this.queue.current;if(n){if(e&&n.matches&&!n.matches(this.typed)){this.showWrong();return}this.queue.answer(e||n.cancel===void 0,n.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):T(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=O(),C(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,n=globalThis.__home3dNavOpen;if(e&&!this.backRelease&&n)this.backRelease=n(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let d=this.backRelease;this.backRelease=null,d()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let o=this.renderRoot.querySelector("input");o?(o.focus(),o.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?s`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${n=>this.key(n)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?s`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:r}
        ${e.input!==void 0?s`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${A(this.typed)} @input=${n=>{this.typed=n.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?s`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:r}`:r}
        <div class="buttons">
          ${e.cancel!==void 0?s`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:r}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:r}static styles=[y,v,f`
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
    `]};g(H,m);var a=null;F(()=>typeof document>"u"?null:{ask(t){a??=document.createElement(H);let e=D();return a.parentNode!==e&&!a.queue?.current&&e.appendChild(a),a.ask(t)}});function fe(t){let e=/^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec((t??"").trim());if(!e)return null;let n=Number(e[1]),o=Number(e[2]);return n<24&&o<60?n*60+o:null}function he(t){let e=(Math.round(t)%1440+1440)%1440;return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}var xe=[{id:"stairs",icon:"\u{1FA9C}",follows:"rise"},{id:"kitchen",icon:"\u{1F373}"},{id:"wardrobe",icon:"\u{1F6AA}"},{id:"bathroom",icon:"\u{1F6C1}"}];var u=t=>Math.round(t*1e3)/1e3;function ve(t,e){for(let n of e){let o={x:u(n.x),z:u(n.z),rotation:n.rotation,w:u(n.w),d:u(n.d),h:u(n.h)},d=t.furniture.find(R=>R.type===n.type);d?Object.assign(d,o):t.furniture.push({id:k("furniture"),type:n.type,...o,variant:null})}}function E(t){let e=/kitchen|küche|kueche|cuisine|keuken|cocina|cucina|kök|kjøkken|køkken|keittiö|kuchnia|kuchyň|cozinha|konyha/i;return(t.find(n=>n.rooms?.some(o=>e.test(o.name)))??t.find(n=>n.rooms?.length))?.id??null}function U(t){let e=/bed|schlaf|chambre|slaap|dormitorio|camera|sovrum|soverom|soveværelse|makuu|sypialnia|ložnice|quarto|háló|nursery/i;return(t.find(n=>n.rooms?.some(o=>e.test(o.name)))??t.find(n=>n.rooms?.length))?.id??null}function N(t){let e=/bath|en.?suite|shower|wc|toilet|cloak|badezimmer|dusche|salle de bain|salle d.eau|badkamer|baño|bagno|łazienka|koupelna|banheiro|fürdő/i;return t.find(n=>n.rooms?.some(o=>e.test(o.name)))?.id??E(t)}function we(t,e){return e==="wardrobe"?U(t):e==="bathroom"?N(t):E(t)}var Ie=S("home-3d-kits",()=>"3b08506f5c0f");export{z as a,$ as b,B as c,V as d,j as e,W as f,Y as g,G as h,Q as i,A as j,fe as k,he as l,xe as m,ve as n,we as o,Ie as p};
