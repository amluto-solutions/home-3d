import{a as j}from"./home-3d-chunk-GCMKRQZG.js";import{e as M,f as v,r as L,s as y}from"./home-3d-chunk-WD5W4F2N.js";import"./home-3d-chunk-KUBGMP7X.js";import"./home-3d-chunk-AHED7VGJ.js";import"./home-3d-chunk-CBX73LVT.js";import"./home-3d-chunk-N4ENYALO.js";import{c as D,e as P}from"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-2IANUXJX.js";import{h as C}from"./home-3d-chunk-J6KM7YHV.js";import{c as I,f as i,i as s,k as A}from"./home-3d-chunk-23ANYEKV.js";import"./home-3d-chunk-C2DIKYHZ.js";var O=1e4;function V(c,t){return t>0?`${c}${c.includes("?")?"&":"?"}_=${t}`:c}var Y=i`<style>
  fp3d-printer-card.fp3d-holo[hidden] { display: none; }
  fp3d-printer-card .fp3d-holo-car-main b.paused { color: #ffb833 !important; }
  fp3d-printer-card .fp3d-holo-car-bar i { transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.4s ease; }
  fp3d-printer-card .p-track { display: grid; gap: 2px; margin-top: 7px; min-width: 0; }
  fp3d-printer-card .p-track b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  fp3d-printer-card .p-track span { font-size: 11px; opacity: 0.8; }
  fp3d-printer-card .p-pics { position: relative; margin-top: 7px; }
  fp3d-printer-card figure { min-width: 0; margin: 0; }
  fp3d-printer-card figure.p-inset { position: absolute; right: 5px; top: 5px; width: 40%; }
  fp3d-printer-card figure.p-inset .p-pic { border-color: rgba(160, 240, 255, 0.6); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5); }
  fp3d-printer-card figure.p-inset figcaption { position: absolute; left: 4px; bottom: 3px; margin: 0; font-size: 8px; text-shadow: 0 0 3px #000; pointer-events: none; }
  fp3d-printer-card .p-pic { display: block; width: 100%; padding: 0; border: 1px solid rgba(160, 240, 255, 0.3); border-radius: 8px; background: rgba(8, 16, 34, 0.5); overflow: hidden; cursor: zoom-in; }
  fp3d-printer-card .p-pic:focus-visible { outline: 2px solid #8ff0ff; outline-offset: 2px; }
  fp3d-printer-card .p-pic img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: contain; box-shadow: none; border-radius: 0; }
  fp3d-printer-card figcaption { margin-top: 2px; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
  fp3d-printer-card .fp3d-holo-plants { margin: 7px 0 0; }
  fp3d-printer-card .p-swatch { display: inline-block; width: 9px; height: 9px; margin-right: 4px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.6); vertical-align: -1px; }
  fp3d-printer-card[zoom] figure.p-inset { width: 32%; }
  fp3d-printer-card[zoom] .p-track b { white-space: normal; overflow-wrap: anywhere; }
  .fp3d-printer-phase-paused { color: #ffb833; }
  .fp3d-printer-phase-error { color: #ff6a5a; }
  .fp3d-printer-phase-idle, .fp3d-printer-phase-offline, .fp3d-printer-phase-finished { color: #aee9ff; }
  @media (prefers-reduced-motion: reduce) { fp3d-printer-card .fp3d-holo-car-bar i { transition: none; } }
</style>`,w=class extends A{static properties={hass:{attribute:!1},info:{attribute:!1},name:{attribute:!1},open:{type:Boolean},ro:{type:Boolean},zoom:{type:Boolean,reflect:!0},_tick:{state:!0},_failed:{state:!0}};timer;constructor(){super(),this.info=null,this.name="",this.ro=!1,this.open=!0,this.zoom=!1,this._tick=0,this._failed=new Set}createRenderRoot(){return this}connectedCallback(){super.connectedCallback(),this.timer=setInterval(()=>{document.visibilityState==="visible"&&!this.closest("[hidden]")&&this._tick++},O)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.timer)}shouldUpdate(t){if(t.size!==1||!t.has("hass"))return!0;let r=t.get("hass"),a=Object.values(this.info?.entities??{});return!r||a.some(o=>o&&r.states[o]!==this.hass?.states[o])}t(t){return C(this.hass,t)}failed(t){this._failed=new Set([...this._failed,t])}send(t,r){this.dispatchEvent(new CustomEvent(t,{detail:r,bubbles:!0,composed:!0}))}pic(t,r,a,o=r){let l=p=>p.stopPropagation();return i`<button type="button" class="p-pic" title=${t} aria-label=${t} @click=${p=>(l(p),a())} @keydown=${l}>
      <img class="fp3d-holo-cover" src=${r} alt="" @error=${()=>this.failed(o)} />
    </button>`}render(){let t=this.info,r=this.hass;if(!t||!r)return s;let a=t.entities,o=t.phase==="printing"||t.phase==="paused",l=o&&a.progress?M(r.states[a.progress]):null,p=l===null?null:Math.round(l*100),e=L(r,a,t.phase),R=D(r),K=n=>`${new Date(n).toDateString()!==new Date().toDateString()?`${new Date(n).toLocaleDateString(r.language,{weekday:"short"})} `:""}${P(n,R)}`,x=t.phase==="paused"?"#ffb833":"#4dff80",T=e.remaining!==null?`${this.t("printer_remaining")} ${y(e.remaining)}`:"",m=a.camera?v(r.states[a.camera]):null,b=a.picture?v(r.states[a.picture]):null,f=m&&!this._failed.has(m)?m:null,h=b&&!this._failed.has(b)?b:null,u=a.light?r.states[a.light]:void 0,_=u&&u.state!=="unavailable"&&u.state!=="unknown"?u.state==="on":null,g=n=>n?`${Math.round(n.value)} ${n.unit}`:null,k=[["printer_elapsed",e.elapsed!==null?y(e.elapsed):null],["printer_finish",e.finishAt!==null?K(e.finishAt):null],["printer_nozzle",g(e.nozzle)],["printer_bed",g(e.bed)],["printer_chamber_temp",g(e.chamber)],["printer_filament",e.filament?i`${e.filament.color?i`<i class="p-swatch" style="background:${e.filament.color}"></i>`:s}${e.filament.name||e.filament.color}`:null],["printer_light",_===null?null:this.t(_?"state_on":"state_off")]].filter(([,n])=>n!==null),$=e.layer!==null?`${this.t("printer_layer")} ${e.layer}${e.layers!==null?` / ${e.layers}`:""}`:"",z=()=>this.send("printer-fold"),S=n=>n.stopPropagation(),E=(n,d,B,H)=>i`<button class=${n} title=${d} aria-label=${d} @click=${U=>(S(U),H())} @keydown=${S}>${B}</button>`;return i`${Y}<div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
      <div class="fp3d-holo-head" role="button" tabindex="0" aria-expanded=${this.open?"true":"false"} @click=${z} @keydown=${j(z)}>
        <span class="fp3d-holo-htext"><span title=${this.name}>🖨 ${this.name}</span><span class="fp3d-holo-live fp3d-printer-phase-${t.phase}">${o?"\u25CF ":""}${t.status||this.t("printer_no_status")}</span></span>${this.ro?s:E("fp3d-holo-hide",this.t("printer_hide"),"\u2715",()=>this.send("printer-hide"))}${this.zoom?s:E("fp3d-holo-hide fp3d-holo-zoom",this.t("holo_zoom"),"\u2922",()=>this.send("printer-zoom"))}
      </div>
      ${o?i`<div class="fp3d-holo-car-main">
              <b class=${t.phase} style="color:${x}">${p!==null?`${p} %`:"\u2013"}</b><span>${T}</span>
            </div>
            ${p!==null?i`<div class="fp3d-holo-car-bar" role="progressbar" aria-label=${this.t("printer_progress")} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${p}>
                  <i style="width:${Math.max(2,Math.min(100,p))}%;background:${x}"></i>
                </div>`:s}`:s}
      ${this.open?i`${e.job||$?i`<div class="p-track">${e.job?i`<b title=${e.job}>${e.job}</b>`:s}${$?i`<span>${$}</span>`:s}</div>`:s}
          ${h||f?i`<div class="p-pics">
                ${h?i`<figure>${this.pic(this.t("printer_picture_open"),h,()=>this.send("printer-zoom"))}<figcaption>${this.t("printer_picture")}</figcaption></figure>`:s}
                ${f?i`<figure class=${h?"p-inset":""}>${this.pic(this.t("printer_camera_open"),V(f,this._tick),()=>this.send("printer-camera",a.camera),f)}<figcaption>● ${this.t("printer_camera")}</figcaption></figure>`:s}
              </div>`:s}
          ${k.length?i`<div class="fp3d-holo-plants">${k.map(([n,d])=>i`<span>${this.t(n)}</span><b>${d}</b>`)}</div>`:s}`:s}
      </div>`}};I("fp3d-printer-card",w);export{w as Fp3dPrinterCard,V as freshPicture};
