import{b as F}from"./home-3d-chunk-QK3GNTAZ.js";import{a as j,b as H}from"./home-3d-chunk-XJUO5Q3Q.js";import"./home-3d-chunk-IECZPTCN.js";import"./home-3d-chunk-OA2ZLIM7.js";import{l as P,o as M}from"./home-3d-chunk-5QVEYHTB.js";import{a as x}from"./home-3d-chunk-RDPCVIAA.js";import"./home-3d-chunk-ZIIWH7N4.js";import{k as I}from"./home-3d-chunk-PJW7NL4B.js";import"./home-3d-chunk-AHE7W2ZG.js";import{Y as C,b as R,c as E,d as h,e as S,f as T,l as B,w as m}from"./home-3d-chunk-QP46HDZF.js";import{c as V,d as D}from"./home-3d-chunk-Y7BGCJCC.js";import"./home-3d-chunk-PAIGCGDT.js";import{g as A}from"./home-3d-chunk-KEZ5JD6Y.js";import"./home-3d-chunk-CABUS5EF.js";import{c as k}from"./home-3d-chunk-IOMEUOWI.js";import{b as _,c as l,f as d,h as $}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-TFI2UC6U.js";function J(){return typeof BroadcastChannel=="function"}function O(r){try{return J()?new BroadcastChannel(`home-3d-mirror-${r}`):null}catch{return null}}var g=r=>typeof r=="string",Q=r=>r===null||typeof r=="string",Y=r=>typeof r=="number"&&Number.isFinite(r),W=r=>r==="auto"||r==="cut";function q(r){if(!r||typeof r!="object")return!1;let e=r;if(e.type==="bye")return!0;if(e.type!=="state"||!e.view||typeof e.view!="object")return!1;let t=e.view;if(!([t.home,t.floorId,t.furniture,t.device].every(Q)&&g(t.tool)&&g(t.theme)&&W(t.wallMode)&&typeof t.names=="boolean"&&typeof t.furnish=="boolean"&&Array.isArray(t.set)&&t.set.every(g)&&Y(t.packs)))return!1;if(e.building===void 0)return!0;let i=e.building;return!!i&&typeof i=="object"&&Array.isArray(i.floors)&&!!i.settings&&typeof i.settings=="object"}function p(r){return r==="roof"||r==="energy"}var X="home3d-recipes",u="packs",f=null;function L(){return f||(f=new Promise(r=>{try{if(typeof indexedDB>"u")return r(null);let e=indexedDB.open(X,1);e.onupgradeneeded=()=>e.result.createObjectStore(u),e.onsuccess=()=>r(e.result),e.onerror=()=>r(null),e.onblocked=()=>r(null)}catch{r(null)}}),f)}async function z(r){let e=await L();return e?new Promise(t=>{try{let o=e.transaction(u,"readonly").objectStore(u).get(r);o.onsuccess=()=>t(o.result&&typeof o.result.hash=="string"?o.result:null),o.onerror=()=>t(null)}catch{t(null)}}):null}var N={async read(r,e){let t=await z(r);return t&&t.hash===e?t.items:{}},async write(r,e,t){let o=await L();if(!o)return;let i=await z(r),n=i&&i.hash===e?i.items:{},c={hash:e,items:{...n,...Object.fromEntries(t.map(s=>[s.id,s]))}};try{o.transaction(u,"readwrite").objectStore(u).put(c,r)}catch{}}};var K=N;async function Z(r,e){let t=S().find(o=>o.id===r)?.hash;if(!t)return e;try{let o=await K.read(r,t),i=e.filter(n=>o[n]).map(n=>o[n]);return i.length&&h(r,t,i),e.filter(n=>!o[n])}catch{return e}}var ee=15,a=null,v=new Map;async function U(r,e){let t=[];for(let[o,i]of E(e))for(let n of i){let c=`${o}/${n}`,s=v.get(c);s||(s=te(r,o,n).finally(()=>v.delete(c)),v.set(c,s)),t.push(s)}await Promise.all(t)}function te(r,e,t){if(!a){let o={hass:r,wanted:new Map,done:Promise.resolve()};o.done=new Promise(i=>setTimeout(i,ee)).then(()=>re(o)),a=o}return a.wanted.set(e,(a.wanted.get(e)??new Set).add(t)),a.done}async function re(r){a===r&&(a=null),await Promise.all([...r.wanted].map(async([e,t])=>{try{let o=await Z(e,[...t]);if(!o.length)return;let i=await M(r.hass,e,o);h(e,i.hash,i.items),i.hash&&await K.write(e,i.hash,i.items).catch(()=>{})}catch{}}))}function G(r){let e=new Set;for(let t of r.floors)for(let o of t.furniture)for(let i of[o.type,o.vehicle,...(o.types??[]).map(n=>n.vehicle),...(o.rack?.slots??[]).map(n=>n.type)])i&&B(i)&&e.add(i);return[...e]}var ie=6e3,b=class extends ${static properties={hass:{attribute:!1},pairId:{attribute:!1},quality:{attribute:!1},_view:{state:!0},_doc:{state:!0},_packs:{state:!0},_gone:{state:!0},_full:{state:!0}};ch=null;waiting;packsAsked=null;recipesAsked=new Set;constructor(){super(),this.quality="auto",this._view=null,this._doc=null,this._packs=[],this._gone=!1,this._full=!1}connectedCallback(){super.connectedCallback(),j().then(()=>this.requestUpdate(),e=>console.error("Home 3D: the 3D view failed to load",e)),document.addEventListener("fullscreenchange",this.onFull),this.hasUpdated&&this.join()}firstUpdated(){this.join()}join(){if(!(this.ch||!this.isConnected)){if(this.ch=O(this.pairId),!this.ch){this._gone=!0;return}this.ch.onmessage=e=>this.onMessage(e.data),window.addEventListener("pagehide",this.leave),this.waiting=setTimeout(()=>this._gone=!0,ie),this.send({type:"hello"})}}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("fullscreenchange",this.onFull),this.leave()}onFull=()=>this._full=!!document.fullscreenElement;leave=()=>{clearTimeout(this.waiting),window.removeEventListener("pagehide",this.leave),this.send({type:"bye"}),this.ch?.close(),this.ch=null};send(e){try{this.ch?.postMessage(e)}catch{}}onMessage(e){if(q(e)){if(clearTimeout(this.waiting),e.type==="bye"){this._gone=!0;return}e.building&&(this._doc=e.building),this._view=e.view,this._gone=!1}}willUpdate(e){e.has("_doc")&&this._doc&&(T(this._doc.recipes),A(this._doc.settings.styles_custom)),this._view&&this.hass&&this._view.packs!==this.packsAsked&&this.loadPacks(this._view.packs),(e.has("_doc")||e.has("_packs"))&&this.fetchRecipes()}updated(e){let t=e.get("_view");t&&this._view&&p(t.tool)!==p(this._view.tool)&&setTimeout(()=>H(this.renderRoot)?.resetView(),250)}async loadPacks(e){this.packsAsked=e;try{let t=await P(this.hass);if(e!==this.packsAsked)return;R(t),this.recipesAsked.clear(),this._packs=t}catch(t){console.error("Home 3D: the library did not load in the 3D window",t)}}async fetchRecipes(){if(!this._doc||!this._packs.length)return;let e=G(this._doc).filter(t=>!m(t)&&!this.recipesAsked.has(t));if(e.length){for(let t of e)this.recipesAsked.add(t);await U(this.hass,e),this._doc&&e.some(t=>m(t))&&(this._doc={...this._doc})}}t(e){return I(this.hass,e)}toggleFull(){document.fullscreenElement?document.exitFullscreen().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}render(){let e=this._view,t=this._gone?this.t("mirror_gone"):e?null:this.t("mirror_wait"),o=!!e&&p(e.tool);return l`
      ${e&&this._doc?this.renderHouse(e,this._doc,o):d}
      <div class="fp3d-mirror-note" role="status" aria-live="polite">${t?l`<span>${t}</span>`:d}</div>
      <div class="fp3d-mirror-bar">
        ${e&&!o&&!this._gone?l`<div class="fp3d-seg">
              <button aria-pressed=${e.wallMode==="auto"} @click=${()=>this.send({type:"walls",mode:"auto"})}>${this.t("walls_auto")}</button>
              <button aria-pressed=${e.wallMode==="cut"} @click=${()=>this.send({type:"walls",mode:"cut"})}>${this.t("walls_cut")}</button>
            </div>`:d}
        ${document.fullscreenEnabled?l`<button class="fp3d-btn fp3d-mirror-full" aria-pressed=${this._full} title=${this.t("mirror_fullscreen_hint")} @click=${()=>this.toggleFull()}>${x("expand")} ${this.t("mirror_fullscreen")}</button>`:d}
      </div>
    `}renderHouse(e,t,o){return l`<fp3d-view3d
      .walkable=${!1}
      .pivotMark=${!0}
      .hass=${this.hass}
      .syncPace=${F}
      .home=${e.home}
      .building=${t}
      .canEdit=${!1}
      .noSettings=${!0}
      .packs=${this._packs}
      .floorId=${o?null:e.floorId}
      .roomId=${null}
      .wallMode=${o?"auto":e.wallMode}
      .explode=${!1}
      .roofOpens=${o?"1":"normal"}
      .markerMode=${"important"}
      .heatMode=${"none"}
      .theme=${e.theme}
      .showEnergy=${!1}
      .holograms=${e.tool==="energy"?!0:null}
      .flows=${!1}
      ?furnish=${e.furnish&&!this._gone}
      .furnishTypes=${e.tool==="energy"?C:e.tool==="roof"?[]:null}
      .selectedFurniture=${e.furniture}
      .selectedSet=${e.set}
      .selectedDevice=${e.device}
      .quality=${this.quality}
      .floorThumbs=${!1}
      .navButtons=${!0}
      .roomLabels=${e.names}
      .floorStack=${o?"stacked":"single"}
      .panelOpen=${!1}
      .alerts=${!1}
      .scenes=${!1}
      @furniture-select=${i=>this.send({type:"select",kind:"furniture",id:i.detail.id})}
      @device-select=${i=>this.send({type:"select",kind:"device",id:i.detail.id})}
      @furniture-move=${i=>this.send({type:"move",kind:"furniture",...i.detail})}
      @device-move=${i=>this.send({type:"move",kind:"device",...i.detail})}
      @floor-tap=${i=>this.send({type:"floor",floorId:i.detail.floorId})}
      @room-tap=${i=>this.send({type:"room",floorId:i.detail.floorId,roomId:i.detail.roomId})}
      @plan-change=${i=>i.preventDefault()}
    ></fp3d-view3d>`}static styles=[V,D,_`:host{position:fixed;inset:0;z-index:7;display:block;background:var(--fp3d-bg,#05070d)}fp3d-view3d{position:absolute;inset:0}.fp3d-mirror-note{position:absolute;top:64px;left:0;right:0;display:flex;justify-content:center;padding:0 16px;pointer-events:none;z-index:5}.fp3d-mirror-note span{max-width:560px;padding:8px 14px;border-radius:10px;background:rgba(8,12,24,0.9);border:1px solid var(--fp3d-accent,#22d3ee);color:#e6f6ff;font-size:14px;text-align:center}.fp3d-mirror-bar{position:absolute;top:12px;right:12px;z-index:5;display:flex;align-items:center;gap:8px}`]};k("fp3d-mirror-page",b);export{b as Fp3dMirrorPage};
