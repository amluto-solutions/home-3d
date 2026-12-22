import{a as xe}from"./home-3d-editor-chunk-P5DW3IUS.js";import{A as G,B as oe,D as de,E as V,F as pe,G as ce,I as he,M as ue,N as fe,Q as rt,R as ge,S as ke,T as ve,U as $e,a as _t,c as yt,l as Et,p as qt,t as Xt,z as at}from"./home-3d-editor-chunk-I5JH6C43.js";import{c as Kt,s as _e}from"./home-3d-editor-chunk-AAIAU2D5.js";import{a as B,d as te,e as ee,f as ie,g as se,h as ae,i as j,j as re,k as ne}from"./home-3d-editor-chunk-ACHKLHET.js";import{a as me}from"./home-3d-editor-chunk-KJ4X75MA.js";import{a as ft,b as bt,c as gt,d as zt,g as L,h as y,i as Ht,j as At,k as K,n as Ut}from"./home-3d-editor-chunk-IEVOVDIR.js";import{j as Lt,k as Pt,l as Mt,n as Tt,o as tt,q as Ot,r as Rt,s as Ct,t as Ft,u as It}from"./home-3d-editor-chunk-GMD7IIM4.js";import{a as U,b as q,c as Gt,d as et,e as Vt}from"./home-3d-editor-chunk-TGCLCCRU.js";import"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-N7SYZFWF.js";import{a as Bt,c as jt}from"./home-3d-editor-chunk-6EB6V4QR.js";import{a as le}from"./home-3d-editor-chunk-IA3SIIPF.js";import{a as Wt,d as C,i as E,j as N,m as Jt,o as Qt,p as Yt,q as Zt,r as it,s as D,t as F,u as st,v as be}from"./home-3d-editor-chunk-ROHMFB5N.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{b as Z,d as wt,e as A}from"./home-3d-editor-chunk-7SUDUCO3.js";import{b as Nt}from"./home-3d-editor-chunk-YSUHLGFR.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import{a as Dt}from"./home-3d-editor-chunk-UZNVA3O4.js";import{b as St}from"./home-3d-editor-chunk-A74QUOUQ.js";import{F as O,R as vt,T as R,U as $t,V as xt,a as mt,g as kt}from"./home-3d-editor-chunk-GCET43FY.js";import{f as _,g as H}from"./home-3d-editor-chunk-EJAOI7SH.js";import{a as v}from"./home-3d-editor-chunk-TAAEQO2A.js";import{b as $,c as a,e as ut,f as p,h as x}from"./home-3d-editor-chunk-GGWVF3HT.js";var ye=(b,t,e)=>{let i=new Map;for(let s=t;s<=e;s++)i.set(b[s],s);return i},we=bt(class extends gt{constructor(b){if(super(b),b.type!==ft.CHILD)throw Error("repeat() can only be used in text expressions")}dt(b,t,e){let i;e===void 0?e=t:t!==void 0&&(i=t);let s=[],r=[],o=0;for(let c of b)s[o]=i?i(c,o):o,r[o]=e(c,o),o++;return{values:r,keys:s}}render(b,t,e){return this.dt(b,t,e).values}update(b,[t,e,i]){let s=At(b),{values:r,keys:o}=this.dt(t,e,i);if(!Array.isArray(s))return this.ut=o,r;let c=this.ut??=[],l=[],h,d,n=0,f=s.length-1,g=0,m=r.length-1;for(;n<=f&&g<=m;)if(s[n]===null)n++;else if(s[f]===null)f--;else if(c[n]===o[g])l[g]=y(s[n],r[g]),n++,g++;else if(c[f]===o[m])l[m]=y(s[f],r[m]),f--,m--;else if(c[n]===o[m])l[m]=y(s[n],r[m]),L(b,l[m+1],s[n]),n++,m--;else if(c[f]===o[g])l[g]=y(s[f],r[g]),L(b,s[n],s[f]),f--,g++;else if(h===void 0&&(h=ye(o,g,m),d=ye(c,n,f)),h.has(c[n]))if(h.has(c[f])){let k=d.get(o[g]),M=k!==void 0?s[k]:null;if(M===null){let T=L(b,s[n]);y(T,r[g]),l[g]=T}else l[g]=y(M,r[g]),L(b,s[n],M),s[k]=null;g++}else K(s[f]),f--;else K(s[n]),n++;for(;g<=m;){let k=L(b,l[m+1]);y(k,r[g]),l[g++]=k}for(;n<=f;){let k=s[n++];k!==null&&K(k)}return this.ut=o,Ht(b,l),ut}});var De={packs:[],count:0};function Ee(b,t,e){let i=b.map(s=>({id:s.id,name:s.name,publisher:"",items:s.items.map(r=>({...r,size:[0,0,0]}))}));return Jt({packs:i,basics:[],language:t,basicName:String,basicNameEn:String,kindName:e,size:()=>[0,0,0]}).filter(s=>!s.mirror)}function Be(b,t,e){let i=Zt(e,!0),s=c=>c&&i?.(c)||0,r=Math.max(s(b[0]),s(t[0])),o=c=>c>4.75&&c<5.5;return r<3.8?b:b.filter(c=>s(c)>=3.8&&!(r>5.5&&o(s(c))))}function Se(b,t,e,i=[]){if(!b.length||!t.query.trim()||Qt(t.query)||t.electric||t.light||t.outdoor||t.live||t.pack)return De;let s=e.size?b.filter(c=>!e.has(c.pack)):b,r=new Map;for(let c of Be(D(s,{...t,room:null}).hits,i,t.query)){let l=r.get(c.pack);l?l.push(c):r.set(c.pack,[c])}let o=[...r].map(([c,l])=>{let h=new Map(l.map((n,f)=>[n.key,f])),d=E.flatMap(n=>F(l,n)).sort((n,f)=>h.get(n.entries[0].key)-h.get(f.entries[0].key));return{id:c,name:l[0].packLabel??c,names:[...new Set(d.map(n=>n.label))]}});return o.sort((c,l)=>l.names.length-c.names.length),{packs:o,count:o.reduce((c,l)=>c+l.names.length,0)}}var je=10,Le=24,Pe=4,Ge=96,Me="home3d.lib.open",Te="home3d.lib.fav",Oe="home3d.lib.recent",Re="home3d.lib.recent.shut",Ce="home3d.lib.shut",Fe="home3d.lib.filters",Ie=new Set(["fav","other-rooms"]),Ve=["mine","sofa","lamp"],w=b=>`${b.type}|${b.packRelease}`;function I(b,t){try{let e=localStorage.getItem(b);return e?JSON.parse(e):t}catch{return t}}function P(b,t){try{localStorage.setItem(b,JSON.stringify(t))}catch{}}var We=30;function Xe(b,t,e){let i=0,s=0;return[b,...t.filter(r=>r!==b)].filter(r=>r===b||e.has(r)?++i<=je:++s<=We)}function ze(b){let t=I(b,[]);return Array.isArray(t)?t.filter(e=>typeof e=="string"):[]}var nt=class extends x{static properties={entries:{attribute:!1},language:{attribute:!1},roomHint:{attribute:!1},admin:{type:Boolean},lite:{type:Boolean},t:{attribute:!1},thumb:{attribute:!1},updates:{attribute:!1},kits:{attribute:!1},names:{attribute:!1,hasChanged:()=>!1},start:{attribute:!1},_away:{state:!0},_query:{state:!0},_room:{state:!0},_electric:{state:!0},_light:{state:!0},_outdoor:{state:!0},_live:{state:!0},_pack:{state:!0},_open:{state:!0},_shut:{state:!0},_searchShut:{state:!0},_fav:{state:!0},_recent:{state:!0},_recentShut:{state:!0},_thumbs:{state:!0},_shown:{state:!0},_limits:{state:!0},_filtersOpen:{state:!0},_status:{state:!0}};installed=new Set;awayFor=null;defaultOpen=new Set;resultText="";filterKey="";announcedKey=null;statusTimer;roomTouched=!1;observer=null;observed=new WeakSet;wanted=new Set;drawing=0;warmTimer;queue=[];constructor(){super(),this.entries=[],this.language="en",this.roomHint=null,this.admin=!0,this.lite=(navigator.hardwareConcurrency??4)<=2||(navigator.deviceMemory??4)<=2,this.t=e=>e,this.thumb=null,this.updates=new Set,this.kits=null,this.names=null,this.start=null,this._away=[],this._query="",this._room=null,this._electric=!1,this._light=!1,this._outdoor=!1,this._live=!1,this._pack=null;let t=I(Me,null);this._open=Array.isArray(t)?new Set(t):null,this._shut=new Set(I(Ce,[])),this._searchShut=new Set,this._fav=ze(Te),this._recent=ze(Oe),this._recentShut=I(Re,!1)===!0,this._thumbs=new Map,this._shown=new Map,this._limits=new Map,this._filtersOpen=I(Fe,!1)===!0,this._status=""}willUpdate(t){if(t.has("start")&&this.start&&(this._query=this.start.query,this.start.added&&(this.announcedKey="")),t.has("entries")&&(this.installed=new Set(this.entries.flatMap(e=>e.pack?[e.pack]:[]))),t.has("roomHint")&&!this.roomTouched&&(this._room=this.roomHint),t.has("entries")){clearTimeout(this.warmTimer);let e=this.entries,i=s=>{let r=Math.min(e.length,s+200);Yt(e.slice(s,r)),r<e.length&&(this.warmTimer=setTimeout(()=>i(r),0))};this.warmTimer=setTimeout(()=>i(0),300),this._pack&&!this.entries.some(s=>s.pack===this._pack)&&(this._pack=null),this.queue=[],this.resetPictures(this.entries)}}resetPictures(t){let e=new Set(t.map(w));this._thumbs=new Map([...this._thumbs].filter(([i])=>e.has(i))),this.wanted=new Set([...this.wanted].filter(i=>this._thumbs.has(i)))}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.warmTimer),clearTimeout(this.statusTimer),this.observer?.disconnect(),this.observer=null}askAway(){if(!this.names||!this._query.trim())return;let t=this.awayFor;if(t&&t.language===this.language&&[...t.installed].every(i=>this.installed.has(i)))return;let e=this.awayFor={language:this.language,installed:this.installed};this.names().then(i=>{this.awayFor===e&&(this._away=Ee(i,this.language,s=>this.t(`lib_kind_${s}`)))}).catch(()=>{this.awayFor===e&&(this._away=[])})}updated(t){this.askAway(),t.has("start")&&this.start?.added&&this.renderRoot.querySelector(".fp3d-lib-head")?.focus();let e=`${this._query.trim()}|${this.filterKey}`;if(this.announcedKey===null?this.announcedKey=e:e!==this.announcedKey&&(this.announcedKey=e,clearTimeout(this.statusTimer),this.statusTimer=setTimeout(()=>this._status=this.resultText,500)),this.lite||!this.thumb)return;this.observer??=new IntersectionObserver(s=>{for(let r of s){if(!r.isIntersecting)continue;let o=this.byKey.get(r.target.dataset.key??"");o&&this.want(o)}},{root:null,rootMargin:"200px"});let i=this.byKey;for(let s of this.renderRoot.querySelectorAll(".fp3d-lc-pic[data-key]")){if(!this.observed.has(s)){this.observed.add(s),this.observer.observe(s);continue}let r=i.get(s.dataset.key??"");!r||this._thumbs.has(w(r))||this.wanted.has(w(r))||(this.observer.unobserve(s),this.observer.observe(s))}}get byKey(){return new Map(this.entries.map(t=>[t.key,t]))}showVariant(t,e,i){if(this.lite||!this.thumb){this.preview(e?.type??null,i);return}let s=new Map(this._shown);e?s.set(t,e.key):s.delete(t),this._shown=s,e&&this.want(e)}want(t){let e=w(t);this._thumbs.has(e)||this.wanted.has(e)||(this.wanted.add(e),this.queue.push(t),this.drain())}drain(){for(;this.drawing<2&&this.queue.length;){let t=this.queue.shift();this.drawing++;let e=w(t),i=`${e}|${Ge}|1`;le(i,()=>this.thumb?this.thumb(t):Promise.resolve(null)).then(s=>{if(s){let r=new Map(this._thumbs);r.set(e,s),this._thumbs=r}else this.wanted.delete(e)}).catch(()=>this.wanted.delete(e)).finally(()=>{this.drawing--,this.drain()})}}pick(t){this.admin&&(this._recent=Xe(t.key,this._recent,new Set(this.entries.map(e=>e.key))),P(Oe,this._recent),this.resetFilters(),this.dispatchEvent(new CustomEvent("library-add",{detail:{type:t.type,mirror:!!t.mirror},bubbles:!0,composed:!0})))}preview(t,e){this.lite&&this.dispatchEvent(new CustomEvent("library-preview",{detail:{type:t,element:e},bubbles:!0,composed:!0}))}toggleFav(t){this._fav=this._fav.includes(t)?this._fav.filter(e=>e!==t):[...this._fav,t],P(Te,this._fav)}toggleRecent(){this._recentShut=!this._recentShut,P(Re,this._recentShut)}isOpen(t,e){return t==="recent"?!this._recentShut:e?!this._searchShut.has(t):Ie.has(t)?!this._shut.has(t):(this._open??this.defaultOpen).has(t)}toggleOpen(t,e){if(t==="recent")return this.toggleRecent();let i=s=>{let r=new Set(s);return r.has(t)?r.delete(t):r.add(t),r};e?this._searchShut=i(this._searchShut):Ie.has(t)?(this._shut=i(this._shut),P(Ce,[...this._shut])):(this._open=i(this._open??this.defaultOpen),P(Me,[...this._open]))}setQuery(t){!!this._query.trim()!=!!t.trim()&&(this._searchShut=new Set),this._query=t}setFiltersOpen(t){this._filtersOpen=t,P(Fe,t)}setRoom(t){this.roomTouched=!0,this._room=t}get filter(){return{query:this._query,room:this._room,electric:this._electric,light:this._light,outdoor:this._outdoor,live:this._live,pack:this._pack}}get activeFilters(){return it(this.filter)}clearFilters(){this.roomTouched=!0,this._room=null,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}resetFilters(){this.roomTouched=!1,this._room=this.roomHint,this._pack=null,this._electric=this._light=this._outdoor=this._live=!1}render(){let t=this.t,e=this.filter,i=D(this.entries,e),s=i.hits,r=this._query.trim().length>0,o=this.byKey,c=new Set(s.map(u=>u.key)),l=u=>({key:u.key,label:u.label,kind:u.kind,rooms:u.rooms,entries:[u]}),h=this._recent.map(u=>o.get(u)).filter(u=>!!u&&c.has(u.key)),d=this._fav.map(u=>o.get(u)).filter(u=>!!u&&c.has(u.key)),n=!!this.kits?.length&&this.admin&&!r,f=E.map(u=>({kind:u,cards:F(i.inRoom,u)})).filter(u=>u.cards.length||u.kind==="mine"&&n),g=i.otherRooms.length?E.flatMap(u=>F(i.otherRooms,u)):[],m=f.filter(u=>Ve.includes(u.kind)).map(u=>u.kind);this.defaultOpen=new Set(m.length?m:f.length?[f[0].kind]:[]);let k=it(e),M=u=>u==="room"?t(`lib_room_${this._room}`):u==="pack"?this.entries.find(Y=>Y.pack===this._pack)?.packLabel??this._pack??"":t(`lib_chip_${u}`),T=this.packList(),X=k.length,z=this._filtersOpen,J=this._query.trim(),S=Se(this._away,e,this.installed,s),Q=u=>u===1?t("lib_results_one"):t("lib_results",{n:u});return this.resultText=`${Q(s.length)}${S.count?`. ${t("lib_away")}: ${Q(S.count)}`:""}`,this.filterKey=JSON.stringify([e,S.count]),a`<div class="fp3d-lib-top">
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
          <button class="fp3d-lib-filterbtn ${z||X?"on":""}" aria-expanded=${z} aria-controls="fp3d-lib-filters" @click=${()=>this.setFiltersOpen(!z)}>
            ${t("lib_filters_btn")}${X?a` <span class="fp3d-lib-badge">${X}</span>`:p}
          </button>
        </div>
        <div id="fp3d-lib-filters" class="fp3d-lib-drawer" ?hidden=${!z}>
          <label class="fp3d-lib-sel"
            ><span>${t("lib_room_label")}</span>
            <select @change=${u=>this.setRoom(u.target.value||null)}>
              <option value="" ?selected=${this._room===null}>${t("lib_room_all")}</option>
              ${N.map(u=>a`<option value=${u} ?selected=${this._room===u}>${t(`lib_room_${u}`)}</option>`)}
            </select></label
          >
          ${T.size<2?p:a`<label class="fp3d-lib-sel"
                ><span>${t("lib_pack_label")}</span>
                <select @change=${u=>this._pack=u.target.value||null}>
                  <option value="" ?selected=${this._pack===null}>${t("lib_pack_all")}</option>
                  ${[...T].map(([u,Y])=>a`<option value=${u} ?selected=${this._pack===u}>${Y}</option>`)}
                </select></label
              >`}
          <div class="fp3d-lib-chips" role="group" aria-label=${t("lib_toggles_label")}>
            <button class="fp3d-chip fp3d-chip-f ${this._electric?"on":""}" aria-pressed=${this._electric} @click=${()=>this._electric=!this._electric}><span aria-hidden="true">⚡</span> ${t("lib_chip_electric")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._light?"on":""}" aria-pressed=${this._light} @click=${()=>this._light=!this._light}><span aria-hidden="true">💡</span> ${t("lib_chip_light")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._outdoor?"on":""}" aria-pressed=${this._outdoor} @click=${()=>this._outdoor=!this._outdoor}><span aria-hidden="true">🌳</span> ${t("lib_chip_outdoor")}</button>
            ${this.entries.some(u=>u.live)?a`<button class="fp3d-chip fp3d-chip-f ${this._live?"on":""}" aria-pressed=${this._live} title=${t("lib_live_hint")} @click=${()=>this._live=!this._live}><span aria-hidden="true">✨</span> ${t("lib_chip_live")}</button>`:p}
          </div>
        </div>
        ${k.length?a`<div class="fp3d-lib-active">
              <span>${t("lib_filters")} ${k.map(M).join(" \xB7 ")}${i.hiddenByChips?a` <span class="fp3d-lib-hidden">(${t("lib_hidden_by_filters",{n:i.hiddenByChips})})</span>`:p}</span>
              <button class="fp3d-lib-clear" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>
            </div>`:p}
      </div>
      <div class="fp3d-lib-sr" role="status" aria-live="polite">${this._status}</div>
      ${!r&&this.roomHint&&this._room===this.roomHint&&!this.roomTouched?a`<p class="fp3d-lib-hint">${t("lib_hint_room")}</p>`:p}
      ${s.length?p:a`<div class="fp3d-lib-empty">
            <p class="fp3d-lib-hint">${J?S.count?t("lib_away_only",{q:J}):t("lib_no_match",{q:J}):t("furniture_search_none")}</p>
            ${i.hiddenByChips?a`<p class="fp3d-lib-hint">${t("lib_hidden_by_filters",{n:i.hiddenByChips})}</p>`:p}
            ${k.length?a`<button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${()=>this.clearFilters()}>${t("lib_clear_filters")}</button>`:p}
          </div>`}
      ${i.cut?a`<p class="fp3d-lib-hint">${t("lib_keep_typing",{n:i.cut})}</p>`:p}
      ${h.length&&!r?this.section("recent",`\u{1F558} ${t("lib_recent")}`,h.map(l),r):p}
      ${d.length?this.section("fav",`\u2605 ${t("lib_favorites")}`,d.map(l),r):p}
      ${f.map(u=>this.section(u.kind,t(`lib_kind_${u.kind}`),u.cards,r))}
      ${g.length?this.section("other-rooms",t("lib_other_rooms",{n:i.otherRooms.length}),g,r):p}
      ${S.count?this.awaySection(S,Q):p}`}awaySection(t,e){let i=this.t,s=this.isOpen("away",!0),r=o=>o.names.length-Pe;return a`<button class="fp3d-lib-head fp3d-lib-toggle" aria-expanded=${s} @click=${()=>this.toggleOpen("away",!0)}>
        <span class="fp3d-lib-caret">${s?"\u25BE":"\u25B8"}</span>${i("lib_away")} <span class="fp3d-lib-count">${t.count}</span>
      </button>
      ${s?a`<ul class="fp3d-lib-away">
              ${t.packs.map(o=>a`<li>
                  <span class="fp3d-lib-away-text">
                    <b>${o.name}</b> <span class="fp3d-lib-away-count">${e(o.names.length)}</span>
                    <span class="fp3d-lib-away-names">${o.names.slice(0,Pe).join(" \xB7 ")}${r(o)>0?` ${i("pb_more",{n:r(o)})}`:""}</span>
                  </span>
                  ${this.admin?a`<button class="fp3d-lib-away-add" aria-label="${i("lib_away_add")}: ${o.name}" @click=${()=>this.dispatchEvent(new CustomEvent("library-add-pack",{detail:{pack:o.id,query:this._query},bubbles:!0,composed:!0}))}>${i("lib_away_add")}</button>`:p}
                </li>`)}
            </ul>`:p}`}packList(){let t=new Map;for(let e of this.entries)e.pack&&e.packLabel&&t.set(e.pack,e.packLabel);return t}section(t,e,i,s){let r=t==="recent",o=this.isOpen(t,s),c=this._limits.get(t)??Le,l=i.slice(0,c),h=i.reduce((d,n)=>d+n.entries.length,0);return a`<button class="fp3d-lib-head fp3d-lib-toggle ${r?"fp3d-lib-recent":""}" aria-expanded=${o} @click=${()=>this.toggleOpen(t,s)}>
        <span class="fp3d-lib-caret">${o?"\u25BE":"\u25B8"}</span>${e} <span class="fp3d-lib-count">${h}</span>
      </button>
      ${o&&t==="mine"?this.kitRow(s):p}
      ${o?a`<div class="fp3d-lib-grid ${r?"fp3d-lib-recent-grid":""}">${we(l,d=>d.key,d=>this.card(d))}</div>
            ${i.length>c?a`<button class="fp3d-lib-more" @click=${()=>{let d=new Map(this._limits);d.set(t,c+Le*2),this._limits=d}}>${this.t("lib_more",{n:i.length-c})}</button>`:p}`:p}`}kitRow(t){return!this.kits?.length||!this.admin||t?p:a`<div class="fp3d-lib-kits">
      <span class="fp3d-lib-hint">${this.t("lib_kits_hint")}</span>
      ${this.kits.map(e=>a`<button class="fp3d-lib-kit" @click=${()=>this.openKit(e.id,null)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
    </div>`}openKit(t,e){let i=e?e.split(":").slice(2).join(":"):void 0;this.dispatchEvent(new CustomEvent("library-kit",{detail:{kit:t,...i?{item:i}:{}},bubbles:!0,composed:!0}))}card(t){let e=this.t,i=t.entries[0],s=t.entries.length>1,r=this._fav.includes(i.key),o=this._shown.get(i.key),c=o&&t.entries.find(n=>n.key===o)||i,l=this._thumbs.get(w(c))??this._thumbs.get(w(i)),h=`${t.entries.some(n=>n.live)?"\u2728":""}${i.light?"\u{1F4A1}":i.electric?"\u26A1":""}`,d=te(t.entries.map(n=>n.type),this.updates,this.admin);return a`<div class="fp3d-lc ${s?"fp3d-lc-family":""}" title=${c.ikea?`${c.label} (IKEA ${c.ikea})`:c.label} @mouseleave=${()=>s&&this.showVariant(i.key,null,null)}>
      <button
        class="fp3d-lc-main"
        ?disabled=${!this.admin}
        @click=${()=>this.pick(i)}
        @mouseenter=${n=>this.preview(i.type,n.currentTarget)}
        @focus=${n=>this.preview(i.type,n.currentTarget)}
        @mouseleave=${()=>this.preview(null,null)}
        @blur=${()=>this.preview(null,null)}
      >
        ${this.lite?p:a`<span class="fp3d-lc-pic" data-key=${i.key}>${l?a`<img src=${l} alt="" loading="lazy" class=${(this._thumbs.has(w(c))?c:i).mirror?"fp3d-lc-mirrored":""} />`:a`<span class="fp3d-lc-wait"></span>`}</span>`}
        <span class="fp3d-lc-label">${t.label}${h?a` <span class="fp3d-lc-badge">${h}</span>`:p}</span>
        <span class="fp3d-lc-sub">${s?e("lib_sizes",{n:t.entries.length}):st(i.size,this.language)}${i.packLabel?a` · ${i.packLabel}`:a` · ${e("lib_basic")}`}</span>
      </button>
      ${s?a`<div class="fp3d-lc-chips">
            ${t.entries.map(n=>a`<button
                title="${n.label} · ${st(n.size,this.language)}"
                ?disabled=${!this.admin}
                class="fp3d-lc-chip ${c.key===n.key&&s&&o?"on":""}"
                @click=${()=>this.pick(n)}
                @mouseenter=${f=>this.showVariant(i.key,n,f.currentTarget)}
                @focus=${f=>this.showVariant(i.key,n,f.currentTarget)}
                @mouseleave=${()=>this.preview(null,null)}
                @blur=${()=>this.preview(null,null)}
              >${n.variant??n.label}</button>`)}
          </div>`:p}
      ${d.length?a`<button
            class="fp3d-lc-update"
            title=${e("lib_update_title")}
            @click=${()=>this.dispatchEvent(new CustomEvent("library-update",{detail:{types:d},bubbles:!0,composed:!0}))}
          >
            ⟳ ${e("upd_update")}
          </button>`:p}
      ${i.kit&&this.admin?a`<button class="fp3d-lc-kit" title=${e("lib_kit_edit")} aria-label="${e("lib_kit_edit")}: ${i.label}" @click=${()=>this.openKit(i.kit,i.type)}>✎</button>`:p}
      <button class="fp3d-lc-fav ${r?"on":""}" title=${e(r?"lib_fav_remove":"lib_fav_add")} aria-label=${e(r?"lib_fav_remove":"lib_fav_add")} @click=${()=>this.toggleFav(i.key)}>${r?"\u2605":"\u2606"}</button>
    </div>`}static styles=[_,$`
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
      .fp3d-lib-away li {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 8px 8px 10px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .fp3d-lib-away-text {
        flex: 1;
        min-width: 0;
        font-size: 13px;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      .fp3d-lib-away-text b {
        font-weight: 600;
      }
      .fp3d-lib-away-count {
        white-space: nowrap;
      }
      .fp3d-lib-away-count,
      .fp3d-lib-away-names {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-away-names {
        display: block;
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
    `]};v("fp3d-library",nt);var Je=24,Ke=6,Ue=3,lt=[2,Ue+Ke],Qe=0;function He(b){let t="";do t=`g${Date.now().toString(36)}${(Qe++).toString(36)}`;while(b.some(e=>e.id===t));return t}function Ae(b){let e=b.currentTarget?.clientWidth||1;return Math.min(.999,Math.max(0,b.offsetX/e))}var ot=class extends x{static properties={heading:{},space:{attribute:!1},labels:{attribute:!1},slots:{attribute:!1},gear:{attribute:!1},loose:{attribute:!1},gearOf:{attribute:!1},looseOf:{attribute:!1},nameOf:{attribute:!1},editable:{type:Boolean},linker:{attribute:!1},t:{attribute:!1},selected:{state:!0},pick:{state:!0},ghost:{state:!0},refused:{state:!0},face:{state:!0}};constructor(){super(),this.heading="",this.labels=[],this.slots=[],this.gear=[],this.loose=[],this.gearOf=()=>null,this.looseOf=()=>null,this.nameOf=t=>t,this.editable=!1,this.linker=null,this.t=t=>t,this.selected=null,this.pick=null,this.ghost=null,this.refused=null,this.face="front"}get hasRear(){return this.space?.rear!==!1}get shownFace(){return this.hasRear?this.face:"front"}send(t){this.slots=t,this.dispatchEvent(new CustomEvent("rack-change",{detail:{slots:t},bubbles:!0,composed:!0}))}refuse(t){this.refused={units:t.units,clash:t.clash,why:t.why??"overlap"}}setFace(t){this.face=t,this.ghost=null,this.refused=null}pickGear(t){this.editable&&(this.refused=null,this.ghost=null,this.pick=this.pick&&"add"in this.pick&&this.pick.add===t?null:{add:t})}tapSlot(t){this.refused=null,this.ghost=null,this.pick=null,this.selected=this.selected===t?null:t}startMove(){let t=this.slots.find(e=>e.id===this.selected);!this.editable||!t||t.on||(this.refused=null,this.pick={move:t.id})}hoverUnit(t,e=0){if(t===null||!this.pick){this.ghost=null;return}let i=this.candidate(t,e,null);!i||this.isLane(i)||this.showGhost(i)}hoverLane(t,e){let i=this.pick?this.candidate(t,0,e):null;!i||!this.isLane(i)||this.showGhost(i)}showGhost(t){let e=de(this.space,this.slots,t,this.gearOf,this.looseOf);this.ghost={units:e.units,ok:e.ok,clash:e.clash,...t.col?{col:t.col}:{}}}tapUnit(t,e=0){let i=this.pick&&this.candidate(t,e,null);if(!i||this.isLane(i)){(!this.pick||!this.editable)&&(this.selected=null,this.refused=null);return}this.place(i)}tapLane(t,e){let i=this.pick&&this.candidate(t,0,e);i&&this.isLane(i)&&this.place(i)}place(t){if(!this.pick||!this.editable)return;let i=V(this.space,this.slots,t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.ghost=null,this.pick=null,this.selected=t.id,this.send(i.slots)}nudge(t){let e=this.slots.find(s=>s.id===this.selected);if(!this.editable||!e||e.on)return;let i=pe(this.space,this.slots,e.id,e.u+t,this.gearOf,this.looseOf);if(!i.ok)return this.refuse(i);this.refused=null,this.send(i.slots)}nudgeCol(t){let e=this.slots.find(i=>i.id===this.selected);!e||e.on||this.replace({...e,col:(e.col??0)+t})}flipFace(){let t=this.slots.find(s=>s.id===this.selected);if(!t||t.on)return;let{face:e,...i}=t;this.replace(t.face==="rear"?i:{...i,face:"rear"})}putOnShelf(t){let e=this.slots.find(r=>r.id===this.selected);if(!this.editable||!e||e.on||!this.gearOf(e.type)?.gear.shelf)return;let i={id:He(this.slots),type:t,u:e.u,on:e.id},s=V(this.space,this.slots,i,this.gearOf,this.looseOf);if(!s.ok)return this.refuse(s);this.refused=null,this.send(s.slots)}replace(t){if(!this.editable)return;let e=V(this.space,this.slots,t,this.gearOf,this.looseOf);if(!e.ok)return this.refuse(e);this.refused=null,this.send(e.slots)}rename(t){if(!this.editable||!this.selected)return;let e=t.trim().slice(0,60);this.send(this.slots.map(i=>i.id===this.selected?{...i,name:e||null}:i))}relink(t){!this.editable||!this.selected||this.send(this.slots.map(e=>e.id===this.selected?{...e,...t(e)}:e))}linkDevice(t){if(!this.editable||!this.linker||!t)return;let e=this.linker.fromDevice(t);this.relink(i=>({entity:e.entity,links:e.links.slice(0,16),...!i.name&&e.name?{name:e.name.slice(0,60)}:{}}))}setStatusEntity(t){this.relink(e=>({entity:t||null,links:(e.links??[]).filter(i=>i!==t)}))}addLink(t){let e=this.slots.find(s=>s.id===this.selected),i=e?.links??[];!e||!t||t===e.entity||i.includes(t)||i.length>=16||this.relink(()=>({links:[...i,t]}))}removeLink(t){this.relink(e=>({links:(e.links??[]).filter(i=>i!==t)}))}deleteSelected(){if(!this.editable||!this.selected)return;let t=this.selected;this.selected=null,this.pick=null,this.refused=null,this.send(ce(this.slots,t))}close(){this.dispatchEvent(new CustomEvent("rack-close",{bubbles:!0,composed:!0}))}isLane(t){let e=this.gearOf(t.type);return!!e&&e.gear.u<1}candidate(t,e,i){let s=this.pick;if(!s)return null;let r="add"in s?{id:He(this.slots),type:s.add,u:t}:this.slots.find(g=>g.id===s.move);if(!r)return null;let o=this.gearOf(r.type),{col:c,face:l,...h}={...r,u:t},d=h,n=i??(o&&o.gear.u>=1?Math.floor(e*G[o.gear.width]):0);return n&&(d.col=n),("add"in s?this.shownFace:r.face??"front")==="rear"&&o?.gear.depth!=="full"&&(d.face="rear"),d}onKey=t=>{t.target?.tagName!=="INPUT"&&(t.key==="Escape"?(t.stopPropagation(),this.pick||this.refused?(this.pick=null,this.ghost=null,this.refused=null):this.close()):t.key==="ArrowUp"||t.key==="ArrowDown"?(t.preventDefault(),t.stopPropagation(),this.nudge(t.key==="ArrowUp"?1:-1)):t.key==="ArrowLeft"||t.key==="ArrowRight"?(t.preventDefault(),t.stopPropagation(),this.nudgeCol(t.key==="ArrowRight"?1:-1)):t.key==="Delete"&&(t.stopPropagation(),this.deleteSelected()))};row(t,e){return`${this.space.u-(t+e-1)+1} / span ${e}`}column(t,e){let i=this.gearOf(t);if(i&&i.gear.u<1)return`${lt[e]??lt[0]} / span 1`;let s=i?G[i.gear.width]:1,r=Ke/s;return`${Ue+Math.min(e,s-1)*r} / span ${r}`}onFace(t){let e=this.gearOf(t.type);return e?oe(t,e.gear).includes(this.shownFace):this.shownFace==="front"}render(){let t=this.t,e=this.space?.u??0,i=Array.from({length:e},(n,f)=>e-f),s=this.space?ue(this.space,this.slots,this.gearOf,this.looseOf):[],r=new Set(this.refused?.units??[]),o=new Set([...this.refused?.clash??[],...this.ghost&&!this.ghost.ok?this.ghost.clash:[],...s.map(n=>n.id)]),c=this.slots.find(n=>n.id===this.selected)??null,l=n=>this.labels[n-1]??n,h=this.slots.filter(n=>!n.on&&this.onFace(n)),d=this.pick?"add"in this.pick?this.pick.add:this.slots.find(n=>this.pick&&"move"in this.pick&&n.id===this.pick.move)?.type:void 0;return a`<div class="fp3d-rack-veil" @click=${n=>be(n)&&this.close()} @keydown=${this.onKey}>
      <div class="fp3d-rack-sheet" role="dialog" aria-modal="true" aria-label=${t("rack_edit")} tabindex="-1" ${Ut()}>
        <div class="fp3d-rack-head">
          <h3>${this.heading||t("rack_edit")}</h3>
          ${this.renderTotals()}
          ${this.hasRear?a`<div class="fp3d-rack-faces" role="group">
                ${["front","rear"].map(n=>a`<button class="fp3d-btn" aria-pressed=${this.shownFace===n} @click=${()=>this.setFace(n)}>${t(`rack_face_${n}`)}</button>`)}
              </div>`:p}
          <button class="fp3d-btn" aria-label=${t("close")} @click=${()=>this.close()}>✕</button>
        </div>
        <div class="fp3d-rack-body">
          <div class="fp3d-rack-elev" style="grid-template-rows: repeat(${e}, ${Je}px)" @pointerleave=${()=>this.hoverUnit(null)}>
            ${i.map(n=>a`<span class="fp3d-rack-num fp3d-rack-left" style="grid-row: ${this.row(n,1)}">${l(n)}</span>
                ${lt.map((f,g)=>a`<button
                      class="fp3d-rack-lane"
                      style="grid-row: ${this.row(n,1)}; grid-column: ${f}"
                      aria-label=${`${g?"\u25B6":"\u25C0"} ${t("rack_unit",{n:l(n)})}`}
                      @pointerenter=${()=>this.hoverLane(n,g)}
                      @click=${()=>this.tapLane(n,g)}
                    ></button>`)}
                <button
                  class="fp3d-rack-cell ${r.has(n)?"fp3d-rack-bad":""}"
                  style="grid-row: ${this.row(n,1)}"
                  data-u=${n}
                  aria-label=${t("rack_unit",{n:l(n)})}
                  @pointermove=${f=>this.hoverUnit(n,Ae(f))}
                  @click=${f=>this.tapUnit(n,Ae(f))}
                ></button>
                <span class="fp3d-rack-num fp3d-rack-right" style="grid-row: ${this.row(n,1)}">${l(n)}</span>`)}
            ${h.map(n=>this.renderSlot(n,o))}
            ${this.ghost?.units.length&&d?a`<div
                  class="fp3d-rack-ghost ${this.ghost.ok?"fp3d-rack-ok":"fp3d-rack-bad"}"
                  style="grid-row: ${this.row(Math.max(1,this.ghost.units[0]),Math.min(this.ghost.units.length,e-Math.max(1,this.ghost.units[0])+1))}; grid-column: ${this.column(d,this.ghost.col??0)}"
                ></div>`:p}
          </div>
          <div class="fp3d-rack-side">
            ${this.refused?a`<p class="fp3d-rack-why" role="alert">${t(`rack_${this.refused.why}`)}</p>`:p}
            ${s.length?a`<section class="fp3d-rack-misfits">
                  <p class="fp3d-rack-why" role="alert">${t("rack_misfits",{n:s.length})}</p>
                  <ul>
                    ${s.map(n=>{let f=this.slots.find(g=>g.id===n.id);return a`<li><button class="fp3d-link" @click=${()=>this.tapSlot(f.id)}>${f.name||this.nameOf(f.type)}: ${t(`rack_${n.why}`)}</button></li>`})}
                  </ul>
                </section>`:p}
            ${c?this.renderChosen(c):p}
            ${this.editable?this.renderGear():a`<p class="fp3d-sub">${t("rack_read_only")}</p>`}
          </div>
        </div>
      </div>
    </div>`}renderTotals(){if(!this.space)return p;let t=this.t,e=he(this.space,this.slots,this.gearOf,this.looseOf);return a`<p class="fp3d-rack-totals">
      <span>${t("rack_totals",{used:e.used,free:e.free})}</span>
      <span>${e.unknown?t("rack_watts_about",{w:e.watts}):`${e.watts} W`}</span>
    </p>`}renderSlot(t,e){let i=this.space.u,s=at(t,this.gearOf).length;if(t.u<1||t.u+s-1>i)return p;let r=this.gearOf(t.type),o=g=>["fp3d-rack-gear",g===this.selected?"fp3d-rack-chosen":"",e.has(g)?"fp3d-rack-bad":"",this.pick&&"move"in this.pick&&this.pick.move===g?"fp3d-rack-moving":""].join(" "),c=`grid-row: ${this.row(t.u,s)}; grid-column: ${this.column(t.type,t.col??0)}`,l=t.name||this.nameOf(t.type);if(r&&r.gear.u<1)return a`<button class="${o(t.id)} fp3d-rack-pdu" style=${c} data-slot=${t.id} title=${l} aria-label=${l} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}></button>`;let h=this.linker?.status(t)??null,d=h?a`<i class="fp3d-rack-led fp3d-rack-led-${h}" style="background:${fe[h]}"></i>`:p,n=a`<span>${l}</span>${s>1?a`<small>${s}U</small>`:p}${d}`;if(!r?.gear.shelf)return a`<button class=${o(t.id)} style=${c} data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${n}</button>`;let f=this.slots.filter(g=>g.on===t.id);return a`<div class="fp3d-rack-shelf" style=${c}>
      <button class="${o(t.id)} fp3d-rack-shelf-tray" data-slot=${t.id} aria-pressed=${t.id===this.selected} @click=${()=>this.tapSlot(t.id)}>${n}</button>
      ${f.map(g=>a`<button class="${o(g.id)} fp3d-rack-loose" data-slot=${g.id} aria-pressed=${g.id===this.selected} @click=${()=>this.tapSlot(g.id)}>${g.name||this.nameOf(g.type)}</button>`)}
    </div>`}renderChosen(t){let e=this.t,i=at(t,this.gearOf),s=h=>this.labels[h-1]??h,r=i.length>1?`${s(i[0])}-${s(i.at(-1))}`:`${s(i[0])}`,o=t.on?null:this.gearOf(t.type),c=o?o.gear.u<1?2:G[o.gear.width]:1,l=t.on?this.slots.find(h=>h.id===t.on):null;return a`<section class="fp3d-rack-chosen-box">
      <h4>${t.name||this.nameOf(t.type)}</h4>
      <p class="fp3d-sub">${l?`\u2912 ${l.name||this.nameOf(l.type)}`:e("rack_at",{u:r})}${o&&o.gear.depth==="full"?a` · ${e("rack_full_depth")}`:t.face==="rear"&&this.hasRear?a` · ${e("rack_face_rear")}`:p}</p>
      ${this.editable?a`<label class="fp3d-field"
              >${e("furn_name")}
              <input type="text" maxlength="60" .value=${t.name??""} placeholder=${this.nameOf(t.type)} @change=${h=>this.rename(h.target.value)}
            /></label>
            <div class="fp3d-rack-actions">
              ${t.on?p:a`<button class="fp3d-btn" title=${e("rack_up")} @click=${()=>this.nudge(1)}>▲</button>
                    <button class="fp3d-btn" title=${e("rack_down")} @click=${()=>this.nudge(-1)}>▼</button>
                    ${c>1?a`<button class="fp3d-btn" ?disabled=${(t.col??0)<=0} @click=${()=>this.nudgeCol(-1)}>◀</button>
                          <button class="fp3d-btn" ?disabled=${(t.col??0)>=c-1} @click=${()=>this.nudgeCol(1)}>▶</button>`:p}
                    ${this.hasRear&&o&&o.gear.depth!=="full"?a`<button class="fp3d-btn" @click=${()=>this.flipFace()}>⇄ ${e(t.face==="rear"?"rack_face_front":"rack_face_rear")}</button>`:p}
                    <button class="fp3d-btn" aria-pressed=${!!this.pick&&"move"in this.pick} @click=${()=>this.startMove()}>${e("rack_move")}</button>`}
              <button class="fp3d-btn fp3d-danger" @click=${()=>this.deleteSelected()}>${e("delete")}</button>
            </div>
            ${this.pick&&"move"in this.pick?a`<p class="fp3d-sub">${e("rack_move_hint")}</p>`:p}
            ${o?.gear.shelf?this.renderShelf():p}`:p}
      ${this.renderLinks(t)}
    </section>`}renderLinks(t){let e=this.linker;if(!e)return p;let i=this.t,s=t.links??[],r=(l,h,d,n)=>a`<fp3d-entity-picker
        .options=${l}
        .fixed=${d}
        .value=${h}
        .placeholder=${i("entity_search")}
        @change=${f=>{f.stopPropagation(),n(f.detail.value)}}
      ></fp3d-entity-picker>`,o={id:"none",label:i("entity_none")};if(!this.editable)return t.entity||s.length?a`<h4>${i("rack_links")}</h4>
            <ul class="fp3d-rack-links">
              ${[t.entity,...s].filter(l=>!!l).map(l=>a`<li>${e.label(l)}</li>`)}
            </ul>`:p;let c=e.suggest(t).filter(l=>l!==t.entity&&!s.includes(l));return a`<h4>${i("rack_links")}</h4>
      <label class="fp3d-field">${i("rack_ha_device")} ${r(e.devices,null,[],l=>this.linkDevice(l))}</label>
      <label class="fp3d-field">${i("rack_status_from")} ${r(e.entities,t.entity??"none",[o],l=>this.setStatusEntity(l==="none"?null:l))}</label>
      ${s.length?a`<ul class="fp3d-rack-links">
            ${s.map(l=>a`<li><span>${e.label(l)}</span><button class="fp3d-btn" aria-label=${i("delete")} @click=${()=>this.removeLink(l)}>✕</button></li>`)}
          </ul>`:p}
      ${s.length<16?a`<label class="fp3d-field">${i("rack_link_add")} ${r(e.entities,null,[],l=>this.addLink(l))}</label>`:p}
      ${c.length&&s.length<16?a`<p class="fp3d-sub">${i("rack_suggested")}</p>
            <div class="fp3d-rack-list">${c.map(l=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.addLink(l)}>+ ${e.label(l)}</button>`)}</div>`:p}`}renderShelf(){let t=this.t;return a`<h4>${t("rack_on_shelf")}</h4>
      ${this.loose.length?a`<div class="fp3d-rack-list">${this.loose.map(e=>a`<button class="fp3d-btn fp3d-rack-choice" @click=${()=>this.putOnShelf(e.type)}>${e.name}</button>`)}</div>`:a`<p class="fp3d-sub">${t("rack_no_loose")}</p>`}`}renderGear(){let t=this.t,e=this.pick&&"add"in this.pick?this.pick.add:null,i=e?(this.gearOf(e)?.gear.u??1)<1:!1;return a`<section>
      <h4>${t("rack_add")}</h4>
      ${this.gear.length?a`<div class="fp3d-rack-list">
            ${this.gear.map(s=>{let r=this.gearOf(s.type)?.gear,c=`${r?.u??1}U${r&&r.width!=="full"?` ${t(`rack_width_${r.width}`)}`:""}`;return a`<button class="fp3d-btn fp3d-rack-choice" aria-pressed=${e===s.type} @click=${()=>this.pickGear(s.type)}>${s.name}<small>${c}</small></button>`})}
          </div>`:a`<p class="fp3d-sub">${t("rack_no_gear")}</p>`}
      ${e?a`<p class="fp3d-sub">${t(i?"rack_lane_hint":"rack_add_hint")}</p>`:p}
    </section>`}static styles=[_,H,$`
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
    `]};v("fp3d-rack-sheet",ot);var dt=class extends x{static properties={options:{attribute:!1},value:{attribute:!1},locked:{attribute:!1},disabled:{type:Boolean},label:{attribute:!1},placeholder:{attribute:!1},searchLabel:{attribute:!1},emptyText:{attribute:!1},secondaryLabel:{attribute:!1},removeLabel:{attribute:!1},summary:{attribute:!1},noSearch:{type:Boolean},_query:{state:!0},_open:{state:!0},_cursor:{state:!0},_more:{state:!0}};constructor(){super(),this.options=[],this.value=[],this.locked=[],this.disabled=!1,this.label="",this.placeholder="",this.searchLabel="",this.emptyText="\u2013",this.secondaryLabel="",this.removeLabel="Remove {name}",this.summary="",this.noSearch=!1,this._query="",this._open=!1,this._cursor=0,this._more=!1}get open(){return this._open}nameOf(t){return this.options.find(e=>e.id===t)?.label??t}get rows(){let t=this._query.trim().toLowerCase().split(/\s+/).filter(Boolean),e=this._more||!this.secondaryLabel;return this.options.filter(i=>(e||!i.secondary||this.value.includes(i.id))&&t.every(s=>`${i.label} ${i.note??""}`.toLowerCase().includes(s)))}get hiddenCount(){return this.secondaryLabel&&!this._more?this.options.filter(t=>t.secondary&&!this.value.includes(t.id)).length:0}emit(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}toggle(t){this.disabled||(this.value.includes(t)?this.locked.includes(t)||this.emit(this.value.filter(e=>e!==t)):this.emit([...this.value,t]))}dropPick(t){!this.disabled&&!this.locked.includes(t)&&this.emit(this.value.filter(e=>e!==t))}openList(){this._open=!0}closeList(){this._open=!1,this._query=""}updated(t){this._open&&t.has("_cursor")&&this.renderRoot?.querySelector?.("li.cursor")?.scrollIntoView?.({block:"nearest"})}onKey(t){let e=this.rows;if(t.key==="ArrowDown"||t.key==="ArrowUp")this.openList(),this._cursor=Math.max(0,Math.min(e.length-1,this._cursor+(t.key==="ArrowDown"?1:-1))),t.preventDefault();else if(t.key==="Enter"||t.key===" "&&!this._query)this._open&&e[this._cursor]?this.toggle(e[this._cursor].id):this.openList(),t.preventDefault();else if(t.key==="Escape")this._open&&t.stopPropagation(),this.closeList();else if(t.key==="Backspace"&&!this._query){let i=[...this.value].reverse().find(s=>!this.locked.includes(s));i&&this.dropPick(i)}}onFocusOut(t){let e=t.relatedTarget;(!e||!this.renderRoot.contains(e))&&this.closeList()}render(){let t=this._open?this.rows:[],e=this.hiddenCount;return a`<div class="wrap" @focusout=${this.onFocusOut}>
      <div class="box" @click=${()=>this.renderRoot.querySelector("input, .pick")?.focus()}>
        ${this.summary?a`<span class="sum">${this.summary}</span>`:p}
        ${(this.summary?[]:this.value).map(i=>{let s=this.nameOf(i),r=this.locked.includes(i);return a`<span class="chip">${s}${r||this.disabled?p:a`<button type="button" aria-label=${this.removeLabel.replace("{name}",s)} @click=${o=>(o.stopPropagation(),this.dropPick(i))}>×</button>`}</span>`})}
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
              ${t.length?p:a`<li class="empty" role="presentation">${this.emptyText}</li>`}
              ${t.map((i,s)=>{let r=this.value.includes(i.id);return a`<li
                  role="option"
                  aria-selected=${r}
                  class="${s===this._cursor?"cursor":""} ${r?"on":""}"
                  @mousedown=${o=>o.preventDefault()}
                  @click=${()=>this.toggle(i.id)}
                >
                  <span class="tick" aria-hidden="true">${r?"\u2713":""}</span><span>${i.label}</span>${i.note?a`<small>${i.note}</small>`:p}
                </li>`})}
            </ul>
            ${this.secondaryLabel?a`<label class="more"><input type="checkbox" .checked=${this._more} @change=${i=>this._more=i.target.checked} />${this.secondaryLabel}${e?a` <small>(${e})</small>`:p}</label>`:p}
          </div>`:p}
    </div>`}static styles=[_,$`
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
    `]};v("fp3d-multi-select",dt);var pt=class extends x{static properties={value:{attribute:!1},hour12:{type:Boolean},disabled:{type:Boolean},clearable:{type:Boolean},step:{type:Number},label:{attribute:!1},hourLabel:{attribute:!1},minuteLabel:{attribute:!1},periodLabel:{attribute:!1}};constructor(){super(),this.value="",this.hour12=!1,this.disabled=!1,this.clearable=!1,this.step=5,this.label="",this.hourLabel="Hour",this.minuteLabel="Minute",this.periodLabel="AM/PM"}set(t,e){let i=rt(this.value);if(t==="h"&&e==="")return this.send("");let s=i===null?0:Math.floor(i/60),r=i===null?0:i%60,o=s,c=r;t==="m"?c=Number(e):t==="h"?o=this.hour12?Number(e)%12+(s>=12?12:0):Number(e):o=s%12+(e==="pm"?12:0),this.send(ge(o*60+c))}send(t){this.value=t,this.dispatchEvent(new CustomEvent("change",{detail:{value:t},bubbles:!0,composed:!0}))}render(){let t=rt(this.value),e=t===null?null:Math.floor(t/60),i=t===null?null:t%60,s=Math.max(1,Math.round(this.step)||5),r=[...new Set([...Array.from({length:Math.ceil(60/s)},(d,n)=>n*s),...i===null?[]:[i]])].sort((d,n)=>d-n),o=this.hour12?[12,...Array.from({length:11},(d,n)=>n+1)]:Array.from({length:24},(d,n)=>n),c=e===null?"":String(this.hour12?e%12||12:e),l=d=>String(d).padStart(2,"0"),h=e===null;return a`<span class="t" role="group" aria-label=${this.label}>
      <select aria-label=${this.hourLabel} ?disabled=${this.disabled} @change=${d=>this.set("h",d.target.value)}>
        ${h?a`<option value="" selected>${this.clearable?"\u2013":l(0)}</option>`:p}
        ${this.clearable&&!h?a`<option value="">–</option>`:p}
        ${o.map(d=>a`<option value=${d} ?selected=${String(d)===c}>${this.hour12?d:l(d)}</option>`)}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label=${this.minuteLabel} ?disabled=${this.disabled||h&&this.clearable} @change=${d=>this.set("m",d.target.value)}>
        ${r.map(d=>a`<option value=${d} ?selected=${d===i||h&&d===0}>${l(d)}</option>`)}
      </select>
      ${this.hour12?a`<select aria-label=${this.periodLabel} ?disabled=${this.disabled||h&&this.clearable} @change=${d=>this.set("p",d.target.value)}>
            <option value="am" ?selected=${e===null||e<12}>AM</option>
            <option value="pm" ?selected=${e!==null&&e>=12}>PM</option>
          </select>`:p}
    </span>`}static styles=[_,$`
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
    `]};v("fp3d-time-field",pt);var qe=me("home-3d-items",()=>"1464cf7816f5");var ct="pack.json",Ye=/^(?:README|LICEN[CS]E|COPYING|CHANGELOG)(?:\.(?:md|txt))?$/i;function Ne(b){let t=b.filter(s=>!s.split("/").some(r=>r.startsWith("."))),e=t.filter(s=>s===ct||s.endsWith(`/${ct}`)).map(s=>s.slice(0,-ct.length).replace(/\/$/,"")),i=new Map(e.sort().map(s=>[s,{root:s,files:new Map,refused:[]}]));for(let s of t){let r=e.filter(l=>l===""||s.startsWith(`${l}/`)).sort((l,h)=>h.length-l.length)[0];if(r===void 0)continue;let o=r?s.slice(r.length+1):s,c=i.get(r);Ye.test(o)||(o.toLowerCase().endsWith(".json")?c.files.set(o,s):c.refused.push(o))}return[...i.values()]}var ht=class extends x{static properties={hass:{attribute:!1},canEdit:{attribute:!1},card:{attribute:!1},addLink:{attribute:!1},packs:{attribute:!1},building:{attribute:!1},_packMsg:{state:!0},_itemsError:{state:!0},_kitsError:{state:!0},_open:{state:!0},_undo:{state:!0},_packUrl:{state:!0},_installing:{state:!0},_preview:{state:!0},_updates:{state:!0},_checking:{state:!0},_updatesMsg:{state:!0}};undoTimer;seasonDatesPart;constructor(){super(),this._packMsg=null,this._itemsError=null,this._kitsError=null,this._packUrl="",this._installing=!1,this._preview=null,this._updates=null,this._checking=!1,this._updatesMsg=null;let t=[];try{t=JSON.parse(localStorage.getItem("home3d.ext.open")??"[]")}catch{}this._open=new Set(t),this._undo=null}toggleOpen(t){let e=new Set(this._open);e.has(t)?e.delete(t):e.add(t),this._open=e;try{localStorage.setItem("home3d.ext.open",JSON.stringify([...e]))}catch{}}summaryBar(t,e){let i=e.reduce((r,o)=>r+o.n,0),s=this._open.has(t);return a`<button class="fp3d-sum" aria-expanded=${s} @click=${()=>this.toggleOpen(t)}>
      <span class="fp3d-sum-bar">
        ${e.filter(r=>r.n>0).map(r=>a`<i class="fp3d-sum-${r.tone}" style="flex:${r.n}"></i>`)}
      </span>
      <span class="fp3d-sum-text">
        ${e.filter(r=>r.n>0||r.tone==="ok").map(r=>a`<b class="fp3d-sum-${r.tone}-text">${r.n}</b> ${r.label}`)}
        ${i?p:a`<span class="fp3d-sub">–</span>`}
      </span>
      <span class="fp3d-sum-caret">${s?"\u25BE":"\u25B8"} ${this.t(s?"ext_hide_list":"ext_show_list")}</span>
    </button>`}updated(t){let e=t.has("hass")&&!this._updates&&!this.updatesLoading&&!this.updatesTried;this.hass&&(e||t.has("packs")||t.has("building"))&&this.loadUpdates();let i=this.card&&this.card!==this.shownCard?this.renderRoot.querySelector(`[data-ext="${CSS.escape(this.card)}"]`):null;i&&(this.shownCard=this.card,i.scrollIntoView?.({block:"center"}),i.classList.add("fp3d-ext-flash"),setTimeout(()=>i.classList.remove("fp3d-ext-flash"),2500))}shownCard=null;updatesLoading=!1;updatesTried=!1;updatesSeq=0;async loadUpdates(){if(!this.hass)return;this.updatesLoading=!0,this.updatesTried=!0;let t=++this.updatesSeq;try{let e=await tt(this.hass);t===this.updatesSeq&&(this._updates=e)}catch{t===this.updatesSeq&&(this._updates=null)}finally{t===this.updatesSeq&&(this.updatesLoading=!1)}}async updatesCall(t,e=!1){if(this.hass)try{let i=await t(this.hass);i&&(this._updates=i),e&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._updatesMsg={ok:!1,text:this.packError(i)}}}async checkNow(){if(!(!this.hass||this._checking)){this._checking=!0,this._updatesMsg=null;try{let t=await Rt(this.hass);this._updates=t;let e=t.packs.filter(i=>i.available).length;this._updatesMsg={ok:!0,text:this.t("upd_checked",{n:t.installed.length+e})},t.installed.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(t){this._updatesMsg={ok:!1,text:this.packError(t)}}finally{this._checking=!1}}}updateItems(t){this.updatesCall(async e=>(await Ot(e,t),tt(e)))}time(t){if(t==null)return"\u2013";let e=t instanceof Date?t:new Date(t*1e3);return jt(e,Bt(this.hass),"medium")}renderUpdates(){let t=this._updates;if(!t)return p;let e=this.isEditor,i=t.settings,s=ee(t),r=this.hass?.language??"en",o=t.items.filter(l=>!l.pinned),c=ie(i);return a`<section class="fp3d-ext-card fp3d-updates" data-ext="updates">
      <h3>${this.t("upd_title")}</h3>
      <p class="fp3d-sub">${this.t("upd_intro")}</p>
      ${this.summaryBar("updates",[{n:s.updates,label:this.t("upd_sum_updates"),tone:"update"},{n:s.pinned,label:this.t("upd_sum_pinned"),tone:"missing"}])}
      ${this._open.has("updates")?a`${t.items.length?t.items.map(l=>a`<div class="fp3d-pack">
                  <div>
                    <b>${l.name[r.split("-")[0]]??l.name.en??Object.values(l.name)[0]??l.item}</b>
                    <span class="fp3d-sub">${l.release===l.new_release?this.t("upd_item_same",{to:l.new_release,n:l.placed}):this.t("upd_item",{from:l.release,to:l.new_release,n:l.placed})}${l.pinned?` \xB7 ${this.t("upd_pinned")}`:""}</span>
                    ${l.note?a`<span class="fp3d-sub fp3d-upd-note">${l.note}</span>`:p}
                  </div>
                  ${e?a`<button class="fp3d-btn" @click=${()=>this.updateItems([l.type])}>${this.t("upd_update")}</button>`:p}
                </div>`):a`<p class="fp3d-sub">${this.t("upd_none")}</p>`}
          ${e&&o.length>1?a`<button class="fp3d-btn fp3d-primary fp3d-pack-import" @click=${()=>this.updateItems(o.map(l=>l.type))}>${this.t("upd_update_all",{n:o.length})}</button>`:p}`:p}
      <div class="fp3d-upd-when">
        <button
          class="fp3d-link fp3d-ext-setting"
          @click=${()=>this.dispatchEvent(new CustomEvent("open-settings",{detail:{section:"packs",id:"pack_updates.frequency"},bubbles:!0,composed:!0}))}
        >
          ${this.t("upd_frequency")}: ${this.t(`upd_freq_${i.frequency}`)}${i.auto_update?` \xB7 ${this.t("upd_auto")}`:""} · ${this.t("settings")} ›
        </button>
        ${e?a`<button class="fp3d-btn" ?disabled=${this._checking} @click=${()=>this.checkNow()}>${this._checking?this.t("upd_checking"):this.t("upd_check_now")}</button>`:p}
      </div>
      <p class="fp3d-sub">
        ${this.t("upd_last_check",{time:this.time(t.last_check)})}${c?a` · ${this.t("upd_next_check",{time:this.time(c)})}`:p}
        ${t.backoff_until?a` · ${this.t("upd_backoff",{time:this.time(t.backoff_until)})}`:p}
      </p>
      ${this._updatesMsg?a`<p class="fp3d-sub ${this._updatesMsg.ok?"fp3d-notice":"fp3d-pack-error"}">${this._updatesMsg.text}</p>`:p}
    </section>`}renderPackUpdate(t){let e=this._updates?.packs.find(s=>s.id===t.id);if(!e||t.custom)return p;let i=O(t,this.hass?.language??"de");return a`${e.error?a`<span class="fp3d-sub fp3d-pack-error">${this.t("pack_check_error",{detail:e.error})}</span>`:e.available?a`<span class="fp3d-sub fp3d-pack-available">${this.t("pack_available",{release:e.available.release,commit:j(e.available.commit)})}</span>
              ${e.available.note?a`<span class="fp3d-sub fp3d-upd-note">${e.available.note}</span>`:p}
              ${e.held?a`<span class="fp3d-sub fp3d-pack-error">${this.t(`upd_held_${e.held.reason}`,{to:e.held.to??"",items:(e.held.items??[]).join(", ")})}</span>`:p}
              ${this.isEditor&&t.source?.origin?a`<button class="fp3d-btn" ?disabled=${this._installing} @click=${()=>{this.review(e.available?.url??t.source.origin.url)}}>${this.t("pack_review_update")}</button>`:p}`:e.unlisted?a`<span class="fp3d-sub">${this.t("pack_unlisted")}</span>`:e.latest_release!=null?a`<span class="fp3d-sub">${this.t("pack_latest",{release:e.latest_release})}</span>`:p}
      ${this.isEditor?a`<span class="fp3d-pack-tools">
            <label class="fp3d-check">
              <input type="checkbox" .checked=${e.pinned} @change=${s=>{let r=s.target.checked;this.updatesCall(o=>Ct(o,t.id,r))}} />
              ${this.t("pack_pin")}
            </label>
            ${e.previous_release!=null?a`<button
                  class="fp3d-btn"
                  @click=${async()=>{await this.ask(this.t("pack_rollback_confirm",{name:i,release:e.previous_release}),this.t("ask_ok"))&&this.updatesCall(s=>Ft(s,t.id),!0)}}
                >
                  ${this.t("pack_rollback",{release:e.previous_release})}
                </button>`:p}
          </span>`:p}`}askConfirm=(t,e)=>this.ask(this.t(`pack_confirm_${t}`,{detail:e}),this.t("ask_ok"));ask(t,e,i=!1){return Kt(t,{ok:e,cancel:this.t("cancel"),danger:i})}get isEditor(){return this.canEdit??this.hass?.user?.is_admin??!1}t(t,e){return A(this.hass,t,e)}render(){return a`<div class="fp3d-ext">
      <header class="fp3d-ext-head">
        <h2 tabindex="-1">${this.t("ext_title")}</h2>
        <p class="fp3d-sub">${this.t("ext_intro")}</p>
        <div class="fp3d-ext-actions">
          <a class="fp3d-btn" href=${qt} target="_blank" rel="noopener">🐞 ${this.t("help_issue")}</a>
        </div>
      </header>
      ${this.addLink&&this.isEditor?this.renderAdder(this.addLink):p} ${this.renderFun()} ${this.renderModules()} ${this.renderItems()} ${this.renderKits()} ${this.renderUpdates()} ${this.renderPacks()} ${this.renderLanguages()}
    </div>`}renderAdder(t){return Nt(_e),a`<section class="fp3d-ext-card fp3d-ext-add" data-ext="add">
      <fp3d-pack-adder
        .hass=${this.hass}
        .link=${t}
        @adder-close=${()=>this.renderRoot.querySelector("h2")?.focus()}
      ></fp3d-pack-adder>
    </section>`}editBuilding(t){if(!this.building)return;let e=structuredClone(this.building);t(e),this.dispatchEvent(new CustomEvent("building-edit",{detail:e,bubbles:!0,composed:!0}))}renderFun(){let t=_t.filter(l=>yt(l));if(!t.length)return p;let e=this.building?.settings.pets??null,i=e?.list??[],s=e?.on!==!1,r=(this.building?.floors??[]).filter(l=>l.rooms.length).sort((l,h)=>l.elevation-h.elevation),o=l=>this.editBuilding(h=>{let d={...h.settings.pets,on:h.settings.pets?.on!==!1,list:[...h.settings.pets?.list??[]]};l(d),h.settings.pets=d}),c=(l,h)=>o(d=>d.list=d.list.map(n=>n.id===l?{...n,...h}:n));return a`<section class="fp3d-ext-card" data-ext="fun">
      <h3>🎈 ${this.t("fun_title")}</h3>
      <p class="fp3d-sub">${this.t("fun_intro")}</p>
      ${this.isEditor&&this.building?this.funSwitch(this.building.settings.easter_eggs!==!1,this.t("st_easter_eggs"),l=>this.editBuilding(h=>h.settings.easter_eggs=l)):p}
      ${t.map(l=>l==="fun_seasons"?this.renderSeasons():a`<div class="fp3d-ext-feature fp3d-ext-on" data-ext="pets">
              <b>${this.t("fun_name_pets")}</b>
              <span class="fp3d-sub">${this.t("fun_feature_pets")}</span>
              ${this.isEditor&&this.building?a`${this.funSwitch(s,this.t("pets_show"),h=>o(d=>d.on=h))}
                    ${this.funSwitch(e?.roam!==!1,this.t("pets_roam"),h=>o(d=>d.roam=h))}
                    <span class="fp3d-sub">${this.t("pets_roam_hint")}</span>
                    ${i.map(h=>a`<div class="fp3d-pet-row">
                        <select
                          aria-label=${this.t("pet_kind")}
                          @change=${d=>{let n=d.target.value,f=R[n];c(h.id,{kind:n,fur:f.includes(h.fur)?h.fur:f[0],breed:n==="dog"?h.breed??"labrador":null})}}
                        >
                          ${["cat","dog","rabbit"].map(d=>a`<option value=${d} ?selected=${h.kind===d}>${this.t(`pet_kind_${d}`)}</option>`)}
                        </select>
                        ${h.kind==="dog"?a`<select aria-label=${this.t("pet_breed")} @change=${d=>c(h.id,{breed:d.target.value})}>
                              ${xt.map(d=>a`<option value=${d} ?selected=${(h.breed??"labrador")===d}>${this.t(`pet_breed_${d}`)}</option>`)}
                            </select>`:p}
                        <input type="text" maxlength="30" .value=${h.name} placeholder=${this.t("pet_name")} aria-label=${this.t("pet_name")} @change=${d=>c(h.id,{name:d.target.value.trim()})} />
                        <select aria-label=${this.t("pet_fur")} @change=${d=>c(h.id,{fur:d.target.value})}>
                          ${R[h.kind].map(d=>a`<option value=${d} ?selected=${h.fur===d}>${this.t(`pet_fur_${d}`)}</option>`)}
                        </select>
                        <select title=${this.t("pet_eyes")} aria-label=${this.t("pet_eyes")} @change=${d=>c(h.id,{eyes:d.target.value})}>
                          ${$t.map(d=>a`<option value=${d} ?selected=${(h.eyes??"dark")===d}>${this.t(`pet_eyes_${d}`)}</option>`)}
                        </select>
                        ${r.length>1?a`<select title=${this.t("pet_floor")} aria-label=${this.t("pet_floor")} @change=${d=>c(h.id,{floor_id:d.target.value||null})}>
                              ${r.map((d,n)=>a`<option value=${n===0?"":d.id} ?selected=${(h.floor_id??r[0].id)===d.id}>🏠 ${d.name}</option>`)}
                            </select>`:p}
                        <select
                          title=${this.t("pet_mode")}
                          aria-label=${this.t("pet_mode")}
                          @change=${d=>{let n=d.target.value==="static",f=this.building;o(g=>g.list=g.list.map(m=>m.id===h.id?Gt(m,n,Vt(f,m)):m))}}
                        >
                          <option value="roaming" ?selected=${!U(h)}>${this.t("pet_roaming")}</option>
                          <option value="static" ?selected=${U(h)}>${this.t("pet_static")}</option>
                        </select>
                        ${U(h)?a`<select title=${this.t("pet_pose")} aria-label=${this.t("pet_pose")} @change=${d=>c(h.id,et(h,{pose:d.target.value}))}>
                                ${vt.map(d=>a`<option value=${d} ?selected=${(q(h)[0]?.pose??"sit")===d}>${this.t(`pet_pose_${d}`)}</option>`)}
                              </select>
                              <select
                                title=${this.t("pet_turn")}
                                aria-label=${this.t("pet_turn")}
                                @change=${d=>{let n=d.target.value;c(h.id,et(h,{rotation:n===""?null:Number(n)}))}}
                              >
                                <option value="" ?selected=${q(h)[0]?.rotation==null}>${this.t("pet_turn_auto")}</option>
                                ${[0,45,90,135,180,225,270,315].map(d=>a`<option value=${d} ?selected=${q(h)[0]?.rotation===d}>${d}°</option>`)}
                              </select>
                              <span class="fp3d-sub">${this.t("pet_static_hint")}</span>`:p}
                        <button class="fp3d-btn" title=${this.t("delete")} @click=${()=>o(d=>d.list=d.list.filter(n=>n.id!==h.id))}>✕</button>
                      </div>`)}
                    ${i.length<8?a`<button class="fp3d-btn" @click=${()=>o(h=>h.list.push({id:`pet_${Date.now().toString(36)}`,kind:"cat",name:"",fur:R.cat[h.list.length%R.cat.length]}))}>+ ${this.t("pet_add")}</button>`:p}`:p}
            </div>`)}
    </section>`}funSwitch(t,e,i,s=!1){return a`<div class="fp3d-ext-season"><span>${e}</span><button type="button" class="fp3d-ext-sw" role="switch" aria-checked=${t} aria-label=${e} ?disabled=${s} @click=${()=>i(!t)}></button></div>`}renderSeasons(){let t=this.seasonDatesPart;return t||import("./home-3d-editor-season-dates-2PKMFUPY.js").then(e=>(this.seasonDatesPart=e,this.requestUpdate())),t?.seasonsCard({building:this.building,editor:this.isEditor&&!!this.building,lang:this.hass?.language,h12:Dt(this.hass?.locale,this.hass?.language),open:this._open,undo:this._undo,setUndo:e=>{clearTimeout(this.undoTimer),this._undo=e,e&&(this.undoTimer=setTimeout(()=>this._undo=null,8e3))},t:(e,i)=>this.t(e,i),toggle:e=>this.toggleOpen(e),funSwitch:(e,i,s,r)=>this.funSwitch(e,i,s,r),edit:e=>this.editBuilding(e)})}renderModules(){let t=this.hass,e=t&&this.building?Et():[];return!t||!e.length?p:e.map(i=>{let s=kt().find(l=>l.id===i),r=s?O(s,t.language??"en").replace(/^(Modul|Module):\s*/i,""):i,o=`mod:${i}`,c=this._open.has(o);return a`<section class="fp3d-ext-card fp3d-ext-module" id=${`ext-${i}`} data-ext="modules">
        <h3>${r}</h3>
        <button class="fp3d-link fp3d-ext-setting" aria-expanded=${c} @click=${()=>this.toggleOpen(o)}>${this.t("ext_module_settings")} ${c?"\u25B4":"\u25BE"}</button>
        ${c?a`<fp3d-editor
              class="fp3d-ext-fields"
              .topic=${`module:${i}`}
              .hass=${t}
              .building=${this.building}
              .canEdit=${this.canEdit}
              .packs=${this.packs}
              .narrow=${!0}
              @building-changed=${l=>{l.stopPropagation(),this.dispatchEvent(new CustomEvent("building-edit",{detail:l.detail.building,bubbles:!0,composed:!0}))}}
            ></fp3d-editor>`:p}
      </section>`})}renderItems(){if(!this.isEditor)return p;let t=C(this.packs).length;return a`<section class="fp3d-ext-card" data-ext="items">
      <h3>${this.t("own_items_title")}</h3>
      <p class="fp3d-sub">${this.t("own_items_hint",{n:t})}</p>
      <button class="fp3d-btn fp3d-primary fp3d-pack-import" @click=${()=>this.openItemEditor()}>${this.t("own_items_open")}</button>
      ${this._itemsError?a`<p class="fp3d-sub fp3d-pack-error">${this._itemsError}</p>`:p}
    </section>`}renderKits(){if(!this.isEditor)return p;let t=C(this.packs).filter(e=>e.kit).length;return a`<section class="fp3d-ext-card" data-ext="kits" id="ext-kits">
      <h3>${this.t("kit_title")}</h3>
      <p class="fp3d-sub">${this.t("kit_ext_hint",{n:t})}</p>
      <div class="fp3d-ext-kits">
        ${Xt.map(e=>a`<button class="fp3d-btn fp3d-primary" @click=${()=>this.openKits(e.id)}><span aria-hidden="true">${e.icon}</span> ${this.t("kit_new",{kit:this.t(`kit_${e.id}`)})}</button>`)}
        ${t?a`<button class="fp3d-btn" @click=${()=>this.openKits(null)}>${this.t("kit_open_list")}</button>`:p}
      </div>
      ${this._kitsError?a`<p class="fp3d-sub fp3d-pack-error">${this._kitsError}</p>`:p}
    </section>`}async openKits(t){let e=this.hass;if(e)try{(await ke()).openKitEditor({hass:e,hassSource:()=>this.hass,t:(s,r)=>A(this.hass,s,r),items:C(this.packs),building:this.building??null,floorId:$e(this.building?.floors??[],t),changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),...t?{kit:t}:{},from:this,place:(s,r)=>{zt(e,s.map(o=>o.type)),this.editBuilding(o=>{let c=o.floors.find(l=>l.id===r)??o.floors[0];c&&ve(c,s)})}}),this._kitsError=null}catch(i){this._kitsError=String(i?.message??i)}}async openItemEditor(){let t=this.hass;if(t)try{(await qe()).openItemEditor({hass:t,hassSource:()=>this.hass,t:(i,s)=>A(this.hass,i,s),items:C(this.packs),kinds:E,rooms:N,roles:Wt,changed:()=>this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0})),from:this}),this._itemsError=null}catch(e){this._itemsError=String(e?.message??e)}}renderPacks(){let t=(this.packs??[]).filter(i=>!i.custom&&i.kind!=="language"),e=t.reduce((i,s)=>i+s.items.length,0);return a`<section class="fp3d-ext-card" data-ext="packs">
      <h3>${this.t("packs")}</h3>
      ${this.summaryBar("packs",[{n:t.length,label:this.t("ext_sum_packs",{items:e}),tone:"ok"}])}
      ${(this._open.has("packs")?t:[]).map(i=>a`<div class="fp3d-pack">
          <div>
            <b>${O(i,this.hass?.language??"de")}</b>
            <span class="fp3d-sub">${this.t("pack_by",{publisher:i.publisher,n:i.items.length})}</span>
            ${i.licence||i.release&&i.release>1?a`<span class="fp3d-sub">${[i.licence?this.t("pack_licence",{licence:i.licence}):"",i.release&&i.release>1?`v${i.release}`:""].filter(Boolean).join(" \xB7 ")}</span>`:p}
            ${this.renderOrigin(i)} ${this.renderPackUpdate(i)}
          </div>
          ${i.bundled?a`<span class="fp3d-sub">${this.t("pack_bundled")}</span>`:a`<button class="fp3d-btn fp3d-danger" @click=${()=>this.deletePack(i)}>${this.t("pack_remove")}</button>`}
        </div>`)}

      <label class="fp3d-btn fp3d-pack-import">
        ${this.t("pack_import")}
        <input type="file" accept=".fp3dpack,.json,application/json" multiple hidden @change=${i=>this.importPackFile(i)} />
      </label>
      <label class="fp3d-btn fp3d-pack-import">
        ${this.t("pack_import_folder")}
        <input type="file" webkitdirectory multiple hidden @change=${i=>this.importPackFolder(i)} />
      </label>
      ${this.isEditor?a`<form class="fp3d-pack-url" @submit=${i=>this.installFromUrl(i)}>
            <input
              type="url"
              inputmode="url"
              .value=${this._packUrl}
              placeholder="https://github.com/owner/repo/tree/main/publisher.pack"
              aria-label=${this.t("pack_install_url")}
              ?disabled=${this._installing}
              @input=${i=>this._packUrl=i.target.value}
            />
            <button class="fp3d-btn" type="submit" ?disabled=${this._installing||!this._packUrl.trim()}>
              ${this._installing?this.t("pack_installing"):this.t("pack_install_url")}
            </button>
          </form>`:p}
      ${this.renderPreview()}
      ${this._packMsg?a`<p class="fp3d-sub ${this._packMsg.ok?"fp3d-notice":"fp3d-pack-error"}">${this._packMsg.text}</p>`:p}
      <p class="fp3d-sub">${this.t("packs_hint")}</p>
    </section>`}renderLanguages(){let t=(this.packs??[]).filter(i=>i.kind==="language"),e=Z(this.hass?.language);return a`<section class="fp3d-ext-card" data-ext="languages">
      <h3>${this.t("languages")}</h3>
      ${t.length?p:a`<p class="fp3d-sub">${this.t("lang_pack_none")}</p>`}
      ${t.map(i=>a`<div class="fp3d-pack">
          <div>
            <b lang=${i.language??p}>${i.name}</b>
            <span class="fp3d-sub">${this.t("lang_pack_texts",{language:i.language??"?",n:i.texts??0,publisher:i.publisher})}${i.language===e?` \xB7 ${this.t("lang_pack_shown")}`:""}</span>
            ${i.licence||i.release&&i.release>1?a`<span class="fp3d-sub">${[i.licence?this.t("pack_licence",{licence:i.licence}):"",i.release&&i.release>1?`v${i.release}`:""].filter(Boolean).join(" \xB7 ")}</span>`:p}
            ${this.renderOrigin(i)} ${this.renderPackUpdate(i)}
          </div>
          ${i.bundled?a`<span class="fp3d-sub">${this.t("pack_bundled")}</span>`:this.isEditor?a`<button class="fp3d-btn fp3d-danger" @click=${()=>this.deletePack(i)}>${this.t("pack_remove")}</button>`:p}
        </div>`)}
      <p class="fp3d-sub">${this.t("languages_hint")}</p>
    </section>`}importedText(t){if(t.kind==="language"){let e=this.t("lang_pack_imported",{name:t.name,language:t.language??"?",n:t.texts??0});return t.placeholders?.length?`${e} \xB7 ${this.t("pp_warn_placeholders",se(t.placeholders))}`:e}return this.t("pack_imported",{name:t.name,publisher:t.publisher,n:t.items})}async languageChanged(t){this.hass&&t&&t===Z(this.hass.language)&&await wt(this.hass.language,this.hass,!0)}renderOrigin(t){let e=mt(t);return e?a`<span class="fp3d-sub">${this.t("pack_from")} <a href=${e.url} target="_blank" rel="noreferrer noopener">${e.label}</a></span>`:p}async installFromUrl(t){t.preventDefault();let e=this._packUrl.trim();!e||!this.hass||await this.review(e)}async review(t){if(!(!this.hass||this._installing)){this._installing=!0,this._packMsg=null,this._preview=null;try{this._preview=await Tt(this.hass,t)}catch(e){e?.code==="unknown_command"?(this._installing=!1,await this.install(t)):this._packMsg={ok:!1,text:this.packError(e)}}finally{this._installing=!1}}}async install(t,e){if(this.hass){this._installing=!0;try{let i=this.hass,s=await B(r=>Mt(i,t,r,e),this.askConfirm);if(!s)return;this._preview=null,this._packUrl="",this._packMsg={ok:!0,text:this.importedText(s)},await this.languageChanged(s.language),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}catch(i){this._preview=null,this._packMsg={ok:!1,text:this.packError(i)}}finally{this._installing=!1}}}renderPreview(){let t=this._preview;if(!t)return p;let e=this.hass?.language??"de",i=t.installed!==null,s=t.changes,r=t.pack.kind==="language",o=(c,l)=>l.length?a`<li><b>${this.t(c,{n:l.length})}</b>: ${l.slice(0,12).map(h=>re(h,e)).join(", ")}${l.length>12?" \u2026":""}</li>`:p;return a`<div class="fp3d-preview" role="group" aria-label=${this.t("pp_title")}>
      <b>${i?this.t("pp_update",{name:t.pack.name,from:t.installed.release,to:t.pack.release}):this.t("pp_install",{name:t.pack.name,release:t.pack.release})}</b>
      ${t.pack.note?a`<span class="fp3d-sub fp3d-upd-note">${t.pack.note}</span>`:p}
      <span class="fp3d-sub">${r?this.t("lang_pack_texts",{language:t.pack.language??"?",n:t.pack.texts??0,publisher:t.pack.publisher}):this.t("pack_by",{publisher:t.pack.publisher,n:t.pack.items})} · ${this.t("pack_licence",{licence:t.pack.licence})}</span>
      <span class="fp3d-sub">
        ${this.t("pp_from")}
        <a href=${t.origin.url} target="_blank" rel="noreferrer noopener">${t.origin.owner}/${t.origin.repo}${t.origin.folder?`/${t.origin.folder}`:""} @ ${t.origin.ref}</a>
        · ${this.t("pp_commit")} <code>${j(t.origin.commit)}</code>${t.installed?.commit?a` (${this.t("pp_now")} <code>${j(t.installed.commit)}</code>)`:p}
      </span>
      ${t.warnings.map(c=>a`<span class="fp3d-sub fp3d-pack-error">${this.t(`pp_warn_${c}`,ae(t))}</span>`)}
      ${ne(t)?a`<span class="fp3d-sub">${i?this.t(r?"pp_nothing_texts":"pp_nothing"):this.t("pp_empty")}</span>`:a`<ul>
            ${o("pp_added",s.added)} ${o("pp_changed",s.changed)} ${o("pp_removed",s.removed)}
          </ul>
          <span class="fp3d-sub">${this.t(r?"pp_unchanged_texts":"pp_unchanged",{n:s.unchanged})}</span>`}
      ${i&&!r&&(s.changed.length||s.removed.length)?a`<span class="fp3d-sub">${this.t("pp_placed_hint")}</span>`:p}
      <span class="fp3d-pack-tools">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._installing} @click=${()=>{this.install(t.origin.url,t.origin.commit)}}>
          ${i?this.t("pp_do_update"):this.t("pp_do_install")}
        </button>
        <button class="fp3d-btn" ?disabled=${this._installing} @click=${()=>this._preview=null}>${this.t("cancel")}</button>
      </span>
    </div>`}async importPackFile(t){let e=t.target,i=[...e.files??[]];if(e.value="",!i.length||!this.hass)return;let s=[],r=[];for(let c of i)try{let l=this.hass,h=await c.text(),d=await B(n=>Lt(l,h,n),this.askConfirm);if(!d)continue;s.push(this.importedText(d))}catch(l){r.push(`${c.name}: ${this.packError(l)}`)}s.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}));let o=i.length>1?[this.t("packs_imported_n",{n:s.length,total:i.length})]:[];this._packMsg={ok:r.length===0,text:[...o,...s,...r].join(" \xB7 ")}}async importPackFolder(t){let e=t.target,i=[...e.files??[]];if(e.value="",!i.length||!this.hass)return;let s=new Map(i.map(h=>[h.webkitRelativePath||h.name,h])),r=Ne([...s.keys()]);if(!r.length){this._packMsg={ok:!1,text:this.t("pack_error_no_pack")};return}let o=[],c=[];for(let h of r){let d=h.root||i[0].webkitRelativePath.split("/")[0]||"pack";if(h.refused.length){c.push(`${d}: ${this.t("pack_error_not_data",{detail:h.refused.join(", ")})}`);continue}try{let n={};for(let[m,k]of h.files)n[m]=await s.get(k).text();let f=this.hass,g=await B(m=>Pt(f,n,m),this.askConfirm);if(!g)continue;o.push(this.importedText(g)),await this.languageChanged(g.language)}catch(n){c.push(`${d}: ${this.packError(n)}`)}}o.length&&this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}));let l=r.length>1?[this.t("packs_imported_n",{n:o.length,total:r.length})]:[];this._packMsg={ok:c.length===0,text:[...l,...o,...c].join(" \xB7 ")}}packError(t){return xe(this.hass,t)}async deletePack(t){if(!(!this.hass||!await this.ask(this.t("pack_remove_confirm",{name:O(t,this.hass?.language??"de")}),this.t("delete"),!0))){try{await It(this.hass,t.id)}catch(e){this._packMsg={ok:!1,text:this.t("pack_remove_failed",{error:St(e)})};return}this._packMsg=null,await this.languageChanged(t.language),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}))}}static styles=[_,H,$`
      .fp3d-sum {
        display: grid;
        gap: 6px;
        width: 100%;
        margin: 4px 0 8px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--fp3d-line, rgba(120, 190, 255, 0.22));
        background: rgba(4, 8, 18, 0.35);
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
      .fp3d-preview {
        display: grid;
        gap: 6px;
        padding: 12px;
        border-radius: 12px;
        border: 1px solid var(--fp3d-line, rgba(120, 190, 255, 0.22));
        background: rgba(4, 8, 18, 0.35);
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
      .fp3d-ext-head h2 {
        margin: 0;
        font-size: 22px;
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
      /* an active feature is marked by its tick and "active", not a cyan frame on every card (#88) */
      .fp3d-ext-on {
        border-color: var(--fp3d-line);
      }
      .fp3d-ext-state {
        color: var(--fp3d-accent);
        font-weight: 600;
        font-size: 13px;
      }
      .fp3d-ext-link {
        color: var(--fp3d-accent);
        font-weight: 600;
        font-size: 13px;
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
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid var(--fp3d-line);
      }
      .fp3d-pack div {
        display: grid;
        gap: 2px;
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
      .fp3d-upd-when select,
      .fp3d-upd-when input {
        padding: 6px 10px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line, rgba(120, 190, 255, 0.25));
        background: rgba(4, 8, 18, 0.6);
        color: inherit;
        font: inherit;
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
    `]};v("fp3d-extensions",ht);
