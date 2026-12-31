import{a as he,b as ue}from"./home-3d-editor-chunk-UGMYQRDP.js";import{a as ae,b as _t,c as $e,d as we,e as Se,f as Ee,g as Le,i as Re,j as Me,k as Pe,l as yt,m as xt}from"./home-3d-editor-chunk-N2MU4SCR.js";import{d as j,e as Ke}from"./home-3d-editor-chunk-ZE2KOGVA.js";import{a as L}from"./home-3d-editor-chunk-JGF5OCXP.js";import{b as X}from"./home-3d-editor-chunk-NXWBJ6ME.js";import{a as Ue,b as $t,c as qe}from"./home-3d-editor-chunk-KAGAIYBB.js";import{a as W}from"./home-3d-editor-chunk-UIYHTPGL.js";import{a as Ie}from"./home-3d-editor-chunk-CM3UZ4QC.js";import{a as qt,c as Kt,g as nt,k as vt,l as ye,m as Oe,n as Ce}from"./home-3d-editor-chunk-BNUIH53Y.js";import{a as ce}from"./home-3d-editor-chunk-XH6FIGL6.js";import{a as Te,b as ze}from"./home-3d-editor-chunk-TIS3FBU4.js";import"./home-3d-editor-chunk-L6Q3Z52Y.js";import{a as V}from"./home-3d-editor-chunk-KCQ3MQ5B.js";import{d as Gt}from"./home-3d-editor-chunk-7ACEQE2Z.js";import{a as pt}from"./home-3d-editor-chunk-VOHQ4UKU.js";import{c as Xt}from"./home-3d-editor-chunk-VSFTOW4F.js";import{a as Nt}from"./home-3d-editor-chunk-RSOHMOSR.js";import{b as q}from"./home-3d-editor-chunk-ST6I2KKU.js";import{a as Fe,c as Ae}from"./home-3d-editor-chunk-B7DLSLQS.js";import{b as xe}from"./home-3d-editor-chunk-EGFC7HRQ.js";import{$ as J,U as He,W as Ge,X as wt,Y as Ne,Z as De,_ as St,a as ct,e as Yt,i as ht,j as K,k as Qt,m as Zt,n as H,o as te,p as ee,r as ie,u as se}from"./home-3d-editor-chunk-BEEQUYEZ.js";import{k as Dt,o as ot,q as Bt,r as jt,s as Vt,t as Wt,u as dt}from"./home-3d-editor-chunk-ROOUTYVN.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import{a as fe,b as be,d as me,e as ge,f as ke,k as ve,m as P}from"./home-3d-editor-chunk-4BG4JOFY.js";import{b as Jt}from"./home-3d-editor-chunk-E2OWXYZL.js";import{a as T}from"./home-3d-editor-chunk-IA3SIIPF.js";import{A as pe,B as gt,d as Ft,h as G,j as ne,k as N,p as ut,q as w,r as le,s as D,t as ft,u as oe,w as de,y as bt,z as mt}from"./home-3d-editor-chunk-DYRDX5XA.js";import"./home-3d-editor-chunk-BJKGZU3K.js";import{a as re}from"./home-3d-editor-chunk-BGJIAS5W.js";import{a as B}from"./home-3d-editor-chunk-5OQWLGG4.js";import"./home-3d-editor-chunk-QG24GN6J.js";import"./home-3d-editor-chunk-2JATPXE7.js";import{b as At,c as It,e as Ut,i as _,j as I}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as g}from"./home-3d-editor-chunk-TAAEQO2A.js";import{a as kt,b as _e}from"./home-3d-editor-chunk-PB7FSMSB.js";import{b as M}from"./home-3d-editor-chunk-3DCEAP6S.js";import"./home-3d-editor-chunk-ICZ6UAZF.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{d as at,g as Ht,h as rt,i as U}from"./home-3d-editor-chunk-4W7LEB5V.js";import"./home-3d-editor-chunk-TL5GR3UK.js";import{d as lt}from"./home-3d-editor-chunk-UD66NHJ4.js";import{G as A,a as it,b as zt,h as st}from"./home-3d-editor-chunk-RXP4RK4V.js";import{b as k,c as a,d as $,f as n,i as v}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var pi=10,S=24,Et=4,ci=96,Be="home3d.lib.fav",je="home3d.lib.recent",Ve="home3d.lib.group",We="home3d.lib.sort",Xe="home3d.lib.fits",Je="home3d.lib.filters",Lt=["fav","recent"],hi={fav:"lib_favorites",recent:"lib_recent",storage:"lib_group_storage",deco:"lib_group_deco",outdoor:"lib_group_outdoor"},x=u=>`${u.type}|${u.packRelease}`;function O(u,t){try{let e=localStorage.getItem(u);return e?JSON.parse(e):t}catch{return t}}function R(u,t){try{localStorage.setItem(u,JSON.stringify(t))}catch{}}var ui=30;function fi(u,t,e){let i=0,s=0;return[u,...t.filter(r=>r!==u)].filter(r=>r===u||e.has(r)?++i<=pi:++s<=ui)}function Ye(u){let t=O(u,[]);return Array.isArray(t)?t.filter(e=>typeof e=="string"):[]}var Rt=class extends v{static properties={entries:{attribute:!1},language:{attribute:!1},roomHint:{attribute:!1},admin:{type:Boolean},lite:{type:Boolean},t:{attribute:!1},thumb:{attribute:!1},updates:{attribute:!1},kits:{attribute:!1},names:{attribute:!1,hasChanged:()=>!1},start:{attribute:!1},_away:{state:!0},_awayAll:{state:!0},layout:{reflect:!0},unit:{attribute:!1},space:{attribute:!1},armed:{attribute:!1},swap:{attribute:!1},_query:{state:!0},_group:{state:!0},_found:{state:!0},_sort:{state:!0},_size:{state:!0},_fits:{state:!0},_room:{state:!0},_electric:{state:!0},_light:{state:!0},_outdoor:{state:!0},_live:{state:!0},_pack:{state:!0},_fav:{state:!0},_recent:{state:!0},_thumbs:{state:!0},_shown:{state:!0},_limit:{state:!0},_filtersOpen:{state:!0},_status:{state:!0}};swapGroup=null;installed=new Set;here=new Set;left=new Set;awaited=!1;awayFor=null;resultText="";filterKey="";announcedKey=null;statusTimer;drag=new ce(this);observer=null;observed=new WeakSet;wanted=new Set;drawing=0;warmTimer;queue=[];constructor(){super(),this.entries=[],this.language="en",this.roomHint=null,this.admin=!0,this.lite=(navigator.hardwareConcurrency??4)<=2||(navigator.deviceMemory??4)<=2,this.t=i=>i,this.thumb=null,this.updates=new Set,this.kits=null,this.names=null,this.start=null,this._away=[],this._awayAll=new Set,this._query="",this._room=null,this._electric=!1,this._light=!1,this._outdoor=!1,this._live=!1,this._pack=null,this.layout="wide",this.unit="metric",this.space=null,this.armed=null,this.swap=null;let t=O(Ve,null);this._group=t&&[...Lt,...ut].includes(t)?t:null,this._found=null;let e=O(We,"best");this._sort=ft.includes(e)?e:"best",this._size=-1,this._fits=O(Xe,!0)!==!1,this._fav=Ye(Be),this._recent=Ye(je),this._thumbs=new Map,this._shown=new Map,this._limit=S,this._filtersOpen=O(Je,!1)===!0,this._status=""}willUpdate(t){if(t.has("start")&&this.start&&(this._query=this.start.query,this.start.added&&(this.announcedKey="")),t.has("swap")||t.has("entries")&&this.swap&&!this.swapGroup){let e=this.swap&&this.entries.find(i=>i.type===this.swap);this.swapGroup=e?w(e.kind):null,this._query="",this._found=null,this._limit=S}if(t.has("entries")&&(this.installed=new Set(this.entries.flatMap(e=>e.pack?[e.pack]:[])),this.here=new Set(this.entries.map(e=>e.type))),["_query","_group","_found","_sort","_size","_fits","_room","_pack","_electric","_light","_outdoor","_live"].some(e=>t.has(e))&&(this._limit=S),t.has("entries")){clearTimeout(this.warmTimer);let e=this.entries,i=s=>{let r=Math.min(e.length,s+200);de(e.slice(s,r)),r<e.length&&(this.warmTimer=setTimeout(()=>i(r),0))};this.warmTimer=setTimeout(()=>i(0),300),this._pack&&!this.entries.some(s=>s.pack===this._pack)&&(this._pack=null),this.queue=[],this.resetPictures(this.entries)}}resetPictures(t){let e=new Set(t.map(x));this._thumbs=new Map([...this._thumbs].filter(([i])=>e.has(i))),this.wanted=new Set([...this.wanted].filter(i=>this._thumbs.has(i)))}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.warmTimer),clearTimeout(this.statusTimer),this.observer?.disconnect(),this.observer=null,this.drag.stop()}askAway(){if(!this.names||!this._query.trim())return;let t=this.awayFor;if(t&&t.language===this.language&&me(t.installed,this.installed)&&[...t.here].every(i=>this.here.has(i)))return;let e=this.awayFor={language:this.language,installed:this.installed,here:this.here};this.names().then(i=>{this.awayFor===e&&(this.left=new Set(i.filter(s=>s.partial).map(s=>s.id)),this._away=he(i,this.language,s=>this.t(`lib_kind_${s}`)))}).catch(()=>{this.awayFor===e&&(this._away=[])})}updated(t){this.askAway(),this.awaited&&t.has("entries")&&(this.awaited=!1,this.renderRoot.querySelector(".fp3d-lc-main")?.focus()),t.has("start")&&this.start?.added&&this.renderRoot.querySelector(".fp3d-lc-main")?.focus();let e=`${this._query.trim()}|${this.filterKey}`;if(this.announcedKey===null?this.announcedKey=e:e!==this.announcedKey&&(this.announcedKey=e,clearTimeout(this.statusTimer),this.statusTimer=setTimeout(()=>this._status=this.resultText,500)),(t.has("_limit")||t.has("swap")||t.has("_group")||t.has("_found")||t.has("_query"))&&this._limit===S&&this.renderRoot.querySelector(".fp3d-lib-list")?.scrollTo?.(0,0),this.lite||!this.thumb)return;this.observer??=new IntersectionObserver(r=>{for(let l of r){if(!l.isIntersecting)continue;if(l.target.classList.contains("fp3d-lib-more")){this._limit+=S;continue}let d=this.byKey.get(l.target.dataset.key??"");d&&this.want(d)}},{root:null,rootMargin:"200px"});let i=this.renderRoot.querySelector(".fp3d-lib-more");i&&(this.observer.unobserve(i),this.observer.observe(i));let s=this.byKey;for(let r of this.renderRoot.querySelectorAll(".fp3d-lc-pic[data-key]")){if(!this.observed.has(r)){this.observed.add(r),this.observer.observe(r);continue}let l=s.get(r.dataset.key??"");!l||this._thumbs.has(x(l))||this.wanted.has(x(l))||(this.observer.unobserve(r),this.observer.observe(r))}}get byKey(){return new Map(this.entries.map(t=>[t.key,t]))}showVariant(t,e,i){if(this.lite||!this.thumb){this.preview(e?.type??null,i);return}let s=new Map(this._shown);e?s.set(t,e.key):s.delete(t),this._shown=s,e&&this.want(e)}want(t){let e=x(t);this._thumbs.has(e)||this.wanted.has(e)||(this.wanted.add(e),this.queue.push(t),this.drain())}drain(){for(;this.drawing<2&&this.queue.length;){let t=this.queue.shift();this.drawing++;let e=x(t),i=`${e}|${ci}|2`;T(i,()=>this.thumb?this.thumb(t):Promise.resolve(null)).then(s=>{if(s){let r=new Map(this._thumbs);r.set(e,s),this._thumbs=r}else this.wanted.delete(e)}).catch(()=>this.wanted.delete(e)).finally(()=>{this.drawing--,this.drain()})}}used(t){this._recent=fi(t.key,this._recent,new Set(this.entries.map(e=>e.key))),R(je,this._recent)}pick(t){this.admin&&(this.used(t),this.dispatchEvent(new CustomEvent("library-add",{detail:{type:t.type,mirror:!!t.mirror},bubbles:!0,composed:!0})))}preview(t,e){this.lite&&this.dispatchEvent(new CustomEvent("library-preview",{detail:{type:t,element:e},bubbles:!0,composed:!0}))}toggleFav(t){this._fav=this._fav.includes(t)?this._fav.filter(e=>e!==t):[...this._fav,t],R(Be,this._fav)}setQuery(t){!!this._query.trim()!=!!t.trim()&&(this._found=null),this._query=t}get group(){if(this._query.trim())return this._found;if(this.swapGroup)return this.swapGroup;if(this._group)return this._group;let t=le(this.roomHint);return this.entries.some(e=>w(e.kind)===t)?t:(this.entries[0]&&w(this.entries[0].kind))??t}setGroup(t){this._query.trim()?this._found=t===this._found?null:t:t&&this.swapGroup?(this.swapGroup=t,this._limit=S,this.requestUpdate("_group")):t&&R(Ve,this._group=t)}groupName(t){return this.t(hi[t]??`lib_kind_${t}`)}groups(){let t=new Set(this.entries.map(e=>w(e.kind)));return this.kits?.length&&this.admin&&t.add("mine"),[...Lt,...ut.filter(e=>t.has(e))]}setFiltersOpen(t){this._filtersOpen=t,R(Je,t)}setFits(t){R(Xe,this._fits=t)}get filter(){return{query:this._query,room:this._room,near:this.roomHint,electric:this._electric,light:this._light,outdoor:this._outdoor,live:this._live,pack:this._pack,size:D[this._size]??null,space:this._fits?this.space:null}}get activeFilters(){return bt(this.filter)}clearFilters(){this._room=null,this._pack=null,this._size=-1,this._fits&&this.space&&this.setFits(!1),this._electric=this._light=this._outdoor=this._live=!1}menu(t){return a`<label class="fp3d-lib-pill fp3d-lib-menu ${t.on?"on":""}">
      <span aria-hidden="true">${t.label}</span>${ct("down")}
      <select aria-label=${t.name} @change=${e=>{let i=e.target,s=i.value;i.value=t.value,t.pick(s)}}>
        ${t.options.map(([e,i])=>a`<option value=${e} ?selected=${e===t.value}>${i}</option>`)}
      </select>
    </label>`}sizeName(t){let e=s=>Ft(s,this.unit,r=>`${Math.round(r*100)} cm`),i=D[t];return i?i[1]===1/0?this.t("lib_size_over",{n:e(i[0])}):this.t("lib_size_to",{n:e(i[1])}):this.t("lib_size")}groupMenu(t){let e=!!this._query.trim();return this.menu({name:this.t("lib_groups"),label:t?this.groupName(t):this.t("lib_group_all"),on:!1,value:t??"",options:[...e?[["",this.t("lib_group_all")]]:[],...this.groups().map(i=>[i,this.groupName(i)])],pick:i=>i?this.setGroup(i):this._found=null})}packMenu(){let t=this.packList();return!t.size&&!this.admin?n:this.menu({name:this.t("lib_pack_label"),label:this._pack&&t.get(this._pack)||this.t("lib_pack_all"),on:!!this._pack,value:this._pack??"",options:[["",this.t("lib_pack_all")],...t,...this.admin?[["+",`+ ${this.t("pb_tab_browse")}`]]:[]],pick:e=>e==="+"?this.dispatchEvent(new CustomEvent("library-browse",{bubbles:!0,composed:!0})):this._pack=e||null})}sizeMenu(){return this.menu({name:this.t("lib_size"),label:this.sizeName(this._size),on:this._size>=0,value:String(this._size),options:[["-1",this.t("lib_size_any")],...D.map((t,e)=>[String(e),this.sizeName(e)])],pick:t=>this._size=Number(t)})}sortMenu(){return this.menu({name:this.t("lib_sort"),label:this.t(`lib_sort_${this._sort}`),on:!1,value:this._sort,options:ft.map(t=>[t,this.t(`lib_sort_${t}`)]),pick:t=>R(We,this._sort=t)})}render(){let t=this.t,e=this.filter,i=this.layout==="wide",s=this.layout==="narrow",r=mt(this.entries,e),l=this._query.trim().length>0,d=this.group,p=d==="fav"?this._fav:d==="recent"?this._recent:null,f=h=>{if(!d)return[...h];if(!p)return h.filter(y=>w(y.kind)===d);let di=new Map(h.map(y=>[y.key,y]));return p.map(y=>di.get(y)).filter(y=>!!y)},c=oe(f(r.hits),this._sort,this.language),o=p?c.map(h=>({key:h.key,label:h.label,kind:h.kind,rooms:h.rooms,entries:[h]})):pe(c),b=l?new Set(r.hits.map(h=>w(h.kind))):null,m=bt(e).filter(h=>h!=="pack"),oi=h=>t(h==="room"?`lib_room_${this._room}`:`lib_chip_${h}`),Z=m.length,tt=this._filtersOpen,C=this._query.trim(),E=ue(this._away,e,this.installed,r.hits,this.left,this.here),et=h=>h===1?t("lib_results_one"):t("lib_results",{n:h});this.resultText=`${et(c.length)}${E.count?`. ${t("lib_away")}: ${et(E.count)}`:""}`,this.filterKey=JSON.stringify([e,E.count,d]);let z=c.length?0:f(mt(this.entries,{query:this._query,room:null,electric:!1,light:!1,outdoor:!1}).hits).length,F=this._limit;return a`${i?a`<nav class="fp3d-lib-groups" aria-label=${t("lib_groups")}>
            ${this.groups().map(h=>a`<button aria-pressed=${h===d} class=${b&&!Lt.includes(h)&&!b.has(h)?"fp3d-lib-none":""} @click=${()=>this.setGroup(h)}>${this.groupName(h)}</button>`)}
          </nav>`:n}
      <div class="fp3d-lib-main">
      <div class="fp3d-lib-top">
        <div class="fp3d-lib-bar">
          <input
            class="fp3d-search"
            type="search"
            aria-label=${t("lib_search_label")}
            placeholder=${t(s?"find":"furniture_search")}
            .value=${this._query}
            @input=${h=>this.setQuery(h.target.value)}
            @keydown=${h=>{h.key==="Escape"&&this.setQuery("")}}
          />
          <slot name="end"></slot>
        </div>
        <div class="fp3d-lib-pills">
          ${this.space?a`<button class="fp3d-lib-pill ${this._fits?"on":""}" aria-pressed=${this._fits} aria-label=${t("lib_fits")} title=${t("lib_fits_hint")} @click=${()=>this.setFits(!this._fits)}>${t(s?"lib_fits_short":"lib_fits")}</button>`:n}
          ${i?n:this.groupMenu(d)} ${this.packMenu()} ${s?n:a`${this.sizeMenu()} ${this.sortMenu()}`}
          <button class="fp3d-lib-pill fp3d-lib-filterbtn ${Z||s&&this._size!==-1?"on":""}" aria-label=${t("lib_filters_btn")} title=${t("lib_filters_btn")} aria-expanded=${tt} aria-controls="fp3d-lib-filters" @click=${()=>this.setFiltersOpen(!tt)}>
            ${ct("sliders")}${Z?a` <span class="fp3d-lib-badge">${Z}</span>`:n}
          </button>
        </div>
        <div id="fp3d-lib-filters" class="fp3d-lib-drawer" ?hidden=${!tt}>
          ${s?a`<div class="fp3d-lib-pills">${this.sizeMenu()} ${this.sortMenu()}</div>`:n}
          <label class="fp3d-lib-sel"
            ><span>${t("lib_room_label")}</span>
            <select @change=${h=>this._room=h.target.value||null}>
              <option value="" ?selected=${this._room===null}>${t("lib_room_all")}</option>
              ${N.map(h=>a`<option value=${h} ?selected=${this._room===h}>${t(`lib_room_${h}`)}</option>`)}
            </select></label
          >
          <div class="fp3d-lib-chips" role="group" aria-label=${t("lib_toggles_label")}>
            <button class="fp3d-chip fp3d-chip-f ${this._electric?"on":""}" aria-pressed=${this._electric} @click=${()=>this._electric=!this._electric}><span aria-hidden="true">⚡</span> ${t("lib_chip_electric")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._light?"on":""}" aria-pressed=${this._light} @click=${()=>this._light=!this._light}><span aria-hidden="true">💡</span> ${t("lib_chip_light")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._outdoor?"on":""}" aria-pressed=${this._outdoor} @click=${()=>this._outdoor=!this._outdoor}><span aria-hidden="true">🌳</span> ${t("lib_chip_outdoor")}</button>
            ${this.entries.some(h=>h.live)?a`<button class="fp3d-chip fp3d-chip-f ${this._live?"on":""}" aria-pressed=${this._live} title=${t("lib_live_hint")} @click=${()=>this._live=!this._live}><span aria-hidden="true">✨</span> ${t("lib_chip_live")}</button>`:n}
          </div>
        </div>
        ${m.length?a`<div class="fp3d-lib-active">
              <span>${m.map(oi).join(" \xB7 ")}</span>
              <button class="fp3d-lib-clear" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>
            </div>`:n}
      </div>
      <div class="fp3d-lib-sr" role="status" aria-live="polite">${this._status}</div>
      <div class="fp3d-lib-list">
        ${c.length?n:a`<div class="fp3d-lib-empty">
              ${d==="mine"&&!C&&!z?n:a`<p class="fp3d-lib-hint">${C?E.count?t("lib_away_only",{q:C}):t("lib_no_match",{q:C}):t(z||!p?"furniture_search_none":d==="fav"?"lib_fav_none":"lib_recent_none")}</p>`}
              ${z?a`<p class="fp3d-lib-hint">${t("lib_hidden_by_filters",{n:z})}</p>
                    <button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>`:n}
            </div>`}
        ${d==="mine"?this.kitRow(l):n}
        <div class="fp3d-lib-grid">
          ${ae(o.slice(0,F),h=>h.key,h=>this.card(h))}
          ${o.length>F?a`<button class="fp3d-lib-more" @click=${()=>this._limit=F+S*2}>${t("lib_more",{n:o.length-F})}</button>`:n}
        </div>
        ${r.cut?a`<p class="fp3d-lib-hint">${t("lib_keep_typing",{n:r.cut})}</p>`:n}
        ${E.count?this.awaySection(E,et):n}
      </div>
      </div>`}awaySection(t,e){let i=this.t,s=r=>this._awayAll.has(r.id)||r.hits.length<=Et+1;return a`<h4 class="fp3d-lib-head" tabindex="-1">${i("lib_away")} <span class="fp3d-lib-count">${t.count}</span></h4>
      <ul class="fp3d-lib-away">
              ${t.packs.map(r=>a`<li>
                  <b>${r.name}</b> <span class="fp3d-lib-away-count">${e(r.hits.length)}</span>
                  <ul>
                    ${(s(r)?r.hits:r.hits.slice(0,Et)).map(({name:l,ids:d})=>a`<li>
                        <span>${l}</span>
                        ${this.admin?a`<button class="fp3d-lib-away-add" aria-label="${i("lib_away_item")}: ${l}" @click=${()=>this.addAway(r,d)}>${i("lib_away_item")}</button>`:n}
                      </li>`)}
                  </ul>
                  ${s(r)?n:a`<button class="fp3d-lib-away-more" @click=${()=>this._awayAll=new Set([...this._awayAll,r.id])}>${i("lib_more",{n:r.hits.length-Et})}</button>`}
                  ${this.admin&&r.items>1?a`<button class="fp3d-lib-away-more" aria-label="${i("lib_away_pack",{n:r.items})}: ${r.name}" @click=${()=>this.addAway(r)}>${r.partial?i("pi_add_all"):i("lib_away_pack",{n:r.items})}</button>`:n}
                </li>`)}
            </ul>`}addAway(t,e){this.awaited=t.partial,this.dispatchEvent(new CustomEvent("library-add-pack",{detail:{pack:t.id,query:this._query,partial:t.partial,...e?{items:e}:{}},bubbles:!0,composed:!0}))}packList(){let t=new Map;for(let e of this.entries)e.pack&&e.packLabel&&t.set(e.pack,e.packLabel);return t}kitRow(t){return!this.kits?.length||!this.admin||t?n:a`<div class="fp3d-lib-kits">
      <span class="fp3d-lib-hint">${this.t("lib_kits_hint")}</span>
      ${this.kits.map(e=>a`<button class="fp3d-lib-kit" @click=${()=>this.openKit(e.id,null)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
    </div>`}openKit(t,e){let i=e?e.split(":").slice(2).join(":"):void 0;this.dispatchEvent(new CustomEvent("library-kit",{detail:{kit:t,...i?{item:i}:{}},bubbles:!0,composed:!0}))}card(t){let e=this.t,i=t.entries[0],s=t.entries.length>1,r=this._fav.includes(i.key),l=this._shown.get(i.key),d=l&&t.entries.find(o=>o.key===l)||i,p=this._thumbs.get(x(d))??this._thumbs.get(x(i)),f=`${t.entries.some(o=>o.live)?"\u2728":""}${i.light?"\u{1F4A1}":i.electric?"\u26A1":""}`,c=ge(t.entries.map(o=>o.type),this.updates,this.admin);return a`<div class="fp3d-lc ${s?"fp3d-lc-family":""} ${this.armed&&t.entries.some(o=>o.type===this.armed)?"fp3d-lc-armed":""}" title=${d.ikea?`${d.label} (IKEA ${d.ikea})`:d.label} @mouseleave=${()=>s&&this.showVariant(i.key,null,null)}>
      <button
        class="fp3d-lc-main"
        ?disabled=${!this.admin}
        @click=${()=>this.pick(i)}
        @dragstart=${o=>o.preventDefault()}
        @pointerdown=${o=>this.admin&&this.drag.down(o,{type:d.type,mirror:d.mirror,pic:p,row:this.layout==="row"},()=>this.used(d))}
        @mouseenter=${o=>this.preview(i.type,o.currentTarget)}
        @focus=${o=>this.preview(i.type,o.currentTarget)}
        @mouseleave=${()=>this.preview(null,null)}
        @blur=${()=>this.preview(null,null)}
      >
        ${this.lite?n:a`<span class="fp3d-lc-pic" data-key=${i.key}>${p?a`<img src=${p} alt="" loading="lazy" class=${(this._thumbs.has(x(d))?d:i).mirror?"fp3d-lc-mirrored":""} />`:a`<span class="fp3d-lc-wait"></span>`}</span>`}
        <span class="fp3d-lc-label">${t.label}${f?a` <span class="fp3d-lc-badge">${f}</span>`:n}</span>
        <span class="fp3d-lc-sub">${s?e("lib_sizes",{n:t.entries.length}):gt(i.size,this.language,this.unit)}${i.packLabel?a` · ${i.packLabel}`:n}</span>
      </button>
      ${s?a`<div class="fp3d-lc-chips">
            ${t.entries.map(o=>a`<button
                title="${o.label} · ${gt(o.size,this.language,this.unit)}"
                ?disabled=${!this.admin}
                class="fp3d-lc-chip ${d.key===o.key&&s&&l?"on":""}"
                @click=${()=>this.pick(o)}
                @mouseenter=${b=>this.showVariant(i.key,o,b.currentTarget)}
                @focus=${b=>this.showVariant(i.key,o,b.currentTarget)}
                @mouseleave=${()=>this.preview(null,null)}
                @blur=${()=>this.preview(null,null)}
              >${o.variant??o.label}</button>`)}
          </div>`:n}
      ${c.length?a`<button
            class="fp3d-lc-update"
            title=${e("lib_update_title")}
            @click=${()=>this.dispatchEvent(new CustomEvent("library-update",{detail:{types:c},bubbles:!0,composed:!0}))}
          >
            ⟳ ${e("upd_update")}
          </button>`:n}
      ${i.kit&&this.admin?a`<button class="fp3d-lc-kit" title=${e("lib_kit_edit")} aria-label="${e("lib_kit_edit")}: ${i.label}" @click=${()=>this.openKit(i.kit,i.type)}>✎</button>`:n}
      <button class="fp3d-lc-fav ${r?"on":""}" title=${e(r?"lib_fav_remove":"lib_fav_add")} aria-label=${e(r?"lib_fav_remove":"lib_fav_add")} @click=${()=>this.toggleFav(i.key)}>${r?"\u2605":"\u2606"}</button>
    </div>`}static styles=[_,k`
      :host {
        display: flex;
        min-height: 0;
        min-width: 0;
      }
      .fp3d-lib-main {
        flex: 1;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      /* the groups at the left */
      .fp3d-lib-groups {
        flex: none;
        width: 122px;
        box-sizing: border-box;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 12px 6px;
        border-right: 1px solid var(--fp3d-line);
        scrollbar-width: thin;
      }
      .fp3d-lib-groups button {
        flex: none;
        min-height: 36px;
        padding: 6px 10px;
        font: inherit;
        font-size: 13.5px;
        line-height: 1.2;
        text-align: left;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        border-radius: 6px;
        cursor: pointer;
      }
      .fp3d-lib-groups button:hover {
        background: color-mix(in srgb, var(--fp3d-accent) 8%, transparent);
      }
      .fp3d-lib-groups button[aria-pressed="true"] {
        font-weight: 600;
        color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
      }
      .fp3d-lib-groups .fp3d-lib-none {
        color: var(--fp3d-muted);
        opacity: 0.6;
      }
      /* the search and the chips stay in view, the cards scroll under them */
      .fp3d-lib-top {
        flex: none;
        padding: 12px 12px 4px;
      }
      :host([layout="narrow"]) .fp3d-lib-top {
        padding: 10px 10px 4px;
      }
      :host([layout="row"]) .fp3d-lib-top {
        padding: 0 14px 4px;
      }
      .fp3d-lib-list {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 6px 12px 16px;
        scrollbar-width: thin;
      }
      :host([layout="narrow"]) .fp3d-lib-list {
        padding: 6px 10px 16px;
      }
      :host([layout="row"]) .fp3d-lib-list {
        padding: 4px 14px 8px;
      }
      .fp3d-lib-bar {
        display: flex;
        gap: 6px;
        margin-bottom: 8px;
      }
      .fp3d-lib-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 6px;
      }
      :host([layout="row"]) .fp3d-lib-top > .fp3d-lib-pills {
        flex-wrap: nowrap;
        overflow-x: auto;
        margin-inline: -14px;
        padding-inline: 14px;
        scrollbar-width: none;
      }
      .fp3d-lib-pill {
        position: relative;
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        max-width: 100%;
        min-height: 34px;
        box-sizing: border-box;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
        font-weight: 500;
        color: var(--fp3d-text);
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-lib-pill > span:first-child {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-lib-pill:hover {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-pill.on {
        color: var(--fp3d-primary-text);
        background: var(--fp3d-primary);
        border-color: var(--fp3d-primary);
        font-weight: 600;
      }
      .fp3d-lib-menu {
        padding-right: 8px;
      }
      .fp3d-lib-pill .fp3d-ui-icon {
        flex: none;
        width: 15px;
        height: 15px;
      }
      .fp3d-lib-menu select {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        /* 16 px: iOS zooms the page into a smaller field */
        font-size: 16px;
        opacity: 0;
        cursor: pointer;
      }
      .fp3d-lib-menu:focus-within,
      .fp3d-lib-pill:focus-visible,
      .fp3d-lib-groups button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 1px;
      }
      .fp3d-lib-groups button:focus-visible {
        outline-offset: -2px;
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
      /* one column with the filters open: they and the furniture scroll as one, the search stays (#943); fixed at the top
         they took the height of an open fold, and nothing of the list was left */
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) {
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top {
        display: contents;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top > * {
        flex: none;
        margin-inline: 10px;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top > .fp3d-lib-bar {
        position: sticky;
        top: 0;
        z-index: 3;
        margin: 0;
        padding: 10px 10px 8px;
        background: var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-list {
        flex: none;
        overflow: visible;
      }
      :host([layout="row"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) {
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      :host([layout="row"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-list {
        flex: none;
        overflow-y: visible;
      }
      :host([layout="narrow"]) .fp3d-lib-drawer {
        grid-template-columns: minmax(0, 1fr);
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
        .fp3d-lib-pill,
        .fp3d-lib-groups button,
        .fp3d-lib-sel select,
        .fp3d-chip,
        .fp3d-lib-clear,
        .fp3d-lib-more,
        .fp3d-lib-away .fp3d-lib-away-add,
        .fp3d-lib-away .fp3d-lib-away-more {
          min-height: var(--fp3d-touch, 44px);
        }
        .fp3d-lib-pill,
        .fp3d-chip {
          min-width: 44px;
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
        gap: 6px;
        margin: 14px 0 6px;
        font-size: 13px;
        font-weight: 600;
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
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        gap: 8px;
        /* a finger pulls a card out sideways, up and down it scrolls */
        touch-action: pan-y;
      }
      :host([layout="narrow"]) .fp3d-lib-grid {
        grid-template-columns: repeat(auto-fill, minmax(min(118px, 50% - 4px), 1fr));
      }
      /* a phone on its side: small cards, so that more than one is in sight (#917) */
      @media (max-height: 500px) {
        :host([layout="narrow"]) :is(.fp3d-lib-top, .fp3d-lib-list) {
          padding: 6px 8px 4px;
        }
        :host([layout="narrow"]) .fp3d-lib-top > .fp3d-lib-pills {
          flex-wrap: nowrap;
          overflow-x: auto;
          scrollbar-width: none;
        }
        :host([layout="narrow"]) .fp3d-lc-pic {
          height: 52px;
        }
        :host([layout="narrow"]) .fp3d-lc-label {
          -webkit-line-clamp: 1;
        }
        :host([layout="narrow"]) .fp3d-lc-fav {
          top: 2px;
          right: 2px;
          width: 26px;
          height: 26px;
          font-size: 15px;
          line-height: 26px;
        }
      }
      /* a phone's half sheet: one row, a card is pulled up out of it */
      :host([layout="row"]) .fp3d-lib-grid {
        display: flex;
        overflow-x: auto;
        margin-inline: -14px;
        padding-inline: 14px;
        scrollbar-width: none;
        touch-action: pan-x;
      }
      :host([layout="row"]) .fp3d-lib-grid > * {
        flex: 0 0 116px;
        width: 116px;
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
      .fp3d-lc:hover,
      .fp3d-lc-armed {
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
        cursor: grab;
        touch-action: inherit;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .fp3d-lc-main:disabled {
        cursor: default;
        opacity: 0.6;
      }
      .fp3d-lc-pic {
        display: block;
        height: 84px;
      }
      .fp3d-lc-pic img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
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
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.25;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      :host([layout="row"]) .fp3d-lc-label {
        -webkit-line-clamp: 1;
      }
      .fp3d-lc-badge {
        font-size: 10px;
      }
      .fp3d-lc-sub {
        font-size: 11.5px;
        color: var(--fp3d-muted);
        line-height: 1.3;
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
          width: 40px;
          height: 40px;
          font-size: 19px;
          line-height: 40px;
        }
        .fp3d-lc-fav::after {
          content: "";
          position: absolute;
          inset: -4px -4px -8px -8px;
        }
      }
      /* two small cards beside each other (#944): the star keeps to its corner, the middle of the picture picks the thing */
      @media (pointer: coarse) {
        :host([layout="narrow"]) .fp3d-lc-fav {
          top: 0;
          right: 0;
          width: 28px;
          height: 28px;
          font-size: 15px;
          line-height: 28px;
        }
        :host([layout="narrow"]) .fp3d-lc-fav::after {
          inset: 0;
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
        grid-column: 1 / -1;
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
    `]};g("h3d-library",Rt);var bi=24,ti=6,ei=3,Mt=[2,ei+ti],mi=0;function Qe(u){let t="";do t=`g${Date.now().toString(36)}${(mi++).toString(36)}`;while(u.some(e=>e.id===t));return t}function Ze(u){let e=u.currentTarget?.clientWidth||1;return Math.min(.999,Math.max(0,u.offsetX/e))}var Pt=class extends v{static properties={heading:{},space:{attribute:!1},labels:{attribute:!1},slots:{attribute:!1},gear:{attribute:!1},loose:{attribute:!1},gearOf:{attribute:!1},looseOf:{attribute:!1},nameOf:{attribute:!1},editable:{type:Boolean},linker:{attribute:!1},t:{attribute:!1},selected:{state:!0},pick:{state:!0},ghost:{state:!0},refused:{state:!0},face:{state:!0}};constructor(){super(),this.heading="",this.labels=[],this.slots=[],this.gear=[],this.loose=[],this.gearOf=()=>null,this.looseOf=()=>null,this.nameOf=t=>t,this.editable=!1,this.linker=null,this.t=t=>t,this.selected=null,this.pick=null,this.ghost=null,this.refused=null,this.face="front"}get hasRear(){return this.space?.rear!==!1}get shownFace(){return this.hasRear?this.face:"front"}send(t){this.slots=t,this.dispatchEvent(new CustomEvent("rack-change",{detail:{slots:t},bubbles:!0,composed:!0}))}refuse(t){this.refused={units:t.units,clash:t.clash,why:t.why??"overlap"}}setFace(t){this.face=t,this.ghost=null,this.refused=null}pickGear(t){this.editable&&(this.refused=null,this.ghost=null,this.pick=this.pick&&"add"in this.pick&&this.pick.add===t?null:{add:t})}tapSlot(t){this.refused=null,this.ghost=null,this.pick=null,this.selected=this.selected===t?null:t}startMove(){let t=this.slots.find(e=>e.id===this.selected);!this.editable||!t||t.on||(this.refused=null,this.pick={move:t.id})}hoverUnit(t,e=0){if(t===null||!this.pick){this.ghost=null;return}let i=this.candidate(t,e,null);!i||this.isLane(i)||this.showGhost(i)}hoverLane(t,e){let i=this.pick?this.candidate(t,0,e):null;!i||!this.isLane(i)||this.showGhost(i)}showGhost(t){let e=Zt(this.space,this.slots,t,this.gearOf,this.looseOf);this.ghost={units:e.units,ok:e.ok,clash:e.clash,...t.col?{col:t.col}:{}}}tapUnit(t,e=0){let i=this.pick&&this.candidate(t,e,null);if(!i||this.isLane(i)){(!this.pick||!this.editable)&&(this.selected=null,this.refused=null);return}this.place(i)}tapLane(t,e){let i=this.pick&&this.candidate(t,0,e);i&&this.isLane(i)&&this.place(i)}place(t){if(!this.pick||!this.editable)return;let i=H(this.space,this.slots,t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.ghost=null,this.pick=null,this.selected=t.id,this.send(i.slots)}nudge(t){let e=this.slots.find(s=>s.id===this.selected);if(!this.editable||!e||e.on)return;let i=te(this.space,this.slots,e.id,e.u+t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.send(i.slots)}nudgeCol(t){let e=this.slots.find(i=>i.id===this.selected);!e||e.on||this.replace({...e,col:(e.col??0)+t})}flipFace(){let t=this.slots.find(s=>s.id===this.selected);if(!t||t.on)return;let{face:e,...i}=t;this.replace(t.face==="rear"?i:{...i,face:"rear"})}putOnShelf(t){let e=this.slots.find(r=>r.id===this.selected);if(!this.editable||!e||e.on||!this.gearOf(e.type)?.gear.shelf)return;let i={id:Qe(this.slots),type:t,u:e.u,on:e.id},s=H(this.space,this.slots,i,this.gearOf,this.looseOf);if(!s.ok)return this.refuse(s);this.refused=null,this.send(s.slots)}replace(t){if(!this.editable)return;let e=H(this.space,this.slots,t,this.gearOf,this.looseOf);if(!e.ok)return this.refuse(e);this.refused=null,this.send(e.slots)}rename(t){if(!this.editable||!this.selected)return;let e=t.trim().slice(0,60);this.send(this.slots.map(i=>i.id===this.selected?{...i,name:e||null}:i))}relink(t){!this.editable||!this.selected||this.send(this.slots.map(e=>e.id===this.selected?{...e,...t(e)}:e))}linkDevice(t){if(!this.editable||!this.linker||!t)return;let e=this.linker.fromDevice(t);this.relink(i=>({entity:e.entity,links:e.links.slice(0,16),...!i.name&&e.name?{name:e.name.slice(0,60)}:{}}))}setStatusEntity(t){this.relink(e=>({entity:t||null,links:(e.links??[]).filter(i=>i!==t)}))}addLink(t){let e=this.slots.find(s=>s.id===this.selected),i=e?.links??[];!e||!t||t===e.entity||i.includes(t)||i.length>=16||this.relink(()=>({links:[...i,t]}))}removeLink(t){this.relink(e=>({links:(e.links??[]).filter(i=>i!==t)}))}deleteSelected(){if(!this.editable||!this.selected)return;let t=this.selected;this.selected=null,this.pick=null,this.refused=null,this.send(ee(this.slots,t))}close(){this.dispatchEvent(new CustomEvent("rack-close",{bubbles:!0,composed:!0}))}isLane(t){let e=this.gearOf(t.type);return!!e&&e.gear.u<1}candidate(t,e,i){let s=this.pick;if(!s)return null;let r="add"in s?{id:Qe(this.slots),type:s.add,u:t}:this.slots.find(m=>m.id===s.move);if(!r)return null;let l=this.gearOf(r.type),{col:d,face:p,...f}={...r,u:t},c=f,o=i??(l&&l.gear.u>=1?Math.floor(e*K[l.gear.width]):0);return o&&(c.col=o),("add"in s?this.shownFace:r.face??"front")==="rear"&&l?.gear.depth!=="full"&&(c.face="rear"),c}onKey=t=>{t.target?.tagName!=="INPUT"&&(t.key==="Escape"?(t.stopPropagation(),this.pick||this.refused?(this.pick=null,this.ghost=null,this.refused=null):this.close()):t.key==="ArrowUp"||t.key==="ArrowDown"?(t.preventDefault(),t.stopPropagation(),this.nudge(t.key==="ArrowUp"?1:-1)):t.key==="ArrowLeft"||t.key==="ArrowRight"?(t.preventDefault(),t.stopPropagation(),this.nudgeCol(t.key==="ArrowRight"?1:-1)):t.key==="Delete"&&(t.stopPropagation(),this.deleteSelected()))};row(t,e){return`${this.space.u-(t+e-1)+1} / span ${e}`}column(t,e){let i=this.gearOf(t);if(i&&i.gear.u<1)return`${Mt[e]??Mt[0]} / span 1`;let s=i?K[i.gear.width]:1,r=ti/s;return`${ei+Math.min(e,s-1)*r} / span ${r}`}onFace(t){let e=this.gearOf(t.type);return e?Qt(t,e.gear).includes(this.shownFace):this.shownFace==="front"}render(){let t=this.t,e=this.space?.u??0,i=Array.from({length:e},(o,b)=>e-b),s=this.space?se(this.space,this.slots,this.gearOf,this.looseOf):[],r=new Set(this.refused?.units??[]),l=new Set([...this.refused?.clash??[],...this.ghost&&!this.ghost.ok?this.ghost.clash:[],...s.map(o=>o.id)]),d=this.slots.find(o=>o.id===this.selected)??null,p=o=>this.labels[o-1]??o,f=this.slots.filter(o=>!o.on&&this.onFace(o)),c=this.pick?"add"in this.pick?this.pick.add:this.slots.find(o=>this.pick&&"move"in this.pick&&o.id===this.pick.move)?.type:void 0;return a`<div class="fp3d-rack-veil" @click=${o=>B(o)&&this.close()} @keydown=${this.onKey}>
      <div class="h3d-rack-sheet" role="dialog" aria-modal="true" aria-label=${t("rack_edit")} tabindex="-1" ${q()}>
        <div class="fp3d-rack-head">
          <h3>${this.heading||t("rack_edit")}</h3>
          ${this.renderTotals()}
          ${this.hasRear?a`<div class="fp3d-rack-faces" role="group">
                ${["front","rear"].map(o=>a`<button class="fp3d-btn" aria-pressed=${this.shownFace===o} @click=${()=>this.setFace(o)}>${t(`rack_face_${o}`)}</button>`)}
              </div>`:n}
          <button class="fp3d-btn" aria-label=${t("close")} @click=${()=>this.close()}>✕</button>
        </div>
        <div class="fp3d-rack-body">
          <div class="fp3d-rack-elev" style="grid-template-rows: repeat(${e}, ${bi}px)" @pointerleave=${()=>this.hoverUnit(null)}>
            ${i.map(o=>a`<span class="fp3d-rack-num fp3d-rack-left" style="grid-row: ${this.row(o,1)}">${p(o)}</span>
                ${Mt.map((b,m)=>a`<button
                      class="fp3d-rack-lane"
                      style="grid-row: ${this.row(o,1)}; grid-column: ${b}"
                      aria-label=${`${m?"\u25B6":"\u25C0"} ${t("rack_unit",{n:p(o)})}`}
                      @pointerenter=${()=>this.hoverLane(o,m)}
                      @click=${()=>this.tapLane(o,m)}
                    ></button>`)}
                <button
                  class="fp3d-rack-cell ${r.has(o)?"fp3d-rack-bad":""}"
                  style="grid-row: ${this.row(o,1)}"
                  data-u=${o}
                  aria-label=${t("rack_unit",{n:p(o)})}
                  @pointermove=${b=>this.hoverUnit(o,Ze(b))}
                  @click=${b=>this.tapUnit(o,Ze(b))}
                ></button>
                <span class="fp3d-rack-num fp3d-rack-right" style="grid-row: ${this.row(o,1)}">${p(o)}</span>`)}
            ${f.map(o=>this.renderSlot(o,l))}
            ${this.ghost?.units.length&&c?a`<div
                  class="fp3d-rack-ghost ${this.ghost.ok?"fp3d-rack-ok":"fp3d-rack-bad"}"
                  style="grid-row: ${this.row(Math.max(1,this.ghost.units[0]),Math.min(this.ghost.units.length,e-Math.max(1,this.ghost.units[0])+1))}; grid-column: ${this.column(c,this.ghost.col??0)}"
                ></div>`:n}
          </div>
          <div class="fp3d-rack-side">
            ${this.refused?a`<p class="fp3d-rack-why" role="alert">${t(`rack_${this.refused.why}`)}</p>`:n}
            ${s.length?a`<section class="fp3d-rack-misfits">
                  <p class="fp3d-rack-why" role="alert">${t("rack_misfits",{n:s.length})}</p>
                  <ul>
                    ${s.map(o=>{let b=this.slots.find(m=>m.id===o.id);return a`<li><button class="fp3d-link" @click=${()=>this.tapSlot(b.id)}>${b.name||this.nameOf(b.type)}: ${t(`rack_${o.why}`)}</button></li>`})}
                  </ul>
                </section>`:n}
            ${d?this.renderChosen(d):n}
            ${this.editable?this.renderGear():a`<p class="fp3d-sub">${t("rack_read_only")}</p>`}
          </div>
        </div>
      </div>
    </div>`}renderTotals(){if(!this.space)return n;let t=this.t,e=ie(this.space,this.slots,this.gearOf,this.looseOf);return a`<p class="fp3d-rack-totals">
      <span>${t("rack_totals",{used:e.used,free:e.free})}</span>
      <span>${e.unknown?t("rack_watts_about",{w:e.watts}):`${e.watts} W`}</span>
    </p>`}renderSlot(t,e){let i=this.space.u,s=ht(t,this.gearOf).length;if(t.u<1||t.u+s-1>i)return n;let r=this.gearOf(t.type),l=m=>["fp3d-rack-gear",m===this.selected?"fp3d-rack-chosen":"",e.has(m)?"fp3d-rack-bad":"",this.pick&&"move"in this.pick&&this.pick.move===m?"fp3d-rack-moving":""].join(" "),d=`grid-row: ${this.row(t.u,s)}; grid-column: ${this.column(t.type,t.col??0)}`,p=t.name||this.nameOf(t.type);if(r&&r.gear.u<1)return a`<button class="${l(t.id)} fp3d-rack-pdu" style=${d} data-slot=${t.id} title=${p} aria-label=${p} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}></button>`;let f=this.linker?.status(t)??null,c=f?a`<i class="fp3d-rack-led fp3d-rack-led-${f}" style="background:${Yt[f]}"></i>`:n,o=a`<span>${p}</span>${s>1?a`<small>${s}U</small>`:n}${c}`;if(!r?.gear.shelf)return a`<button class=${l(t.id)} style=${d} data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>`;let b=this.slots.filter(m=>m.on===t.id);return a`<div class="fp3d-rack-shelf" style=${d}>
      <button class="${l(t.id)} fp3d-rack-shelf-tray" data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>
      ${b.map(m=>a`<button class="${l(m.id)} fp3d-rack-loose" data-slot=${m.id} aria-pressed=${m.id===this.selected} @click=${()=>this.tapSlot(m.id)}>${m.name||this.nameOf(m.type)}</button>`)}
    </div>`}renderChosen(t){let e=this.t,i=ht(t,this.gearOf),s=f=>this.labels[f-1]??f,r=i.length>1?`${s(i[0])}-${s(i.at(-1))}`:`${s(i[0])}`,l=t.on?null:this.gearOf(t.type),d=l?l.gear.u<1?2:K[l.gear.width]:1,p=t.on?this.slots.find(f=>f.id===t.on):null;return a`<section class="fp3d-rack-chosen-box">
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
    </section>`}renderLinks(t){let e=this.linker;if(!e)return n;let i=this.t,s=t.links??[],r=(p,f,c,o)=>a`<h3d-entity-picker
        .options=${p}
        .fixed=${c}
        .value=${f}
        .placeholder=${i("entity_search")}
        @change=${b=>{b.stopPropagation(),o(b.detail.value)}}
      ></h3d-entity-picker>`,l={id:"none",label:i("entity_none")};if(!this.editable)return t.entity||s.length?a`<h4>${i("rack_links")}</h4>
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
    </section>`}static styles=[_,I,k`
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
      .h3d-rack-sheet {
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
        .h3d-rack-sheet {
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
    `]};g("h3d-rack-sheet",Pt);var Tt=class extends v{static properties={options:{attribute:!1},value:{attribute:!1},locked:{attribute:!1},disabled:{type:Boolean},label:{attribute:!1},placeholder:{attribute:!1},searchLabel:{attribute:!1},emptyText:{attribute:!1},secondaryLabel:{attribute:!1},removeLabel:{attribute:!1},summary:{attribute:!1},noSearch:{type:Boolean},_query:{state:!0},_open:{state:!0},_cursor:{state:!0},_more:{state:!0}};constructor(){super(),this.options=[],this.value=[],this.locked=[],this.disabled=!1,this.label="",this.placeholder="",this.searchLabel="",this.emptyText="\u2013",this.secondaryLabel="",this.removeLabel="Remove {name}",this.summary="",this.noSearch=!1,this._query="",this._open=!1,this._cursor=0,this._more=!1}get open(){return this._open}nameOf(t){return this.options.find(e=>e.id===t)?.label??t}get rows(){let t=this._query.trim().toLowerCase().split(/\s+/).filter(Boolean),e=this._more||!this.secondaryLabel;return this.options.filter(i=>(e||!i.secondary||this.value.includes(i.id))&&t.every(s=>`${i.label} ${i.note??""}`.toLowerCase().includes(s)))}get hiddenCount(){return this.secondaryLabel&&!this._more?this.options.filter(t=>t.secondary&&!this.value.includes(t.id)).length:0}emit(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}toggle(t){this.disabled||(this.value.includes(t)?this.locked.includes(t)||this.emit(this.value.filter(e=>e!==t)):this.emit([...this.value,t]))}dropPick(t){!this.disabled&&!this.locked.includes(t)&&this.emit(this.value.filter(e=>e!==t))}openList(){this._open=!0}closeList(){this._open=!1,this._query=""}updated(t){this._open&&t.has("_cursor")&&this.renderRoot?.querySelector?.("li.cursor")?.scrollIntoView?.({block:"nearest"})}onKey(t){let e=this.rows;if(t.key==="ArrowDown"||t.key==="ArrowUp")this.openList(),this._cursor=Math.max(0,Math.min(e.length-1,this._cursor+(t.key==="ArrowDown"?1:-1))),t.preventDefault();else if(t.key==="Enter"||t.key===" "&&!this._query)this._open&&e[this._cursor]?this.toggle(e[this._cursor].id):this.openList(),t.preventDefault();else if(t.key==="Escape")this._open&&t.stopPropagation(),this.closeList();else if(t.key==="Backspace"&&!this._query){let i=[...this.value].reverse().find(s=>!this.locked.includes(s));i&&this.dropPick(i)}}onFocusOut(t){let e=t.relatedTarget;(!e||!this.renderRoot.contains(e))&&this.closeList()}render(){let t=this._open?this.rows:[],e=this.hiddenCount;return a`<div class="wrap" @focusout=${this.onFocusOut}>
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
    `]};g("h3d-multi-select",Tt);var Ot=class extends v{static properties={value:{attribute:!1},hour12:{type:Boolean},disabled:{type:Boolean},clearable:{type:Boolean},step:{type:Number},label:{attribute:!1},hourLabel:{attribute:!1},minuteLabel:{attribute:!1},periodLabel:{attribute:!1}};constructor(){super(),this.value="",this.hour12=!1,this.disabled=!1,this.clearable=!1,this.step=5,this.label="",this.hourLabel="Hour",this.minuteLabel="Minute",this.periodLabel="AM/PM"}set(t,e){let i=vt(this.value);if(t==="h"&&e==="")return this.send("");let s=i===null?0:Math.floor(i/60),r=i===null?0:i%60,l=s,d=r;t==="m"?d=Number(e):t==="h"?l=this.hour12?Number(e)%12+(s>=12?12:0):Number(e):l=s%12+(e==="pm"?12:0),this.send(ye(l*60+d))}send(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}render(){let t=vt(this.value),e=t===null?null:Math.floor(t/60),i=t===null?null:t%60,s=Math.max(1,Math.round(this.step)||5),r=[...new Set([...Array.from({length:Math.ceil(60/s)},(c,o)=>o*s),...i===null?[]:[i]])].sort((c,o)=>c-o),l=this.hour12?[12,...Array.from({length:11},(c,o)=>o+1)]:Array.from({length:24},(c,o)=>o),d=e===null?"":String(this.hour12?e%12||12:e),p=c=>String(c).padStart(2,"0"),f=e===null;return a`<span class="t" role="group" aria-label=${this.label}>
      <select aria-label=${this.hourLabel} ?disabled=${this.disabled} @change=${c=>this.set("h",c.target.value)}>
        ${f?a`<option value="" selected>${this.clearable?"\u2013":p(0)}</option>`:n}
        ${this.clearable&&!f?a`<option value="">–</option>`:n}
        ${l.map(c=>a`<option value=${c} ?selected=${String(c)===d}>${this.hour12?c:p(c)}</option>`)}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label=${this.minuteLabel} ?disabled=${this.disabled||f&&this.clearable} @change=${c=>this.set("m",c.target.value)}>
        ${r.map(c=>a`<option value=${c} ?selected=${c===i||f&&c===0}>${p(c)}</option>`)}
      </select>
      ${this.hour12?a`<select aria-label=${this.periodLabel} ?disabled=${this.disabled||f&&this.clearable} @change=${c=>this.set("p",c.target.value)}>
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
    `]};g("h3d-time-field",Ot);var Q="https://github.com/amluto-solutions/home-3d/issues",ii=[{keys:["Ctrl+Z"],text:"help_key_undo"},{keys:["Ctrl+Y","Ctrl+Shift+Z"],text:"help_key_redo"},{keys:["Ctrl+D"],text:"help_key_duplicate"},...Gt,{keys:["Del","Backspace"],text:"help_key_delete"},{keys:["\u2190\u2191\u2192\u2193"],text:"help_key_nudge"},{keys:["R","Shift+R"],text:"help_key_rotate"},{keys:["L"],text:"help_key_lock"},{keys:["Shift+click"],text:"help_key_multi"},{keys:["Alt+click"],text:"help_key_pick_through"},{keys:["Enter"],text:"help_key_close_shape"},{keys:["Esc"],text:"help_key_escape"},{keys:["Shift","Alt"],text:"help_key_snap"},{keys:["?"],text:"help_key_help"}],si=[{mark:"swing",text:"help_legend_swing"},{mark:"track",text:"help_legend_track"},{mark:"guide",text:"help_legend_guide"},{mark:"snap",text:"help_legend_snap"},{mark:"ghost",text:"help_legend_ghost"},{mark:"selected",text:"help_legend_selected"}];var ai=V("home-3d-items",()=>"9ed9912c1dc8");var ri=V("home-3d-make-pack",()=>"3d8be4b94c37");var ni="home3d.ext.open",gi=96,li=u=>`packface2|${u.id}|${u.release??1}`,Ct=class extends v{static properties={hass:{attribute:!1},canEdit:{attribute:!1},card:{attribute:!1},addLink:{attribute:!1},packs:{attribute:!1},building:{attribute:!1},_error:{state:!0},_used:{state:!0},_kitsError:{state:!0},_open:{state:!0},_all:{state:!0},_review:{state:!0},_pics:{state:!0},_updates:{state:!0},_checking:{state:!0},_updatesMsg:{state:!0},_explain:{state:!0}};lent=new Set;shownCard=null;constructor(){super(),this._error=null,this._used=null,this._kitsError=null,this._all=!1,this._review=null,this._pics=new Map,this._updates=null,this._checking=!1,this._updatesMsg=null,this._explain=!1;let t=[];try{t=JSON.parse(localStorage.getItem(ni)??"[]")}catch{}this._open=new Set(yt(t))}toggleOpen(t){let e=new Set(this._open);e.delete(t)||e.add(t),this._open=e,this.lent.delete(t),this._review?.at===t&&(this._review=null);try{localStorage.setItem(ni,JSON.stringify(yt([...e].filter(i=>!this.lent.has(i)))))}catch{}}willUpdate(t){if(!t.has("card")||!this.card)return;this.shownCard=null;let e=Pe(this.card,nt()).filter(i=>!this._open.has(i));for(let i of e)this.lent.add(i);e.length&&(this._open=new Set([...this._open,...e]))}updated(t){let e=t.has("hass")&&!this._updates&&!this.updatesLoading&&!this.updatesTried;this.hass&&(e||t.has("packs")||t.has("building"))&&this.loadUpdates(),t.has("packs")&&this.findPictures();let i=this.card&&this.card!==this.shownCard?this.renderRoot.querySelector(`[data-ext="${CSS.escape(this.card)}"]`):null;i&&(this.shownCard=this.card,i.scrollIntoView?.({block:"start"}),i.querySelector("button")?.focus({preventScroll:!0}),i.classList.add("flash"),setTimeout(()=>i.classList.remove("flash"),2500))}async findPictures(){let t=[],e=new Map;for(let s of this.packs??[]){if(s.custom||j(s)!=="furniture"||!s.items.length)continue;let r=await T(li(s),async()=>null);r?e.set(s.id,r):t.push(s)}if(e.size&&(this._pics=new Map([...this._pics,...e])),!t.length||this.drawing)return;this.drawing=!0;let i=()=>{this.drawPictures(t).finally(()=>this.drawing=!1)};typeof requestIdleCallback=="function"?requestIdleCallback(i,{timeout:3e3}):setTimeout(i,500)}drawing=!1;async drawPictures(t){let e=this.hass;if(!e)return;let i=t.some(r=>!r.bundled)?await Ie(e).catch(()=>null):null,s=t.map(r=>{let l=i?.packs.find(p=>p.id===r.id)?.thumbnail,d=r.items.find(p=>p.id===l);return{p:r,id:(d??r.items[0]).id,keep:!!d||!!r.bundled}});try{zt(this.packs??[]),await pt(e,s.map(({p:l,id:d})=>`pack:${l.id}:${d}`));let{itemPicture:r}=await Nt();for(let{p:l,id:d,keep:p}of s){let f=st().find(b=>b.id===l.id)?.items.find(b=>b.id===d);if(!f?.parts?.length)continue;let c=async()=>r(f,gi),o=p?await T(li(l),c):await c();o&&(this._pics=new Map([...this._pics,[l.id,o]])),await new Promise(b=>setTimeout(b))}}catch{}}updatesLoading=!1;updatesTried=!1;updatesSeq=0;async loadUpdates(){if(!this.hass)return;this.updatesLoading=!0,this.updatesTried=!0;let t=++this.updatesSeq;try{let e=await ot(this.hass);t===this.updatesSeq&&(this._updates=e)}catch{t===this.updatesSeq&&(this._updates=null)}finally{t===this.updatesSeq&&(this.updatesLoading=!1)}}async updatesCall(t,e=!1){if(this.hass){this._updatesMsg=null;try{let i=await t(this.hass);i&&(this._updates=i),e&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._updatesMsg={ok:!1,text:W(this.hass,i)}}}}async checkNow(){if(!(!this.hass||this._checking)){this._checking=!0,this._updatesMsg=null;try{let t=await jt(this.hass);this._updates=t;let e=t.packs.filter(i=>i.available).length;this._updatesMsg={ok:!0,text:this.t("upd_checked",{n:t.installed.length+e})},t.installed.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(t){this._updatesMsg={ok:!1,text:W(this.hass,t)}}finally{this._checking=!1}}}updateItems(t){this.updatesCall(async e=>(await Bt(e,t),ot(e)))}time(t){if(t==null)return"\u2013";let e=t instanceof Date?t:new Date(t*1e3);return Ae(e,Fe(this.hass),"medium")}askConfirm=(t,e)=>this.ask(be((i,s)=>this.t(i,s),this.hass?.locale?.language??this.hass?.language,t,e),this.t("ask_ok"));ask(t,e,i=!1){return Xt(t,{ok:e,cancel:this.t("cancel"),danger:i})}get isEditor(){return this.canEdit??this.hass?.user?.is_admin??!1}t=(t,e)=>U(this.hass,t,e);send(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}render(){return a`<div class="page">
      <h2 tabindex="-1">${this.t("ext_tab")}</h2>
      ${this.addLink&&this.isEditor?this.renderAdder(this.addLink):n} ${this.renderWaiting()} ${this.renderMore()} ${this.renderPacks()} ${this.renderShips()} ${this.renderMake()}
      ${this.renderSources()} ${this.renderExtras()}
      <footer>
        <button class="fp3d-btn" aria-pressed=${this._explain} @click=${()=>this.toggleHelp()}>${this.t("hint_help")}</button>
        <a class="fp3d-btn" href=${Q} target="_blank" rel="noopener">${this.t("help_issue")}</a>
      </footer>
    </div>`}toggleHelp(){this._explain=!this._explain,this._explain&&(this.scrollTop=0)}hint=(t,e)=>this._explain?a`<p class="sub">${this.t(t,e)}</p>`:n;fold(t){let e=this._open.has(t.key);return a`<div class="fold ${e?"open":""}" data-ext=${t.ext??n}>
      <button class="row" aria-expanded=${e} @click=${()=>this.toggleOpen(t.key)}>
        ${t.pic}<span class="name">${t.name}${t.sub?a`<small>${t.sub}</small>`:n}</span>${t.state?a`<small class=${t.tone??""}>${t.state}</small>`:n}${L(e?"x":"right",18,"end")}
      </button>
      ${e?a`<div class="in">${t.body()}</div>`:n}
    </div>`}row(t,e,i,s="",r){return a`<button class="row" data-ext=${r??n} @click=${i}>
      ${t}<span class="name">${e}</span>${s?a`<small>${s}</small>`:n}${L("right",18,"end")}
    </button>`}line(t,e,i="",s){return a`<div class="row" data-ext=${s??n}>${t}<span class="name">${e}</span>${i?a`<small>${i}</small>`:n}</div>`}funSwitch=(t,e,i,s=!1,r=n)=>a`<button class="row" role="switch" aria-checked=${t} ?disabled=${s} @click=${()=>i(!t)}>${r}<span class="name">${e}</span><span class="knob"></span></button>`;pic(t){return a`<span class="pic">${L(t)}</span>`}lazyPart(t,e,i){let s=t();return s?i(s):(e().then(()=>this.requestUpdate(),r=>console.error("Home 3D: a part of the page failed to load",r)),a`<p class="sub" role="status">${this.t("loading")}</p>`)}renderAdder(t){return M(He),a`<section class="list add" data-ext="add">
      <h3d-pack-adder .hass=${this.hass} .link=${t} .packs=${this.packs} @adder-close=${()=>this.renderRoot.querySelector("h2")?.focus()}></h3d-pack-adder>
    </section>`}renderWaiting(){let t=$e(this._updates);if(!t.n||!this.isEditor)return n;let e=this._open.has("waits"),i=t.packs[0];return a`<section class="list waits">
      <div class="fold ${e?"open":""}">
        <div class="split">
          <button class="row" aria-expanded=${e} @click=${()=>this.toggleOpen("waits")}>
            ${this.pic("update")}<span class="name">${t.n===1?this.t("ext_updates_one"):this.t("ext_updates",{n:t.n})}</span>${L(e?"x":"right",18,"end")}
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
      <button class="main fp3d-primary" data-ext="more" @click=${t("furniture")}>${L("plus",26)}<span>${this.t("ext_more")}</span></button>
      <button class="fp3d-btn" data-ext="styles" @click=${t("style")}>${e("more_style")}</button>
      <button class="fp3d-btn" data-ext="languages" @click=${t("language")}>${e("more_language")}</button>
    </section>`}renderPacks(){let t=we(this.packs,this._updates),e=this._all||t.length<=_t+1?t:t.slice(0,_t);return a`<section data-ext="packs">
      <h3 tabindex="-1">${this.t("ext_yours")}</h3>
      ${t.length?a`<div class="list">
            ${e.map(i=>this.packRow(i))}
            ${e.length<t.length?this.row(this.pic("plus"),this.t("pb_all_packs"),()=>this._all=!0,String(t.length)):n}
          </div>`:a`<p class="none">${this.t(this.isEditor?"ext_yours_none":"ext_none")}</p>`}
      ${this.hint("ext_yours_hint")} ${this.renderError("packs")}
    </section>`}renderShips(){let t=Se(this.packs);return a`<section class="list">
      ${this.fold({key:"ships",ext:"ships",pic:this.pic("house"),name:this.t("pb_bundled"),sub:Ee(t,this.t.bind(this)),body:()=>a`${t.furniture.length?a`<h4>${this.t("packs")}</h4><div class="rows">${t.furniture.map(e=>this.packRow(e))}</div>`:n}
          <h4>${this.t("styles_title")}</h4>
          <div class="swatches">${At.map(e=>a`<span>${Ue(e)}${xt(this.hass,e)}${X(this,{kind:"style",id:e.id},xt(this.hass,e))}</span>`)}</div>
          ${this.hint("looks_hint")}
          <h4>${this.t("languages")}</h4>
          <div class="rows">${this.line(a`<span class="pic code" aria-hidden="true">en</span>`,"English")}${t.languages.map(e=>this.packRow(e))}</div>
          ${this.hint("languages_hint")}`})}
    </section>`}packPic(t){if(t.kind==="language")return a`<span class="pic code" aria-hidden="true">${(t.language??"?").slice(0,2)}</span>`;let e=t.kind==="style"?t.styles?.[0]:void 0;if(e)return a`<span class="pic" aria-hidden="true">${$t(t,e)}</span>`;let i=this._pics.get(t.id);return i?a`<span class="pic"><img src=${i} alt="" /></span>`:this.pic("sofa")}packRow(t){let e=this._updates?.packs.find(r=>r.id===t.id),i=this.isEditor&&!!e?.available&&!e.pinned,s=`pack:${t.id}`;return this.fold({key:s,pic:this.packPic(t),name:t.kind==="language"?a`<span lang=${t.language??n}>${t.name}</span>`:A(t,this.hass?.language??"en"),state:e?.error?this.t("ext_check_failed"):i?this.t("upd_update"):Le(t,this.t,rt(this.hass)),tone:e?.error?"bad":i?"go":void 0,body:()=>this.packDetails(t,e,s)})}packDetails(t,e,i){let s=this.hass?.language??"en",r=it(t),l=this.isEditor&&!t.bundled;l&&j(t)==="furniture"&&M(Ge);let d=t.kind==="language"?`${this.t("lang_pack_texts",{language:t.language??"?",n:t.texts??0,publisher:t.publisher})}${t.language===at(s)?` \xB7 ${this.t("lang_pack_shown")}`:""}`:t.kind==="style"?this.t("looks_by",{n:t.styles?.length??0,publisher:t.publisher}):this.t(t.total?"pack_by_some":"pack_by",{publisher:t.publisher,n:t.items.length,total:t.total??0});return a`${t.kind==="style"?a`<div class="swatches">${(t.styles??[]).map(p=>a`<span>${$t(t,p)}${P(p,s)}${X(this,{kind:"style",id:It(t,p).id},P(p,s))}</span>`)}</div>`:n}
      ${t.language?a`<div class="acts">${X(this,{kind:"language",id:t.language},t.name)}</div>`:n}
      ${e?this.renderState(e,i):n}
      <div class="facts sub">
        <span>${d}</span>
        <span>${[`v${t.release??1}`,t.licence?this.t("pack_licence",{licence:t.licence}):""].filter(Boolean).join(" \xB7 ")}</span>
        ${r?a`<span>${this.t("pack_from")} <a href=${r.url} target="_blank" rel="noreferrer noopener">${r.label}</a></span>`:n}
      </div>
      ${this.isEditor&&e?a`<div class="rows">${this.funSwitch(e.pinned,this.t("pack_pin"),p=>{this.updatesCall(f=>Vt(f,t.id,p).then(c=>(xe(`pin:${t.id}`,!p,p),c)))})}</div>
            ${this._updatesMsg?.ok===!1?this.renderUpdatesMsg():n}
            ${this.hint("pack_pin_hint")}`:n}
      ${l&&j(t)==="furniture"?a`<h3d-pack-choice roomy .hass=${this.hass} .pack=${t} @pack-remove=${()=>{this.deletePack(t)}}></h3d-pack-choice>`:n}
      ${this.isEditor&&(l||e?.previous_release!=null)?a`<div class="acts">
            ${e?.previous_release!=null?a`<button class="fp3d-btn" @click=${()=>{this.goBack(t,e.previous_release)}}>${this.t("pack_rollback",{release:e.previous_release})}</button>`:n}
            ${l?a`<button class="fp3d-btn fp3d-danger" aria-label=${`${this.t("pack_remove")}: ${t.name}`} @click=${()=>{this.deletePack(t)}}>${this.t("pack_remove")}</button>`:n}
          </div>`:n}`}async goBack(t,e){await this.ask(this.t("pack_rollback_confirm",{name:t.name,release:e}),this.t("ask_ok"))&&await this.updatesCall(i=>Wt(i,t.id),!0)}renderState(t,e){if(t.error)return a`<p class="error">${this.t("pack_check_error",{detail:t.error})}</p>`;if(!t.available)return t.unlisted?a`<p class="sub">${this.t("pack_unlisted")}</p>`:t.latest_release!=null&&t.latest_release>t.release?a`<p class="sub">${this.t("pack_latest",{release:t.latest_release})}</p>`:n;let i=this.updateUrl(t),s=this._review?.at===e&&this._review.id===t.id?this._review:null;return s&&M(wt),a`${s?n:a`<p>${this.t("pack_available",{release:t.available.release})}</p>
            ${t.available.note?a`<p class="sub">${t.available.note}</p>`:n}`}
      ${t.held?a`<p class="error">${this.t(`upd_held_${t.held.reason}`,{to:t.held.to??"",items:(t.held.items??[]).join(", ")})}</p>`:n}
      ${s?a`<h3d-pack-import .hass=${this.hass} .review=${s.url} @review-close=${()=>this._review=null}></h3d-pack-import>`:this.isEditor&&i?a`<div class="acts"><button class="fp3d-btn fp3d-primary" @click=${()=>this.look(e,t)}>${this.t("pack_review_update")}</button></div>`:n}`}updateUrl(t){return t.available?.url??this.packs?.find(e=>e.id===t.id)?.source?.origin?.url}look(t,e){let i=this.updateUrl(e);this._review=i?{at:t,id:e.id,url:i}:null}async deletePack(t){if(!(!this.hass||!await this.ask(this.t(ve(t),{name:A(t,this.hass.language??"en")}),this.t("pack_remove"),!0))){try{await dt(this.hass,t.id)}catch(e){this._error={at:"packs",text:this.t("pack_remove_failed",{error:lt(e)})};return}this._error=null,await this.packsChanged(t.language),this.renderRoot?.querySelector('[data-ext="packs"] h3')?.focus()}}renderError(t){return this._error?.at===t?a`<p class="error" role="alert">${this._error.text}</p>`:n}renderMake(){if(!this.isEditor)return n;let t=G(this.packs),e=t.filter(s=>s.kit).length,i=s=>s?this.t("item_picker_count",{n:s}):"";return a`<section data-ext="make">
      <h3>${this.t("ext_make")}</h3>
      <div class="list">
        ${this.row(this.pic("share"),this.t("mp_share_styles"),()=>{this.openMake("style")})} ${this.row(this.pic("globe"),this.t("mp_start_language"),()=>{this.openMake("language")})}
        ${this.row(this.pic("check"),this.t("mp_check"),()=>{this.openMake("check")})} ${this.row(this.pic("pencil"),this.t("own_items_title"),()=>{this.openItemEditor()},i(t.length),"items")}
        ${this.fold({key:"kits",ext:"kits",pic:this.pic("ruler"),name:this.t("kit_title"),sub:this.t("ext_kits_sub"),state:i(e),body:()=>a`<div class="rows">
              ${Te.map(s=>this.row(a`<span class="pic" aria-hidden="true">${s.icon}</span>`,this.t("kit_new",{kit:this.t(`kit_${s.id}`)}),()=>{this.openKits(s.id)}))}
              ${e?this.row(this.pic("folder"),this.t("kit_open_list"),()=>{this.openKits(null)}):n}
            </div>
            ${this._kitsError?a`<p class="error" role="alert">${this._kitsError}</p>`:n}`})}
      </div>
      ${this.hint("own_items_hint",{n:t.length})} ${this.renderError("make")}
    </section>`}async openKits(t){let e=this.hass;if(e)try{(await ze()).openKitEditor({hass:e,hassSource:()=>this.hass,t:(s,r)=>U(this.hass,s,r),items:G(this.packs),building:this.building??null,floorId:Ce(this.building?.floors??[],t),changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),...t?{kit:t}:{},from:this,place:(s,r)=>{pt(e,s.map(l=>l.type)),this.editBuilding(l=>{let d=l.floors.find(p=>p.id===r)??l.floors[0];d&&Oe(d,s)})}}),this._kitsError=null}catch(i){this._kitsError=String(i?.message??i)}}async openItemEditor(){let t=this.hass;if(t)try{(await ai()).openItemEditor({hass:t,hassSource:()=>this.hass,t:(i,s)=>U(this.hass,i,s),items:G(this.packs),kinds:ne,rooms:N,roles:re,changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),from:this}),this._error=null}catch(e){this._error={at:"make",text:String(e?.message??e)}}}async openMake(t){let e=this.hass;if(e)try{let i=await ri(),s={t:(l,d)=>this.t(l,d),lang:rt(e),from:this},r=(l,d)=>e.callWS({type:"home_3d/languages/get",language:l,...d?{without:d}:{}});if(t==="style"){let l=(this.building?.settings.styles_custom??[]).map(d=>Ut(d)).filter(d=>!!d);i.openStylePack({...s,styles:l})}else t==="language"?i.openLanguagePack({...s,texts:r,check:()=>{this.openMake("check")}}):i.openCheckPack({...s,texts:r,install:l=>this.tryPack(l),remove:async l=>{let d=this.packs?.find(p=>p.id===l)?.language;await dt(e,l),await this.packsChanged(d)},errorText:l=>W(this.hass,l)});this._error=null}catch(i){this._error={at:"make",text:this.t("share_failed",{error:lt(i)})}}}async tryPack(t){let e=this.hass,i=r=>{let l=JSON.parse(t["pack.json"]).id,d=this.packs?.find(p=>p.id===l);return(r==="same_release"||r==="older_release")&&!!d&&!d.bundled&&!it(d)},s=await fe(r=>Dt(e,t,r),(r,l)=>i(r)||this.askConfirm(r,l));return s&&await this.packsChanged(s.language),!!s}async packsChanged(t){await this.languageChanged(t),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}async languageChanged(t){this.hass&&t&&t===at(this.hass.language)&&await Ht(this.hass.language,this.hass,!0)}renderSources(){let t=this._updates,e=s=>s.toLocaleDateString(kt(this.hass),{day:"numeric",month:"short"}),i=t&&Re(t,new Date,this.t,e);return!this.isEditor&&!i?n:a`<section class="list">
      ${this.isEditor?this.fold({key:"from",ext:"from",pic:this.pic("file"),name:this.t("ext_from"),body:()=>(M(wt),a`<h3d-pack-import .hass=${this.hass}></h3d-pack-import>${this.hint("packs_hint")}`)}):n}
      ${t&&i?this.isEditor?this.fold({key:"updates",ext:"updates",pic:this.pic("update"),name:i.title,...i.bad?{state:i.state,tone:"bad"}:{sub:i.state},body:()=>this.updatesDetails(t)}):this.line(this.pic("update"),i.title,i.state,"updates"):n}
    </section>`}updatesDetails(t){let{settings:e}=t,i=ke(e),s=t.items.filter(r=>r.pinned);return a`<div class="facts sub">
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
      ${this.hint("upd_intro")}`}renderUpdatesMsg(){let t=this._updatesMsg;return t?a`<p class=${t.ok?"notice":"error"} role=${t.ok?"status":"alert"}>${t.text}</p>`:n}renderExtras(){let t=this.building,e=this.renderModules(),i=qt.filter(s=>Kt(s));return!t||!i.length&&e===n?n:a`<section data-ext="fun">
      <h3>${this.t("fun_title")}</h3>
      <div class="list">
        ${e} ${i.map(s=>s==="fun_seasons"?this.renderSeasons(t):this.renderPets(t))}
        ${this.isEditor&&this.building?this.funSwitch(this.building.settings.easter_eggs!==!1,this.t("st_easter_eggs"),s=>this.editBuilding(r=>r.settings.easter_eggs=s),!1,this.pic("spark")):n}
      </div>
      ${this.hint("st_easter_eggs_hint")}
    </section>`}renderPets(t){let e=Me(t.settings.pets,this.t),i=this.pic("paw");return this.isEditor?this.fold({key:"pets",ext:"pets",pic:i,name:this.t("fun_name_pets"),state:e||this.t("pet_add"),body:()=>a`${this.hint("fun_feature_pets")}
        ${this.lazyPart(De,Ne,s=>s.petsForm({building:t,t:this.t,open:this._open,toggle:r=>this.toggleOpen(r),funSwitch:this.funSwitch,hint:this.hint,edit:r=>this.editBuilding(r)}))}`}):e?this.line(i,this.t("fun_name_pets"),e,"pets"):n}renderSeasons(t){let e=(l,d)=>this.t(l,d),i=J();i||this.lazyPart(J,St,()=>n);let s=i?.seasonsState(t.settings,new Date,e)??"",r=this.pic("tree");return this.isEditor?this.fold({key:"holidays",ext:"holidays",pic:r,name:this.t("fun_name_seasons"),state:s,body:()=>this.lazyPart(J,St,l=>l.seasonsForm({building:t,lang:kt(this.hass),h12:_e(this.hass?.locale,this.hass?.language),open:this._open,t:e,toggle:d=>this.toggleOpen(d),funSwitch:this.funSwitch,hint:d=>this.hint(d),edit:d=>this.editBuilding(d)}))}):this.line(r,this.t("fun_name_seasons"),s,"holidays")}renderModules(){let t=this.hass,e=t&&this.building?nt():[];return!t||!e.length?n:e.map(i=>{let s=st().find(r=>r.id===i);return this.fold({key:`mod:${i}`,ext:"modules",pic:this.pic("puzzle"),name:s?A(s,t.language??"en").replace(/^(Modul|Module):\s*/i,""):i,state:this.t("ext_module_settings"),body:()=>a`<h3d-editor
          class="fields-of"
          .topic=${`module:${i}`}
          .hass=${t}
          .building=${this.building}
          .canEdit=${this.canEdit}
          .packs=${this.packs}
          .narrow=${!0}
          @building-changed=${r=>{r.stopPropagation(),this.send("building-edit",r.detail.building)}}
        ></h3d-editor>`})})}editBuilding(t){if(!this.building)return;let e=structuredClone(this.building);t(e),this.dispatchEvent(new CustomEvent("building-edit",{detail:e,bubbles:!0,composed:!0}))}static styles=[_,I,qe,Ke,k`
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
    `]};g("h3d-extensions",Ct);function ki(u){let t=()=>u._help=!1,e=i=>{let s=i==="swing"?$`<path class="fp3d-help-swing" d="M4 22L4 4A18 18 0 0 1 22 22" />`:i==="track"?$`<path class="fp3d-help-track" d="M4 20L4 4M22 20L22 4" />`:i==="guide"?$`<line class="fp3d-guide" x1="2" y1="13" x2="24" y2="13" />`:i==="snap"?$`<circle class="fp3d-snap" cx="13" cy="13" r="8" />`:i==="ghost"?$`<rect class="fp3d-ghost" x="3" y="5" width="20" height="16" />`:$`<rect class="fp3d-help-sel" x="3" y="5" width="20" height="16" rx="2" />`;return a`<svg class="fp3d-help-mark" viewBox="0 0 26 26" aria-hidden="true">${s}</svg>`};return a`<div class="fp3d-dialog-veil" @click=${i=>B(i)&&t()}>
    <div class="fp3d-dialog fp3d-help-overlay" role="dialog" aria-modal="true" aria-label=${u.t("help_overlay_title")} tabindex="-1" ${q()}>
      <div class="fp3d-dialog-head">
        <h3>${u.t("help_overlay_title")}</h3>
        <button class="fp3d-btn" aria-label=${u.t("close")} @click=${t}>✕</button>
      </div>
      <div class="fp3d-dialog-body">
        ${Jt()?n:a`<h4>${u.t("help_shortcuts")}</h4>
              <dl class="fp3d-help-keys">
                ${ii.map(i=>a`<dt>${i.keys.map((s,r)=>a`${r?" / ":""}<kbd>${s}</kbd>`)}</dt><dd>${u.t(i.text)}</dd>`)}
              </dl>`}
        <h4>${u.t("help_legend")}</h4>
        <ul class="fp3d-help-legend">
          ${si.map(i=>a`<li>${e(i.mark)}<span>${u.t(i.text)}</span></li>`)}
        </ul>
        <h4>${u.t("help_title")}</h4>
        <p class="fp3d-sub">${u.t("help_hint")}</p>
        <a class="fp3d-btn" href=${Q} target="_blank" rel="noopener">🐞 ${u.t("help_issue")}</a>
      </div>
    </div>
  </div>`}export{ki as helpView};
