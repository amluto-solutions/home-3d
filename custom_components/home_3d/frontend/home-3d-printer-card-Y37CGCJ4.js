import{a as L}from"./home-3d-chunk-GCMKRQZG.js";import{a as R,f as K,g as w,s as T,t as k}from"./home-3d-chunk-KAJM2UWL.js";import"./home-3d-chunk-NKUBODKM.js";import"./home-3d-chunk-BRZGXYMO.js";import"./home-3d-chunk-CBX73LVT.js";import"./home-3d-chunk-SEVPU75V.js";import{c as U,e as B}from"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-6HG4MOCV.js";import{h as D}from"./home-3d-chunk-7OLEUUYU.js";import{c as C,f as i,i as o,k as M}from"./home-3d-chunk-4Q6ENJLS.js";import"./home-3d-chunk-YMBYSK56.js";var V=1e4;function Y(c,t){return t>0?`${c}${c.includes("?")?"&":"?"}_=${t}`:c}var q=i`<style>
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
  fp3d-printer-card .p-ams { margin-top: 8px; min-width: 0; }
  fp3d-printer-card .p-ams-h { display: flex; justify-content: space-between; gap: 8px; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
  fp3d-printer-card .p-ams-h span:last-child { text-transform: none; letter-spacing: 0; white-space: nowrap; }
  fp3d-printer-card .p-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-top: 4px; }
  fp3d-printer-card .p-slot { display: grid; justify-items: center; gap: 2px; min-width: 0; min-height: 44px; padding: 5px 2px 4px; border: 1px solid rgba(160, 240, 255, 0.22); border-radius: 8px; background: rgba(8, 16, 34, 0.4); color: inherit; font: inherit; font-size: 10px; line-height: 1.2; cursor: pointer; transition: border-color 0.2s ease, background-color 0.2s ease; }
  fp3d-printer-card .p-slot[aria-expanded="true"] { background: rgba(60, 130, 190, 0.35); border-color: rgba(160, 240, 255, 0.7); }
  fp3d-printer-card .p-slot.now { border-color: #4dff80; }
  fp3d-printer-card .p-slot:focus-visible { outline: 2px solid #8ff0ff; outline-offset: 2px; }
  fp3d-printer-card .p-slot span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  fp3d-printer-card .p-reel { position: relative; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.75); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.45); box-sizing: border-box; }
  fp3d-printer-card .p-reel i { display: grid; place-items: center; width: 12px; height: 12px; border-radius: 50%; background: #0b1626; color: #fff; font-size: 8px; font-style: normal; font-weight: 700; }
  fp3d-printer-card .p-reel.empty { border-style: dashed; border-color: rgba(160, 240, 255, 0.5); box-shadow: none; }
  fp3d-printer-card .p-reel.empty i { background: none; }
  fp3d-printer-card .p-slot-d { margin-top: 6px; padding: 6px 8px; border-radius: 8px; background: rgba(8, 16, 34, 0.5); font-size: 11px; }
  fp3d-printer-card .p-slot-d > b { display: block; font-size: 12px; overflow-wrap: anywhere; }
  fp3d-printer-card .p-slot-d .fp3d-holo-plants { margin-top: 4px; }
  fp3d-printer-card .p-open { margin-top: 6px; min-height: 32px; padding: 4px 10px; border: 1px solid rgba(160, 240, 255, 0.4); border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .fp3d-printer-phase-paused { color: #ffb833; }
  .fp3d-printer-phase-error { color: #ff6a5a; }
  .fp3d-printer-phase-idle, .fp3d-printer-phase-offline, .fp3d-printer-phase-finished { color: #aee9ff; }
  @media (prefers-reduced-motion: reduce) { fp3d-printer-card .fp3d-holo-car-bar i { transition: none; } }
</style>`;function F(c){if(!c.length)return"repeating-linear-gradient(45deg, #5b6470 0 3px, #39414f 3px 6px)";if(c.length===1)return c[0];let t=360/c.length;return`conic-gradient(${c.map((e,r)=>`${e} ${Math.round(r*t)}deg ${Math.round((r+1)*t)}deg`).join(", ")})`}var z=class extends M{static properties={hass:{attribute:!1},info:{attribute:!1},name:{attribute:!1},open:{type:Boolean},ro:{type:Boolean},zoom:{type:Boolean,reflect:!0},_tick:{state:!0},_failed:{state:!0},_slot:{state:!0}};timer;constructor(){super(),this.info=null,this._slot=null,this.name="",this.ro=!1,this.open=!0,this.zoom=!1,this._tick=0,this._failed=new Set}createRenderRoot(){return this}connectedCallback(){super.connectedCallback(),this.timer=setInterval(()=>{document.visibilityState==="visible"&&!this.closest("[hidden]")&&this._tick++},V)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.timer)}shouldUpdate(t){if(t.size!==1||!t.has("hass"))return!0;let e=t.get("hass"),r=[...Object.values(this.info?.entities??{}),...this.info?.ams??[]];return!e||r.some(p=>p&&e.states[p]!==this.hass?.states[p])}t(t,e){return D(this.hass,t,e)}failed(t){this._failed=new Set([...this._failed,t])}send(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}pic(t,e,r,p=e){let a=l=>l.stopPropagation();return i`<button type="button" class="p-pic" title=${t} aria-label=${t} @click=${l=>(a(l),r())} @keydown=${a}>
      <img class="fp3d-holo-cover" src=${e} alt="" @error=${()=>this.failed(p)} />
    </button>`}renderUnit(t){let e=f=>{let d=f?this.hass.states[f]:void 0;return d&&d.state!=="unavailable"&&d.state!=="unknown"?d:void 0},r=f=>{let d=e(f);if(!d)return"";let u=Number(d.state);return`${Number.isFinite(u)?Math.round(u):d.state} ${String(d.attributes.unit_of_measurement??"")}`.trim()},p=r(t.humidity)||(e(t.humidityIndex)?`${e(t.humidityIndex).state} / 5`:""),a=e(t.drying)?.state==="on",l=a?r(t.dryingLeft):"",n=[p?`\u{1F4A7} ${p}`:"",r(t.temperature),a?`${this.t("ams_drying")}${l?` ${l}`:""}`:""].filter(Boolean).join(" \xB7 "),m=t.slots.find(f=>f.id===this._slot);return i`<div class="p-ams">
      <div class="p-ams-h"><span>${t.external?this.t("ams_external"):`${this.t("ams_unit",{n:t.number})}${!t.model||/^ams$/i.test(t.model)?"":` \xB7 ${t.model}`}`}</span><span>${n}</span></div>
      <div class="p-slots">${t.slots.map(f=>this.renderSlot(f,!!t.external&&t.slots.length===1))}</div>
      ${m?this.renderSlotDetails(m,!!t.external&&t.slots.length===1):o}
    </div>`}renderSlot(t,e=!1){let r=t.state==="offline"?this.t("printer_offline"):t.state==="empty"?this.t("ams_empty"):t.type||t.name||this.t("ams_unknown"),p=[e?this.t("ams_external"):this.t("ams_slot",{n:t.number}),t.state==="loaded"&&t.name||r,t.remain!==null?`${t.remain} %`:"",t.active?this.t("ams_active"):""].filter(Boolean).join(", "),a=l=>{l.stopPropagation(),this._slot=this._slot===t.id?null:t.id};return i`<button type="button" class="p-slot ${t.active?"now":""}" title=${p} aria-label=${p} aria-expanded=${this._slot===t.id?"true":"false"} @click=${a} @keydown=${l=>l.stopPropagation()}>
      <span class="p-reel ${t.state==="loaded"?"":"empty"}" style=${t.state==="loaded"?`background:${F(t.colors)}`:""}>${e?o:i`<i>${t.number}</i>`}</span>
      <span>${r}</span>${t.remain!==null?i`<span>${t.remain} %</span>`:o}
    </button>`}renderSlotDetails(t,e=!1){let r=t.state==="offline"?this.t("printer_offline"):t.state==="empty"?this.t("ams_empty"):null,p=r?[]:[["ams_left",t.remain===null&&t.grams===null?this.t("ams_no_amount"):[t.remain!==null?`${t.remain} %`:"",t.grams!==null?`${t.grams} g`:""].filter(Boolean).join(" \xB7 ")],["ams_colour",t.colors.length||t.colorName?i`${t.colors.map(a=>i`<i class="p-swatch" style="background:${a}"></i>`)}${t.colorName||t.colors.map(a=>a.toUpperCase()).join(", ")}`:null],["printer_nozzle",t.nozzle?`${t.nozzle[0]}\u2013${t.nozzle[1]} \xB0C`:null],["ams_dry",t.dry?`${t.dry.temp} \xB0C \xB7 ${t.dry.hours} h`:null],["ams_k",t.k!==null?String(Math.round(t.k*1e3)/1e3):null],["ams_diameter",t.diameter!==null?`${t.diameter} mm`:null]];return i`<div class="p-slot-d">
      <b>${e?this.t("ams_external"):this.t("ams_slot",{n:t.number})} · ${r??(t.name||t.type||this.t("ams_unknown"))}</b>
      ${t.active||t.loaded?i`<span>● ${this.t(t.active?"ams_active":"ams_loaded")}</span>`:o}
      ${p.length?i`<div class="fp3d-holo-plants">${p.filter(([,a])=>a!==null).map(([a,l])=>i`<span>${this.t(a)}</span><b>${l}</b>`)}</div>`:o}
      <button type="button" class="p-open" @click=${a=>(a.stopPropagation(),this.send("printer-camera",t.id))} @keydown=${a=>a.stopPropagation()}>${this.t("ams_open")}</button>
    </div>`}render(){let t=this.info,e=this.hass;if(!t||!e)return o;let r=t.entities,p=t.phase==="printing"||t.phase==="paused",a=p&&r.progress?K(e.states[r.progress]):null,l=a===null?null:Math.round(a*100),n=T(e,r,t.phase),m=U(e),f=s=>`${new Date(s).toDateString()!==new Date().toDateString()?`${new Date(s).toLocaleDateString(e.language,{weekday:"short"})} `:""}${B(s,m)}`,d=t.phase==="paused"?"#ffb833":"#4dff80",u=n.remaining!==null?`${this.t("printer_remaining")} ${k(n.remaining)}`:"",x=r.camera?w(e.states[r.camera]):null,y=r.picture?w(e.states[r.picture]):null,g=x&&!this._failed.has(x)?x:null,b=y&&!this._failed.has(y)?y:null,$=r.light?e.states[r.light]:void 0,S=$&&$.state!=="unavailable"&&$.state!=="unknown"?$.state==="on":null,v=s=>s?`${Math.round(s.value)} ${s.unit}`:null,E=R(e,t.linked,t.binds),j=[["printer_elapsed",n.elapsed!==null?k(n.elapsed):null],["printer_finish",n.finishAt!==null?f(n.finishAt):null],["printer_nozzle",v(n.nozzle)],["printer_bed",v(n.bed)],["printer_chamber_temp",v(n.chamber)],["printer_filament",n.filament&&!E.some(s=>s.slots.some(h=>h.active))?i`${n.filament.color?i`<i class="p-swatch" style="background:${n.filament.color}"></i>`:o}${n.filament.name||n.filament.color}`:null],["printer_light",S===null?null:this.t(S?"state_on":"state_off")]].filter(([,s])=>s!==null),_=n.layer!==null?`${this.t("printer_layer")} ${n.layer}${n.layers!==null?` / ${n.layers}`:""}`:"",A=()=>this.send("printer-fold"),I=s=>s.stopPropagation(),P=(s,h,N,H)=>i`<button class=${s} title=${h} aria-label=${h} @click=${O=>(I(O),H())} @keydown=${I}>${N}</button>`;return i`${q}<div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
      <div class="fp3d-holo-head" role="button" tabindex="0" aria-expanded=${this.open?"true":"false"} @click=${A} @keydown=${L(A)}>
        <span class="fp3d-holo-htext"><span title=${this.name}>${t.unit?"\u{1F9F5}":"\u{1F5A8}"} ${this.name}</span><span class="fp3d-holo-live fp3d-printer-phase-${t.phase}">${p?"\u25CF ":""}${t.status||this.t("printer_no_status")}</span></span>${this.zoom?o:P("fp3d-holo-hide fp3d-holo-zoom",this.t("holo_zoom"),"\u2922",()=>this.send("printer-zoom"))}${this.ro||this.zoom?o:P("fp3d-holo-hide fp3d-holo-close",this.t("card_close"),"\u2715",()=>this.send("printer-hide"))}
      </div>
      ${p?i`<div class="fp3d-holo-car-main">
              <b class=${t.phase} style="color:${d}">${l!==null?`${l} %`:"\u2013"}</b><span>${u}</span>
            </div>
            ${l!==null?i`<div class="fp3d-holo-car-bar" role="progressbar" aria-label=${this.t("printer_progress")} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${l}>
                  <i style="width:${Math.max(2,Math.min(100,l))}%;background:${d}"></i>
                </div>`:o}`:o}
      ${this.open?i`${n.job||_?i`<div class="p-track">${n.job?i`<b title=${n.job}>${n.job}</b>`:o}${_?i`<span>${_}</span>`:o}</div>`:o}
          ${b||g?i`<div class="p-pics">
                ${b?i`<figure>${this.pic(this.t("printer_picture_open"),b,()=>this.send("printer-zoom"))}<figcaption>${this.t("printer_picture")}</figcaption></figure>`:o}
                ${g?i`<figure class=${b?"p-inset":""}>${this.pic(this.t("printer_camera_open"),Y(g,this._tick),()=>this.send("printer-camera",r.camera),g)}<figcaption>● ${this.t("printer_camera")}</figcaption></figure>`:o}
              </div>`:o}
          ${j.length?i`<div class="fp3d-holo-plants">${j.map(([s,h])=>i`<span>${this.t(s)}</span><b>${h}</b>`)}</div>`:o}
          ${E.map(s=>this.renderUnit(s))}`:o}
      </div>`}};C("fp3d-printer-card",z);export{z as Fp3dPrinterCard,Y as freshPicture,F as reelPaint};
