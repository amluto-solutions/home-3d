import{a as q,b as U,c as V}from"./home-3d-editor-chunk-MHKFIRSX.js";import{d as W,e as D}from"./home-3d-editor-chunk-ZE2KOGVA.js";import{a as G}from"./home-3d-editor-chunk-JGF5OCXP.js";import{b as j,c as O}from"./home-3d-editor-chunk-KAGAIYBB.js";import{a as u}from"./home-3d-editor-chunk-LDJLE3ON.js";import{c as H}from"./home-3d-editor-chunk-3LWRBFAR.js";import"./home-3d-editor-chunk-B7DLSLQS.js";import{V as z}from"./home-3d-editor-chunk-YA2K4E4W.js";import{j as L,k as T,l as F,n as M}from"./home-3d-editor-chunk-ROOUTYVN.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{a as m,b as R,g as S,h as N,j as K,l as g,m as f,n as _}from"./home-3d-editor-chunk-4BG4JOFY.js";import"./home-3d-editor-chunk-E2OWXYZL.js";import{i as x,j as P}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as w}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-PB7FSMSB.js";import{b as A}from"./home-3d-editor-chunk-7JF7EJW5.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{d as E,g as C,i as I}from"./home-3d-editor-chunk-HE2BFTRS.js";import"./home-3d-editor-chunk-SSQVEAZZ.js";import"./home-3d-editor-chunk-NDMTY64P.js";import"./home-3d-editor-chunk-ER4WXAAO.js";import{b,c as r,f as c,i as y}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var v="pack.json",Q=/^(?:README|LICEN[CS]E|COPYING|CHANGELOG)(?:\.(?:md|txt))?$/i;function Y($){let t=$.filter(s=>!s.split("/").some(n=>n.startsWith("."))),e=t.filter(s=>s===v||s.endsWith(`/${v}`)).map(s=>s.slice(0,-v.length).replace(/\/$/,"")),i=new Map(e.sort().map(s=>[s,{root:s,files:new Map,refused:[]}]));for(let s of t){let n=e.filter(o=>o===""||s.startsWith(`${o}/`)).sort((o,h)=>h.length-o.length)[0];if(n===void 0)continue;let a=n?s.slice(n.length+1):s,l=i.get(n);Q.test(a)||(a.toLowerCase().endsWith(".json")?l.files.set(a,s):l.refused.push(a))}return[...i.values()]}var B=12,k=class extends y{static properties={hass:{attribute:!1},review:{attribute:!1},_msg:{state:!0},_url:{state:!0},_busy:{state:!0},_preview:{state:!0},_picks:{state:!0}};reviewed=null;constructor(){super(),this._msg=null,this._url="",this._busy=!1,this._preview=null,this._picks=new Set}t(t,e){return I(this.hass,t,e)}updated(){!this.review||this.review===this.reviewed||!this.hass||(this.reviewed=this.review,this.look(this.review))}askConfirm=(t,e)=>H(R((i,s)=>this.t(i,s),this.hass?.locale?.language??this.hass?.language,t,e),{ok:this.t("ask_ok"),cancel:this.t("cancel")});importedText(t){if(t.kind==="language"){let e=this.t("lang_pack_imported",{name:t.name,language:t.language??"?",n:t.texts??0});return t.placeholders?.length?`${e} \xB7 ${this.t("pp_warn_placeholders",S(t.placeholders))}`:e}return t.kind==="style"?this.t("looks_imported",{name:t.name,n:t.styles??0}):this.t("pack_imported",{name:t.name,publisher:t.publisher,n:t.items})}async languageChanged(t){this.hass&&t&&t===E(this.hass.language)&&await C(this.hass.language,this.hass,!0)}changed(){this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}async submit(t){t.preventDefault();let e=this._url.trim();e&&await this.look(e)}async look(t){if(!(!this.hass||this._busy)){this._busy=!0,this._msg=null,this._preview=null;try{this._preview=await M(this.hass,t),this._picks=U(this._preview)}catch(e){e?.code==="unknown_command"?(this._busy=!1,await this.install(t)):this._msg={ok:!1,text:u(this.hass,e)}}finally{this._busy=!1}this._preview&&(await this.updateComplete,this.renderRoot?.querySelector(".preview")?.focus())}}async install(t,e){if(this.hass){this._busy=!0;try{let i=this.hass,s=this._preview?V(this._preview,this._picks):void 0,n=await m(a=>F(i,t,a,e,void 0,s),this.askConfirm);if(!n)return;this._preview=null,this._url="",this._msg={ok:!0,text:this.importedText(n)},await this.languageChanged(n.language),this.changed()}catch(i){this._preview=null,this._msg={ok:!1,text:u(this.hass,i)}}finally{this._busy=!1}}}async importFiles(t){let e=t.target,i=[...e.files??[]];e.value="",await this.importAll(i.map(s=>({label:s.name,run:async(n,a)=>L(n,await s.text(),a)})))}async importFolder(t){let e=t.target,i=[...e.files??[]];if(e.value="",!i.length)return;let s=new Map(i.map(a=>[a.webkitRelativePath||a.name,a])),n=Y([...s.keys()]);if(!n.length){this._msg={ok:!1,text:this.t("pack_error_no_pack")};return}await this.importAll(n.map(a=>({label:a.root||i[0].webkitRelativePath.split("/")[0]||"pack",refused:a.refused.length?this.t("pack_error_not_data",{detail:a.refused.join(", ")}):void 0,run:async(l,o)=>{let h={};for(let[p,d]of a.files)h[p]=await s.get(d).text();return T(l,h,o)}})))}async importAll(t){let e=this.hass;if(!t.length||!e)return;let i=[],s=[];for(let a of t){if(a.refused){s.push(`${a.label}: ${a.refused}`);continue}try{let l=await m(o=>a.run(e,o),this.askConfirm);if(!l)continue;i.push(this.importedText(l)),await this.languageChanged(l.language)}catch(l){s.push(`${a.label}: ${u(e,l)}`)}}i.length&&this.changed();let n=t.length>1?[this.t("packs_imported_n",{n:i.length,total:t.length})]:[];this._msg={ok:s.length===0,text:[...n,...i,...s].join(" \xB7 ")}}close(){this._preview=null,this.review?this.dispatchEvent(new CustomEvent("review-close",{bubbles:!0,composed:!0})):this.updateComplete?.then(()=>this.renderRoot?.querySelector("input[type=url]")?.focus())}render(){return r`${this.review?c:this.renderWays()}
      ${this._busy&&!this._preview?r`<p class="sub" role="status">${this.t(this.review?"upd_checking":"pack_installing")}</p>`:c} ${this.renderPreview()}
      ${this._msg?r`<p class=${this._msg.ok?"notice":"error"} role=${this._msg.ok?"status":"alert"}>${this._msg.text}</p>`:c}`}renderWays(){let t=(e,i,s)=>r`<button class="row" @click=${n=>n.currentTarget.nextElementSibling.click()}>
          <span class="pic">${G(e)}</span><span class="name">${this.t(i)}</span></button
        >${s}`;return r`<div class="rows">
        ${t("file","pack_import",r`<input type="file" accept=".fp3dpack,.json,application/json" multiple hidden @change=${e=>this.importFiles(e)} />`)}
        ${t("folder","pack_import_folder",r`<input type="file" webkitdirectory multiple hidden @change=${e=>this.importFolder(e)} />`)}
      </div>
      <form @submit=${e=>this.submit(e)}>
        <input
          type="url"
          inputmode="url"
          .value=${this._url}
          placeholder="https://github.com/…"
          aria-label=${this.t("pack_install_url")}
          ?disabled=${this._busy}
          @input=${e=>this._url=e.target.value}
        />
        <button class="fp3d-btn" type="submit" ?disabled=${this._busy||!this._url.trim()}>${this.t("pack_install_url")}</button>
      </form>`}renderPreview(){let t=this._preview;if(!t)return c;let e=this.hass?.language??"en",i=t.installed!==null,s=t.changes,n=W(t.pack),a=n==="language"?"pp_nothing_texts":n==="style"?"pp_nothing_styles":"pp_nothing",l=n==="language"?"pp_unchanged_texts":n==="style"?"pp_unchanged_styles":"pp_unchanged",o=q(t);o.length&&A(z);let h=(p,d)=>d.length?r`<li><b>${this.t(p,{n:d.length})}</b>: ${d.slice(0,B).map(J=>f(J,e)).join(", ")}${d.length>B?" \u2026":""}</li>`:c;return r`<div class="preview" role="group" tabindex="-1" aria-label=${this.t("pp_title")}>
      <b>${i?this.t("pp_update",{name:t.pack.name,from:t.installed.release,to:t.pack.release}):this.t("pp_install",{name:t.pack.name,release:t.pack.release})}</b>
      ${t.pack.note?r`<p>${t.pack.note}</p>`:c}
      ${t.styles?r`<div class="swatches">${t.styles.map(p=>r`<span>${j(t.pack,p)}${f(p,e)}</span>`)}</div>`:c}
      ${t.warnings.map(p=>r`<p class="error">${this.t(`pp_warn_${p}`,N(t))}</p>`)}
      ${_(t)?r`<p>${i?this.t(a):this.t("pp_empty")}</p>`:r`<ul>
            ${h("pp_added",o.length||t.styles&&!i?[]:s.added)} ${h("pp_changed",s.changed)} ${h("pp_removed",s.removed)}
          </ul>`}
      ${o.length?r`<fp3d-item-ticks fold .hass=${this.hass} .items=${o} .picks=${this._picks} ?disabled=${this._busy} @picked=${p=>this._picks=p.detail.picks}></fp3d-item-ticks>`:c}
      <div class="facts sub">
        ${_(t)||!s.unchanged?c:r`<span>${this.t(l,{n:s.unchanged})}</span>`}
        ${i&&n==="furniture"&&(s.changed.length||s.removed.length)?r`<span>${this.t("pp_placed_hint")}</span>`:c}
        ${K(t).map(([p,d])=>r`<span>${this.t(p,{n:d})}</span>`)}
        <span
          >${n==="language"?this.t("lang_pack_texts",{language:t.pack.language??"?",n:t.pack.texts??0,publisher:t.pack.publisher}):n==="style"?this.t("looks_by",{n:t.pack.styles??0,publisher:t.pack.publisher}):this.t("pack_by",{publisher:t.pack.publisher,n:t.pack.items})}
          · ${this.t("pack_licence",{licence:t.pack.licence})}</span
        >
        <span
          >${this.t("pp_from")}
          <a href=${t.origin.url} target="_blank" rel="noreferrer noopener">${t.origin.owner}/${t.origin.repo}${t.origin.folder?`/${t.origin.folder}`:""} @ ${t.origin.ref}</a>
          · ${this.t("pp_commit")} <code>${g(t.origin.commit)}</code>${t.installed?.commit?r` (${this.t("pp_now")} <code>${g(t.installed.commit)}</code>)`:c}</span
        >
      </div>
      <div class="acts">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy||!i&&o.length>0&&!this._picks.size} @click=${()=>{this.install(t.origin.url,t.origin.commit)}}>
          ${i?this.t("pp_do_update"):this.t("pp_do_install")}
        </button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>this.close()}>${this.t("cancel")}</button>
      </div>
    </div>`}static styles=[x,P,O,D,b`
      :host {
        display: grid;
        gap: 12px;
      }
      .rows {
        margin: 0 -12px;
      }
      form {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      form input {
        flex: 1 1 14rem;
        width: auto;
      }
      .preview {
        display: grid;
        gap: 10px;
        padding: 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        background: var(--fp3d-chrome-solid);
        overflow-wrap: anywhere;
      }
      .preview:focus {
        outline: none;
      }
      .preview ul {
        margin: 0;
        padding-inline-start: 18px;
      }
      code {
        font-family: ui-monospace, monospace;
      }
      a {
        color: var(--fp3d-accent);
      }
    `]};w("fp3d-pack-import",k);export{k as PackImport};
