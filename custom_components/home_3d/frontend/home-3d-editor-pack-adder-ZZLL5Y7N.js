import{a as y,b as J,c as Q,f as w,g as _,h as k,i as Y,j as Z,k as tt,l as $,m as et,n as st,o as x,p as A,q as P,r as at,s as it}from"./home-3d-editor-chunk-VMA2CS7X.js";import{a as G}from"./home-3d-editor-chunk-MHKFIRSX.js";import{b as v}from"./home-3d-editor-chunk-NXWBJ6ME.js";import{b as B,c as X}from"./home-3d-editor-chunk-KAGAIYBB.js";import{a as b}from"./home-3d-editor-chunk-UIYHTPGL.js";import{a as V}from"./home-3d-editor-chunk-CM3UZ4QC.js";import"./home-3d-editor-chunk-B7DLSLQS.js";import"./home-3d-editor-chunk-EGFC7HRQ.js";import{V as nt}from"./home-3d-editor-chunk-C355F3Z4.js";import{m as j,n as H}from"./home-3d-editor-chunk-ROOUTYVN.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{h as W,i as q,j as D,l as N,m as g}from"./home-3d-editor-chunk-4BG4JOFY.js";import"./home-3d-editor-chunk-E2OWXYZL.js";import{c as I,i as z,j as L}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as S}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-PB7FSMSB.js";import{b as K}from"./home-3d-editor-chunk-3DCEAP6S.js";import"./home-3d-editor-chunk-ICZ6UAZF.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{d as F,g as U,i as O}from"./home-3d-editor-chunk-4W7LEB5V.js";import"./home-3d-editor-chunk-TL5GR3UK.js";import"./home-3d-editor-chunk-G7A6QYQI.js";import"./home-3d-editor-chunk-6CQDVCZ2.js";import{b as T,c as r,f as d,i as M}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var dt=2,ot=800,R=12,C=class extends M{static properties={hass:{attribute:!1},wanted:{attribute:!1},link:{attribute:!1},heading:{attribute:!1},packs:{attribute:!1},_rows:{state:!0},_refused:{state:!0},_armed:{state:!0},_done:{state:!0},_stray:{state:!0},_used:{state:!0}};only=new Map;arming=null;round=0;listed=[];limited=null;constructor(){super(),this.wanted=null,this.link=null,this.heading=null,this._rows=[],this._refused=null,this._armed=!1,this._done=!1,this._stray=[],this._used=null}shownFor=null;willUpdate(e){e?.has("packs")&&this.noteRemoved();let t=this.link??this.wanted;if(!this.hass||!t||t===this.shownFor)return;this.shownFor=t;let s=typeof t=="string"?J(t):t.slice(0,y);this.round++,this.limited=null,this._done=!1,this._refused=typeof s=="string"?s:null,this._stray=[];let a=typeof t=="string"?Q(t):new Map(t.flatMap(i=>i.id&&i.only?[[i.id,i.only]]:[]));this.only=a==="bad"?new Map:a,this._rows=typeof s=="string"?[]:s.map(i=>({...i,state:"waiting",ticked:!1})),this.begin()}had=null;noteRemoved(){let e=new Set((this.packs??[]).filter(s=>!s.bundled).map(s=>s.id)),t=this._rows.filter(s=>s.state==="added"&&s.preview&&this.had?.has(s.preview.pack.id)&&!e.has(s.preview.pack.id)).map(s=>s.url);if(this.had=e,!!t.length){for(let s of t)this.set(s,a=>({...a,state:"loading",asked:void 0}));this._done=this._rows.some(s=>s.state==="added"),this.look(t)}}firstUpdated(){this.focusTitle()}connectedCallback(){super.connectedCallback(),this._rows.length&&this.resume()}resume(){if(this._rows.every(t=>t.state==="waiting"))return void this.begin();let e=this._rows.filter(t=>t.state==="loading"||t.state==="adding").map(t=>t.url);for(let t of e)this.set(t,s=>({...s,state:"loading",asked:void 0}));this.look(e)}disconnectedCallback(){super.disconnectedCallback(),this.round++,this.disarm()}focusTitle(){this.renderRoot?.querySelector?.("h3")?.focus()}t(e,t){return O(this.hass,e,t)}set(e,t){this._rows=this._rows.map(s=>s.url===e?t(s):s)}async begin(){let e=this.round;if(this.listed=[],_(this._rows,[]).length<this._rows.length)try{this.listed=(await V(this.hass)).packs}catch{}e===this.round&&await this.step()}async step(){this.limited=null;let e=_(this._rows,this.listed);for(let t of e)this.set(t,s=>({...s,state:"loading"}));await this.look(e)}async look(e){let t=this.round,s=[...e];this.disarm();let a=async()=>{for(let i=s.shift();i!==void 0;i=s.shift())await this.lookAt(i,t)};await Promise.all(Array.from({length:dt},a)),t===this.round&&(this.checkStray(),this.arm())}checkStray(){let e=this._stray.length;this._stray=tt(this._rows,this.only),this._stray.length&&!e&&(this._rows=this._rows.map(t=>this.only.has(t.preview.pack.id)?t:{...t,ticked:!1}))}async lookAt(e,t){let s=this._rows.find(a=>a.url===e);if(!(!this.hass||!s||t!==this.round)){if(this.limited)return this.set(e,a=>({...a,state:"failed",error:this.limited}));try{let a=await H(this.hass,e,s.id);if(t!==this.round)return;let i=this._rows.some(n=>n.url!==e&&n.ticked&&n.preview?.pack.id===a.pack.id);this.set(e,n=>{let h=Z(n,a,this.only.get(a.pack.id));return i?{...h,ticked:!1}:h})}catch(a){if(t!==this.round)return;let i=b(this.hass,a);a?.code==="rate_limited"&&(this.limited=i),this.set(e,n=>({...n,state:"failed",ticked:!1,error:i}))}}}disarm(){this.arming!==null&&clearTimeout(this.arming),this.arming=null,this._armed=!1}arm(){this.disarm(),this.arming=setTimeout(()=>{this.arming=null,this._armed=!0},ot)}busy(){return this._rows.some(e=>e.state==="loading"||e.state==="adding")}async add(e=P(this._rows)){if(!this.hass||!e.length)return;let t=this.hass,s=this.round,a=e.map(o=>o.url),i=e.map(at);for(let o of a)this.set(o,l=>({...l,state:"adding",asked:{commit:l.preview.origin.commit,warnings:l.preview.warnings,items:x(l)}}));let n;try{n=await j(t,i)}catch(o){let l={code:"",...o};n=i.map(u=>({pack_id:u.pack_id,ok:!1,error:l}))}let h=n.filter(o=>o.ok);s===this.round&&(a.forEach((o,l)=>{let u=n[l];this.set(o,c=>u?.ok?{...c,state:"added",ticked:!1}:{...c,state:"failed",ticked:!1,error:b(t,u?.error)})}),this._done=!0),h.some(o=>o.pack?.language&&o.pack.language===F(t.language))&&await U(t.language,t,!0),h.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),s===this.round&&(this.arm(),this.updateComplete.then(()=>this.focusTitle()))}async again(e){let t=this.round;this.limited=null,this.set(e,a=>({...a,state:"loading",error:void 0})),await this.look([e]);let s=this._rows.find(a=>a.url===e);t!==this.round||!s?.preview||s.state!=="ready"||!k(s)||!it(s,s.preview)||$(this._rows.filter(a=>a===s||a.state==="added"),s)||await this.add([s])}close(){this.dispatchEvent(new CustomEvent("adder-close",{bubbles:!0,composed:!0}))}render(){let e=P(this._rows),t=e.length,s=A(e.map(x)),a=!this._rows.some(n=>k(n)||n.state==="waiting"||n.state==="loading"||n.state==="adding"),i=_(this._rows,this.listed).length;return r`<section class="pa" aria-labelledby="pa-title">
      <h3 id="pa-title" tabindex="-1">${this.heading??this.t("add_title")}</h3>
      ${this._refused?r`<p class="pa-bad" role="alert">${this._refused==="many"?this.t("add_link_many",{n:y}):this.t("add_link_bad")}</p>`:r`<p class="pa-result" role="status">${this._done?this.result():d}</p>
            ${this._done?d:r`<p class="pa-sub">${this.link?`${this.t("add_link_from")} `:""}${a?d:this.t("add_hint")}</p>`}
            <ul class="pa-list" aria-busy=${this.busy()?"true":"false"}>
              ${this._rows.map((n,h)=>n.state==="waiting"?d:this.renderRow(n,h))}
            </ul>
            ${this._stray.map(n=>r`<p class="pa-bad" role="status">${this.t("add_stray",{pack:n})}</p>`)}`}
      <div class="pa-actions">
        ${this._refused||a?d:r`<button class="fp3d-btn fp3d-primary" ?disabled=${!t||!this._armed||this.busy()} @click=${()=>{this.add()}}>
              ${t===0?this.t("add_title"):s===1?this.t("add_item"):s?this.t("add_items",{n:s}):t===1?this.t("add_one"):this.t("add_many",{n:t})}
            </button>`}
        ${i&&!this.busy()?r`<button class="fp3d-btn pa-more" @click=${()=>{this.step()}}>${this.t("lib_more",{n:i})}</button>`:d}
        <button class="fp3d-btn" ?disabled=${this._rows.some(n=>n.state==="adding")} @click=${()=>this.close()}>${this.t(this._refused||this._done||a?"close":"cancel")}</button>
      </div>
    </section>`}result(){let e=this._rows.filter(i=>i.state==="added"),t=e.length,s=A(e.map(i=>i.asked?.items)),a=this._rows.filter(i=>i.state==="failed").length;return[s===1?this.t("add_done_item"):s?this.t("add_done_items",{n:s}):t===1?this.t("add_done_one"):t?this.t("add_done_many",{n:t}):"",a===1?this.t("add_failed_one"):a?this.t("add_failed_many",{n:a}):""].filter(Boolean).join(" ")}renderRow(e,t){let s=e.preview,a=k(e),i=a&&!e.ticked?$(this._rows,e):void 0;return r`<li class="pa-row ${e.state==="added"?"pa-ok":""}">
      <label class="pa-head">
        <input
          type="checkbox"
          .checked=${e.ticked||e.state==="adding"||e.state==="added"}
          ?disabled=${!a}
          aria-describedby="pa-about-${t}"
          @change=${n=>this._rows=et(this._rows,e.url,n.target.checked)}
        />
        <b>${e.name}</b>
        ${this.renderState(e)}
      </label>
      <div class="pa-about" id="pa-about-${t}">
        ${s?this.renderAbout(e,s):r`<span class="pa-sub">${e.url.replace(/^https:\/\/|\/tree\/.*$/g,"")}</span>`}
        ${e.unknown?r`<span class="pa-bad">${this.t("pi_unknown",{ids:e.unknown.join(", ")})}</span>`:d}
        ${i?r`<span class="pa-bad">${this.t("add_same")}</span>`:d}
        ${e.state==="failed"&&e.error?r`<span class="pa-bad">${e.error}</span>`:d}
      </div>
      ${e.state==="failed"?r`<button class="fp3d-btn pa-again" ?disabled=${this.busy()} aria-label=${`${this.t("pb_retry")}: ${e.name}`} @click=${()=>{this.again(e.url)}}>${this.t("pb_retry")}</button>`:d}
    </li>`}renderState(e){let t=e.state==="loading"?this.t("add_loading"):e.state==="adding"?this.t("add_adding"):e.state==="added"?`\u2713 ${this.t("add_added")}`:e.state==="ready"&&e.preview.installed&&!Y(e)&&!e.unknown?this.t("add_current"):"";return t?r`<span class="pa-state">${t}</span>`:d}renderAbout(e,t){let s=this.hass?.language??"en",a=t.origin,[i,n]=q(t.pack),h=this.t(i,{n,release:t.pack.release,licence:t.pack.licence}),o=(p,m)=>m.length?r`<li>
            ${this.t(p,{n:m.length})}: ${m.slice(0,R).map(rt=>g(rt,s)).join(", ")}${m.length>R?" \u2026":""}
          </li>`:d,l=t.changes,u=e.state==="added"||e.state==="ready"&&w(t),c=e.state==="ready"&&!w(t),f=c?G(t):[];f.length&&K(nt);let E=f.length||t.styles&&!t.installed?[]:l.added;return r`<span class="pa-sub">${t.pack.publisher} · ${h}</span>
      <span class="pa-sub">
        <a href=${a.url} target="_blank" rel="noreferrer noopener">github.com/${a.owner}/${a.repo}</a>
        · ${this.t("pp_commit")} ${N(a.commit)}${t.official===!1&&t.listed===!1?r` · <b>${this.t("add_unlisted")}</b>`:d}
      </span>
      ${t.installed&&c?r`<span class="pa-sub">${this.t("pp_now")} v${t.installed.release}${t.installed.whole===!1?` \xB7 ${this.t("pi_some",{n:t.installed.items?.length??0,total:t.pack.items})}`:""}</span>`:d}
      ${c?D(t).map(([p,m])=>r`<span class="pa-sub">${this.t(p,{n:m})}</span>`):d}
      ${t.styles?r`<span class="pa-styles">${t.styles.slice(0,R).map(p=>r`<span class="pa-sub">${B(t.pack,p)}${g(p,s)}${u?v(this,{kind:"style",id:I(t.pack,p).id},g(p,s)):d}</span>`)}</span>`:d}
      ${u&&t.pack.language?r`<span class="pa-use">${v(this,{kind:"language",id:t.pack.language},t.pack.name)}</span>`:d}
      ${c?t.warnings.map(p=>r`<span class="pa-bad">${this.t(`pp_warn_${p}`,W(t))}</span>`):d}
      ${f.length?r`<h3d-item-ticks fold .hass=${this.hass} .items=${f} .picks=${e.picks??new Set} @picked=${p=>this._rows=st(this._rows,e.url,p.detail.picks)}></h3d-item-ticks>`:d}
      ${c&&(E.length||l.changed.length||l.removed.length)?r`<details>
            <summary class="pa-sub">${this.t("add_what")}</summary>
            <ul class="pa-sub">
              ${o("pp_added",E)} ${o("pp_changed",l.changed)} ${o("pp_removed",l.removed)}
            </ul>
          </details>`:d}`}static styles=[z,L,X,T`
      :host {
        display: block;
      }
      .fp3d-btn {
        font: inherit;
        font-size: 1rem;
        font-weight: 600;
        min-height: 48px;
        padding: 6px 18px;
        color: var(--fp3d-text);
        background: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
        border: 1px solid var(--fp3d-line);
        border-radius: 15px;
        cursor: pointer;
      }
      .fp3d-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .fp3d-primary {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      h3 {
        margin: 0 0 4px;
        font-size: 1.125rem;
      }
      h3:focus {
        outline: none;
      }
      p {
        margin: 4px 0;
      }
      .pa-list {
        list-style: none;
        margin: 8px 0;
        padding: 0;
      }
      .pa-row {
        margin-bottom: 6px;
        padding: 8px 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .pa-ok {
        border-color: var(--fp3d-accent);
      }
      .pa-head {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 32px;
        cursor: pointer;
      }
      .pa-head b {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .pa-head input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .pa-state {
        flex: none;
        max-width: 50%;
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      .pa-ok .pa-state {
        color: var(--fp3d-success);
      }
      .pa-about {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin-inline-start: 30px;
        overflow-wrap: anywhere;
      }
      .pa-sub {
        color: var(--fp3d-muted);
        font-size: 0.875rem;
      }
      .pa-styles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
        gap: 6px;
        margin: 4px 0;
      }
      .pa-styles > .pa-sub {
        display: grid;
        align-content: start;
        gap: 6px;
      }
      .state {
        color: var(--fp3d-muted);
        font-size: 0.9375rem;
      }
      .go {
        border-color: currentColor;
        color: var(--fp3d-accent);
      }
      .pa-use {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 12px;
        margin-top: 8px;
      }
      .pa-bad {
        color: var(--fp3d-danger, #ff6b6b);
        font-size: 0.9375rem;
      }
      .pa-again {
        margin: 6px 0 0 30px;
      }
      .pa-result {
        font-size: 1rem;
        font-weight: 600;
      }
      .pa-result:empty {
        margin: 0;
      }
      /* in view under a long list: the button is what the person came for */
      .pa-actions {
        position: sticky;
        bottom: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px 0;
        background: var(--pa-under, var(--fp3d-chrome-solid));
      }
      details ul {
        margin: 2px 0;
        padding-inline-start: 18px;
      }
      summary {
        min-height: 44px;
        padding: 11px 0;
        box-sizing: border-box;
        cursor: pointer;
        padding: 4px 0;
      }
      a {
        color: var(--fp3d-accent);
      }
    `]};S("h3d-pack-adder",C);export{C as PackAdder};
