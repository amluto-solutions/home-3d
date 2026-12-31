import{a as X}from"./home-3d-settings-chunk-QNFFIKWB.js";import{a as T,b as U,c as H,d as L,e as O,f as B,g as R,h as $,i as D,j as v,k as S,l as I}from"./home-3d-settings-chunk-IAHO42UY.js";import{a as j}from"./home-3d-settings-chunk-4DOA2KHF.js";import{b as q}from"./home-3d-settings-chunk-GFX7LGJK.js";import{a as F,b as N}from"./home-3d-settings-chunk-DSI6HKBK.js";import{a as Y,b as G}from"./home-3d-settings-chunk-RKD7GZPO.js";import"./home-3d-settings-chunk-2QNTJIMW.js";import"./home-3d-settings-chunk-FBYMRLAL.js";import"./home-3d-settings-chunk-XGVZOSBK.js";import{a as K}from"./home-3d-settings-chunk-JVXQV2YJ.js";import{b as C,c as d,d as y,f as h,h as V}from"./home-3d-settings-chunk-4ROFM3IR.js";function J(e,n,t){let r;return()=>{if(!r){let o=new URL(`./${e}.js?v=${n()}`,new URL(import.meta.url)).href;for(let l of t?.()??[])import(new URL(`./${l}`,new URL(import.meta.url)).href).catch(()=>{});r=Promise.all([X(import(o)),j()]).then(([l])=>l).catch(l=>{throw r=void 0,l})}return r}}var Q=J("home-3d-osm",()=>"aaa956685d0e");var M=150;function W(e,n){let t=e.settings.surroundings?.flat===!0,r=e.settings.surroundings?.roofs===!0;return{...e,settings:{...e.settings,north:n.north,surroundings:{...n.surroundings,...t?{flat:t}:{},...r?{roofs:r}:{}}}}}function P(e){let n=e?.kind;return n==="busy"||n==="empty"?`surround_err_${n}`:"surround_err_offline"}function z(e){let n=e?.config?.latitude,t=e?.config?.longitude;return typeof n=="number"&&typeof t=="number"&&!(n===0&&t===0)?{lat:n,lon:t}:null}var k=.5,f=70;function w(e,n){let t=e.settings.surroundings;if(!t)return e;let r={...t},o={...e,settings:{...e.settings,surroundings:r}};return n(r,o),o}function tt(e,n){let t=D(e,n);t!==void 0&&(e.own=t)}function nt(e,n){return w(e,(t,r)=>{let o=I(t,r.settings.north??0,n,B(r)??[0,0]);t.x=o.x,t.z=o.z,r.settings.north=o.north,tt(t,r)})}function rt(e,n,t){return w(e,(r,o)=>{r.x=Math.round((r.x+n)*100)/100,r.z=Math.round((r.z+t)*100)/100,tt(r,o)})}function st(e,n){return w(n,(t,r)=>{let o=t.own===void 0?R(t):t.own,l=e.placeUnderPlan(t,o,r);t.own=o,t.x=l.x,t.z=l.z,r.settings.north=l.north})}function et(e,n){return w(e,(t,r)=>{let o=!$(t,r).has(n),l=$({...t,hide:[],show:[]},r).has(n),a=(t.hide??[]).filter(p=>p!==n),c=(t.show??[]).filter(p=>p!==n);o!==l&&(o?a:c).push(n),a.length?t.hide=a:delete t.hide,c.length?t.show=c:delete t.show})}function Z(e,n){let t=Math.round(Math.max(-v,Math.min(v,n))*100)/100,r={...e.settings};return Number.isFinite(t)&&t!==0?r.surroundings_y=t:delete r.surroundings_y,{...e,settings:r}}var A=class extends V{static properties={hass:{attribute:!1},building:{attribute:!1},t:{attribute:!1},osm:{attribute:!1},_radius:{state:!0},_busy:{state:!0},_error:{state:!0}};abort=null;constructor(){super(),this.building=null,this.t=n=>n,this.osm=Q,this._radius=null,this._busy=!1,this._error=null}disconnectedCallback(){super.disconnectedCallback(),this.abort?.abort()}get map(){return this.building?.settings.surroundings??null}commit(n,t=null){try{N(n.settings.surroundings??null)}catch{return this._big=(F(n.settings.surroundings??null)/1048576).toFixed(1),this._error="surround_err_big",!1}return this._error=null,this.dispatchEvent(new CustomEvent("settings-edit",{detail:{building:n,key:t},bubbles:!0,composed:!0})),!0}_big="";async load(){let n=this.building,t=z(this.hass);if(!(!n||!t||this._busy)){this._busy=!0,this._error=null,this.abort=new AbortController;try{let o=await(await this.osm()).loadSurroundings(t.lat,t.lon,this._radius??this.map?.radius??150,n,this.abort.signal),l=this.building??n;this.commit(W(l,{surroundings:o.surroundings,north:o.north}))}catch(r){this.abort?.signal.aborted||(this._error=P(r))}finally{this._busy=!1,this.abort=null}}}cancel(){this.abort?.abort()}async realign(){let n=this.building;if(n?.settings.surroundings)try{let t=await this.osm();this.commit(st(t,this.building??n))}catch(t){this._error=P(t)}}removeMap(){let n=this.building;if(!n)return;let t=Z({...n,settings:{...n.settings,surroundings:null}},0);this.commit(t)}set(n){let t=this.building,r=this.map;t&&r&&this.commit({...t,settings:{...t.settings,surroundings:{...r,...n(r)}}})}nudge(n){let t=this.building;t&&this.commit(n(t),"surround:move")}renderPick(n,t){let r=t.settings.north??0,o=B(t)??[n.x,n.z],[l,a]=[o[0]-f/2,o[1]-f/2],c=s=>s.map(i=>L(n,r,i)),p=s=>!(s.every(i=>i[0]<l)||s.every(i=>i[0]>l+f)||s.every(i=>i[1]<a)||s.every(i=>i[1]>a+f)),g=s=>s.map(i=>i.join(",")).join(" "),m=$(n,t),u=s=>{let i=this.building;i&&this.commit(et(i,s))};return d`<svg class="pick" viewBox="${l} ${a} ${f} ${f}" role="group" aria-label=${this.t("surround_pick")}>
      ${n.areas.map(s=>({k:s.k,q:c(s.p)})).filter(s=>p(s.q)).map(s=>y`<polygon class=${`area ${s.k}`} points=${g(s.q)} />`)}
      ${n.ways.map(s=>({k:s.k,w:s.w,q:c(s.p)})).filter(s=>p(s.q)).map(s=>y`<polyline class=${`way ${s.k}`} points=${g(s.q)} stroke-width=${Math.max(.6,s.w)} />`)}
      ${O(t).map(s=>y`<polygon class="room" points=${g(s)} />`)}
      ${n.buildings.map((s,i)=>{let b=c(s.p);if(!p(b))return h;let _=m.has(i),E=this.t(_?"surround_pick_show":"surround_pick_hide");return y`<polygon
          class=${_?"house hid":"house"}
          data-i=${i}
          points=${g(b)}
          role="button"
          tabindex="0"
          aria-pressed=${_?"true":"false"}
          aria-label=${E}
          @click=${()=>u(i)}
          @keydown=${x=>{(x.key==="Enter"||x.key===" ")&&(x.preventDefault(),u(i))}}
        ><title>${E}</title></polygon>`})}
    </svg>`}render(){let n=this.building;if(!n)return h;let t=this.t,r=this.map,o=z(this.hass),l=this._radius??r?.radius??150,a=this._busy,c=r?new Date(r.at*1e3).toLocaleDateString(q(this.hass)):"",p=Math.round(n.settings.north??0),g=(u,s,i)=>d`<button class="fp3d-btn" title=${t(s,{deg:Math.abs(u)})} aria-label=${t(s,{deg:Math.abs(u)})} @click=${()=>this.nudge(b=>nt(b,u))}>${i} ${Math.abs(u)}°</button>`,m=(u,s,i,b)=>d`<button class="fp3d-btn" title=${t(i)} aria-label=${t(i)} @click=${()=>this.nudge(_=>rt(_,u,s))}>${b}</button>`;return d`<p class="sub">${t("surround_privacy")}</p>
      <p class="sub">${t("surround_old_versions")}</p>
      ${o?h:d`<p class="warn" role="alert">${t("surround_no_location")}</p>`}
      <div class="row">
        <span class="lbl" id="radius">${t("surround_radius")}</span>
        <div class="fp3d-seg" role="group" aria-labelledby="radius">
          ${T.map(u=>d`<button aria-pressed=${u===l?"true":"false"} ?disabled=${a} @click=${()=>this._radius=u}>${u} m</button>`)}
        </div>
      </div>
      <div class="row">
        <button class="fp3d-btn fp3d-primary" ?disabled=${!o||a} @click=${()=>{this.load()}}>${t(a?"surround_loading":r?"surround_reload":"surround_load")}</button>
        ${a?d`<button class="fp3d-btn" @click=${()=>this.cancel()}>${t("cancel")}</button>`:h}
        ${r&&!a?d`<button class="fp3d-btn fp3d-danger" @click=${()=>this.removeMap()}>${t("surround_remove")}</button>`:h}
      </div>
      ${this._error?d`<p class="warn" role="alert">${t(this._error,{mb:this._big})}</p>`:h}
      ${r?d`<label class="check"><input type="checkbox" .checked=${r.on} @change=${u=>this.set(()=>({on:u.target.checked}))} /> ${t("surround_show")}</label>
            <label class="check"><input type="checkbox" .checked=${r.flat===!0} @change=${u=>this.set(()=>({flat:u.target.checked}))} /> ${t("surround_flat")}</label>
            <label class="check"><input type="checkbox" .checked=${r.roofs===!0} ?disabled=${r.flat===!0} @change=${u=>this.set(()=>({roofs:u.target.checked||void 0}))} /> ${t("surround_roofs")}</label>
            <div class="row">
              <label class="lbl" for="surround-y">${t("surround_y")}</label>
              <input
                id="surround-y"
                class="num"
                type="number"
                inputmode="decimal"
                step="0.05"
                min=${-v}
                max=${v}
                .value=${String(S(n))}
                @change=${u=>{let s=u.target,i=Number(s.value.trim().replace(",","."));s.value.trim()===""||!Number.isFinite(i)?s.value=String(S(n)):this.building&&this.commit(Z(this.building,i))}}
              />
            </div>
            <p class="sub">${t("surround_y_hint")}</p>
            <p class="sub">${t("surround_stats",{buildings:r.buildings.length-$(r,n).size,ways:r.ways.length,trees:r.trees.length,date:c})}</p>
            <h4>${t("surround_align")}</h4>
            <p class="sub">${t(typeof r.own=="number"?"surround_align_hint":"surround_no_own")}</p>
            <div class="row">${g(-90,"surround_turn_left","\u21BA")}${g(-1,"surround_turn_left","\u21BA")}${g(1,"surround_turn_right","\u21BB")}${g(90,"surround_turn_right","\u21BB")}</div>
            <div class="row">
              ${m(-k,0,"surround_move_left","\u2190")}${m(0,-k,"surround_move_up","\u2191")}${m(0,k,"surround_move_down","\u2193")}${m(k,0,"surround_move_right","\u2192")}
              <button class="fp3d-btn" @click=${()=>{this.realign()}}>${t("surround_realign")}</button>
            </div>
            <p class="sub">${t("surround_north",{deg:p})}</p>
            <h4>${t("surround_pick")}</h4>
            <p class="sub">${t("surround_pick_hint")}</p>
            ${this.renderPick(r,n)}`:h}
      <p class="sub credit"><a href=${U} target="_blank" rel="noopener">${H}</a></p>`}static styles=[Y,G,C`:host{display:block}.sub{color:var(--fp3d-muted,#94a3b8);font-size:12.5px;margin:0 0 10px}.warn{margin:0 0 10px;padding:8px 10px;border:1px solid var(--fp3d-warn,#ffd166);border-radius:8px;font-size:13px}h4{margin:16px 0 4px;font-size:14px}.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px}.lbl{font-size:13px}.check{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:13.5px}.num{width:7em}.credit a{color:inherit}.pick{display:block;width:100%;max-width:360px;aspect-ratio:1;border-radius:8px;background:#0a0e1c}.pick polygon,.pick polyline{vector-effect:non-scaling-stroke}.area{fill:rgba(61,224,160,0.1);stroke:none}.area.water{fill:rgba(55,160,255,0.2)}.way{fill:none;stroke:rgba(150,160,190,0.3);stroke-linecap:round;stroke-linejoin:round}.way.water{stroke:rgba(55,160,255,0.4)}.room{fill:rgba(55,224,255,0.25);stroke:#37e0ff;pointer-events:none}.house{fill:rgba(91,124,255,0.18);stroke:#5b7cff;stroke-width:1.5;cursor:pointer}.house.hid{fill:none;stroke:#ffd166;stroke-width:2;stroke-dasharray:6 4}.house:focus-visible{outline:2px solid var(--fp3d-accent,#37e0ff)}`]};K("h3d-surround-settings",A);export{M as DEFAULT_RADIUS,A as Fp3dSurroundSettings,k as STEP,P as errorKey,z as homeLocation,W as loaded,Z as raised,st as realigned,rt as shifted,et as toggled,nt as turned};
