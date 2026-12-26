import{a as re,b as ne}from"./home-3d-editor-chunk-P32SUSYV.js";import{a as ee,b as ft,c as fe,d as ge,e as be,f as me,g as ke,i as ve,j as _e,k as $e,l as gt,m as bt}from"./home-3d-editor-chunk-UGKK3JFC.js";import{d as N,e as Pe}from"./home-3d-editor-chunk-ZE2KOGVA.js";import{a as w}from"./home-3d-editor-chunk-JGF5OCXP.js";import{a as Ee,g as j}from"./home-3d-editor-chunk-CNH5NQ4C.js";import{a as Le,b as mt,c as Re}from"./home-3d-editor-chunk-ZHCJPVB3.js";import{a as ue}from"./home-3d-editor-chunk-5WYKAG5G.js";import{a as G}from"./home-3d-editor-chunk-62I7SOLJ.js";import{a as Ct,c as At,g as zt,m as st,q as ut,r as he,s as ye,t as xe,u as we,v as Se}from"./home-3d-editor-chunk-WSQ3GZ7W.js";import{a as B}from"./home-3d-editor-chunk-WEGR7SIX.js";import{a as lt}from"./home-3d-editor-chunk-4SOEPKGV.js";import{a as It}from"./home-3d-editor-chunk-C7AEW3EF.js";import{b as I}from"./home-3d-editor-chunk-FUIEQT6V.js";import{c as Nt}from"./home-3d-editor-chunk-3LWRBFAR.js";import{a as jt,c as Vt}from"./home-3d-editor-chunk-B7DLSLQS.js";import{S as Te,U as Me,V as kt,W as Oe,X as Ce,Y as vt,Z as V,e as Wt,i as dt,j as K,k as Xt,m as Jt,n as U,o as Yt,p as Qt,r as Zt,u as te}from"./home-3d-editor-chunk-WDD7UNLK.js";import{k as Kt,o as rt,q as Ut,r as Ht,s as qt,t as Dt,u as nt}from"./home-3d-editor-chunk-DSBSDK5Z.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{a as le,c as oe,d as de,e as pe,j as ce,l as P}from"./home-3d-editor-chunk-MD5DV5LV.js";import{b as Bt}from"./home-3d-editor-chunk-TQCHIECN.js";import{a as T}from"./home-3d-editor-chunk-IA3SIIPF.js";import{a as ie,d as H,i as R,j as q,p as se,r as pt,s as ae,t as ct,u as ht}from"./home-3d-editor-chunk-RPY7QHWW.js";import{a as D}from"./home-3d-editor-chunk-QSVBB2BX.js";import"./home-3d-editor-chunk-E3OKGABR.js";import{b as Tt,c as Mt,e as Ot,j as _,k as F}from"./home-3d-editor-chunk-S2PACXSU.js";import{a as m}from"./home-3d-editor-chunk-TAAEQO2A.js";import{a as ot,b as Gt}from"./home-3d-editor-chunk-PB7FSMSB.js";import{b as L}from"./home-3d-editor-chunk-7JF7EJW5.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{d as et,g as Ft,h as it,i as z}from"./home-3d-editor-chunk-WQRZOCJ3.js";import"./home-3d-editor-chunk-SSQVEAZZ.js";import{d as at}from"./home-3d-editor-chunk-GDDXIJFP.js";import{G as A,a as Z,b as Pt,h as tt}from"./home-3d-editor-chunk-FLA44D5B.js";import{b as k,c as a,d as y,f as n,i as v}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var ti=10,Ae=24,_t=4,ei=96,Fe="home3d.lib.open",ze="home3d.lib.fav",Ie="home3d.lib.recent",Ke="home3d.lib.recent.shut",Ue="home3d.lib.shut",He="home3d.lib.filters",qe=new Set(["fav","other-rooms"]),ii=["mine","sofa","lamp"],$=u=>`${u.type}|${u.packRelease}`;function M(u,t){try{let e=localStorage.getItem(u);return e?JSON.parse(e):t}catch{return t}}function S(u,t){try{localStorage.setItem(u,JSON.stringify(t))}catch{}}var si=30;function ai(u,t,e){let i=0,s=0;return[u,...t.filter(r=>r!==u)].filter(r=>r===u||e.has(r)?++i<=ti:++s<=si)}function De(u){let t=M(u,[]);return Array.isArray(t)?t.filter(e=>typeof e=="string"):[]}var $t=class extends v{static properties={entries:{attribute:!1},language:{attribute:!1},roomHint:{attribute:!1},admin:{type:Boolean},lite:{type:Boolean},t:{attribute:!1},thumb:{attribute:!1},updates:{attribute:!1},kits:{attribute:!1},names:{attribute:!1,hasChanged:()=>!1},start:{attribute:!1},_away:{state:!0},_awayAll:{state:!0},_query:{state:!0},_room:{state:!0},_electric:{state:!0},_light:{state:!0},_outdoor:{state:!0},_live:{state:!0},_pack:{state:!0},_open:{state:!0},_shut:{state:!0},_searchShut:{state:!0},_fav:{state:!0},_recent:{state:!0},_recentShut:{state:!0},_thumbs:{state:!0},_shown:{state:!0},_limits:{state:!0},_filtersOpen:{state:!0},_status:{state:!0}};installed=new Set;here=new Set;left=new Set;awaited=!1;awayFor=null;defaultOpen=new Set;resultText="";filterKey="";announcedKey=null;statusTimer;roomTouched=!1;observer=null;observed=new WeakSet;wanted=new Set;drawing=0;warmTimer;queue=[];constructor(){super(),this.entries=[],this.language="en",this.roomHint=null,this.admin=!0,this.lite=(navigator.hardwareConcurrency??4)<=2||(navigator.deviceMemory??4)<=2,this.t=e=>e,this.thumb=null,this.updates=new Set,this.kits=null,this.names=null,this.start=null,this._away=[],this._awayAll=new Set,this._query="",this._room=null,this._electric=!1,this._light=!1,this._outdoor=!1,this._live=!1,this._pack=null;let t=M(Fe,null);this._open=Array.isArray(t)?new Set(t):null,this._shut=new Set(M(Ue,[])),this._searchShut=new Set,this._fav=De(ze),this._recent=De(Ie),this._recentShut=M(Ke,!1)===!0,this._thumbs=new Map,this._shown=new Map,this._limits=new Map,this._filtersOpen=M(He,!1)===!0,this._status=""}willUpdate(t){if(t.has("start")&&this.start&&(this._query=this.start.query,this.start.added&&(this.announcedKey="")),t.has("entries")&&(this.installed=new Set(this.entries.flatMap(e=>e.pack?[e.pack]:[])),this.here=new Set(this.entries.map(e=>e.type))),t.has("roomHint")&&!this.roomTouched&&(this._room=this.roomHint),t.has("entries")){clearTimeout(this.warmTimer);let e=this.entries,i=s=>{let r=Math.min(e.length,s+200);se(e.slice(s,r)),r<e.length&&(this.warmTimer=setTimeout(()=>i(r),0))};this.warmTimer=setTimeout(()=>i(0),300),this._pack&&!this.entries.some(s=>s.pack===this._pack)&&(this._pack=null),this.queue=[],this.resetPictures(this.entries)}}resetPictures(t){let e=new Set(t.map($));this._thumbs=new Map([...this._thumbs].filter(([i])=>e.has(i))),this.wanted=new Set([...this.wanted].filter(i=>this._thumbs.has(i)))}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.warmTimer),clearTimeout(this.statusTimer),this.observer?.disconnect(),this.observer=null}askAway(){if(!this.names||!this._query.trim())return;let t=this.awayFor;if(t&&t.language===this.language&&oe(t.installed,this.installed)&&[...t.here].every(i=>this.here.has(i)))return;let e=this.awayFor={language:this.language,installed:this.installed,here:this.here};this.names().then(i=>{this.awayFor===e&&(this.left=new Set(i.filter(s=>s.partial).map(s=>s.id)),this._away=re(i,this.language,s=>this.t(`lib_kind_${s}`)))}).catch(()=>{this.awayFor===e&&(this._away=[])})}updated(t){this.askAway(),this.awaited&&t.has("entries")&&(this.awaited=!1,this.renderRoot.querySelector(".fp3d-lib-head")?.focus()),t.has("start")&&this.start?.added&&this.renderRoot.querySelector(".fp3d-lib-head")?.focus();let e=`${this._query.trim()}|${this.filterKey}`;if(this.announcedKey===null?this.announcedKey=e:e!==this.announcedKey&&(this.announcedKey=e,clearTimeout(this.statusTimer),this.statusTimer=setTimeout(()=>this._status=this.resultText,500)),this.lite||!this.thumb)return;this.observer??=new IntersectionObserver(s=>{for(let r of s){if(!r.isIntersecting)continue;let l=this.byKey.get(r.target.dataset.key??"");l&&this.want(l)}},{root:null,rootMargin:"200px"});let i=this.byKey;for(let s of this.renderRoot.querySelectorAll(".fp3d-lc-pic[data-key]")){if(!this.observed.has(s)){this.observed.add(s),this.observer.observe(s);continue}let r=i.get(s.dataset.key??"");!r||this._thumbs.has($(r))||this.wanted.has($(r))||(this.observer.unobserve(s),this.observer.observe(s))}}get byKey(){return new Map(this.entries.map(t=>[t.key,t]))}showVariant(t,e,i){if(this.lite||!this.thumb){this.preview(e?.type??null,i);return}let s=new Map(this._shown);e?s.set(t,e.key):s.delete(t),this._shown=s,e&&this.want(e)}want(t){let e=$(t);this._thumbs.has(e)||this.wanted.has(e)||(this.wanted.add(e),this.queue.push(t),this.drain())}drain(){for(;this.drawing<2&&this.queue.length;){let t=this.queue.shift();this.drawing++;let e=$(t),i=`${e}|${ei}|1`;T(i,()=>this.thumb?this.thumb(t):Promise.resolve(null)).then(s=>{if(s){let r=new Map(this._thumbs);r.set(e,s),this._thumbs=r}else this.wanted.delete(e)}).catch(()=>this.wanted.delete(e)).finally(()=>{this.drawing--,this.drain()})}}pick(t){this.admin&&(this._recent=ai(t.key,this._recent,new Set(this.entries.map(e=>e.key))),S(Ie,this._recent),this.resetFilters(),this.dispatchEvent(new CustomEvent("library-add",{detail:{type:t.type,mirror:!!t.mirror},bubbles:!0,composed:!0})))}preview(t,e){this.lite&&this.dispatchEvent(new CustomEvent("library-preview",{detail:{type:t,element:e},bubbles:!0,composed:!0}))}toggleFav(t){this._fav=this._fav.includes(t)?this._fav.filter(e=>e!==t):[...this._fav,t],S(ze,this._fav)}toggleRecent(){this._recentShut=!this._recentShut,S(Ke,this._recentShut)}isOpen(t,e){return t==="recent"?!this._recentShut:e?!this._searchShut.has(t):qe.has(t)?!this._shut.has(t):(this._open??this.defaultOpen).has(t)}toggleOpen(t,e){if(t==="recent")return this.toggleRecent();let i=s=>{let r=new Set(s);return r.has(t)?r.delete(t):r.add(t),r};e?this._searchShut=i(this._searchShut):qe.has(t)?(this._shut=i(this._shut),S(Ue,[...this._shut])):(this._open=i(this._open??this.defaultOpen),S(Fe,[...this._open]))}setQuery(t){!!this._query.trim()!=!!t.trim()&&(this._searchShut=new Set),this._query=t}setFiltersOpen(t){this._filtersOpen=t,S(He,t)}setRoom(t){this.roomTouched=!0,this._room=t}get filter(){let t=this._query.trim()&&!this.roomTouched?null:this._room;return{query:this._query,room:t,electric:this._electric,light:this._light,outdoor:this._outdoor,live:this._live,pack:this._pack}}get activeFilters(){return pt(this.filter)}clearFilters(){this.roomTouched=!0,this._room=null,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}resetFilters(){this.roomTouched=!1,this._room=this.roomHint,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}render(){let t=this.t,e=this.filter,i=ae(this.entries,e),s=i.hits,r=this._query.trim().length>0,l=this.byKey,d=new Set(s.map(c=>c.key)),p=c=>({key:c.key,label:c.label,kind:c.kind,rooms:c.rooms,entries:[c]}),f=this._recent.map(c=>l.get(c)).filter(c=>!!c&&d.has(c.key)),h=this._fav.map(c=>l.get(c)).filter(c=>!!c&&d.has(c.key)),o=!!this.kits?.length&&this.admin&&!r,g=R.map(c=>({kind:c,cards:ct(i.inRoom,c)})).filter(c=>c.cards.length||c.kind==="mine"&&o);g.sort((c,E)=>+!c.cards.length-+!E.cards.length);let b=i.otherRooms.length?R.flatMap(c=>ct(i.otherRooms,c)):[],Lt=g.filter(c=>ii.includes(c.kind)).map(c=>c.kind);this.defaultOpen=new Set(Lt.length?Lt:g.length?[g[0].kind]:[]);let O=pt(e),Ze=c=>c==="room"?t(`lib_room_${this._room}`):c==="pack"?this.entries.find(E=>E.pack===this._pack)?.packLabel??this._pack??"":t(`lib_chip_${c}`),Rt=this.packList(),J=O.length,C=this._filtersOpen,Y=this._query.trim(),x=ne(this._away,e,this.installed,s,this.left,this.here),Q=c=>c===1?t("lib_results_one"):t("lib_results",{n:c});return this.resultText=`${Q(s.length)}${x.count?`. ${t("lib_away")}: ${Q(x.count)}`:""}`,this.filterKey=JSON.stringify([e,x.count]),a`<div class="fp3d-lib-top">
        <div class="fp3d-lib-bar">
          <input
            class="fp3d-search"
            type="search"
            aria-label=${t("lib_search_label")}
            placeholder=${t("furniture_search")}
            .value=${this._query}
            @input=${c=>this.setQuery(c.target.value)}
            @keydown=${c=>{c.key==="Escape"&&this.setQuery("")}}
          />
          <button class="fp3d-lib-filterbtn ${C||J?"on":""}" aria-expanded=${C} aria-controls="fp3d-lib-filters" @click=${()=>this.setFiltersOpen(!C)}>
            ${t("lib_filters_btn")}${J?a` <span class="fp3d-lib-badge">${J}</span>`:n}
          </button>
        </div>
        <div id="fp3d-lib-filters" class="fp3d-lib-drawer" ?hidden=${!C}>
          <label class="fp3d-lib-sel"
            ><span>${t("lib_room_label")}</span>
            <select @change=${c=>this.setRoom(c.target.value||null)}>
              <option value="" ?selected=${this._room===null}>${t("lib_room_all")}</option>
              ${q.map(c=>a`<option value=${c} ?selected=${this._room===c}>${t(`lib_room_${c}`)}</option>`)}
            </select></label
          >
          ${Rt.size<2?n:a`<label class="fp3d-lib-sel"
                ><span>${t("lib_pack_label")}</span>
                <select @change=${c=>this._pack=c.target.value||null}>
                  <option value="" ?selected=${this._pack===null}>${t("lib_pack_all")}</option>
                  ${[...Rt].map(([c,E])=>a`<option value=${c} ?selected=${this._pack===c}>${E}</option>`)}
                </select></label
              >`}
          <div class="fp3d-lib-chips" role="group" aria-label=${t("lib_toggles_label")}>
            <button class="fp3d-chip fp3d-chip-f ${this._electric?"on":""}" aria-pressed=${this._electric} @click=${()=>this._electric=!this._electric}><span aria-hidden="true">⚡</span> ${t("lib_chip_electric")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._light?"on":""}" aria-pressed=${this._light} @click=${()=>this._light=!this._light}><span aria-hidden="true">💡</span> ${t("lib_chip_light")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._outdoor?"on":""}" aria-pressed=${this._outdoor} @click=${()=>this._outdoor=!this._outdoor}><span aria-hidden="true">🌳</span> ${t("lib_chip_outdoor")}</button>
            ${this.entries.some(c=>c.live)?a`<button class="fp3d-chip fp3d-chip-f ${this._live?"on":""}" aria-pressed=${this._live} title=${t("lib_live_hint")} @click=${()=>this._live=!this._live}><span aria-hidden="true">✨</span> ${t("lib_chip_live")}</button>`:n}
          </div>
        </div>
        ${O.length?a`<div class="fp3d-lib-active">
              <span>${t("lib_filters")} ${O.map(Ze).join(" \xB7 ")}${i.hiddenByChips?a` <span class="fp3d-lib-hidden">(${t("lib_hidden_by_filters",{n:i.hiddenByChips})})</span>`:n}</span>
              <button class="fp3d-lib-clear" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>
            </div>`:n}
      </div>
      <div class="fp3d-lib-sr" role="status" aria-live="polite">${this._status}</div>
      ${!r&&this.roomHint&&this._room===this.roomHint&&!this.roomTouched?a`<p class="fp3d-lib-hint">${t("lib_hint_room")}</p>`:n}
      ${s.length?n:a`<div class="fp3d-lib-empty">
            <p class="fp3d-lib-hint">${Y?x.count?t("lib_away_only",{q:Y}):t("lib_no_match",{q:Y}):t("furniture_search_none")}</p>
            ${i.hiddenByChips?a`<p class="fp3d-lib-hint">${t("lib_hidden_by_filters",{n:i.hiddenByChips})}</p>`:n}
            ${O.length?a`<button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>`:n}
          </div>`}
      ${i.cut?a`<p class="fp3d-lib-hint">${t("lib_keep_typing",{n:i.cut})}</p>`:n}
      ${f.length&&!r?this.section("recent",`\u{1F558} ${t("lib_recent")}`,f.map(p),r):n}
      ${h.length?this.section("fav",`\u2605 ${t("lib_favorites")}`,h.map(p),r):n}
      ${g.map(c=>this.section(c.kind,t(`lib_kind_${c.kind}`),c.cards,r))}
      ${b.length?this.section("other-rooms",t("lib_other_rooms",{n:i.otherRooms.length}),b,r):n}
      ${x.count?this.awaySection(x,Q):n}`}awaySection(t,e){let i=this.t,s=this.isOpen("away",!0),r=l=>this._awayAll.has(l.id)||l.hits.length<=_t+1;return a`<button class="fp3d-lib-head fp3d-lib-toggle" aria-expanded=${s} @click=${()=>this.toggleOpen("away",!0)}>
        <span class="fp3d-lib-caret">${s?"\u25BE":"\u25B8"}</span>${i("lib_away")} <span class="fp3d-lib-count">${t.count}</span>
      </button>
      ${s?a`<ul class="fp3d-lib-away">
              ${t.packs.map(l=>a`<li>
                  <b>${l.name}</b> <span class="fp3d-lib-away-count">${e(l.hits.length)}</span>
                  <ul>
                    ${(r(l)?l.hits:l.hits.slice(0,_t)).map(({name:d,ids:p})=>a`<li>
                        <span>${d}</span>
                        ${this.admin?a`<button class="fp3d-lib-away-add" aria-label="${i("lib_away_item")}: ${d}" @click=${()=>this.addAway(l,p)}>${i("lib_away_item")}</button>`:n}
                      </li>`)}
                  </ul>
                  ${r(l)?n:a`<button class="fp3d-lib-away-more" @click=${()=>this._awayAll=new Set([...this._awayAll,l.id])}>${i("lib_more",{n:l.hits.length-_t})}</button>`}
                  ${this.admin&&l.items>1?a`<button class="fp3d-lib-away-more" aria-label="${i("lib_away_pack",{n:l.items})}: ${l.name}" @click=${()=>this.addAway(l)}>${l.partial?i("pi_add_all"):i("lib_away_pack",{n:l.items})}</button>`:n}
                </li>`)}
            </ul>`:n}`}addAway(t,e){this.awaited=t.partial,this.dispatchEvent(new CustomEvent("library-add-pack",{detail:{pack:t.id,query:this._query,partial:t.partial,...e?{items:e}:{}},bubbles:!0,composed:!0}))}packList(){let t=new Map;for(let e of this.entries)e.pack&&e.packLabel&&t.set(e.pack,e.packLabel);return t}section(t,e,i,s){let r=t==="recent",l=this.isOpen(t,s),d=this._limits.get(t)??Ae,p=i.slice(0,d),f=i.reduce((h,o)=>h+o.entries.length,0);return a`<button class="fp3d-lib-head fp3d-lib-toggle ${r?"fp3d-lib-recent":""}" aria-expanded=${l} @click=${()=>this.toggleOpen(t,s)}>
        <span class="fp3d-lib-caret">${l?"\u25BE":"\u25B8"}</span>${e} <span class="fp3d-lib-count">${f}</span>
      </button>
      ${l&&t==="mine"?this.kitRow(s):n}
      ${l?a`<div class="fp3d-lib-grid ${r?"fp3d-lib-recent-grid":""}">${ee(p,h=>h.key,h=>this.card(h))}</div>
            ${i.length>d?a`<button class="fp3d-lib-more" @click=${()=>{let h=new Map(this._limits);h.set(t,d+Ae*2),this._limits=h}}>${this.t("lib_more",{n:i.length-d})}</button>`:n}`:n}`}kitRow(t){return!this.kits?.length||!this.admin||t?n:a`<div class="fp3d-lib-kits">
      <span class="fp3d-lib-hint">${this.t("lib_kits_hint")}</span>
      ${this.kits.map(e=>a`<button class="fp3d-lib-kit" @click=${()=>this.openKit(e.id,null)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
    </div>`}openKit(t,e){let i=e?e.split(":").slice(2).join(":"):void 0;this.dispatchEvent(new CustomEvent("library-kit",{detail:{kit:t,...i?{item:i}:{}},bubbles:!0,composed:!0}))}card(t){let e=this.t,i=t.entries[0],s=t.entries.length>1,r=this._fav.includes(i.key),l=this._shown.get(i.key),d=l&&t.entries.find(o=>o.key===l)||i,p=this._thumbs.get($(d))??this._thumbs.get($(i)),f=`${t.entries.some(o=>o.live)?"\u2728":""}${i.light?"\u{1F4A1}":i.electric?"\u26A1":""}`,h=de(t.entries.map(o=>o.type),this.updates,this.admin);return a`<div class="fp3d-lc ${s?"fp3d-lc-family":""}" title=${d.ikea?`${d.label} (IKEA ${d.ikea})`:d.label} @mouseleave=${()=>s&&this.showVariant(i.key,null,null)}>
      <button
        class="fp3d-lc-main"
        ?disabled=${!this.admin}
        @click=${()=>this.pick(i)}
        @mouseenter=${o=>this.preview(i.type,o.currentTarget)}
        @focus=${o=>this.preview(i.type,o.currentTarget)}
        @mouseleave=${()=>this.preview(null,null)}
        @blur=${()=>this.preview(null,null)}
      >
        ${this.lite?n:a`<span class="fp3d-lc-pic" data-key=${i.key}>${p?a`<img src=${p} alt="" loading="lazy" class=${(this._thumbs.has($(d))?d:i).mirror?"fp3d-lc-mirrored":""} />`:a`<span class="fp3d-lc-wait"></span>`}</span>`}
        <span class="fp3d-lc-label">${t.label}${f?a` <span class="fp3d-lc-badge">${f}</span>`:n}</span>
        <span class="fp3d-lc-sub">${s?e("lib_sizes",{n:t.entries.length}):ht(i.size,this.language)}${i.packLabel?a` · ${i.packLabel}`:a` · ${e("lib_basic")}`}</span>
      </button>
      ${s?a`<div class="fp3d-lc-chips">
            ${t.entries.map(o=>a`<button
                title="${o.label} · ${ht(o.size,this.language)}"
                ?disabled=${!this.admin}
                class="fp3d-lc-chip ${d.key===o.key&&s&&l?"on":""}"
                @click=${()=>this.pick(o)}
                @mouseenter=${g=>this.showVariant(i.key,o,g.currentTarget)}
                @focus=${g=>this.showVariant(i.key,o,g.currentTarget)}
                @mouseleave=${()=>this.preview(null,null)}
                @blur=${()=>this.preview(null,null)}
              >${o.variant??o.label}</button>`)}
          </div>`:n}
      ${h.length?a`<button
            class="fp3d-lc-update"
            title=${e("lib_update_title")}
            @click=${()=>this.dispatchEvent(new CustomEvent("library-update",{detail:{types:h},bubbles:!0,composed:!0}))}
          >
            ⟳ ${e("upd_update")}
          </button>`:n}
      ${i.kit&&this.admin?a`<button class="fp3d-lc-kit" title=${e("lib_kit_edit")} aria-label="${e("lib_kit_edit")}: ${i.label}" @click=${()=>this.openKit(i.kit,i.type)}>✎</button>`:n}
      <button class="fp3d-lc-fav ${r?"on":""}" title=${e(r?"lib_fav_remove":"lib_fav_add")} aria-label=${e(r?"lib_fav_remove":"lib_fav_add")} @click=${()=>this.toggleFav(i.key)}>${r?"\u2605":"\u2606"}</button>
    </div>`}static styles=[_,k`
      :host {
        display: block;
      }
      /* the search and the filter button stay in view above the results (sticky in the scrolling side panel, #300) */
      .fp3d-lib-top {
        position: sticky;
        top: 0;
        z-index: 3;
        margin: 0 -2px;
        padding: 6px 2px 2px;
        background: var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
        /* solid up to the panel's top edge too (#320): the side panel's top padding sits above a top:0 sticky box, and
           the rows scrolled up into it showed through */
        box-shadow: 0 -14px 0 var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
      }
      .fp3d-lib-bar {
        display: flex;
        gap: 6px;
        margin-bottom: 6px;
      }
      .fp3d-search {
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
      .fp3d-lib-filterbtn {
        flex: none;
        min-height: 36px;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        cursor: pointer;
      }
      .fp3d-lib-filterbtn.on {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-badge {
        display: inline-block;
        min-width: 16px;
        padding: 0 5px;
        font-size: 11px;
        font-weight: 700;
        line-height: 16px;
        text-align: center;
        color: var(--fp3d-primary-text);
        background: var(--fp3d-primary);
        border-radius: 999px;
      }
      .fp3d-lib-drawer {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-bottom: 6px;
      }
      .fp3d-lib-drawer[hidden] {
        display: none;
      }
      .fp3d-lib-drawer .fp3d-lib-chips {
        grid-column: 1 / -1;
        margin-bottom: 0;
      }
      .fp3d-lib-sel {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        font-size: 11px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-sel select {
        min-height: 36px;
        min-width: 0;
        box-sizing: border-box;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: var(--fp3d-panel, #0d1424);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 0 6px;
      }
      .fp3d-lib-sr {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
      }
      .fp3d-lib-empty {
        margin: 4px 0 8px;
      }
      .fp3d-lib-clear-big {
        padding: 6px 12px;
      }
      .fp3d-lib-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 6px;
      }
      /* fingers need 40-44 px; the shared coarse rules live in the editor's styles and do not reach this shadow root */
      @media (pointer: coarse) {
        .fp3d-search,
        .fp3d-lib-filterbtn,
        .fp3d-lib-sel select,
        .fp3d-chip,
        .fp3d-lib-clear,
        .fp3d-lib-more,
        .fp3d-lib-away .fp3d-lib-away-add,
        .fp3d-lib-away .fp3d-lib-away-more,
        .fp3d-lib-head {
          min-height: var(--fp3d-touch, 44px);
        }
        .fp3d-lib-filterbtn,
        .fp3d-chip {
          min-width: 40px;
        }
      }
      .fp3d-chip {
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 3px 9px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-chip.on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: var(--fp3d-accent);
        font-weight: 600;
      }
      .fp3d-chip-f {
        font-size: 11px;
      }
      .fp3d-lib-hint {
        margin: 2px 0 8px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-active {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 8px;
        margin: 0 0 8px;
        padding: 5px 8px;
        font-size: 12px;
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-accent);
        border-radius: 8px;
        background: rgba(80, 200, 255, 0.08);
      }
      .fp3d-lib-hidden {
        color: var(--fp3d-muted);
      }
      .fp3d-lib-clear {
        margin-left: auto;
        padding: 2px 8px;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        color: var(--fp3d-accent);
        background: none;
        border: 1px solid var(--fp3d-accent);
        border-radius: 999px;
        cursor: pointer;
      }
      .fp3d-lib-head {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        margin: 10px 0 4px;
        padding: 4px 0;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        border-bottom: 1px solid var(--fp3d-line);
        text-align: left;
        cursor: pointer;
      }
      .fp3d-lib-recent {
        padding-left: 8px;
        border-left: 3px solid var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 10%, transparent);
      }
      .fp3d-lib-recent-grid {
        padding: 6px 0 6px 8px;
        border-left: 3px solid var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 5%, transparent);
      }
      .fp3d-lib-caret {
        width: 10px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-count {
        margin-left: auto;
        font-weight: 400;
        font-size: 12px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-lib-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
        gap: 6px;
      }
      .fp3d-lc {
        position: relative;
        display: flex;
        flex-direction: column;
        /* cards out of view are not laid out or painted: a first letter typed shows hundreds of them (#131) */
        content-visibility: auto;
        contain-intrinsic-size: auto 220px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        overflow: hidden;
      }
      .fp3d-lc:hover {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lc-main {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 2px;
        padding: 6px 6px 5px;
        font: inherit;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        text-align: left;
        cursor: pointer;
      }
      .fp3d-lc-main:disabled {
        cursor: default;
        opacity: 0.6;
      }
      .fp3d-lc-pic {
        display: block;
        height: 64px;
        border-radius: 6px;
        background: radial-gradient(ellipse at 50% 70%, rgba(80, 200, 255, 0.12), transparent 70%);
      }
      .fp3d-lc-pic img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .fp3d-lc-pic img.fp3d-lc-mirrored {
        transform: scaleX(-1);
      }
      .fp3d-lc-wait {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.03);
      }
      .fp3d-lc-label {
        font-size: 12px;
        font-weight: 500;
        line-height: 1.25;
        padding-right: 16px;
      }
      .fp3d-lc-badge {
        font-size: 10px;
      }
      .fp3d-lc-sub {
        font-size: 10.5px;
        color: var(--fp3d-muted);
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-lc-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
        padding: 0 6px 6px;
      }
      .fp3d-lc-chip {
        font: inherit;
        font-size: 11px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid var(--fp3d-line);
        border-radius: 6px;
        padding: 2px 6px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-lc-chip:hover,
      .fp3d-lc-chip.on {
        border-color: var(--fp3d-accent);
        color: var(--fp3d-accent);
      }
      .fp3d-lc-fav {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 22px;
        height: 22px;
        padding: 0;
        font-size: 14px;
        line-height: 22px;
        color: #e6eef6;
        background: rgba(4, 16, 24, 0.62);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .fp3d-lc-fav.on,
      .fp3d-lc-fav:hover {
        color: #ffd166;
      }
      @media (pointer: coarse) {
        .fp3d-lc-fav {
          width: 32px;
          height: 32px;
          font-size: 18px;
          line-height: 32px;
        }
        .fp3d-lc-fav::after {
          content: "";
          position: absolute;
          inset: -4px -4px -8px -8px;
        }
      }
      .fp3d-lc-update {
        position: absolute;
        top: 4px;
        left: 4px;
        padding: 2px 7px;
        font: inherit;
        font-size: 10.5px;
        font-weight: 600;
        color: #04101a;
        background: #ffd166;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
      }
      .fp3d-lc-kit {
        position: absolute;
        top: 4px;
        left: 4px;
        width: 24px;
        height: 24px;
        padding: 0;
        font: inherit;
        font-size: 13px;
        color: #e6eef6;
        background: rgba(4, 16, 24, 0.62);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .fp3d-lc-kit:hover,
      .fp3d-lc-kit:focus-visible {
        color: var(--fp3d-accent);
      }
      .fp3d-lib-away {
        display: grid;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .fp3d-lib-away ul {
        margin: 2px 0 0;
        padding: 0;
        list-style: none;
      }
      .fp3d-lib-away ul li {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 3px 0;
      }
      .fp3d-lib-away ul span {
        flex: 1;
        min-width: 0;
      }
      .fp3d-lib-away > li {
        padding: 8px 8px 8px 10px;
        font-size: 13px;
        line-height: 1.35;
        overflow-wrap: anywhere;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .fp3d-lib-away b {
        font-weight: 600;
      }
      .fp3d-lib-away-count {
        white-space: nowrap;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-away-more {
        min-height: 32px;
        margin-inline-end: 14px;
        padding: 0;
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-accent);
        background: none;
        border: 0;
        cursor: pointer;
      }
      .fp3d-lib-away-add {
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
      .fp3d-lib-away-add:hover,
      .fp3d-lib-away-add:focus-visible {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-kits {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: 4px 0 8px;
      }
      .fp3d-lib-kits .fp3d-lib-hint {
        flex-basis: 100%;
        margin: 0;
      }
      .fp3d-lib-kit {
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: none;
        border: 1px dashed var(--fp3d-accent);
        border-radius: 10px;
        padding: 6px 10px;
        cursor: pointer;
      }
      .fp3d-lib-kit:hover,
      .fp3d-lib-kit:focus-visible {
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
      }
      .fp3d-lib-more {
        display: block;
        width: 100%;
        margin: 6px 0 2px;
        padding: 6px;
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-accent);
        background: none;
        border: 1px dashed var(--fp3d-line);
        border-radius: 8px;
        cursor: pointer;
      }
    `]};m("fp3d-library",$t);var ri=24,Ge=6,je=3,yt=[2,je+Ge],ni=0;function Ne(u){let t="";do t=`g${Date.now().toString(36)}${(ni++).toString(36)}`;while(u.some(e=>e.id===t));return t}function Be(u){let e=u.currentTarget?.clientWidth||1;return Math.min(.999,Math.max(0,u.offsetX/e))}var xt=class extends v{static properties={heading:{},space:{attribute:!1},labels:{attribute:!1},slots:{attribute:!1},gear:{attribute:!1},loose:{attribute:!1},gearOf:{attribute:!1},looseOf:{attribute:!1},nameOf:{attribute:!1},editable:{type:Boolean},linker:{attribute:!1},t:{attribute:!1},selected:{state:!0},pick:{state:!0},ghost:{state:!0},refused:{state:!0},face:{state:!0}};constructor(){super(),this.heading="",this.labels=[],this.slots=[],this.gear=[],this.loose=[],this.gearOf=()=>null,this.looseOf=()=>null,this.nameOf=t=>t,this.editable=!1,this.linker=null,this.t=t=>t,this.selected=null,this.pick=null,this.ghost=null,this.refused=null,this.face="front"}get hasRear(){return this.space?.rear!==!1}get shownFace(){return this.hasRear?this.face:"front"}send(t){this.slots=t,this.dispatchEvent(new CustomEvent("rack-change",{detail:{slots:t},bubbles:!0,composed:!0}))}refuse(t){this.refused={units:t.units,clash:t.clash,why:t.why??"overlap"}}setFace(t){this.face=t,this.ghost=null,this.refused=null}pickGear(t){this.editable&&(this.refused=null,this.ghost=null,this.pick=this.pick&&"add"in this.pick&&this.pick.add===t?null:{add:t})}tapSlot(t){this.refused=null,this.ghost=null,this.pick=null,this.selected=this.selected===t?null:t}startMove(){let t=this.slots.find(e=>e.id===this.selected);!this.editable||!t||t.on||(this.refused=null,this.pick={move:t.id})}hoverUnit(t,e=0){if(t===null||!this.pick){this.ghost=null;return}let i=this.candidate(t,e,null);!i||this.isLane(i)||this.showGhost(i)}hoverLane(t,e){let i=this.pick?this.candidate(t,0,e):null;!i||!this.isLane(i)||this.showGhost(i)}showGhost(t){let e=Jt(this.space,this.slots,t,this.gearOf,this.looseOf);this.ghost={units:e.units,ok:e.ok,clash:e.clash,...t.col?{col:t.col}:{}}}tapUnit(t,e=0){let i=this.pick&&this.candidate(t,e,null);if(!i||this.isLane(i)){(!this.pick||!this.editable)&&(this.selected=null,this.refused=null);return}this.place(i)}tapLane(t,e){let i=this.pick&&this.candidate(t,0,e);i&&this.isLane(i)&&this.place(i)}place(t){if(!this.pick||!this.editable)return;let i=U(this.space,this.slots,t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.ghost=null,this.pick=null,this.selected=t.id,this.send(i.slots)}nudge(t){let e=this.slots.find(s=>s.id===this.selected);if(!this.editable||!e||e.on)return;let i=Yt(this.space,this.slots,e.id,e.u+t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.send(i.slots)}nudgeCol(t){let e=this.slots.find(i=>i.id===this.selected);!e||e.on||this.replace({...e,col:(e.col??0)+t})}flipFace(){let t=this.slots.find(s=>s.id===this.selected);if(!t||t.on)return;let{face:e,...i}=t;this.replace(t.face==="rear"?i:{...i,face:"rear"})}putOnShelf(t){let e=this.slots.find(r=>r.id===this.selected);if(!this.editable||!e||e.on||!this.gearOf(e.type)?.gear.shelf)return;let i={id:Ne(this.slots),type:t,u:e.u,on:e.id},s=U(this.space,this.slots,i,this.gearOf,this.looseOf);if(!s.ok)return this.refuse(s);this.refused=null,this.send(s.slots)}replace(t){if(!this.editable)return;let e=U(this.space,this.slots,t,this.gearOf,this.looseOf);if(!e.ok)return this.refuse(e);this.refused=null,this.send(e.slots)}rename(t){if(!this.editable||!this.selected)return;let e=t.trim().slice(0,60);this.send(this.slots.map(i=>i.id===this.selected?{...i,name:e||null}:i))}relink(t){!this.editable||!this.selected||this.send(this.slots.map(e=>e.id===this.selected?{...e,...t(e)}:e))}linkDevice(t){if(!this.editable||!this.linker||!t)return;let e=this.linker.fromDevice(t);this.relink(i=>({entity:e.entity,links:e.links.slice(0,16),...!i.name&&e.name?{name:e.name.slice(0,60)}:{}}))}setStatusEntity(t){this.relink(e=>({entity:t||null,links:(e.links??[]).filter(i=>i!==t)}))}addLink(t){let e=this.slots.find(s=>s.id===this.selected),i=e?.links??[];!e||!t||t===e.entity||i.includes(t)||i.length>=16||this.relink(()=>({links:[...i,t]}))}removeLink(t){this.relink(e=>({links:(e.links??[]).filter(i=>i!==t)}))}deleteSelected(){if(!this.editable||!this.selected)return;let t=this.selected;this.selected=null,this.pick=null,this.refused=null,this.send(Qt(this.slots,t))}close(){this.dispatchEvent(new CustomEvent("rack-close",{bubbles:!0,composed:!0}))}isLane(t){let e=this.gearOf(t.type);return!!e&&e.gear.u<1}candidate(t,e,i){let s=this.pick;if(!s)return null;let r="add"in s?{id:Ne(this.slots),type:s.add,u:t}:this.slots.find(b=>b.id===s.move);if(!r)return null;let l=this.gearOf(r.type),{col:d,face:p,...f}={...r,u:t},h=f,o=i??(l&&l.gear.u>=1?Math.floor(e*K[l.gear.width]):0);return o&&(h.col=o),("add"in s?this.shownFace:r.face??"front")==="rear"&&l?.gear.depth!=="full"&&(h.face="rear"),h}onKey=t=>{t.target?.tagName!=="INPUT"&&(t.key==="Escape"?(t.stopPropagation(),this.pick||this.refused?(this.pick=null,this.ghost=null,this.refused=null):this.close()):t.key==="ArrowUp"||t.key==="ArrowDown"?(t.preventDefault(),t.stopPropagation(),this.nudge(t.key==="ArrowUp"?1:-1)):t.key==="ArrowLeft"||t.key==="ArrowRight"?(t.preventDefault(),t.stopPropagation(),this.nudgeCol(t.key==="ArrowRight"?1:-1)):t.key==="Delete"&&(t.stopPropagation(),this.deleteSelected()))};row(t,e){return`${this.space.u-(t+e-1)+1} / span ${e}`}column(t,e){let i=this.gearOf(t);if(i&&i.gear.u<1)return`${yt[e]??yt[0]} / span 1`;let s=i?K[i.gear.width]:1,r=Ge/s;return`${je+Math.min(e,s-1)*r} / span ${r}`}onFace(t){let e=this.gearOf(t.type);return e?Xt(t,e.gear).includes(this.shownFace):this.shownFace==="front"}render(){let t=this.t,e=this.space?.u??0,i=Array.from({length:e},(o,g)=>e-g),s=this.space?te(this.space,this.slots,this.gearOf,this.looseOf):[],r=new Set(this.refused?.units??[]),l=new Set([...this.refused?.clash??[],...this.ghost&&!this.ghost.ok?this.ghost.clash:[],...s.map(o=>o.id)]),d=this.slots.find(o=>o.id===this.selected)??null,p=o=>this.labels[o-1]??o,f=this.slots.filter(o=>!o.on&&this.onFace(o)),h=this.pick?"add"in this.pick?this.pick.add:this.slots.find(o=>this.pick&&"move"in this.pick&&o.id===this.pick.move)?.type:void 0;return a`<div class="fp3d-rack-veil" @click=${o=>D(o)&&this.close()} @keydown=${this.onKey}>
      <div class="fp3d-rack-sheet" role="dialog" aria-modal="true" aria-label=${t("rack_edit")} tabindex="-1" ${I()}>
        <div class="fp3d-rack-head">
          <h3>${this.heading||t("rack_edit")}</h3>
          ${this.renderTotals()}
          ${this.hasRear?a`<div class="fp3d-rack-faces" role="group">
                ${["front","rear"].map(o=>a`<button class="fp3d-btn" aria-pressed=${this.shownFace===o} @click=${()=>this.setFace(o)}>${t(`rack_face_${o}`)}</button>`)}
              </div>`:n}
          <button class="fp3d-btn" aria-label=${t("close")} @click=${()=>this.close()}>✕</button>
        </div>
        <div class="fp3d-rack-body">
          <div class="fp3d-rack-elev" style="grid-template-rows: repeat(${e}, ${ri}px)" @pointerleave=${()=>this.hoverUnit(null)}>
            ${i.map(o=>a`<span class="fp3d-rack-num fp3d-rack-left" style="grid-row: ${this.row(o,1)}">${p(o)}</span>
                ${yt.map((g,b)=>a`<button
                      class="fp3d-rack-lane"
                      style="grid-row: ${this.row(o,1)}; grid-column: ${g}"
                      aria-label=${`${b?"\u25B6":"\u25C0"} ${t("rack_unit",{n:p(o)})}`}
                      @pointerenter=${()=>this.hoverLane(o,b)}
                      @click=${()=>this.tapLane(o,b)}
                    ></button>`)}
                <button
                  class="fp3d-rack-cell ${r.has(o)?"fp3d-rack-bad":""}"
                  style="grid-row: ${this.row(o,1)}"
                  data-u=${o}
                  aria-label=${t("rack_unit",{n:p(o)})}
                  @pointermove=${g=>this.hoverUnit(o,Be(g))}
                  @click=${g=>this.tapUnit(o,Be(g))}
                ></button>
                <span class="fp3d-rack-num fp3d-rack-right" style="grid-row: ${this.row(o,1)}">${p(o)}</span>`)}
            ${f.map(o=>this.renderSlot(o,l))}
            ${this.ghost?.units.length&&h?a`<div
                  class="fp3d-rack-ghost ${this.ghost.ok?"fp3d-rack-ok":"fp3d-rack-bad"}"
                  style="grid-row: ${this.row(Math.max(1,this.ghost.units[0]),Math.min(this.ghost.units.length,e-Math.max(1,this.ghost.units[0])+1))}; grid-column: ${this.column(h,this.ghost.col??0)}"
                ></div>`:n}
          </div>
          <div class="fp3d-rack-side">
            ${this.refused?a`<p class="fp3d-rack-why" role="alert">${t(`rack_${this.refused.why}`)}</p>`:n}
            ${s.length?a`<section class="fp3d-rack-misfits">
                  <p class="fp3d-rack-why" role="alert">${t("rack_misfits",{n:s.length})}</p>
                  <ul>
                    ${s.map(o=>{let g=this.slots.find(b=>b.id===o.id);return a`<li><button class="fp3d-link" @click=${()=>this.tapSlot(g.id)}>${g.name||this.nameOf(g.type)}: ${t(`rack_${o.why}`)}</button></li>`})}
                  </ul>
                </section>`:n}
            ${d?this.renderChosen(d):n}
            ${this.editable?this.renderGear():a`<p class="fp3d-sub">${t("rack_read_only")}</p>`}
          </div>
        </div>
      </div>
    </div>`}renderTotals(){if(!this.space)return n;let t=this.t,e=Zt(this.space,this.slots,this.gearOf,this.looseOf);return a`<p class="fp3d-rack-totals">
      <span>${t("rack_totals",{used:e.used,free:e.free})}</span>
      <span>${e.unknown?t("rack_watts_about",{w:e.watts}):`${e.watts} W`}</span>
    </p>`}renderSlot(t,e){let i=this.space.u,s=dt(t,this.gearOf).length;if(t.u<1||t.u+s-1>i)return n;let r=this.gearOf(t.type),l=b=>["fp3d-rack-gear",b===this.selected?"fp3d-rack-chosen":"",e.has(b)?"fp3d-rack-bad":"",this.pick&&"move"in this.pick&&this.pick.move===b?"fp3d-rack-moving":""].join(" "),d=`grid-row: ${this.row(t.u,s)}; grid-column: ${this.column(t.type,t.col??0)}`,p=t.name||this.nameOf(t.type);if(r&&r.gear.u<1)return a`<button class="${l(t.id)} fp3d-rack-pdu" style=${d} data-slot=${t.id} title=${p} aria-label=${p} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}></button>`;let f=this.linker?.status(t)??null,h=f?a`<i class="fp3d-rack-led fp3d-rack-led-${f}" style="background:${Wt[f]}"></i>`:n,o=a`<span>${p}</span>${s>1?a`<small>${s}U</small>`:n}${h}`;if(!r?.gear.shelf)return a`<button class=${l(t.id)} style=${d} data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>`;let g=this.slots.filter(b=>b.on===t.id);return a`<div class="fp3d-rack-shelf" style=${d}>
      <button class="${l(t.id)} fp3d-rack-shelf-tray" data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>
      ${g.map(b=>a`<button class="${l(b.id)} fp3d-rack-loose" data-slot=${b.id} aria-pressed=${b.id===this.selected} @click=${()=>this.tapSlot(b.id)}>${b.name||this.nameOf(b.type)}</button>`)}
    </div>`}renderChosen(t){let e=this.t,i=dt(t,this.gearOf),s=f=>this.labels[f-1]??f,r=i.length>1?`${s(i[0])}-${s(i.at(-1))}`:`${s(i[0])}`,l=t.on?null:this.gearOf(t.type),d=l?l.gear.u<1?2:K[l.gear.width]:1,p=t.on?this.slots.find(f=>f.id===t.on):null;return a`<section class="fp3d-rack-chosen-box">
      <h4>${t.name||this.nameOf(t.type)}</h4>
      <p class="fp3d-sub">${p?`\u2912 ${p.name||this.nameOf(p.type)}`:e("rack_at",{u:r})}${l&&l.gear.depth==="full"?a` · ${e("rack_full_depth")}`:t.face==="rear"&&this.hasRear?a` · ${e("rack_face_rear")}`:n}</p>
      ${this.editable?a`<label class="fp3d-field"
              >${e("furn_name")}
              <input type="text" maxlength="60" .value=${t.name??""} placeholder=${this.nameOf(t.type)} @change=${f=>this.rename(f.target.value)}
            /></label>
            <div class="fp3d-rack-actions">
              ${t.on?n:a`<button class="fp3d-btn" title=${e("rack_up")} @click=${()=>this.nudge(1)}>▲</button>
                    <button class="fp3d-btn" title=${e("rack_down")} @click=${()=>this.nudge(-1)}>▼</button>
                    ${d>1?a`<button class="fp3d-btn" ?disabled=${(t.col??0)<=0} @click=${()=>this.nudgeCol(-1)}>◀</button>
                          <button class="fp3d-btn" ?disabled=${(t.col??0)>=d-1} @click=${()=>this.nudgeCol(1)}>▶</button>`:n}
                    ${this.hasRear&&l&&l.gear.depth!=="full"?a`<button class="fp3d-btn" @click=${()=>this.flipFace()}>⇄ ${e(t.face==="rear"?"rack_face_front":"rack_face_rear")}</button>`:n}
                    <button class="fp3d-btn" aria-pressed=${!!this.pick&&"move"in this.pick} @click=${()=>this.startMove()}>${e("rack_move")}</button>`}
              <button class="fp3d-btn fp3d-danger" @click=${()=>this.deleteSelected()}>${e("delete")}</button>
            </div>
            ${this.pick&&"move"in this.pick?a`<p class="fp3d-sub">${e("rack_move_hint")}</p>`:n}
            ${l?.gear.shelf?this.renderShelf():n}`:n}
      ${this.renderLinks(t)}
    </section>`}renderLinks(t){let e=this.linker;if(!e)return n;let i=this.t,s=t.links??[],r=(p,f,h,o)=>a`<fp3d-entity-picker
        .options=${p}
        .fixed=${h}
        .value=${f}
        .placeholder=${i("entity_search")}
        @change=${g=>{g.stopPropagation(),o(g.detail.value)}}
      ></fp3d-entity-picker>`,l={id:"none",label:i("entity_none")};if(!this.editable)return t.entity||s.length?a`<h4>${i("rack_links")}</h4>
            <ul class="fp3d-rack-links">
              ${[t.entity,...s].filter(p=>!!p).map(p=>a`<li>${e.label(p)}</li>`)}
            </ul>`:n;let d=e.suggest(t).filter(p=>p!==t.entity&&!s.includes(p));return a`<h4>${i("rack_links")}</h4>
      <label class="fp3d-field">${i("rack_ha_device")} ${r(e.devices,null,[],p=>this.linkDevice(p))}</label>
      <label class="fp3d-field">${i("rack_status_from")} ${r(e.entities,t.entity??"none",[l],p=>this.setStatusEntity(p==="none"?null:p))}</label>
      ${s.length?a`<ul class="fp3d-rack-links">
            ${s.map(p=>a`<li><span>${e.label(p)}</span><button class="fp3d-btn" aria-label=${i("delete")} @click=${()=>this.removeLink(p)}>✕</button></li>`)}
          </ul>`:n}
      ${s.length<16?a`<label class="fp3d-field">${i("rack_link_add")} ${r(e.entities,null,[],p=>this.addLink(p))}</label>`:n}
      ${d.length&&s.length<16?a`<p class="fp3d-sub">${i("rack_suggested")}</p>
            <div class="fp3d-rack-list">${d.map(p=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.addLink(p)}>+ ${e.label(p)}</button>`)}</div>`:n}`}renderShelf(){let t=this.t;return a`<h4>${t("rack_on_shelf")}</h4>
      ${this.loose.length?a`<div class="fp3d-rack-list">${this.loose.map(e=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.putOnShelf(e.type)}>${e.name}</button>`)}</div>`:a`<p class="fp3d-sub">${t("rack_no_loose")}</p>`}`}renderGear(){let t=this.t,e=this.pick&&"add"in this.pick?this.pick.add:null,i=e?(this.gearOf(e)?.gear.u??1)<1:!1;return a`<section>
      <h4>${t("rack_add")}</h4>
      ${this.gear.length?a`<div class="fp3d-rack-list">
            ${this.gear.map(s=>{let r=this.gearOf(s.type)?.gear,d=`${r?.u??1}U${r&&r.width!=="full"?` ${t(`rack_width_${r.width}`)}`:""}`;return a`<button class="fp3d-btn fp3d-rack-choice" aria-pressed=${e===s.type} @click=${()=>this.pickGear(s.type)}>${s.name}<small>${d}</small></button>`})}
          </div>`:a`<p class="fp3d-sub">${t("rack_no_gear")}</p>`}
      ${e?a`<p class="fp3d-sub">${t(i?"rack_lane_hint":"rack_add_hint")}</p>`:n}
    </section>`}static styles=[_,F,k`
      .fp3d-rack-veil {
        position: fixed;
        inset: 0;
        z-index: 30;
        display: flex;
        align-items: center;
        /* at the left, so the editor's 3D pane on the right shows the rack as it changes */
        justify-content: flex-start;
        background: rgba(0, 0, 0, 0.25);
        padding: 16px;
      }
      .fp3d-rack-sheet {
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        box-shadow: var(--fp3d-shadow);
        width: min(720px, 100%);
        max-height: calc(100% - 16px);
        display: flex;
        flex-direction: column;
        outline: none;
      }
      .fp3d-rack-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        border-bottom: 1px solid var(--fp3d-line);
      }
      .fp3d-rack-head h3 {
        margin: 0;
        font-size: 16px;
      }
      .fp3d-rack-body {
        display: flex;
        gap: 16px;
        padding: 14px;
        overflow: auto;
      }
      .fp3d-rack-elev {
        display: grid;
        /* U numbers, the left 0U lane, the U space in 6 (halves take 3, thirds 2), the right lane, U numbers */
        grid-template-columns: 28px 14px repeat(6, minmax(30px, 47px)) 14px 28px;
        flex: none;
        align-self: flex-start;
        border-radius: 6px;
        background: var(--fp3d-bg);
        padding: 6px 0;
      }
      .fp3d-rack-num {
        font-size: 11px;
        color: var(--fp3d-muted);
        display: flex;
        align-items: center;
        justify-content: center;
        font-variant-numeric: tabular-nums;
        border-bottom: 1px dotted var(--fp3d-line);
      }
      .fp3d-rack-left {
        grid-column: 1;
      }
      .fp3d-rack-right {
        grid-column: 10;
      }
      .fp3d-rack-cell,
      .fp3d-rack-gear,
      .fp3d-rack-ghost {
        grid-column: 3 / span 6;
      }
      .fp3d-rack-lane {
        border: 0;
        border-bottom: 1px dotted var(--fp3d-line);
        background: rgba(120, 170, 255, 0.04);
        padding: 0;
        cursor: pointer;
      }
      .fp3d-rack-lane:hover {
        background: rgba(120, 170, 255, 0.14);
      }
      .fp3d-rack-gear.fp3d-rack-pdu {
        margin: 1px 1px;
        padding: 0;
        background: repeating-linear-gradient(180deg, var(--fp3d-bg2) 0 6px, var(--fp3d-line) 6px 8px);
      }
      .fp3d-rack-shelf {
        z-index: 1;
        display: flex;
        align-items: stretch;
        gap: 2px;
        margin: 1px 2px;
        border-bottom: 3px solid var(--fp3d-muted);
        min-width: 0;
      }
      .fp3d-rack-shelf .fp3d-rack-gear {
        margin: 0;
      }
      .fp3d-rack-shelf-tray {
        flex: 0 0 auto;
        max-width: 45%;
        background: transparent;
        border-style: dashed;
      }
      .fp3d-rack-loose {
        flex: 1 1 0;
        min-width: 0;
        align-self: flex-end;
        height: 75%;
      }
      .fp3d-rack-totals {
        margin: 0 0 0 auto;
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        font-size: 12px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-rack-faces {
        display: flex;
        gap: 4px;
      }
      .fp3d-rack-faces [aria-pressed="true"] {
        border-color: var(--fp3d-accent);
        color: var(--fp3d-accent);
      }
      .fp3d-rack-misfits ul {
        margin: 6px 0 0;
        padding-left: 18px;
        font-size: 12px;
      }
      .fp3d-link {
        background: none;
        border: 0;
        padding: 0;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
        text-align: left;
      }
      .fp3d-rack-cell {
        border: 0;
        border-bottom: 1px dotted var(--fp3d-line);
        background: transparent;
        padding: 0;
        cursor: pointer;
        font: inherit;
      }
      .fp3d-rack-cell:hover {
        background: rgba(120, 170, 255, 0.08);
      }
      .fp3d-rack-gear {
        z-index: 1;
        margin: 1px 2px;
        border: 1px solid var(--fp3d-line);
        border-radius: 3px;
        background: var(--fp3d-bg2);
        color: var(--fp3d-text);
        font: inherit;
        font-size: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 0 8px;
        cursor: pointer;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .fp3d-rack-gear small {
        color: var(--fp3d-muted);
      }
      .fp3d-rack-led {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        margin-left: auto;
        border-radius: 2px;
      }
      .fp3d-rack-links {
        list-style: none;
        margin: 0 0 6px;
        padding: 0;
        display: grid;
        gap: 4px;
      }
      .fp3d-rack-links li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .fp3d-rack-gear.fp3d-rack-chosen {
        border-color: var(--fp3d-accent);
        box-shadow: inset 0 0 0 1px var(--fp3d-accent);
      }
      .fp3d-rack-gear.fp3d-rack-moving {
        opacity: 0.55;
      }
      .fp3d-rack-ghost {
        z-index: 2;
        pointer-events: none;
        margin: 1px 2px;
        border-radius: 3px;
        border: 2px dashed var(--fp3d-accent);
        background: rgba(55, 224, 255, 0.16);
      }
      .fp3d-rack-ghost.fp3d-rack-bad,
      .fp3d-rack-cell.fp3d-rack-bad,
      .fp3d-rack-gear.fp3d-rack-bad {
        border: 2px solid var(--fp3d-danger);
        background: rgba(255, 107, 139, 0.22);
      }
      .fp3d-rack-side {
        position: sticky;
        top: 0;
        align-self: flex-start;
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .fp3d-rack-side h4 {
        margin: 0 0 6px;
        font-size: 13px;
      }
      .fp3d-rack-why {
        margin: 0;
        padding: 8px 10px;
        border-radius: 6px;
        color: var(--fp3d-danger);
        border: 1px solid var(--fp3d-danger);
      }
      .fp3d-rack-list,
      .fp3d-rack-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .fp3d-rack-choice {
        display: flex;
        gap: 6px;
        align-items: baseline;
      }
      .fp3d-rack-choice small {
        color: var(--fp3d-muted);
      }
      .fp3d-rack-choice[aria-pressed="true"],
      .fp3d-rack-actions [aria-pressed="true"] {
        border-color: var(--fp3d-accent);
        color: var(--fp3d-accent);
      }
      .fp3d-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 12px;
        color: var(--fp3d-muted);
        margin-bottom: 8px;
      }
      @media (max-width: 600px) {
        .fp3d-rack-veil {
          padding: 0;
          align-items: stretch;
        }
        .fp3d-rack-sheet {
          border-radius: 0;
          max-height: none;
        }
        .fp3d-rack-body {
          flex-direction: column;
        }
        .fp3d-rack-side {
          position: static;
          align-self: stretch;
        }
        .fp3d-rack-elev {
          align-self: stretch;
          grid-template-columns: 28px 14px repeat(6, 1fr) 14px 28px;
        }
      }
    `]};m("fp3d-rack-sheet",xt);var wt=class extends v{static properties={options:{attribute:!1},value:{attribute:!1},locked:{attribute:!1},disabled:{type:Boolean},label:{attribute:!1},placeholder:{attribute:!1},searchLabel:{attribute:!1},emptyText:{attribute:!1},secondaryLabel:{attribute:!1},removeLabel:{attribute:!1},summary:{attribute:!1},noSearch:{type:Boolean},_query:{state:!0},_open:{state:!0},_cursor:{state:!0},_more:{state:!0}};constructor(){super(),this.options=[],this.value=[],this.locked=[],this.disabled=!1,this.label="",this.placeholder="",this.searchLabel="",this.emptyText="\u2013",this.secondaryLabel="",this.removeLabel="Remove {name}",this.summary="",this.noSearch=!1,this._query="",this._open=!1,this._cursor=0,this._more=!1}get open(){return this._open}nameOf(t){return this.options.find(e=>e.id===t)?.label??t}get rows(){let t=this._query.trim().toLowerCase().split(/\s+/).filter(Boolean),e=this._more||!this.secondaryLabel;return this.options.filter(i=>(e||!i.secondary||this.value.includes(i.id))&&t.every(s=>`${i.label} ${i.note??""}`.toLowerCase().includes(s)))}get hiddenCount(){return this.secondaryLabel&&!this._more?this.options.filter(t=>t.secondary&&!this.value.includes(t.id)).length:0}emit(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}toggle(t){this.disabled||(this.value.includes(t)?this.locked.includes(t)||this.emit(this.value.filter(e=>e!==t)):this.emit([...this.value,t]))}dropPick(t){!this.disabled&&!this.locked.includes(t)&&this.emit(this.value.filter(e=>e!==t))}openList(){this._open=!0}closeList(){this._open=!1,this._query=""}updated(t){this._open&&t.has("_cursor")&&this.renderRoot?.querySelector?.("li.cursor")?.scrollIntoView?.({block:"nearest"})}onKey(t){let e=this.rows;if(t.key==="ArrowDown"||t.key==="ArrowUp")this.openList(),this._cursor=Math.max(0,Math.min(e.length-1,this._cursor+(t.key==="ArrowDown"?1:-1))),t.preventDefault();else if(t.key==="Enter"||t.key===" "&&!this._query)this._open&&e[this._cursor]?this.toggle(e[this._cursor].id):this.openList(),t.preventDefault();else if(t.key==="Escape")this._open&&t.stopPropagation(),this.closeList();else if(t.key==="Backspace"&&!this._query){let i=[...this.value].reverse().find(s=>!this.locked.includes(s));i&&this.dropPick(i)}}onFocusOut(t){let e=t.relatedTarget;(!e||!this.renderRoot.contains(e))&&this.closeList()}render(){let t=this._open?this.rows:[],e=this.hiddenCount;return a`<div class="wrap" @focusout=${this.onFocusOut}>
      <div class="box" @click=${()=>this.renderRoot.querySelector("input, .pick")?.focus()}>
        ${this.summary?a`<span class="sum">${this.summary}</span>`:n}
        ${(this.summary?[]:this.value).map(i=>{let s=this.nameOf(i),r=this.locked.includes(i);return a`<span class="chip">${s}${r||this.disabled?n:a`<button type="button" aria-label=${this.removeLabel.replace("{name}",s)} @click=${l=>(l.stopPropagation(),this.dropPick(i))}>×</button>`}</span>`})}
        ${this.noSearch?a`<span class="pick" tabindex="0" role="combobox" aria-label=${this.label} aria-expanded=${this._open} aria-haspopup="listbox" aria-controls="list" @focus=${()=>this.openList()} @click=${()=>this.openList()} @keydown=${this.onKey}></span>`:a`<input
              type="text"
              role="combobox"
              autocomplete="off"
              aria-label=${this.label}
              aria-expanded=${this._open}
              aria-haspopup="listbox"
              aria-controls="list"
              placeholder=${this.value.length?this.searchLabel:this.placeholder||this.searchLabel}
              .value=${this._query}
              ?disabled=${this.disabled}
              @focus=${()=>this.openList()}
              @click=${()=>this.openList()}
              @input=${i=>{this._query=i.target.value,this._cursor=0,this.openList()}}
              @keydown=${this.onKey}
            />`}
      </div>
      ${this._open?a`<div class="pop">
            <ul id="list" class="list" role="listbox" aria-multiselectable="true" aria-label=${this.label}>
              ${t.length?n:a`<li class="empty" role="presentation">${this.emptyText}</li>`}
              ${t.map((i,s)=>{let r=this.value.includes(i.id);return a`<li
                  role="option"
                  aria-selected=${r}
                  class="${s===this._cursor?"cursor":""} ${r?"on":""}"
                  @mousedown=${l=>l.preventDefault()}
                  @click=${()=>this.toggle(i.id)}
                >
                  <span class="tick" aria-hidden="true">${r?"\u2713":""}</span><span>${i.label}</span>${i.note?a`<small>${i.note}</small>`:n}
                </li>`})}
            </ul>
            ${this.secondaryLabel?a`<label class="more"><input type="checkbox" .checked=${this._more} @change=${i=>this._more=i.target.checked} />${this.secondaryLabel}${e?a` <small>(${e})</small>`:n}</label>`:n}
          </div>`:n}
    </div>`}static styles=[_,k`
      :host {
        display: block;
        position: relative;
      }
      .box {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        box-sizing: border-box;
        min-height: 44px;
        padding: 4px 8px;
        color: var(--fp3d-text);
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        cursor: text;
      }
      .box:focus-within {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -1px;
      }
      .sum {
        font-size: 13px;
      }
      .pick {
        flex: 1 1 4em;
        min-height: 32px;
        outline: none;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        box-sizing: border-box;
        min-height: 32px;
        padding: 0 2px 0 10px;
        font-size: 13px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--fp3d-accent) 20%, transparent);
      }
      .chip button {
        position: relative;
        width: 28px;
        height: 28px;
        padding: 0;
        font: inherit;
        line-height: 1;
        color: inherit;
        background: none;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .chip button::after {
        content: "";
        position: absolute;
        inset: -8px -4px;
      }
      .chip button:hover,
      .chip button:focus-visible {
        background: color-mix(in srgb, var(--fp3d-text) 20%, transparent);
        outline: none;
      }
      input[type="text"] {
        flex: 1 1 8em;
        min-width: 6em;
        box-sizing: border-box;
        padding: 8px 2px;
        font: inherit;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        outline: none;
      }
      input::placeholder {
        color: var(--fp3d-muted);
      }
      .pop {
        position: absolute;
        left: 0;
        right: 0;
        top: calc(100% + 4px);
        z-index: 20;
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        box-shadow: var(--fp3d-shadow);
      }
      .list {
        margin: 0;
        padding: 4px;
        list-style: none;
        max-height: 260px;
        overflow-y: auto;
      }
      li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 4px 8px;
        box-sizing: border-box;
        border-radius: 6px;
        cursor: pointer;
        font-size: 13.5px;
      }
      li small,
      .more small {
        color: var(--fp3d-muted);
        font-size: 11px;
      }
      li.cursor,
      li:hover {
        background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
      }
      li.on {
        color: var(--fp3d-accent);
      }
      .tick {
        width: 1.2em;
        text-align: center;
      }
      li.empty {
        color: var(--fp3d-muted);
        cursor: default;
      }
      .more {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 4px 12px;
        font-size: 13px;
        border-top: 1px solid var(--fp3d-line);
        cursor: pointer;
      }
    `]};m("fp3d-multi-select",wt);var St=class extends v{static properties={value:{attribute:!1},hour12:{type:Boolean},disabled:{type:Boolean},clearable:{type:Boolean},step:{type:Number},label:{attribute:!1},hourLabel:{attribute:!1},minuteLabel:{attribute:!1},periodLabel:{attribute:!1}};constructor(){super(),this.value="",this.hour12=!1,this.disabled=!1,this.clearable=!1,this.step=5,this.label="",this.hourLabel="Hour",this.minuteLabel="Minute",this.periodLabel="AM/PM"}set(t,e){let i=ut(this.value);if(t==="h"&&e==="")return this.send("");let s=i===null?0:Math.floor(i/60),r=i===null?0:i%60,l=s,d=r;t==="m"?d=Number(e):t==="h"?l=this.hour12?Number(e)%12+(s>=12?12:0):Number(e):l=s%12+(e==="pm"?12:0),this.send(he(l*60+d))}send(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}render(){let t=ut(this.value),e=t===null?null:Math.floor(t/60),i=t===null?null:t%60,s=Math.max(1,Math.round(this.step)||5),r=[...new Set([...Array.from({length:Math.ceil(60/s)},(h,o)=>o*s),...i===null?[]:[i]])].sort((h,o)=>h-o),l=this.hour12?[12,...Array.from({length:11},(h,o)=>o+1)]:Array.from({length:24},(h,o)=>o),d=e===null?"":String(this.hour12?e%12||12:e),p=h=>String(h).padStart(2,"0"),f=e===null;return a`<span class="t" role="group" aria-label=${this.label}>
      <select aria-label=${this.hourLabel} ?disabled=${this.disabled} @change=${h=>this.set("h",h.target.value)}>
        ${f?a`<option value="" selected>${this.clearable?"\u2013":p(0)}</option>`:n}
        ${this.clearable&&!f?a`<option value="">–</option>`:n}
        ${l.map(h=>a`<option value=${h} ?selected=${String(h)===d}>${this.hour12?h:p(h)}</option>`)}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label=${this.minuteLabel} ?disabled=${this.disabled||f&&this.clearable} @change=${h=>this.set("m",h.target.value)}>
        ${r.map(h=>a`<option value=${h} ?selected=${h===i||f&&h===0}>${p(h)}</option>`)}
      </select>
      ${this.hour12?a`<select aria-label=${this.periodLabel} ?disabled=${this.disabled||f&&this.clearable} @change=${h=>this.set("p",h.target.value)}>
            <option value="am" ?selected=${e===null||e<12}>AM</option>
            <option value="pm" ?selected=${e!==null&&e>=12}>PM</option>
          </select>`:n}
    </span>`}static styles=[_,k`
      :host {
        display: inline-block;
      }
      .t {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: var(--fp3d-text);
      }
      select {
        min-height: 36px;
        padding: 4px 6px;
        font: inherit;
        color: var(--fp3d-text);
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
      }
      select:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -1px;
      }
    `]};m("fp3d-time-field",St);var X="https://github.com/amluto-solutions/home-3d/issues",Ve=[{keys:["Ctrl+Z"],text:"help_key_undo"},{keys:["Ctrl+Y","Ctrl+Shift+Z"],text:"help_key_redo"},{keys:["Ctrl+D"],text:"help_key_duplicate"},...zt,{keys:["Del","Backspace"],text:"help_key_delete"},{keys:["\u2190\u2191\u2192\u2193"],text:"help_key_nudge"},{keys:["R","Shift+R"],text:"help_key_rotate"},{keys:["L"],text:"help_key_lock"},{keys:["Shift+click"],text:"help_key_multi"},{keys:["Alt+click"],text:"help_key_pick_through"},{keys:["Enter"],text:"help_key_close_shape"},{keys:["Esc"],text:"help_key_escape"},{keys:["Shift","Alt"],text:"help_key_snap"},{keys:["?"],text:"help_key_help"}],We=[{mark:"swing",text:"help_legend_swing"},{mark:"track",text:"help_legend_track"},{mark:"guide",text:"help_legend_guide"},{mark:"snap",text:"help_legend_snap"},{mark:"ghost",text:"help_legend_ghost"},{mark:"selected",text:"help_legend_selected"}];var Xe=B("home-3d-items",()=>"a3d6514038bd");var Je=B("home-3d-make-pack",()=>"ff72feba75c9");var Ye="home3d.ext.open",li=96,Qe=u=>`packface|${u.id}|${u.release??1}`,Et=class extends v{static properties={hass:{attribute:!1},canEdit:{attribute:!1},card:{attribute:!1},addLink:{attribute:!1},packs:{attribute:!1},building:{attribute:!1},_error:{state:!0},_used:{state:!0},_kitsError:{state:!0},_open:{state:!0},_all:{state:!0},_review:{state:!0},_pics:{state:!0},_updates:{state:!0},_checking:{state:!0},_updatesMsg:{state:!0},_explain:{state:!0}};lent=new Set;shownCard=null;constructor(){super(),this._error=null,this._used=null,this._kitsError=null,this._all=!1,this._review=null,this._pics=new Map,this._updates=null,this._checking=!1,this._updatesMsg=null,this._explain=!1;let t=[];try{t=JSON.parse(localStorage.getItem(Ye)??"[]")}catch{}this._open=new Set(gt(t))}toggleOpen(t){let e=new Set(this._open);e.delete(t)||e.add(t),this._open=e,this.lent.delete(t),this._review?.at===t&&(this._review=null);try{localStorage.setItem(Ye,JSON.stringify(gt([...e].filter(i=>!this.lent.has(i)))))}catch{}}willUpdate(t){if(!t.has("card")||!this.card)return;this.shownCard=null;let e=$e(this.card,st()).filter(i=>!this._open.has(i));for(let i of e)this.lent.add(i);e.length&&(this._open=new Set([...this._open,...e]))}updated(t){let e=t.has("hass")&&!this._updates&&!this.updatesLoading&&!this.updatesTried;this.hass&&(e||t.has("packs")||t.has("building"))&&this.loadUpdates(),t.has("packs")&&this.findPictures();let i=this.card&&this.card!==this.shownCard?this.renderRoot.querySelector(`[data-ext="${CSS.escape(this.card)}"]`):null;i&&(this.shownCard=this.card,i.scrollIntoView?.({block:"start"}),i.querySelector("button")?.focus({preventScroll:!0}),i.classList.add("flash"),setTimeout(()=>i.classList.remove("flash"),2500))}async findPictures(){let t=[],e=new Map;for(let s of this.packs??[]){if(s.custom||N(s)!=="furniture"||!s.items.length)continue;let r=await T(Qe(s),async()=>null);r?e.set(s.id,r):t.push(s)}if(e.size&&(this._pics=new Map([...this._pics,...e])),!t.length||this.drawing)return;this.drawing=!0;let i=()=>{this.drawPictures(t).finally(()=>this.drawing=!1)};typeof requestIdleCallback=="function"?requestIdleCallback(i,{timeout:3e3}):setTimeout(i,500)}drawing=!1;async drawPictures(t){let e=this.hass;if(!e)return;let i=t.some(r=>!r.bundled)?await Ee(e).catch(()=>null):null,s=t.map(r=>{let l=i?.packs.find(p=>p.id===r.id)?.thumbnail,d=r.items.find(p=>p.id===l);return{p:r,id:(d??r.items[0]).id,keep:!!d||!!r.bundled}});try{Pt(this.packs??[]),await lt(e,s.map(({p:l,id:d})=>`pack:${l.id}:${d}`));let{itemPicture:r}=await It();for(let{p:l,id:d,keep:p}of s){let f=tt().find(g=>g.id===l.id)?.items.find(g=>g.id===d);if(!f?.parts?.length)continue;let h=async()=>r(f,li),o=p?await T(Qe(l),h):await h();o&&(this._pics=new Map([...this._pics,[l.id,o]])),await new Promise(g=>setTimeout(g))}}catch{}}updatesLoading=!1;updatesTried=!1;updatesSeq=0;async loadUpdates(){if(!this.hass)return;this.updatesLoading=!0,this.updatesTried=!0;let t=++this.updatesSeq;try{let e=await rt(this.hass);t===this.updatesSeq&&(this._updates=e)}catch{t===this.updatesSeq&&(this._updates=null)}finally{t===this.updatesSeq&&(this.updatesLoading=!1)}}async updatesCall(t,e=!1){if(this.hass){this._updatesMsg=null;try{let i=await t(this.hass);i&&(this._updates=i),e&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._updatesMsg={ok:!1,text:G(this.hass,i)}}}}async checkNow(){if(!(!this.hass||this._checking)){this._checking=!0,this._updatesMsg=null;try{let t=await Ht(this.hass);this._updates=t;let e=t.packs.filter(i=>i.available).length;this._updatesMsg={ok:!0,text:this.t("upd_checked",{n:t.installed.length+e})},t.installed.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(t){this._updatesMsg={ok:!1,text:G(this.hass,t)}}finally{this._checking=!1}}}updateItems(t){this.updatesCall(async e=>(await Ut(e,t),rt(e)))}time(t){if(t==null)return"\u2013";let e=t instanceof Date?t:new Date(t*1e3);return Vt(e,jt(this.hass),"medium")}askConfirm=(t,e)=>this.ask(this.t(`pack_confirm_${t}`,{detail:e}),this.t("ask_ok"));ask(t,e,i=!1){return Nt(t,{ok:e,cancel:this.t("cancel"),danger:i})}get isEditor(){return this.canEdit??this.hass?.user?.is_admin??!1}t=(t,e)=>z(this.hass,t,e);send(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}render(){return a`<div class="page">
      <h2 tabindex="-1">${this.t("ext_tab")}</h2>
      ${this.addLink&&this.isEditor?this.renderAdder(this.addLink):n} ${this.renderWaiting()} ${this.renderMore()} ${this.renderPacks()} ${this.renderShips()} ${this.renderMake()}
      ${this.renderSources()} ${this.renderExtras()}
      <footer>
        <button class="fp3d-btn" aria-pressed=${this._explain} @click=${()=>this.toggleHelp()}>${this.t("hint_help")}</button>
        <a class="fp3d-btn" href=${X} target="_blank" rel="noopener">${this.t("help_issue")}</a>
      </footer>
    </div>`}toggleHelp(){this._explain=!this._explain,this._explain&&(this.scrollTop=0)}hint=(t,e)=>this._explain?a`<p class="sub">${this.t(t,e)}</p>`:n;fold(t){let e=this._open.has(t.key);return a`<div class="fold ${e?"open":""}" data-ext=${t.ext??n}>
      <button class="row" aria-expanded=${e} @click=${()=>this.toggleOpen(t.key)}>
        ${t.pic}<span class="name">${t.name}${t.sub?a`<small>${t.sub}</small>`:n}</span>${t.state?a`<small class=${t.tone??""}>${t.state}</small>`:n}${w(e?"x":"right",18,"end")}
      </button>
      ${e?a`<div class="in">${t.body()}</div>`:n}
    </div>`}row(t,e,i,s="",r){return a`<button class="row" data-ext=${r??n} @click=${i}>
      ${t}<span class="name">${e}</span>${s?a`<small>${s}</small>`:n}${w("right",18,"end")}
    </button>`}line(t,e,i="",s){return a`<div class="row" data-ext=${s??n}>${t}<span class="name">${e}</span>${i?a`<small>${i}</small>`:n}</div>`}funSwitch=(t,e,i,s=!1,r=n)=>a`<button class="row" role="switch" aria-checked=${t} ?disabled=${s} @click=${()=>i(!t)}>${r}<span class="name">${e}</span><span class="knob"></span></button>`;pic(t){return a`<span class="pic">${w(t)}</span>`}lazyPart(t,e,i){let s=t();return s?i(s):(e().then(()=>this.requestUpdate(),r=>console.error("Home 3D: a part of the page failed to load",r)),a`<p class="sub" role="status">${this.t("loading")}</p>`)}renderAdder(t){return L(Te),a`<section class="list add" data-ext="add">
      <fp3d-pack-adder .hass=${this.hass} .link=${t} .packs=${this.packs} @adder-close=${()=>this.renderRoot.querySelector("h2")?.focus()}></fp3d-pack-adder>
    </section>`}renderWaiting(){let t=fe(this._updates);if(!t.n||!this.isEditor)return n;let e=this._open.has("waits"),i=t.packs[0];return a`<section class="list waits">
      <div class="fold ${e?"open":""}">
        <div class="split">
          <button class="row" aria-expanded=${e} @click=${()=>this.toggleOpen("waits")}>
            ${this.pic("update")}<span class="name">${t.n===1?this.t("ext_updates_one"):this.t("ext_updates",{n:t.n})}</span>${w(e?"x":"right",18,"end")}
          </button>
          ${e?n:a`<button
                class="fp3d-btn fp3d-primary"
                @click=${()=>{if(!i)return this.updateItems(t.items.map(s=>s.type));this.toggleOpen("waits"),this.look("waits",i)}}
              >
                ${this.t("upd_update")}
              </button>`}
        </div>
        ${e?a`<div class="in">
              ${t.packs.map(s=>a`<div class="facts"><b>${this.packs?.find(r=>r.id===s.id)?.name??s.id}</b>${this.renderState(s,"waits")}</div>`)}
              ${t.items.map(s=>a`<div class="pick">
                  <span class="facts"
                    ><b>${P({id:s.item,name:s.name},this.hass?.language??"en")}</b
                    ><span class="sub">${s.release===s.new_release?this.t("upd_item_same",{to:s.new_release,n:s.placed}):this.t("upd_item",{from:s.release,to:s.new_release,n:s.placed})}</span
                    >${s.note?a`<span class="sub">${s.note}</span>`:n}</span
                  >
                  <button class="fp3d-btn" @click=${()=>this.updateItems([s.type])}>${this.t("upd_update")}</button>
                </div>`)}
              ${t.items.length>1?a`<div class="acts"><button class="fp3d-btn fp3d-primary" @click=${()=>this.updateItems(t.items.map(s=>s.type))}>${this.t("upd_update_all",{n:t.items.length})}</button></div>`:n}
              ${this.renderUpdatesMsg()}
            </div>`:this._updatesMsg?.ok===!1?a`<div class="in">${this.renderUpdatesMsg()}</div>`:n}
      </div>
    </section>`}renderMore(){if(!this.isEditor)return n;let t=i=>()=>this.send("open-packs",{kind:i}),e=i=>this.t(i).replace(/\s*…$/,"");return a`<section class="more">
      <button class="main fp3d-primary" data-ext="more" @click=${t("furniture")}>${w("plus",26)}<span>${this.t("ext_more")}</span></button>
      <button class="fp3d-btn" data-ext="styles" @click=${t("style")}>${e("more_style")}</button>
      <button class="fp3d-btn" data-ext="languages" @click=${t("language")}>${e("more_language")}</button>
    </section>`}renderPacks(){let t=ge(this.packs,this._updates),e=this._all||t.length<=ft+1?t:t.slice(0,ft);return a`<section data-ext="packs">
      <h3 tabindex="-1">${this.t("ext_yours")}</h3>
      ${t.length?a`<div class="list">
            ${e.map(i=>this.packRow(i))}
            ${e.length<t.length?this.row(this.pic("plus"),this.t("pb_all_packs"),()=>this._all=!0,String(t.length)):n}
          </div>`:a`<p class="none">${this.t(this.isEditor?"ext_yours_none":"ext_none")}</p>`}
      ${this.hint("ext_yours_hint")} ${this.renderError("packs")}
    </section>`}renderShips(){let t=be(this.packs);return a`<section class="list">
      ${this.fold({key:"ships",ext:"ships",pic:this.pic("house"),name:this.t("pb_bundled"),sub:me(t,this.t.bind(this)),body:()=>a`${t.furniture.length?a`<h4>${this.t("packs")}</h4><div class="rows">${t.furniture.map(e=>this.packRow(e))}</div>`:n}
          <h4>${this.t("styles_title")}</h4>
          <div class="swatches">${Tt.map(e=>a`<span>${Le(e)}${bt(this.hass,e)}${j(this,{kind:"style",id:e.id},bt(this.hass,e))}</span>`)}</div>
          ${this.hint("looks_hint")}
          <h4>${this.t("languages")}</h4>
          <div class="rows">${this.line(a`<span class="pic code" aria-hidden="true">en</span>`,"English")}${t.languages.map(e=>this.packRow(e))}</div>
          ${this.hint("languages_hint")}`})}
    </section>`}packPic(t){if(t.kind==="language")return a`<span class="pic code" aria-hidden="true">${(t.language??"?").slice(0,2)}</span>`;let e=t.kind==="style"?t.styles?.[0]:void 0;if(e)return a`<span class="pic" aria-hidden="true">${mt(t,e)}</span>`;let i=this._pics.get(t.id);return i?a`<span class="pic"><img src=${i} alt="" /></span>`:this.pic("sofa")}packRow(t){let e=this._updates?.packs.find(r=>r.id===t.id),i=this.isEditor&&!!e?.available&&!e.pinned,s=`pack:${t.id}`;return this.fold({key:s,pic:this.packPic(t),name:t.kind==="language"?a`<span lang=${t.language??n}>${t.name}</span>`:A(t,this.hass?.language??"en"),state:e?.error?this.t("ext_check_failed"):i?this.t("upd_update"):ke(t,this.t,it(this.hass)),tone:e?.error?"bad":i?"go":void 0,body:()=>this.packDetails(t,e,s)})}packDetails(t,e,i){let s=this.hass?.language??"en",r=Z(t),l=this.isEditor&&!t.bundled;l&&N(t)==="furniture"&&L(Me);let d=t.kind==="language"?`${this.t("lang_pack_texts",{language:t.language??"?",n:t.texts??0,publisher:t.publisher})}${t.language===et(s)?` \xB7 ${this.t("lang_pack_shown")}`:""}`:t.kind==="style"?this.t("looks_by",{n:t.styles?.length??0,publisher:t.publisher}):this.t(t.total?"pack_by_some":"pack_by",{publisher:t.publisher,n:t.items.length,total:t.total??0});return a`${t.kind==="style"?a`<div class="swatches">${(t.styles??[]).map(p=>a`<span>${mt(t,p)}${P(p,s)}${j(this,{kind:"style",id:Mt(t,p).id},P(p,s))}</span>`)}</div>`:n}
      ${t.language?a`<div class="acts">${j(this,{kind:"language",id:t.language},t.name)}</div>`:n}
      ${e?this.renderState(e,i):n}
      <div class="facts sub">
        <span>${d}</span>
        <span>${[`v${t.release??1}`,t.licence?this.t("pack_licence",{licence:t.licence}):""].filter(Boolean).join(" \xB7 ")}</span>
        ${r?a`<span>${this.t("pack_from")} <a href=${r.url} target="_blank" rel="noreferrer noopener">${r.label}</a></span>`:n}
      </div>
      ${this.isEditor&&e?a`<div class="rows">${this.funSwitch(e.pinned,this.t("pack_pin"),p=>{this.updatesCall(f=>qt(f,t.id,p).then(h=>(ue(`pin:${t.id}`,!p,p),h)))})}</div>
            ${this._updatesMsg?.ok===!1?this.renderUpdatesMsg():n}
            ${this.hint("pack_pin_hint")}`:n}
      ${l&&N(t)==="furniture"?a`<fp3d-pack-choice roomy .hass=${this.hass} .pack=${t} @pack-remove=${()=>{this.deletePack(t)}}></fp3d-pack-choice>`:n}
      ${this.isEditor&&(l||e?.previous_release!=null)?a`<div class="acts">
            ${e?.previous_release!=null?a`<button class="fp3d-btn" @click=${()=>{this.goBack(t,e.previous_release)}}>${this.t("pack_rollback",{release:e.previous_release})}</button>`:n}
            ${l?a`<button class="fp3d-btn fp3d-danger" aria-label=${`${this.t("pack_remove")}: ${t.name}`} @click=${()=>{this.deletePack(t)}}>${this.t("pack_remove")}</button>`:n}
          </div>`:n}`}async goBack(t,e){await this.ask(this.t("pack_rollback_confirm",{name:t.name,release:e}),this.t("ask_ok"))&&await this.updatesCall(i=>Dt(i,t.id),!0)}renderState(t,e){if(t.error)return a`<p class="error">${this.t("pack_check_error",{detail:t.error})}</p>`;if(!t.available)return t.unlisted?a`<p class="sub">${this.t("pack_unlisted")}</p>`:t.latest_release!=null&&t.latest_release>t.release?a`<p class="sub">${this.t("pack_latest",{release:t.latest_release})}</p>`:n;let i=this.updateUrl(t),s=this._review?.at===e&&this._review.id===t.id?this._review:null;return s&&L(kt),a`${s?n:a`<p>${this.t("pack_available",{release:t.available.release})}</p>
            ${t.available.note?a`<p class="sub">${t.available.note}</p>`:n}`}
      ${t.held?a`<p class="error">${this.t(`upd_held_${t.held.reason}`,{to:t.held.to??"",items:(t.held.items??[]).join(", ")})}</p>`:n}
      ${s?a`<fp3d-pack-import .hass=${this.hass} .review=${s.url} @review-close=${()=>this._review=null}></fp3d-pack-import>`:this.isEditor&&i?a`<div class="acts"><button class="fp3d-btn fp3d-primary" @click=${()=>this.look(e,t)}>${this.t("pack_review_update")}</button></div>`:n}`}updateUrl(t){return t.available?.url??this.packs?.find(e=>e.id===t.id)?.source?.origin?.url}look(t,e){let i=this.updateUrl(e);this._review=i?{at:t,id:e.id,url:i}:null}async deletePack(t){if(!(!this.hass||!await this.ask(this.t(ce(t),{name:A(t,this.hass.language??"en")}),this.t("pack_remove"),!0))){try{await nt(this.hass,t.id)}catch(e){this._error={at:"packs",text:this.t("pack_remove_failed",{error:at(e)})};return}this._error=null,await this.packsChanged(t.language),this.renderRoot?.querySelector('[data-ext="packs"] h3')?.focus()}}renderError(t){return this._error?.at===t?a`<p class="error" role="alert">${this._error.text}</p>`:n}renderMake(){if(!this.isEditor)return n;let t=H(this.packs),e=t.filter(s=>s.kit).length,i=s=>s?this.t("item_picker_count",{n:s}):"";return a`<section data-ext="make">
      <h3>${this.t("ext_make")}</h3>
      <div class="list">
        ${this.row(this.pic("share"),this.t("mp_share_styles"),()=>{this.openMake("style")})} ${this.row(this.pic("globe"),this.t("mp_start_language"),()=>{this.openMake("language")})}
        ${this.row(this.pic("check"),this.t("mp_check"),()=>{this.openMake("check")})} ${this.row(this.pic("pencil"),this.t("own_items_title"),()=>{this.openItemEditor()},i(t.length),"items")}
        ${this.fold({key:"kits",ext:"kits",pic:this.pic("ruler"),name:this.t("kit_title"),sub:this.t("ext_kits_sub"),state:i(e),body:()=>a`<div class="rows">
              ${ye.map(s=>this.row(a`<span class="pic" aria-hidden="true">${s.icon}</span>`,this.t("kit_new",{kit:this.t(`kit_${s.id}`)}),()=>{this.openKits(s.id)}))}
              ${e?this.row(this.pic("folder"),this.t("kit_open_list"),()=>{this.openKits(null)}):n}
            </div>
            ${this._kitsError?a`<p class="error" role="alert">${this._kitsError}</p>`:n}`})}
      </div>
      ${this.hint("own_items_hint",{n:t.length})} ${this.renderError("make")}
    </section>`}async openKits(t){let e=this.hass;if(e)try{(await Se()).openKitEditor({hass:e,hassSource:()=>this.hass,t:(s,r)=>z(this.hass,s,r),items:H(this.packs),building:this.building??null,floorId:we(this.building?.floors??[],t),changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),...t?{kit:t}:{},from:this,place:(s,r)=>{lt(e,s.map(l=>l.type)),this.editBuilding(l=>{let d=l.floors.find(p=>p.id===r)??l.floors[0];d&&xe(d,s)})}}),this._kitsError=null}catch(i){this._kitsError=String(i?.message??i)}}async openItemEditor(){let t=this.hass;if(t)try{(await Xe()).openItemEditor({hass:t,hassSource:()=>this.hass,t:(i,s)=>z(this.hass,i,s),items:H(this.packs),kinds:R,rooms:q,roles:ie,changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),from:this}),this._error=null}catch(e){this._error={at:"make",text:String(e?.message??e)}}}async openMake(t){let e=this.hass;if(e)try{let i=await Je(),s={t:(l,d)=>this.t(l,d),lang:it(e),from:this},r=(l,d)=>e.callWS({type:"home_3d/languages/get",language:l,...d?{without:d}:{}});if(t==="style"){let l=(this.building?.settings.styles_custom??[]).map(d=>Ot(d)).filter(d=>!!d);i.openStylePack({...s,styles:l})}else t==="language"?i.openLanguagePack({...s,texts:r,check:()=>{this.openMake("check")}}):i.openCheckPack({...s,texts:r,install:l=>this.tryPack(l),remove:async l=>{let d=this.packs?.find(p=>p.id===l)?.language;await nt(e,l),await this.packsChanged(d)},errorText:l=>G(this.hass,l)});this._error=null}catch(i){this._error={at:"make",text:this.t("share_failed",{error:at(i)})}}}async tryPack(t){let e=this.hass,i=r=>{let l=JSON.parse(t["pack.json"]).id,d=this.packs?.find(p=>p.id===l);return(r==="same_release"||r==="older_release")&&!!d&&!d.bundled&&!Z(d)},s=await le(r=>Kt(e,t,r),(r,l)=>i(r)||this.askConfirm(r,l));return s&&await this.packsChanged(s.language),!!s}async packsChanged(t){await this.languageChanged(t),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}async languageChanged(t){this.hass&&t&&t===et(this.hass.language)&&await Ft(this.hass.language,this.hass,!0)}renderSources(){let t=this._updates,e=s=>s.toLocaleDateString(ot(this.hass),{day:"numeric",month:"short"}),i=t&&ve(t,new Date,this.t,e);return!this.isEditor&&!i?n:a`<section class="list">
      ${this.isEditor?this.fold({key:"from",ext:"from",pic:this.pic("file"),name:this.t("ext_from"),body:()=>(L(kt),a`<fp3d-pack-import .hass=${this.hass}></fp3d-pack-import>${this.hint("packs_hint")}`)}):n}
      ${t&&i?this.isEditor?this.fold({key:"updates",ext:"updates",pic:this.pic("update"),name:i.title,...i.bad?{state:i.state,tone:"bad"}:{sub:i.state},body:()=>this.updatesDetails(t)}):this.line(this.pic("update"),i.title,i.state,"updates"):n}
    </section>`}updatesDetails(t){let{settings:e}=t,i=pe(e),s=t.items.filter(r=>r.pinned);return a`<div class="facts sub">
        <span>${this.t("upd_last_check",{time:this.time(t.last_check)})}</span>
        ${i?a`<span>${this.t("upd_next_check",{time:this.time(i)})}</span>`:n}
        ${t.backoff_until?a`<span>${this.t("upd_backoff",{time:this.time(t.backoff_until)})}</span>`:n}
        ${s.map(r=>a`<span>${P({id:r.item,name:r.name},this.hass?.language??"en")} · ${this.t("upd_item",{from:r.release,to:r.new_release,n:r.placed})} · ${this.t("upd_pinned")}</span>`)}
      </div>
      <div class="acts"><button class="fp3d-btn" ?disabled=${this._checking} @click=${()=>this.checkNow()}>${this.t(this._checking?"upd_checking":"upd_check_now")}</button></div>
      ${this.renderUpdatesMsg()}
      <div class="rows">
        ${this.row(n,this.t("upd_frequency"),()=>this.send("open-settings",{section:"packs",id:"pack_updates.frequency"}),this.t(`upd_freq_${e.frequency}`))}
      </div>
      ${this.hint("upd_intro")}`}renderUpdatesMsg(){let t=this._updatesMsg;return t?a`<p class=${t.ok?"notice":"error"} role=${t.ok?"status":"alert"}>${t.text}</p>`:n}renderExtras(){let t=this.building,e=this.renderModules(),i=Ct.filter(s=>At(s));return!t||!i.length&&e===n?n:a`<section data-ext="fun">
      <h3>${this.t("fun_title")}</h3>
      <div class="list">
        ${e} ${i.map(s=>s==="fun_seasons"?this.renderSeasons(t):this.renderPets(t))}
        ${this.isEditor&&this.building?this.funSwitch(this.building.settings.easter_eggs!==!1,this.t("st_easter_eggs"),s=>this.editBuilding(r=>r.settings.easter_eggs=s),!1,this.pic("spark")):n}
      </div>
      ${this.hint("st_easter_eggs_hint")}
    </section>`}renderPets(t){let e=_e(t.settings.pets,this.t),i=this.pic("paw");return this.isEditor?this.fold({key:"pets",ext:"pets",pic:i,name:this.t("fun_name_pets"),state:e||this.t("pet_add"),body:()=>a`${this.hint("fun_feature_pets")}
        ${this.lazyPart(Ce,Oe,s=>s.petsForm({building:t,t:this.t,open:this._open,toggle:r=>this.toggleOpen(r),funSwitch:this.funSwitch,hint:this.hint,edit:r=>this.editBuilding(r)}))}`}):e?this.line(i,this.t("fun_name_pets"),e,"pets"):n}renderSeasons(t){let e=(l,d)=>this.t(l,d),i=V();i||this.lazyPart(V,vt,()=>n);let s=i?.seasonsState(t.settings,new Date,e)??"",r=this.pic("tree");return this.isEditor?this.fold({key:"holidays",ext:"holidays",pic:r,name:this.t("fun_name_seasons"),state:s,body:()=>this.lazyPart(V,vt,l=>l.seasonsForm({building:t,lang:ot(this.hass),h12:Gt(this.hass?.locale,this.hass?.language),open:this._open,t:e,toggle:d=>this.toggleOpen(d),funSwitch:this.funSwitch,hint:d=>this.hint(d),edit:d=>this.editBuilding(d)}))}):this.line(r,this.t("fun_name_seasons"),s,"holidays")}renderModules(){let t=this.hass,e=t&&this.building?st():[];return!t||!e.length?n:e.map(i=>{let s=tt().find(r=>r.id===i);return this.fold({key:`mod:${i}`,ext:"modules",pic:this.pic("puzzle"),name:s?A(s,t.language??"en").replace(/^(Modul|Module):\s*/i,""):i,state:this.t("ext_module_settings"),body:()=>a`<fp3d-editor
          class="fields-of"
          .topic=${`module:${i}`}
          .hass=${t}
          .building=${this.building}
          .canEdit=${this.canEdit}
          .packs=${this.packs}
          .narrow=${!0}
          @building-changed=${r=>{r.stopPropagation(),this.send("building-edit",r.detail.building)}}
        ></fp3d-editor>`})})}editBuilding(t){if(!this.building)return;let e=structuredClone(this.building);t(e),this.dispatchEvent(new CustomEvent("building-edit",{detail:e,bubbles:!0,composed:!0}))}static styles=[_,F,Re,Pe,k`
      :host {
        overflow: auto;
      }
      .page {
        display: grid;
        gap: 14px;
        max-width: 720px;
        margin: 0 auto;
        padding: 12px 14px 32px;
        box-sizing: border-box;
      }
      section {
        min-width: 0;
        scroll-margin-top: 12px;
      }
      /* the panel's header names the page; the heading stays for screen readers and the focus */
      h2 {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: 0;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .add {
        padding: 14px;
      }
      .waits {
        border-color: var(--fp3d-accent);
      }
      .waits .split > .fp3d-btn {
        margin-inline-end: 6px;
      }
      .more {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .main {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        min-height: 60px;
        padding: 8px 20px;
        border: 0;
        border-radius: 20px;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
      }
      .none {
        padding: 4px 6px;
        color: var(--fp3d-muted);
      }
      section > .sub,
      section > .error {
        margin: 8px 6px 0;
      }
      .fields-of {
        display: block;
        height: auto;
      }
      .flash {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
        border-radius: 18px;
      }
      footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
      }
      footer .fp3d-btn {
        background: none;
        color: var(--fp3d-muted);
        text-decoration: none;
        font-weight: 500;
      }
      footer .fp3d-btn[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      @media (min-width: 900px) {
        .page {
          padding-top: 24px;
        }
      }
    `]};m("fp3d-extensions",Et);function oi(u){let t=()=>u._help=!1,e=i=>{let s=i==="swing"?y`<path class="fp3d-help-swing" d="M4 22L4 4A18 18 0 0 1 22 22" />`:i==="track"?y`<path class="fp3d-help-track" d="M4 20L4 4M22 20L22 4" />`:i==="guide"?y`<line class="fp3d-guide" x1="2" y1="13" x2="24" y2="13" />`:i==="snap"?y`<circle class="fp3d-snap" cx="13" cy="13" r="8" />`:i==="ghost"?y`<rect class="fp3d-ghost" x="3" y="5" width="20" height="16" />`:y`<rect class="fp3d-help-sel" x="3" y="5" width="20" height="16" rx="2" />`;return a`<svg class="fp3d-help-mark" viewBox="0 0 26 26" aria-hidden="true">${s}</svg>`};return a`<div class="fp3d-dialog-veil" @click=${i=>D(i)&&t()}>
    <div class="fp3d-dialog fp3d-help-overlay" role="dialog" aria-modal="true" aria-label=${u.t("help_overlay_title")} tabindex="-1" ${I()}>
      <div class="fp3d-dialog-head">
        <h3>${u.t("help_overlay_title")}</h3>
        <button class="fp3d-btn" aria-label=${u.t("close")} @click=${t}>✕</button>
      </div>
      <div class="fp3d-dialog-body">
        ${Bt()?n:a`<h4>${u.t("help_shortcuts")}</h4>
              <dl class="fp3d-help-keys">
                ${Ve.map(i=>a`<dt>${i.keys.map((s,r)=>a`${r?" / ":""}<kbd>${s}</kbd>`)}</dt><dd>${u.t(i.text)}</dd>`)}
              </dl>`}
        <h4>${u.t("help_legend")}</h4>
        <ul class="fp3d-help-legend">
          ${We.map(i=>a`<li>${e(i.mark)}<span>${u.t(i.text)}</span></li>`)}
        </ul>
        <h4>${u.t("help_title")}</h4>
        <p class="fp3d-sub">${u.t("help_hint")}</p>
        <a class="fp3d-btn" href=${X} target="_blank" rel="noopener">🐞 ${u.t("help_issue")}</a>
      </div>
    </div>
  </div>`}export{oi as helpView};
