import{l as u}from"./home-3d-editor-chunk-MD5DV5LV.js";import{j as h,k as c}from"./home-3d-editor-chunk-S2PACXSU.js";import{a as l}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{i as m}from"./home-3d-editor-chunk-WQRZOCJ3.js";import"./home-3d-editor-chunk-SSQVEAZZ.js";import{b as p,c as r,f as n,i as d}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var x=13,f=5,b=o=>o.normalize("NFD").replace(new RegExp("\\p{M}","gu"),"").toLowerCase(),a=class extends d{static properties={hass:{attribute:!1},items:{attribute:!1},picks:{attribute:!1},fold:{type:Boolean},disabled:{type:Boolean},_query:{state:!0},_open:{state:!0}};constructor(){super(),this.items=[],this.picks=new Set,this.fold=!1,this.disabled=!1,this._query="",this._open=!1}t(e,s){return m(this.hass,e,s)}name(e){return u(e,this.hass?.language??"en")}shown(){let e=b(this._query).split(/\s+/).filter(Boolean);return e.length?this.items.filter(s=>{let t=b(`${this.name(s)} ${s.name.en??""} ${s.id}`);return e.every(i=>t.includes(i))}):this.items}set(e,s){let t=new Set(this.picks);for(let i of e)s?t.add(i):t.delete(i);this.picks=t,this.dispatchEvent(new CustomEvent("picked",{detail:{picks:t},bubbles:!0,composed:!0}))}render(){if(!this.fold)return this.renderList();let e=this.items.filter(t=>this.picks.has(t.id)),s=e.length>0&&e.length<this.items.length;return r`<p class="it-sub">
        ${this.t("pi_some",{n:e.length,total:this.items.length})}${s?`: ${e.slice(0,f).map(t=>this.name(t)).join(", ")}${e.length>f?" \u2026":""}`:""}
      </p>
      <details @toggle=${t=>this._open=t.target.open}>
        <summary>${this.t("pi_choose")}</summary>
        ${this._open?this.renderList():n}
      </details>`}renderList(){let e=this.shown(),s=e.map(i=>i.id),t=s.some(i=>!this.picks.has(i));return r`<div class="it-bar">
        ${this.items.length>=x?r`<input type="search" .value=${this._query} placeholder=${this.t("pi_search")} aria-label=${this.t("pi_search")} @input=${i=>this._query=i.target.value} />`:n}
        <button class="fp3d-btn" ?disabled=${this.disabled||!s.length} @click=${()=>this.set(s,t)}>${this.t(t?"pi_all":"pi_none")}</button>
      </div>
      ${e.length?r`<ul class="it-list" aria-label=${this.t("pi_choose")}>
            ${e.map(i=>r`<li>
                <label>
                  <input type="checkbox" .checked=${this.picks.has(i.id)} ?disabled=${this.disabled} @change=${g=>this.set([i.id],g.target.checked)} />
                  <span>${this.name(i)}</span>
                </label>
              </li>`)}
          </ul>`:r`<p class="it-sub" role="status">${this.t("furniture_search_none")}</p>`}`}static styles=[h,c,p`
      :host {
        display: block;
      }
      p {
        margin: 2px 0;
      }
      .it-sub,
      summary {
        color: var(--fp3d-muted);
        font-size: 12px;
        overflow-wrap: anywhere;
      }
      summary {
        padding: 6px 0;
        cursor: pointer;
      }
      .it-bar {
        display: flex;
        gap: 8px;
        margin: 6px 0;
      }
      .it-bar input {
        flex: 1;
        min-width: 0;
        min-height: 34px;
        padding: 0 10px;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
      }
      .fp3d-btn {
        flex: none;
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
      .it-list {
        margin: 0;
        padding: 4px 8px;
        max-height: min(320px, 45vh);
        overflow-y: auto;
        overscroll-behavior: contain;
        list-style: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
      }
      .it-list label {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 32px;
        font-size: 13px;
        cursor: pointer;
      }
      .it-list input {
        flex: none;
        width: 18px;
        height: 18px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .it-list span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      @media (pointer: coarse) {
        .it-list label,
        .it-bar > * {
          min-height: var(--fp3d-touch, 44px);
          box-sizing: border-box;
        }
        summary {
          padding: 14px 0;
        }
      }
    `]};l("fp3d-item-ticks",a);export{a as ItemTicks};
