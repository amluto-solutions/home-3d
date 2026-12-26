import{a as P,b as N,c as O,d as U,e as q,f as A,g as K}from"./home-3d-editor-chunk-UNESE2W3.js";import{a as T,b as j}from"./home-3d-editor-chunk-PB7FSMSB.js";import{a as L}from"./home-3d-editor-chunk-7JF7EJW5.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import{a as V,b as W,c as Y}from"./home-3d-editor-chunk-EWFQJY4V.js";import{a as x,b as z,c as G,d as J,e as R,f as Q,g as C,h as X,i as Z}from"./home-3d-editor-chunk-BOYPKNQI.js";import{C as F}from"./home-3d-editor-chunk-GDDXIJFP.js";import{L as b,M as S}from"./home-3d-editor-chunk-FLA44D5B.js";import{c as d,f as c}from"./home-3d-editor-chunk-KOZ4ZVCG.js";function de(e,t){let n=e===b?t:e;return n&&n!=="none"?n:null}function ce(e){return(e.getDay()+6)%7}function pe(e,t){let n=e.start??null,l=e.end??null;if(!!n!=!!l||n&&l&&!(P.test(n)&&P.test(l)))return!1;let o=N(t);if(n&&l&&!O(o,n,l))return!1;let i=e.days??[];if(!i.length)return!0;let r=!!n&&!!l&&n>l&&o<l?new Date(t.getFullYear(),t.getMonth(),t.getDate()-1):t;return i.includes(ce(r))}function fe(e,t,n,l){if(e.type==="time")return pe(e,l);if(e.type!=="state"||!S.includes(e.when))return null;let o=de(e.entity,t);if(!o)return null;let i=e.when==="above"||e.when==="below";if(i&&(typeof e.value!="number"||!Number.isFinite(e.value)))return null;let s=n[o]?.state;if(q(s))return e.unavailable!=="hide";if(i){let r=s.trim(),f=r===""?NaN:Number(r);return Number.isFinite(f)?e.when==="above"?f>e.value:f<e.value:!1}return A(o,s,e.when,e.state)}function ee(e,t,n,l){if(!e?.conditions?.length)return!0;let o=e.match==="any",i=!1;for(let s of e.conditions){let r=fe(s,t,n,l);if(r!==null){if(i=!0,o&&r)return!0;if(!o&&!r)return!1}}return!o||!i}var H=null,me=L(()=>import("./home-3d-editor-rule-paste-APZS6FKL.js").then(e=>{H=e})),g=null,E=new Map,te=null,y=new Set,I=new Map;function M(e,t){let n;try{n=new Intl.DateTimeFormat(R(e),{weekday:t})}catch{n=new Intl.DateTimeFormat(void 0,{weekday:t})}return[0,1,2,3,4,5,6].map(l=>n.format(new Date(2024,0,1+l)))}function le(e){let t=T(e.hass),n=j(e.hass?.locale,e.hass?.language),l=(i,s)=>{try{return new Intl.ListFormat(R(t),{type:s?"disjunction":"conjunction"}).format(i)}catch{return i.join(", ")}},o=i=>{let[s,r]=i.split("-").map(Number),f=new Date(2028,s-1,r);try{return new Intl.DateTimeFormat(R(t),{day:"numeric",month:"short"}).format(f)}catch{return i}};return{t:(i,s)=>e.t(i,s),name:i=>e.hass?F(e.hass,i):i,days:M(t,"short"),time:i=>{let[s,r]=i.split(":").map(Number);return n?`${s%12||12}:${String(r).padStart(2,"0")} ${s<12?"am":"pm"}`:i},list:l,date:o}}var $e=e=>e.split(z).map((t,n)=>n%2?d`<b>${t}</b>`:t);function B(e){return e?{type:"state",entity:b,when:"on"}:{type:"time"}}function ie(e,t,n){let l=e.conditions.flatMap((o,i)=>i!==t?[o]:n?[n]:[]);return l.length?{...e,conditions:l}:null}function ne(e,t){let n=!e.isEditor,l=t.rule?.conditions?.length?t.rule:null,o=!!l&&!!e.hass&&!ee(l,t.self,e.hass.states,new Date),i=Q(l,le(e),t.none??e.t("rules_s_none"));return se(e,t.id,t.tag,t.title,i,!!l,o,()=>_e(e,t,l,n))}function se(e,t,n,l,o,i,s,r){let f=!e.isEditor,u=te===t,a=()=>{te=u?null:t,g=null,e.requestUpdate()};return d`<div class="fp3d-rule ${u?"fp3d-rule-open":""}" data-rule=${t}>
    ${n?c:d`<div class="fp3d-rule-title">${l}</div>`}
    <button class="fp3d-rule-say" aria-expanded=${u?"true":"false"} @click=${a}>
      ${n?d`<span class="fp3d-rule-tag">${n}</span>`:c}
      <span class="fp3d-rule-text ${i?"":"fp3d-rule-plain"}">${$e(o)}${s?d` <span class="fp3d-rule-hidden">${e.t("rules_hidden_now")}</span>`:c}</span>
      ${i||u||f?d`<span class="fp3d-rule-chev" aria-hidden="true"></span>`:d`<span class="fp3d-rule-add">+ ${e.t("rules_add_rule")}</span>`}
    </button>
    ${u?r():c}
  </div>`}function _e(e,t,n,l){let o=G(n),i=y.has(t.id)&&n?"custom":o,s=a=>{if(a==="custom"){y.add(t.id),n?e.requestUpdate():t.set({match:"all",conditions:[B(t.selfPick)]});return}y.delete(t.id),t.set(J(a,n))},r=!!e.hass?.states?.[x],f=[["none",e.t("rules_p_none")],...t.self?[["on",e.t("rules_p_on")],["off",e.t("rules_p_off")]]:[],["times",e.t("rules_p_times")],...r||i==="dark"?[["dark",e.t("rules_p_dark")]]:[],["custom",e.t("rules_p_custom")]],u=W();return d`<div class="fp3d-rule-body">
    ${t.note?d`<p class="fp3d-sub">${t.note}</p>`:c}
    <div class="fp3d-rule-choices" role="group" aria-label=${t.tag??t.title}>
      ${f.map(([a,p])=>d`<button class="fp3d-rule-chip" aria-pressed=${i===a?"true":"false"} ?disabled=${l} @click=${()=>s(a)}>${p}</button>`)}
    </div>
    ${n&&i==="times"&&n.conditions[0].type==="time"?ae(e,t,n.conditions[0],0,a=>t.set(ie(n,0,a))):c}
    ${n&&i==="custom"?ve(e,t,n,l):c}
    ${n&&!t.self&&Y(n)?d`<p class="fp3d-sub fp3d-warn">${e.t("rules_no_self")}</p>`:c}
    ${l?c:d`<div class="fp3d-rule-tools">
          ${n?d`<button class="fp3d-rule-link" @click=${()=>{V(n),e.requestUpdate()}}>${e.t("rules_copy")}</button>`:c}
          ${u?d`<button class="fp3d-rule-link" @click=${()=>(y.delete(t.id),t.set(W()))}>${e.t("rules_paste")}</button>
                <button
                  class="fp3d-rule-link"
                  aria-expanded=${g?.block===t.id?"true":"false"}
                  @click=${()=>{g=g?.block===t.id?null:{block:t.id,state:{q:"",chosen:new Set}},E.delete(t.id),me().then(()=>e.requestUpdate(),a=>console.error("Home 3D: a part of the page failed to load",a)),e.requestUpdate()}}
                >
                  ${e.t("rules_paste_many")}
                </button>`:c}
        </div>`}
    ${u&&g?.block===t.id&&H&&!l?H.renderPastePicker(e,g.state,u,t.id.endsWith(":icon")?"icon":"card",t.id.replace(/:(icon|card)$/,""),a=>{g=null,a&&E.set(t.id,a),e.requestUpdate()}):c}
    ${E.get(t.id)?d`<p class="fp3d-sub" role="status">${E.get(t.id)}</p>`:c}
  </div>`}function ve(e,t,n,l){let o=()=>t.set({...n,conditions:[...n.conditions,B(t.selfPick)]});return d`${n.conditions.length>1?d`<div class="fp3d-rule-match" role="group" aria-label=${e.t("rules_match")}>
          ${["all","any"].map(i=>d`<button class="fp3d-rule-chip" aria-pressed=${n.match==="any"==(i==="any")?"true":"false"} ?disabled=${l} @click=${()=>t.set({...n,match:i})}>
              ${e.t(i==="all"?"rules_match_all":"rules_match_any")}
            </button>`)}
        </div>`:c}
    ${n.conditions.map((i,s)=>we(e,t,n,i,s))}
    ${l||n.conditions.length>=12?c:d`<button class="fp3d-rule-link fp3d-rule-addc" @click=${o}>+ ${e.t("rules_add")}</button>`}`}function we(e,t,n,l,o){let i=!e.isEditor,s=r=>t.set(ie(n,o,r));return d`<div class="fp3d-rule-cond fp3d-field">
    <div class="fp3d-rule-row">
      <select aria-label=${e.t("rules_kind")} ?disabled=${i} @change=${r=>s(r.target.value==="time"?{type:"time"}:B(!0))}>
        <option value="state" ?selected=${l.type==="state"}>${e.t("rules_kind_state")}</option>
        <option value="time" ?selected=${l.type==="time"}>${e.t("rules_kind_time")}</option>
      </select>
      <button class="fp3d-pin" aria-label=${e.t("delete")} title=${e.t("delete")} ?disabled=${i} @click=${()=>s(null)}>✕</button>
    </div>
    ${l.type==="time"?ae(e,t,l,o,s):l.type==="state"?he(e,t,l,s):c}
  </div>`}function he(e,t,n,l){let o=!e.isEditor,i=n.entity===b,s=t.self?e.t("rules_this_item",{name:F(e.hass,t.self)}):e.t("rules_this_item_none"),r=n.when==="above"||n.when==="below",f=u=>e.t(u==="on"?"rules_is_on":u==="off"?"rules_is_off":u==="state"?"rules_is_state":u==="above"?"rules_is_above":"rules_is_below");return d`<fp3d-entity-picker
      .options=${e.entityOptions(()=>!0)}
      .fixed=${t.selfPick||i?[{id:b,label:s}]:[]}
      .value=${n.entity}
      .placeholder=${e.t("entity_search")}
      .label=${e.t("rules_entity")}
      .live=${e.liveValue(i?t.self:n.entity)}
      ?disabled=${o}
      @change=${u=>{u.stopPropagation();let a=u.detail.value;a&&a!=="none"&&a!=="__auto"&&l({...n,entity:a})}}
    ></fp3d-entity-picker>
    <div class="fp3d-rule-row">
      <select
        aria-label=${e.t("rules_when")}
        ?disabled=${o}
        @change=${u=>{let a=u.target.value,p={...n,when:a};(a==="above"||a==="below")&&typeof p.value!="number"&&(p.value=0),a!=="above"&&a!=="below"&&delete p.value,a!=="state"&&delete p.state,l(p)}}
      >
        ${S.map(u=>d`<option value=${u} ?selected=${n.when===u}>${f(u)}</option>`)}
      </select>
      ${n.when==="state"?d`<input
            type="text"
            maxlength="255"
            aria-label=${e.t("show_when_typed_state")}
            placeholder=${e.t("show_when_typed_state")}
            ?disabled=${o}
            .value=${n.state??""}
            @change=${u=>l({...n,state:u.target.value.trim()||null})}
          />`:c}
      ${r?d`<input
            type="number"
            step="any"
            inputmode="decimal"
            aria-label=${e.t("rules_value")}
            ?disabled=${o}
            .value=${String(n.value??0)}
            @change=${u=>{let a=Number(u.target.value);Number.isFinite(a)&&Math.abs(a)<=1e12?l({...n,value:a}):u.target.value=String(n.value??0)}}
          />`:c}
    </div>
    <select aria-label=${e.t("show_when_unavailable")} ?disabled=${o} @change=${u=>l({...n,unavailable:u.target.value==="hide"?"hide":null})}>
      <option value="" ?selected=${n.unavailable!=="hide"}>${e.t("rules_unav_show")}</option>
      <option value="hide" ?selected=${n.unavailable==="hide"}>${e.t("rules_unav_hide")}</option>
    </select>`}function ae(e,t,n,l,o){let i=!e.isEditor,s=`${t.id}:${l}`,r=I.get(s)??{start:n.start??"",end:n.end??""},f=(w,v)=>{let _={...r,[w]:v};if(!!_.start!=!!_.end||_.start&&_.start===_.end){I.set(s,_),e.requestUpdate();return}I.delete(s);let h={...n,start:_.start||null,end:_.end||null};h.start||(delete h.start,delete h.end),o(h)},u=!!r.start!=!!r.end,a=!!r.start&&r.start===r.end,p=n.days??[],$=T(e.hass),m=M($,"short"),k=M($,"long"),re=w=>{let v=p.includes(w)?p.filter(h=>h!==w):[...p,w].sort((h,ue)=>h-ue),_={...n,days:v};v.length||delete _.days,o(_)},D=(w,v)=>d`<div class="fp3d-rule-time"><span>${v}</span>${e.timeField(v,r[w],i,_=>f(w,_))}</div>`;return d`<div class="fp3d-rule-times">${D("start",e.t("rules_from"))}${D("end",e.t("rules_to"))}</div>
    ${u||a?d`<p class="fp3d-sub fp3d-warn" role="alert">${e.t(a?"rules_time_same":"rules_time_both")}</p>`:c}
    <div class="fp3d-rule-days" role="group" aria-label=${e.t("pet_days")}>
      ${m.map((w,v)=>d`<button aria-pressed=${p.includes(v)?"true":"false"} aria-label=${k[v]} title=${k[v]} ?disabled=${i} @click=${()=>re(v)}>${w.replace(/\.$/,"")}</button>`)}
    </div>
    ${p.length?c:d`<p class="fp3d-rule-hint">${e.t("rules_days")}</p>`}`}function ge(e,t,n){let l=n.item,o=C(l.show_when)==="none"?null:l.show_when,i=!!o&&!!e.hass&&!K(l,e.hass.states,new Date),s=Z(o,le(e),e.t("rules_s_always")),r=e.t("rules_object");return se(e,t,r,r,s,!!o,i,()=>ye(e,t,n,o))}function ye(e,t,n,l){let o=!e.isEditor,i=C(l),s=y.has(t)?"custom":i,r=$=>{let m={...l??{},...$};(!m.entity||m.entity==="none")&&(delete m.when,delete m.state,delete m.unavailable),n.set(m.entity&&m.entity!=="none"||m.intervals?.length?m:null)},f=$=>{if($==="custom"){y.add(t),e.requestUpdate();return}y.delete(t),n.set(X($,l))},u=!!e.hass?.states?.[x],a=[["none",e.t("rules_p_none")],["times",e.t("rules_p_dates")],...u||s==="dark"?[["dark",e.t("rules_p_dark")]]:[],["custom",e.t("rules_p_custom")]],p=l?.intervals??[];return d`<div class="fp3d-rule-body">
    <div class="fp3d-with-info"><p class="fp3d-sub">${e.t("rules_object_note")}</p>${e.infoButton("show_when_hint",e.t("rules_object"))}</div>
    <div class="fp3d-rule-choices" role="group" aria-label=${e.t("rules_object")}>
      ${a.map(([$,m])=>d`<button class="fp3d-rule-chip" aria-pressed=${s===$?"true":"false"} ?disabled=${o} @click=${()=>f($)}>${m}</button>`)}
    </div>
    ${s==="times"&&p.length?oe(e,p,0,r,!1):c}
    ${s==="custom"?ke(e,l??{},r):c}
  </div>`}function be(e){return e==="any"?{when:null,unavailable:null}:e?{when:e,unavailable:null}:{when:null,unavailable:"hide"}}function ke(e,t,n){let l=!e.isEditor,o=t.intervals??[],i=t.entity&&t.entity!=="none"?t.entity:null;return d`<div class="fp3d-rule-cond fp3d-field">
      ${e.entitySelect(e.t("show_when_entity"),i,void 0,e.entityOptions(()=>!0),s=>n({entity:s==="none"?null:s,...s&&s!=="none"&&!t.when&&!t.unavailable?{when:"on"}:{}}))}
      ${i?d`<label class="fp3d-field"
              >${e.t("show_when_state")}
              <select ?disabled=${l} @change=${s=>n(be(s.target.value))}>
                ${t.when||t.unavailable==="hide"?c:d`<option value="any" selected>${e.t("show_when_any_state")}</option>`}
                <option value="" ?selected=${!t.when&&t.unavailable==="hide"}>${e.t("show_when_available")}</option>
                <option value="on" ?selected=${t.when==="on"}>${e.t("show_when_on")}</option>
                <option value="off" ?selected=${t.when==="off"}>${e.t("show_when_off")}</option>
                <option value="state" ?selected=${t.when==="state"}>${e.t("show_when_typed")}</option>
              </select></label
            >
            ${t.when==="state"?d`<label class="fp3d-field"
                  >${e.t("show_when_typed_state")}
                  <input type="text" maxlength="255" ?disabled=${l} .value=${t.state??""} @change=${s=>n({state:s.target.value.trim()||null})}
                /></label>`:c}
            ${t.when?d`<label class="fp3d-field"
                  >${e.t("show_when_unavailable")}
                  <select ?disabled=${l} @change=${s=>n({unavailable:s.target.value==="hide"?"hide":null})}>
                    <option value="" ?selected=${t.unavailable!=="hide"}>${e.t("show_when_keep")}</option>
                    <option value="hide" ?selected=${t.unavailable==="hide"}>${e.t("show_when_hide")}</option>
                  </select></label
                >`:c}`:c}
    </div>
    ${o.map((s,r)=>oe(e,o,r,n,!0))}
    ${l||o.length>=12?c:d`<button class="fp3d-rule-link fp3d-rule-addc" @click=${()=>n({intervals:[...o,{}]})}>+ ${e.t("show_add_interval")}</button>`}`}function oe(e,t,n,l,o){let i=!e.isEditor,s=t[n],r=a=>l({intervals:t.map((p,$)=>$===n?U(p,a):p)}),f=(a,p,$)=>d`<label class="fp3d-rule-time"
      >${a}
      <input type="date" ?disabled=${i} .value=${p?`2028-${p}`:""} @change=${m=>{let k=m.target.value;$(k?k.slice(5):null)}}
    /></label>`,u=(a,p,$)=>d`<div class="fp3d-rule-time"><span>${a}</span>${e.timeField(a,p??"",i,m=>$(m||null))}</div>`;return d`<div class="fp3d-rule-cond fp3d-field">
    ${o?d`<div class="fp3d-rule-row">
          <span class="fp3d-rule-ivl">${e.t("show_add_interval")} ${n+1}</span>
          <button class="fp3d-pin" aria-label=${e.t("delete")} title=${e.t("delete")} ?disabled=${i} @click=${()=>l({intervals:t.filter((a,p)=>p!==n)})}>✕</button>
        </div>`:c}
    <div class="fp3d-rule-times">
      ${f(e.t("show_from"),s.from,a=>r({from:a}))}${f(e.t("show_to"),s.to,a=>r({to:a}))}
      ${u(e.t("show_start"),s.start,a=>r({start:a}))}${u(e.t("show_end"),s.end,a=>r({end:a}))}
    </div>
  </div>`}function De(e,t,n,l,o,i){let s=r=>f=>{let u={...n??{},[r]:f};u.icon||delete u.icon,u.card||delete u.card,o(u.icon||u.card?u:null)};return d`<div class="fp3d-when-section fp3d-rules">
    <div class="fp3d-with-info"><h4>${e.t("rules_title")}</h4>${e.infoButton("rules_hint",e.t("rules_title"))}</div>
    ${i?ge(e,`${t}:object`,i):c}
    ${ne(e,{id:`${t}:icon`,title:e.t("rules_icon"),tag:e.t("rules_icon"),note:e.t("rules_icon_note"),rule:n?.icon,self:l,selfPick:!0,set:s("icon")})}
    ${ne(e,{id:`${t}:card`,title:e.t("rules_card"),tag:e.t("rules_card"),rule:n?.card,self:l,selfPick:!0,set:s("card")})}
  </div>`}export{ne as renderRuleBlock,De as renderShowRules,be as stateChoice};
