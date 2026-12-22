import{a as z,b as M,c as d,d as O,e as A,f as F,g as U,j as R,k as K}from"./home-3d-editor-chunk-7SBD72YP.js";import{a as H}from"./home-3d-editor-chunk-P5DW3IUS.js";import{c as h,s as W}from"./home-3d-editor-chunk-AAIAU2D5.js";import{a as C,h as L,i as T,j as q}from"./home-3d-editor-chunk-ACHKLHET.js";import{l as w,n as y,o as P,p as I,u as E}from"./home-3d-editor-chunk-GMD7IIM4.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-N7SYZFWF.js";import"./home-3d-editor-chunk-6EB6V4QR.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{b as $,d as x,e as k}from"./home-3d-editor-chunk-7SUDUCO3.js";import{b as S}from"./home-3d-editor-chunk-YSUHLGFR.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-UZNVA3O4.js";import{b as c}from"./home-3d-editor-chunk-A74QUOUQ.js";import{f as _,g as v}from"./home-3d-editor-chunk-EJAOI7SH.js";import{a as m}from"./home-3d-editor-chunk-TAAEQO2A.js";import{b as g,c as s,f as n,h as f}from"./home-3d-editor-chunk-GGWVF3HT.js";var u=96,G=new Map,b=class extends f{static properties={hass:{attribute:!1},packs:{attribute:!1},picture:{attribute:!1},want:{attribute:!1},_index:{state:!0},_failed:{state:!0},_loading:{state:!0},_query:{state:!0},_category:{state:!0},_publisher:{state:!0},_open:{state:!0},_preview:{state:!0},_busy:{state:!0},_msg:{state:!0},_drawn:{state:!0},_source:{state:!0},_set:{state:!0}};drawing=new Set;constructor(){super(),this.packs=[],this.picture=null,this.want=null,this._index=null,this._failed=!1,this._loading=!1,this._query="",this._category=null,this._publisher=null,this._open=null,this._preview=null,this._busy=!1,this._msg=null,this._drawn=0,this._source=null,this._set=null}asked=!1;willUpdate(){!this.asked&&this.hass&&(this.asked=!0,this.load(!1))}t(e,t){return k(this.hass,e,t)}async load(e){if(this.hass){this._loading=!0;try{this._index=await M(this.hass,e),this._failed=!1}catch{this._failed=!this._index}finally{this._loading=!1}await this.openWanted()}}async openWanted(){let e=this.want;if(!e)return;if(!this._index)return await this.updateComplete,this.renderRoot.querySelector("button")?.focus();this.want=null;let t=this._index.packs.find(a=>a.id===e);this.openPack(t?e:null),t?d(t,this.installed()).state==="available"&&await this.previewInstall(t):this._msg={ok:!1,text:this.t("lib_away_gone")},await this.updateComplete,this.renderRoot.querySelector(this._preview?".pb-preview":this._msg?".pb-msg":"h4")?.focus()}label=e=>{if(e===z)return this.t("languages");let t=`lib_kind_${e}`,a=this.t(t);return a===t?e.replace(/[_-]+/g," ").replace(/^./,r=>r.toUpperCase()):a};installed(){return this.packs??[]}pictureOf(e,t){if(!t||!this.picture)return null;let a=`${e.id}|${e.release}|${t.id}`,r=G.get(a);if(r)return r;if(!this.drawing.has(a)){this.drawing.add(a);let l=this.picture;Promise.resolve().then(()=>l(t,u)).then(i=>{i&&G.set(a,i),this._drawn++}).catch(()=>{})}return null}thumbOf(e){return e.previews.find(t=>t.id===e.thumbnail)??e.previews[0]}render(){let e=this._index;if(!e)return this._failed?this.renderOffline():s`<p class="pb-note" role="status">${this.t("loading")}</p>`;if(this._set)return S(W),s`<fp3d-pack-adder .hass=${this.hass} .wanted=${this._set.wanted} .heading=${this._set.name} @adder-close=${()=>this.closeSet()}></fp3d-pack-adder>`;let t=this._open?e.packs.find(a=>a.id===this._open):void 0;return s`${e.stale?s`<p class="pb-note">${this.t("pb_stale",{time:new Date(e.fetched_at*1e3).toLocaleString(this.hass?.language)})}</p>`:n}
      ${this._msg?s`<p class="pb-msg ${this._msg.ok?"":"pb-bad"}" role="status" tabindex="-1">${this._msg.text}</p>`:n} ${t?this.renderPack(t):this.renderList(e)}`}renderOffline(){return s`<div class="pb-offline" role="status">
      <p class="pb-note">${this.t("pb_offline")}</p>
      <button class="fp3d-btn" ?disabled=${this._loading} @click=${()=>{this.load(!0)}}>${this.t("pb_retry")}</button>
      ${this.renderSource()}
    </div>`}renderList(e){let t=this.installed(),a={query:this._query,category:this._category,publisher:this._publisher},r=U(e.packs,a,t,this.label),l=F(e.packs);return s`<div class="pb-top">
        <div class="pb-bar">
          <input class="pb-search" type="search" .value=${this._query} placeholder=${this.t("pb_search")} aria-label=${this.t("pb_search")} @input=${i=>this._query=i.target.value} />
          <button class="fp3d-btn pb-refresh" title=${this.t("pb_refresh")} aria-label=${this.t("pb_refresh")} ?disabled=${this._loading} @click=${()=>{this.load(!0)}}>↻</button>
        </div>
        <div class="pb-bar">
          <select aria-label=${this.t("pb_all_categories")} @change=${i=>this._category=i.target.value||null}>
            <option value="" ?selected=${!this._category}>${this.t("pb_all_categories")}</option>
            ${A(e.packs).map(i=>s`<option value=${i} ?selected=${this._category===i}>${this.label(i)}</option>`)}
          </select>
          ${l.length>1?s`<select aria-label=${this.t("pb_all_publishers")} @change=${i=>this._publisher=i.target.value||null}>
                <option value="" ?selected=${!this._publisher}>${this.t("pb_all_publishers")}</option>
                ${l.map(i=>s`<option value=${i} ?selected=${this._publisher===i}>${i}</option>`)}
              </select>`:n}
        </div>
      </div>
      ${this._query||this._category||this._publisher?n:this.renderSets(e)}
      ${r.length?s`<ul class="pb-list">
            ${r.map(i=>{let o=d(i,t),p=this.pictureOf(i,this.thumbOf(i));return s`<li>
                <button class="pb-card" @click=${()=>this.openPack(i.id)}>
                  <span class="pb-thumb">${p?s`<img src=${p} alt="" width="48" height="48" />`:n}</span>
                  <span class="pb-text">
                    <b>${i.name}</b>
                    <span class="pb-sub">${i.publisher} · ${this.meta(i)}</span>
                  </span>
                  ${this.badge(i,o.state)}
                </button>
              </li>`})}
          </ul>`:s`<p class="pb-note">${this.t("pb_none")}</p>`}
      ${this.renderSource()}`}renderSets(e){let t=R(e,this.installed());return t.length?s`<h4 class="pb-h">${this.t("pb_sets")}</h4>
      <ul class="pb-list pb-sets">
        ${t.map(({set:a,packs:r})=>{let l=K(a,this.hass?.language??"en"),i=r[0],o=this.pictureOf(i,this.thumbOf(i));return s`<li>
            <button class="pb-card" data-set=${a.id} @click=${()=>this._set={name:l,wanted:r.map(p=>({url:p.url,id:p.id,name:p.name}))}}>
              <span class="pb-thumb">${o?s`<img src=${o} alt="" width="48" height="48" />`:n}</span>
              <span class="pb-text">
                <b>${l}</b>
                <span class="pb-sub">${r.map(p=>p.name).join(" \xB7 ")}</span>
              </span>
            </button>
          </li>`})}
      </ul>
      <h4 class="pb-h">${this.t("pb_all_packs")}</h4>`:n}closeSet(){let e=this._set?.name;this._set=null,this.updateComplete?.then(()=>{([...this.renderRoot?.querySelectorAll?.("[data-set]")??[]].find(a=>a.querySelector("b")?.textContent===e)??this.renderRoot?.querySelector?.(".pb-search"))?.focus()})}renderSource(){return s`<details class="pb-source" @toggle=${e=>{this.openSource(e.target.open)}}>
      <summary class="pb-sub">${this.t("pb_index_url")}</summary>
      ${this._source===null?n:s`<p class="pb-sub">${this.t("pb_index_url_hint")}</p>
            <div class="pb-bar">
              <input class="pb-search" type="url" maxlength="500" .value=${this._source} aria-label=${this.t("pb_index_url")} @input=${e=>this._source=e.target.value} />
              <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>{this.saveSource()}}>${this.t("ask_ok")}</button>
            </div>`}
    </details>`}async openSource(e){if(!(!e||!this.hass))try{this._source=(await P(this.hass)).settings.index_url??""}catch{this._source=""}}async saveSource(){if(!(!this.hass||this._source===null)){this._busy=!0;try{await I(this.hass,{index_url:this._source.trim()}),this._msg=null,this._open=null,await this.load(!0)}catch(e){this._msg={ok:!1,text:c(e)}}finally{this._busy=!1}}}meta(e){return e.kind==="language"?this.t("pb_meta_texts",{n:e.texts??0,release:e.release,licence:e.licence}):this.t("pb_meta",{n:e.items,release:e.release,licence:e.licence})}badge(e,t){return t==="update"?s`<span class="pb-badge pb-upd">${this.t("pb_update",{release:e.release})}</span>`:t==="installed"?s`<span class="pb-badge">${this.t("pb_installed")}</span>`:e.source==="community"?s`<span class="pb-badge pb-comm">${this.t("pb_community")}</span>`:n}openPack(e){this._open=e,this._preview=null,this._msg=null}renderPack(e){let t=d(e,this.installed()),a=e.items-e.previews.length;return s`<div class="pb-page">
      <button class="fp3d-btn pb-back" @click=${()=>this.openPack(null)}>← ${this.t("back")}</button>
      <h4 tabindex="-1">${e.name}</h4>
      <p class="pb-sub">${e.publisher} · ${this.meta(e)} ${e.source==="community"?s`· ${this.t("pb_community")}`:n}</p>
      ${e.description?s`<p>${e.description}</p>`:n}
      ${e.release_note?s`<p class="pb-sub">v${e.release}: ${e.release_note}</p>`:n}
      <div class="pb-cats">${O(e).map(r=>s`<span class="pb-chip">${this.label(r)}${e.categories[r]?` ${e.categories[r]}`:""}</span>`)}</div>
      ${e.previews.length?s`<ul class="pb-previews">
            ${e.previews.map(r=>{let l=this.pictureOf(e,r),i=q(r,this.hass?.language??"en");return s`<li>
                <span class="pb-pic">${l?s`<img src=${l} alt=${i} width=${u} height=${u} />`:n}</span>
                <span class="pb-sub">${i}</span>
              </li>`})}
          </ul>
          ${a>0?s`<p class="pb-sub">${this.t("pb_more",{n:a})}</p>`:n}`:n}
      ${this._preview?this.renderPreview(e,this._preview):this.renderActions(e,t)}
      <p><a href=${e.url} target="_blank" rel="noreferrer noopener">${this.t("pb_on_github")}</a></p>
    </div>`}renderActions(e,t){return s`<div class="pb-actions">
      ${t.state==="available"?s`<button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${()=>{this.previewInstall(e)}}>${this.t("pp_do_install")}</button>`:n}
      ${t.state==="update"?s`<button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${()=>{this.previewInstall(e)}}>${this.t("pb_update",{release:e.release})}</button>`:n}
      ${t.state!=="available"&&!t.removable?s`<span class="pb-sub">${this.t("pb_bundled")}</span>`:n}
      ${t.state==="installed"&&t.removable?s`<span class="pb-badge">${this.t("pb_installed")}</span>`:n}
      ${t.removable?s`<button class="fp3d-btn fp3d-danger" ?disabled=${this._busy} @click=${()=>{this.removeEntry(e)}}>${this.t("pack_remove")}</button>`:n}
    </div>`}renderPreview(e,t){let a=t.changes,r=t.installed!==null;return s`<div class="pb-preview" tabindex="-1">
      <p>
        <b>${r?this.t("pp_update",{name:t.pack.name,from:t.installed.release,to:t.pack.release}):this.t("pp_install",{name:t.pack.name,release:t.pack.release})}</b>
      </p>
      <p class="pb-sub">${this.t("pp_from")} ${t.origin.owner}/${t.origin.repo}${t.origin.folder?`/${t.origin.folder}`:""} · ${this.t("pp_commit")} ${T(t.origin.commit)}</p>
      ${t.warnings.map(l=>s`<p class="pb-bad">${this.t(`pp_warn_${l}`,L(t))}</p>`)}
      <p class="pb-sub">
        ${[a.added.length?this.t("pp_added",{n:a.added.length}):"",a.changed.length?this.t("pp_changed",{n:a.changed.length}):"",a.removed.length?this.t("pp_removed",{n:a.removed.length}):""].filter(Boolean).join(" \xB7 ")}
      </p>
      ${r?s`<p class="pb-sub">${this.t("pp_placed_hint")}</p>`:n}
      <div class="pb-actions">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${()=>{this.install(e,t.origin.commit,t.pack.release)}}>${this.t(r?"pp_do_update":"pp_do_install")}</button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>this._preview=null}>${this.t("cancel")}</button>
      </div>
    </div>`}async previewInstall(e){if(this.hass){this._busy=!0,this._msg=null;try{this._preview=await y(this.hass,e.url,e.id)}catch(t){this._msg={ok:!1,text:this.packError(t)}}finally{this._busy=!1}}}askFirst=(e,t)=>h(this.t(`pack_confirm_${e}`,{detail:t}),{ok:this.t("ask_ok"),cancel:this.t("cancel")});async install(e,t,a){if(!this.hass)return;let r=this.hass;this._busy=!0;try{let l=await C(i=>w(r,e.url,i,t,e.id),this.askFirst);if(!l)return;this._preview=null,this._msg={ok:!0,text:this.t("pb_done",{name:l.name,release:a})},l.language&&l.language===$(r.language)&&await x(r.language,r,!0),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(l){this._preview=null,this._msg={ok:!1,text:this.packError(l)}}finally{this._busy=!1}}async removeEntry(e){if(this.hass&&await h(this.t("pack_remove_confirm",{name:e.name}),{ok:this.t("pack_remove"),cancel:this.t("cancel"),danger:!0})){this._busy=!0;try{await E(this.hass,e.id),this._msg={ok:!0,text:this.t("pb_removed",{name:e.name})},this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(t){this._msg={ok:!1,text:this.t("pack_remove_failed",{error:c(t)})}}finally{this._busy=!1}}}packError(e){return H(this.hass,e)}static styles=[_,v,g`
      :host {
        display: block;
      }
      .fp3d-btn {
        font: inherit;
        font-size: 13px;
        min-height: 34px;
        padding: 0 12px;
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
      .fp3d-danger {
        color: var(--fp3d-danger, #ff6b6b);
      }
      .pb-top {
        position: sticky;
        top: 0;
        z-index: 2;
        padding: 6px 0 2px;
        background: var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
      }
      .pb-bar {
        display: flex;
        gap: 6px;
        margin-bottom: 6px;
      }
      .pb-search,
      select {
        flex: 1;
        min-width: 0;
        min-height: 36px;
        box-sizing: border-box;
        font: inherit;
        font-size: 14px;
        color: var(--fp3d-text);
        background: var(--fp3d-panel, #0d1424);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 6px 10px;
      }
      .pb-refresh {
        flex: none;
      }
      .pb-list,
      .pb-previews {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .pb-h {
        margin: 6px 0;
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .pb-card {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 60px;
        margin-bottom: 6px;
        padding: 6px 8px;
        font: inherit;
        text-align: left;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        cursor: pointer;
      }
      .pb-card:hover {
        border-color: var(--fp3d-accent);
      }
      .pb-thumb {
        flex: none;
        width: 48px;
        height: 48px;
      }
      .pb-text {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .pb-sub,
      .pb-note {
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .pb-badge {
        flex: none;
        font-size: 11px;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid var(--fp3d-line);
        color: var(--fp3d-muted);
      }
      .pb-upd {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      .pb-comm {
        color: var(--fp3d-accent);
      }
      .pb-page h4 {
        margin: 8px 0 2px;
        font-size: 16px;
      }
      .pb-back {
        margin-top: 6px;
      }
      .pb-cats {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin: 6px 0;
      }
      .pb-chip {
        font-size: 12px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.06);
      }
      .pb-previews {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
        gap: 6px;
      }
      .pb-previews li {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 2px;
      }
      .pb-pic {
        width: 96px;
        height: 96px;
        max-width: 100%;
      }
      .pb-pic img {
        max-width: 100%;
        height: auto;
      }
      .pb-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: 8px 0;
      }
      .pb-preview {
        margin: 8px 0;
        padding: 8px;
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .pb-preview p {
        margin: 4px 0;
      }
      .pb-msg {
        font-size: 13px;
      }
      .pb-bad {
        color: var(--fp3d-danger, #ff6b6b);
      }
      a {
        color: var(--fp3d-accent);
      }
    `]};m("fp3d-pack-browser",b);export{b as PackBrowser};
