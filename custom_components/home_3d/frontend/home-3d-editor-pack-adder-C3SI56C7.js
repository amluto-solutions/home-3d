import{A as G,b as H,h as _,i as K,j as W,m as q,n as b,o as m,p as f,q as D,r as N,s as U,t as k,u as B,v as V,w as v,x as y,y as w,z as X}from"./home-3d-editor-chunk-3KSZLAIR.js";import{a as F}from"./home-3d-editor-chunk-WX2PHQUL.js";import{a as g}from"./home-3d-editor-chunk-NEQMYQCZ.js";import{r as J}from"./home-3d-editor-chunk-UVIMW2SZ.js";import{h as L,i as O,j}from"./home-3d-editor-chunk-ACHKLHET.js";import{o as S,p as I}from"./home-3d-editor-chunk-Z5D3EWDQ.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-N7SYZFWF.js";import"./home-3d-editor-chunk-6EB6V4QR.js";import{f as R,g as E}from"./home-3d-editor-chunk-OSKN52GU.js";import{a as x}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{b as C,d as T,e as M}from"./home-3d-editor-chunk-QK7MIJJN.js";import"./home-3d-editor-chunk-SZOPN5XJ.js";import{b as z}from"./home-3d-editor-chunk-YSUHLGFR.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-UZNVA3O4.js";import{b as A,c as r,f as d,h as P}from"./home-3d-editor-chunk-GGWVF3HT.js";var Z=2,tt=800,Q=12,$=class extends P{static properties={hass:{attribute:!1},wanted:{attribute:!1},link:{attribute:!1},heading:{attribute:!1},_rows:{state:!0},_refused:{state:!0},_armed:{state:!0},_done:{state:!0},_stray:{state:!0}};only=new Map;arming=null;round=0;listed=[];limited=null;constructor(){super(),this.wanted=null,this.link=null,this.heading=null,this._rows=[],this._refused=null,this._armed=!1,this._done=!1,this._stray=[]}shownFor=null;willUpdate(){let t=this.link??this.wanted;if(!this.hass||!t||t===this.shownFor)return;this.shownFor=t;let e=typeof t=="string"?K(t):t.slice(0,_);this.round++,this.limited=null,this._done=!1,this._refused=typeof e=="string"?e:null,this._stray=[];let a=typeof t=="string"?W(t):new Map(t.flatMap(s=>s.id&&s.only?[[s.id,s.only]]:[]));this.only=a==="bad"?new Map:a,this._rows=typeof e=="string"?[]:e.map(s=>({...s,state:"waiting",ticked:!1})),this.begin()}firstUpdated(){this.focusTitle()}connectedCallback(){super.connectedCallback(),this._rows.length&&this.resume()}resume(){if(this._rows.every(e=>e.state==="waiting"))return void this.begin();let t=this._rows.filter(e=>e.state==="loading"||e.state==="adding").map(e=>e.url);for(let e of t)this.set(e,a=>({...a,state:"loading",asked:void 0}));this.look(t)}disconnectedCallback(){super.disconnectedCallback(),this.round++,this.disarm()}focusTitle(){this.renderRoot?.querySelector?.("h3")?.focus()}t(t,e){return M(this.hass,t,e)}set(t,e){this._rows=this._rows.map(a=>a.url===t?e(a):a)}async begin(){let t=this.round;if(this.listed=[],m(this._rows,[]).length<this._rows.length)try{this.listed=(await H(this.hass)).packs}catch{}t===this.round&&await this.step()}async step(){this.limited=null;let t=m(this._rows,this.listed);for(let e of t)this.set(e,a=>({...a,state:"loading"}));await this.look(t)}async look(t){let e=this.round,a=[...t];this.disarm();let s=async()=>{for(let n=a.shift();n!==void 0;n=a.shift())await this.lookAt(n,e)};await Promise.all(Array.from({length:Z},s)),e===this.round&&(this.checkStray(),this.arm())}checkStray(){let t=this._stray.length;this._stray=U(this._rows,this.only),this._stray.length&&!t&&(this._rows=this._rows.map(e=>this.only.has(e.preview.pack.id)?e:{...e,ticked:!1}))}async lookAt(t,e){let a=this._rows.find(s=>s.url===t);if(!(!this.hass||!a||e!==this.round)){if(this.limited)return this.set(t,s=>({...s,state:"failed",error:this.limited}));try{let s=await I(this.hass,t,a.id);if(e!==this.round)return;let n=this._rows.some(i=>i.url!==t&&i.ticked&&i.preview?.pack.id===s.pack.id);this.set(t,i=>{let l=N(i,s,this.only.get(s.pack.id));return n?{...l,ticked:!1}:l})}catch(s){if(e!==this.round)return;let n=g(this.hass,s);s?.code==="rate_limited"&&(this.limited=n),this.set(t,i=>({...i,state:"failed",ticked:!1,error:n}))}}}disarm(){this.arming!==null&&clearTimeout(this.arming),this.arming=null,this._armed=!1}arm(){this.disarm(),this.arming=setTimeout(()=>{this.arming=null,this._armed=!0},tt)}busy(){return this._rows.some(t=>t.state==="loading"||t.state==="adding")}async add(t=w(this._rows)){if(!this.hass||!t.length)return;let e=this.hass,a=this.round,s=t.map(o=>o.url),n=t.map(X);for(let o of s)this.set(o,p=>({...p,state:"adding",asked:{commit:p.preview.origin.commit,warnings:p.preview.warnings,items:v(p)}}));let i;try{i=await S(e,n)}catch(o){let p={code:"",...o};i=n.map(c=>({pack_id:c.pack_id,ok:!1,error:p}))}let l=i.filter(o=>o.ok);a===this.round&&(s.forEach((o,p)=>{let c=i[p];this.set(o,h=>c?.ok?{...h,state:"added",ticked:!1}:{...h,state:"failed",ticked:!1,error:g(e,c?.error)})}),this._done=!0),l.some(o=>o.pack?.language&&o.pack.language===C(e.language))&&await T(e.language,e,!0),l.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),a===this.round&&(this.arm(),this.updateComplete.then(()=>this.focusTitle()))}async again(t){let e=this.round;this.limited=null,this.set(t,s=>({...s,state:"loading",error:void 0})),await this.look([t]);let a=this._rows.find(s=>s.url===t);e!==this.round||!a?.preview||a.state!=="ready"||!f(a)||!G(a,a.preview)||k(this._rows.filter(s=>s===a||s.state==="added"),a)||await this.add([a])}close(){this.dispatchEvent(new CustomEvent("adder-close",{bubbles:!0,composed:!0}))}render(){let t=w(this._rows),e=t.length,a=y(t.map(v)),s=!this._rows.some(i=>f(i)||i.state==="waiting"||i.state==="loading"||i.state==="adding"),n=m(this._rows,this.listed).length;return r`<section class="pa" aria-labelledby="pa-title">
      <h3 id="pa-title" tabindex="-1">${this.heading??this.t("add_title")}</h3>
      ${this._refused?r`<p class="pa-bad" role="alert">${this._refused==="many"?this.t("add_link_many",{n:_}):this.t("add_link_bad")}</p>`:r`<p class="pa-result" role="status">${this._done?this.result():d}</p>
            ${this._done?d:r`<p class="pa-sub">${this.link?`${this.t("add_link_from")} `:""}${s?d:this.t("add_hint")}</p>`}
            <ul class="pa-list" aria-busy=${this.busy()?"true":"false"}>
              ${this._rows.map((i,l)=>i.state==="waiting"?d:this.renderRow(i,l))}
            </ul>
            ${this._stray.map(i=>r`<p class="pa-bad" role="status">${this.t("add_stray",{pack:i})}</p>`)}`}
      <div class="pa-actions">
        ${this._refused||s?d:r`<button class="fp3d-btn fp3d-primary" ?disabled=${!e||!this._armed||this.busy()} @click=${()=>{this.add()}}>
              ${e===0?this.t("add_title"):a===1?this.t("add_item"):a?this.t("add_items",{n:a}):e===1?this.t("add_one"):this.t("add_many",{n:e})}
            </button>`}
        ${n&&!this.busy()?r`<button class="fp3d-btn pa-more" @click=${()=>{this.step()}}>${this.t("lib_more",{n})}</button>`:d}
        <button class="fp3d-btn" ?disabled=${this._rows.some(i=>i.state==="adding")} @click=${()=>this.close()}>${this.t(this._refused||this._done||s?"close":"cancel")}</button>
      </div>
    </section>`}result(){let t=this._rows.filter(n=>n.state==="added"),e=t.length,a=y(t.map(n=>n.asked?.items)),s=this._rows.filter(n=>n.state==="failed").length;return[a===1?this.t("add_done_item"):a?this.t("add_done_items",{n:a}):e===1?this.t("add_done_one"):e?this.t("add_done_many",{n:e}):"",s===1?this.t("add_failed_one"):s?this.t("add_failed_many",{n:s}):""].filter(Boolean).join(" ")}renderRow(t,e){let a=t.preview,s=f(t),n=s&&!t.ticked?k(this._rows,t):void 0;return r`<li class="pa-row ${t.state==="added"?"pa-ok":""}">
      <label class="pa-head">
        <input
          type="checkbox"
          .checked=${t.ticked||t.state==="adding"||t.state==="added"}
          ?disabled=${!s}
          aria-describedby="pa-about-${e}"
          @change=${i=>this._rows=B(this._rows,t.url,i.target.checked)}
        />
        <b>${t.name}</b>
        ${this.renderState(t)}
      </label>
      <div class="pa-about" id="pa-about-${e}">
        ${a?this.renderAbout(t,a):r`<span class="pa-sub">${t.url.replace(/^https:\/\/|\/tree\/.*$/g,"")}</span>`}
        ${t.unknown?r`<span class="pa-bad">${this.t("pi_unknown",{ids:t.unknown.join(", ")})}</span>`:d}
        ${n?r`<span class="pa-bad">${this.t("add_same")}</span>`:d}
        ${t.state==="failed"&&t.error?r`<span class="pa-bad">${t.error}</span>`:d}
      </div>
      ${t.state==="failed"?r`<button class="fp3d-btn pa-again" ?disabled=${this.busy()} aria-label=${`${this.t("pb_retry")}: ${t.name}`} @click=${()=>{this.again(t.url)}}>${this.t("pb_retry")}</button>`:d}
    </li>`}renderState(t){let e=t.state==="loading"?this.t("add_loading"):t.state==="adding"?this.t("add_adding"):t.state==="added"?`\u2713 ${this.t("add_added")}`:t.state==="ready"&&t.preview.installed&&!D(t)&&!t.unknown?this.t("add_current"):"";return e?r`<span class="pa-state">${e}</span>`:d}renderAbout(t,e){let a=this.hass?.language??"en",s=e.origin,n=e.pack.kind==="language"?this.t("pb_meta_texts",{n:e.pack.texts??0,release:e.pack.release,licence:e.pack.licence}):this.t("pb_meta",{n:e.pack.items,release:e.pack.release,licence:e.pack.licence}),i=(h,u)=>u.length?r`<li>
            ${this.t(h,{n:u.length})}: ${u.slice(0,Q).map(Y=>j(Y,a)).join(", ")}${u.length>Q?" \u2026":""}
          </li>`:d,l=e.changes,o=t.state==="ready"&&!q(e),p=o&&!b(e)?F(e):[];p.length&&z(J);let c=p.length?[]:l.added;return r`<span class="pa-sub">${e.pack.publisher} · ${n}</span>
      <span class="pa-sub">
        <a href=${s.url} target="_blank" rel="noreferrer noopener">github.com/${s.owner}/${s.repo}</a>
        · ${this.t("pp_commit")} ${O(s.commit)}${e.official===!1&&e.listed===!1?r` · <b>${this.t("add_unlisted")}</b>`:d}
      </span>
      ${e.installed&&o?r`<span class="pa-sub">${this.t("pp_now")} v${e.installed.release}${e.installed.whole===!1?` \xB7 ${this.t("pi_some",{n:e.installed.items?.length??0,total:e.pack.items})}`:""}</span>`:d}
      ${o&&b(e)?r`<span class="pa-bad">${this.t("pack_error_language_alone")}</span>`:d}
      ${o?e.warnings.map(h=>r`<span class="pa-bad">${this.t(`pp_warn_${h}`,L(e))}</span>`):d}
      ${p.length?r`<fp3d-item-ticks fold .hass=${this.hass} .items=${p} .picks=${t.picks??new Set} @picked=${h=>this._rows=V(this._rows,t.url,h.detail.picks)}></fp3d-item-ticks>`:d}
      ${o&&(c.length||l.changed.length||l.removed.length)?r`<details>
            <summary class="pa-sub">${this.t("add_what")}</summary>
            <ul class="pa-sub">
              ${i("pp_added",c)} ${i("pp_changed",l.changed)} ${i("pp_removed",l.removed)}
            </ul>
          </details>`:d}`}static styles=[R,E,A`
      :host {
        display: block;
      }
      .fp3d-btn {
        font: inherit;
        font-size: 13px;
        min-height: 36px;
        padding: 0 14px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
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
        font-size: 16px;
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
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .pa-ok .pa-state {
        color: var(--fp3d-accent);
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
        font-size: 12px;
      }
      .pa-bad {
        color: var(--fp3d-danger, #ff6b6b);
        font-size: 13px;
      }
      .pa-again {
        margin: 6px 0 0 30px;
      }
      .pa-result {
        font-size: 14px;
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
        background: var(--fp3d-chrome-solid);
      }
      details ul {
        margin: 2px 0;
        padding-inline-start: 18px;
      }
      summary {
        cursor: pointer;
        padding: 4px 0;
      }
      a {
        color: var(--fp3d-accent);
      }
    `]};x("fp3d-pack-adder",$);export{$ as PackAdder};
