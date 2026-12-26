import{a as n}from"./home-3d-editor-chunk-62I7SOLJ.js";import{c as b}from"./home-3d-editor-chunk-3LWRBFAR.js";import"./home-3d-editor-chunk-B7DLSLQS.js";import{T as g}from"./home-3d-editor-chunk-WDD7UNLK.js";import{g as f,h as o}from"./home-3d-editor-chunk-DSBSDK5Z.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{l as v}from"./home-3d-editor-chunk-MD5DV5LV.js";import"./home-3d-editor-chunk-TQCHIECN.js";import{j as d,k as m}from"./home-3d-editor-chunk-S2PACXSU.js";import{a as c}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-PB7FSMSB.js";import{b as _}from"./home-3d-editor-chunk-7JF7EJW5.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{i as u}from"./home-3d-editor-chunk-WQRZOCJ3.js";import"./home-3d-editor-chunk-SSQVEAZZ.js";import"./home-3d-editor-chunk-GDDXIJFP.js";import"./home-3d-editor-chunk-FLA44D5B.js";import{b as h,c as r,f as a,i as l}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var p=class extends l{static properties={hass:{attribute:!1},pack:{attribute:!1},_items:{state:!0},_picks:{state:!0},_busy:{state:!0},_error:{state:!0}};here=new Set;constructor(){super(),this._items=null,this._picks=new Set,this._busy=!1,this._error=null}t(t,e){return u(this.hass,t,e)}async open(){if(!(!this.hass||!this.pack)){this._busy=!0,this._error=null;try{let t=await f(this.hass,this.pack.id),e=t?.chosen&&new Set(t.chosen);this._items=t?.items??[],this.here=this._picks=new Set(this._items.map(s=>s.id).filter(s=>!e||e.has(s)))}catch(t){this._error=n(this.hass,t)}finally{this._busy=!1}await this.updateComplete,this.renderRoot?.querySelector("[tabindex]")?.focus()}}close(){this._items=null,this.updateComplete?.then(()=>this.renderRoot?.querySelector(".pc-choose")?.focus())}save(){if(!this._picks.size){this.dispatchEvent(new CustomEvent("pack-remove",{bubbles:!0,composed:!0}));return}let t=[...this._picks].filter(s=>!this.here.has(s)),e=[...this.here].filter(s=>!this._picks.has(s));return!t.length&&!e.length?this.close():this.change({...t.length?{add:t}:{},...e.length?{remove:e}:{}})}async change(t){if(!this.hass||!this.pack)return;let{hass:e,pack:s}=this;this._busy=!0,this._error=null;try{try{await o(e,s.id,t)}catch(i){let{code:k,message:y}=i??{};if(k!=="removes_placed")throw i;if(!await b(this.t("pi_placed",{items:this.names(y??"")}),{ok:this.t("pack_remove"),cancel:this.t("cancel"),danger:!0}))return;await o(e,s.id,{...t,confirm:!0})}this.close(),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._error=n(e,i)}finally{this._busy=!1}}names(t){let e=this.hass?.language??"en";return t.split(", ").map(s=>this._items?.find(i=>i.id===s)??{id:s,name:{}}).map(s=>v(s,e)).join(", ")}render(){if(!this.pack)return a;let t=this._error?r`<p class="pc-bad" role="alert">${this._error}</p>`:a;return this._items?(_(g),r`<div class="pc-list" role="group" tabindex="-1" aria-label=${`${this.t("pi_choose")}: ${this.pack.name}`}>
      <p class="pc-sub" role="status">${this.t("pi_some",{n:this._picks.size,total:this._items.length})}</p>
      <fp3d-item-ticks .hass=${this.hass} .items=${this._items} .picks=${this._picks} ?disabled=${this._busy} @picked=${e=>this._picks=e.detail.picks}></fp3d-item-ticks>
      ${t}
      <div class="pc-bar">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${()=>{this.save()}}>${this.t("ie_save")}</button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>this.close()}>${this.t("cancel")}</button>
      </div>
    </div>`):r`<div class="pc-bar">
          ${this.pack.total?r`<button class="fp3d-btn" ?disabled=${this._busy} aria-label=${`${this.t("pi_add_all")}: ${this.pack.name}`} @click=${()=>{this.change({all:!0})}}>${this.t("pi_add_all")}</button>`:a}
          <button class="fp3d-btn pc-choose" ?disabled=${this._busy} aria-label=${`${this.t("pi_choose")}: ${this.pack.name}`} @click=${()=>{this.open()}}>${this.t("pi_choose")}</button>
        </div>
        ${t}`}static styles=[d,m,h`
      :host {
        display: block;
      }
      p {
        margin: 4px 0;
        font-size: 12px;
      }
      .pc-list:focus {
        outline: none;
      }
      .pc-sub {
        color: var(--fp3d-muted);
      }
      .pc-bad {
        color: var(--fp3d-danger, #ff6b6b);
      }
      .pc-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 6px 0;
      }
      .fp3d-btn {
        min-height: 34px;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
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
      /* on the Extensions page (#818), among its large buttons */
      :host([roomy]) .fp3d-btn {
        min-height: 48px;
        padding: 6px 18px;
        border-radius: 15px;
        font-size: 1rem;
        font-weight: 600;
      }
      :host([roomy]) .pc-bar {
        margin: 0;
      }
      @media (pointer: coarse) {
        .fp3d-btn {
          min-height: var(--fp3d-touch, 44px);
        }
      }
    `]};c("fp3d-pack-choice",p);export{p as PackChoice};
