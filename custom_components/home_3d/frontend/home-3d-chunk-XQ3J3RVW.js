import{a as x}from"./home-3d-chunk-6WLEG5SV.js";import{q as f}from"./home-3d-chunk-YVRDQLPA.js";import{c as b}from"./home-3d-chunk-YT73OB4C.js";import{h as m}from"./home-3d-chunk-AZFCSL5F.js";import{a as u}from"./home-3d-chunk-CABUS5EF.js";import{c as g}from"./home-3d-chunk-WW7UBBRK.js";import{b as d,c as r,f as l,h}from"./home-3d-chunk-OMYN6QOW.js";function k(o,e){return[...o].sort((t,n)=>t.elevation-n.elevation).map(t=>{let n=e.filter(i=>i.floorId===t.id);return{id:t.id,name:t.name,rooms:n,lightsOn:n.reduce((i,a)=>i+a.lightsOn.length,0)}}).filter(t=>t.rooms.length>0)}function C(o,e,t,n,i=[]){let a=o.length===2?o.map(s=>({id:`floor:${s.id}`,label:s.name,badge:s.lightsOn})):o.length?[{id:"rooms",label:"",badge:o.reduce((s,p)=>s+p.lightsOn,0)}]:[];return[{id:"now",label:"",badge:e},...a,...n?[{id:"covers",label:"",badge:t}]:[],...i,{id:"more",label:"",badge:0}]}var N=5;function F(o,e=N){let t=[...o];if(t.length>e){let i=t.filter(a=>a.id.startsWith("floor:"));if(i.length>1){let a=t.indexOf(i[0]);t=t.filter(s=>!s.id.startsWith("floor:")),t.splice(a,0,{id:"rooms",label:"",badge:i.reduce((s,p)=>s+p.badge,0)})}}let n=[];for(;t.length>e;){let i=t.length-2;if(i<1||t[i].id==="rooms"||t[i].id.startsWith("floor:"))break;n.unshift(...t.splice(i,1))}return{bar:t,over:n}}function $(o,e,t,n){let i=typeof n=="number"&&Number.isFinite(n)?Math.round(n):null;return{entity:o,name:e,position:i,shut:t==="closed"||i===0}}function y(o){return o.map(e=>({id:e.id,name:e.name,entities:[...new Set(e.rooms.flatMap(t=>t.covers))]})).filter(e=>e.entities.length)}function M(o,e){return o.map(t=>({id:t.id,name:t.name,entities:[...new Set(t.rooms.flatMap(n=>e==="lights"?n.lights:n.climates??[]))]})).filter(t=>t.entities.length)}var _={lights:"\u{1F4A1}",climate:"\u{1F321}",action:"\u25B6",link:"\u2197"};function T(o){let e=[];return o.forEach((t,n)=>{(t.kind==="lights"||t.kind==="climate"?t.devices>0:t.kind!=="action"||t.exists)&&e.push({id:`own:${n}`,label:t.name||t.fallback,icon:t.icon||_[t.kind],badge:t.kind==="lights"?t.on:0})}),e}function I(o){return["heat","auto","heat_cool"].find(e=>o.includes(e))??o.find(e=>e!=="off")}function W(o,e,t=k(e.floors,x(o,e,null))){return y(t).map(n=>({id:n.id,name:n.name,items:n.entities.map(i=>$(i,f(o,i),o.states[i]?.state,o.states[i]?.attributes.current_position))}))}function V(o,e,t){b(o,"cover",t,{entity_id:e},n=>m(o,"service_failed",{error:n}))}function B(o,e,t){return o.map(n=>r`<section>
      <header>
        <b>${n.name}</b>
        <button @click=${()=>t(n.items.map(i=>i.entity),"open_cover")}>▲ ${e.allUp}</button>
        <button @click=${()=>t(n.items.map(i=>i.entity),"close_cover")}>▼ ${e.allDown}</button>
      </header>
      ${n.items.map(i=>r`<div class="cover">
          <span class="name">${i.name}</span>
          <span class="pos">${i.position!==null?`${i.position} %`:l}</span>
          <button aria-label=${`${i.name}: ${e.allUp}`} @click=${()=>t([i.entity],"open_cover")}>▲</button>
          <button aria-label=${`${i.name}: \u25A0`} @click=${()=>t([i.entity],"stop_cover")}>■</button>
          <button aria-label=${`${i.name}: ${e.allDown}`} @click=${()=>t([i.entity],"close_cover")}>▼</button>
        </div>`)}
    </section>`)}var K=d`section + section{margin-top:14px}section header{display:flex;align-items:center;gap:6px;margin-bottom:6px}section header b{flex:1;font-size:15px}section header button,.cover button{min-height:44px;min-width:44px;padding:6px 12px;border-radius:999px;border:1px solid var(--fp3d-line,rgba(120,160,255,0.3));background:rgba(127,160,230,0.12)}.cover{display:flex;align-items:center;gap:6px;padding:4px 0}.cover .name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cover .pos{color:var(--fp3d-muted,rgba(232,240,255,0.7));font-size:12.5px;min-width:44px;text-align:end}`;var S={alert:"\u26A0\uFE0F",open:"\u{1FA9F}",unlocked:"\u{1F513}",people:"\u{1F464}",household:"\u{1F9FA}",lights:"\u{1F4A1}",energy:"\u26A1",car:"\u{1F697}",health:"\u{1FA7A}",event:"\u{1F514}",calm:"\u2705"},O={open:"\u{1FA9F}",unlocked:"\u{1F513}",lights:"\u{1F4A1}"},c=class extends h{static properties={items:{attribute:!1},stops:{attribute:!1},labels:{attribute:!1},favorites:{attribute:!1},mode:{reflect:!0},_open:{state:!0},_step:{state:!0}};constructor(){super(),this.items=[],this.stops=[],this.favorites=[],this.mode="page",this._open=null,this._step=0}fire(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t,bubbles:!0,composed:!0}))}willUpdate(e){e.has("mode")&&(this._open=null,this.mode==="check"&&(this._step=0))}updated(e){if(this.mode==="check"&&(e.has("mode")||e.has("_step"))){let t=this.stops[this._step];t&&this.fire("now-go",t.target)}}tapRow(e,t){if(e.targets.length){if(e.targets.length===1)return this.fire("now-go",e.targets[0]);this._open=this._open===t?null:t}}actLabel(e){return e.kind==="lock"?this.labels.lock:this.labels.lightsOff}renderPage(){return r`<header>
        <h2>${this.labels.title}</h2>
        <button class="x" aria-label=${this.labels.close} @click=${()=>this.fire("now-mode","bar")}>✕</button>
      </header>
      ${this.favorites.length?r`<div class="favs">${this.favorites.map(e=>r`<button @click=${()=>this.fire("now-fav",e.entity)}><span aria-hidden="true">★</span> ${e.name}</button>`)}</div>`:l}
      <ul>
        ${this.items.map((e,t)=>{let n=e.targets.length>1,i=this._open===t;return r`<li class="level${e.level}">
            <div class="line">
              <button class="row" ?disabled=${!e.targets.length} aria-expanded=${n?i?"true":"false":l} @click=${()=>this.tapRow(e,t)}>
                <span class="icon" aria-hidden="true">${S[e.kind]}</span>
                <span class="text"><b>${e.title}</b>${e.detail?r`<small>${e.detail}</small>`:l}</span>
                ${e.targets.length?r`<span class="go" aria-hidden="true">${n?i?"\u25BE":"\u25B8":"\u203A"}</span>`:l}
              </button>
              ${e.action?.entities.length?r`<button class="act" @click=${()=>this.fire("now-act",e.action)}>${this.actLabel(e.action)}</button>`:l}
            </div>
            ${n&&i?r`<div class="places">
                  ${e.targets.map(a=>r`<button class="place" @click=${()=>this.fire("now-go",a)}>${a.label??""}<span aria-hidden="true">›</span></button>`)}
                </div>`:l}
          </li>`})}
      </ul>
      <footer>
        <button class="check" @click=${()=>this.fire("now-mode","check")}>
          <b>🚪 ${this.labels.check}</b>
          <small>${this.labels.checkHint}</small>
        </button>
      </footer>`}renderCheck(){let e=this.stops[this._step],t=r`<button class="x" aria-label=${this.labels.close} @click=${()=>this.fire("now-mode","bar")}>✕</button>`;if(!e)return r`<div class="card" role="status">
        <div class="card-top"><b>✅ ${this.stops.length?this.labels.checkDone:this.labels.checkNothing}</b>${t}</div>
        <div class="card-btns"><button class="primary" @click=${()=>this.fire("now-mode","bar")}>${this.labels.done}</button></div>
      </div>`;let n=()=>this._step+=1,i=this.stops.slice(this._step).filter(s=>s.kind==="lights"&&s.action),a=e.kind==="lights"&&i.length>1?[...new Set(i.flatMap(s=>s.action.entities))]:null;return r`<div class="card" role="group" aria-label=${this.labels.check}>
      <div class="card-top">
        <span class="icon" aria-hidden="true">${O[e.kind]}</span>
        <span class="text"><b>${e.title}</b><small>${this._step+1} / ${this.stops.length}${e.kind==="open"?` \xB7 ${this.labels.windowHint}`:""}</small></span>
        ${t}
      </div>
      <div class="card-btns">
        ${e.action?r`<button
              class="primary"
              @click=${()=>{this.fire("now-act",e.action),n()}}
            >
              ${this.actLabel(e.action)}
            </button>`:l}
        <button @click=${n}>${this.labels.next}</button>
      </div>
      ${a?r`<div class="card-btns">
            <button
              @click=${()=>{this.fire("now-act",{kind:"lights_off",entities:a}),this._step=this.stops.length}}
            >
              ${this.labels.allLightsOff.replace("{n}",String(a.length))}
            </button>
          </div>`:l}
    </div>`}render(){return this.mode==="check"?this.renderCheck():this.mode==="page"?this.renderPage():l}static styles=d`${u} :host{display:flex;flex-direction:column;min-height:0;color:var(--fp3d-text,#e8f0ff);font:14px/1.3 var(--fp3d-font,system-ui,sans-serif)}button{font:inherit;color:inherit;cursor:pointer}:host([mode="page"]){background:var(--fp3d-chrome-solid,#0b1220)}header{display:flex;align-items:center;padding:calc(12px + env(safe-area-inset-top,0px)) 8px 8px 18px}h2{flex:1;margin:0;font-size:19px;font-family:var(--fp3d-title-font,inherit)}.x{flex:none;width:44px;height:44px;border-radius:50%;background:none;border:0;font-size:18px}.favs{display:flex;flex:none;gap:8px;padding:0 10px 10px;overflow-x:auto}.favs button{flex:none;min-height:46px;padding:8px 16px;border-radius:14px;border:1px solid var(--fp3d-line,rgba(120,160,255,0.3));background:rgba(127,160,230,0.12);font-weight:600}ul{list-style:none;margin:0;padding:0 10px;overflow-y:auto;overscroll-behavior:contain;flex:1;min-height:0}li{border-radius:14px;margin-bottom:6px;background:rgba(127,160,230,0.1)}li.level2{background:rgba(255,70,70,0.18)}.line{display:flex;align-items:center;gap:6px;padding-right:8px}.row{display:flex;align-items:center;gap:10px;flex:1;min-width:0;min-height:56px;padding:10px 6px 10px 12px;background:none;border:0;text-align:left}.row:disabled{cursor:default}.icon{flex:none;width:28px;text-align:center;font-size:19px}.text{flex:1;min-width:0;display:grid;gap:2px}.text b{font-weight:600;font-size:15px}.text small{color:var(--fp3d-muted,rgba(232,240,255,0.75));font-size:13px}.level2 .text b{color:#ff9a9a}.level1 .text b{color:#ffc46b}.go{flex:none;opacity:0.6}.act{flex:none;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--fp3d-accent,#00e5ff);background:color-mix(in srgb,var(--fp3d-accent,#00e5ff) 14%,transparent);font-weight:600}.places{display:grid;gap:2px;padding:0 8px 8px 50px}.place{display:flex;justify-content:space-between;gap:8px;min-height:44px;align-items:center;padding:6px 10px;border-radius:10px;background:rgba(127,160,230,0.12);border:0;text-align:left}footer{padding:8px 10px 10px}.check{display:grid;gap:2px;width:100%;padding:12px 16px;border-radius:14px;border:1px solid var(--fp3d-line,rgba(120,160,255,0.3));background:rgba(127,160,230,0.12);text-align:left}.check b{font-size:15px}.check small{color:var(--fp3d-muted,rgba(232,240,255,0.75))}.card{background:var(--fp3d-chrome-solid,#0e1626);border:1px solid var(--fp3d-line,rgba(120,160,255,0.3));border-radius:16px;padding:8px 8px 10px 12px;box-shadow:var(--fp3d-shadow,0 8px 24px rgba(0,0,0,0.4))}.card-top{display:flex;align-items:center;gap:10px}.card-top > b{flex:1;font-size:15px;padding:6px 0}.card-btns{display:flex;gap:8px;padding:6px 4px 0 0}.card-btns button{flex:1;min-height:44px;border-radius:999px;border:1px solid var(--fp3d-line,rgba(120,160,255,0.35));background:rgba(127,160,230,0.12);font-weight:600}.card-btns .primary{border-color:var(--fp3d-accent,#00e5ff);background:var(--fp3d-accent,#00e5ff);color:#06101c}`};g("fp3d-now-list",c);export{k as a,C as b,F as c,M as d,T as e,I as f,W as g,V as h,B as i,K as j};
