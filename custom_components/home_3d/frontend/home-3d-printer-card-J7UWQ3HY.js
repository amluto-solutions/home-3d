import{a as D,f as E,g as _,s as L,t as k}from"./home-3d-chunk-IZIAIGGE.js";import"./home-3d-chunk-TRNRHUAG.js";import{c as C,e as U}from"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-YVRDQLPA.js";import"./home-3d-chunk-CBX73LVT.js";import"./home-3d-chunk-YT73OB4C.js";import"./home-3d-chunk-RWQCAEYO.js";import"./home-3d-chunk-AHMWXJJM.js";import{h as M}from"./home-3d-chunk-AZFCSL5F.js";import"./home-3d-chunk-TWUMAB3W.js";import{c as j}from"./home-3d-chunk-WW7UBBRK.js";import{c as r,f as p,h as A}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-F67FBT3M.js";var R=1e4;function B(d,t){return t>0?`${d}${d.includes("?")?"&":"?"}_=${t}`:d}var T=r`<style>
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
  fp3d-printer-card .p-pic { display: block; width: 100%; padding: 0; border: 1px solid rgba(160, 240, 255, 0.3); border-radius: 8px; background: rgba(8, 16, 34, 0.5); overflow: hidden; }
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
  fp3d-printer-card .p-slot { display: grid; justify-items: center; gap: 2px; min-width: 0; min-height: 44px; padding: 5px 2px 4px; box-sizing: border-box; border: 1px solid rgba(160, 240, 255, 0.22); border-radius: 8px; background: rgba(8, 16, 34, 0.4); color: inherit; font: inherit; font-size: 10px; line-height: 1.2; transition: border-color 0.2s ease, background-color 0.2s ease; }
  fp3d-printer-card button { cursor: pointer; }
  /* the details of every slot lie on one another, one of them shown: the card keeps its size whichever is chosen */
  fp3d-printer-card .p-slot-ds { display: grid; }
  fp3d-printer-card .p-slot-ds > * { grid-area: 1 / 1; }
  fp3d-printer-card .p-slot-d.off { visibility: hidden; }
  fp3d-printer-card .p-slot[aria-pressed="true"] { background: rgba(60, 130, 190, 0.35); border-color: rgba(160, 240, 255, 0.7); }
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
</style>`;function K(d){if(!d.length)return"repeating-linear-gradient(45deg, #5b6470 0 3px, #39414f 3px 6px)";if(d.length===1)return d[0];let t=360/d.length;return`conic-gradient(${d.map((e,i)=>`${e} ${Math.round(i*t)}deg ${Math.round((i+1)*t)}deg`).join(", ")})`}var z=class extends A{static properties={hass:{attribute:!1},info:{attribute:!1},name:{attribute:!1},open:{type:Boolean},zoom:{type:Boolean,reflect:!0},head:{attribute:!1},slotId:{attribute:!1},_tick:{state:!0},_failed:{state:!0},_slot:{state:!0}};timer;constructor(){super(),this.info=null,this._slot=null,this.name="",this.head=null,this.slotId=null,this.open=!0,this.zoom=!1,this._tick=0,this._failed=new Set}createRenderRoot(){return this}connectedCallback(){super.connectedCallback(),this.timer=setInterval(()=>{document.visibilityState==="visible"&&!this.closest("[hidden]")&&this._tick++},R)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.timer)}shouldUpdate(t){if(t.size!==1||!t.has("hass"))return!0;let e=t.get("hass"),i=[...Object.values(this.info?.entities??{}),...this.info?.ams??[]];return!e||i.some(a=>a&&e.states[a]!==this.hass?.states[a])}t(t,e){return M(this.hass,t,e)}failed(t){this._failed=new Set([...this._failed,t])}openIn(t){this.dispatchEvent(new CustomEvent("printer-camera",{detail:t,bubbles:!0,composed:!0}))}pic(t,e,i=e,a=""){let s=r`<img class="fp3d-holo-cover" src=${e} alt=${t} @error=${()=>this.failed(i)} />`;return this.zoom&&a?r`<button type="button" class="p-pic" title=${t} aria-label=${t} @click=${()=>this.openIn(a)}>${s}</button>`:r`<div class="p-pic">${s}</div>`}renderUnit(t){let e=f=>{let l=f?this.hass.states[f]:void 0;return l&&l.state!=="unavailable"&&l.state!=="unknown"?l:void 0},i=f=>{let l=e(f);if(!l)return"";let u=Number(l.state);return`${Number.isFinite(u)?Math.round(u):l.state} ${String(l.attributes.unit_of_measurement??"")}`.trim()},a=i(t.humidity)||(e(t.humidityIndex)?`${e(t.humidityIndex).state} / 5`:""),s=e(t.drying)?.state==="on",c=s?i(t.dryingLeft):"",n=[a?`\u{1F4A7} ${a}`:"",i(t.temperature),s?`${this.t("ams_drying")}${c?` ${c}`:""}`:""].filter(Boolean).join(" \xB7 ");return r`<div class="p-ams">
      <div class="p-ams-h"><span>${t.external?this.t("ams_external"):`${this.t("ams_unit",{n:t.number})}${!t.model||/^ams$/i.test(t.model)?"":` \xB7 ${t.model}`}`}</span><span>${n}</span></div>
      <div class="p-slots">${t.slots.map(f=>this.renderSlot(f,!!t.external&&t.slots.length===1))}</div>
    </div>`}shownSlot(){let t=this.units.flatMap(e=>e.slots);return(t.find(e=>e.id===(this._slot??this.slotId))??t.find(e=>e.active)??t[0])?.id??null}units=[];renderSlot(t,e=!1){let i=t.state==="offline"?this.t("printer_offline"):t.state==="empty"?this.t("ams_empty"):t.type||t.name||this.t("ams_unknown"),a=[e?this.t("ams_external"):this.t("ams_slot",{n:t.number}),t.state==="loaded"&&t.name||i,t.remain!==null?`${t.remain} %`:"",t.active?this.t("ams_active"):""].filter(Boolean).join(", "),s=r`<span class="p-reel ${t.state==="loaded"?"":"empty"}" style=${t.state==="loaded"?`background:${K(t.colors)}`:""}>${e?p:r`<i>${t.number}</i>`}</span>
      <span>${i}</span>${t.remain!==null?r`<span>${t.remain} %</span>`:p}`;return this.zoom?r`<button type="button" class="p-slot ${t.active?"now":""}" title=${a} aria-label=${a} aria-pressed=${this.shownSlot()===t.id?"true":"false"} @click=${()=>this._slot=t.id}>${s}</button>`:r`<div class="p-slot ${t.active?"now":""}" data-slot=${t.id} role="img" aria-label=${a} title=${a}>${s}</div>`}renderSlotDetails(t,e=!1){let i=t.state==="offline"?this.t("printer_offline"):t.state==="empty"?this.t("ams_empty"):null,a=i?[]:[["ams_left",t.remain===null&&t.grams===null?this.t("ams_no_amount"):[t.remain!==null?`${t.remain} %`:"",t.grams!==null?`${t.grams} g`:""].filter(Boolean).join(" \xB7 ")],["ams_colour",t.colors.length||t.colorName?r`${t.colors.map(s=>r`<i class="p-swatch" style="background:${s}"></i>`)}${t.colorName||t.colors.map(s=>s.toUpperCase()).join(", ")}`:null],["printer_nozzle",t.nozzle?`${t.nozzle[0]}\u2013${t.nozzle[1]} \xB0C`:null],["ams_dry",t.dry?`${t.dry.temp} \xB0C \xB7 ${t.dry.hours} h`:null],["ams_k",t.k!==null?String(Math.round(t.k*1e3)/1e3):null],["ams_diameter",t.diameter!==null?`${t.diameter} mm`:null]];return r`<div class="p-slot-d ${t.id===this.shownSlot()?"":"off"}">
      <b>${e?this.t("ams_external"):this.t("ams_slot",{n:t.number})} · ${i??(t.name||t.type||this.t("ams_unknown"))}</b>
      ${t.active||t.loaded?r`<span>● ${this.t(t.active?"ams_active":"ams_loaded")}</span>`:p}
      ${a.length?r`<div class="fp3d-holo-plants">${a.filter(([,s])=>s!==null).map(([s,c])=>r`<span>${this.t(s)}</span><b>${c}</b>`)}</div>`:p}
      <button type="button" class="p-open" @click=${()=>this.openIn(t.id)}>${this.t("ams_open")}</button>
    </div>`}render(){let t=this.info,e=this.hass;if(!t||!e)return p;let i=t.entities,a=t.phase==="printing"||t.phase==="paused",s=a&&i.progress?E(e.states[i.progress]):null,c=s===null?null:Math.round(s*100),n=L(e,i,t.phase),f=C(e),l=o=>`${new Date(o).toDateString()!==new Date().toDateString()?`${new Date(o).toLocaleDateString(e.language,{weekday:"short"})} `:""}${U(o,f)}`,u=t.phase==="paused"?"#ffb833":"#4dff80",P=n.remaining!==null?`${this.t("printer_remaining")} ${k(n.remaining)}`:"",$=i.camera?_(e.states[i.camera]):null,x=i.picture?_(e.states[i.picture]):null,m=$&&!this._failed.has($)?$:null,g=x&&!this._failed.has(x)?x:null,b=i.light?e.states[i.light]:void 0,S=b&&b.state!=="unavailable"&&b.state!=="unknown"?b.state==="on":null,v=o=>o?`${Math.round(o.value)} ${o.unit}`:null,y=this.units=D(e,t.linked,t.binds),I=[["printer_elapsed",n.elapsed!==null?k(n.elapsed):null],["printer_finish",n.finishAt!==null?l(n.finishAt):null],["printer_nozzle",v(n.nozzle)],["printer_bed",v(n.bed)],["printer_chamber_temp",v(n.chamber)],["printer_filament",n.filament&&!y.some(o=>o.slots.some(h=>h.active))?r`${n.filament.color?r`<i class="p-swatch" style="background:${n.filament.color}"></i>`:p}${n.filament.name||n.filament.color}`:null],["printer_light",S===null?null:this.t(S?"state_on":"state_off")]].filter(([,o])=>o!==null),w=n.layer!==null?`${this.t("printer_layer")} ${n.layer}${n.layers!==null?` / ${n.layers}`:""}`:"";return r`${T}<div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
      ${this.head?.(t.unit?"\u{1F9F5}":"\u{1F5A8}",r`<span class="fp3d-holo-live fp3d-printer-phase-${t.phase}">${a?"\u25CF ":""}${t.status||this.t("printer_no_status")}</span>`)}
      ${a?r`<div class="fp3d-holo-car-main">
              <b class=${t.phase} style="color:${u}">${c!==null?`${c} %`:"\u2013"}</b><span>${P}</span>
            </div>
            ${c!==null?r`<div class="fp3d-holo-car-bar" role="progressbar" aria-label=${this.t("printer_progress")} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${c}>
                  <i style="width:${Math.max(2,Math.min(100,c))}%;background:${u}"></i>
                </div>`:p}`:p}
      ${this.open?r`${n.job||w?r`<div class="p-track">${n.job?r`<b title=${n.job}>${n.job}</b>`:p}${w?r`<span>${w}</span>`:p}</div>`:p}
          ${g||m?r`<div class="p-pics">
                ${g?r`<figure>${this.pic(this.t("printer_picture"),g)}<figcaption>${this.t("printer_picture")}</figcaption></figure>`:p}
                ${m?r`<figure class=${g?"p-inset":""}>${this.pic(this.t(this.zoom?"printer_camera_open":"printer_camera"),B(m,this._tick),m,i.camera)}<figcaption>● ${this.t("printer_camera")}</figcaption></figure>`:p}
              </div>`:p}
          ${I.length?r`<div class="fp3d-holo-plants">${I.map(([o,h])=>r`<span>${this.t(o)}</span><b>${h}</b>`)}</div>`:p}
          ${y.map(o=>this.renderUnit(o))}
          ${this.zoom?r`<div class="p-slot-ds">${y.map(o=>o.slots.map(h=>this.renderSlotDetails(h,!!o.external&&o.slots.length===1)))}</div>`:p}`:p}
      </div>`}};j("fp3d-printer-card",z);export{z as Fp3dPrinterCard,B as freshPicture,K as reelPaint};
