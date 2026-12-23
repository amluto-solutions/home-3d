import{a as we,b as Ee,c as Se}from"./home-3d-editor-chunk-WX2PHQUL.js";import{a as ye}from"./home-3d-editor-chunk-NEQMYQCZ.js";import{A as V,B as de,D as ce,E as W,F as he,G as ue,I as fe,M as be,N as ge,Q as nt,R as ke,S as $e,T as xe,U as _e,a as wt,c as Et,l as Lt,p as Dt,t as Jt,z as rt}from"./home-3d-editor-chunk-SZQN27QZ.js";import{c as qt}from"./home-3d-editor-chunk-3LWRBFAR.js";import{q as Le,r as Pe,s as Me}from"./home-3d-editor-chunk-UVIMW2SZ.js";import{a as j,c as ee,d as ie,e as se,f as ae,g as re,h as ne,i as G,j as le,k as oe}from"./home-3d-editor-chunk-ACHKLHET.js";import{a as ve}from"./home-3d-editor-chunk-K3IMPFWJ.js";import{a as gt,b as mt,c as kt,d as Ht,g as M,h as w,i as Kt,j as Ut,k as K,n as Nt}from"./home-3d-editor-chunk-3WKLXUQO.js";import{l as Mt,m as Tt,n as Rt,p as Ot,q as et,s as Ct,t as At,u as It,v as Ft,w as zt}from"./home-3d-editor-chunk-Z5D3EWDQ.js";import{a as q,b as N,c as Vt,d as it,e as Wt}from"./home-3d-editor-chunk-TGCLCCRU.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-N7SYZFWF.js";import{a as jt,c as Gt}from"./home-3d-editor-chunk-6EB6V4QR.js";import{a as pe}from"./home-3d-editor-chunk-IA3SIIPF.js";import{f as y,g as z}from"./home-3d-editor-chunk-OSKN52GU.js";import{a as Xt,d as C,i as L,j as D,m as Qt,o as Yt,p as Zt,q as te,r as st,s as B,t as A,u as at,v as me}from"./home-3d-editor-chunk-LTTAP4C2.js";import{a as $}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{b as tt,d as St,e as H}from"./home-3d-editor-chunk-QK7MIJJN.js";import"./home-3d-editor-chunk-SZOPN5XJ.js";import{b as U}from"./home-3d-editor-chunk-YSUHLGFR.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import{a as Bt}from"./home-3d-editor-chunk-UZNVA3O4.js";import{b as Pt}from"./home-3d-editor-chunk-A74QUOUQ.js";import{F as R,R as xt,T as O,U as _t,V as yt,a as vt,g as $t}from"./home-3d-editor-chunk-JLQFSQRD.js";import{b as x,c as a,e as bt,f as c,h as _}from"./home-3d-editor-chunk-GGWVF3HT.js";var Te=(b,t,e)=>{let i=new Map;for(let s=t;s<=e;s++)i.set(b[s],s);return i},Re=mt(class extends kt{constructor(b){if(super(b),b.type!==gt.CHILD)throw Error("repeat() can only be used in text expressions")}dt(b,t,e){let i;e===void 0?e=t:t!==void 0&&(i=t);let s=[],r=[],n=0;for(let h of b)s[n]=i?i(h,n):n,r[n]=e(h,n),n++;return{values:r,keys:s}}render(b,t,e){return this.dt(b,t,e).values}update(b,[t,e,i]){let s=Ut(b),{values:r,keys:n}=this.dt(t,e,i);if(!Array.isArray(s))return this.ut=n,r;let h=this.ut??=[],p=[],d,l,o=0,g=s.length-1,f=0,k=r.length-1;for(;o<=g&&f<=k;)if(s[o]===null)o++;else if(s[g]===null)g--;else if(h[o]===n[f])p[f]=w(s[o],r[f]),o++,f++;else if(h[g]===n[k])p[k]=w(s[g],r[k]),g--,k--;else if(h[o]===n[k])p[k]=w(s[o],r[k]),M(b,p[k+1],s[o]),o++,k--;else if(h[g]===n[f])p[f]=w(s[g],r[f]),M(b,s[o],s[g]),g--,f++;else if(d===void 0&&(d=Te(n,f,k),l=Te(h,o,g)),d.has(h[o]))if(d.has(h[g])){let m=l.get(n[f]),v=m!==void 0?s[m]:null;if(v===null){let S=M(b,s[o]);w(S,r[f]),p[f]=S}else p[f]=w(v,r[f]),M(b,s[o],v),s[m]=null;f++}else K(s[g]),g--;else K(s[o]),o++;for(;f<=k;){let m=M(b,p[k+1]);w(m,r[f]),p[f++]=m}for(;o<=g;){let m=s[o++];m!==null&&K(m)}return this.ut=n,Kt(b,p),bt}});var Xe={packs:[],count:0};function Oe(b,t,e){let i=b.map(s=>({id:s.id,name:s.name,publisher:"",items:s.items.map(r=>({...r,size:[0,0,0]}))}));return Qt({packs:i,basics:[],language:t,basicName:String,basicNameEn:String,kindName:e,size:()=>[0,0,0]}).filter(s=>!s.mirror)}function Je(b,t,e){let i=te(e,!0),s=h=>h&&i?.(h)||0,r=Math.max(s(b[0]),s(t[0])),n=h=>h>4.75&&h<5.5;return r<3.8?b:b.filter(h=>s(h)>=3.8&&!(r>5.5&&n(s(h))))}function Ce(b,t,e,i=[],s=new Set,r=new Set){if(!b.length||!t.query.trim()||Yt(t.query)||t.electric||t.light||t.outdoor||t.live||t.pack)return Xe;let n=e.size?b.filter(d=>!e.has(d.pack)||s.has(d.pack)&&!r.has(d.type)):b,h=new Map;for(let d of Je(B(n,{...t,room:null}).hits,i,t.query)){let l=h.get(d.pack);l?l.push(d):h.set(d.pack,[d])}let p=[...h].map(([d,l])=>{let o=new Map(l.map((m,v)=>[m.key,v])),g=L.flatMap(m=>A(l,m)).sort((m,v)=>o.get(m.entries[0].key)-o.get(v.entries[0].key)),f=new Map;for(let{label:m,entries:v}of g)f.set(m,[...f.get(m)??[],...v.map(S=>S.type.slice(`pack:${d}:`.length))]);let k=n.reduce((m,v)=>m+(v.pack===d?1:0),0);return{id:d,name:l[0].packLabel??d,hits:[...f].map(([m,v])=>({name:m,ids:v})),items:k,partial:e.has(d)}});return p.sort((d,l)=>l.hits.length-d.hits.length),{packs:p,count:p.reduce((d,l)=>d+l.hits.length,0)}}var Qe=10,Ae=24,lt=4,Ye=96,Ie="home3d.lib.open",Fe="home3d.lib.fav",ze="home3d.lib.recent",He="home3d.lib.recent.shut",Ke="home3d.lib.shut",Ue="home3d.lib.filters",qe=new Set(["fav","other-rooms"]),Ze=["mine","sofa","lamp"],E=b=>`${b.type}|${b.packRelease}`;function I(b,t){try{let e=localStorage.getItem(b);return e?JSON.parse(e):t}catch{return t}}function T(b,t){try{localStorage.setItem(b,JSON.stringify(t))}catch{}}var ti=30;function ei(b,t,e){let i=0,s=0;return[b,...t.filter(r=>r!==b)].filter(r=>r===b||e.has(r)?++i<=Qe:++s<=ti)}function Ne(b){let t=I(b,[]);return Array.isArray(t)?t.filter(e=>typeof e=="string"):[]}var ot=class extends _{static properties={entries:{attribute:!1},language:{attribute:!1},roomHint:{attribute:!1},admin:{type:Boolean},lite:{type:Boolean},t:{attribute:!1},thumb:{attribute:!1},updates:{attribute:!1},kits:{attribute:!1},names:{attribute:!1,hasChanged:()=>!1},start:{attribute:!1},_away:{state:!0},_awayAll:{state:!0},_query:{state:!0},_room:{state:!0},_electric:{state:!0},_light:{state:!0},_outdoor:{state:!0},_live:{state:!0},_pack:{state:!0},_open:{state:!0},_shut:{state:!0},_searchShut:{state:!0},_fav:{state:!0},_recent:{state:!0},_recentShut:{state:!0},_thumbs:{state:!0},_shown:{state:!0},_limits:{state:!0},_filtersOpen:{state:!0},_status:{state:!0}};installed=new Set;here=new Set;left=new Set;awaited=!1;awayFor=null;defaultOpen=new Set;resultText="";filterKey="";announcedKey=null;statusTimer;roomTouched=!1;observer=null;observed=new WeakSet;wanted=new Set;drawing=0;warmTimer;queue=[];constructor(){super(),this.entries=[],this.language="en",this.roomHint=null,this.admin=!0,this.lite=(navigator.hardwareConcurrency??4)<=2||(navigator.deviceMemory??4)<=2,this.t=e=>e,this.thumb=null,this.updates=new Set,this.kits=null,this.names=null,this.start=null,this._away=[],this._awayAll=new Set,this._query="",this._room=null,this._electric=!1,this._light=!1,this._outdoor=!1,this._live=!1,this._pack=null;let t=I(Ie,null);this._open=Array.isArray(t)?new Set(t):null,this._shut=new Set(I(Ke,[])),this._searchShut=new Set,this._fav=Ne(Fe),this._recent=Ne(ze),this._recentShut=I(He,!1)===!0,this._thumbs=new Map,this._shown=new Map,this._limits=new Map,this._filtersOpen=I(Ue,!1)===!0,this._status=""}willUpdate(t){if(t.has("start")&&this.start&&(this._query=this.start.query,this.start.added&&(this.announcedKey="")),t.has("entries")&&(this.installed=new Set(this.entries.flatMap(e=>e.pack?[e.pack]:[])),this.here=new Set(this.entries.map(e=>e.type))),t.has("roomHint")&&!this.roomTouched&&(this._room=this.roomHint),t.has("entries")){clearTimeout(this.warmTimer);let e=this.entries,i=s=>{let r=Math.min(e.length,s+200);Zt(e.slice(s,r)),r<e.length&&(this.warmTimer=setTimeout(()=>i(r),0))};this.warmTimer=setTimeout(()=>i(0),300),this._pack&&!this.entries.some(s=>s.pack===this._pack)&&(this._pack=null),this.queue=[],this.resetPictures(this.entries)}}resetPictures(t){let e=new Set(t.map(E));this._thumbs=new Map([...this._thumbs].filter(([i])=>e.has(i))),this.wanted=new Set([...this.wanted].filter(i=>this._thumbs.has(i)))}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.warmTimer),clearTimeout(this.statusTimer),this.observer?.disconnect(),this.observer=null}askAway(){if(!this.names||!this._query.trim())return;let t=this.awayFor;if(t&&t.language===this.language&&ee(t.installed,this.installed)&&[...t.here].every(i=>this.here.has(i)))return;let e=this.awayFor={language:this.language,installed:this.installed,here:this.here};this.names().then(i=>{this.awayFor===e&&(this.left=new Set(i.filter(s=>s.partial).map(s=>s.id)),this._away=Oe(i,this.language,s=>this.t(`lib_kind_${s}`)))}).catch(()=>{this.awayFor===e&&(this._away=[])})}updated(t){this.askAway(),this.awaited&&t.has("entries")&&(this.awaited=!1,this.renderRoot.querySelector(".fp3d-lib-head")?.focus()),t.has("start")&&this.start?.added&&this.renderRoot.querySelector(".fp3d-lib-head")?.focus();let e=`${this._query.trim()}|${this.filterKey}`;if(this.announcedKey===null?this.announcedKey=e:e!==this.announcedKey&&(this.announcedKey=e,clearTimeout(this.statusTimer),this.statusTimer=setTimeout(()=>this._status=this.resultText,500)),this.lite||!this.thumb)return;this.observer??=new IntersectionObserver(s=>{for(let r of s){if(!r.isIntersecting)continue;let n=this.byKey.get(r.target.dataset.key??"");n&&this.want(n)}},{root:null,rootMargin:"200px"});let i=this.byKey;for(let s of this.renderRoot.querySelectorAll(".fp3d-lc-pic[data-key]")){if(!this.observed.has(s)){this.observed.add(s),this.observer.observe(s);continue}let r=i.get(s.dataset.key??"");!r||this._thumbs.has(E(r))||this.wanted.has(E(r))||(this.observer.unobserve(s),this.observer.observe(s))}}get byKey(){return new Map(this.entries.map(t=>[t.key,t]))}showVariant(t,e,i){if(this.lite||!this.thumb){this.preview(e?.type??null,i);return}let s=new Map(this._shown);e?s.set(t,e.key):s.delete(t),this._shown=s,e&&this.want(e)}want(t){let e=E(t);this._thumbs.has(e)||this.wanted.has(e)||(this.wanted.add(e),this.queue.push(t),this.drain())}drain(){for(;this.drawing<2&&this.queue.length;){let t=this.queue.shift();this.drawing++;let e=E(t),i=`${e}|${Ye}|1`;pe(i,()=>this.thumb?this.thumb(t):Promise.resolve(null)).then(s=>{if(s){let r=new Map(this._thumbs);r.set(e,s),this._thumbs=r}else this.wanted.delete(e)}).catch(()=>this.wanted.delete(e)).finally(()=>{this.drawing--,this.drain()})}}pick(t){this.admin&&(this._recent=ei(t.key,this._recent,new Set(this.entries.map(e=>e.key))),T(ze,this._recent),this.resetFilters(),this.dispatchEvent(new CustomEvent("library-add",{detail:{type:t.type,mirror:!!t.mirror},bubbles:!0,composed:!0})))}preview(t,e){this.lite&&this.dispatchEvent(new CustomEvent("library-preview",{detail:{type:t,element:e},bubbles:!0,composed:!0}))}toggleFav(t){this._fav=this._fav.includes(t)?this._fav.filter(e=>e!==t):[...this._fav,t],T(Fe,this._fav)}toggleRecent(){this._recentShut=!this._recentShut,T(He,this._recentShut)}isOpen(t,e){return t==="recent"?!this._recentShut:e?!this._searchShut.has(t):qe.has(t)?!this._shut.has(t):(this._open??this.defaultOpen).has(t)}toggleOpen(t,e){if(t==="recent")return this.toggleRecent();let i=s=>{let r=new Set(s);return r.has(t)?r.delete(t):r.add(t),r};e?this._searchShut=i(this._searchShut):qe.has(t)?(this._shut=i(this._shut),T(Ke,[...this._shut])):(this._open=i(this._open??this.defaultOpen),T(Ie,[...this._open]))}setQuery(t){!!this._query.trim()!=!!t.trim()&&(this._searchShut=new Set),this._query=t}setFiltersOpen(t){this._filtersOpen=t,T(Ue,t)}setRoom(t){this.roomTouched=!0,this._room=t}get filter(){return{query:this._query,room:this._room,electric:this._electric,light:this._light,outdoor:this._outdoor,live:this._live,pack:this._pack}}get activeFilters(){return st(this.filter)}clearFilters(){this.roomTouched=!0,this._room=null,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}resetFilters(){this.roomTouched=!1,this._room=this.roomHint,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}render(){let t=this.t,e=this.filter,i=B(this.entries,e),s=i.hits,r=this._query.trim().length>0,n=this.byKey,h=new Set(s.map(u=>u.key)),p=u=>({key:u.key,label:u.label,kind:u.kind,rooms:u.rooms,entries:[u]}),d=this._recent.map(u=>n.get(u)).filter(u=>!!u&&h.has(u.key)),l=this._fav.map(u=>n.get(u)).filter(u=>!!u&&h.has(u.key)),o=!!this.kits?.length&&this.admin&&!r,g=L.map(u=>({kind:u,cards:A(i.inRoom,u)})).filter(u=>u.cards.length||u.kind==="mine"&&o),f=i.otherRooms.length?L.flatMap(u=>A(i.otherRooms,u)):[],k=g.filter(u=>Ze.includes(u.kind)).map(u=>u.kind);this.defaultOpen=new Set(k.length?k:g.length?[g[0].kind]:[]);let m=st(e),v=u=>u==="room"?t(`lib_room_${this._room}`):u==="pack"?this.entries.find(Z=>Z.pack===this._pack)?.packLabel??this._pack??"":t(`lib_chip_${u}`),S=this.packList(),J=m.length,F=this._filtersOpen,Q=this._query.trim(),P=Ce(this._away,e,this.installed,s,this.left,this.here),Y=u=>u===1?t("lib_results_one"):t("lib_results",{n:u});return this.resultText=`${Y(s.length)}${P.count?`. ${t("lib_away")}: ${Y(P.count)}`:""}`,this.filterKey=JSON.stringify([e,P.count]),a`<div class="fp3d-lib-top">
        <div class="fp3d-lib-bar">
          <input
            class="fp3d-search"
            type="search"
            aria-label=${t("lib_search_label")}
            placeholder=${t("furniture_search")}
            .value=${this._query}
            @input=${u=>this.setQuery(u.target.value)}
            @keydown=${u=>{u.key==="Escape"&&this.setQuery("")}}
          />
          <button class="fp3d-lib-filterbtn ${F||J?"on":""}" aria-expanded=${F} aria-controls="fp3d-lib-filters" @click=${()=>this.setFiltersOpen(!F)}>
            ${t("lib_filters_btn")}${J?a` <span class="fp3d-lib-badge">${J}</span>`:c}
          </button>
        </div>
        <div id="fp3d-lib-filters" class="fp3d-lib-drawer" ?hidden=${!F}>
          <label class="fp3d-lib-sel"
            ><span>${t("lib_room_label")}</span>
            <select @change=${u=>this.setRoom(u.target.value||null)}>
              <option value="" ?selected=${this._room===null}>${t("lib_room_all")}</option>
              ${D.map(u=>a`<option value=${u} ?selected=${this._room===u}>${t(`lib_room_${u}`)}</option>`)}
            </select></label
          >
          ${S.size<2?c:a`<label class="fp3d-lib-sel"
                ><span>${t("lib_pack_label")}</span>
                <select @change=${u=>this._pack=u.target.value||null}>
                  <option value="" ?selected=${this._pack===null}>${t("lib_pack_all")}</option>
                  ${[...S].map(([u,Z])=>a`<option value=${u} ?selected=${this._pack===u}>${Z}</option>`)}
                </select></label
              >`}
          <div class="fp3d-lib-chips" role="group" aria-label=${t("lib_toggles_label")}>
            <button class="fp3d-chip fp3d-chip-f ${this._electric?"on":""}" aria-pressed=${this._electric} @click=${()=>this._electric=!this._electric}><span aria-hidden="true">⚡</span> ${t("lib_chip_electric")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._light?"on":""}" aria-pressed=${this._light} @click=${()=>this._light=!this._light}><span aria-hidden="true">💡</span> ${t("lib_chip_light")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._outdoor?"on":""}" aria-pressed=${this._outdoor} @click=${()=>this._outdoor=!this._outdoor}><span aria-hidden="true">🌳</span> ${t("lib_chip_outdoor")}</button>
            ${this.entries.some(u=>u.live)?a`<button class="fp3d-chip fp3d-chip-f ${this._live?"on":""}" aria-pressed=${this._live} title=${t("lib_live_hint")} @click=${()=>this._live=!this._live}><span aria-hidden="true">✨</span> ${t("lib_chip_live")}</button>`:c}
          </div>
        </div>
        ${m.length?a`<div class="fp3d-lib-active">
              <span>${t("lib_filters")} ${m.map(v).join(" \xB7 ")}${i.hiddenByChips?a` <span class="fp3d-lib-hidden">(${t("lib_hidden_by_filters",{n:i.hiddenByChips})})</span>`:c}</span>
              <button class="fp3d-lib-clear" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>
            </div>`:c}
      </div>
      <div class="fp3d-lib-sr" role="status" aria-live="polite">${this._status}</div>
      ${!r&&this.roomHint&&this._room===this.roomHint&&!this.roomTouched?a`<p class="fp3d-lib-hint">${t("lib_hint_room")}</p>`:c}
      ${s.length?c:a`<div class="fp3d-lib-empty">
            <p class="fp3d-lib-hint">${Q?P.count?t("lib_away_only",{q:Q}):t("lib_no_match",{q:Q}):t("furniture_search_none")}</p>
            ${i.hiddenByChips?a`<p class="fp3d-lib-hint">${t("lib_hidden_by_filters",{n:i.hiddenByChips})}</p>`:c}
            ${m.length?a`<button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>`:c}
          </div>`}
      ${i.cut?a`<p class="fp3d-lib-hint">${t("lib_keep_typing",{n:i.cut})}</p>`:c}
      ${d.length&&!r?this.section("recent",`\u{1F558} ${t("lib_recent")}`,d.map(p),r):c}
      ${l.length?this.section("fav",`\u2605 ${t("lib_favorites")}`,l.map(p),r):c}
      ${g.map(u=>this.section(u.kind,t(`lib_kind_${u.kind}`),u.cards,r))}
      ${f.length?this.section("other-rooms",t("lib_other_rooms",{n:i.otherRooms.length}),f,r):c}
      ${P.count?this.awaySection(P,Y):c}`}awaySection(t,e){let i=this.t,s=this.isOpen("away",!0),r=n=>this._awayAll.has(n.id)||n.hits.length<=lt+1;return a`<button class="fp3d-lib-head fp3d-lib-toggle" aria-expanded=${s} @click=${()=>this.toggleOpen("away",!0)}>
        <span class="fp3d-lib-caret">${s?"\u25BE":"\u25B8"}</span>${i("lib_away")} <span class="fp3d-lib-count">${t.count}</span>
      </button>
      ${s?a`<ul class="fp3d-lib-away">
              ${t.packs.map(n=>a`<li>
                  <b>${n.name}</b> <span class="fp3d-lib-away-count">${e(n.hits.length)}</span>
                  <ul>
                    ${(r(n)?n.hits:n.hits.slice(0,lt)).map(({name:h,ids:p})=>a`<li>
                        <span>${h}</span>
                        ${this.admin?a`<button class="fp3d-lib-away-add" aria-label="${i("lib_away_item")}: ${h}" @click=${()=>this.addAway(n,p)}>${i("lib_away_item")}</button>`:c}
                      </li>`)}
                  </ul>
                  ${r(n)?c:a`<button class="fp3d-lib-away-more" @click=${()=>this._awayAll=new Set([...this._awayAll,n.id])}>${i("lib_more",{n:n.hits.length-lt})}</button>`}
                  ${this.admin&&n.items>1?a`<button class="fp3d-lib-away-more" aria-label="${i("lib_away_pack",{n:n.items})}: ${n.name}" @click=${()=>this.addAway(n)}>${n.partial?i("pi_add_all"):i("lib_away_pack",{n:n.items})}</button>`:c}
                </li>`)}
            </ul>`:c}`}addAway(t,e){this.awaited=t.partial,this.dispatchEvent(new CustomEvent("library-add-pack",{detail:{pack:t.id,query:this._query,partial:t.partial,...e?{items:e}:{}},bubbles:!0,composed:!0}))}packList(){let t=new Map;for(let e of this.entries)e.pack&&e.packLabel&&t.set(e.pack,e.packLabel);return t}section(t,e,i,s){let r=t==="recent",n=this.isOpen(t,s),h=this._limits.get(t)??Ae,p=i.slice(0,h),d=i.reduce((l,o)=>l+o.entries.length,0);return a`<button class="fp3d-lib-head fp3d-lib-toggle ${r?"fp3d-lib-recent":""}" aria-expanded=${n} @click=${()=>this.toggleOpen(t,s)}>
        <span class="fp3d-lib-caret">${n?"\u25BE":"\u25B8"}</span>${e} <span class="fp3d-lib-count">${d}</span>
      </button>
      ${n&&t==="mine"?this.kitRow(s):c}
      ${n?a`<div class="fp3d-lib-grid ${r?"fp3d-lib-recent-grid":""}">${Re(p,l=>l.key,l=>this.card(l))}</div>
            ${i.length>h?a`<button class="fp3d-lib-more" @click=${()=>{let l=new Map(this._limits);l.set(t,h+Ae*2),this._limits=l}}>${this.t("lib_more",{n:i.length-h})}</button>`:c}`:c}`}kitRow(t){return!this.kits?.length||!this.admin||t?c:a`<div class="fp3d-lib-kits">
      <span class="fp3d-lib-hint">${this.t("lib_kits_hint")}</span>
      ${this.kits.map(e=>a`<button class="fp3d-lib-kit" @click=${()=>this.openKit(e.id,null)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
    </div>`}openKit(t,e){let i=e?e.split(":").slice(2).join(":"):void 0;this.dispatchEvent(new CustomEvent("library-kit",{detail:{kit:t,...i?{item:i}:{}},bubbles:!0,composed:!0}))}card(t){let e=this.t,i=t.entries[0],s=t.entries.length>1,r=this._fav.includes(i.key),n=this._shown.get(i.key),h=n&&t.entries.find(o=>o.key===n)||i,p=this._thumbs.get(E(h))??this._thumbs.get(E(i)),d=`${t.entries.some(o=>o.live)?"\u2728":""}${i.light?"\u{1F4A1}":i.electric?"\u26A1":""}`,l=ie(t.entries.map(o=>o.type),this.updates,this.admin);return a`<div class="fp3d-lc ${s?"fp3d-lc-family":""}" title=${h.ikea?`${h.label} (IKEA ${h.ikea})`:h.label} @mouseleave=${()=>s&&this.showVariant(i.key,null,null)}>
      <button
        class="fp3d-lc-main"
        ?disabled=${!this.admin}
        @click=${()=>this.pick(i)}
        @mouseenter=${o=>this.preview(i.type,o.currentTarget)}
        @focus=${o=>this.preview(i.type,o.currentTarget)}
        @mouseleave=${()=>this.preview(null,null)}
        @blur=${()=>this.preview(null,null)}
      >
        ${this.lite?c:a`<span class="fp3d-lc-pic" data-key=${i.key}>${p?a`<img src=${p} alt="" loading="lazy" class=${(this._thumbs.has(E(h))?h:i).mirror?"fp3d-lc-mirrored":""} />`:a`<span class="fp3d-lc-wait"></span>`}</span>`}
        <span class="fp3d-lc-label">${t.label}${d?a` <span class="fp3d-lc-badge">${d}</span>`:c}</span>
        <span class="fp3d-lc-sub">${s?e("lib_sizes",{n:t.entries.length}):at(i.size,this.language)}${i.packLabel?a` · ${i.packLabel}`:a` · ${e("lib_basic")}`}</span>
      </button>
      ${s?a`<div class="fp3d-lc-chips">
            ${t.entries.map(o=>a`<button
                title="${o.label} · ${at(o.size,this.language)}"
                ?disabled=${!this.admin}
                class="fp3d-lc-chip ${h.key===o.key&&s&&n?"on":""}"
                @click=${()=>this.pick(o)}
                @mouseenter=${g=>this.showVariant(i.key,o,g.currentTarget)}
                @focus=${g=>this.showVariant(i.key,o,g.currentTarget)}
                @mouseleave=${()=>this.preview(null,null)}
                @blur=${()=>this.preview(null,null)}
              >${o.variant??o.label}</button>`)}
          </div>`:c}
      ${l.length?a`<button
            class="fp3d-lc-update"
            title=${e("lib_update_title")}
            @click=${()=>this.dispatchEvent(new CustomEvent("library-update",{detail:{types:l},bubbles:!0,composed:!0}))}
          >
            ⟳ ${e("upd_update")}
          </button>`:c}
      ${i.kit&&this.admin?a`<button class="fp3d-lc-kit" title=${e("lib_kit_edit")} aria-label="${e("lib_kit_edit")}: ${i.label}" @click=${()=>this.openKit(i.kit,i.type)}>✎</button>`:c}
      <button class="fp3d-lc-fav ${r?"on":""}" title=${e(r?"lib_fav_remove":"lib_fav_add")} aria-label=${e(r?"lib_fav_remove":"lib_fav_add")} @click=${()=>this.toggleFav(i.key)}>${r?"\u2605":"\u2606"}</button>
    </div>`}static styles=[y,x`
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
        color: var(--fp3d-muted);
        background: rgba(4, 16, 24, 0.55);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .fp3d-lc-fav.on,
      .fp3d-lc-fav:hover {
        color: #ffd166;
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
        color: var(--fp3d-text);
        background: rgba(4, 16, 24, 0.55);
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
    `]};$("fp3d-library",ot);var ii=24,je=6,Ge=3,pt=[2,Ge+je],si=0;function De(b){let t="";do t=`g${Date.now().toString(36)}${(si++).toString(36)}`;while(b.some(e=>e.id===t));return t}function Be(b){let e=b.currentTarget?.clientWidth||1;return Math.min(.999,Math.max(0,b.offsetX/e))}var dt=class extends _{static properties={heading:{},space:{attribute:!1},labels:{attribute:!1},slots:{attribute:!1},gear:{attribute:!1},loose:{attribute:!1},gearOf:{attribute:!1},looseOf:{attribute:!1},nameOf:{attribute:!1},editable:{type:Boolean},linker:{attribute:!1},t:{attribute:!1},selected:{state:!0},pick:{state:!0},ghost:{state:!0},refused:{state:!0},face:{state:!0}};constructor(){super(),this.heading="",this.labels=[],this.slots=[],this.gear=[],this.loose=[],this.gearOf=()=>null,this.looseOf=()=>null,this.nameOf=t=>t,this.editable=!1,this.linker=null,this.t=t=>t,this.selected=null,this.pick=null,this.ghost=null,this.refused=null,this.face="front"}get hasRear(){return this.space?.rear!==!1}get shownFace(){return this.hasRear?this.face:"front"}send(t){this.slots=t,this.dispatchEvent(new CustomEvent("rack-change",{detail:{slots:t},bubbles:!0,composed:!0}))}refuse(t){this.refused={units:t.units,clash:t.clash,why:t.why??"overlap"}}setFace(t){this.face=t,this.ghost=null,this.refused=null}pickGear(t){this.editable&&(this.refused=null,this.ghost=null,this.pick=this.pick&&"add"in this.pick&&this.pick.add===t?null:{add:t})}tapSlot(t){this.refused=null,this.ghost=null,this.pick=null,this.selected=this.selected===t?null:t}startMove(){let t=this.slots.find(e=>e.id===this.selected);!this.editable||!t||t.on||(this.refused=null,this.pick={move:t.id})}hoverUnit(t,e=0){if(t===null||!this.pick){this.ghost=null;return}let i=this.candidate(t,e,null);!i||this.isLane(i)||this.showGhost(i)}hoverLane(t,e){let i=this.pick?this.candidate(t,0,e):null;!i||!this.isLane(i)||this.showGhost(i)}showGhost(t){let e=ce(this.space,this.slots,t,this.gearOf,this.looseOf);this.ghost={units:e.units,ok:e.ok,clash:e.clash,...t.col?{col:t.col}:{}}}tapUnit(t,e=0){let i=this.pick&&this.candidate(t,e,null);if(!i||this.isLane(i)){(!this.pick||!this.editable)&&(this.selected=null,this.refused=null);return}this.place(i)}tapLane(t,e){let i=this.pick&&this.candidate(t,0,e);i&&this.isLane(i)&&this.place(i)}place(t){if(!this.pick||!this.editable)return;let i=W(this.space,this.slots,t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.ghost=null,this.pick=null,this.selected=t.id,this.send(i.slots)}nudge(t){let e=this.slots.find(s=>s.id===this.selected);if(!this.editable||!e||e.on)return;let i=he(this.space,this.slots,e.id,e.u+t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.send(i.slots)}nudgeCol(t){let e=this.slots.find(i=>i.id===this.selected);!e||e.on||this.replace({...e,col:(e.col??0)+t})}flipFace(){let t=this.slots.find(s=>s.id===this.selected);if(!t||t.on)return;let{face:e,...i}=t;this.replace(t.face==="rear"?i:{...i,face:"rear"})}putOnShelf(t){let e=this.slots.find(r=>r.id===this.selected);if(!this.editable||!e||e.on||!this.gearOf(e.type)?.gear.shelf)return;let i={id:De(this.slots),type:t,u:e.u,on:e.id},s=W(this.space,this.slots,i,this.gearOf,this.looseOf);if(!s.ok)return this.refuse(s);this.refused=null,this.send(s.slots)}replace(t){if(!this.editable)return;let e=W(this.space,this.slots,t,this.gearOf,this.looseOf);if(!e.ok)return this.refuse(e);this.refused=null,this.send(e.slots)}rename(t){if(!this.editable||!this.selected)return;let e=t.trim().slice(0,60);this.send(this.slots.map(i=>i.id===this.selected?{...i,name:e||null}:i))}relink(t){!this.editable||!this.selected||this.send(this.slots.map(e=>e.id===this.selected?{...e,...t(e)}:e))}linkDevice(t){if(!this.editable||!this.linker||!t)return;let e=this.linker.fromDevice(t);this.relink(i=>({entity:e.entity,links:e.links.slice(0,16),...!i.name&&e.name?{name:e.name.slice(0,60)}:{}}))}setStatusEntity(t){this.relink(e=>({entity:t||null,links:(e.links??[]).filter(i=>i!==t)}))}addLink(t){let e=this.slots.find(s=>s.id===this.selected),i=e?.links??[];!e||!t||t===e.entity||i.includes(t)||i.length>=16||this.relink(()=>({links:[...i,t]}))}removeLink(t){this.relink(e=>({links:(e.links??[]).filter(i=>i!==t)}))}deleteSelected(){if(!this.editable||!this.selected)return;let t=this.selected;this.selected=null,this.pick=null,this.refused=null,this.send(ue(this.slots,t))}close(){this.dispatchEvent(new CustomEvent("rack-close",{bubbles:!0,composed:!0}))}isLane(t){let e=this.gearOf(t.type);return!!e&&e.gear.u<1}candidate(t,e,i){let s=this.pick;if(!s)return null;let r="add"in s?{id:De(this.slots),type:s.add,u:t}:this.slots.find(f=>f.id===s.move);if(!r)return null;let n=this.gearOf(r.type),{col:h,face:p,...d}={...r,u:t},l=d,o=i??(n&&n.gear.u>=1?Math.floor(e*V[n.gear.width]):0);return o&&(l.col=o),("add"in s?this.shownFace:r.face??"front")==="rear"&&n?.gear.depth!=="full"&&(l.face="rear"),l}onKey=t=>{t.target?.tagName!=="INPUT"&&(t.key==="Escape"?(t.stopPropagation(),this.pick||this.refused?(this.pick=null,this.ghost=null,this.refused=null):this.close()):t.key==="ArrowUp"||t.key==="ArrowDown"?(t.preventDefault(),t.stopPropagation(),this.nudge(t.key==="ArrowUp"?1:-1)):t.key==="ArrowLeft"||t.key==="ArrowRight"?(t.preventDefault(),t.stopPropagation(),this.nudgeCol(t.key==="ArrowRight"?1:-1)):t.key==="Delete"&&(t.stopPropagation(),this.deleteSelected()))};row(t,e){return`${this.space.u-(t+e-1)+1} / span ${e}`}column(t,e){let i=this.gearOf(t);if(i&&i.gear.u<1)return`${pt[e]??pt[0]} / span 1`;let s=i?V[i.gear.width]:1,r=je/s;return`${Ge+Math.min(e,s-1)*r} / span ${r}`}onFace(t){let e=this.gearOf(t.type);return e?de(t,e.gear).includes(this.shownFace):this.shownFace==="front"}render(){let t=this.t,e=this.space?.u??0,i=Array.from({length:e},(o,g)=>e-g),s=this.space?be(this.space,this.slots,this.gearOf,this.looseOf):[],r=new Set(this.refused?.units??[]),n=new Set([...this.refused?.clash??[],...this.ghost&&!this.ghost.ok?this.ghost.clash:[],...s.map(o=>o.id)]),h=this.slots.find(o=>o.id===this.selected)??null,p=o=>this.labels[o-1]??o,d=this.slots.filter(o=>!o.on&&this.onFace(o)),l=this.pick?"add"in this.pick?this.pick.add:this.slots.find(o=>this.pick&&"move"in this.pick&&o.id===this.pick.move)?.type:void 0;return a`<div class="fp3d-rack-veil" @click=${o=>me(o)&&this.close()} @keydown=${this.onKey}>
      <div class="fp3d-rack-sheet" role="dialog" aria-modal="true" aria-label=${t("rack_edit")} tabindex="-1" ${Nt()}>
        <div class="fp3d-rack-head">
          <h3>${this.heading||t("rack_edit")}</h3>
          ${this.renderTotals()}
          ${this.hasRear?a`<div class="fp3d-rack-faces" role="group">
                ${["front","rear"].map(o=>a`<button class="fp3d-btn" aria-pressed=${this.shownFace===o} @click=${()=>this.setFace(o)}>${t(`rack_face_${o}`)}</button>`)}
              </div>`:c}
          <button class="fp3d-btn" aria-label=${t("close")} @click=${()=>this.close()}>✕</button>
        </div>
        <div class="fp3d-rack-body">
          <div class="fp3d-rack-elev" style="grid-template-rows: repeat(${e}, ${ii}px)" @pointerleave=${()=>this.hoverUnit(null)}>
            ${i.map(o=>a`<span class="fp3d-rack-num fp3d-rack-left" style="grid-row: ${this.row(o,1)}">${p(o)}</span>
                ${pt.map((g,f)=>a`<button
                      class="fp3d-rack-lane"
                      style="grid-row: ${this.row(o,1)}; grid-column: ${g}"
                      aria-label=${`${f?"\u25B6":"\u25C0"} ${t("rack_unit",{n:p(o)})}`}
                      @pointerenter=${()=>this.hoverLane(o,f)}
                      @click=${()=>this.tapLane(o,f)}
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
            ${d.map(o=>this.renderSlot(o,n))}
            ${this.ghost?.units.length&&l?a`<div
                  class="fp3d-rack-ghost ${this.ghost.ok?"fp3d-rack-ok":"fp3d-rack-bad"}"
                  style="grid-row: ${this.row(Math.max(1,this.ghost.units[0]),Math.min(this.ghost.units.length,e-Math.max(1,this.ghost.units[0])+1))}; grid-column: ${this.column(l,this.ghost.col??0)}"
                ></div>`:c}
          </div>
          <div class="fp3d-rack-side">
            ${this.refused?a`<p class="fp3d-rack-why" role="alert">${t(`rack_${this.refused.why}`)}</p>`:c}
            ${s.length?a`<section class="fp3d-rack-misfits">
                  <p class="fp3d-rack-why" role="alert">${t("rack_misfits",{n:s.length})}</p>
                  <ul>
                    ${s.map(o=>{let g=this.slots.find(f=>f.id===o.id);return a`<li><button class="fp3d-link" @click=${()=>this.tapSlot(g.id)}>${g.name||this.nameOf(g.type)}: ${t(`rack_${o.why}`)}</button></li>`})}
                  </ul>
                </section>`:c}
            ${h?this.renderChosen(h):c}
            ${this.editable?this.renderGear():a`<p class="fp3d-sub">${t("rack_read_only")}</p>`}
          </div>
        </div>
      </div>
    </div>`}renderTotals(){if(!this.space)return c;let t=this.t,e=fe(this.space,this.slots,this.gearOf,this.looseOf);return a`<p class="fp3d-rack-totals">
      <span>${t("rack_totals",{used:e.used,free:e.free})}</span>
      <span>${e.unknown?t("rack_watts_about",{w:e.watts}):`${e.watts} W`}</span>
    </p>`}renderSlot(t,e){let i=this.space.u,s=rt(t,this.gearOf).length;if(t.u<1||t.u+s-1>i)return c;let r=this.gearOf(t.type),n=f=>["fp3d-rack-gear",f===this.selected?"fp3d-rack-chosen":"",e.has(f)?"fp3d-rack-bad":"",this.pick&&"move"in this.pick&&this.pick.move===f?"fp3d-rack-moving":""].join(" "),h=`grid-row: ${this.row(t.u,s)}; grid-column: ${this.column(t.type,t.col??0)}`,p=t.name||this.nameOf(t.type);if(r&&r.gear.u<1)return a`<button class="${n(t.id)} fp3d-rack-pdu" style=${h} data-slot=${t.id} title=${p} aria-label=${p} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}></button>`;let d=this.linker?.status(t)??null,l=d?a`<i class="fp3d-rack-led fp3d-rack-led-${d}" style="background:${ge[d]}"></i>`:c,o=a`<span>${p}</span>${s>1?a`<small>${s}U</small>`:c}${l}`;if(!r?.gear.shelf)return a`<button class=${n(t.id)} style=${h} data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>`;let g=this.slots.filter(f=>f.on===t.id);return a`<div class="fp3d-rack-shelf" style=${h}>
      <button class="${n(t.id)} fp3d-rack-shelf-tray" data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${o}</button>
      ${g.map(f=>a`<button class="${n(f.id)} fp3d-rack-loose" data-slot=${f.id} aria-pressed=${f.id===this.selected} @click=${()=>this.tapSlot(f.id)}>${f.name||this.nameOf(f.type)}</button>`)}
    </div>`}renderChosen(t){let e=this.t,i=rt(t,this.gearOf),s=d=>this.labels[d-1]??d,r=i.length>1?`${s(i[0])}-${s(i.at(-1))}`:`${s(i[0])}`,n=t.on?null:this.gearOf(t.type),h=n?n.gear.u<1?2:V[n.gear.width]:1,p=t.on?this.slots.find(d=>d.id===t.on):null;return a`<section class="fp3d-rack-chosen-box">
      <h4>${t.name||this.nameOf(t.type)}</h4>
      <p class="fp3d-sub">${p?`\u2912 ${p.name||this.nameOf(p.type)}`:e("rack_at",{u:r})}${n&&n.gear.depth==="full"?a` · ${e("rack_full_depth")}`:t.face==="rear"&&this.hasRear?a` · ${e("rack_face_rear")}`:c}</p>
      ${this.editable?a`<label class="fp3d-field"
              >${e("furn_name")}
              <input type="text" maxlength="60" .value=${t.name??""} placeholder=${this.nameOf(t.type)} @change=${d=>this.rename(d.target.value)}
            /></label>
            <div class="fp3d-rack-actions">
              ${t.on?c:a`<button class="fp3d-btn" title=${e("rack_up")} @click=${()=>this.nudge(1)}>▲</button>
                    <button class="fp3d-btn" title=${e("rack_down")} @click=${()=>this.nudge(-1)}>▼</button>
                    ${h>1?a`<button class="fp3d-btn" ?disabled=${(t.col??0)<=0} @click=${()=>this.nudgeCol(-1)}>◀</button>
                          <button class="fp3d-btn" ?disabled=${(t.col??0)>=h-1} @click=${()=>this.nudgeCol(1)}>▶</button>`:c}
                    ${this.hasRear&&n&&n.gear.depth!=="full"?a`<button class="fp3d-btn" @click=${()=>this.flipFace()}>⇄ ${e(t.face==="rear"?"rack_face_front":"rack_face_rear")}</button>`:c}
                    <button class="fp3d-btn" aria-pressed=${!!this.pick&&"move"in this.pick} @click=${()=>this.startMove()}>${e("rack_move")}</button>`}
              <button class="fp3d-btn fp3d-danger" @click=${()=>this.deleteSelected()}>${e("delete")}</button>
            </div>
            ${this.pick&&"move"in this.pick?a`<p class="fp3d-sub">${e("rack_move_hint")}</p>`:c}
            ${n?.gear.shelf?this.renderShelf():c}`:c}
      ${this.renderLinks(t)}
    </section>`}renderLinks(t){let e=this.linker;if(!e)return c;let i=this.t,s=t.links??[],r=(p,d,l,o)=>a`<fp3d-entity-picker
        .options=${p}
        .fixed=${l}
        .value=${d}
        .placeholder=${i("entity_search")}
        @change=${g=>{g.stopPropagation(),o(g.detail.value)}}
      ></fp3d-entity-picker>`,n={id:"none",label:i("entity_none")};if(!this.editable)return t.entity||s.length?a`<h4>${i("rack_links")}</h4>
            <ul class="fp3d-rack-links">
              ${[t.entity,...s].filter(p=>!!p).map(p=>a`<li>${e.label(p)}</li>`)}
            </ul>`:c;let h=e.suggest(t).filter(p=>p!==t.entity&&!s.includes(p));return a`<h4>${i("rack_links")}</h4>
      <label class="fp3d-field">${i("rack_ha_device")} ${r(e.devices,null,[],p=>this.linkDevice(p))}</label>
      <label class="fp3d-field">${i("rack_status_from")} ${r(e.entities,t.entity??"none",[n],p=>this.setStatusEntity(p==="none"?null:p))}</label>
      ${s.length?a`<ul class="fp3d-rack-links">
            ${s.map(p=>a`<li><span>${e.label(p)}</span><button class="fp3d-btn" aria-label=${i("delete")} @click=${()=>this.removeLink(p)}>✕</button></li>`)}
          </ul>`:c}
      ${s.length<16?a`<label class="fp3d-field">${i("rack_link_add")} ${r(e.entities,null,[],p=>this.addLink(p))}</label>`:c}
      ${h.length&&s.length<16?a`<p class="fp3d-sub">${i("rack_suggested")}</p>
            <div class="fp3d-rack-list">${h.map(p=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.addLink(p)}>+ ${e.label(p)}</button>`)}</div>`:c}`}renderShelf(){let t=this.t;return a`<h4>${t("rack_on_shelf")}</h4>
      ${this.loose.length?a`<div class="fp3d-rack-list">${this.loose.map(e=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.putOnShelf(e.type)}>${e.name}</button>`)}</div>`:a`<p class="fp3d-sub">${t("rack_no_loose")}</p>`}`}renderGear(){let t=this.t,e=this.pick&&"add"in this.pick?this.pick.add:null,i=e?(this.gearOf(e)?.gear.u??1)<1:!1;return a`<section>
      <h4>${t("rack_add")}</h4>
      ${this.gear.length?a`<div class="fp3d-rack-list">
            ${this.gear.map(s=>{let r=this.gearOf(s.type)?.gear,h=`${r?.u??1}U${r&&r.width!=="full"?` ${t(`rack_width_${r.width}`)}`:""}`;return a`<button class="fp3d-btn fp3d-rack-choice" aria-pressed=${e===s.type} @click=${()=>this.pickGear(s.type)}>${s.name}<small>${h}</small></button>`})}
          </div>`:a`<p class="fp3d-sub">${t("rack_no_gear")}</p>`}
      ${e?a`<p class="fp3d-sub">${t(i?"rack_lane_hint":"rack_add_hint")}</p>`:c}
    </section>`}static styles=[y,z,x`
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
    `]};$("fp3d-rack-sheet",dt);var ct=class extends _{static properties={options:{attribute:!1},value:{attribute:!1},locked:{attribute:!1},disabled:{type:Boolean},label:{attribute:!1},placeholder:{attribute:!1},searchLabel:{attribute:!1},emptyText:{attribute:!1},secondaryLabel:{attribute:!1},removeLabel:{attribute:!1},summary:{attribute:!1},noSearch:{type:Boolean},_query:{state:!0},_open:{state:!0},_cursor:{state:!0},_more:{state:!0}};constructor(){super(),this.options=[],this.value=[],this.locked=[],this.disabled=!1,this.label="",this.placeholder="",this.searchLabel="",this.emptyText="\u2013",this.secondaryLabel="",this.removeLabel="Remove {name}",this.summary="",this.noSearch=!1,this._query="",this._open=!1,this._cursor=0,this._more=!1}get open(){return this._open}nameOf(t){return this.options.find(e=>e.id===t)?.label??t}get rows(){let t=this._query.trim().toLowerCase().split(/\s+/).filter(Boolean),e=this._more||!this.secondaryLabel;return this.options.filter(i=>(e||!i.secondary||this.value.includes(i.id))&&t.every(s=>`${i.label} ${i.note??""}`.toLowerCase().includes(s)))}get hiddenCount(){return this.secondaryLabel&&!this._more?this.options.filter(t=>t.secondary&&!this.value.includes(t.id)).length:0}emit(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}toggle(t){this.disabled||(this.value.includes(t)?this.locked.includes(t)||this.emit(this.value.filter(e=>e!==t)):this.emit([...this.value,t]))}dropPick(t){!this.disabled&&!this.locked.includes(t)&&this.emit(this.value.filter(e=>e!==t))}openList(){this._open=!0}closeList(){this._open=!1,this._query=""}updated(t){this._open&&t.has("_cursor")&&this.renderRoot?.querySelector?.("li.cursor")?.scrollIntoView?.({block:"nearest"})}onKey(t){let e=this.rows;if(t.key==="ArrowDown"||t.key==="ArrowUp")this.openList(),this._cursor=Math.max(0,Math.min(e.length-1,this._cursor+(t.key==="ArrowDown"?1:-1))),t.preventDefault();else if(t.key==="Enter"||t.key===" "&&!this._query)this._open&&e[this._cursor]?this.toggle(e[this._cursor].id):this.openList(),t.preventDefault();else if(t.key==="Escape")this._open&&t.stopPropagation(),this.closeList();else if(t.key==="Backspace"&&!this._query){let i=[...this.value].reverse().find(s=>!this.locked.includes(s));i&&this.dropPick(i)}}onFocusOut(t){let e=t.relatedTarget;(!e||!this.renderRoot.contains(e))&&this.closeList()}render(){let t=this._open?this.rows:[],e=this.hiddenCount;return a`<div class="wrap" @focusout=${this.onFocusOut}>
      <div class="box" @click=${()=>this.renderRoot.querySelector("input, .pick")?.focus()}>
        ${this.summary?a`<span class="sum">${this.summary}</span>`:c}
        ${(this.summary?[]:this.value).map(i=>{let s=this.nameOf(i),r=this.locked.includes(i);return a`<span class="chip">${s}${r||this.disabled?c:a`<button type="button" aria-label=${this.removeLabel.replace("{name}",s)} @click=${n=>(n.stopPropagation(),this.dropPick(i))}>×</button>`}</span>`})}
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
              ${t.length?c:a`<li class="empty" role="presentation">${this.emptyText}</li>`}
              ${t.map((i,s)=>{let r=this.value.includes(i.id);return a`<li
                  role="option"
                  aria-selected=${r}
                  class="${s===this._cursor?"cursor":""} ${r?"on":""}"
                  @mousedown=${n=>n.preventDefault()}
                  @click=${()=>this.toggle(i.id)}
                >
                  <span class="tick" aria-hidden="true">${r?"\u2713":""}</span><span>${i.label}</span>${i.note?a`<small>${i.note}</small>`:c}
                </li>`})}
            </ul>
            ${this.secondaryLabel?a`<label class="more"><input type="checkbox" .checked=${this._more} @change=${i=>this._more=i.target.checked} />${this.secondaryLabel}${e?a` <small>(${e})</small>`:c}</label>`:c}
          </div>`:c}
    </div>`}static styles=[y,x`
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
    `]};$("fp3d-multi-select",ct);var ht=class extends _{static properties={value:{attribute:!1},hour12:{type:Boolean},disabled:{type:Boolean},clearable:{type:Boolean},step:{type:Number},label:{attribute:!1},hourLabel:{attribute:!1},minuteLabel:{attribute:!1},periodLabel:{attribute:!1}};constructor(){super(),this.value="",this.hour12=!1,this.disabled=!1,this.clearable=!1,this.step=5,this.label="",this.hourLabel="Hour",this.minuteLabel="Minute",this.periodLabel="AM/PM"}set(t,e){let i=nt(this.value);if(t==="h"&&e==="")return this.send("");let s=i===null?0:Math.floor(i/60),r=i===null?0:i%60,n=s,h=r;t==="m"?h=Number(e):t==="h"?n=this.hour12?Number(e)%12+(s>=12?12:0):Number(e):n=s%12+(e==="pm"?12:0),this.send(ke(n*60+h))}send(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}render(){let t=nt(this.value),e=t===null?null:Math.floor(t/60),i=t===null?null:t%60,s=Math.max(1,Math.round(this.step)||5),r=[...new Set([...Array.from({length:Math.ceil(60/s)},(l,o)=>o*s),...i===null?[]:[i]])].sort((l,o)=>l-o),n=this.hour12?[12,...Array.from({length:11},(l,o)=>o+1)]:Array.from({length:24},(l,o)=>o),h=e===null?"":String(this.hour12?e%12||12:e),p=l=>String(l).padStart(2,"0"),d=e===null;return a`<span class="t" role="group" aria-label=${this.label}>
      <select aria-label=${this.hourLabel} ?disabled=${this.disabled} @change=${l=>this.set("h",l.target.value)}>
        ${d?a`<option value="" selected>${this.clearable?"\u2013":p(0)}</option>`:c}
        ${this.clearable&&!d?a`<option value="">–</option>`:c}
        ${n.map(l=>a`<option value=${l} ?selected=${String(l)===h}>${this.hour12?l:p(l)}</option>`)}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label=${this.minuteLabel} ?disabled=${this.disabled||d&&this.clearable} @change=${l=>this.set("m",l.target.value)}>
        ${r.map(l=>a`<option value=${l} ?selected=${l===i||d&&l===0}>${p(l)}</option>`)}
      </select>
      ${this.hour12?a`<select aria-label=${this.periodLabel} ?disabled=${this.disabled||d&&this.clearable} @change=${l=>this.set("p",l.target.value)}>
            <option value="am" ?selected=${e===null||e<12}>AM</option>
            <option value="pm" ?selected=${e!==null&&e>=12}>PM</option>
          </select>`:c}
    </span>`}static styles=[y,x`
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
    `]};$("fp3d-time-field",ht);var Ve=ve("home-3d-items",()=>"55666c1aaf97");var ut="pack.json",ai=/^(?:README|LICEN[CS]E|COPYING|CHANGELOG)(?:\.(?:md|txt))?$/i;function We(b){let t=b.filter(s=>!s.split("/").some(r=>r.startsWith("."))),e=t.filter(s=>s===ut||s.endsWith(`/${ut}`)).map(s=>s.slice(0,-ut.length).replace(/\/$/,"")),i=new Map(e.sort().map(s=>[s,{root:s,files:new Map,refused:[]}]));for(let s of t){let r=e.filter(p=>p===""||s.startsWith(`${p}/`)).sort((p,d)=>d.length-p.length)[0];if(r===void 0)continue;let n=r?s.slice(r.length+1):s,h=i.get(r);ai.test(n)||(n.toLowerCase().endsWith(".json")?h.files.set(n,s):h.refused.push(n))}return[...i.values()]}var ft=class extends _{static properties={hass:{attribute:!1},canEdit:{attribute:!1},card:{attribute:!1},addLink:{attribute:!1},packs:{attribute:!1},building:{attribute:!1},_packMsg:{state:!0},_itemsError:{state:!0},_kitsError:{state:!0},_open:{state:!0},_undo:{state:!0},_packUrl:{state:!0},_installing:{state:!0},_preview:{state:!0},_picks:{state:!0},_updates:{state:!0},_checking:{state:!0},_updatesMsg:{state:!0}};undoTimer;seasonDatesPart;constructor(){super(),this._packMsg=null,this._itemsError=null,this._kitsError=null,this._packUrl="",this._installing=!1,this._preview=null,this._picks=new Set,this._updates=null,this._checking=!1,this._updatesMsg=null;let t=[];try{t=JSON.parse(localStorage.getItem("home3d.ext.open")??"[]")}catch{}this._open=new Set(t),this._undo=null}toggleOpen(t){let e=new Set(this._open);e.has(t)?e.delete(t):e.add(t),this._open=e;try{localStorage.setItem("home3d.ext.open",JSON.stringify([...e]))}catch{}}summaryBar(t,e){let i=e.reduce((r,n)=>r+n.n,0),s=this._open.has(t);return a`<button class="fp3d-sum" aria-expanded=${s} @click=${()=>this.toggleOpen(t)}>
      <span class="fp3d-sum-bar">
        ${e.filter(r=>r.n>0).map(r=>a`<i class="fp3d-sum-${r.tone}" style="flex:${r.n}"></i>`)}
      </span>
      <span class="fp3d-sum-text">
        ${e.filter(r=>r.n>0||r.tone==="ok").map(r=>a`<b class="fp3d-sum-${r.tone}-text">${r.n}</b> ${r.label}`)}
        ${i?c:a`<span class="fp3d-sub">–</span>`}
      </span>
      <span class="fp3d-sum-caret">${s?"\u25BE":"\u25B8"} ${this.t(s?"ext_hide_list":"ext_show_list")}</span>
    </button>`}updated(t){let e=t.has("hass")&&!this._updates&&!this.updatesLoading&&!this.updatesTried;this.hass&&(e||t.has("packs")||t.has("building"))&&this.loadUpdates();let i=this.card&&this.card!==this.shownCard?this.renderRoot.querySelector(`[data-ext="${CSS.escape(this.card)}"]`):null;i&&(this.shownCard=this.card,i.scrollIntoView?.({block:"center"}),i.classList.add("fp3d-ext-flash"),setTimeout(()=>i.classList.remove("fp3d-ext-flash"),2500))}shownCard=null;updatesLoading=!1;updatesTried=!1;updatesSeq=0;async loadUpdates(){if(!this.hass)return;this.updatesLoading=!0,this.updatesTried=!0;let t=++this.updatesSeq;try{let e=await et(this.hass);t===this.updatesSeq&&(this._updates=e)}catch{t===this.updatesSeq&&(this._updates=null)}finally{t===this.updatesSeq&&(this.updatesLoading=!1)}}async updatesCall(t,e=!1){if(this.hass)try{let i=await t(this.hass);i&&(this._updates=i),e&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._updatesMsg={ok:!1,text:this.packError(i)}}}async checkNow(){if(!(!this.hass||this._checking)){this._checking=!0,this._updatesMsg=null;try{let t=await At(this.hass);this._updates=t;let e=t.packs.filter(i=>i.available).length;this._updatesMsg={ok:!0,text:this.t("upd_checked",{n:t.installed.length+e})},t.installed.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(t){this._updatesMsg={ok:!1,text:this.packError(t)}}finally{this._checking=!1}}}updateItems(t){this.updatesCall(async e=>(await Ct(e,t),et(e)))}time(t){if(t==null)return"\u2013";let e=t instanceof Date?t:new Date(t*1e3);return Gt(e,jt(this.hass),"medium")}renderUpdates(){let t=this._updates;if(!t)return c;let e=this.isEditor,i=t.settings,s=se(t),r=this.hass?.language??"en",n=t.items.filter(p=>!p.pinned),h=ae(i);return a`<section class="fp3d-ext-card fp3d-updates" data-ext="updates">
      <h3>${this.t("upd_title")}</h3>
      <p class="fp3d-sub">${this.t("upd_intro")}</p>
      ${this.summaryBar("updates",[{n:s.updates,label:this.t("upd_sum_updates"),tone:"update"},{n:s.pinned,label:this.t("upd_sum_pinned"),tone:"missing"}])}
      ${this._open.has("updates")?a`${t.items.length?t.items.map(p=>a`<div class="fp3d-pack">
                  <div>
                    <b>${p.name[r.split("-")[0]]??p.name.en??Object.values(p.name)[0]??p.item}</b>
                    <span class="fp3d-sub">${p.release===p.new_release?this.t("upd_item_same",{to:p.new_release,n:p.placed}):this.t("upd_item",{from:p.release,to:p.new_release,n:p.placed})}${p.pinned?` \xB7 ${this.t("upd_pinned")}`:""}</span>
                    ${p.note?a`<span class="fp3d-sub fp3d-upd-note">${p.note}</span>`:c}
                  </div>
                  ${e?a`<button class="fp3d-btn" @click=${()=>this.updateItems([p.type])}>${this.t("upd_update")}</button>`:c}
                </div>`):a`<p class="fp3d-sub">${this.t("upd_none")}</p>`}
          ${e&&n.length>1?a`<button class="fp3d-btn fp3d-primary fp3d-pack-import" @click=${()=>this.updateItems(n.map(p=>p.type))}>${this.t("upd_update_all",{n:n.length})}</button>`:c}`:c}
      <div class="fp3d-upd-when">
        <button
          class="fp3d-link fp3d-ext-setting"
          @click=${()=>this.dispatchEvent(new CustomEvent("open-settings",{detail:{section:"packs",id:"pack_updates.frequency"},bubbles:!0,composed:!0}))}
        >
          ${this.t("upd_frequency")}: ${this.t(`upd_freq_${i.frequency}`)}${i.auto_update?` \xB7 ${this.t("upd_auto")}`:""} · ${this.t("settings")} ›
        </button>
        ${e?a`<button class="fp3d-btn" ?disabled=${this._checking} @click=${()=>this.checkNow()}>${this._checking?this.t("upd_checking"):this.t("upd_check_now")}</button>`:c}
      </div>
      <p class="fp3d-sub">
        ${this.t("upd_last_check",{time:this.time(t.last_check)})}${h?a` · ${this.t("upd_next_check",{time:this.time(h)})}`:c}
        ${t.backoff_until?a` · ${this.t("upd_backoff",{time:this.time(t.backoff_until)})}`:c}
      </p>
      ${this._updatesMsg?a`<p class="fp3d-sub ${this._updatesMsg.ok?"fp3d-notice":"fp3d-pack-error"}">${this._updatesMsg.text}</p>`:c}
    </section>`}renderPackUpdate(t){let e=this._updates?.packs.find(s=>s.id===t.id);if(!e||t.custom)return c;let i=R(t,this.hass?.language??"de");return a`${e.error?a`<span class="fp3d-sub fp3d-pack-error">${this.t("pack_check_error",{detail:e.error})}</span>`:e.available?a`<span class="fp3d-sub fp3d-pack-available">${this.t("pack_available",{release:e.available.release,commit:G(e.available.commit)})}</span>
              ${e.available.note?a`<span class="fp3d-sub fp3d-upd-note">${e.available.note}</span>`:c}
              ${e.held?a`<span class="fp3d-sub fp3d-pack-error">${this.t(`upd_held_${e.held.reason}`,{to:e.held.to??"",items:(e.held.items??[]).join(", ")})}</span>`:c}
              ${this.isEditor&&t.source?.origin?a`<button class="fp3d-btn" ?disabled=${this._installing} @click=${()=>{this.review(e.available?.url??t.source.origin.url)}}>${this.t("pack_review_update")}</button>`:c}`:e.unlisted?a`<span class="fp3d-sub">${this.t("pack_unlisted")}</span>`:e.latest_release!=null?a`<span class="fp3d-sub">${this.t("pack_latest",{release:e.latest_release})}</span>`:c}
      ${this.isEditor?a`<span class="fp3d-pack-tools">
            <label class="fp3d-check">
              <input type="checkbox" .checked=${e.pinned} @change=${s=>{let r=s.target.checked;this.updatesCall(n=>It(n,t.id,r))}} />
              ${this.t("pack_pin")}
            </label>
            ${e.previous_release!=null?a`<button
                  class="fp3d-btn"
                  @click=${async()=>{await this.ask(this.t("pack_rollback_confirm",{name:i,release:e.previous_release}),this.t("ask_ok"))&&this.updatesCall(s=>Ft(s,t.id),!0)}}
                >
                  ${this.t("pack_rollback",{release:e.previous_release})}
                </button>`:c}
          </span>`:c}`}askConfirm=(t,e)=>this.ask(this.t(`pack_confirm_${t}`,{detail:e}),this.t("ask_ok"));ask(t,e,i=!1){return qt(t,{ok:e,cancel:this.t("cancel"),danger:i})}explain=!1;get isEditor(){return this.canEdit??this.hass?.user?.is_admin??!1}t(t,e){return H(this.hass,t,e)}render(){return a`<div class="fp3d-ext ${this.explain?"":"fp3d-ext-short"}">
      <header class="fp3d-ext-head">
        <h2 tabindex="-1">${this.t("ext_title")}</h2>
        <p class="fp3d-sub">${this.t("ext_intro")}</p>
        <div class="fp3d-ext-actions">
          <button class="fp3d-btn fp3d-ext-why" aria-pressed=${this.explain} @click=${()=>(this.explain=!this.explain,this.requestUpdate())}>? ${this.t("hint_help")}</button>
          <a class="fp3d-btn" href=${Dt} target="_blank" rel="noopener">🐞 ${this.t("help_issue")}</a>
        </div>
      </header>
      ${this.addLink&&this.isEditor?this.renderAdder(this.addLink):c} ${this.renderFun()} ${this.renderModules()} ${this.renderItems()} ${this.renderKits()} ${this.renderUpdates()} ${this.renderPacks()} ${this.renderLanguages()}
    </div>`}renderAdder(t){return U(Le),a`<section class="fp3d-ext-card fp3d-ext-add" data-ext="add">
      <fp3d-pack-adder
        .hass=${this.hass}
        .link=${t}
        @adder-close=${()=>this.renderRoot.querySelector("h2")?.focus()}
      ></fp3d-pack-adder>
    </section>`}editBuilding(t){if(!this.building)return;let e=structuredClone(this.building);t(e),this.dispatchEvent(new CustomEvent("building-edit",{detail:e,bubbles:!0,composed:!0}))}renderFun(){let t=wt.filter(p=>Et(p));if(!t.length)return c;let e=this.building?.settings.pets??null,i=e?.list??[],s=e?.on!==!1,r=(this.building?.floors??[]).filter(p=>p.rooms.length).sort((p,d)=>p.elevation-d.elevation),n=p=>this.editBuilding(d=>{let l={...d.settings.pets,on:d.settings.pets?.on!==!1,list:[...d.settings.pets?.list??[]]};p(l),d.settings.pets=l}),h=(p,d)=>n(l=>l.list=l.list.map(o=>o.id===p?{...o,...d}:o));return a`<section class="fp3d-ext-card" data-ext="fun">
      <h3>🎈 ${this.t("fun_title")}</h3>
      <p class="fp3d-sub">${this.t("fun_intro")}</p>
      ${this.isEditor&&this.building?this.funSwitch(this.building.settings.easter_eggs!==!1,this.t("st_easter_eggs"),p=>this.editBuilding(d=>d.settings.easter_eggs=p)):c}
      ${t.map(p=>p==="fun_seasons"?this.renderSeasons():a`<div class="fp3d-ext-feature fp3d-ext-on" data-ext="pets">
              <b>${this.t("fun_name_pets")}</b>
              <span class="fp3d-sub">${this.t("fun_feature_pets")}</span>
              ${this.isEditor&&this.building?a`${this.funSwitch(s,this.t("pets_show"),d=>n(l=>l.on=d))}
                    ${this.funSwitch(e?.roam!==!1,this.t("pets_roam"),d=>n(l=>l.roam=d))}
                    <span class="fp3d-sub">${this.t("pets_roam_hint")}</span>
                    ${i.map(d=>a`<div class="fp3d-pet-row">
                        <select
                          aria-label=${this.t("pet_kind")}
                          @change=${l=>{let o=l.target.value,g=O[o];h(d.id,{kind:o,fur:g.includes(d.fur)?d.fur:g[0],breed:o==="dog"?d.breed??"labrador":null})}}
                        >
                          ${["cat","dog","rabbit"].map(l=>a`<option value=${l} ?selected=${d.kind===l}>${this.t(`pet_kind_${l}`)}</option>`)}
                        </select>
                        ${d.kind==="dog"?a`<select aria-label=${this.t("pet_breed")} @change=${l=>h(d.id,{breed:l.target.value})}>
                              ${yt.map(l=>a`<option value=${l} ?selected=${(d.breed??"labrador")===l}>${this.t(`pet_breed_${l}`)}</option>`)}
                            </select>`:c}
                        <input type="text" maxlength="30" .value=${d.name} placeholder=${this.t("pet_name")} aria-label=${this.t("pet_name")} @change=${l=>h(d.id,{name:l.target.value.trim()})} />
                        <select aria-label=${this.t("pet_fur")} @change=${l=>h(d.id,{fur:l.target.value})}>
                          ${O[d.kind].map(l=>a`<option value=${l} ?selected=${d.fur===l}>${this.t(`pet_fur_${l}`)}</option>`)}
                        </select>
                        <select title=${this.t("pet_eyes")} aria-label=${this.t("pet_eyes")} @change=${l=>h(d.id,{eyes:l.target.value})}>
                          ${_t.map(l=>a`<option value=${l} ?selected=${(d.eyes??"dark")===l}>${this.t(`pet_eyes_${l}`)}</option>`)}
                        </select>
                        ${r.length>1?a`<select title=${this.t("pet_floor")} aria-label=${this.t("pet_floor")} @change=${l=>h(d.id,{floor_id:l.target.value||null})}>
                              ${r.map((l,o)=>a`<option value=${o===0?"":l.id} ?selected=${(d.floor_id??r[0].id)===l.id}>🏠 ${l.name}</option>`)}
                            </select>`:c}
                        <select
                          title=${this.t("pet_mode")}
                          aria-label=${this.t("pet_mode")}
                          @change=${l=>{let o=l.target.value==="static",g=this.building;n(f=>f.list=f.list.map(k=>k.id===d.id?Vt(k,o,Wt(g,k)):k))}}
                        >
                          <option value="roaming" ?selected=${!q(d)}>${this.t("pet_roaming")}</option>
                          <option value="static" ?selected=${q(d)}>${this.t("pet_static")}</option>
                        </select>
                        ${q(d)?a`<select title=${this.t("pet_pose")} aria-label=${this.t("pet_pose")} @change=${l=>h(d.id,it(d,{pose:l.target.value}))}>
                                ${xt.map(l=>a`<option value=${l} ?selected=${(N(d)[0]?.pose??"sit")===l}>${this.t(`pet_pose_${l}`)}</option>`)}
                              </select>
                              <select
                                title=${this.t("pet_turn")}
                                aria-label=${this.t("pet_turn")}
                                @change=${l=>{let o=l.target.value;h(d.id,it(d,{rotation:o===""?null:Number(o)}))}}
                              >
                                <option value="" ?selected=${N(d)[0]?.rotation==null}>${this.t("pet_turn_auto")}</option>
                                ${[0,45,90,135,180,225,270,315].map(l=>a`<option value=${l} ?selected=${N(d)[0]?.rotation===l}>${l}°</option>`)}
                              </select>
                              <span class="fp3d-sub">${this.t("pet_static_hint")}</span>`:c}
                        <button class="fp3d-btn" title=${this.t("delete")} @click=${()=>n(l=>l.list=l.list.filter(o=>o.id!==d.id))}>✕</button>
                      </div>`)}
                    ${i.length<8?a`<button class="fp3d-btn" @click=${()=>n(d=>d.list.push({id:`pet_${Date.now().toString(36)}`,kind:"cat",name:"",fur:O.cat[d.list.length%O.cat.length]}))}>+ ${this.t("pet_add")}</button>`:c}`:c}
            </div>`)}
    </section>`}funSwitch(t,e,i,s=!1){return a`<div class="fp3d-ext-season"><span>${e}</span><button type="button" class="fp3d-ext-sw" role="switch" aria-checked=${t} aria-label=${e} ?disabled=${s} @click=${()=>i(!t)}></button></div>`}renderSeasons(){let t=this.seasonDatesPart;return t||import("./home-3d-editor-season-dates-2PKMFUPY.js").then(e=>(this.seasonDatesPart=e,this.requestUpdate())),t?.seasonsCard({building:this.building,editor:this.isEditor&&!!this.building,lang:this.hass?.language,h12:Bt(this.hass?.locale,this.hass?.language),open:this._open,undo:this._undo,setUndo:e=>{clearTimeout(this.undoTimer),this._undo=e,e&&(this.undoTimer=setTimeout(()=>this._undo=null,8e3))},t:(e,i)=>this.t(e,i),toggle:e=>this.toggleOpen(e),funSwitch:(e,i,s,r)=>this.funSwitch(e,i,s,r),edit:e=>this.editBuilding(e)})}renderModules(){let t=this.hass,e=t&&this.building?Lt():[];return!t||!e.length?c:e.map(i=>{let s=$t().find(p=>p.id===i),r=s?R(s,t.language??"en").replace(/^(Modul|Module):\s*/i,""):i,n=`mod:${i}`,h=this._open.has(n);return a`<section class="fp3d-ext-card fp3d-ext-module" id=${`ext-${i}`} data-ext="modules">
        <h3>${r}</h3>
        <button class="fp3d-link fp3d-ext-setting" aria-expanded=${h} @click=${()=>this.toggleOpen(n)}>${this.t("ext_module_settings")} ${h?"\u25B4":"\u25BE"}</button>
        ${h?a`<fp3d-editor
              class="fp3d-ext-fields"
              .topic=${`module:${i}`}
              .hass=${t}
              .building=${this.building}
              .canEdit=${this.canEdit}
              .packs=${this.packs}
              .narrow=${!0}
              @building-changed=${p=>{p.stopPropagation(),this.dispatchEvent(new CustomEvent("building-edit",{detail:p.detail.building,bubbles:!0,composed:!0}))}}
            ></fp3d-editor>`:c}
      </section>`})}renderItems(){if(!this.isEditor)return c;let t=C(this.packs).length;return a`<section class="fp3d-ext-card" data-ext="items">
      <h3>${this.t("own_items_title")}</h3>
      <p class="fp3d-sub">${this.t("own_items_hint",{n:t})}</p>
      <button class="fp3d-btn fp3d-primary fp3d-pack-import" @click=${()=>this.openItemEditor()}>${this.t("own_items_open")}</button>
      ${this._itemsError?a`<p class="fp3d-sub fp3d-pack-error">${this._itemsError}</p>`:c}
    </section>`}renderKits(){if(!this.isEditor)return c;let t=C(this.packs).filter(e=>e.kit).length;return a`<section class="fp3d-ext-card" data-ext="kits" id="ext-kits">
      <h3>${this.t("kit_title")}</h3>
      <p class="fp3d-sub">${this.t("kit_ext_hint",{n:t})}</p>
      <div class="fp3d-ext-kits">
        ${Jt.map(e=>a`<button class="fp3d-btn fp3d-primary" @click=${()=>this.openKits(e.id)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
        ${t?a`<button class="fp3d-btn" @click=${()=>this.openKits(null)}>${this.t("kit_open_list")}</button>`:c}
      </div>
      ${this._kitsError?a`<p class="fp3d-sub fp3d-pack-error">${this._kitsError}</p>`:c}
    </section>`}async openKits(t){let e=this.hass;if(e)try{(await $e()).openKitEditor({hass:e,hassSource:()=>this.hass,t:(s,r)=>H(this.hass,s,r),items:C(this.packs),building:this.building??null,floorId:_e(this.building?.floors??[],t),changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),...t?{kit:t}:{},from:this,place:(s,r)=>{Ht(e,s.map(n=>n.type)),this.editBuilding(n=>{let h=n.floors.find(p=>p.id===r)??n.floors[0];h&&xe(h,s)})}}),this._kitsError=null}catch(i){this._kitsError=String(i?.message??i)}}async openItemEditor(){let t=this.hass;if(t)try{(await Ve()).openItemEditor({hass:t,hassSource:()=>this.hass,t:(i,s)=>H(this.hass,i,s),items:C(this.packs),kinds:L,rooms:D,roles:Xt,changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),from:this}),this._itemsError=null}catch(e){this._itemsError=String(e?.message??e)}}renderPacks(){let t=(this.packs??[]).filter(s=>!s.custom&&s.kind!=="language"),e=t.reduce((s,r)=>s+r.items.length,0),i=s=>this.isEditor&&!s.bundled;return this._open.has("packs")&&t.some(i)&&U(Me),a`<section class="fp3d-ext-card" data-ext="packs">
      <h3>${this.t("packs")}</h3>
      ${this.summaryBar("packs",[{n:t.length,label:this.t("ext_sum_packs",{items:e}),tone:"ok"}])}
      ${(this._open.has("packs")?t:[]).map(s=>a`<div class="fp3d-pack">
          <div>
            <b>${R(s,this.hass?.language??"de")}</b>
            <span class="fp3d-sub">${this.t(s.total?"pack_by_some":"pack_by",{publisher:s.publisher,n:s.items.length,total:s.total??0})}</span>
            ${s.licence||s.release&&s.release>1?a`<span class="fp3d-sub">${[s.licence?this.t("pack_licence",{licence:s.licence}):"",s.release&&s.release>1?`v${s.release}`:""].filter(Boolean).join(" \xB7 ")}</span>`:c}
            ${this.renderOrigin(s)} ${this.renderPackUpdate(s)}
          </div>
          ${s.bundled?a`<span class="fp3d-sub">${this.t("pack_bundled")}</span>`:a`<button class="fp3d-btn fp3d-danger" @click=${()=>this.deletePack(s)}>${this.t("pack_remove")}</button>`}
          ${i(s)?a`<fp3d-pack-choice .hass=${this.hass} .pack=${s} @pack-remove=${()=>{this.deletePack(s)}}></fp3d-pack-choice>`:c}
        </div>`)}

      <label class="fp3d-btn fp3d-pack-import">
        ${this.t("pack_import")}
        <input type="file" accept=".fp3dpack,.json,application/json" multiple hidden @change=${s=>this.importPackFile(s)} />
      </label>
      <label class="fp3d-btn fp3d-pack-import">
        ${this.t("pack_import_folder")}
        <input type="file" webkitdirectory multiple hidden @change=${s=>this.importPackFolder(s)} />
      </label>
      ${this.isEditor?a`<form class="fp3d-pack-url" @submit=${s=>this.installFromUrl(s)}>
            <input
              type="url"
              inputmode="url"
              .value=${this._packUrl}
              placeholder="https://github.com/owner/repo/tree/main/publisher.pack"
              aria-label=${this.t("pack_install_url")}
              ?disabled=${this._installing}
              @input=${s=>this._packUrl=s.target.value}
            />
            <button class="fp3d-btn" type="submit" ?disabled=${this._installing||!this._packUrl.trim()}>
              ${this._installing?this.t("pack_installing"):this.t("pack_install_url")}
            </button>
          </form>`:c}
      ${this.renderPreview()}
      ${this._packMsg?a`<p class="fp3d-sub ${this._packMsg.ok?"fp3d-notice":"fp3d-pack-error"}">${this._packMsg.text}</p>`:c}
      <p class="fp3d-sub">${this.t("packs_hint")}</p>
    </section>`}renderLanguages(){let t=(this.packs??[]).filter(i=>i.kind==="language"),e=tt(this.hass?.language);return a`<section class="fp3d-ext-card" data-ext="languages">
      <h3>${this.t("languages")}</h3>
      ${t.length?c:a`<p class="fp3d-sub">${this.t("lang_pack_none")}</p>`}
      ${t.map(i=>a`<div class="fp3d-pack">
          <div>
            <b lang=${i.language??c}>${i.name}</b>
            <span class="fp3d-sub">${this.t("lang_pack_texts",{language:i.language??"?",n:i.texts??0,publisher:i.publisher})}${i.language===e?` \xB7 ${this.t("lang_pack_shown")}`:""}</span>
            ${i.licence||i.release&&i.release>1?a`<span class="fp3d-sub">${[i.licence?this.t("pack_licence",{licence:i.licence}):"",i.release&&i.release>1?`v${i.release}`:""].filter(Boolean).join(" \xB7 ")}</span>`:c}
            ${this.renderOrigin(i)} ${this.renderPackUpdate(i)}
          </div>
          ${i.bundled?a`<span class="fp3d-sub">${this.t("pack_bundled")}</span>`:this.isEditor?a`<button class="fp3d-btn fp3d-danger" @click=${()=>this.deletePack(i)}>${this.t("pack_remove")}</button>`:c}
        </div>`)}
      <p class="fp3d-sub">${this.t("languages_hint")}</p>
    </section>`}importedText(t){if(t.kind==="language"){let e=this.t("lang_pack_imported",{name:t.name,language:t.language??"?",n:t.texts??0});return t.placeholders?.length?`${e} \xB7 ${this.t("pp_warn_placeholders",re(t.placeholders))}`:e}return this.t("pack_imported",{name:t.name,publisher:t.publisher,n:t.items})}async languageChanged(t){this.hass&&t&&t===tt(this.hass.language)&&await St(this.hass.language,this.hass,!0)}renderOrigin(t){let e=vt(t);return e?a`<span class="fp3d-sub">${this.t("pack_from")} <a href=${e.url} target="_blank" rel="noreferrer noopener">${e.label}</a></span>`:c}async installFromUrl(t){t.preventDefault();let e=this._packUrl.trim();!e||!this.hass||await this.review(e)}async review(t){if(!(!this.hass||this._installing)){this._installing=!0,this._packMsg=null,this._preview=null;try{this._preview=await Ot(this.hass,t),this._picks=Ee(this._preview)}catch(e){e?.code==="unknown_command"?(this._installing=!1,await this.install(t)):this._packMsg={ok:!1,text:this.packError(e)}}finally{this._installing=!1}}}async install(t,e){if(this.hass){this._installing=!0;try{let i=this.hass,s=this._preview?Se(this._preview,this._picks):void 0,r=await j(n=>Rt(i,t,n,e,void 0,s),this.askConfirm);if(!r)return;this._preview=null,this._packUrl="",this._packMsg={ok:!0,text:this.importedText(r)},await this.languageChanged(r.language),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._preview=null,this._packMsg={ok:!1,text:this.packError(i)}}finally{this._installing=!1}}}renderPreview(){let t=this._preview;if(!t)return c;let e=this.hass?.language??"de",i=t.installed!==null,s=t.changes,r=t.pack.kind==="language",n=we(t);n.length&&U(Pe);let h=(p,d)=>d.length?a`<li><b>${this.t(p,{n:d.length})}</b>: ${d.slice(0,12).map(l=>le(l,e)).join(", ")}${d.length>12?" \u2026":""}</li>`:c;return a`<div class="fp3d-preview" role="group" aria-label=${this.t("pp_title")}>
      <b>${i?this.t("pp_update",{name:t.pack.name,from:t.installed.release,to:t.pack.release}):this.t("pp_install",{name:t.pack.name,release:t.pack.release})}</b>
      ${t.pack.note?a`<span class="fp3d-sub fp3d-upd-note">${t.pack.note}</span>`:c}
      <span class="fp3d-sub">${r?this.t("lang_pack_texts",{language:t.pack.language??"?",n:t.pack.texts??0,publisher:t.pack.publisher}):this.t("pack_by",{publisher:t.pack.publisher,n:t.pack.items})} · ${this.t("pack_licence",{licence:t.pack.licence})}</span>
      <span class="fp3d-sub">
        ${this.t("pp_from")}
        <a href=${t.origin.url} target="_blank" rel="noreferrer noopener">${t.origin.owner}/${t.origin.repo}${t.origin.folder?`/${t.origin.folder}`:""} @ ${t.origin.ref}</a>
        · ${this.t("pp_commit")} <code>${G(t.origin.commit)}</code>${t.installed?.commit?a` (${this.t("pp_now")} <code>${G(t.installed.commit)}</code>)`:c}
      </span>
      ${t.warnings.map(p=>a`<span class="fp3d-sub fp3d-pack-error">${this.t(`pp_warn_${p}`,ne(t))}</span>`)}
      ${oe(t)?a`<span class="fp3d-sub">${i?this.t(r?"pp_nothing_texts":"pp_nothing"):this.t("pp_empty")}</span>`:a`<ul>
            ${h("pp_added",n.length?[]:s.added)} ${h("pp_changed",s.changed)} ${h("pp_removed",s.removed)}
          </ul>
          <span class="fp3d-sub">${this.t(r?"pp_unchanged_texts":"pp_unchanged",{n:s.unchanged})}</span>`}
      ${n.length?a`<fp3d-item-ticks fold .hass=${this.hass} .items=${n} .picks=${this._picks} ?disabled=${this._installing} @picked=${p=>this._picks=p.detail.picks}></fp3d-item-ticks>`:c}
      ${i&&!r&&(s.changed.length||s.removed.length)?a`<span class="fp3d-sub">${this.t("pp_placed_hint")}</span>`:c}
      <span class="fp3d-pack-tools">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._installing||!i&&n.length>0&&!this._picks.size} @click=${()=>{this.install(t.origin.url,t.origin.commit)}}>
          ${i?this.t("pp_do_update"):this.t("pp_do_install")}
        </button>
        <button class="fp3d-btn" ?disabled=${this._installing} @click=${()=>this._preview=null}>${this.t("cancel")}</button>
      </span>
    </div>`}async importPackFile(t){let e=t.target,i=[...e.files??[]];if(e.value="",!i.length||!this.hass)return;let s=[],r=[];for(let h of i)try{let p=this.hass,d=await h.text(),l=await j(o=>Mt(p,d,o),this.askConfirm);if(!l)continue;s.push(this.importedText(l))}catch(p){r.push(`${h.name}: ${this.packError(p)}`)}s.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}));let n=i.length>1?[this.t("packs_imported_n",{n:s.length,total:i.length})]:[];this._packMsg={ok:r.length===0,text:[...n,...s,...r].join(" \xB7 ")}}async importPackFolder(t){let e=t.target,i=[...e.files??[]];if(e.value="",!i.length||!this.hass)return;let s=new Map(i.map(d=>[d.webkitRelativePath||d.name,d])),r=We([...s.keys()]);if(!r.length){this._packMsg={ok:!1,text:this.t("pack_error_no_pack")};return}let n=[],h=[];for(let d of r){let l=d.root||i[0].webkitRelativePath.split("/")[0]||"pack";if(d.refused.length){h.push(`${l}: ${this.t("pack_error_not_data",{detail:d.refused.join(", ")})}`);continue}try{let o={};for(let[k,m]of d.files)o[k]=await s.get(m).text();let g=this.hass,f=await j(k=>Tt(g,o,k),this.askConfirm);if(!f)continue;n.push(this.importedText(f)),await this.languageChanged(f.language)}catch(o){h.push(`${l}: ${this.packError(o)}`)}}n.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}));let p=r.length>1?[this.t("packs_imported_n",{n:n.length,total:r.length})]:[];this._packMsg={ok:h.length===0,text:[...p,...n,...h].join(" \xB7 ")}}packError(t){return ye(this.hass,t)}async deletePack(t){if(!(!this.hass||!await this.ask(this.t("pack_remove_confirm",{name:R(t,this.hass?.language??"de")}),this.t("delete"),!0))){try{await zt(this.hass,t.id)}catch(e){this._packMsg={ok:!1,text:this.t("pack_remove_failed",{error:Pt(e)})};return}this._packMsg=null,await this.languageChanged(t.language),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}}static styles=[y,z,x`
      .fp3d-preview,
      .fp3d-sum {
        display: grid;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--fp3d-line, rgba(120, 190, 255, 0.22));
        background: rgba(4, 8, 18, 0.35);
      }
      .fp3d-sum {
        width: 100%;
        margin: 4px 0 8px;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .fp3d-sum-bar {
        display: flex;
        gap: 2px;
        height: 8px;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(120, 190, 255, 0.12);
      }
      .fp3d-sum-bar i {
        display: block;
      }
      .fp3d-sum-ok {
        background: #34d399;
      }
      .fp3d-sum-update {
        background: #fbbf24;
      }
      .fp3d-sum-missing {
        background: #60a5fa;
      }
      .fp3d-sum-text {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
        font-size: 0.92em;
      }
      .fp3d-sum-ok-text {
        color: #34d399;
      }
      .fp3d-sum-update-text {
        color: #fbbf24;
      }
      .fp3d-sum-missing-text {
        color: #60a5fa;
      }
      .fp3d-preview ul {
        margin: 0;
        padding-left: 18px;
      }
      .fp3d-preview code {
        font-family: ui-monospace, monospace;
      }
      .fp3d-sum-caret {
        color: var(--fp3d-muted, #8ea3c4);
        font-size: 0.85em;
      }
      :host {
        display: block;
        overflow: auto;
      }
      .fp3d-ext {
        max-width: 920px;
        margin: 0 auto;
        padding: 20px 16px 40px;
        display: grid;
        gap: 16px;
      }
      .fp3d-ext-head {
        display: grid;
        gap: 8px;
        justify-items: start;
      }
      .fp3d-ext-head a {
        text-decoration: none;
      }
      .fp3d-ext-actions,
      .fp3d-ext-links {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
      }
      .fp3d-ext-card {
        padding: 14px 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 14px;
        background: var(--fp3d-chrome);
      }
      /* headings and body copy in light, neutral tones: blue on navy read poorly (#88) */
      .fp3d-ext-card h3 {
        margin: 0 0 8px;
        font-size: 13px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--fp3d-text);
      }
      .fp3d-ext-fields {
        display: block;
        height: auto;
      }
      .fp3d-ext-flash {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 3px;
      }
      .fp3d-ext-dates {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        margin: -6px 0 6px;
      }
      .fp3d-ext-dates-edit {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        flex-basis: 100%;
      }
      /* one rule: a grid of labelled fields (the shared field look), Remove at the end (#343) */
      .fp3d-ext-rule {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 10px 12px;
        align-items: end;
        flex-basis: 100%;
        padding: 10px 0;
        border-top: 1px solid var(--fp3d-line);
      }
      .fp3d-ext-rule .fp3d-field input,
      .fp3d-ext-rule .fp3d-field select {
        width: 100%;
        box-sizing: border-box;
      }
      .fp3d-ext-rule-remove {
        justify-self: start;
      }
      .fp3d-ext-upcoming {
        flex-basis: 100%;
      }
      .fp3d-ext-upcoming ul {
        margin: 4px 0;
        padding-left: 18px;
      }
      .fp3d-ext-undo {
        margin: 6px 0;
        padding: 6px 10px;
        border-radius: 6px;
        background: var(--fp3d-surface-2, rgba(128, 128, 128, 0.15));
      }
      .fp3d-ext-sub {
        margin: 0 0 8px 12px;
        padding-left: 10px;
        border-left: 2px solid var(--fp3d-line);
      }
      .fp3d-ext-season {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 44px;
      }
      .fp3d-ext-sw {
        position: relative;
        flex: none;
        width: 46px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: var(--fp3d-line);
        cursor: pointer;
      }
      .fp3d-ext-sw::after {
        content: "";
        position: absolute;
        top: 4px;
        left: 4px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--fp3d-muted);
        transition: transform 0.15s;
      }
      .fp3d-ext-sw[aria-checked="true"] {
        background: var(--fp3d-primary);
      }
      .fp3d-ext-sw[aria-checked="true"]::after {
        transform: translateX(18px);
        background: var(--fp3d-primary-text);
      }
      .fp3d-ext-sw:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .fp3d-ext-setting {
        justify-self: start;
        min-height: 36px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        cursor: pointer;
        text-align: left;
      }
      .fp3d-pet-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        margin-top: 6px;
      }
      .fp3d-pet-row input[type="text"],
      .fp3d-pet-row select,
      .fp3d-upd-when select,
      .fp3d-upd-when input,
      .fp3d-ext-season select {
        padding: 6px 10px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line, rgba(120, 190, 255, 0.25));
        background: rgba(4, 8, 18, 0.6);
        color: inherit;
        font: inherit;
      }
      .fp3d-pet-row input[type="text"] {
        flex: 1;
        min-width: 110px;
      }
      .fp3d-ext-feature {
        display: grid;
        gap: 6px;
        align-content: start;
        padding: 12px;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
      }
      .fp3d-ext-state,
      .fp3d-ext-link {
        color: var(--fp3d-accent);
        font-weight: 600;
        font-size: 13px;
      }
      /* the panel's header names the page; the heading stays for screen readers and the focus */
      .fp3d-ext-head h2 {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .fp3d-ext-short :is(p.fp3d-sub, [data-ext="fun"] .fp3d-sub):not(.fp3d-notice, .fp3d-pack-error) {
        display: none;
      }
      .fp3d-ext-why[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      .fp3d-sub {
        color: var(--fp3d-muted);
        font-size: 13px;
        line-height: 1.45;
      }
      .fp3d-notice {
        color: var(--fp3d-accent);
      }
      .fp3d-pack {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid var(--fp3d-line);
      }
      .fp3d-pack div {
        display: grid;
        gap: 2px;
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .fp3d-pack fp3d-pack-choice {
        flex: 1 0 100%;
      }
      .fp3d-pack-tools,
      .fp3d-upd-when {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
        align-items: center;
      }
      .fp3d-upd-when {
        margin: 8px 0;
      }
      .fp3d-upd-when label {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .fp3d-pack-url {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }
      .fp3d-pack-url input {
        flex: 1;
        min-width: 0;
      }
      .fp3d-pack-import {
        display: block;
        margin-top: 10px;
        text-align: center;
        cursor: pointer;
      }
      .fp3d-pack-error {
        color: var(--fp3d-danger);
      }
    `]};$("fp3d-extensions",ft);
