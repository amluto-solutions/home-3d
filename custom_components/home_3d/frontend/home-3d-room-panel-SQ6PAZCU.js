import{c as ft,h as ut}from"./home-3d-chunk-TNCX65SX.js";import{b as gt,c as bt}from"./home-3d-chunk-DYZMMTXU.js";import{c as mt,g as vt}from"./home-3d-chunk-3CQ74G26.js";import"./home-3d-chunk-5MCQ5WN7.js";import{j as K,q as G}from"./home-3d-chunk-X3OTFSNB.js";import{a as I}from"./home-3d-chunk-4XETVDKG.js";import{c as ht}from"./home-3d-chunk-FFH3YZ4Z.js";import"./home-3d-chunk-3DNPZZHE.js";import{g as j}from"./home-3d-chunk-FQOSMDH6.js";import"./home-3d-chunk-RIJ3P6SU.js";import"./home-3d-chunk-5FPOFXTM.js";import{a as tt}from"./home-3d-chunk-2KH6CEK2.js";import"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-LRQTG7OC.js";import"./home-3d-chunk-X4N25YTU.js";import"./home-3d-chunk-J76LUR23.js";import{d as L}from"./home-3d-chunk-5YSFIO5V.js";import"./home-3d-chunk-MOCKRVE5.js";import{B as M,O as ot,P as lt,Q as T,a as it,d as g,ea as B,f as x,g as st,h as H,k as nt,m as O,o as rt,p as at,q as C,u as v}from"./home-3d-chunk-YVRDQLPA.js";import"./home-3d-chunk-CBX73LVT.js";import{c as et}from"./home-3d-chunk-YT73OB4C.js";import"./home-3d-chunk-RWQCAEYO.js";import"./home-3d-chunk-AHMWXJJM.js";import{h as pt,i as k}from"./home-3d-chunk-AZFCSL5F.js";import{b as P}from"./home-3d-chunk-TWUMAB3W.js";import{t as dt,u as ct}from"./home-3d-chunk-PR7Y6H5V.js";import"./home-3d-chunk-CABUS5EF.js";import{c as X}from"./home-3d-chunk-WW7UBBRK.js";import{a as J,b as Q,c as r,f as p,h as Z}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-F67FBT3M.js";async function yt(d,t,e,i){let s=t?d.filter(a=>t.has(a)):[];return s.length?i(s.map(a=>P(e(a))).join(", ")):!0}function zt(d){return Object.values(d.states).filter(t=>t.entity_id.startsWith("vacuum.")&&!v(t)&&mt(t).cleanArea).map(t=>t.entity_id).sort()}async function Rt(d,t){if(!t)return[];let e=zt(d),i=await Promise.all(e.map(s=>vt(d,s)));return e.filter((s,a)=>i[a].some(([l])=>l===t))}function Ot(d,t,e){let i=d.areas?.[t]?.floor_id;return(i?e.find(a=>d.areas?.[st(d,a)??""]?.floor_id===i):void 0)??e[0]??null}function _t(d,t){return{domain:"vacuum",service:"clean_area",data:{entity_id:d,cleaning_area_id:[t]}}}async function $t(d,t,e){return e||!t?null:Ot(d,t,await Rt(d,t))}var wt=["lights","covers","climate","media","switches","cameras","sensors","scenes"],Pt={light:"lights",cover:"covers",climate:"climate",media:"media",switch:"switches",fan:"switches",lock:"switches",camera:"cameras",sensor:"sensors",binary:"sensors",scene:"scenes",script:"scenes",humidifier:"climate",water_heater:"climate",remote:"media",valve:"switches",vacuum:"switches",mower:"switches",alarm:"switches",siren:"switches",button:"switches",number:"sensors",select:"sensors",text:"sensors",update:"sensors",event:"sensors",assist:"media",todo:"sensors",timer:"sensors",weather:"sensors",air:"sensors",image:"sensors"};function xt(d){return d?Pt[d]:null}function D(d){let t=(d?.groups??[]).filter(e=>wt.includes(e));return[...new Set([...t,...wt])]}function At(d,t){if(!t?.length)return[...d];let e=new Map;return t.forEach((s,a)=>!e.has(s)&&e.set(s,a)),[...d.filter(s=>e.has(s)).sort((s,a)=>e.get(s)-e.get(a)),...d.filter(s=>!e.has(s))]}function U(d,t,e){let i=new Set(d.filter(n=>xt(t(n)))),s=[...new Set(e?.pinned??[])].filter(n=>i.has(n)),a=new Set(s),l=At([...i].filter(n=>!a.has(n)),e?.order),c=D(e).map(n=>({group:n,ids:l.filter(h=>xt(t(h))===n)})).filter(n=>n.ids.length);return{pinned:s,groups:c}}var St=3e3,Ht=[[255,181,71],[255,236,210],[55,224,255],[91,124,255],[255,95,210],[120,255,150]],y=d=>r`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d=${I(d)} />
  </svg>`,A={previous:"M6 6h2v12H6zM20 6v12l-10-6z",play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",next:"M16 6h2v12h-2zM4 6v12l10-6z"},W=d=>r`<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d=${d} /></svg>`,q=class extends Z{static properties={hass:{attribute:!1},room:{attribute:!1},floor:{attribute:!1},building:{attribute:!1},confirmEntities:{attribute:!1},sheets:{attribute:!1},tvs:{attribute:!1},readOnly:{type:Boolean},noLook:{type:Boolean},canEdit:{type:Boolean},viewOnly:{type:Boolean},collapsible:{type:Boolean},compact:{type:Boolean,reflect:!0},_showAll:{state:!0},_editing:{state:!0},_cleaner:{state:!0},_tick:{state:!0}};tvAll=null;tvMemo=null;startFolded=!0;cleanerKey="";cameraTimer;memo=null;hasCameras=!1;constructor(){super(),this.room=null,this.floor=null,this.building=null,this.sheets=null,this.tvs=null,this.readOnly=!1,this.viewOnly=!1,this.canEdit=!1,this.collapsible=!1,this.compact=!1,this._editing=!1,this._cleaner=null,this._showAll=!1,this._tick=0}resizer=new gt(this,"room_size");sheetSizer=new bt(this,"room_sheet");onWindow=()=>this.resizer.apply();connectedCallback(){super.connectedCallback(),this.resizer.load(),this.sheetSizer.load(),window.addEventListener("resize",this.onWindow),this.cameraTimer=setInterval(()=>{this.hasCameras&&!document.hidden&&this._tick++},St)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onWindow),clearInterval(this.cameraTimer)}t(t,e){return pt(this.hass,t,e)}call(t,e,i){this.readOnly||et(this.hass,t,e,i,s=>this.t("service_failed",{error:s}))}get areaName(){return this.room?.area_id?this.hass.areas?.[this.room.area_id]?.name:void 0}name(t){return C(this.hass,t,this.areaName,!0)}nameButton(t){return r`<button class="fp3d-rp-name" title=${this.readOnly?p:this.t("details")} @click=${()=>!this.readOnly&&G(this,t)}>${this.name(t)}</button>`}async askFor(t){return!this.confirmEntities?.has(t)||await L(this.t("confirm_switch",{name:this.name(t)}),{ok:this.t("action_confirm_ok"),cancel:this.t("cancel")})}async moveSlider(t,e,i,s){let a=t.target,l=Number(a.value);await this.askFor(e)?s(l):a.value=String(i)}async callAll(t,e,i){if(this.readOnly)return;await yt(i,this.confirmEntities,a=>this.name(a),a=>L(this.t("confirm_switch",{name:a}),{ok:this.t("action_confirm_ok"),cancel:this.t("cancel")}))&&this.call(t,e,{entity_id:i})}toggle(t,e,i){let s=async()=>{this.readOnly||await this.askFor(t.entity_id)&&i()};return r`<button
      class="fp3d-switch"
      role="switch"
      aria-checked=${e?"true":"false"}
      aria-label=${this.name(t.entity_id)}
      ?disabled=${v(t)}
      @click=${s}
    ></button>`}renderHere(t){if(!this.building||!ht("locate")||!ft(this.building))return p;let e=ut(this.hass,this.building).filter(i=>i.roomId===t.id);return e.length?r`<p class="fp3d-rp-facts fp3d-rp-here">
      ${e.map((i,s)=>r`${s?", ":""}<span style="color:${i.color}">●</span> ${P(i.name)}`)}
    </p>`:p}async focusHeading(){await this.updateComplete,this.renderRoot.querySelector(".fp3d-rp-head h2")?.focus()}willUpdate(t){this.collapsible&&(t.has("room")||t.has("collapsible"))&&t.get("room")?.id!==this.room?.id&&(this.compact=this.startFolded),!this.collapsible&&this.compact&&(this.compact=!1),this.findCleaner()}findCleaner(){let t=this.room?.area_id??null,e=this.hass,i=this.readOnly,s=`${t??""}|${i}`;!e||s===this.cleanerKey&&this.cleanerEntities===e.entities||(this.cleanerKey=s,this.cleanerEntities=e.entities,this._cleaner=null,!(i||!t)&&$t(e,t,i).then(a=>{this.cleanerKey===s&&(this._cleaner=a)}))}cleanerEntities;renderClean(t){let e=this._cleaner,i=t.area_id;if(!e||!i||this.readOnly||!this.hass.states[e])return p;let s=_t(e,i);return r`<div class="fp3d-rp-sheets">
      <button class="fp3d-rp-sheet fp3d-rp-clean" title=${this.t("room_clean_with",{name:C(this.hass,e)})} @click=${()=>this.call(s.domain,s.service,s.data)}>
        <span aria-hidden="true">🧹</span>${this.t("room_clean")}
      </button>
    </div>`}fold(t){this.compact=t,this.fire("fold",t)}pulled=null;grab=t=>{this.pulled=this.compact?t.clientY:null,this.compact?t.currentTarget.setPointerCapture?.(t.pointerId):this.sheetSizer.begin(t)};letGo=t=>{this.pulled!==null&&this.pulled-t.clientY>12&&this.fold(!1),this.pulled=null,this.sheetSizer.end()};updated(){this.style.setProperty("--fp3d-rp-extra",String(this.renderRoot.querySelectorAll(".fp3d-rp-sheets").length))}tvPlayers(t){let e=`${!!this.tvAll}|${t.map(i=>i.players.join()).join("|")}`;return t.length&&!this.tvAll&&import("./home-3d-tv-remote-EK53MQMP.js").then(i=>(this.tvAll=i.tvEntities,this.requestUpdate()),()=>{}),(this.tvMemo?.key!==e||this.tvMemo.entities!==this.hass.entities)&&(this.tvMemo={entities:this.hass.entities,key:e,ids:new Set(t.flatMap(i=>this.tvAll?.(this.hass,i.players)??i.players))}),this.tvMemo.ids}tvRow(t){return r`<button class="fp3d-rp-row fp3d-rp-tv" @click=${()=>this.fire("tv-open",{id:t.id})}>
      <span class="fp3d-rp-icon ${t.on?"fp3d-rp-on":""}">${y("media")}</span>
      <span class="fp3d-rp-name">${t.name}</span>
      <span class="fp3d-rp-state">${t.text}</span>
      <span class="fp3d-rp-go" aria-hidden="true">›</span>
    </button>`}render(){let t=this.room;if(!t||!this.hass)return p;let e=H(this.hass,t.area_id),i=this.memo,{shown:s,more:a}=i&&i.entities===this.hass.entities&&i.floor===this.floor&&i.building===this.building&&i.room===t?i:this.memo={entities:this.hass.entities,floor:this.floor,building:this.building,room:t,...this.floor?B(this.hass,this.floor,t,this.building?j(this.building,t.id):[]):{shown:e,more:[]}},l=(this.tvs?.(this.hass,t.id)??[]).filter(o=>o.players.some(b=>!t.hidden?.includes(b))),c=this.tvPlayers(l),n=T(this.hass,a).map(o=>o.primary).filter(o=>!c.has(o)),h=t.panel_layout,f=new Set(h?.pinned??[]),m=n.filter(o=>!f.has(o)).length,u=this._showAll?[...s,...n]:[...s,...n.filter(o=>f.has(o))],E=u.filter(o=>!!this.hass.states[o]&&!c.has(o)),_=U(E,g,h),$=o=>E.filter(b=>o.includes(g(b))).map(b=>this.hass.states[b]),z=$(["light"]),kt=$(["cover"]),Et=$(["climate"]);this.hasCameras=$(["camera"]).length>0;let V=this.facts(Et),S=z.filter(o=>o.state==="on"),Y=this.canEdit&&!this.readOnly&&!!t.area_id,R=Y&&this._editing,w=this.sheetSizer;return r`<section class="fp3d-rp ${this.readOnly?"fp3d-rp-ro":""}" aria-label=${t.name}>
      <div
        class="fp3d-rp-grab"
        role="separator"
        aria-orientation="horizontal"
        tabindex="0"
        aria-label=${this.t("room_sheet_hint")}
        title=${this.t("room_sheet_hint")}
        @pointerdown=${this.grab}
        @pointermove=${o=>w.move(o)}
        @pointerup=${this.letGo}
        @pointercancel=${()=>w.end()}
        @keydown=${o=>w.key(o)}
        @dblclick=${()=>w.reset()}
      ><span aria-hidden="true"></span></div>
      <header
        class="fp3d-rp-head"
        @pointerdown=${this.grab}
        @pointermove=${o=>w.move(o)}
        @pointerup=${this.letGo}
        @pointercancel=${()=>w.end()}
      >
        <div>
          <h2 tabindex="-1">${t.name}</h2>
          ${V.length?r`<p class="fp3d-rp-facts">${V.join(" \xB7 ")}</p>`:p}
          ${this.renderHere(t)}
          ${this.readOnly?r`<p class="fp3d-rp-facts fp3d-rp-ro-note">${this.viewOnly?`\u{1F441} ${this.t("card_view_only")}`:`\u23EA ${this.t("tt_readonly")}`}</p>`:p}
          ${this.renderClean(t)}
          ${this.sheets?.length&&!this.readOnly?r`<div class="fp3d-rp-sheets">
                ${this.sheets.map(o=>r`<button class="fp3d-rp-sheet" @click=${()=>this.dispatchEvent(new CustomEvent("sheet-open",{detail:{id:o.id},bubbles:!0,composed:!0}))}>
                    <span aria-hidden="true">${o.icon}</span>${o.title}
                  </button>`)}
              </div>`:p}
        </div>
        ${Y?r`<button class="fp3d-btn fp3d-rp-small fp3d-rp-edit" aria-pressed=${R?"true":"false"} @click=${()=>this.toggleEdit()}>
              ${this.t(R?"done":"panel_edit_list")}
            </button>`:p}
        <button class="fp3d-rp-close" aria-label=${this.t("close")} @click=${()=>this.fire("close")}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      ${this.collapsible?r`<button class="fp3d-rp-fold" aria-expanded=${this.compact?"false":"true"} @click=${()=>this.fold(!this.compact)}>
            <span aria-hidden="true">${this.compact?"\u25B4":"\u25BE"}</span>
            ${this.compact?`${this.t("panel_fold_open")}${S.length?` \xB7 \u{1F4A1} ${this.t("panel_fold_lights",{n:S.length})}`:""}`:this.t("panel_fold_close")}
          </button>`:p}
      <div class="fp3d-rp-body">
        ${l.length&&!R?r`<div>${l.map(o=>this.tvRow(o))}</div>`:p}
        <!-- time travel: one disabled fieldset greys out and disables every control inside it, with one tooltip (#210) -->
        <fieldset class="fp3d-rp-controls" ?disabled=${this.readOnly} title=${this.readOnly?this.t(this.viewOnly?"card_view_only_hint":"tt_past_no"):p}>
        ${t.area_id?!u.length&&!l.length?r`<p class="fp3d-rp-note">${this.t(this.canEdit?"panel_empty":"panel_empty_viewer")}</p>`:p:r`<p class="fp3d-rp-note">${this.t(this.canEdit?"panel_no_area":"panel_no_area_viewer")}</p>`}
        ${R?r`<fp3d-room-list-edit
              .hass=${this.hass}
              .roomId=${t.id}
              .arranged=${this.editList(t)}
              .hiddenIds=${t.hidden??[]}
              .layout=${h??null}
              .allGroups=${D(h)}
              .nameOf=${o=>this.name(o)}
              .iconOf=${o=>{let b=g(o);return b?I(b):null}}
              .t=${o=>this.t(o)}
            ></fp3d-room-list-edit>`:r`${_.pinned.length?this.section("panel_pinned",_.pinned.map(o=>this.rowOf(this.hass.states[o]))):p}
            ${_.groups.map(o=>this.groupSection(o.group,o.ids,z,S,kt))}`}
        </fieldset>
        ${m?r`<button class="fp3d-btn fp3d-rp-small fp3d-rp-more" @click=${()=>this._showAll=!this._showAll}>
              ${this._showAll?this.t("panel_less"):this.t("panel_more",{n:m})}
            </button>`:p}
      </div>
      ${["w","s","sw"].map(o=>this.renderEdge(o))}
    </section>`}renderEdge(t){return r`<div
      class="fp3d-rz fp3d-rz-${t}"
      role="separator"
      tabindex="0"
      aria-label=${this.t("room_resize_hint")}
      title=${this.t("room_resize_hint")}
      @pointerdown=${e=>this.resizer.begin(e,t)}
      @pointermove=${e=>this.resizer.move(e)}
      @pointerup=${()=>this.resizer.end()}
      @pointercancel=${()=>this.resizer.end()}
      @keydown=${e=>this.resizer.key(e,t)}
      @dblclick=${()=>this.resizer.reset()}
    ></div>`}toggleEdit(){if(this._editing){this._editing=!1;return}import("./home-3d-listedit-YSRR6YAT.js").then(()=>this._editing=!0)}editList(t){let e={...t,hidden:[]},{shown:i,more:s}=this.floor?B(this.hass,this.floor,e,this.building?j(this.building,t.id):[]):{shown:H(this.hass,t.area_id),more:[]},a=new Set([...t.hidden??[],...t.panel_layout?.pinned??[]]),l=T(this.hass,s).map(c=>c.primary).filter(c=>this._showAll||a.has(c));return U([...new Set([...i,...l])].filter(c=>!!this.hass.states[c]),g,t.panel_layout)}rowOf(t){let e=g(t.entity_id);return e==="light"?this.lightRow(t):e==="cover"?this.coverRow(t):e==="climate"?this.climateRow(t):e==="media"?this.mediaRow(t):e==="camera"?this.cameraTile(t):e==="sensor"||e==="binary"?this.sensorRow(t):e==="scene"||e==="script"?r`<div class="fp3d-rp-scenes">${this.sceneButton(t)}</div>`:e==="button"?this.buttonRow(t):e&&!it.has(e)&&e!=="lock"?this.sensorRow(t):this.switchRow(t)}buttonRow(t){let e=t.entity_id;return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon">${y("button")}</span>
      ${this.nameButton(e)}
      <button class="fp3d-btn fp3d-rp-small" ?disabled=${v(t)} @click=${async()=>await this.askFor(e)&&this.call(e.slice(0,e.indexOf(".")),"press",{entity_id:e})}>
        ${this.t("device_press")}
      </button>
    </div>`}sceneButton(t){return r`<button class="fp3d-btn" ?disabled=${v(t)} @click=${()=>this.call(g(t.entity_id)==="scene"?"scene":"script","turn_on",{entity_id:t.entity_id})}>
      ${this.name(t.entity_id)}
    </button>`}groupSection(t,e,i,s,a){let l=e.map(n=>this.hass.states[n]);if(t==="lights")return this.section("panel_lights",l.map(n=>this.lightRow(n)),r`${s.length<i.length?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("light","turn_on",i.filter(n=>!v(n)).map(n=>n.entity_id))}>
              ${this.t("panel_all_on")}
            </button>`:p}${s.length?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("light","turn_off",s.map(n=>n.entity_id))}>
              ${this.t("panel_all_off")}
            </button>`:p}`);if(t==="covers")return this.section("panel_covers",l.map(n=>this.coverRow(n)),a.filter(n=>x(n).open||x(n).close).length>1?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("cover","open_cover",a.filter(n=>!v(n)&&x(n).open).map(n=>n.entity_id))}>
                ${this.t("panel_all_open")}</button
              ><button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("cover","close_cover",a.filter(n=>!v(n)&&x(n).close).map(n=>n.entity_id))}>
                ${this.t("panel_all_close")}
              </button>`:p);if(t==="scenes")return this.section("panel_scenes",[r`<div class="fp3d-rp-scenes">${l.map(n=>this.sceneButton(n))}</div>`]);let c={climate:"panel_climate",media:"panel_media",switches:"panel_switches",cameras:"panel_cameras",sensors:"panel_sensors"};return this.section(c[t],l.map(n=>this.rowOf(n)))}facts(t){let e=[],i=this.room,s=(n,h)=>{let f=at(this.hass,this.floor,i,n);if(f===null)return null;if(n==="temperature")return`${k(this.hass,rt(this.hass,f),1)} ${O(this.hass)}`;let m=nt(this.hass,this.floor,i,n)[0],u=this.hass.states[m]?.attributes.unit_of_measurement??h;return`${k(this.hass,f,1)} ${u}`},a=t.find(n=>typeof n.attributes.current_temperature=="number"),l=s("temperature","\xB0C");l?e.push(l):a&&i.climate?.temperature!=="none"&&e.push(`${k(this.hass,a.attributes.current_temperature,1)} ${O(this.hass)}`);let c=s("humidity","%");return c&&e.push(c),e}section(t,e,i=p){return r`<div class="fp3d-rp-sec">
      <div class="fp3d-rp-sec-head"><h3>${this.t(t)}</h3>${i}</div>
      ${e}
    </div>`}lightRow(t){let e=t.attributes,i=t.state==="on",s=e.supported_color_modes??[],a=s.some(u=>u!=="onoff"),l=s.includes("color_temp"),c=s.some(u=>["hs","rgb","rgbw","rgbww","xy"].includes(u)),n=typeof e.brightness=="number"?Math.round(e.brightness/255*100):100,h=e.min_color_temp_kelvin??2200,f=e.max_color_temp_kelvin??6500,m=t.entity_id;return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${i?"fp3d-rp-on":""}">${y("light")}</span>
      ${this.nameButton(m)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      ${this.toggle(t,i,()=>this.call("light","toggle",{entity_id:m}))}
      ${i&&a?r`<label class="fp3d-rp-slider"
            ><span>${this.t("brightness")}</span>
            <input
              type="range"
              min="1"
              max="100"
              .value=${String(n)}
              @change=${u=>this.call("light","turn_on",{entity_id:m,brightness_pct:Number(u.target.value)})}
          /></label>`:p}
      ${i&&l?r`<label class="fp3d-rp-slider fp3d-rp-ct"
            ><span>${this.t("color_temp")}</span>
            <input
              type="range"
              min=${h}
              max=${f}
              step="50"
              .value=${String(e.color_temp_kelvin??h)}
              @change=${u=>this.call("light","turn_on",{entity_id:m,color_temp_kelvin:Number(u.target.value)})}
          /></label>`:p}
      ${i&&c?r`<div class="fp3d-rp-swatches" role="group" aria-label=${this.t("color")}>
            ${Ht.map(u=>r`<button
                class="fp3d-rp-swatch"
                style="--c: rgb(${u.join(",")})"
                aria-label="rgb(${u.join(", ")})"
                @click=${()=>this.call("light","turn_on",{entity_id:m,rgb_color:u})}
              ></button>`)}
          </div>`:p}
    </div>`}coverRow(t){let e=t.attributes,i=x(t),s=t.entity_id,a=v(t),l=(h,f,m=!1)=>r`<button class="fp3d-btn fp3d-rp-small" ?disabled=${a} @click=${async()=>(!m||await this.askFor(s))&&this.call("cover",f,{entity_id:s})}>${this.t(h)}</button>`,c=lt(this.building,s),n=(h,f,m,u,E=_=>_)=>{let _=f;return r`<label class="fp3d-rp-slider"
        ><span>${this.t(h)}</span>
        <input
          type="range"
          min="0"
          max="100"
          ?disabled=${a}
          .value=${String(f)}
          @change=${$=>{this.moveSlider($,s,_,z=>this.call("cover",m,{entity_id:s,[u]:E(z)}))}}
      /></label>`};return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon">${y("cover")}</span>
      ${this.nameButton(s)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      <div class="fp3d-rp-buttons">
        ${i.open?l("cover_open","open_cover",!0):p}${i.stop?l("cover_stop","stop_cover"):p}${i.close?l("cover_close","close_cover",!0):p}
      </div>
      ${i.position?n("position",e.current_position,"set_cover_position","position"):p}
      ${i.tiltOpen||i.tiltStop||i.tiltClose?r`<div class="fp3d-rp-buttons fp3d-rp-wide">
            ${i.tiltOpen?l("cover_tilt_open","open_cover_tilt",!0):p}${i.tiltStop?l("cover_stop","stop_cover_tilt"):p}${i.tiltClose?l("cover_tilt_close","close_cover_tilt",!0):p}
          </div>`:p}
      ${i.tiltPosition?n("cover_tilt",ot(t,c)??0,"set_cover_tilt_position","tilt_position",h=>c?100-h:h):p}
    </div>`}climateRow(t){let e=t.attributes,i=t.entity_id,s=typeof e.temperature=="number"?e.temperature:null,a=e.target_temp_step??.5,l=e.min_temp??5,c=e.max_temp??30,n=e.hvac_modes??[],h=f=>this.call("climate","set_temperature",{entity_id:i,temperature:Math.min(c,Math.max(l,Math.round(f/a)*a))});return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${e.hvac_action==="heating"?"fp3d-rp-on":""}">${y("climate")}</span>
      ${this.nameButton(i)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      ${s!==null?r`<div class="fp3d-rp-stepper fp3d-rp-wide">
            <button class="fp3d-btn" aria-label=${this.t("temp_down")} @click=${()=>h(s-a)}>−</button>
            <span><small>${this.t("target_temp")}</small> ${k(this.hass,s,1)} ${O(this.hass)}</span>
            <button class="fp3d-btn" aria-label=${this.t("temp_up")} @click=${()=>h(s+a)}>+</button>
          </div>`:p}
      ${n.length>1?r`<div class="fp3d-rp-chips">
            ${n.map(f=>r`<button
                class="fp3d-chip"
                aria-pressed=${t.state===f}
                @click=${()=>this.call("climate","set_hvac_mode",{entity_id:i,hvac_mode:f})}
              >
                ${this.stateLabel(f)}
              </button>`)}
          </div>`:p}
    </div>`}stateOf(t,e=K(this.hass,t)){if(this.room?.no_state?.includes(t.entity_id))return"";let i=g(t.entity_id);return t.state==="unknown"&&i!=="sensor"&&i!=="binary"?"":e}stateLabel(t){let e=`state_${t}`,i=this.t(e);return i===e?t:i}mediaRow(t){let e=t.attributes,i=t.entity_id,s=v(t)||t.state==="off",a=[e.media_title,e.media_artist].filter(l=>typeof l=="string"&&l).join(" \xB7 ");return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${t.state==="playing"?"fp3d-rp-on":""}">${y("media")}</span>
      ${this.nameButton(i)}
      <span class="fp3d-rp-state">${this.stateOf(t,this.stateLabel(t.state))}</span>
      ${a?r`<p class="fp3d-rp-media fp3d-rp-wide">${a}</p>`:p}
      <div class="fp3d-rp-buttons fp3d-rp-wide">
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("previous")} ?disabled=${s} @click=${()=>this.call("media_player","media_previous_track",{entity_id:i})}>
          ${W(A.previous)}
        </button>
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("play_pause")} ?disabled=${v(t)} @click=${()=>this.call("media_player",t.state==="playing"?"media_pause":"media_play",{entity_id:i})}>
          ${W(t.state==="playing"?A.pause:A.play)}
        </button>
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("next")} ?disabled=${s} @click=${()=>this.call("media_player","media_next_track",{entity_id:i})}>
          ${W(A.next)}
        </button>
      </div>
      ${typeof e.volume_level=="number"?r`<label class="fp3d-rp-slider"
            ><span>${this.t("volume")}</span>
            <input
              type="range"
              min="0"
              max="100"
              .value=${String(Math.round(e.volume_level*100))}
              @change=${l=>this.call("media_player","volume_set",{entity_id:i,volume_level:Number(l.target.value)/100})}
          /></label>`:p}
    </div>`}switchRow(t){let e=t.entity_id,i=g(e),s=e.slice(0,e.indexOf(".")),a=i==="lock"?t.state==="unlocked"||t.state==="open":i==="valve"?M(t):t.state==="on",l=()=>i==="lock"?this.call("lock",a?"lock":"unlock",{entity_id:e}):this.call(s,"toggle",{entity_id:e});return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${a?"fp3d-rp-on":""}">${y(i)}</span>
      ${this.nameButton(e)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      ${this.toggle(t,a,l)}
    </div>`}cameraTile(t){let e=t.attributes.entity_picture,i=e&&!v(t)?e.startsWith("data:")?e:`${e}${e.includes("?")?"&":"?"}fp3d=${this._tick}`:null,s=this.floor?.placements.some(l=>l.entity_id===t.entity_id),a=r`${i?r`<img src=${i} alt=${this.name(t.entity_id)} loading="lazy" />`:r`<span class="fp3d-rp-note">${K(this.hass,t)}</span>`}
      <span class="fp3d-rp-camera-name">${this.name(t.entity_id)}</span>`;return r`<div class="fp3d-rp-camera-wrap">
      ${this.readOnly?r`<div class="fp3d-rp-camera fp3d-rp-camera-still">${a}</div>`:r`<button class="fp3d-rp-camera" title=${this.t("camera_live")} @click=${()=>G(this,t.entity_id)}>${a}</button>`}
      ${s&&!this.noLook&&!this.readOnly?r`<button
            class="fp3d-rp-look"
            title=${this.t("through_camera")}
            @click=${()=>this.dispatchEvent(new CustomEvent("camera-look",{detail:{entity:t.entity_id},bubbles:!0,composed:!0}))}
          >
            ${this.t("through_camera")}
          </button>`:p}
    </div>`}sensorRow(t){let e=g(t.entity_id),i=e==="binary"?t.state==="on":e!=="sensor"&&M(t);return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${i?"fp3d-rp-on":""}">${y(e)}</span>
      ${this.nameButton(t.entity_id)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
    </div>`}fire(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}static styles=[dt,ct,Q`:host{display:block}:host([sized]) .fp3d-rp{height:100%}.fp3d-rz{position:absolute;z-index:2;touch-action:none}.fp3d-rz-w{left:0;top:18px;bottom:18px;width:8px;cursor:ew-resize}.fp3d-rz-s{left:18px;right:18px;bottom:0;height:8px;cursor:ns-resize}.fp3d-rz-sw{left:0;bottom:0;width:18px;height:18px;cursor:nesw-resize}.fp3d-rz:hover,.fp3d-rz:focus-visible{background:var(--fp3d-accent);opacity:0.45}.fp3d-rp-grab{display:none}@container fp3d ((max-width:700px) or ((orientation:portrait) and (max-width:1000px))){:host{--fp3d-sheet:1}.fp3d-rz{display:none}.fp3d-rp-grab{display:flex;justify-content:center;align-items:center;flex:none;height:22px;cursor:ns-resize;touch-action:none}.fp3d-rp-grab span{width:40px;height:5px;border-radius:3px;background:var(--fp3d-muted);opacity:0.6}.fp3d-rp-grab:focus-visible{outline:2px solid var(--fp3d-accent);outline-offset:-2px}.fp3d-rp-head{touch-action:none}}.fp3d-rp{position:relative;pointer-events:auto;display:flex;flex-direction:column;max-height:100%;background:var(--fp3d-chrome-solid);border:1px solid var(--fp3d-line);border-radius:18px 18px var(--fp3d-rp-foot,18px) var(--fp3d-rp-foot,18px);box-shadow:var(--fp3d-shadow);overflow:hidden}.fp3d-rp-controls{display:contents;border:0;margin:0;padding:0;min-width:0}.fp3d-rp-ro .fp3d-rp-body :is(button,input,select):disabled{opacity:0.45;cursor:not-allowed}.fp3d-rp-camera-still{cursor:default}.fp3d-rp-ro-note{color:#ffb020}.fp3d-rp-head{display:flex;align-items:flex-start;gap:10px;padding:14px 14px 10px 16px;border-bottom:1px solid var(--fp3d-line)}.fp3d-rp-head > div{flex:1;min-width:0}.fp3d-rp-sheets{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.fp3d-rp-sheet{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--fp3d-line);background:color-mix(in srgb,var(--fp3d-accent,#37e0ff) 12%,transparent);color:inherit;font:inherit;font-size:13px;cursor:pointer}.fp3d-rp-sheet:hover{border-color:var(--fp3d-accent,#37e0ff)}h2:focus:not(:focus-visible){outline:none}h2{margin:0;font:700 21px var(--fp3d-title-font);letter-spacing:-0.01em}.fp3d-rp-facts{margin:2px 0 0;color:var(--fp3d-muted);font-size:13px;font-variant-numeric:tabular-nums}.fp3d-rp-close{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:none;background:rgba(255,255,255,0.06);color:var(--fp3d-text);cursor:pointer}.fp3d-rp-fold{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:6px 14px;border:none;border-bottom:1px solid var(--fp3d-line);background:rgba(255,255,255,0.04);color:var(--fp3d-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer}:host([compact]) .fp3d-rp-fold{border-bottom:none}:host([compact]) .fp3d-rp-body{display:none}.fp3d-rp-body{overflow-y:auto;padding:6px 14px 16px 16px;display:grid;gap:14px;overscroll-behavior:contain}.fp3d-rp-note{color:var(--fp3d-muted);font-size:13px;margin:8px 0 0}.fp3d-rp-sec-head{display:flex;align-items:center;justify-content:space-between;margin-top:6px}h3{margin:0;font-size:11.5px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:var(--fp3d-muted)}.fp3d-rp-row{display:grid;grid-template-columns:28px 1fr auto auto;align-items:center;gap:6px 10px;padding:9px 0;border-bottom:1px solid var(--fp3d-line)}.fp3d-rp-tv{width:100%;min-height:52px;border:none;border-bottom:1px solid var(--fp3d-line);background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}.fp3d-rp-tv > .fp3d-rp-state{max-width:150px}.fp3d-rp-go{font-size:20px;color:var(--fp3d-muted)}.fp3d-rp-row:last-child{border-bottom:none}.fp3d-rp-row > :nth-child(n + 5),.fp3d-rp-row > .fp3d-rp-wide{grid-column:2 / -1}.fp3d-rp-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--fp3d-muted);background:rgba(91,124,255,0.12)}.fp3d-rp-on{color:#2a1a00;background:var(--fp3d-warm);box-shadow:0 0 14px rgba(255,181,71,0.55)}.fp3d-rp-name{font:inherit;font-weight:500;color:var(--fp3d-text);background:none;border:none;padding:0;text-align:left;cursor:pointer;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp3d-rp-state{font-size:12.5px;color:var(--fp3d-muted);font-variant-numeric:tabular-nums;white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis}.fp3d-rp-row > .fp3d-rp-state:last-child{grid-column:3 / -1;justify-self:end}.fp3d-switch{position:relative;width:44px;height:26px;border-radius:999px;border:none;background:rgba(255,255,255,0.1);cursor:pointer}.fp3d-switch::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#e6eefc;transition:transform 0.2s ease}.fp3d-switch[aria-checked="true"]{background:var(--fp3d-warm)}.fp3d-switch[aria-checked="true"]::after{transform:translateX(18px)}.fp3d-switch:disabled{opacity:0.4;cursor:default}.fp3d-rp-slider{display:grid;grid-template-columns:110px 1fr;align-items:center;gap:10px;font-size:12px;color:var(--fp3d-muted)}.fp3d-rp-slider input{width:100%;accent-color:var(--fp3d-accent)}.fp3d-rp-ct input{accent-color:var(--fp3d-warm)}.fp3d-rp-swatches,.fp3d-rp-buttons,.fp3d-rp-chips,.fp3d-rp-scenes{display:flex;flex-wrap:wrap;gap:6px}.fp3d-rp-swatch{width:26px;height:26px;border-radius:50%;border:1px solid rgba(255,255,255,0.2);background:var(--c);box-shadow:0 0 10px var(--c);cursor:pointer}.fp3d-rp-camera{position:relative;display:block;width:100%;aspect-ratio:16 / 9;margin:6px 0;padding:0;border:1px solid var(--fp3d-line);border-radius:12px;overflow:hidden;background:#05080f;cursor:pointer}.fp3d-rp-camera img{width:100%;height:100%;object-fit:cover;display:block}.fp3d-rp-camera-wrap{position:relative}.fp3d-rp-look{position:absolute;right:8px;bottom:12px;padding:4px 10px;border:1px solid var(--fp3d-line);border-radius:999px;background:rgba(7,11,20,0.8);color:var(--fp3d-accent);font:inherit;font-size:12px;font-weight:600;cursor:pointer}.fp3d-rp-camera-name{position:absolute;left:8px;bottom:6px;padding:2px 8px;border-radius:8px;background:rgba(7,11,20,0.75);color:var(--fp3d-text);font-size:12px;font-weight:600}.fp3d-rp-more{justify-self:start}.fp3d-rp-small{display:inline-flex;align-items:center;justify-content:center;padding:5px 10px;min-height:30px;font-size:13px}.fp3d-rp-stepper{display:flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums;font-weight:600}.fp3d-rp-stepper small{color:var(--fp3d-muted);font-weight:500;margin-right:4px}.fp3d-rp-stepper .fp3d-btn{width:36px;padding:4px 0;font-size:17px}.fp3d-rp-chips .fp3d-chip{box-shadow:none;border:1px solid var(--fp3d-line);min-height:30px;padding:4px 11px;font-size:13px}.fp3d-rp-media{margin:0;font-size:12.5px;color:var(--fp3d-muted)}button:focus-visible,input:focus-visible{outline:2px solid var(--fp3d-accent);outline-offset:2px}@media (pointer:coarse){.fp3d-rp-close,.fp3d-rp-icon,.fp3d-rp-swatch{width:44px;height:44px}.fp3d-rp-stepper .fp3d-btn{width:44px}.fp3d-rp-row{grid-template-columns:44px 1fr auto auto}.fp3d-rp-small,.fp3d-rp-sheet,.fp3d-rp-chips .fp3d-chip{min-height:44px}}@media ${J(tt)}{.fp3d-rp-grab{height:16px}.fp3d-rp-head{align-items:center;padding:0 14px 6px 16px}}`]};X("fp3d-room-panel",q);export{q as Fp3dRoomPanel};
