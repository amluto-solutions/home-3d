import{c as dt,h as ct}from"./home-3d-chunk-QNFJDLHE.js";import"./home-3d-chunk-Q3PNBC63.js";import"./home-3d-chunk-QF7OBVEZ.js";import{c as pt}from"./home-3d-chunk-FFH3YZ4Z.js";import"./home-3d-chunk-6SHQZJOO.js";import{g as G}from"./home-3d-chunk-EHFCXE5D.js";import"./home-3d-chunk-BMQYSEVY.js";import"./home-3d-chunk-DAYMJSTT.js";import"./home-3d-chunk-7HYV6MBF.js";import{c as L}from"./home-3d-chunk-JEU5JYPO.js";import"./home-3d-chunk-MOCKRVE5.js";import{b as ft,c as mt}from"./home-3d-chunk-DYZMMTXU.js";import{c as ht,g as ut}from"./home-3d-chunk-3CQ74G26.js";import"./home-3d-chunk-5MCQ5WN7.js";import{j as T,q as I}from"./home-3d-chunk-GASW6R7L.js";import{a as K}from"./home-3d-chunk-4XETVDKG.js";import{C,P as nt,Q as rt,R as B,a as Y,b as Z,e as v,fa as M,g as x,h as tt,i as A,l as et,n as E,p as it,q as st,r as S,v as g}from"./home-3d-chunk-BRZGXYMO.js";import"./home-3d-chunk-CBX73LVT.js";import"./home-3d-chunk-SEVPU75V.js";import"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-6HG4MOCV.js";import{h as at,i as k}from"./home-3d-chunk-7OLEUUYU.js";import{t as ot,u as lt}from"./home-3d-chunk-VZENJ3OF.js";import{c as X,e as J,f as r,i as p,k as Q}from"./home-3d-chunk-4Q6ENJLS.js";import"./home-3d-chunk-YMBYSK56.js";async function gt(d,t,e,i){let s=t?d.filter(a=>t.has(a)):[];return s.length?i(s.map(e).join(", ")):!0}function $t(d){return Object.values(d.states).filter(t=>t.entity_id.startsWith("vacuum.")&&!g(t)&&ht(t).cleanArea).map(t=>t.entity_id).sort()}async function wt(d,t){if(!t)return[];let e=$t(d),i=await Promise.all(e.map(s=>ut(d,s)));return e.filter((s,a)=>i[a].some(([o])=>o===t))}function xt(d,t,e){let i=d.areas?.[t]?.floor_id;return(i?e.find(a=>d.areas?.[tt(d,a)??""]?.floor_id===i):void 0)??e[0]??null}function bt(d,t){return{domain:"vacuum",service:"clean_area",data:{entity_id:d,cleaning_area_id:[t]}}}async function vt(d,t,e){return e||!t?null:xt(d,t,await wt(d,t))}var _t=["lights","covers","climate","media","switches","cameras","sensors","scenes"],kt={light:"lights",cover:"covers",climate:"climate",media:"media",switch:"switches",fan:"switches",lock:"switches",camera:"cameras",sensor:"sensors",binary:"sensors",scene:"scenes",script:"scenes",humidifier:"climate",water_heater:"climate",remote:"media",valve:"switches",vacuum:"switches",mower:"switches",alarm:"switches",siren:"switches",button:"switches",number:"sensors",select:"sensors",text:"sensors",update:"sensors",event:"sensors",assist:"media",todo:"sensors",timer:"sensors",weather:"sensors",air:"sensors",image:"sensors"};function yt(d){return d?kt[d]:null}function F(d){let t=(d?.groups??[]).filter(e=>_t.includes(e));return[...new Set([...t,..._t])]}function Et(d,t){if(!t?.length)return[...d];let e=new Map;return t.forEach((s,a)=>!e.has(s)&&e.set(s,a)),[...d.filter(s=>e.has(s)).sort((s,a)=>e.get(s)-e.get(a)),...d.filter(s=>!e.has(s))]}function D(d,t,e){let i=new Set(d.filter(n=>yt(t(n)))),s=[...new Set(e?.pinned??[])].filter(n=>i.has(n)),a=new Set(s),o=Et([...i].filter(n=>!a.has(n)),e?.order),c=F(e).map(n=>({group:n,ids:o.filter(h=>yt(t(h))===n)})).filter(n=>n.ids.length);return{pinned:s,groups:c}}var zt=3e3,Ot=[[255,181,71],[255,236,210],[55,224,255],[91,124,255],[255,95,210],[120,255,150]],_=d=>r`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d=${K(d)} />
  </svg>`,z={previous:"M6 6h2v12H6zM20 6v12l-10-6z",play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",next:"M16 6h2v12h-2zM4 6v12l10-6z"},U=d=>r`<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d=${d} /></svg>`,W=class extends Q{static properties={hass:{attribute:!1},room:{attribute:!1},floor:{attribute:!1},building:{attribute:!1},confirmEntities:{attribute:!1},sheets:{attribute:!1},readOnly:{type:Boolean},noLook:{type:Boolean},canEdit:{type:Boolean},viewOnly:{type:Boolean},collapsible:{type:Boolean},compact:{type:Boolean,reflect:!0},_showAll:{state:!0},_editing:{state:!0},_cleaner:{state:!0},_tick:{state:!0}};cleanerKey="";cameraTimer;memo=null;hasCameras=!1;constructor(){super(),this.room=null,this.floor=null,this.building=null,this.sheets=null,this.readOnly=!1,this.viewOnly=!1,this.canEdit=!1,this.collapsible=!1,this.compact=!1,this._editing=!1,this._cleaner=null,this._showAll=!1,this._tick=0}resizer=new ft(this,"room_size");sheetSizer=new mt(this,"room_sheet");onWindow=()=>this.resizer.apply();connectedCallback(){super.connectedCallback(),this.resizer.load(),this.sheetSizer.load(),window.addEventListener("resize",this.onWindow),this.cameraTimer=setInterval(()=>{this.hasCameras&&!document.hidden&&this._tick++},zt)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onWindow),clearInterval(this.cameraTimer)}t(t,e){return at(this.hass,t,e)}call(t,e,i){this.readOnly||Y(this.hass,t,e,i,s=>this.t("service_failed",{error:s}))}get areaName(){return this.room?.area_id?this.hass.areas?.[this.room.area_id]?.name:void 0}name(t){return S(this.hass,t,this.areaName,!0)}nameButton(t){return r`<button class="fp3d-rp-name" title=${this.readOnly?p:this.t("details")} @click=${()=>!this.readOnly&&I(this,t)}>${this.name(t)}</button>`}async askFor(t){return!this.confirmEntities?.has(t)||await L(this.t("confirm_switch",{name:this.name(t)}),{ok:this.t("action_confirm_ok"),cancel:this.t("cancel")})}async moveSlider(t,e,i,s){let a=t.target,o=Number(a.value);await this.askFor(e)?s(o):a.value=String(i)}async callAll(t,e,i){if(this.readOnly)return;await gt(i,this.confirmEntities,a=>this.name(a),a=>L(this.t("confirm_switch",{name:a}),{ok:this.t("action_confirm_ok"),cancel:this.t("cancel")}))&&this.call(t,e,{entity_id:i})}toggle(t,e,i){let s=async()=>{this.readOnly||await this.askFor(t.entity_id)&&i()};return r`<button
      class="fp3d-switch"
      role="switch"
      aria-checked=${e?"true":"false"}
      aria-label=${this.name(t.entity_id)}
      ?disabled=${g(t)}
      @click=${s}
    ></button>`}renderHere(t){if(!this.building||!pt("locate")||!dt(this.building))return p;let e=ct(this.hass,this.building).filter(i=>i.roomId===t.id);return e.length?r`<p class="fp3d-rp-facts fp3d-rp-here">
      ${e.map((i,s)=>r`${s?", ":""}<span style="color:${i.color}">●</span> ${i.name}`)}
    </p>`:p}async focusHeading(){await this.updateComplete,this.renderRoot.querySelector(".fp3d-rp-head h2")?.focus()}willUpdate(t){this.collapsible&&(t.has("room")||t.has("collapsible"))&&t.get("room")?.id!==this.room?.id&&(this.compact=!0),!this.collapsible&&this.compact&&(this.compact=!1),this.findCleaner()}findCleaner(){let t=this.room?.area_id??null,e=this.hass,i=this.readOnly,s=`${t??""}|${i}`;!e||s===this.cleanerKey&&this.cleanerEntities===e.entities||(this.cleanerKey=s,this.cleanerEntities=e.entities,this._cleaner=null,!(i||!t)&&vt(e,t,i).then(a=>{this.cleanerKey===s&&(this._cleaner=a)}))}cleanerEntities;renderClean(t){let e=this._cleaner,i=t.area_id;if(!e||!i||this.readOnly||!this.hass.states[e])return p;let s=bt(e,i);return r`<div class="fp3d-rp-sheets">
      <button class="fp3d-rp-sheet fp3d-rp-clean" title=${this.t("room_clean_with",{name:S(this.hass,e)})} @click=${()=>this.call(s.domain,s.service,s.data)}>
        <span aria-hidden="true">🧹</span>${this.t("room_clean")}
      </button>
    </div>`}render(){let t=this.room;if(!t||!this.hass)return p;let e=A(this.hass,t.area_id),i=this.memo,{shown:s,more:a}=i&&i.entities===this.hass.entities&&i.floor===this.floor&&i.building===this.building&&i.room===t?i:this.memo={entities:this.hass.entities,floor:this.floor,building:this.building,room:t,...this.floor?M(this.hass,this.floor,t,this.building?G(this.building,t.id):[]):{shown:e,more:[]}},o=B(this.hass,a).map(l=>l.primary),c=t.panel_layout,n=new Set(c?.pinned??[]),h=o.filter(l=>!n.has(l)).length,u=this._showAll?[...s,...o]:[...s,...o.filter(l=>n.has(l))],m=u.filter(l=>!!this.hass.states[l]),f=D(m,v,c),y=l=>m.filter(w=>l.includes(v(w))).map(w=>this.hass.states[w]),$=y(["light"]),O=y(["cover"]),R=y(["climate"]);this.hasCameras=y(["camera"]).length>0;let V=this.facts(R),P=$.filter(l=>l.state==="on"),q=this.canEdit&&!this.readOnly&&!!t.area_id,H=q&&this._editing,b=this.sheetSizer;return r`<section class="fp3d-rp ${this.readOnly?"fp3d-rp-ro":""}" aria-label=${t.name}>
      <div
        class="fp3d-rp-grab"
        role="separator"
        aria-orientation="horizontal"
        tabindex="0"
        aria-label=${this.t("room_sheet_hint")}
        title=${this.t("room_sheet_hint")}
        @pointerdown=${l=>b.begin(l)}
        @pointermove=${l=>b.move(l)}
        @pointerup=${()=>b.end()}
        @pointercancel=${()=>b.end()}
        @keydown=${l=>b.key(l)}
        @dblclick=${()=>b.reset()}
      ><span aria-hidden="true"></span></div>
      <header
        class="fp3d-rp-head"
        @pointerdown=${l=>b.begin(l)}
        @pointermove=${l=>b.move(l)}
        @pointerup=${()=>b.end()}
        @pointercancel=${()=>b.end()}
      >
        <div>
          <h2 tabindex="-1">${t.name}</h2>
          ${V.length?r`<p class="fp3d-rp-facts">${V.join(" \xB7 ")}</p>`:p}
          ${this.renderHere(t)}
          ${this.readOnly?r`<p class="fp3d-rp-facts fp3d-rp-ro-note">${this.viewOnly?`\u{1F441} ${this.t("card_view_only")}`:`\u23EA ${this.t("tt_readonly")}`}</p>`:p}
          ${this.renderClean(t)}
          ${this.sheets?.length&&!this.readOnly?r`<div class="fp3d-rp-sheets">
                ${this.sheets.map(l=>r`<button class="fp3d-rp-sheet" @click=${()=>this.dispatchEvent(new CustomEvent("sheet-open",{detail:{id:l.id},bubbles:!0,composed:!0}))}>
                    <span aria-hidden="true">${l.icon}</span>${l.title}
                  </button>`)}
              </div>`:p}
        </div>
        ${q?r`<button class="fp3d-btn fp3d-rp-small fp3d-rp-edit" aria-pressed=${H?"true":"false"} @click=${()=>this.toggleEdit()}>
              ${this.t(H?"done":"panel_edit_list")}
            </button>`:p}
        <button class="fp3d-rp-close" aria-label=${this.t("close")} @click=${()=>this.fire("close")}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      ${this.collapsible?r`<button class="fp3d-rp-fold" aria-expanded=${this.compact?"false":"true"} @click=${()=>this.compact=!this.compact}>
            <span aria-hidden="true">${this.compact?"\u25B4":"\u25BE"}</span>
            ${this.compact?`${this.t("panel_fold_open")}${P.length?` \xB7 \u{1F4A1} ${this.t("panel_fold_lights",{n:P.length})}`:""}`:this.t("panel_fold_close")}
          </button>`:p}
      <div class="fp3d-rp-body">
        <!-- time travel: one disabled fieldset greys out and disables every control inside it, with one tooltip (#210) -->
        <fieldset class="fp3d-rp-controls" ?disabled=${this.readOnly} title=${this.readOnly?this.t(this.viewOnly?"card_view_only_hint":"tt_past_no"):p}>
        ${t.area_id?u.length?p:r`<p class="fp3d-rp-note">${this.t(this.canEdit?"panel_empty":"panel_empty_viewer")}</p>`:r`<p class="fp3d-rp-note">${this.t(this.canEdit?"panel_no_area":"panel_no_area_viewer")}</p>`}
        ${H?r`<fp3d-room-list-edit
              .hass=${this.hass}
              .roomId=${t.id}
              .arranged=${this.editList(t)}
              .hiddenIds=${t.hidden??[]}
              .layout=${c??null}
              .allGroups=${F(c)}
              .nameOf=${l=>this.name(l)}
              .iconOf=${l=>{let w=v(l);return w?K(w):null}}
              .t=${l=>this.t(l)}
            ></fp3d-room-list-edit>`:r`${f.pinned.length?this.section("panel_pinned",f.pinned.map(l=>this.rowOf(this.hass.states[l]))):p}
            ${f.groups.map(l=>this.groupSection(l.group,l.ids,$,P,O))}`}
        </fieldset>
        ${h?r`<button class="fp3d-btn fp3d-rp-small fp3d-rp-more" @click=${()=>this._showAll=!this._showAll}>
              ${this._showAll?this.t("panel_less"):this.t("panel_more",{n:h})}
            </button>`:p}
      </div>
      ${["w","s","sw"].map(l=>this.renderEdge(l))}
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
    ></div>`}toggleEdit(){if(this._editing){this._editing=!1;return}import("./home-3d-listedit-G3FZ4N5S.js").then(()=>this._editing=!0)}editList(t){let e={...t,hidden:[]},{shown:i,more:s}=this.floor?M(this.hass,this.floor,e,this.building?G(this.building,t.id):[]):{shown:A(this.hass,t.area_id),more:[]},a=new Set([...t.hidden??[],...t.panel_layout?.pinned??[]]),o=B(this.hass,s).map(c=>c.primary).filter(c=>this._showAll||a.has(c));return D([...new Set([...i,...o])].filter(c=>!!this.hass.states[c]),v,t.panel_layout)}rowOf(t){let e=v(t.entity_id);return e==="light"?this.lightRow(t):e==="cover"?this.coverRow(t):e==="climate"?this.climateRow(t):e==="media"?this.mediaRow(t):e==="camera"?this.cameraTile(t):e==="sensor"||e==="binary"?this.sensorRow(t):e==="scene"||e==="script"?r`<div class="fp3d-rp-scenes">${this.sceneButton(t)}</div>`:e==="button"?this.buttonRow(t):e&&!Z.has(e)&&e!=="lock"?this.sensorRow(t):this.switchRow(t)}buttonRow(t){let e=t.entity_id;return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon">${_("button")}</span>
      ${this.nameButton(e)}
      <button class="fp3d-btn fp3d-rp-small" ?disabled=${g(t)} @click=${async()=>await this.askFor(e)&&this.call(e.slice(0,e.indexOf(".")),"press",{entity_id:e})}>
        ${this.t("device_press")}
      </button>
    </div>`}sceneButton(t){return r`<button class="fp3d-btn" ?disabled=${g(t)} @click=${()=>this.call(v(t.entity_id)==="scene"?"scene":"script","turn_on",{entity_id:t.entity_id})}>
      ${this.name(t.entity_id)}
    </button>`}groupSection(t,e,i,s,a){let o=e.map(n=>this.hass.states[n]);if(t==="lights")return this.section("panel_lights",o.map(n=>this.lightRow(n)),r`${s.length<i.length?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("light","turn_on",i.filter(n=>!g(n)).map(n=>n.entity_id))}>
              ${this.t("panel_all_on")}
            </button>`:p}${s.length?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("light","turn_off",s.map(n=>n.entity_id))}>
              ${this.t("panel_all_off")}
            </button>`:p}`);if(t==="covers")return this.section("panel_covers",o.map(n=>this.coverRow(n)),a.filter(n=>x(n).open||x(n).close).length>1?r`<button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("cover","open_cover",a.filter(n=>!g(n)&&x(n).open).map(n=>n.entity_id))}>
                ${this.t("panel_all_open")}</button
              ><button class="fp3d-btn fp3d-rp-small" @click=${()=>this.callAll("cover","close_cover",a.filter(n=>!g(n)&&x(n).close).map(n=>n.entity_id))}>
                ${this.t("panel_all_close")}
              </button>`:p);if(t==="scenes")return this.section("panel_scenes",[r`<div class="fp3d-rp-scenes">${o.map(n=>this.sceneButton(n))}</div>`]);let c={climate:"panel_climate",media:"panel_media",switches:"panel_switches",cameras:"panel_cameras",sensors:"panel_sensors"};return this.section(c[t],o.map(n=>this.rowOf(n)))}facts(t){let e=[],i=this.room,s=(n,h)=>{let u=st(this.hass,this.floor,i,n);if(u===null)return null;if(n==="temperature")return`${k(this.hass,it(this.hass,u),1)} ${E(this.hass)}`;let m=et(this.hass,this.floor,i,n)[0],f=this.hass.states[m]?.attributes.unit_of_measurement??h;return`${k(this.hass,u,1)} ${f}`},a=t.find(n=>typeof n.attributes.current_temperature=="number"),o=s("temperature","\xB0C");o?e.push(o):a&&i.climate?.temperature!=="none"&&e.push(`${k(this.hass,a.attributes.current_temperature,1)} ${E(this.hass)}`);let c=s("humidity","%");return c&&e.push(c),e}section(t,e,i=p){return r`<div class="fp3d-rp-sec">
      <div class="fp3d-rp-sec-head"><h3>${this.t(t)}</h3>${i}</div>
      ${e}
    </div>`}lightRow(t){let e=t.attributes,i=t.state==="on",s=e.supported_color_modes??[],a=s.some(f=>f!=="onoff"),o=s.includes("color_temp"),c=s.some(f=>["hs","rgb","rgbw","rgbww","xy"].includes(f)),n=typeof e.brightness=="number"?Math.round(e.brightness/255*100):100,h=e.min_color_temp_kelvin??2200,u=e.max_color_temp_kelvin??6500,m=t.entity_id;return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${i?"fp3d-rp-on":""}">${_("light")}</span>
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
              @change=${f=>this.call("light","turn_on",{entity_id:m,brightness_pct:Number(f.target.value)})}
          /></label>`:p}
      ${i&&o?r`<label class="fp3d-rp-slider fp3d-rp-ct"
            ><span>${this.t("color_temp")}</span>
            <input
              type="range"
              min=${h}
              max=${u}
              step="50"
              .value=${String(e.color_temp_kelvin??h)}
              @change=${f=>this.call("light","turn_on",{entity_id:m,color_temp_kelvin:Number(f.target.value)})}
          /></label>`:p}
      ${i&&c?r`<div class="fp3d-rp-swatches" role="group" aria-label=${this.t("color")}>
            ${Ot.map(f=>r`<button
                class="fp3d-rp-swatch"
                style="--c: rgb(${f.join(",")})"
                aria-label="rgb(${f.join(", ")})"
                @click=${()=>this.call("light","turn_on",{entity_id:m,rgb_color:f})}
              ></button>`)}
          </div>`:p}
    </div>`}coverRow(t){let e=t.attributes,i=x(t),s=t.entity_id,a=g(t),o=(h,u,m=!1)=>r`<button class="fp3d-btn fp3d-rp-small" ?disabled=${a} @click=${async()=>(!m||await this.askFor(s))&&this.call("cover",u,{entity_id:s})}>${this.t(h)}</button>`,c=rt(this.building,s),n=(h,u,m,f,y=$=>$)=>{let $=u;return r`<label class="fp3d-rp-slider"
        ><span>${this.t(h)}</span>
        <input
          type="range"
          min="0"
          max="100"
          ?disabled=${a}
          .value=${String(u)}
          @change=${O=>{this.moveSlider(O,s,$,R=>this.call("cover",m,{entity_id:s,[f]:y(R)}))}}
      /></label>`};return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon">${_("cover")}</span>
      ${this.nameButton(s)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      <div class="fp3d-rp-buttons">
        ${i.open?o("cover_open","open_cover",!0):p}${i.stop?o("cover_stop","stop_cover"):p}${i.close?o("cover_close","close_cover",!0):p}
      </div>
      ${i.position?n("position",e.current_position,"set_cover_position","position"):p}
      ${i.tiltOpen||i.tiltStop||i.tiltClose?r`<div class="fp3d-rp-buttons fp3d-rp-wide">
            ${i.tiltOpen?o("cover_tilt_open","open_cover_tilt",!0):p}${i.tiltStop?o("cover_stop","stop_cover_tilt"):p}${i.tiltClose?o("cover_tilt_close","close_cover_tilt",!0):p}
          </div>`:p}
      ${i.tiltPosition?n("cover_tilt",nt(t,c)??0,"set_cover_tilt_position","tilt_position",h=>c?100-h:h):p}
    </div>`}climateRow(t){let e=t.attributes,i=t.entity_id,s=typeof e.temperature=="number"?e.temperature:null,a=e.target_temp_step??.5,o=e.min_temp??5,c=e.max_temp??30,n=e.hvac_modes??[],h=u=>this.call("climate","set_temperature",{entity_id:i,temperature:Math.min(c,Math.max(o,Math.round(u/a)*a))});return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${e.hvac_action==="heating"?"fp3d-rp-on":""}">${_("climate")}</span>
      ${this.nameButton(i)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      ${s!==null?r`<div class="fp3d-rp-stepper fp3d-rp-wide">
            <button class="fp3d-btn" aria-label=${this.t("temp_down")} @click=${()=>h(s-a)}>−</button>
            <span><small>${this.t("target_temp")}</small> ${k(this.hass,s,1)} ${E(this.hass)}</span>
            <button class="fp3d-btn" aria-label=${this.t("temp_up")} @click=${()=>h(s+a)}>+</button>
          </div>`:p}
      ${n.length>1?r`<div class="fp3d-rp-chips">
            ${n.map(u=>r`<button
                class="fp3d-chip"
                aria-pressed=${t.state===u}
                @click=${()=>this.call("climate","set_hvac_mode",{entity_id:i,hvac_mode:u})}
              >
                ${this.stateLabel(u)}
              </button>`)}
          </div>`:p}
    </div>`}stateOf(t,e=T(this.hass,t)){if(this.room?.no_state?.includes(t.entity_id))return"";let i=v(t.entity_id);return t.state==="unknown"&&i!=="sensor"&&i!=="binary"?"":e}stateLabel(t){let e=`state_${t}`,i=this.t(e);return i===e?t:i}mediaRow(t){let e=t.attributes,i=t.entity_id,s=g(t)||t.state==="off",a=[e.media_title,e.media_artist].filter(o=>typeof o=="string"&&o).join(" \xB7 ");return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${t.state==="playing"?"fp3d-rp-on":""}">${_("media")}</span>
      ${this.nameButton(i)}
      <span class="fp3d-rp-state">${this.stateOf(t,this.stateLabel(t.state))}</span>
      ${a?r`<p class="fp3d-rp-media fp3d-rp-wide">${a}</p>`:p}
      <div class="fp3d-rp-buttons fp3d-rp-wide">
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("previous")} ?disabled=${s} @click=${()=>this.call("media_player","media_previous_track",{entity_id:i})}>
          ${U(z.previous)}
        </button>
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("play_pause")} ?disabled=${g(t)} @click=${()=>this.call("media_player",t.state==="playing"?"media_pause":"media_play",{entity_id:i})}>
          ${U(t.state==="playing"?z.pause:z.play)}
        </button>
        <button class="fp3d-btn fp3d-rp-small" aria-label=${this.t("next")} ?disabled=${s} @click=${()=>this.call("media_player","media_next_track",{entity_id:i})}>
          ${U(z.next)}
        </button>
      </div>
      ${typeof e.volume_level=="number"?r`<label class="fp3d-rp-slider"
            ><span>${this.t("volume")}</span>
            <input
              type="range"
              min="0"
              max="100"
              .value=${String(Math.round(e.volume_level*100))}
              @change=${o=>this.call("media_player","volume_set",{entity_id:i,volume_level:Number(o.target.value)/100})}
          /></label>`:p}
    </div>`}switchRow(t){let e=t.entity_id,i=v(e),s=e.slice(0,e.indexOf(".")),a=i==="lock"?t.state==="unlocked"||t.state==="open":i==="valve"?C(t):t.state==="on",o=()=>i==="lock"?this.call("lock",a?"lock":"unlock",{entity_id:e}):this.call(s,"toggle",{entity_id:e});return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${a?"fp3d-rp-on":""}">${_(i)}</span>
      ${this.nameButton(e)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
      ${this.toggle(t,a,o)}
    </div>`}cameraTile(t){let e=t.attributes.entity_picture,i=e&&!g(t)?e.startsWith("data:")?e:`${e}${e.includes("?")?"&":"?"}fp3d=${this._tick}`:null,s=this.floor?.placements.some(o=>o.entity_id===t.entity_id),a=r`${i?r`<img src=${i} alt=${this.name(t.entity_id)} loading="lazy" />`:r`<span class="fp3d-rp-note">${T(this.hass,t)}</span>`}
      <span class="fp3d-rp-camera-name">${this.name(t.entity_id)}</span>`;return r`<div class="fp3d-rp-camera-wrap">
      ${this.readOnly?r`<div class="fp3d-rp-camera fp3d-rp-camera-still">${a}</div>`:r`<button class="fp3d-rp-camera" title=${this.t("camera_live")} @click=${()=>I(this,t.entity_id)}>${a}</button>`}
      ${s&&!this.noLook&&!this.readOnly?r`<button
            class="fp3d-rp-look"
            title=${this.t("through_camera")}
            @click=${()=>this.dispatchEvent(new CustomEvent("camera-look",{detail:{entity:t.entity_id},bubbles:!0,composed:!0}))}
          >
            ${this.t("through_camera")}
          </button>`:p}
    </div>`}sensorRow(t){let e=v(t.entity_id),i=e==="binary"?t.state==="on":e!=="sensor"&&C(t);return r`<div class="fp3d-rp-row">
      <span class="fp3d-rp-icon ${i?"fp3d-rp-on":""}">${_(e)}</span>
      ${this.nameButton(t.entity_id)}
      <span class="fp3d-rp-state">${this.stateOf(t)}</span>
    </div>`}fire(t){this.dispatchEvent(new CustomEvent(t,{bubbles:!0,composed:!0}))}static styles=[ot,lt,J`:host{display:block}:host([sized]) .fp3d-rp{height:100%}.fp3d-rz{position:absolute;z-index:2;touch-action:none}.fp3d-rz-w{left:0;top:18px;bottom:18px;width:8px;cursor:ew-resize}.fp3d-rz-s{left:18px;right:18px;bottom:0;height:8px;cursor:ns-resize}.fp3d-rz-sw{left:0;bottom:0;width:18px;height:18px;cursor:nesw-resize}.fp3d-rz:hover,.fp3d-rz:focus-visible{background:var(--fp3d-accent);opacity:0.45}.fp3d-rp-grab{display:none}@container fp3d ((max-width:700px) or ((orientation:portrait) and (max-width:1000px))){:host{--fp3d-sheet:1}.fp3d-rz{display:none}.fp3d-rp-grab{display:flex;justify-content:center;align-items:center;flex:none;height:22px;cursor:ns-resize;touch-action:none}.fp3d-rp-grab span{width:40px;height:5px;border-radius:3px;background:var(--fp3d-muted);opacity:0.6}.fp3d-rp-grab:focus-visible{outline:2px solid var(--fp3d-accent);outline-offset:-2px}.fp3d-rp-head{touch-action:none}}.fp3d-rp{position:relative;pointer-events:auto;display:flex;flex-direction:column;max-height:100%;background:var(--fp3d-chrome-solid);border:1px solid var(--fp3d-line);border-radius:18px;box-shadow:var(--fp3d-shadow);overflow:hidden}.fp3d-rp-controls{display:contents;border:0;margin:0;padding:0;min-width:0}.fp3d-rp-ro .fp3d-rp-body :is(button,input,select):disabled{opacity:0.45;cursor:not-allowed}.fp3d-rp-camera-still{cursor:default}.fp3d-rp-ro-note{color:#ffb020}.fp3d-rp-head{display:flex;align-items:flex-start;gap:10px;padding:14px 14px 10px 16px;border-bottom:1px solid var(--fp3d-line)}.fp3d-rp-head > div{flex:1;min-width:0}.fp3d-rp-sheets{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.fp3d-rp-sheet{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--fp3d-line);background:color-mix(in srgb,var(--fp3d-accent,#37e0ff) 12%,transparent);color:inherit;font:inherit;font-size:13px;cursor:pointer}.fp3d-rp-sheet:hover{border-color:var(--fp3d-accent,#37e0ff)}h2:focus:not(:focus-visible){outline:none}h2{margin:0;font:700 21px var(--fp3d-title-font);letter-spacing:-0.01em}.fp3d-rp-facts{margin:2px 0 0;color:var(--fp3d-muted);font-size:13px;font-variant-numeric:tabular-nums}.fp3d-rp-close{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:none;background:rgba(255,255,255,0.06);color:var(--fp3d-text);cursor:pointer}.fp3d-rp-fold{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:6px 14px;border:none;border-bottom:1px solid var(--fp3d-line);background:rgba(255,255,255,0.04);color:var(--fp3d-text);font:inherit;font-size:13px;font-weight:600;cursor:pointer}:host([compact]) .fp3d-rp-fold{border-bottom:none}:host([compact]) .fp3d-rp-body{display:none}.fp3d-rp-body{overflow-y:auto;padding:6px 14px 16px 16px;display:grid;gap:14px;overscroll-behavior:contain}.fp3d-rp-note{color:var(--fp3d-muted);font-size:13px;margin:8px 0 0}.fp3d-rp-sec-head{display:flex;align-items:center;justify-content:space-between;margin-top:6px}h3{margin:0;font-size:11.5px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:var(--fp3d-muted)}.fp3d-rp-row{display:grid;grid-template-columns:28px 1fr auto auto;align-items:center;gap:6px 10px;padding:9px 0;border-bottom:1px solid var(--fp3d-line)}.fp3d-rp-row:last-child{border-bottom:none}.fp3d-rp-row > :nth-child(n + 5),.fp3d-rp-row > .fp3d-rp-wide{grid-column:2 / -1}.fp3d-rp-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--fp3d-muted);background:rgba(91,124,255,0.12)}.fp3d-rp-on{color:#2a1a00;background:var(--fp3d-warm);box-shadow:0 0 14px rgba(255,181,71,0.55)}.fp3d-rp-name{font:inherit;font-weight:500;color:var(--fp3d-text);background:none;border:none;padding:0;text-align:left;cursor:pointer;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp3d-rp-state{font-size:12.5px;color:var(--fp3d-muted);font-variant-numeric:tabular-nums;white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis}.fp3d-rp-row > .fp3d-rp-state:last-child{grid-column:3 / -1;justify-self:end}.fp3d-switch{position:relative;width:44px;height:26px;border-radius:999px;border:none;background:rgba(255,255,255,0.1);cursor:pointer}.fp3d-switch::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#e6eefc;transition:transform 0.2s ease}.fp3d-switch[aria-checked="true"]{background:var(--fp3d-warm)}.fp3d-switch[aria-checked="true"]::after{transform:translateX(18px)}.fp3d-switch:disabled{opacity:0.4;cursor:default}.fp3d-rp-slider{display:grid;grid-template-columns:110px 1fr;align-items:center;gap:10px;font-size:12px;color:var(--fp3d-muted)}.fp3d-rp-slider input{width:100%;accent-color:var(--fp3d-accent)}.fp3d-rp-ct input{accent-color:var(--fp3d-warm)}.fp3d-rp-swatches,.fp3d-rp-buttons,.fp3d-rp-chips,.fp3d-rp-scenes{display:flex;flex-wrap:wrap;gap:6px}.fp3d-rp-swatch{width:26px;height:26px;border-radius:50%;border:1px solid rgba(255,255,255,0.2);background:var(--c);box-shadow:0 0 10px var(--c);cursor:pointer}.fp3d-rp-camera{position:relative;display:block;width:100%;aspect-ratio:16 / 9;margin:6px 0;padding:0;border:1px solid var(--fp3d-line);border-radius:12px;overflow:hidden;background:#05080f;cursor:pointer}.fp3d-rp-camera img{width:100%;height:100%;object-fit:cover;display:block}.fp3d-rp-camera-wrap{position:relative}.fp3d-rp-look{position:absolute;right:8px;bottom:12px;padding:4px 10px;border:1px solid var(--fp3d-line);border-radius:999px;background:rgba(7,11,20,0.8);color:var(--fp3d-accent);font:inherit;font-size:12px;font-weight:600;cursor:pointer}.fp3d-rp-camera-name{position:absolute;left:8px;bottom:6px;padding:2px 8px;border-radius:8px;background:rgba(7,11,20,0.75);color:var(--fp3d-text);font-size:12px;font-weight:600}.fp3d-rp-more{justify-self:start}.fp3d-rp-small{display:inline-flex;align-items:center;justify-content:center;padding:5px 10px;min-height:30px;font-size:13px}.fp3d-rp-stepper{display:flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums;font-weight:600}.fp3d-rp-stepper small{color:var(--fp3d-muted);font-weight:500;margin-right:4px}.fp3d-rp-stepper .fp3d-btn{width:36px;padding:4px 0;font-size:17px}.fp3d-rp-chips .fp3d-chip{box-shadow:none;border:1px solid var(--fp3d-line);min-height:30px;padding:4px 11px;font-size:13px}.fp3d-rp-media{margin:0;font-size:12.5px;color:var(--fp3d-muted)}button:focus-visible,input:focus-visible{outline:2px solid var(--fp3d-accent);outline-offset:2px}@media (pointer:coarse){.fp3d-rp-close,.fp3d-rp-icon,.fp3d-rp-swatch{width:44px;height:44px}.fp3d-rp-stepper .fp3d-btn{width:44px}.fp3d-rp-row{grid-template-columns:44px 1fr auto auto}.fp3d-rp-small,.fp3d-rp-sheet,.fp3d-rp-chips .fp3d-chip{min-height:44px}}`]};X("fp3d-room-panel",W);export{W as Fp3dRoomPanel};
