import{a as ut}from"./home-3d-editor-chunk-HO6SIM7E.js";import{O as dt}from"./home-3d-editor-chunk-74WTWFO5.js";import"./home-3d-editor-chunk-PRJP6GA2.js";import{D as gt}from"./home-3d-editor-chunk-YA2K4E4W.js";import{b as st,c as rt,d as ot,v as at,w as lt,x as U}from"./home-3d-editor-chunk-ROOUTYVN.js";import{e as it}from"./home-3d-editor-chunk-WZ2JIAE2.js";import"./home-3d-editor-chunk-E2OWXYZL.js";import"./home-3d-editor-chunk-TAAEQO2A.js";import{b as ct}from"./home-3d-editor-chunk-7JF7EJW5.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import{a as pt,b as j,e as ft,f as mt,g as ht,h as W}from"./home-3d-editor-chunk-GO5P7ZNZ.js";import"./home-3d-editor-chunk-EE3X3GFJ.js";import{b as H}from"./home-3d-editor-chunk-SSQVEAZZ.js";import{C as T,c as nt}from"./home-3d-editor-chunk-NDMTY64P.js";import{R as z,cb as tt,d as Q,db as F,fb as et}from"./home-3d-editor-chunk-ER4WXAAO.js";import{c as p,d as G,f as b}from"./home-3d-editor-chunk-KOZ4ZVCG.js";function bt(o,t){let s=o<1024?[o,"B"]:o<1048576?[o/1024,"KB"]:[o/1024/1024,"MB"],n=s[0];return`${new Intl.NumberFormat(t,{maximumFractionDigits:n<10&&s[1]!=="B"?1:0}).format(n)} ${s[1]}`}var P=class{async storedImages(t,s){let n={};for(let e of ht(t))try{n[e]=await st(this.hass,e,s)}catch{}return n}async exportBackup(){if(this.hass){this._backupBusy=!0;try{let t=await at(this.hass),s=await this.storedImages(t.building,t.active),n=[];for(let h of t.homes??[])n.push(h.id===t.active?h:{...h,images:await this.storedImages(h.building,h.id)});let e=new Date().toISOString().slice(0,10),{collectModels:a,MAX_BACKUP_MODEL_BYTES:r}=await import("./home-3d-editor-backup-send-3QKER3PT.js"),{models:l,left:d}=await a(this.hass,t),f={...t,...t.homes?{homes:n}:{},exported_at:new Date().toISOString(),images:s,...Object.keys(l).length?{models:l}:{},...d.length?{models_left_out:d}:{}};W(`home-3d-${this.t("export_name_full")}-${e}.json`,JSON.stringify(f)),d.length&&await this.tell(this.t("backup_models_left_out",{items:d.join(", "),max:bt(r,this.hass.language)}))}catch(t){await this.tell(this.t("backup_import_error",{error:String(t?.message??t)}))}finally{this._backupBusy=!1}}}async importBackup(t){let s=t.target,n=s.files?.[0];if(s.value="",!n||!this.hass)return;let e;try{e=JSON.parse(await n.text())}catch{await this.tell(this.t("import_error_not_json"));return}if(e?.format!=="home3d-backup"||!e.building){await this.tell(this.t("backup_full_not_backup"));return}if(await this.ask(this.t("backup_full_confirm"),this.t("backup_restore"))){j(e.building);for(let a of e.homes??[])a.name=pt(a.name),j(a.building);this._backupBusy=!0;try{let{backupModelFiles:a,checkBackup:r,restoreBackup:l,restoreModels:d}=await import("./home-3d-editor-backup-send-3QKER3PT.js"),f=e.homes?.length?e.homes:null,h=f?f.map(v=>({home:v,images:v.images??(v.id===e.active?e.images??{}:{})})):[{images:e.images??{}}],$=(v,E)=>{let B=E===h.length-1,x=v.home?{homes:[{id:v.home.id,name:v.home.name,building:v.home.building}],...B&&e.active?{active:e.active}:{}}:void 0;return[v.home?null:e.building,B?e.packs:void 0,B?e.items:void 0,x,v.home?void 0:this.home]};for(let[v,E]of h.entries())await r(this.hass,...$(E,v));let{failed:M}=await d(this.hass,e),I=a(e),i=new Set(M.keys()),u=null,_=0,c=!1,m=[],g=new Set,k=[];for(let[v,E]of h.entries()){try{u=await l(this.hass,...$(E,v))}catch(x){if(!m.length)throw x;let V=x??{};await this.tell(this.t("backup_import_partial",{home:E.home?.name??"",done:m.join(", "),error:String(V.message??x)}));return}if(E.home&&u.skipped.some(x=>x.reason==="home_unreadable"&&x.id===E.home?.id)&&E.home){k.push(E.home.name);continue}E.home&&m.push(E.home.name);for(let x of u.missing_models??[])i.add(I.get(x)??x);for(let x of u.renamed??[])g.add(`${x.id} \u2192 ${x.as}`);for(let[x,V]of Object.entries(E.images))try{await rt(this.hass,x,V,E.home?.id??u.home_id??this.home),_++}catch(Ot){nt(Ot)&&(c=!0)}}if(!u)return;c&&await this.tell(this.t("images_full")),(!u.home_id||!this.home||u.home_id===this.home)&&(this.setDoc(tt(u.building)),this._floorId=u.building.floors[0]?.id??null,this.selectItem("room",null),this.fit()),this.dispatchEvent(new CustomEvent("packs-changed",{bubbles:!0,composed:!0}));let y=u.skipped.filter(v=>v.reason!=="home_unreadable"),S=y.length?` ${this.t("backup_full_skipped",{packs:y.map(v=>v.id).join(", ")})}`:"",w=k.length?` ${this.t("backup_homes_skipped",{homes:k.join(", ")})}`:"",A=g.size?` ${this.t("backup_items_renamed",{items:[...g].join(", ")})}`:"",O=i.size?` ${this.t("backup_models_missing",{items:[...i].join(", ")})}`:"";this._notice=this.t("backup_full_restored",{packs:u.packs,pictures:_})+S+w+A+O}catch(a){let r=a??{};if(r.code==="backup_too_large"){await this.tell(this.t("backup_part_too_large",{detail:String(r.message??"")}));return}let l=String(r.message??r.error?.message??r.code??r.error?.code??a);await this.tell(it(l)?this.t("backup_connection_error"):this.t("backup_import_error",{error:l}))}finally{this._backupBusy=!1}}}exportPlan(t){let s=new Date().toISOString().slice(0,10);W(`home-3d-${this.t(t?"export_name_template":"export_name_backup")}-${s}.json`,JSON.stringify(ft(this._doc,t),null,2))}async importPlan(t){let s=t.target,n=s.files?.[0];if(s.value="",!n||!this.hass)return;let e;try{e=Q(mt(await n.text()))}catch(a){let r=a.message;await this.tell(r==="not_json"?this.t("import_error_not_json"):r==="not_plan"?this.t("import_error_not_plan"):r==="plan_too_new"?this.t("import_error_too_new"):this.t("backup_import_error",{error:r}));return}await this.ask(this.t("backup_import_confirm"),this.t("ask_ok"))&&(await ot(this.hass,this.home).catch(()=>{}),this.setDoc(e),this._floorId=e.floors[0]?.id??null,this.selectItem("room",null),this.fit(),this._notice=this.t("backup_imported"))}renderBackup(){return p`<details class="fp3d-section">
      <summary>${this.t("backup")}</summary>
      <h4 class="fp3d-lib-head">${this.t("backup_file")}</h4>
      <div class="fp3d-actions">
        <button class="fp3d-btn" @click=${()=>this.exportPlan(!1)}>${this.t("backup_export")}</button>
        <button class="fp3d-btn" title=${this.t("backup_export_share_hint")} @click=${()=>this.exportPlan(!0)}>${this.t("backup_export_share")}</button>
        <label class="fp3d-btn fp3d-upload"
          >${this.t("backup_import")}<input type="file" accept="application/json,.json" @change=${this.importPlan}
        /></label>
      </div>
      <p class="fp3d-sub">${this.t("backup_hint")}</p>
      <h4 class="fp3d-lib-head">${this.t("export_head")}</h4>
      <div class="fp3d-actions"><button class="fp3d-btn" @click=${t=>this.openExport(t.currentTarget)}>${this.t("export_open")}</button></div>
      <p class="fp3d-sub">${this.t("export_hint")}</p>
      ${this.isEditor?p`<h4 class="fp3d-lib-head">${this.t("plan_import_backup_head")}</h4>
            <div class="fp3d-actions"><button class="fp3d-btn" @click=${()=>this.openImport()}>${this.t("plan_import")}</button></div>
            <p class="fp3d-sub">${this.t("plan_import_backup_hint")}</p>`:b}
      <h4 class="fp3d-lib-head">${this.t("backup_full")}</h4>
      <div class="fp3d-actions">
        <button class="fp3d-btn" ?disabled=${this._backupBusy} @click=${()=>this.exportBackup()}>${this._backupBusy?"\u2026":this.t("backup_full_export")}</button>
        ${this.isHaAdmin?p`<label class="fp3d-btn fp3d-upload"
              >${this.t("backup_full_import")}<input type="file" accept="application/json,.json" @change=${this.importBackup}
            /></label>`:p`<button class="fp3d-btn" disabled title=${this.t("backup_admin_only")}>${this.t("backup_full_import")}</button>`}
      </div>
      <p class="fp3d-sub">${this.t("backup_full_hint")}</p>
      ${this.isHaAdmin?b:p`<p class="fp3d-sub">${this.t("backup_admin_only")}</p>`}
    </details>`}};var Z=25,K=60,q=1440;var Pt=["lawn","bed","wild"];function _t(o){return(o.outdoor??[]).filter(t=>Pt.includes(t.type)&&t.points.length>=3)}var L=o=>o.split(".")[0];function yt(o,t,s,n=()=>!0){let e=o.entities?.[t]?.device_id;if(!e)return null;for(let a of Object.values(o.entities??{}))if(a.device_id===e&&a.entity_id!==t&&s.includes(L(a.entity_id))&&o.states[a.entity_id]&&n(a.entity_id))return a.entity_id;return null}function Lt(o,t){let s=L(t.entity);return s==="valve"||s==="switch"||s==="input_boolean"?t.entity:yt(o,t.entity,["valve","switch"])}function Dt(o,t,s){let n=Math.round(s);if(!(n>=1&&n<=q))return null;let e=Lt(o,t),a=r=>r?o.entities?.[r]?.platform??null:null;if(e&&a(e)==="rachio"&&L(e)==="switch")return{domain:"rachio",service:"start_watering",data:{entity_id:e,duration:n}};if(a(t.entity)==="hydrawise"||a(e)==="hydrawise"){let r=d=>o.states[d]?.attributes.device_class==="running",l=L(t.entity)==="binary_sensor"?t.entity:yt(o,t.entity,["binary_sensor"],r);if(l)return{domain:"hydrawise",service:"start_watering",data:{entity_id:l,duration:n}}}return null}var $t=(o,t)=>!!Dt(o,t,10);function X(o){let t=Object.keys(o.states).filter(n=>/^(valve|switch|input_boolean)\./.test(n)),s=n=>n.startsWith("valve.")?0:/sprinkl|irrigat|zone|water|lawn|garden|valve|station|rachio|hydrawise|opensprinkler/i.test(n)?1:2;return t.sort((n,e)=>s(n)-s(e)||n.localeCompare(e))}function vt(o){let t=[];for(let s of o.split(/[;\n]+/)){let n=s.trim().split(/[\s,]+/).filter(Boolean).map(Number);if(n.length){if(n.length!==2||!n.every(Number.isFinite))return null;t.push([Math.round(n[0]*1e3)/1e3,Math.round(n[1]*1e3)/1e3])}}return t.length>=3&&t.length<=64&&Math.abs(et(t))>=.01?t:null}var D=o=>(o??[]).map(t=>`${t[0]} ${t[1]}`).join("; ");var Ct=48,Nt=o=>/^(valve|switch|input_boolean|binary_sensor)\./.test(o),Rt=o=>/^(sensor|binary_sensor)\./.test(o),Vt=o=>/^(sensor|switch|valve|calendar)\./.test(o),kt=(o,t,s)=>{if(!o.trim())return null;let n=Number(o);return Number.isFinite(n)&&n>=t&&n<=s?Math.round(n):void 0},C=class{setIrrigation(t){let s=t(structuredClone(this._doc.settings.irrigation??{zones:[]})),n=!s.zones.length&&s.dry==null&&s.wet==null;this.setSettings({irrigation:n?null:s})}renderIrrigation(){let t=this.hass;if(!t)return b;let s=t.user?.is_admin===!0,n=this._doc.settings.irrigation??{zones:[]},e=this._doc.floors,a=e.flatMap(i=>_t(i).map(u=>({f:i,a:u}))),r=(i,u)=>{let _=a.find(m=>m.f.id===i&&m.a.id===u);if(!_)return"";let c=_.a.name?.trim()||this.t(_.a.type==="bed"?"irr_area_bed":_.a.type==="wild"?"irr_area_wild":"irr_area_lawn");return e.length>1?`${H(c)} (${H(_.f.name)})`:c},l=(i,u)=>this.setIrrigation(_=>({..._,zones:_.zones.map(c=>c.id===i?{...c,...u}:c)})),d=this.entityOptions(Nt),f=this.entityOptions(Rt),h=this.entityOptions(Vt),$=()=>{let i=new Set(n.zones.map(m=>`${m.floor_id}/${m.area??""}`)),u=a.find(m=>!i.has(`${m.f.id}/${m.a.id}`)),_=X(t).find(m=>!n.zones.some(g=>g.entity===m))??X(t)[0]??d[0]?.id;if(!_)return;let c=u?{id:F("irr"),entity:_,floor_id:u.f.id,area:u.a.id}:{id:F("irr"),entity:_,floor_id:e[0]?.id??"",points:[[0,0],[3,0],[3,3],[0,3]]};this.setIrrigation(m=>({...m,zones:[...m.zones,c]}))},M=(i,u,_,c,m=!1)=>p`<label class=${`fp3d-field${m?" fp3d-wide":""}`}
        >${i}
        <input type="text" .value=${u} placeholder=${_} ?disabled=${!s} @change=${g=>c(g.target.value,g.target)}
      /></label>`,I=(i,u,_,c)=>M(i,u==null?"":String(u),String(_),(m,g)=>{let k=kt(m,0,100);k===void 0?g.value=u==null?"":String(u):c(k)});return p`<div class="fp3d-form">
      <p class="fp3d-sub fp3d-wide">${this.t("irr_form_hint")}</p>
      ${s?b:p`<p class="fp3d-sub fp3d-wide">${this.t("dots_admin_only")}</p>`}
      ${I(this.t("irr_dry_below"),n.dry,Z,i=>this.setIrrigation(u=>({...u,dry:i})))}
      ${I(this.t("irr_wet_above"),n.wet,K,i=>this.setIrrigation(u=>({...u,wet:i})))}
      ${n.zones.map((i,u)=>{let _=i.entity?$t(t,i):!1;return p`<h4 class="fp3d-wide">${i.name?.trim()||r(i.floor_id,i.area??"")||(i.entity?T(t,i.entity):this.t("irr_zone_n",{n:u+1}))}</h4>
          ${M(this.t("irr_zone_name"),i.name??"",r(i.floor_id,i.area??""),c=>l(i.id,{name:c.trim().slice(0,100)||null}),!0)}
          ${this.entitySelect(this.t("irr_valve"),i.entity||null,void 0,d,c=>c&&c!=="none"&&l(i.id,{entity:c}),["valve","switch"])}
          <label class="fp3d-field fp3d-wide"
            >${this.t("irr_area")}
            <select
              ?disabled=${!s}
              @change=${c=>{let m=c.target.value,g=a.find(w=>w.f.id===i.floor_id&&w.a.id===i.area)?.a.points,k=[[0,0],[3,0],[3,3],[0,3]];if(m==="")return l(i.id,{area:null,points:i.points?.length?i.points:g?structuredClone(g):k});let[y,S]=m.split("/");l(i.id,{floor_id:y,area:S})}}
            >
              <option value="" ?selected=${!i.area}>${this.t("irr_area_own")}</option>
              ${a.map(c=>p`<option value=${`${c.f.id}/${c.a.id}`} ?selected=${i.floor_id===c.f.id&&i.area===c.a.id}>${r(c.f.id,c.a.id)}</option>`)}
            </select></label
          >
          ${e.length>1&&!i.area?p`<label class="fp3d-field fp3d-wide"
                >${this.t("irr_floor")}
                <select ?disabled=${!s} @change=${c=>l(i.id,{floor_id:c.target.value})}>
                  ${e.map(c=>p`<option value=${c.id} ?selected=${i.floor_id===c.id}>${c.name}</option>`)}
                </select></label
              >`:b}
          ${M(this.t("irr_outline"),D(i.points),i.area?this.t("irr_outline_area"):"0 0; 3 0; 3 3; 0 3",(c,m)=>{if(!c.trim())return i.area?l(i.id,{points:null}):void(m.value=D(i.points));let g=vt(c);g?l(i.id,{points:g}):m.value=D(i.points)},!0)}
          ${this.entitySelect(this.t("irr_moisture_sensor"),i.moisture??null,void 0,f,c=>l(i.id,{moisture:c&&c!=="none"?c:null}),["sensor","binary_sensor"])}
          ${this.entitySelect(this.t("irr_next_sensor"),i.next_run??null,void 0,h,c=>l(i.id,{next_run:c&&c!=="none"?c:null}),["sensor"])}
          ${I(this.t("irr_zone_dry"),i.dry,n.dry??Z,c=>l(i.id,{dry:c}))}
          ${I(this.t("irr_zone_wet"),i.wet,n.wet??K,c=>l(i.id,{wet:c}))}
          ${_?M(this.t("irr_duration"),i.duration==null?"":String(i.duration),"10",(c,m)=>{let g=kt(c,1,q);g===void 0?m.value=i.duration==null?"":String(i.duration):l(i.id,{duration:g})}):p`<p class="fp3d-sub fp3d-wide">${this.t("irr_untimed")}</p>`}
          <button class="fp3d-btn fp3d-wide-btn" ?disabled=${!s} @click=${()=>this.setIrrigation(c=>({...c,zones:c.zones.filter(m=>m.id!==i.id)}))}>${this.t("irr_zone_remove")}</button>`})}
      ${d.length?b:p`<p class="fp3d-sub fp3d-wide">${this.t("irr_no_valves")}</p>`}
      ${n.zones.length<Ct?p`<button class="fp3d-btn fp3d-wide-btn" ?disabled=${!s||!d.length} @click=${$}>${this.t("irr_zone_add")}</button>`:b}
    </div>`}};var xt=o=>{let t=typeof o=="number"?o:typeof o=="string"&&o.trim()!==""?Number(o):NaN;return Number.isFinite(t)?t:null};function wt(o,t){let s=t.slice(7),n=[];for(let e in o){if(!/^(device_tracker|sensor)\./.test(e))continue;let a=o[e].attributes??{};xt(a.x)!==null&&xt(a.y)!==null&&n.push(e)}return n.sort((e,a)=>+!e.includes(s)-+!a.includes(s)||e.localeCompare(a))}var Y=o=>o.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");function Et(o,t,s){let n=Y(s);if(!n)return[];let e=[];for(let r of t.floors)for(let l of r.placements){let d=o.states[l.entity_id]?.attributes?.friendly_name;e.push({id:l.entity_id,slugs:[Y(l.entity_id.split(".")[1]??""),typeof d=="string"?Y(d):""].filter(Boolean)})}let a=[];for(let r in o.states){let l=/^sensor\.(.+?)_distance_to_(.+)$/.exec(r);if(!l||!l[1].includes(n))continue;let d=l[2],f=e.find(h=>h.slugs.some($=>$===d||$.startsWith(`${d}_`)||d.startsWith(`${$}_`)));f&&!a.some(h=>h.receiver===f.id)&&a.push({sensor:r,receiver:f.id})}return a}var J=16;function Ut(o){let t=o.trim().split(/[\s,;]+/).filter(Boolean).map(Number);return t.length===2&&t.every(Number.isFinite)?[Math.round(t[0]*1e3)/1e3,Math.round(t[1]*1e3)/1e3]:null}var St=o=>o?`${o[0]} ${o[1]}`:"",jt=o=>/^(device_tracker|sensor)\./.test(o),Wt=o=>o.startsWith("sensor."),N=class{setPersonDots(t){let s=this._doc.settings.person_dots??{people:[]},n=t(structuredClone(s)),e=!n.people.length&&!n.align;this.setSettings({person_dots:e?null:n})}renderPersonDots(){let t=this.hass;if(!t)return b;let s=t.user?.is_admin===!0,n=this._doc.settings.person_dots??{people:[]},e=Object.keys(t.states).filter(i=>i.startsWith("person.")).sort(),a=i=>n.people.find(u=>u.person===i)??{person:i,on:!1},r=(i,u)=>this.setPersonDots(_=>{let c={...a(i),...u},m=_.people.filter(k=>k.person!==i),g=!c.on&&!c.xy&&!c.distances?.length&&c.radar!==!1;return{..._,people:g?m:[...m,c].sort((k,y)=>k.person.localeCompare(y.person))}}),l=this._doc.floors.flatMap(i=>i.placements.map(u=>({id:u.entity_id,label:`${H(T(t,u.entity_id))} (${H(i.name)})`}))),d=this.entityOptions(jt),f=this.entityOptions(Wt),h=n.align??null,$=i=>this.setPersonDots(u=>({...u,align:i===null?null:{tracker:u.align?.tracker??[[0,0],[1,0]],plan:u.align?.plan??[[0,0],[1,0]],...u.align?.mirror?{mirror:!0}:{},...i}})),M=(i,u,_)=>p`<label class="fp3d-field"
        >${i}
        <input
          type="text"
          inputmode="decimal"
          .value=${St(u)}
          ?disabled=${!s}
          @change=${c=>{let m=c.target,g=Ut(m.value);g?_(g):m.value=St(u)}}
      /></label>`,I=(i,u,_)=>{let c=h??{tracker:[[0,0],[1,0]],plan:[[0,0],[1,0]]},m=[c[i][0],c[i][1]];m[u]=_,$({[i]:m})};return p`<div class="fp3d-form">
        <p class="fp3d-sub fp3d-wide">${this.t("dots_privacy")}</p>
        ${s?b:p`<p class="fp3d-sub fp3d-wide">${this.t("dots_admin_only")}</p>`}
        ${e.length?e.map(i=>{let u=a(i),_=T(t,i),c=u.on?Et(t,this._doc,i.slice(7)).filter(y=>!(u.distances??[]).some(S=>S.sensor===y.sensor)):[],m=u.on?wt(t.states,i):[],g=u.distances??[],k=y=>r(i,{distances:y?.length?y:null});return p`<label class="fp3d-check fp3d-wide"
                  ><input type="checkbox" .checked=${u.on} ?disabled=${!s} @change=${y=>r(i,{on:y.target.checked})} />
                  ${this.t("dots_person_on",{name:_})}</label
                >
                ${u.on?p`${this.entitySelect(this.t("dots_xy"),u.xy??null,void 0,[...d.filter(y=>m.includes(y.id)),...d.filter(y=>!m.includes(y.id))],y=>r(i,{xy:y&&y!=="none"?y:null}))}
                      <label class="fp3d-check fp3d-wide fp3d-indent" title=${this.t("dots_radar_hint")}
                        ><input type="checkbox" .checked=${u.radar!==!1} ?disabled=${!s} @change=${y=>r(i,{radar:y.target.checked?null:!1})} />
                        ${this.t("dots_radar")}</label
                      >
                      ${g.map((y,S)=>p`${this.entitySelect(this.t("dots_distance",{n:S+1}),y.sensor||null,void 0,f,w=>k(g.map((A,O)=>O===S?{...A,sensor:w&&w!=="none"?w:""}:A).filter(A=>A.sensor)))}
                          ${this.entitySelect(this.t("dots_receiver",{n:S+1}),y.receiver||null,void 0,l,w=>k(g.map((A,O)=>O===S?{...A,receiver:w&&w!=="none"?w:""}:A).filter(A=>A.receiver)))}`)}
                      ${c.length&&g.length<J?p`<button class="fp3d-btn fp3d-wide-btn" title=${this.t("dots_find_hint")} ?disabled=${!s} @click=${()=>k([...g,...c].slice(0,J))}>
                            ${this.t("dots_find",{n:c.length})}
                          </button>`:b}
                      ${g.length<J&&l.length?p`<button
                            class="fp3d-btn fp3d-wide-btn"
                            title=${this.t("dots_distance_hint")}
                            ?disabled=${!s}
                            @click=${()=>{let y=f.find(S=>S.id.includes("distance")&&!g.some(w=>w.sensor===S.id))??f[0];y&&k([...g,{sensor:y.id,receiver:l[0].id}])}}
                          >
                            ${this.t("dots_distance_add")}
                          </button>`:b}`:b}`}):p`<p class="fp3d-sub fp3d-wide">${this.t("no_persons")}</p>`}
        <h4 class="fp3d-wide">${this.t("dots_align")}</h4>
        <p class="fp3d-sub fp3d-wide">${this.t("dots_align_hint")}</p>
        ${M(this.t("dots_tracker_point",{n:1}),h?.tracker[0],i=>I("tracker",0,i))}
        ${M(this.t("dots_plan_point",{n:1}),h?.plan[0],i=>I("plan",0,i))}
        ${M(this.t("dots_tracker_point",{n:2}),h?.tracker[1],i=>I("tracker",1,i))}
        ${M(this.t("dots_plan_point",{n:2}),h?.plan[1],i=>I("plan",1,i))}
        <label class="fp3d-check fp3d-wide" title=${this.t("dots_mirror_hint")}
          ><input type="checkbox" .checked=${h?.mirror===!0} ?disabled=${!s} @change=${i=>$({mirror:i.target.checked||null})} />
          ${this.t("dots_mirror")}</label
        >
        ${h?p`<button class="fp3d-btn fp3d-wide-btn" ?disabled=${!s} @click=${()=>$(null)}>${this.t("dots_align_clear")}</button>`:b}
      </div>`}};var Me=3*6e4;var Zt={doorbell:!0,alerts:!0};function Mt(o){return o?.settings.director??Zt}function It(o,t){let s=o.filter(n=>n.is_admin&&n.editor);return s.length===1&&s[0].id===t}function At(o,t,s){let n=(o??[]).filter(e=>e!==t);return s?[...n,t]:n}function Tt(o){let t=new Set;for(let[s,n]of Object.entries(o??{})){let e=s.startsWith("person.")?n?.attributes?.user_id:null;typeof e=="string"&&e&&t.add(e)}return t}function Ft(o,t,s="admin"){let n=o.some(a=>t.has(a.id)),e=a=>a.name||a.id;return o.map(a=>({u:a,secondary:n&&!t.has(a.id)})).sort((a,r)=>Number(a.secondary)-Number(r.secondary)||Number(r.u.is_admin)-Number(a.u.is_admin)||e(a.u).localeCompare(e(r.u))).map(({u:a,secondary:r})=>({id:a.id,label:e(a),note:a.is_admin?s:void 0,secondary:r}))}var Kt=(o,t,s)=>{let n=[...o],[e]=n.splice(t,1);return n.splice(Math.max(0,Math.min(n.length,t+s)),0,e),n},qt={up:"M6 15l6-6 6 6",down:"M6 9l6 6 6-6",remove:"M6 6l12 12M18 6L6 18"},R=class{orderTools(t,s,n,e,a,r=!1){let l=(d,f,h,$)=>p`<button
      class="fp3d-ord-btn ${d==="remove"?"fp3d-ord-remove":""}"
      title=${f}
      aria-label="${f}: ${t}"
      ?disabled=${h}
      @click=${$}
    ><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G`<path d=${qt[d]}></path>`}</svg></button>`;return p`<span class="fp3d-ord ${r?"fp3d-ord-v":""}">
      ${l("up",this.t("move_up"),s===0,()=>e(-1))}${l("down",this.t("move_down"),s===n-1,()=>e(1))}${l("remove",this.t("delete"),!1,a)}
    </span>`}renderFavorites(){let t=this._doc.settings.favorites??[],s=["scene","script","automation","button","input_button","switch","input_boolean","light","fan","cover","lock"],n=this.entityOptions(r=>s.includes(r.split(".")[0])&&!t.includes(r),t.join(",")),e=r=>this.change(l=>l.settings.favorites=r.length?r:void 0),a=(r,l)=>{let d=[...t],[f]=d.splice(r,1);d.splice(Math.max(0,Math.min(d.length,r+l)),0,f),e(d)};return p`<details class="fp3d-section">
      <summary>${this.t("favorites")}${t.length?p` <span class="fp3d-lib-count">${t.length}</span>`:b}</summary>
      <p class="fp3d-sub">${this.t("favorites_hint")}</p>
      ${t.map((r,l)=>p`<div class="fp3d-row fp3d-dev-row fp3d-ord-row">
          <span class="fp3d-dev-name" title=${T(this.hass,r)}><span>${T(this.hass,r)}</span></span>
          ${this.orderTools(T(this.hass,r),l,t.length,d=>a(l,d),()=>e(t.filter(d=>d!==r)))}
        </div>`)}
      ${t.length<40?p`<div class="fp3d-form">
            ${this.entitySelect(this.t("favorites_add"),null,void 0,n,r=>{r&&r!=="none"&&!t.includes(r)&&e([...t,r])})}
          </div>`:b}
    </details>`}renderMediaPresets(){let t=this._doc.settings.media_presets??[],s=e=>this.change(a=>a.settings.media_presets=e.length?e:void 0),n=(e,a)=>s(t.map((r,l)=>l===e?{...r,...a}:r));return p`<h4>${this.t("presets")}</h4>
      <p class="fp3d-sub">${this.t("presets_hint")}</p>
      <datalist id="fp3d-preset-types">
        ${["music","url","playlist","SPOTIFY","AMAZON_MUSIC","TUNEIN","APPLE_MUSIC"].map(e=>p`<option value=${e}></option>`)}
      </datalist>
      ${t.map((e,a)=>p`<div class="fp3d-form fp3d-own-button">
          <label class="fp3d-field"
            >${this.t("own_button_label")}
            <input type="text" maxlength="60" .value=${e.label} @change=${r=>n(a,{label:r.target.value.trim()||"Radio"})}
          /></label>
          <label class="fp3d-field" title=${this.t("preset_type_hint")}
            >${this.t("preset_type")}
            <input type="text" list="fp3d-preset-types" .value=${e.type} @change=${r=>n(a,{type:r.target.value.trim()||"music"})}
          /></label>
          <label class="fp3d-field fp3d-wide" title=${this.t("preset_content_hint")}
            >${this.t("preset_content")}
            <input type="text" .value=${e.content} placeholder="https://… · spotify:playlist:… · Classic FM" @change=${r=>n(a,{content:r.target.value.trim()})}
          /></label>
          <div class="fp3d-actions fp3d-wide">
            <button class="fp3d-btn fp3d-danger" @click=${()=>s(t.filter((r,l)=>l!==a))}>${this.t("delete")}</button>
          </div>
        </div>`)}
      ${t.length<30?p`<div class="fp3d-actions">
            <button class="fp3d-btn" @click=${()=>s([...t,{id:F("preset"),label:"Radio",type:"music",content:""}])}>+ ${this.t("preset_add")}</button>
          </div>`:b}`}renderOwnButtons(){let t=this._doc.settings.buttons??[],s=l=>this.change(d=>d.settings.buttons=l.length?l:void 0),n=(l,d)=>s(t.map((f,h)=>h===l?{...f,...d}:f)),e={navigate:"/lovelace/blinds",more_info:"cover.living_room",service:"script.turn_on",fire_dom_event:""},a=l=>l==="service"||l==="fire_dom_event",r=l=>!this.isHaAdmin&&a(l.action);return p`<h4>${this.t("own_buttons")}</h4>
      <p class="fp3d-sub">${this.t("own_buttons_hint")}</p>
      ${this.isHaAdmin?b:p`<p class="fp3d-sub">${this.t("own_button_admin")}</p>`}
      ${t.map((l,d)=>p`<div class="fp3d-ord-card">
        ${this.orderTools(l.label,d,t.length,f=>s(Kt(t,d,f)),()=>s(t.filter((f,h)=>h!==d)),!0)}
        <div class="fp3d-form fp3d-own-button">
          <label class="fp3d-field"
            >${this.t("own_button_label")}
            <input type="text" maxlength="60" .value=${l.label} @change=${f=>n(d,{label:f.target.value.trim()||this.t("own_button_new")})}
          /></label>
          <label class="fp3d-field"
            >${this.t("own_button_action")}
            <select ?disabled=${r(l)} @change=${f=>n(d,{action:f.target.value})}>
              ${z.filter(f=>this.isHaAdmin||!a(f)||f===l.action).map(f=>p`<option value=${f} ?selected=${f===l.action}>${this.t(`own_action_${f}`)}</option>`)}
            </select></label
          >
          ${this.iconInput(l.icon??null,f=>n(d,{icon:f}))}
          ${l.action!=="fire_dom_event"?p`<label class="fp3d-field fp3d-wide"
                >${this.t(`own_target_${l.action}`)}
                <input type="text" ?disabled=${r(l)} .value=${l.target??""} placeholder=${e[l.action]} @change=${f=>(l.action!=="navigate"||this.pathOk(f,"path_needed_button"))&&n(d,{target:f.target.value.trim()||null})}
              /></label>`:b}
          <label class="fp3d-check fp3d-wide"><input type="checkbox" .checked=${l.confirm===!0} @change=${f=>n(d,{confirm:f.target.checked||void 0})} /> ${this.t("item_action_confirm")}</label>
          ${l.action==="service"||l.action==="fire_dom_event"?p`<label class="fp3d-field fp3d-wide" title=${this.t("own_data_hint")}
                >${this.t("own_data")}
                <textarea
                  rows="4"
                  spellcheck="false"
                  ?disabled=${r(l)}
                  placeholder=${l.action==="fire_dom_event"?'{"browser_mod": {"service": "browser_mod.popup", "data": {"title": "Blinds", "content": {"type": "custom:my-cover-card"}}}}':'{"entity_id": "script.party"}'}
                  .value=${l.data?JSON.stringify(l.data,null,1):""}
                  @change=${f=>{f.target.setCustomValidity("");let h=f.target.value.trim();if(!h)return n(d,{data:null});try{let $=JSON.parse(h);$&&typeof $=="object"&&!Array.isArray($)&&n(d,{data:$})}catch{f.target.setCustomValidity(this.t("own_data_bad")),f.target.reportValidity()}}}
                ></textarea></label
              >`:b}
        </div></div>`)}
      ${t.length<20?p`<div class="fp3d-actions">
            <button class="fp3d-btn" @click=${()=>s([...t,{id:F("btn"),label:this.t("own_button_new"),action:"navigate",target:null}])}>+ ${this.t("own_button_add")}</button>
          </div>`:b}`}renderDirectorTriggers(t,s){if(!this.hass)return b;let e=t.triggers??[],a=r=>this.change(l=>l.settings.director={...Mt(l),triggers:r.length?r:null});return p`<div class="fp3d-wide">
      <h4 class="fp3d-lib-head">${this.t("director_triggers")}</h4>
      <p class="fp3d-sub">${this.t("director_triggers_hint")}</p>
      ${s.some(r=>r.startsWith("camera."))?b:p`<p class="fp3d-sub fp3d-wide">${this.t("director_no_camera")}</p>`}
      ${e.map((r,l)=>p`<div class="fp3d-form">
          ${this.entitySelect(this.t("director_trigger_entity"),r.entity||null,void 0,this.entityOptions(d=>/^(event|binary_sensor|cover|lock|switch|input_boolean)\./.test(d)),d=>a(e.map((f,h)=>h===l?{...f,entity:d&&d!=="none"?d:""}:f).filter(f=>f.entity)))}
          ${this.entitySelect(this.t("director_doorbell_camera"),r.camera,void 0,this.entityOptions(d=>d.startsWith("camera.")&&s.includes(d),s.join(",")),d=>a(e.map((f,h)=>h===l?{...f,camera:d&&d!=="none"?d:null}:f)))}
          <button class="fp3d-btn" @click=${()=>a(e.filter((d,f)=>f!==l))}>✕ ${this.t("delete")}</button>
        </div>`)}
      ${e.length<20?p`<div class="fp3d-form">
            ${this.entitySelect(this.t("director_trigger_add"),null,void 0,this.entityOptions(r=>/^(event|binary_sensor|cover|lock|switch|input_boolean)\./.test(r)),r=>{r&&r!=="none"&&a([...e,{entity:r,camera:null}])})}
          </div>`:b}
    </div>`}renderEditors(){let t=this.hass;if(!t)return b;let s=e=>e.then(a=>{this.editorsList=a,this.editorsMsg=null}).catch(a=>{let r=a?.code;this.editorsMsg=this.t(r==="no_admin"?"editors_no_admin":"editors_failed")}).finally(()=>this.requestUpdate());this.askEditors(s);let n=this.editorsList;return p`<div class="fp3d-form">
      <p class="fp3d-sub fp3d-wide">${this.t("editors_hint")}</p>
      ${n?this.userSelect(n.users,n.users.filter(e=>e.editor).map(e=>e.id),n.users.filter(e=>e.editor&&It(n.users,e.id)).map(e=>e.id),this.t("editors_title"),e=>{s(U(t,e))}):p`<p class="fp3d-sub fp3d-wide">${this.t("loading")}</p>`}
      ${this.editorsMsg?p`<p class="fp3d-sub fp3d-wide fp3d-pack-error">${this.editorsMsg}</p>`:b}
      ${n?.custom?p`<div class="fp3d-actions fp3d-wide"><button class="fp3d-btn" @click=${()=>{s(U(t,null))}}>${this.t("editors_reset")}</button></div>`:b}
    </div>`}askEditors(t){let s=this.hass;if(this.editorsAsked||!s)return;this.editorsAsked=!0;let n=lt(s);t?t(n):n.then(e=>this.editorsList=e).catch(()=>{}).finally(()=>this.requestUpdate())}userSelect(t,s,n,e,a,r){return ct(gt),p`<fp3d-multi-select
      class="fp3d-wide"
      .options=${Ft(t,Tt(this.hass?.states),this.t("editors_admin"))}
      .value=${s}
      .locked=${n}
      .label=${e}
      .placeholder=${r??""}
      .searchLabel=${this.t("multi_search")}
      .emptyText=${this.t("multi_none")}
      .secondaryLabel=${this.t("users_show_service")}
      .removeLabel=${this.t("multi_remove")}
      @change=${l=>a(l.detail.value)}
    ></fp3d-multi-select>`}renderTabletUsers(t){return this.userSelect(t,this._doc.settings.tablet_users??[],[],this.t("tablet_users"),s=>this.change(n=>n.settings.tablet_users=s),this.t("tablet_users_none"))}setTabletUser(t,s){this.change(n=>n.settings.tablet_users=At(n.settings.tablet_users,t,s))}renderPresenceSettings(){let t=Object.keys(this.hass?.states??{}).filter(e=>e.startsWith("person.")).sort(),s=e=>{let a=e.slice(7),r=this.entityOptions(d=>dt(d)),l=d=>d.includes(a)&&/(area|room|bermuda|espresense)/.test(d);return[...r.filter(d=>l(d.id)),...r.filter(d=>!l(d.id))]},n=(e,a)=>{let r=structuredClone(this._doc);r.presence=r.presence.filter(l=>l.person!==e),a&&a!=="none"&&r.presence.push({person:e,sensor:a}),this.setDoc(r)};return this.sideFold("presence","",!1,this.t("presence"),"",this._doc.presence.length,()=>p`<div class="fp3d-form">
        ${t.length?t.map(e=>this.entitySelect(`${T(this.hass,e)} \xB7 ${this.t("presence_sensor")}`,this._doc.presence.find(a=>a.person===e)?.sensor??null,void 0,s(e),a=>n(e,a))):p`<p class="fp3d-sub fp3d-wide">${this.t("no_persons")}</p>`}
      </div>
      <p class="fp3d-sub">${this.t("presence_hint")}</p>`)}};var Ht=new WeakSet;function Ze(o){Ht.has(o)||(Ht.add(o),ut(o,[P,C,N,R]))}function Ke(o,t){let s=o._doc;if(t==="director_triggers"){let n=[...new Set(s.floors.flatMap(e=>e.placements.map(a=>a.entity_id)))];return o.renderDirectorTriggers(s.settings.director??{},n)}return t==="favorites"?o.renderFavorites():t==="own_buttons"?o.renderOwnButtons():t==="media_presets"?o.renderMediaPresets():t==="editors"?o.renderEditors():t==="tablet_users"?(o.askEditors(),o.editorsList?p`<div class="fp3d-form">${o.renderTabletUsers(o.editorsList.users)}</div>`:p`<p class="fp3d-sub">${o.t("loading")}</p>`):t==="backup"?p`${o.renderBackup()}${o.renderImport()}`:t==="presence"?o.renderPresenceSettings():t==="person_dots"?o.renderPersonDots():t==="irrigation"?o.renderIrrigation():b}export{Ze as mixTopics,Ke as renderOwnTopic};
