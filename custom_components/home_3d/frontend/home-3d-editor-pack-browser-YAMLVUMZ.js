import{d as ht,e as ct}from"./home-3d-editor-chunk-VMA2CS7X.js";import{a as dt,b as ot,c as pt}from"./home-3d-editor-chunk-MHKFIRSX.js";import{a as U,h as G,m as v}from"./home-3d-editor-chunk-N2MU4SCR.js";import{a as k,b as X,c as Y,e as lt}from"./home-3d-editor-chunk-ZE2KOGVA.js";import{a as p}from"./home-3d-editor-chunk-JGF5OCXP.js";import{a as at,b as o}from"./home-3d-editor-chunk-NXWBJ6ME.js";import{a as nt,b as m,c as rt}from"./home-3d-editor-chunk-KAGAIYBB.js";import{a as Z}from"./home-3d-editor-chunk-UIYHTPGL.js";import{a as tt,b as u,c as et,d as st,e as it}from"./home-3d-editor-chunk-CM3UZ4QC.js";import{c as f}from"./home-3d-editor-chunk-VSFTOW4F.js";import{a as J,c as Q}from"./home-3d-editor-chunk-B7DLSLQS.js";import"./home-3d-editor-chunk-EGFC7HRQ.js";import{U as ut,V as mt,W as gt}from"./home-3d-editor-chunk-HL3IVYHZ.js";import{l as H,m as q,n as R,o as A,p as F,u as z}from"./home-3d-editor-chunk-ROOUTYVN.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{a as O,b as N,h as j,i as B,j as D,k as W,l as V,m as c}from"./home-3d-editor-chunk-4BG4JOFY.js";import"./home-3d-editor-chunk-E2OWXYZL.js";import{a as $}from"./home-3d-editor-chunk-JEI25LCI.js";import"./home-3d-editor-chunk-QG24GN6J.js";import"./home-3d-editor-chunk-2JATPXE7.js";import{b as E,c as T,i as C,j as K}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as y}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-PB7FSMSB.js";import{b as h}from"./home-3d-editor-chunk-3DCEAP6S.js";import"./home-3d-editor-chunk-ICZ6UAZF.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{d as g,g as b,h as L,i as M}from"./home-3d-editor-chunk-4W7LEB5V.js";import"./home-3d-editor-chunk-TL5GR3UK.js";import{f as _}from"./home-3d-editor-chunk-4ZF3Z3HU.js";import"./home-3d-editor-chunk-P6HCO7MO.js";import{b as S,c as i,f as l,i as I}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var w=96,ft=["older_release","same_release","pinned","replaces_bundled","replaces_official","other_author","foreign_commit","looks_like_ours"],bt={furniture:"furniture",style:"styles_title",language:"languages"},_t=new Map,x=class extends I{static properties={hass:{attribute:!1},packs:{attribute:!1},picture:{attribute:!1},want:{attribute:!1},wantItems:{attribute:!1},wantPacks:{attribute:!1},wantKind:{attribute:!1},paged:{type:Boolean,reflect:!0},_index:{state:!0},_failed:{state:!0},_loading:{state:!0},_query:{state:!0},_kind:{state:!0},_category:{state:!0},_publisher:{state:!0},_open:{state:!0},_preview:{state:!0},_picks:{state:!0},_busy:{state:!0},_msg:{state:!0},_drawn:{state:!0},_source:{state:!0},_set:{state:!0},_adding:{state:!0},_faults:{state:!0},_used:{state:!0}};drawing=new Set;added=new Set;shownFrom=null;constructor(){super(),this.packs=[],this.picture=null,this.want=null,this.wantItems=null,this.wantPacks=null,this.wantKind=null,this._kind=null,this._picks=new Set,this._index=null,this._failed=null,this._loading=!1,this._query="",this._category=null,this._publisher=null,this._open=null,this._preview=null,this._busy=!1,this._msg=null,this._drawn=0,this._source=null,this._set=null,this.paged=!1,this._adding=new Set,this._faults=new Map,this._used=null}shownPacks=null;asked=!1;willUpdate(t){t?.has("wantKind")&&this.wantKind&&(this._kind=this.wantKind,this._category=null,this._open=null),!this.added.size&&this.packs&&(this.shownFrom=this.packs),this.hass&&(!this.asked||t?.has("wantPacks")&&this.wantPacks&&this.wantPacks!==this.shownPacks)&&(this.asked=!0,this.load(!1))}inside=!1;updated(){let t=!!this._index&&!!(this._set||this._open);t!==this.inside&&(this.inside=t,this.dispatchEvent(new CustomEvent("browse-inside",{detail:t})))}goBack(){if(this._set)this.closeSet();else if(this._open)this.leavePack();else return!1;return!0}t(t,e){return M(this.hass,t,e)}async load(t){if(this.hass){this._loading=!0;try{this._index=await tt(this.hass,t),this._failed=null}catch(e){this._failed=this._index?null:e??{}}finally{this._loading=!1}await this.openWanted()}}async openWanted(){let t=this.wantPacks;if(t&&t!==this.shownPacks&&this._index){this.shownPacks=t;let a=t.flatMap(r=>this._index.packs.filter(d=>d.id===r));a.length?this._set={name:this.t("add_title"),wanted:a.map(r=>({url:r.url,id:r.id,name:r.name}))}:this._msg={ok:!1,text:this.t("lib_away_gone")};return}let e=this.want;if(!e)return;if(!this._index)return await this.updateComplete,this.renderRoot.querySelector("button")?.focus();this.want=null;let s=this._index.packs.find(a=>a.id===e);this.openPack(s?e:null);let n=s&&u(s,this.installed()).state==="available";if(!s)this._msg={ok:!1,text:this.t("lib_away_gone")};else{if(n&&this.wantItems)return void(this._set={name:s.name,wanted:[{url:s.url,id:e,name:s.name,only:this.wantItems}]});n&&await this.previewInstall(s)}await this.updateComplete,this.renderRoot.querySelector(this._preview?".pb-preview":this._msg?".pb-msg":"h3")?.focus()}label=t=>{if(k.includes(t))return this.t(bt[t]);let e=`lib_kind_${t}`,s=this.t(e);return s===e?t.replace(/[_-]+/g," ").replace(/^./,n=>n.toUpperCase()):s};installed(){return this.packs??[]}pictureOf(t,e){if(!e||!this.picture)return null;let s=`${t.id}|${t.release}|${e.id}`,n=_t.get(s);if(n)return n;if(!this.drawing.has(s)){this.drawing.add(s);let a=this.picture;Promise.resolve().then(()=>a(e,w)).then(r=>{r&&_t.set(s,r),this._drawn++}).catch(()=>{})}return null}thumbOf(t){return t.previews.find(e=>e.id===t.thumbnail)??t.previews[0]}renderThumb(t){let e=this.thumbOf(t);if(t.kind==="language")return i`<span class="pic code" aria-hidden="true">${t.language}</span>`;if(t.kind==="style")return i`<span class="pic" aria-hidden="true">${e?m(t,e):l}</span>`;let s=this.pictureOf(t,e);return i`<span class="pic" aria-hidden="true">${s?i`<img src=${s} alt="" />`:p("sofa")}</span>`}render(){let t=this._index;if(!t)return this._failed?this.renderOffline():i`<p class="pb-note" role="status">${this.t("loading")}</p>`;if(this._set)return h(ut),i`<div ${$("packs-set",()=>this.closeSet())}><h3d-pack-adder .hass=${this.hass} .wanted=${this._set.wanted} .heading=${this._set.name} @adder-close=${()=>this.closeSet()}></h3d-pack-adder></div>`;let e=this._open?t.packs.find(s=>s.id===this._open):void 0;return i`${t.stale?i`<p class="pb-note">${this.t("pb_stale",{time:Q(t.fetched_at*1e3,J(this.hass))})}</p>`:l}
      ${this._msg?i`<p class="pb-msg ${this._msg.ok?"":"error"}" role="status" tabindex="-1">${this._msg.text}</p>`:l} ${e?this.renderPack(e):this.renderList(t)}`}noList(){let{code:t,message:e=""}=this._failed??{};return t==="rate_limited"?this.packError(this._failed):/^(invalid_index|too_large)\b/.test(e)?this.t("pb_unreadable"):/^not_found\b/.test(e)?this.t("pb_not_found"):t!=="offline"?this.t("pb_failed"):this.t(this.wantPacks?"left_offline":"pb_offline")}renderOffline(){return i`<div class="pb-offline" role="status">
      <p class="pb-note">${this.noList()}</p>
      <div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${()=>{this.load(!0)}}>${this.t("pb_retry")}</button></div>
      ${this.renderSource()}
    </div>`}renderList(t){let e={query:this._query,kind:this._kind,category:this._category,publisher:this._publisher},s=it(t.packs,e,this.shownFrom??this.installed(),this.label);return i`<div class="pb-top">
        <input class="pb-search" type="search" .value=${this._query} placeholder=${this.t("pb_search")} aria-label=${this.t("pb_search")} @input=${n=>this._query=n.target.value} />
        <div class="pb-kinds" role="group" aria-label=${this.t("pb_kind")}>
          ${[null,...k].map(n=>i`<button aria-pressed=${this._kind===n} @click=${()=>this.showKind(n)}>${this.t(n?bt[n]:"pb_kind_all")}</button>`)}
        </div>
        ${this._category||this._publisher?i`<div class="acts">
              ${this._category?i`<button class="fp3d-btn" @click=${()=>this._category=null}>${this.label(this._category)} ${p("x",18)}</button>`:l}
              ${this._publisher?i`<button class="fp3d-btn" @click=${()=>this._publisher=null}>${this._publisher} ${p("x",18)}</button>`:l}
            </div>`:l}
      </div>
      ${this._query||this._kind||this._category||this._publisher?l:this.renderSets(t)}
      ${s.length?i`<ul class="list">
            ${U(s,n=>n.id,n=>this.renderEntry(n))}
          </ul>`:this.renderNone(t)}
      <p class="pb-foot"><a href=${Y(this._kind)} target="_blank" rel="noopener noreferrer">${this.t("pb_site",{site:X})}</a></p>
      ${this.renderMore(t)}`}renderNone(t){let e=this._kind;if(t.packs.some(a=>!e||a.kind===e))return i`<p class="pb-note" role="status">${this.t("pb_none")}</p>`;let s=i`<div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${()=>{this.load(!0)}}>${this.t("pb_refresh")}</button></div>`;if(!e||e==="furniture")return i`<p class="pb-note" role="status">${this.t("pb_none_listed")}</p>${s}`;let n=e==="style"?E.map(a=>({name:v(this.hass,a),pic:nt(a),end:o(this,{kind:"style",id:a.id},v(this.hass,a))})):[{name:"English",language:"en"},...this.installed().filter(a=>a.bundled&&a.kind==="language")].map(a=>({name:a.name,pic:i`${a.language}`,end:o(this,{kind:"language",id:a.language},a.name)}));return i`<p class="pb-note" role="status">${this.t(e==="style"?"pb_none_style":"pb_none_language")}</p>
      ${s}
      <h3>${this.t("pb_bundled")}</h3>
      <ul class="list">
        ${n.map(({name:a,pic:r,end:d})=>i`<li><div class="split"><span class="row"><span class="pic ${e==="language"?"code":""}" aria-hidden="true">${r}</span><span class="name">${a}</span></span>${d}</div></li>`)}
      </ul>`}showKind(t){this._kind=t,this._category=null,this.shownFrom=this.installed()}renderEntry(t){let e=this.installed().find(r=>r.id===t.id),s=this._faults.get(t.id),a=[G(t,e,this.t.bind(this),L(this.hass)),t.source==="community"?this.t("pb_community"):""].filter(Boolean).join(" \xB7 ");return i`<li data-pack=${t.id}>
      <div class="split">
        <button class="row" @click=${()=>this.openPack(t.id)}>${this.renderThumb(t)}<span class="name">${t.name}${a?i`<small>${a}</small>`:l}</span></button>
        ${this.renderEnd(t)}
      </div>
      ${s?i`<p class="error" role="alert">${s}</p>`:l}
    </li>`}renderEnd(t){let e=u(t,this.installed()),s=(r,d)=>i`<button class="fp3d-btn go" aria-label=${`${this.t(r)}: ${t.name}`} @click=${d}>${this.t(r)}</button>`;if(this._adding.has(t.id))return i`<span class="state" role="status">${this.t("add_adding")}</span>`;if(e.state==="update")return s("pp_do_update",()=>{this.lookAt(t)});if(e.state==="available"&&!this.added.has(t.id))return s("lang_offer_add",()=>{this.add(t)});let n=this.stylesHere(t),a=n.find(({id:r})=>at({kind:"style",id:r},this.hass));return a?o(this,{kind:"style",id:a.id},t.name):n.length>1?s("pb_use",()=>this.openPack(t.id)):n.length?o(this,{kind:"style",id:n[0].id},t.name):t.language?o(this,{kind:"language",id:t.language},t.name):e.installed!==null&&!e.removable?i`<span class="state">✓ ${this.t("pb_bundled")}</span>`:i`<span class="state" role="status">✓ ${this.t("add_added")}</span>`}stylesHere(t){if(t.kind!=="style")return[];let e=this.installed().find(s=>s.id===t.id);return(e?.styles??[]).map(s=>({id:T(e,s).id,style:s}))}fault(t,e){let s=new Map(this._faults);e?s.set(t,e):s.delete(t),this._faults=s}async add(t){if(!this.hass||this._adding.has(t.id))return;if(t.source!=="official"||!t.commit)return this.lookAt(t);let e=this.hass;this._adding=new Set([...this._adding,t.id]),this.fault(t.id,null);let s=null;try{let[a]=await q(e,[{url:t.url,commit:t.commit,pack_id:t.id,confirmed:[]}]);a?.ok?await this.came(t,a.pack?.language):s=a?.error??{}}catch(a){s=a??{}}if(this._adding=new Set([...this._adding].filter(a=>a!==t.id)),s&&ft.includes(s.code??""))return this.lookAt(t);s&&this.fault(t.id,this.packError(s)),await this.updateComplete;let n=this.renderRoot?.querySelector?.(this._open===t.id?".pb-page":`[data-pack="${t.id}"]`);n&&!this.renderRoot.activeElement&&(n.querySelector(".go")??n.querySelector("button, h3"))?.focus({preventScroll:!0})}async came(t,e){this.added.add(t.id),e&&e===g(this.hass?.language)&&await b(this.hass.language,this.hass,!0),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}async lookAt(t){this.openPack(t.id),await this.previewInstall(t),await this.updateComplete,this.renderRoot?.querySelector?.(this._preview?".pb-preview":".pb-msg")?.focus()}renderMore(t){let e=st(t.packs);return i`<details class="pb-more">
      <summary>${this.t("fold_more")}</summary>
      <div class="in">
        <p class="sub">${this.t("pb_nine")}</p>
        ${this._kind&&this._kind!=="furniture"?l:i`<select aria-label=${this.t("pb_all_categories")} @change=${s=>this._category=s.target.value||null}>
          <option value="" ?selected=${!this._category}>${this.t("pb_all_categories")}</option>
          ${et(t.packs).map(s=>i`<option value=${s} ?selected=${this._category===s}>${this.label(s)}</option>`)}
        </select>`}
        ${e.length>1?i`<select aria-label=${this.t("pb_all_publishers")} @change=${s=>this._publisher=s.target.value||null}>
              <option value="" ?selected=${!this._publisher}>${this.t("pb_all_publishers")}</option>
              ${e.map(s=>i`<option value=${s} ?selected=${this._publisher===s}>${s}</option>`)}
            </select>`:l}
        <div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${()=>{this.load(!0)}}>${this.t("pb_refresh")}</button></div>
        ${this.renderSource()}
      </div>
    </details>`}renderSets(t){let e=ht(t,this.installed());return e.length?i`<h3>${this.t("pb_sets")}</h3>
      <ul class="list pb-sets">
        ${e.map(({set:s,packs:n})=>{let a=ct(s,this.hass?.language??"en");return i`<li>
            <button class="row" data-set=${s.id} @click=${()=>this._set={name:a,wanted:n.map(r=>({url:r.url,id:r.id,name:r.name}))}}>
              ${this.renderThumb(n[0])}<span class="name"><b>${a}</b><small>${n.map(r=>r.name).join(" \xB7 ")}</small></span>${p("right",22,"end")}
            </button>
          </li>`})}
      </ul>
      <h3>${this.t("pb_all_packs")}</h3>`:l}closeSet(){let t=this._set?.name;if(this._set=null,this.paged&&(this.wantPacks||this.wantItems))return void this.dispatchEvent(new CustomEvent("browse-done"));this.updateComplete?.then(()=>{([...this.renderRoot?.querySelectorAll?.("[data-set]")??[]].find(s=>s.querySelector("b")?.textContent===t)??this.renderRoot?.querySelector?.(".pb-search"))?.focus()})}renderSource(){return i`<details class="pb-source" @toggle=${t=>{this.openSource(t.target.open)}}>
      <summary>${this.t("pb_index_url")}</summary>
      ${this._source===null?l:i`<p class="sub">${this.t("pb_index_url_hint")}</p>
            <div class="pb-bar">
              <input type="url" maxlength="500" .value=${this._source} aria-label=${this.t("pb_index_url")} @input=${t=>this._source=t.target.value} />
              <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>{this.saveSource()}}>${this.t("ask_ok")}</button>
            </div>`}
    </details>`}async openSource(t){if(!(!t||!this.hass))try{this._source=(await A(this.hass)).settings.index_url??""}catch{this._source=""}}async saveSource(){if(!(!this.hass||this._source===null)){this._busy=!0;try{await F(this.hass,{index_url:this._source.trim()}),this._msg=null,this._open=null,await this.load(!0)}catch(t){this._msg={ok:!1,text:_(t)}}finally{this._busy=!1}}}meta(t){let[e,s]=B(t);return this.t(e,{n:s,release:t.release,licence:t.licence})}openPack(t){this._open=t,this._preview=null,this._msg=null}leavePack(){let t=this._open;this.openPack(null),this.updateComplete?.then(()=>this.renderRoot?.querySelector?.(`[data-pack="${t}"] button`)?.focus())}renderPack(t){let e=this.hass?.language??"en",s=u(t,this.installed()),n=t.kind==="furniture"?t.items-t.previews.length:0,a=this.stylesHere(t);return i`<div class="pb-page" ${$("pack",()=>this.leavePack())}>
      ${this.paged?l:i`<button class="fp3d-btn pb-back" @click=${()=>this.leavePack()}>← ${this.t("back")}</button>`}
      <h3 tabindex="-1">${t.name}</h3>
      <p class="sub">${this.meta(t)}</p>
      ${t.description?i`<p>${t.description}</p>`:l}
      ${this._faults.has(t.id)?i`<p class="error" role="alert">${this._faults.get(t.id)}</p>`:l}
      ${this._preview?this.renderPreview(t,this._preview):this.renderActions(t,s)}
      ${a.length||t.previews.length?i`<ul class="pb-previews ${t.kind}">
              ${a.length?a.map(({id:r,style:d})=>i`<li>${m(t,d)}<span>${c(d,e)}</span>${o(this,{kind:"style",id:r},c(d,e))}</li>`):t.previews.map(r=>{let d=c(r,e);if(t.kind==="style")return i`<li>${m(t,r)}<span>${d}</span></li>`;let P=this.pictureOf(t,r);return i`<li><span class="pb-pic">${P?i`<img src=${P} alt="" width=${w} height=${w} />`:l}</span><span>${d}</span></li>`})}
            </ul>
            ${n>0?i`<p class="sub">${this.t("pb_more",{n})}</p>`:l}`:l}
      <div class="facts sub">
        <span>${this.t("pack_from")} ${t.publisher}${t.source==="community"?` \xB7 ${this.t("pb_community")}`:""} · <a href=${t.url} target="_blank" rel="noreferrer noopener">${this.t("pb_on_github")}</a></span>
        ${t.release_note?i`<span>v${t.release}: ${t.release_note}</span>`:l}
      </div>
    </div>`}renderActions(t,e){let s=e.removable&&t.kind==="furniture"?this.installed().find(d=>d.id===t.id):void 0;s&&h(gt);let n=this._adding.has(t.id),a=this._busy||n,r=e.state==="available"&&!this.added.has(t.id);return i`<div class="acts">
      ${r?i`<button class="fp3d-btn fp3d-primary go" ?disabled=${a} @click=${()=>{this.add(t)}}>${this.t(n?"add_adding":"lang_offer_add")}</button>`:l}
      ${r&&t.kind==="furniture"&&t.source==="official"?i`<button class="fp3d-btn" ?disabled=${a} @click=${()=>{this.previewInstall(t)}}>${this.t("pi_choose")}</button>`:l}
      ${e.state==="update"?i`<button class="fp3d-btn fp3d-primary" ?disabled=${a} @click=${()=>{this.previewInstall(t)}}>${this.t("pb_update",{release:t.release})}</button>`:l}
      ${t.language&&!r?o(this,{kind:"language",id:t.language},t.name):l}
      ${e.state!=="available"&&!e.removable?i`<span class="state">✓ ${this.t("pb_bundled")}</span>`:l}
      ${!r&&(e.state==="available"||e.state==="installed"&&e.removable)?i`<span class="state" role="status">✓ ${this.here(t)??this.t("add_added")}</span>`:l}
      ${e.removable?i`<button class="fp3d-btn fp3d-danger" ?disabled=${a} @click=${()=>{this.removeEntry(t)}}>${this.t("pack_remove")}</button>`:l}
      ${s?i`<h3d-pack-choice roomy .hass=${this.hass} .pack=${s} @pack-remove=${()=>{this.removeEntry(t)}}></h3d-pack-choice>`:l}
    </div>`}here(t){let e=this.installed().find(s=>s.id===t.id);return e?.total?this.t("pi_some",{n:e.items.length,total:e.total}):void 0}renderPreview(t,e){let s=e.changes,n=e.installed!==null,a=dt(e);return a.length&&h(mt),i`<div class="pb-preview" tabindex="-1">
      <p>
        <b>${n?this.t("pp_update",{name:e.pack.name,from:e.installed.release,to:e.pack.release}):this.t("pp_install",{name:e.pack.name,release:e.pack.release})}</b>
      </p>
      <p class="sub">${this.t("pp_from")} ${e.origin.owner}/${e.origin.repo}${e.origin.folder?`/${e.origin.folder}`:""} · ${this.t("pp_commit")} ${V(e.origin.commit)}</p>
      ${e.warnings.map(r=>i`<p class="error">${this.t(`pp_warn_${r}`,j(e))}</p>`)}
      ${D(e).map(([r,d])=>i`<p class="sub">${this.t(r,{n:d})}</p>`)}
      <p class="sub">
        ${[s.added.length&&!a.length?this.t("pp_added",{n:s.added.length}):"",s.changed.length?this.t("pp_changed",{n:s.changed.length}):"",s.removed.length?this.t("pp_removed",{n:s.removed.length}):""].filter(Boolean).join(" \xB7 ")}
      </p>
      ${a.length?i`<h3d-item-ticks fold .hass=${this.hass} .items=${a} .picks=${this._picks} ?disabled=${this._busy} @picked=${r=>this._picks=r.detail.picks}></h3d-item-ticks>`:l}
      ${n&&!e.pack.kind?i`<p class="sub">${this.t("pp_placed_hint")}</p>`:l}
      <div class="acts">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy||!n&&a.length>0&&!this._picks.size} @click=${()=>{this.install(t,e.origin.commit,e.pack.release)}}>${this.t(n?"pp_do_update":"pp_do_install")}</button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${()=>this._preview=null}>${this.t("cancel")}</button>
      </div>
    </div>`}async previewInstall(t){if(this.hass){this._busy=!0,this._msg=null;try{this._preview=await R(this.hass,t.url,t.id),this._picks=ot(this._preview)}catch(e){this._msg={ok:!1,text:this.packError(e)}}finally{this._busy=!1}}}askFirst=(t,e)=>f(N((s,n)=>this.t(s,n),this.hass?.locale?.language??this.hass?.language,t,e),{ok:this.t("ask_ok"),cancel:this.t("cancel")});async install(t,e,s){if(!this.hass)return;let n=this.hass,a=this._preview?pt(this._preview,this._picks):void 0;this._busy=!0;try{let r=await O(d=>H(n,t.url,d,e,t.id,a),this.askFirst);if(!r)return;this._preview=null,this._msg={ok:!0,text:this.t("pb_done",{name:r.name,release:s})},await this.came(t,r.language)}catch(r){this._preview=null,this._msg={ok:!1,text:this.packError(r)}}finally{this._busy=!1}}async removeEntry(t){if(this.hass&&await f(this.t(W(t),{name:t.name}),{ok:this.t("pack_remove"),cancel:this.t("cancel"),danger:!0})){this._busy=!0;try{await z(this.hass,t.id),this.added.delete(t.id),t.language&&t.language===g(this.hass.language)&&await b(this.hass.language,this.hass,!0),this._msg={ok:!0,text:this.t("pb_removed",{name:t.name})},this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(e){this._msg={ok:!1,text:this.t("pack_remove_failed",{error:_(e)})}}finally{this._busy=!1}}}packError(t){return Z(this.hass,t)}static styles=[C,K,rt,lt,S`
      .pb-top {
        display: grid;
        gap: 10px;
        padding: 4px 0 12px;
      }
      :host([paged]) {
        --pa-under: var(--fp3d-bg);
      }
      :host([paged]) .pb-top {
        position: sticky;
        top: 0;
        z-index: 2;
        background: var(--fp3d-bg);
      }
      input,
      select {
        width: 100%;
        min-width: 0;
        min-height: 48px;
        padding: 6px 14px;
        box-sizing: border-box;
        border: 1px solid var(--fp3d-line);
        border-radius: 15px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        font: inherit;
      }
      .pb-kinds {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        padding: 3px;
        border-radius: 18px;
        background: var(--soft);
      }
      .pb-kinds button {
        flex: 1 1 auto;
        min-height: 46px;
        padding: 4px 10px;
        border: 0;
        border-radius: 15px;
        background: none;
        font-weight: 500;
        cursor: pointer;
      }
      .pb-kinds [aria-pressed="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-weight: 600;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      ul + h3 {
        margin-top: 18px;
      }
      .row > .name > b {
        font-weight: 500;
      }
      .split > .row {
        min-height: 64px;
      }
      .split > .go,
      .split > .undo,
      .split > .state {
        flex: none;
        max-width: 45%;
        margin-inline: 4px 10px;
      }
      .go:not(.fp3d-primary) {
        color: var(--fp3d-accent);
      }
      .state {
        font-size: 0.9375rem;
        color: var(--fp3d-muted);
      }
      .split > .state {
        text-align: end;
      }
      .acts > .state {
        align-self: center;
      }
      .acts + h3 {
        margin-block-start: 16px;
      }
      li > .error {
        padding: 0 12px 10px 60px;
        font-size: 0.9375rem;
      }
      .pic .sw {
        height: 36px;
      }
      .pb-foot {
        margin: 18px 6px 6px;
      }
      a {
        color: var(--fp3d-accent);
      }
      .pb-note,
      .pb-msg {
        margin: 8px 6px 14px;
      }
      .pb-note {
        color: var(--fp3d-muted);
      }
      .pb-msg:focus {
        outline: none;
      }
      summary {
        min-height: 48px;
        padding: 12px 6px;
        box-sizing: border-box;
        color: var(--fp3d-muted);
        cursor: pointer;
      }
      .pb-more .in,
      .pb-offline {
        padding: 4px 6px 8px;
      }
      .pb-more summary {
        border-radius: 12px;
      }
      .pb-bar {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
      .pb-page {
        display: grid;
        gap: 14px;
        padding: 4px 4px 8px;
      }
      .pb-page > h3 {
        margin: 0;
        font-size: 1.375rem;
        color: var(--fp3d-text);
      }
      .pb-page > .sub {
        margin-top: -10px;
      }
      .pb-back {
        justify-self: start;
      }
      .pb-previews {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
        gap: 14px 10px;
        font-size: 0.9375rem;
      }
      .pb-previews.style {
        grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      }
      .pb-previews li {
        display: grid;
        gap: 6px;
        align-content: start;
        justify-items: center;
        text-align: center;
      }
      .pb-previews.style li {
        justify-items: stretch;
      }
      .pb-previews .sw {
        height: 72px;
        box-sizing: border-box;
        border-radius: 14px;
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
      .pb-preview {
        display: grid;
        gap: 10px;
        padding: 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
      }
      .pb-preview:focus {
        outline: none;
      }
      @container (max-width: 15rem) {
        .split {
          flex-wrap: wrap;
        }
        .split > .row {
          flex: 1 0 100%;
        }
        .split > .go,
        .split > .state {
          max-width: none;
          margin: 0 10px 10px 60px;
        }
      }
    `]};y("h3d-pack-browser",x);export{x as PackBrowser};
