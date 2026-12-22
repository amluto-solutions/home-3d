import{b as M,h as g,i as S,l as b,m as F,n as u,o as m,p as H,q as _,r as K,s as v,t as j,u as q}from"./home-3d-editor-chunk-7SBD72YP.js";import{a as f}from"./home-3d-editor-chunk-P5DW3IUS.js";import{h as I,i as z,j as L}from"./home-3d-editor-chunk-ACHKLHET.js";import{m as T,n as C}from"./home-3d-editor-chunk-GMD7IIM4.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-6EB6V4QR.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{b as P,d as R,e as E}from"./home-3d-editor-chunk-7SUDUCO3.js";import"./home-3d-editor-chunk-UZNVA3O4.js";import{f as x,g as A}from"./home-3d-editor-chunk-EJAOI7SH.js";import{a as w}from"./home-3d-editor-chunk-TAAEQO2A.js";import{b as $,c as r,f as o,h as y}from"./home-3d-editor-chunk-GGWVF3HT.js";var N=2,U=800,D=12,k=class extends y{static properties={hass:{attribute:!1},wanted:{attribute:!1},link:{attribute:!1},heading:{attribute:!1},_rows:{state:!0},_refused:{state:!0},_armed:{state:!0},_done:{state:!0}};arming=null;round=0;listed=[];limited=null;constructor(){super(),this.wanted=null,this.link=null,this.heading=null,this._rows=[],this._refused=null,this._armed=!1,this._done=!1}shownFor=null;willUpdate(){let t=this.link??this.wanted;if(!this.hass||!t||t===this.shownFor)return;this.shownFor=t;let e=typeof t=="string"?S(t):t.slice(0,g);this.round++,this.limited=null,this._done=!1,this._refused=typeof e=="string"?e:null,this._rows=typeof e=="string"?[]:e.map(s=>({...s,state:"waiting",ticked:!1})),this.begin()}firstUpdated(){this.focusTitle()}connectedCallback(){super.connectedCallback(),this._rows.length&&this.resume()}resume(){if(this._rows.every(e=>e.state==="waiting"))return void this.begin();let t=this._rows.filter(e=>e.state==="loading"||e.state==="adding").map(e=>e.url);for(let e of t)this.set(e,s=>({...s,state:"loading",asked:void 0}));this.look(t)}disconnectedCallback(){super.disconnectedCallback(),this.round++,this.disarm()}focusTitle(){this.renderRoot?.querySelector?.("h3")?.focus()}t(t,e){return E(this.hass,t,e)}set(t,e){this._rows=this._rows.map(s=>s.url===t?e(s):s)}async begin(){let t=this.round;if(this.listed=[],u(this._rows,[]).length<this._rows.length)try{this.listed=(await M(this.hass)).packs}catch{}t===this.round&&await this.step()}async step(){this.limited=null;let t=u(this._rows,this.listed);for(let e of t)this.set(e,s=>({...s,state:"loading"}));await this.look(t)}async look(t){let e=this.round,s=[...t];this.disarm();let a=async()=>{for(let i=s.shift();i!==void 0;i=s.shift())await this.lookAt(i,e)};await Promise.all(Array.from({length:N},a)),e===this.round&&this.arm()}async lookAt(t,e){let s=this._rows.find(a=>a.url===t);if(!(!this.hass||!s||e!==this.round)){if(this.limited)return this.set(t,a=>({...a,state:"failed",error:this.limited}));try{let a=await C(this.hass,t,s.id);if(e!==this.round)return;let i=this._rows.some(n=>n.url!==t&&n.ticked&&n.preview?.pack.id===a.pack.id);this.set(t,n=>{let l=H(n,a);return i?{...l,ticked:!1}:l})}catch(a){if(e!==this.round)return;let i=f(this.hass,a);a?.code==="rate_limited"&&(this.limited=i),this.set(t,n=>({...n,state:"failed",ticked:!1,error:i}))}}}disarm(){this.arming!==null&&clearTimeout(this.arming),this.arming=null,this._armed=!1}arm(){this.disarm(),this.arming=setTimeout(()=>{this.arming=null,this._armed=!0},U)}busy(){return this._rows.some(t=>t.state==="loading"||t.state==="adding")}async add(t=v(this._rows)){if(!this.hass||!t.length)return;let e=this.hass,s=this.round,a=t.map(d=>d.url),i=t.map(j);for(let d of a)this.set(d,p=>({...p,state:"adding",asked:{commit:p.preview.origin.commit,warnings:p.preview.warnings}}));let n;try{n=await T(e,i)}catch(d){let p={code:"",...d};n=i.map(c=>({pack_id:c.pack_id,ok:!1,error:p}))}let l=n.filter(d=>d.ok);s===this.round&&(a.forEach((d,p)=>{let c=n[p];this.set(d,h=>c?.ok?{...h,state:"added",ticked:!1}:{...h,state:"failed",ticked:!1,error:f(e,c?.error)})}),this._done=!0),l.some(d=>d.pack?.language&&d.pack.language===P(e.language))&&await R(e.language,e,!0),l.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),s===this.round&&(this.arm(),this.updateComplete.then(()=>this.focusTitle()))}async again(t){let e=this.round;this.limited=null,this.set(t,a=>({...a,state:"loading",error:void 0})),await this.look([t]);let s=this._rows.find(a=>a.url===t);e!==this.round||!s?.preview||s.state!=="ready"||!m(s)||!q(s,s.preview)||_(this._rows.filter(a=>a===s||a.state==="added"),s)||await this.add([s])}close(){this.dispatchEvent(new CustomEvent("adder-close",{bubbles:!0,composed:!0}))}render(){let e=v(this._rows).length,s=!this._rows.some(i=>m(i)||i.state==="waiting"||i.state==="loading"||i.state==="adding"),a=u(this._rows,this.listed).length;return r`<section class="pa" aria-labelledby="pa-title">
      <h3 id="pa-title" tabindex="-1">${this.heading??this.t("add_title")}</h3>
      ${this._refused?r`<p class="pa-bad" role="alert">${this._refused==="many"?this.t("add_link_many",{n:g}):this.t("add_link_bad")}</p>`:r`<p class="pa-result" role="status">${this._done?this.result():o}</p>
            ${this._done?o:r`<p class="pa-sub">${this.link?`${this.t("add_link_from")} `:""}${s?o:this.t("add_hint")}</p>`}
            <ul class="pa-list" aria-busy=${this.busy()?"true":"false"}>
              ${this._rows.map((i,n)=>i.state==="waiting"?o:this.renderRow(i,n))}
            </ul>`}
      <div class="pa-actions">
        ${this._refused||s?o:r`<button class="fp3d-btn fp3d-primary" ?disabled=${!e||!this._armed||this.busy()} @click=${()=>{this.add()}}>
              ${e===0?this.t("add_title"):e===1?this.t("add_one"):this.t("add_many",{n:e})}
            </button>`}
        ${a&&!this.busy()?r`<button class="fp3d-btn pa-more" @click=${()=>{this.step()}}>${this.t("lib_more",{n:a})}</button>`:o}
        <button class="fp3d-btn" ?disabled=${this._rows.some(i=>i.state==="adding")} @click=${()=>this.close()}>${this.t(this._refused||this._done||s?"close":"cancel")}</button>
      </div>
    </section>`}result(){let t=this._rows.filter(s=>s.state==="added").length,e=this._rows.filter(s=>s.state==="failed").length;return[t===1?this.t("add_done_one"):t?this.t("add_done_many",{n:t}):"",e===1?this.t("add_failed_one"):e?this.t("add_failed_many",{n:e}):""].filter(Boolean).join(" ")}renderRow(t,e){let s=t.preview,a=m(t),i=a&&!t.ticked?_(this._rows,t):void 0;return r`<li class="pa-row ${t.state==="added"?"pa-ok":""}">
      <label class="pa-head">
        <input
          type="checkbox"
          .checked=${t.ticked||t.state==="adding"||t.state==="added"}
          ?disabled=${!a}
          aria-describedby="pa-about-${e}"
          @change=${n=>this._rows=K(this._rows,t.url,n.target.checked)}
        />
        <b>${t.name}</b>
        ${this.renderState(t)}
      </label>
      <div class="pa-about" id="pa-about-${e}">
        ${s?this.renderAbout(t,s):r`<span class="pa-sub">${t.url.replace(/^https:\/\/|\/tree\/.*$/g,"")}</span>`}
        ${i?r`<span class="pa-bad">${this.t("add_same")}</span>`:o}
        ${t.state==="failed"&&t.error?r`<span class="pa-bad">${t.error}</span>`:o}
      </div>
      ${t.state==="failed"?r`<button class="fp3d-btn pa-again" ?disabled=${this.busy()} aria-label=${`${this.t("pb_retry")}: ${t.name}`} @click=${()=>{this.again(t.url)}}>${this.t("pb_retry")}</button>`:o}
    </li>`}renderState(t){let e=t.state==="loading"?this.t("add_loading"):t.state==="adding"?this.t("add_adding"):t.state==="added"?`\u2713 ${this.t("add_added")}`:t.state==="ready"&&b(t.preview)?this.t("add_current"):"";return e?r`<span class="pa-state">${e}</span>`:o}renderAbout(t,e){let s=this.hass?.language??"en",a=e.origin,i=e.pack.kind==="language"?this.t("pb_meta_texts",{n:e.pack.texts??0,release:e.pack.release,licence:e.pack.licence}):this.t("pb_meta",{n:e.pack.items,release:e.pack.release,licence:e.pack.licence}),n=(p,c)=>c.length?r`<li>
            ${this.t(p,{n:c.length})}: ${c.slice(0,D).map(h=>L(h,s)).join(", ")}${c.length>D?" \u2026":""}
          </li>`:o,l=e.changes,d=t.state==="ready"&&!b(e);return r`<span class="pa-sub">${e.pack.publisher} · ${i}</span>
      <span class="pa-sub">
        <a href=${a.url} target="_blank" rel="noreferrer noopener">github.com/${a.owner}/${a.repo}</a>
        · ${this.t("pp_commit")} ${z(a.commit)}${e.official===!1&&e.listed===!1?r` · <b>${this.t("add_unlisted")}</b>`:o}
      </span>
      ${e.installed&&d?r`<span class="pa-sub">${this.t("pp_now")} v${e.installed.release}</span>`:o}
      ${d&&F(e)?r`<span class="pa-bad">${this.t("pack_error_language_alone")}</span>`:o}
      ${d?e.warnings.map(p=>r`<span class="pa-bad">${this.t(`pp_warn_${p}`,I(e))}</span>`):o}
      ${d&&(l.added.length||l.changed.length||l.removed.length)?r`<details>
            <summary class="pa-sub">${this.t("add_what")}</summary>
            <ul class="pa-sub">
              ${n("pp_added",l.added)} ${n("pp_changed",l.changed)} ${n("pp_removed",l.removed)}
            </ul>
          </details>`:o}`}static styles=[x,A,$`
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
      .pa-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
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
    `]};w("fp3d-pack-adder",k);export{k as PackAdder};
