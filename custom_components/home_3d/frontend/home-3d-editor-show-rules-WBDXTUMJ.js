import{a as q}from"./home-3d-editor-chunk-Q54NHXPW.js";import{d as O,g as U}from"./home-3d-editor-chunk-UNESE2W3.js";import{a as P,b as H}from"./home-3d-editor-chunk-PB7FSMSB.js";import{a as j}from"./home-3d-editor-chunk-3DCEAP6S.js";import"./home-3d-editor-chunk-ICZ6UAZF.js";import{a as D,b as F,c as N}from"./home-3d-editor-chunk-AQZFHU5Q.js";import{a as W,b as K,c as A,d as V,e as S,f as z,g as T,h as G,i as J}from"./home-3d-editor-chunk-G4QIT2MW.js";import{C as R}from"./home-3d-editor-chunk-DCPOHFYA.js";import{L as k,M as L}from"./home-3d-editor-chunk-7PYDBGDY.js";import{c as r,f as c}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var I=null,se=j(()=>import("./home-3d-editor-rule-paste-VY5KROEG.js").then(e=>{I=e})),g=null,E=new Map,Q=null,y=new Set,C=new Map;function M(e,t){let n;try{n=new Intl.DateTimeFormat(S(e),{weekday:t})}catch{n=new Intl.DateTimeFormat(void 0,{weekday:t})}return[0,1,2,3,4,5,6].map(l=>n.format(new Date(2024,0,1+l)))}function Y(e){let t=P(e.hass),n=H(e.hass?.locale,e.hass?.language),l=(i,s)=>{try{return new Intl.ListFormat(S(t),{type:s?"disjunction":"conjunction"}).format(i)}catch{return i.join(", ")}},d=i=>{let[s,u]=i.split("-").map(Number),$=new Date(2028,s-1,u);try{return new Intl.DateTimeFormat(S(t),{day:"numeric",month:"short"}).format($)}catch{return i}};return{t:(i,s)=>e.t(i,s),name:i=>e.hass?R(e.hass,i):i,days:M(t,"short"),time:i=>{let[s,u]=i.split(":").map(Number);return n?`${s%12||12}:${String(u).padStart(2,"0")} ${s<12?"am":"pm"}`:i},list:l,date:d}}var ae=e=>e.split(K).map((t,n)=>n%2?r`<b>${t}</b>`:t);function x(e){return e?{type:"state",entity:k,when:"on"}:{type:"time"}}function Z(e,t,n){let l=e.conditions.flatMap((d,i)=>i!==t?[d]:n?[n]:[]);return l.length?{...e,conditions:l}:null}function X(e,t){let n=!e.isEditor,l=t.rule?.conditions?.length?t.rule:null,d=!t.say&&!!l&&!!e.hass&&!q(l,t.self,e.hass.states,new Date),i=z(l,Y(e),t.none??e.t("rules_s_none"),t.say);return ee(e,t.id,t.tag,t.title,i,!!l,d,()=>oe(e,t,l,n))}function ee(e,t,n,l,d,i,s,u){let $=!e.isEditor,o=Q===t,a=()=>{Q=o?null:t,g=null,e.requestUpdate()};return r`<div class="fp3d-rule ${o?"fp3d-rule-open":""}" data-rule=${t}>
    ${n?c:r`<div class="fp3d-rule-title">${l}</div>`}
    <button class="fp3d-rule-say" aria-expanded=${o?"true":"false"} @click=${a}>
      ${n?r`<span class="fp3d-rule-tag">${n}</span>`:c}
      <span class="fp3d-rule-text ${i?"":"fp3d-rule-plain"}">${ae(d)}${s?r` <span class="fp3d-rule-hidden">${e.t("rules_hidden_now")}</span>`:c}</span>
      ${i||o||$?r`<span class="fp3d-rule-chev" aria-hidden="true"></span>`:r`<span class="fp3d-rule-add">+ ${e.t("rules_add_rule")}</span>`}
    </button>
    ${o?u():c}
  </div>`}function oe(e,t,n,l){let d=A(n),i=y.has(t.id)&&n?"custom":d,s=a=>{if(a==="custom"){y.add(t.id),n?e.requestUpdate():t.set({match:"all",conditions:[x(t.selfPick)]});return}y.delete(t.id),t.set(V(a,n))},u=!!e.hass?.states?.[W],$=[["none",e.t("rules_p_none")],...t.self?[["on",e.t("rules_p_on")],["off",e.t("rules_p_off")]]:[],["times",e.t("rules_p_times")],...u||i==="dark"?[["dark",e.t("rules_p_dark")]]:[],["custom",e.t("rules_p_custom")]],o=t.say?null:F();return r`<div class="fp3d-rule-body">
    ${t.note?r`<p class="fp3d-sub">${t.note}</p>`:c}
    <div class="fp3d-rule-choices" role="group" aria-label=${t.tag??t.title}>
      ${$.map(([a,p])=>r`<button class="fp3d-rule-chip" aria-pressed=${i===a?"true":"false"} ?disabled=${l} @click=${()=>s(a)}>${p}</button>`)}
    </div>
    ${n&&i==="times"&&n.conditions[0].type==="time"?te(e,t,n.conditions[0],0,a=>t.set(Z(n,0,a))):c}
    ${n&&i==="custom"?re(e,t,n,l):c}
    ${n&&!t.self&&N(n)?r`<p class="fp3d-sub fp3d-warn">${e.t("rules_no_self")}</p>`:c}
    ${l?c:r`<div class="fp3d-rule-tools">
          ${n&&!t.say?r`<button class="fp3d-rule-link" @click=${()=>{D(n),e.requestUpdate()}}>${e.t("rules_copy")}</button>`:c}
          ${o?r`<button class="fp3d-rule-link" @click=${()=>(y.delete(t.id),t.set(F()))}>${e.t("rules_paste")}</button>
                <button
                  class="fp3d-rule-link"
                  aria-expanded=${g?.block===t.id?"true":"false"}
                  @click=${()=>{g=g?.block===t.id?null:{block:t.id,state:{q:"",chosen:new Set}},E.delete(t.id),se().then(()=>e.requestUpdate(),a=>console.error("Home 3D: a part of the page failed to load",a)),e.requestUpdate()}}
                >
                  ${e.t("rules_paste_many")}
                </button>`:c}
        </div>`}
    ${o&&g?.block===t.id&&I&&!l?I.renderPastePicker(e,g.state,o,t.id.endsWith(":icon")?"icon":"card",t.id.replace(/:(icon|card)$/,""),a=>{g=null,a&&E.set(t.id,a),e.requestUpdate()}):c}
    ${E.get(t.id)?r`<p class="fp3d-sub" role="status">${E.get(t.id)}</p>`:c}
  </div>`}function re(e,t,n,l){let d=()=>t.set({...n,conditions:[...n.conditions,x(t.selfPick)]});return r`${n.conditions.length>1?r`<div class="fp3d-rule-match" role="group" aria-label=${e.t("rules_match")}>
          ${["all","any"].map(i=>r`<button class="fp3d-rule-chip" aria-pressed=${n.match==="any"==(i==="any")?"true":"false"} ?disabled=${l} @click=${()=>t.set({...n,match:i})}>
              ${e.t(i==="all"?"rules_match_all":"rules_match_any")}
            </button>`)}
        </div>`:c}
    ${n.conditions.map((i,s)=>de(e,t,n,i,s))}
    ${l||n.conditions.length>=12?c:r`<button class="fp3d-rule-link fp3d-rule-addc" @click=${d}>+ ${e.t("rules_add")}</button>`}`}function de(e,t,n,l,d){let i=!e.isEditor,s=u=>t.set(Z(n,d,u));return r`<div class="fp3d-rule-cond fp3d-field">
    <div class="fp3d-rule-row">
      <select aria-label=${e.t("rules_kind")} ?disabled=${i} @change=${u=>s(u.target.value==="time"?{type:"time"}:x(!0))}>
        <option value="state" ?selected=${l.type==="state"}>${e.t("rules_kind_state")}</option>
        <option value="time" ?selected=${l.type==="time"}>${e.t("rules_kind_time")}</option>
      </select>
      <button class="fp3d-pin" aria-label=${e.t("delete")} title=${e.t("delete")} ?disabled=${i} @click=${()=>s(null)}>✕</button>
    </div>
    ${l.type==="time"?te(e,t,l,d,s):l.type==="state"?ue(e,t,l,s):c}
  </div>`}function ue(e,t,n,l){let d=!e.isEditor,i=n.entity===k,s=t.self?e.t("rules_this_item",{name:R(e.hass,t.self)}):e.t("rules_this_item_none"),u=n.when==="above"||n.when==="below",$=o=>e.t(o==="on"?"rules_is_on":o==="off"?"rules_is_off":o==="state"?"rules_is_state":o==="above"?"rules_is_above":"rules_is_below");return r`<h3d-entity-picker
      .options=${e.entityOptions(()=>!0)}
      .fixed=${t.selfPick||i?[{id:k,label:s}]:[]}
      .value=${n.entity}
      .placeholder=${e.t("entity_search")}
      .label=${e.t("rules_entity")}
      .live=${e.liveValue(i?t.self:n.entity)}
      ?disabled=${d}
      @change=${o=>{o.stopPropagation();let a=o.detail.value;a&&a!=="none"&&a!=="__auto"&&l({...n,entity:a})}}
    ></h3d-entity-picker>
    <div class="fp3d-rule-row">
      <select
        aria-label=${e.t("rules_when")}
        ?disabled=${d}
        @change=${o=>{let a=o.target.value,p={...n,when:a};(a==="above"||a==="below")&&typeof p.value!="number"&&(p.value=0),a!=="above"&&a!=="below"&&delete p.value,a!=="state"&&delete p.state,l(p)}}
      >
        ${L.map(o=>r`<option value=${o} ?selected=${n.when===o}>${$(o)}</option>`)}
      </select>
      ${n.when==="state"?r`<input
            type="text"
            maxlength="255"
            aria-label=${e.t("show_when_typed_state")}
            placeholder=${e.t("show_when_typed_state")}
            ?disabled=${d}
            .value=${n.state??""}
            @change=${o=>l({...n,state:o.target.value.trim()||null})}
          />`:c}
      ${u?r`<input
            type="number"
            step="any"
            inputmode="decimal"
            aria-label=${e.t("rules_value")}
            ?disabled=${d}
            .value=${String(n.value??0)}
            @change=${o=>{let a=Number(o.target.value);Number.isFinite(a)&&Math.abs(a)<=1e12?l({...n,value:a}):o.target.value=String(n.value??0)}}
          />`:c}
    </div>
    <select aria-label=${e.t("show_when_unavailable")} ?disabled=${d} @change=${o=>l({...n,unavailable:o.target.value==="hide"?"hide":null})}>
      <option value="" ?selected=${n.unavailable!=="hide"}>${e.t("rules_unav_show")}</option>
      <option value="hide" ?selected=${n.unavailable==="hide"}>${e.t("rules_unav_hide")}</option>
    </select>`}function te(e,t,n,l,d){let i=!e.isEditor,s=`${t.id}:${l}`,u=C.get(s)??{start:n.start??"",end:n.end??""},$=(w,v)=>{let _={...u,[w]:v};if(!!_.start!=!!_.end||_.start&&_.start===_.end){C.set(s,_),e.requestUpdate();return}C.delete(s);let h={...n,start:_.start||null,end:_.end||null};h.start||(delete h.start,delete h.end),d(h)},o=!!u.start!=!!u.end,a=!!u.start&&u.start===u.end,p=n.days??[],m=P(e.hass),f=M(m,"short"),b=M(m,"long"),le=w=>{let v=p.includes(w)?p.filter(h=>h!==w):[...p,w].sort((h,ie)=>h-ie),_={...n,days:v};v.length||delete _.days,d(_)},B=(w,v)=>r`<div class="fp3d-rule-time"><span>${v}</span>${e.timeField(v,u[w],i,_=>$(w,_))}</div>`;return r`<div class="fp3d-rule-times">${B("start",e.t("rules_from"))}${B("end",e.t("rules_to"))}</div>
    ${o||a?r`<p class="fp3d-sub fp3d-warn" role="alert">${e.t(a?"rules_time_same":"rules_time_both")}</p>`:c}
    <div class="fp3d-rule-days" role="group" aria-label=${e.t("pet_days")}>
      ${f.map((w,v)=>r`<button aria-pressed=${p.includes(v)?"true":"false"} aria-label=${b[v]} title=${b[v]} ?disabled=${i} @click=${()=>le(v)}>${w.replace(/\.$/,"")}</button>`)}
    </div>
    ${p.length?c:r`<p class="fp3d-rule-hint">${e.t("rules_days")}</p>`}`}function ce(e,t,n){let l=n.item,d=T(l.show_when)==="none"?null:l.show_when,i=!!d&&!!e.hass&&!U(l,e.hass.states,new Date),s=J(d,Y(e),e.t("rules_s_always")),u=e.t("rules_object");return ee(e,t,u,u,s,!!d,i,()=>pe(e,t,n,d))}function pe(e,t,n,l){let d=!e.isEditor,i=T(l),s=y.has(t)?"custom":i,u=m=>{let f={...l??{},...m};(!f.entity||f.entity==="none")&&(delete f.when,delete f.state,delete f.unavailable),n.set(f.entity&&f.entity!=="none"||f.intervals?.length?f:null)},$=m=>{if(m==="custom"){y.add(t),e.requestUpdate();return}y.delete(t),n.set(G(m,l))},o=!!e.hass?.states?.[W],a=[["none",e.t("rules_p_none")],["times",e.t("rules_p_dates")],...o||s==="dark"?[["dark",e.t("rules_p_dark")]]:[],["custom",e.t("rules_p_custom")]],p=l?.intervals??[];return r`<div class="fp3d-rule-body">
    <div class="fp3d-with-info"><p class="fp3d-sub">${e.t("rules_object_note")}</p>${e.infoButton("show_when_hint",e.t("rules_object"))}</div>
    <div class="fp3d-rule-choices" role="group" aria-label=${e.t("rules_object")}>
      ${a.map(([m,f])=>r`<button class="fp3d-rule-chip" aria-pressed=${s===m?"true":"false"} ?disabled=${d} @click=${()=>$(m)}>${f}</button>`)}
    </div>
    ${s==="times"&&p.length?ne(e,p,0,u,!1):c}
    ${s==="custom"?$e(e,l??{},u):c}
  </div>`}function fe(e){return e==="any"?{when:null,unavailable:null}:e?{when:e,unavailable:null}:{when:null,unavailable:"hide"}}function $e(e,t,n){let l=!e.isEditor,d=t.intervals??[],i=t.entity&&t.entity!=="none"?t.entity:null;return r`<div class="fp3d-rule-cond fp3d-field">
      ${e.entitySelect(e.t("show_when_entity"),i,void 0,e.entityOptions(()=>!0),s=>n({entity:s==="none"?null:s,...s&&s!=="none"&&!t.when&&!t.unavailable?{when:"on"}:{}}))}
      ${i?r`<label class="fp3d-field"
              >${e.t("show_when_state")}
              <select ?disabled=${l} @change=${s=>n(fe(s.target.value))}>
                ${t.when||t.unavailable==="hide"?c:r`<option value="any" selected>${e.t("show_when_any_state")}</option>`}
                <option value="" ?selected=${!t.when&&t.unavailable==="hide"}>${e.t("show_when_available")}</option>
                <option value="on" ?selected=${t.when==="on"}>${e.t("show_when_on")}</option>
                <option value="off" ?selected=${t.when==="off"}>${e.t("show_when_off")}</option>
                <option value="state" ?selected=${t.when==="state"}>${e.t("show_when_typed")}</option>
              </select></label
            >
            ${t.when==="state"?r`<label class="fp3d-field"
                  >${e.t("show_when_typed_state")}
                  <input type="text" maxlength="255" ?disabled=${l} .value=${t.state??""} @change=${s=>n({state:s.target.value.trim()||null})}
                /></label>`:c}
            ${t.when?r`<label class="fp3d-field"
                  >${e.t("show_when_unavailable")}
                  <select ?disabled=${l} @change=${s=>n({unavailable:s.target.value==="hide"?"hide":null})}>
                    <option value="" ?selected=${t.unavailable!=="hide"}>${e.t("show_when_keep")}</option>
                    <option value="hide" ?selected=${t.unavailable==="hide"}>${e.t("show_when_hide")}</option>
                  </select></label
                >`:c}`:c}
    </div>
    ${d.map((s,u)=>ne(e,d,u,n,!0))}
    ${l||d.length>=12?c:r`<button class="fp3d-rule-link fp3d-rule-addc" @click=${()=>n({intervals:[...d,{}]})}>+ ${e.t("show_add_interval")}</button>`}`}function ne(e,t,n,l,d){let i=!e.isEditor,s=t[n],u=a=>l({intervals:t.map((p,m)=>m===n?O(p,a):p)}),$=(a,p,m)=>r`<label class="fp3d-rule-time"
      >${a}
      <input type="date" ?disabled=${i} .value=${p?`2028-${p}`:""} @change=${f=>{let b=f.target.value;m(b?b.slice(5):null)}}
    /></label>`,o=(a,p,m)=>r`<div class="fp3d-rule-time"><span>${a}</span>${e.timeField(a,p??"",i,f=>m(f||null))}</div>`;return r`<div class="fp3d-rule-cond fp3d-field">
    ${d?r`<div class="fp3d-rule-row">
          <span class="fp3d-rule-ivl">${e.t("show_add_interval")} ${n+1}</span>
          <button class="fp3d-pin" aria-label=${e.t("delete")} title=${e.t("delete")} ?disabled=${i} @click=${()=>l({intervals:t.filter((a,p)=>p!==n)})}>✕</button>
        </div>`:c}
    <div class="fp3d-rule-times">
      ${$(e.t("show_from"),s.from,a=>u({from:a}))}${$(e.t("show_to"),s.to,a=>u({to:a}))}
      ${o(e.t("show_start"),s.start,a=>u({start:a}))}${o(e.t("show_end"),s.end,a=>u({end:a}))}
    </div>
  </div>`}function Ee(e,t,n,l,d,i){let s=u=>$=>{let o={...n??{},[u]:$};o.icon||delete o.icon,o.card||delete o.card,d(o.icon||o.card?o:null)};return r`<div class="fp3d-when-section fp3d-rules">
    <div class="fp3d-with-info"><h4>${e.t("rules_title")}</h4>${e.infoButton("rules_hint",e.t("rules_title"))}</div>
    ${i?ce(e,`${t}:object`,i):c}
    ${X(e,{id:`${t}:icon`,title:e.t("rules_icon"),tag:e.t("rules_icon"),note:e.t("rules_icon_note"),rule:n?.icon,self:l,selfPick:!0,set:s("icon")})}
    ${X(e,{id:`${t}:card`,title:e.t("rules_card"),tag:e.t("rules_card"),rule:n?.card,self:l,selfPick:!0,set:s("card")})}
  </div>`}export{X as renderRuleBlock,Ee as renderShowRules,fe as stateChoice};
