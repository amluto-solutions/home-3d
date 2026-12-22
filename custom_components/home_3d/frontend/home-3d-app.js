import{D as Vt,J as ii,K as si,L as oi,M as ni,N as Nt,O as ri,P as Wt,Q as Ut,S as qt,T as Kt,V as ai,W as jt,b as nt,ba as li,ca as yt,da as di,fa as hi}from"./home-3d-chunk-XMTVBIC2.js";import{a as L,c as wt}from"./home-3d-chunk-KTILKPKL.js";import{a as Y,b as $t}from"./home-3d-chunk-D26SVAD7.js";import{a as R}from"./home-3d-chunk-P2V3GRJT.js";import{a as Ye,c as Ot,d as Je,e as Ft,f as Xe,g as Bt,h as Dt}from"./home-3d-chunk-RZDU4ZNG.js";import{a as ae}from"./home-3d-chunk-HFA27SZL.js";import{b as Ge}from"./home-3d-chunk-MBRXCTC2.js";import{a as Te}from"./home-3d-chunk-FFH3YZ4Z.js";import{b as pt,c as ct,d as ut}from"./home-3d-chunk-6SHQZJOO.js";import"./home-3d-chunk-FQOSMDH6.js";import"./home-3d-chunk-RIJ3P6SU.js";import"./home-3d-chunk-5FPOFXTM.js";import{b as pe}from"./home-3d-chunk-WAN3IPIY.js";import{e as rt}from"./home-3d-chunk-JEU5JYPO.js";import{b as de,c as he}from"./home-3d-chunk-MOCKRVE5.js";import{j as ge}from"./home-3d-chunk-LJ23EA5V.js";import{a as Ve,b as Pt,c as Ne}from"./home-3d-chunk-DLJEMR5Q.js";import{a as Oe,b as ft,c as mt,d as gt,e as A,h as Fe,l as Be,m as De,n as ze,o as At,p as We,q as Ue,r as qe,s as Ke,t as je}from"./home-3d-chunk-DR2B4YQE.js";import{a as Le,c as Ae,e as Pe}from"./home-3d-chunk-WVWVV7CO.js";import{a as it,c as ce,g as ue,h as fe,i as me}from"./home-3d-chunk-L7L5LOUO.js";import{b as k,c as _t,d as Qe,e as G,i as vt,j as zt,o as Ze,p as ti,q as ei,r as bt}from"./home-3d-chunk-U4ZTLQPO.js";import{a as Se,b as Ee}from"./home-3d-chunk-OA2ZLIM7.js";import{J as ye,Y as ot,e as st,na as $e,r as we}from"./home-3d-chunk-IZ6YSAKW.js";import"./home-3d-chunk-CBX73LVT.js";import{A as _e,D as ve,K as H,W as be,r as q,sa as Lt}from"./home-3d-chunk-RWQCAEYO.js";import{a as Me,c as Re,f as Ce}from"./home-3d-chunk-J6PKV2EX.js";import"./home-3d-chunk-GPHMV3QS.js";import{d as Ie,e as P,f as K,g as j,h as T,i as He}from"./home-3d-chunk-7OLEUUYU.js";import{i as xe,j as ke,r as at,s as lt,t as dt,u as ht}from"./home-3d-chunk-UJPOHSTD.js";import{a as Ct,b as le,c as Z,d as U,e as tt,f as l,i as u,k as et}from"./home-3d-chunk-QVPLK5KL.js";import{a as b,b as w}from"./home-3d-chunk-KRIZGNIO.js";Array.prototype.at||Object.defineProperty(Array.prototype,"at",{configurable:!0,writable:!0,value:function(t){let e=Math.trunc(t)||0;return this[e<0?this.length+e:e]}});typeof globalThis.structuredClone!="function"&&(globalThis.structuredClone=s=>s===void 0?s:JSON.parse(JSON.stringify(s)));var fi=new URL(import.meta.url),pi=fi.searchParams.get("v"),ci=s=>new URL(`./fonts/${s}${pi?`?v=${pi}`:""}`,fi).href,ui="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";function mi(){if(typeof document>"u"||document.getElementById("fp3d-fonts"))return;let s=document.createElement("style");s.id="fp3d-fonts",s.textContent=`
@font-face{font-family:"Figtree";font-style:normal;font-display:swap;font-weight:300 900;src:url(${ci("figtree.woff2")}) format("woff2");unicode-range:${ui}}
@font-face{font-family:"Bricolage Grotesque";font-style:normal;font-display:swap;font-weight:200 800;src:url(${ci("bricolage-grotesque.woff2")}) format("woff2");unicode-range:${ui}}`,document.head.append(s)}function xt(s,t){return t==="metric"||t==="imperial"?t:s?.config?.unit_system?.length==="mi"?"imperial":"metric"}function Gi(s,t){return String(Number(s.toFixed(t)))}function Gt(s,t=2){let e=s<0?"-":"",i=Math.round(Math.abs(s)/.0254*(t>=2?10:1))/(t>=2?10:1),o=Math.floor(i/12+1e-9),r=i-o*12,n=Gi(r,t>=2?1:0);return o?r<.05?`${e}${o}'`:`${e}${o}' ${n}"`:`${e}${n}"`}function Yt(s,t){let e=s.trim().toLowerCase().replace(/,/g,".").replace(/[′’]/g,"'").replace(/[″”“]/g,'"').replace(/''/g,'"');if(!e)return null;let i=/(-?\d+(?:\.\d+)?|-?\.\d+)\s*(feet|foot|ft|'|inches|inch|in|"|mm|cm|m)?/g,o=0,r=!1,n=!1,a=e;for(let d of e.matchAll(i)){let h=Number(d[1]);if(!Number.isFinite(h))return null;let c=d[2];r=!0,a=a.replace(d[0],""),c==="feet"||c==="foot"||c==="ft"||c==="'"?(o+=h*.3048,n=!0):c==="inches"||c==="inch"||c==="in"||c==='"'?o+=h*.0254:c==="mm"?o+=h/1e3:c==="cm"?o+=h/100:c==="m"?o+=h:o+=t==="imperial"?h*(n?.0254:.3048):h}return!r||/[^\s+]/.test(a)?null:o}function J(s,t){return t==="imperial"?s.replace(/\s*\((?:m|cm)\)/g,"").replace(/\((?:m|cm), /g,"(").replace(/\s(?:m|cm)$/,""):s}var gi=de(class extends he{constructor(){super(...arguments),this.key=u}render(s,t){return this.key=s,t}update(s,[t,e]){return t!==this.key&&(pe(s),this.key=t),e}});var D=L("home-3d-editor",()=>"563ac5c77ac6",()=>b),_i=()=>D().then(s=>s.loadExtensions());var vi=L("home-3d-settings",()=>"a59610afdaba",()=>w);function bi(s){return s?s.startsWith("seasons.")?`season:${s.slice(8)}`:s==="halloween.ghost"?"season:halloween":s.startsWith("pets.")?"pets":s==="easter_eggs"?"fun":null:null}var kt=L("home-3d-locate",()=>"a3fb5b5d6b02");var Yi=/^[a-z0-9]{6,16}$/;function wi(s){let t=new URLSearchParams(s).get("mirror");return t&&Yi.test(t)?t:null}var Ji=`
.fp3d-loclab{position:fixed;right:8px;bottom:8px;z-index:9999;max-width:min(360px,calc(100vw - 16px));max-height:70vh;overflow:auto;
background:#0b1120f2;color:#e6f7ff;border:1px solid #37e0ff66;border-radius:12px;padding:10px;font:13px system-ui,sans-serif;box-shadow:0 6px 30px #0008}
.fp3d-loclab h4{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;gap:8px;cursor:pointer}
.fp3d-loclab button{font:inherit;color:#e6f7ff;background:#16233d;border:1px solid #37e0ff55;border-radius:8px;padding:7px 9px;margin:2px;cursor:pointer}
.fp3d-loclab button.on{background:#37e0ff;color:#04121c;font-weight:700}
.fp3d-loclab .rec{background:#d6336c;border-color:#d6336c}
.fp3d-loclab small{opacity:.75}
.fp3d-loclab .fl{margin:6px 0 2px;opacity:.7;font-size:11px;text-transform:uppercase}`;function yi(s){let t=document.createElement("style");t.textContent=Ji;let e=document.createElement("div");e.className="fp3d-loclab",document.body.append(t,e);let i=null,o="",r=!0,n=async(h,c={})=>{let p=s().hass;if(p){try{i=await p.callWS({type:"home_3d/locate/rec",action:h,...c}),o=""}catch(v){o=v.message??String(v)}a()}},a=()=>{let h=s().building,c=i,p=c?.mark?.room??null,v=`<h4 data-a="toggle"><span>\u{1F4E1} Locating \xB7 recording (lab)</span><span>${r?"\u25BE":"\u25B8"}</span></h4>`;if(!r){e.innerHTML=v;return}let E=(c?.devices??[]).map(g=>{let _=g.t?Math.round(Date.now()/1e3-g.t):null;return`<div>\u231A ${O(g.title)}: ${_===null?"<small>not heard yet</small>":`${g.rssi} dBm \xB7 ${O(g.scanner??"")} <small>${_} s ago</small>`}</div>`}).join(""),$=(h?.floors??[]).map(g=>`<div class="fl">${O(g.name)}</div>`+g.rooms.map(_=>`<button data-room="${O(_.id)}" data-name="${O(_.name)}" class="${p===_.id?"on":""}">${O(_.name)}</button>`).join("")).join("");e.innerHTML=`${v}
      <div><button data-a="setup">\u2699 Set up locating</button></div>
      <div>${c?.running?`<button class="rec" data-a="stop">\u25A0 Stop</button> <small>${Math.floor(c.seconds/60)}:${String(c.seconds%60).padStart(2,"0")} \xB7 ${c.lines} lines</small>`:'<button data-a="start">\u25CF Start recording</button>'}</div>
      ${o?`<div style="color:#ff8fa3">${O(o)}</div>`:""}
      ${E||(c?"<div><small>No iPhone/Watch keys (Private BLE Device) in HA \u2013 everything is recorded anyway.</small></div>":"")}
      ${c?.mark?`<div style="margin-top:6px">\u23F1 for <b>${Xi(Date.now()/1e3-c.mark.t)}</b> in <b>${O(c.mark.name)}</b> ${Date.now()/1e3-c.mark.t>=120?"\u2713 2 min done":""}</div>`:""}
      <div class="fl">I am now in \u2026</div>
      <button data-room="" class="${p?"":"on"}">\u{1F6B6} on the way / nowhere</button>
      ${$}`};e.addEventListener("click",h=>{let c=h.target.closest("button,h4");if(!c)return;let p=c.dataset.a;if(p==="toggle")r=!r,a();else if(p==="start")n("start",{note:"lab walk"});else if(p==="stop")n("stop");else if(p==="setup"){let{hass:v,building:E}=s();v&&E&&kt().then($=>$.openLocateSetup(v,E,()=>s().hass))}else c.dataset.room!==void 0&&n("mark",c.dataset.room?{room:c.dataset.room,name:c.dataset.name}:{room:null})}),n("status");let d=window.setInterval(()=>{n("status")},1e3);return()=>{window.clearInterval(d),e.remove(),t.remove()}}function Xi(s){let t=Math.max(0,Math.round(s));return`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`}function O(s){return s.replace(/[&<>"]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[t])}var Qi=L("home-3d-timetravel",()=>"9c29571bfc34"),z=class{session=null;starting=!1;host;constructor(t){this.host=t}get active(){return this.starting||!!this.session}start(t){this.active||(this.starting=!0,this.host.requestUpdate(),Qi().then(e=>{this.starting&&(this.starting=!1,this.session=e.startTimeTravel({...t,onChange:()=>this.host.requestUpdate(),onExit:()=>this.stop()}),this.host.requestUpdate())},e=>{this.starting=!1,console.error("Home 3D: time travel failed to load",e),this.host.requestUpdate()}))}stop(){this.active&&(this.starting=!1,this.session?.dispose(),this.session=null,this.host.requestUpdate())}hass(t){return this.session?.hass??t}};var Zi=/^(call_service|execute_script|fire_event)$|\/(save|set|create|delete|remove|restore|snapshot|import|install_url|rename|duplicate|set_active|rollback|pin|update_items|answer|reload|record|send)(\/|$)/;function $i(s){let t=s?.type;return typeof t=="string"&&Zi.test(t)}function X(s,t,e=new Date){if(!s||s==="off")return!1;if(s==="sun")return t?.states["sun.sun"]?.state==="below_horizon";let i=/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(s.trim());if(!i)return!1;let o=Number(i[1])*60+Number(i[2]),r=Number(i[3])*60+Number(i[4]),n=e.getHours()*60+e.getMinutes();return o<=r?n>=o&&n<r:n>=o||n<r}var xi=new WeakMap;function ts(s){return s.type==="conversation/process"?!0:s.type==="call_service"&&s.domain==="weather"&&s.service==="get_forecasts"||s.type==="home_3d/voice/answer"?!1:$i(s)}function ki(s){let t=xi.get(s);return t||(t={...s,callService:async()=>{},callWS:e=>ts(e)?Promise.resolve(void 0):s.callWS(e)},xi.set(s,t)),t}var es=new Set(["0","off","false","no"]);function Jt(s,t,e){let i=new URLSearchParams(s).get("tablet");return i!==null?!es.has(i.trim().toLowerCase()):!!t&&!!e?.includes(t)}var is=120;function Si(s,t){let e=r=>typeof r=="number"&&Number.isFinite(r)&&r>=0,i=new URLSearchParams(s).get("idle"),o=i!==null&&i.trim()!==""?Number(i):null;return e(o)?o:e(t)?t:is}var St=class{timer;seconds=0;onIdle;constructor(t){this.onIdle=t}arm(t){this.seconds=t>0?t:0,this.touch()}touch(){clearTimeout(this.timer),this.timer=this.seconds>0?setTimeout(this.onIdle,this.seconds*1e3):void 0}stop(){clearTimeout(this.timer),this.timer=void 0}};var Et=class{past=[];future=[];pool=new Map;chars=0;home=void 0;doc=null;run=null;now;maxSteps;maxChars;constructor(t={}){this.now=t.now??Date.now,this.maxSteps=t.maxSteps??100,this.maxChars=t.maxChars??25e6}get size(){return this.chars}get steps(){return this.past.length}get canUndo(){return this.past.length>0}get canRedo(){return this.future.length>0}adopt(t,e){let i=e===this.home&&t===this.doc;return i||this.clear(),this.home=e,this.doc=t,i}record(t,e,i,o=null){this.adopt(t,i),this.push(t,o),this.track(e)}track(t){this.doc=t}push(t,e=null,i=500){let o=this.now(),r=e!==null&&this.run?.key===e&&o-this.run.at<=i&&this.past.length>0;this.run=e===null?null:{key:e,at:o};for(let n of this.future)this.release(n);this.future=[],!r&&(this.past.push(this.store(t)),this.trim())}undo(t){let e=this.past.pop();return e?(this.run=null,this.future.push(this.store(t)),this.release(e),this.doc=this.load(e)):null}redo(t){let e=this.future.pop();return e?(this.run=null,this.past.push(this.store(t)),this.release(e),this.trim(),this.doc=this.load(e)):null}clear(){this.past=[],this.future=[],this.pool.clear(),this.chars=0,this.run=null}trim(){for(;this.past.length>this.maxSteps||this.chars>this.maxChars&&this.past.length>1;)this.release(this.past.shift())}store(t){let e=[];for(let[i,o]of Object.entries(t))if(i==="floors"&&Array.isArray(o))e.push([i,o.map(r=>this.keep(JSON.stringify(r)))]);else{let r=JSON.stringify(o);r!==void 0&&e.push([i,this.keep(r)])}return e}load(t){let e={};for(let[i,o]of t)e[i]=Array.isArray(o)?o.map(r=>JSON.parse(r)):JSON.parse(o);return e}keep(t){let e=this.pool.get(t);return e?(e.n++,e.s):(this.pool.set(t,{s:t,n:1}),this.chars+=t.length,t)}release(t){for(let[,e]of t)for(let i of Array.isArray(e)?e:[e]){let o=this.pool.get(i);o&&--o.n===0&&(this.pool.delete(i),this.chars-=i.length)}}};var B={solar:3600,batteryCharge:1200,house:2e3},F={soc:72,room:20.5,target:21,tariff:.245,car:78},y=s=>!!s&&s!=="none"&&s.includes("."),ss=s=>s.slice(0,s.indexOf(".")),os=[[/hob|oven|cooker|kettle/,1500],[/wallbox|charger|zappi/,1400],[/washing|washer|dishwasher/,450],[/fridge|freezer|kitchen_tall/,110],[/tv|monitor|screen/,95],[/pc|computer|desk/,120],[/boiler|heat_pump/,90],[/router|network/,15]],Hi=s=>os.find(([t])=>t.test(s))?.[1]??60,ns={device_class:"power",unit_of_measurement:"W",state_class:"measurement"},Xt={device_class:"battery",unit_of_measurement:"%"},Ti={device_class:"temperature",unit_of_measurement:"\xB0C"};function rs(s){let t=s.slice(s.indexOf(".")+1).replace(/_/g," ");return t.charAt(0).toUpperCase()+t.slice(1)}var Qt=class{out=new Map;lights=0;media=0;put(t,e,i={}){this.out.has(t)||this.out.set(t,{entity_id:t,state:String(e),attributes:{friendly_name:rs(t),...i}})}watts(t,e){this.put(t,Math.round(e),ns)}main(t,e){let i=e??"";switch(ss(t)){case"light":{let o=this.lights++%3!==2;this.put(t,o?"on":"off",{supported_color_modes:["color_temp"],...o?{brightness:200,color_mode:"color_temp",color_temp_kelvin:2700}:{}});return}case"climate":case"water_heater":this.put(t,"heat",{hvac_modes:["off","heat"],hvac_action:"heating",current_temperature:F.room,temperature:F.target,min_temp:5,max_temp:30});return;case"media_player":{let o=/tv/.test(i),r=o||this.media++===0;this.put(t,r?"playing":"idle",{device_class:o?"tv":"speaker",...r?{media_title:"Demo",volume_level:.3}:{}});return}case"switch":case"input_boolean":case"fan":this.put(t,"on");return;case"binary_sensor":this.put(t,"off",/smoke/.test(i)?{device_class:"smoke"}:/water|leak/.test(i)?{device_class:"moisture"}:{});return;case"cover":this.put(t,"open",{current_position:100});return;case"lock":this.put(t,"locked");return;case"camera":this.put(t,"idle");return;case"vacuum":this.put(t,"docked");return;case"sensor":this.sensor(t,i);return}}sensor(t,e){/power|_w$/.test(t)?this.watts(t,Hi(e||t)):/temp/.test(t)||e&&_e(e)?this.put(t,F.room,Ti):/humid/.test(t)?this.put(t,50,{device_class:"humidity",unit_of_measurement:"%"}):/battery|soc|level/.test(t)||/car|leaf|vehicle/.test(e)?this.put(t,F.car,Xt):this.put(t,"ok")}energy(t,e,i){let o=q(t.type);o==="meter"?y(t.export)?(this.watts(t.export,Math.max(0,-e.grid)),y(t.power)&&this.watts(t.power,Math.max(0,e.grid))):y(t.power)&&this.watts(t.power,i.energy.grid_invert?-e.grid:e.grid):o==="inverter"||o==="solar"?y(t.power)&&this.watts(t.power,e.solar):o==="home_battery"&&(y(t.charge)?(this.watts(t.charge,-e.battery),y(t.power)&&this.watts(t.power,0)):y(t.power)&&this.watts(t.power,i.energy.battery_invert?-e.battery:e.battery))}},Ei=new WeakMap;function as(s){let t=Ei.get(s);if(t)return t;let e=new Qt,i=s.energy,o=s.floors.flatMap(p=>p.furniture),n=y(i.battery)||o.some(p=>q(p.type)==="home_battery"&&(y(p.power)||y(p.charge)))?-B.batteryCharge:0,a=B.house-B.solar-n;y(i.grid)&&e.watts(i.grid,i.grid_invert?-a:a),y(i.solar)&&e.watts(i.solar,B.solar),y(i.battery)&&e.watts(i.battery,i.battery_invert?-n:n),y(i.battery_soc)&&e.put(i.battery_soc,F.soc,Xt),y(i.consumption)&&e.watts(i.consumption,B.house),y(i.tariff)&&e.put(i.tariff,F.tariff,{unit_of_measurement:"GBP/kWh"});let d=o.filter(p=>(q(p.type)==="inverter"||q(p.type)==="solar")&&y(p.power)).length;for(let p of o)e.energy(p,{grid:a,battery:n,solar:B.solar/Math.max(1,d)},s);let h=(s.settings.roof?.solar??[]).filter(p=>y(p.entity)),c=h.reduce((p,v)=>p+Vt(v),0)||1;for(let p of h)e.watts(p.entity,B.solar*Vt(p)/c);for(let p of o){y(p.entity)&&e.main(p.entity,p.type),y(p.power)&&e.watts(p.power,Hi(p.type));for(let v of[p.state_entity,p.state_entity2,p.extra])y(v)&&e.main(v,p.type);y(p.heat_sensor)&&e.put(p.heat_sensor,"on",{device_class:"heat"}),y(p.soc)&&e.put(p.soc,F.soc,Xt),y(p.room_sensor)&&e.put(p.room_sensor,F.room,Ti)}for(let p of s.floors)for(let v of p.placements)y(v.entity_id)&&e.main(v.entity_id,null);return Ei.set(s,e.out),e.out}var Ii=new WeakMap,Zt=new WeakMap;function ls(s,t){let e=Zt.get(s);return!!e&&s.states[t]===e.get(t)}function Q(s){return!!s&&Zt.has(s)}function It(s,t){if(!t?.settings?.demo)return s;let e=Ii.get(s);if(e?.building===t)return e.out;let i=as(t),o=s.states;for(let[n,a]of i){let d=s.states[n];d&&d.state!=="unavailable"&&d.state!=="unknown"||(o===s.states&&(o={...s.states}),o[n]=a)}let r=s;return o!==s.states&&(r={...s,states:o},r.callService=(n,a,d)=>ds(r,d)?Promise.resolve(void 0):s.callService(n,a,d),Zt.set(r,i)),Ii.set(s,{building:t,out:r}),r}function ds(s,t){let e=t?.entity_id,i=typeof e=="string"?[e]:Array.isArray(e)?e.filter(o=>typeof o=="string"):[];return i.length>0&&i.every(o=>ls(s,o))}function hs(s){return new URLSearchParams(s).has("add")}function ps(s){let t=s.replace(/^\?/,"").split("&").filter(e=>e&&!new URLSearchParams(e).has("add"));return t.length?`?${t.join("&")}`:""}function te(){if(typeof location>"u"||!hs(location.search))return null;let s=location.search;try{history.replaceState(history.state,"",`${location.pathname}${ps(s)}${location.hash}`)}catch{}return s}var cs="fp3d-announce",us="position:fixed;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;",V=globalThis.__fp3dAnnounce??={region:null,timer:null};function fs(s){let t=s.fullscreenElement??null;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??s.body}function Ht(s,t=typeof document>"u"?void 0:document){if(!t||!s)return;let e=fs(t);if(!e)return;let i=V.region;i||(i=t.createElement("div"),i.id=cs,i.setAttribute("role","status"),i.setAttribute("aria-live","polite"),i.setAttribute("aria-atomic","true"),i.setAttribute("style",us),V.region=i),i.parentNode!==e&&e.appendChild(i),i.textContent="",V.timer&&clearTimeout(V.timer),V.timer=setTimeout(()=>{V.timer=null,i.textContent=s},60)}function Mi(s,t){return s?s.home!==t.home?"home":s.floor!==t.floor?"floor":null:null}function Ri(s,t,e){let i=t==="theme"||t==="auto"?e(`theme_${t}`):t==="house"?e("style_house"):ke(t)?.name??e(`style_${t}`),o=[e("announce_look",{look:i})];return s!==t&&s==="theme"&&o.push(e("announce_follow_ha_off")),s!==t&&s==="auto"&&o.push(e("announce_follow_sun_off")),o.join(". ")}var Ci="home3d.phone_solo";function Tt(){try{let s=localStorage.getItem(Ci);return s===null?null:s==="1"}catch{return null}}function Mt(s){try{localStorage.setItem(Ci,s?"1":"0")}catch{}}function Li(s,t){return s??t===!0}function Rt(s){return s.phone&&s.solo&&s.roomId?[s.roomId]:s.rooms?.length?[...s.rooms]:null}function ie(s){let t=/^#settings(?:\/([a-z0-9_]+))?(?:\/([^/?#]+))?\/?$/.exec(s);return t?{section:t[1]??null,id:t[2]?decodeURIComponent(t[2]):null}:null}function ee(s){return s===""||s==="#"?"":s==="#editor"||s==="#extensions"||ie(s)?s:null}function Ai(s){return s==="#editor"?"editor":s==="#extensions"?"extensions":s.startsWith("#settings")?"settings":"view"}var ms=800,gs=(s,t)=>t-s<ms,_s=["pointerdown","keydown","wheel"],m={get(s){try{return localStorage.getItem(`home3d.${s}`)}catch{return null}},set(s,t){try{localStorage.setItem(`home3d.${s}`,t)}catch{}}},se=class extends et{static properties={hass:{attribute:!1},narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_mode:{state:!0},_viewOpen:{state:!0},_stylesOpen:{state:!0},_extFocus:{state:!0},_editorReady:{state:!0},_editorError:{state:!0},_floorId:{state:!0},_roomId:{state:!0},_shutRoom:{state:!0},_wallMode:{state:!0},_explode:{state:!0},_plan2d:{state:!0},_keepRoof:{state:!0},_quality:{state:!0},_stats:{state:!0},_markers:{state:!0},_pinSize:{state:!0},_heat:{state:!0},_theme:{state:!0},_zoomStyle:{state:!0},_zoomLate:{state:!0},_zoomScope:{state:!0},_clock:{state:!0},_clockLook:{state:!0},_furnish:{state:!0},_selFurniture:{state:!0},_selDevice:{state:!0},_floorStack:{state:!0},_roomNames:{state:!0},_hidden:{state:!0},_furnitureOn:{state:!0},_pulse:{state:!0},_controlsRight:{state:!0},_keepView:{state:!0},_floorPics:{state:!0},_angleLock:{state:!0},_windowSpill:{state:!0},_sunHeight:{state:!0},_clockWeather:{state:!0},_navButtons:{state:!0},_trail:{state:!0},_cameraWall:{state:!0},_clean:{state:!0},_roomsOpen:{state:!0},_phone:{state:!0},_solo:{state:!0},_phoneAsk:{state:!0},_nowMode:{state:!0},_findOpen:{state:!0},_noticesHidden:{state:!0},_accent:{state:!0},_weather:{state:!0},_flows:{state:!0},_holos:{state:!0},_cards:{state:!0},_doorPins:{state:!0},_vacuumMaps:{state:!0},_health:{state:!0},_healthBattery:{state:!0},_healthMinutes:{state:!0},_mesh:{state:!0},_alarm:{state:!0},_director:{state:!0},_micProbe:{state:!0},_voiceHere:{state:!0},_screen:{state:!0},_tablet:{state:!0},_settingsReady:{state:!0},_settingsError:{state:!0},_addLink:{state:!0},_settingsAt:{state:!0}};rawHass;hassWatch=new pt({entityLists:!1});shownHass;get hass(){let t=this.rawHass;return t&&this.hassWatch.recording?this.hassWatch.wrap(t):t}set hass(t){this.rawHass=t}link=fe(typeof location>"u"?"":location.search);nowLinked=!!this.link?.now;nowLinkOpen=!!this.link?.now;linkFollowed=!this.link?.room&&!this.link?.show;settingsFrom="view";lastView=null;mirror=typeof location>"u"?null:wi(location.search);data=new nt(this);undoHistory=new Et;locateLab=null;tt=new z(this);ttLinked=!1;idle=new St(()=>this.returnHome());onTouch=()=>this.idle.touch();idleSeconds=0;touchesHeard=!1;constructor(){super(),this.narrow=!1,this._mode="view",this._cards={total:0,hidden:0,open:!1},this._viewOpen=!1,this._stylesOpen=!1,this._extFocus=null,this._editorReady=!!customElements.get("fp3d-editor"),this._editorError=null,this._floorId=null,this._roomId=null,this._shutRoom=null,this._nowMode="bar",this.readPrefs(),this._phoneAsk=m.get("phone_view")===null&&typeof screen<"u"&&ce(screen.width,screen.height,navigator.maxTouchPoints??0),this._furnish=!1,this._selFurniture=null,this._selDevice=null,this._cameraWall=!1,this._micProbe=!1,this._tablet=!1,this._roomsOpen=!1,this._findOpen=!1,this._noticesHidden="",this._settingsReady=!!customElements.get("fp3d-settings-page"),this._settingsError=null,this._addLink=null;let t=ie(location.hash);this._settingsAt=t??{section:null,id:null},this._mode=Ai(ee(location.hash)??"")}readPrefs(){this._wallMode=m.get("walls")==="cut"?"cut":"auto",this._explode=m.get("explode")!=="0";let t=new URLSearchParams(location.search).get("view");this._plan2d=t==="2d"||t!=="3d"&&m.get("plan2d")==="1",this._keepRoof=m.get("roof")==="1";let e=m.get("quality");this._quality=e==="low"||e==="high"?e:"auto",this._stats=m.get("stats")==="1"||new URLSearchParams(location.search).has("fp3d_stats");let i=m.get("markers");this._markers=i==="none"||i==="all"||i==="room"?i:"important";let o=m.get("pinSize");this._pinSize=o==="small"||o==="large"?o:"normal";let r=m.get("heat");this._heat=Ae(r)??"none",this._theme=A(m.get("theme")),this._zoomStyle=m.get("zoom_style")??"",this._zoomLate=Math.round(Fe(m.get("zoom_late"))*100),this._zoomScope=m.get("zoom_scope")==="room"?"room":"all";let n=m.get("clock");this._clockLook=Ge(p=>m.get(p)),this._clock=n==="tl"||n==="tr"||n==="bl"||n==="br"?n:"off";let a=m.get("accent");this._accent=a&&/^#[0-9a-f]{6}$/i.test(a)?a:null;let d=m.get("floor_stack");this._floorStack=d==="stacked"||d==="single"?d:"dim";let h=ze(m.get(Be),m.get("room_names"),m.get(De));(!this._hidden||At(h)!==At(this._hidden))&&(this._hidden=h),this._roomNames=!this._hidden.has("room_names"),this._furnitureOn=!0,this._pulse=m.get("pulse")!=="0",this._controlsRight=m.get("controls")==="right",this._keepView=m.get("keep_view")==="1",this._floorPics=m.get("floor_pictures")==="1",this._phone=m.get("phone_view")==="1",this._solo=Tt()===!0,this._angleLock=m.get("angle_lock")==="1",this._windowSpill=m.get("window_spill")==="1",this._clockWeather=m.get("clock_weather")!=="0";let c=m.get("sun_height");this._sunHeight=c==="high"||c==="real"?c:"auto",this._navButtons=m.get("nav")==="1",this._trail=m.get("trail")==="1",this._clean=m.get("clean")==="1",this._weather=m.get("weather")!=="0",this._flows=m.get("flows")==="1",this._holos=m.get("holos")!=="0",this._doorPins=m.get("door_pins")==="1",this._vacuumMaps=m.get("vacuum_maps")!=="0",this._health=m.get(We)==="1",this._healthBattery=Ke(m.get(Ue)),this._healthMinutes=je(m.get(qe)),this._mesh=m.get(Ve)==="1",this._alarm=m.get(Ne)==="1",this._director=jt(),this._voiceHere=Wt(),this._screen=Ut(),Ie(m.get("language")),Me(m.get("time_format")),this.hass&&!P(this.hass.language)&&K(this.hass.language,this.hass).then(()=>this.requestUpdate())}t(t,e){return T(this.hass,t,e)}shouldUpdate(t){let e=t.get("hass"),i=this.rawHass;if(this.mirror||t.size!==1||!t.has("hass")||!e||!i||this.tt.active||this.hassWatch.matters(e,i))return!0;this.takeHass(i);let o=this.shownHass,r=o&&this.viewHass(i,this.data.building);return o&&r&&Q(o)!==Q(r)?!0:(ut(this.renderRoot,ct["panel.ts"],[[e,i],[o,r]]),this.shownHass=r,!1)}update(t){this.hassWatch.begin();try{super.update(t)}finally{this.hassWatch.end()}}takeHass(t){this.homeRestored||this.restoreHome(),this.data.setHass(t),this.tt.session?.setLive(t)}viewHass(t,e){return It(this.tt.hass(t),e)}willUpdate(t){if(t.has("_roomId")&&this._shutRoom!==this._roomId&&(this._shutRoom=null),t.has("hass")&&this.rawHass&&!this.mirror&&this.takeHass(this.rawHass),t.has("hass")&&this.hass&&!P(this.hass.language)&&K(this.hass.language,this.hass).then(()=>this.requestUpdate()),this.mirror)return;let e=this.data.building;this.followTablet(e),e&&!this.data.canEdit&&this.data.home!==void 0&&this.openHome(void 0),e!==this.seenBuilding&&this.dropStaleSelection(e),e&&this.hass&&this.addAsked&&P(this.hass.language)&&this.openAddLink()}homeRestored=!1;get homeKey(){return`home.${this.hass?.user?.id??""}`}restoreHome(){this.homeRestored=!0;let t=m.get(this.homeKey);!t||Jt(location.search,this.hass?.user?.id,void 0)||(this.data.onHomeGone=()=>m.set(this.homeKey,""),this.data.openRemembered(t))}openHome(t){m.set(this.homeKey,t??""),this.data.setHome(t)}seenBuilding=null;seenHome=null;dropStaleSelection(t){if(this.seenBuilding=t,!t)return;let e=this.data.homeId;this.seenHome!==null&&e!==this.seenHome&&(this._floorId=null,this._roomId=null,this._selFurniture=null,this._selDevice=null),e!==this.seenHome&&!this._floorId&&(this._floorId=Lt(t)),this.seenHome=e,this._floorId&&!t.floors.some(i=>i.id===this._floorId)&&(this._floorId=null,this._roomId=null),this._roomId&&!t.floors.some(i=>H(i).some(o=>o.id===this._roomId))&&(this._roomId=null),this._selFurniture&&!t.floors.some(i=>i.furniture.some(o=>o.id===this._selFurniture))&&(this._selFurniture=null)}followTablet(t){let e=location.search,i=Jt(e,this.hass?.user?.id,t?.settings.tablet_users);i&&this._mode!=="view"&&this.setMode("view","replace"),i&&this.data.home!==void 0&&this.data.setHome(void 0),i!==this._tablet&&(this._tablet=i,this._viewOpen=!1);let o=i?Si(e,t?.settings.tablet_idle):0;(o!==this.idleSeconds||i!==this.touchesHeard)&&(this.listenTouches(i),this.idleSeconds=o,this.idle.arm(o))}listenTouches(t){if(t!==this.touchesHeard){this.touchesHeard=t;for(let e of _s)t?window.addEventListener(e,this.onTouch,{capture:!0,passive:!0}):window.removeEventListener(e,this.onTouch,{capture:!0});t||(this.idle.stop(),this.idleSeconds=0)}}returnHome(){this.tt.stop(),this._roomId=null,this._floorId=Lt(this.data.building??null),this._viewOpen=!1,this._cameraWall=!1,this.view3d()?.resetView()}get canEdit(){return this.data.canEdit}async loadSample(){try{let t=await ge(this.hass);this.openHome(t.home.id)}catch(t){await rt(this.t("home_failed",{error:String(t?.message??t)}),{ok:this.t("ask_ok")})}}setMode(t,e="push"){t===this._mode||this._tablet&&t!=="view"||(this._mode==="view"&&(this.lastView=this.view3d()?.currentView()??this.lastView),this.tt.stop(),this._editorError=null,e!=="none"&&yt(this.pageNow(t),e==="push"),this._viewOpen=!1,this.setStylesOpen(!1),this._roomsOpen=!1,this._findOpen=!1,t==="view"&&this.data.flush(),t==="settings"&&(this.settingsFrom=this._mode),t!=="extensions"&&(this._extFocus=null),this._mode=t)}settingsLink(t,e){return`#settings${t?`/${t}${e?`/${encodeURIComponent(e)}`:""}`:""}`}pageNow(t=this._mode){return t==="view"?"":t==="settings"?this.settingsLink(this._settingsAt.section,this._settingsAt.id):`#${t}`}showPage=t=>{let e=Ai(t);e==="settings"&&(this._settingsAt=ie(t)??{section:null,id:null},!this._settingsAt.section&&!this._settingsAt.id&&this.settingsKey++),this.setMode(e,"none")};navRelease=null;settingsKey=0;openSettings(t=null,e=null){this._tablet||(this._settingsAt={section:t,id:e},this._mode==="settings"?yt(this.pageNow()):this.setMode("settings"))}onOpenSettings=t=>{let e=t.detail??{};t.stopPropagation(),t.preventDefault(),this.openSettings(e.section??null,e.id??null)};onOpenExtensions=t=>{t.stopPropagation(),t.preventDefault(),this.canEdit&&this.setMode("extensions")};addAsked=null;openAddLink(){let t=this.addAsked;if(this.addAsked=null,!this._tablet){if(!this.canEdit)return void Y().then(()=>rt(this.t("add_editors_only"),{ok:this.t("ask_ok")}),()=>{});this._addLink=t,this.setMode("extensions")}}onHash=()=>{(this.addAsked=te()??this.addAsked)&&this.requestUpdate(),di()};settingsAction(t){let{action:e}=t.detail;if(e==="extensions")this._extFocus=t.detail.focus??bi(t.detail.id),this.setMode("extensions");else if(e==="editor")this.setMode("editor");else if(e==="kerb")this.openBinKerb();else if(e==="mic_probe")Nt().then(()=>this._micProbe=!0).catch(()=>{});else if(e==="locate"&&this.hass&&this.data.building){let i=this.data.building;kt().then(o=>o.openLocateSetup(this.hass,i,()=>this.hass,r=>{let n=this.data.building;n&&this.editPlan({...n,settings:{...n.settings,person_look:r==="figure"?null:r}})}))}}openBinKerb(){let t=this.data.building?.floors.flatMap(e=>e.furniture).find(e=>e.type==="waste_bin");this.setMode("editor"),t&&D().then(async()=>{this._editorReady=!0,await this.updateComplete;let e=this.renderRoot.querySelector("fp3d-editor");await e?.updateComplete,e?.goToFurniture(t.id)},()=>{})}onPlanChange(t){t.preventDefault(),this.updatePlan(t.detail.change)}updatePlan(t){let e=this.data.building;if(!e)return;let i=structuredClone(e);t(i),this.undoHistory.record(e,i,this.data.homeId),this.data.update(t),this.data.building&&this.undoHistory.track(this.data.building)}onRoomTap(t){let{floorId:e,roomId:i}=t.detail;if((this.data.building?.floors.length??0)>1&&e&&this._floorId!==e){this._floorId=e,this._roomId=null;return}if(i){if(i===this._roomId&&this._shutRoom===i){this._shutRoom=null;return}this._roomId=i===this._roomId?null:i}}get phoneOn(){return(this._phone||this.nowLinked)&&!this._tablet&&this.pageBehind==="view"}get pageBehind(){return this._mode!=="settings"||this._tablet?this._mode:this.settingsFrom==="settings"?"view":this.settingsFrom}followLink(){let t=this.link,e=this.data.building;if(this.linkFollowed||!t||!e||this._mode!=="view"||!this.view3d())return;this.linkFollowed=!0;let i=t.room?me(e.floors.map(r=>({id:r.id,rooms:H(r)})),t.room):null;i&&(this._floorId=i.floorId,this._roomId=i.roomId,this._shutRoom=null);let o=t.show;o&&setTimeout(()=>this.view3d()?.showNow({entity:o}),1200)}phoneShell(){return this.renderRoot?.querySelector("fp3d-phone-shell")??null}setPhone(t){this._phone=t,this._phoneAsk=!1,this._nowMode="bar",t||(this.nowLinked=!1),m.set("phone_view",t?"1":"0")}phoneExtras(t){return[{id:"view",icon:"\u25D0",label:this.t("view_btn")},...this._cards.total&&!this._plan2d?[{id:"cards",icon:"\u25A4",label:this.t("cards_btn")}]:[],...this.hasCameras(t)?[{id:"cameras",icon:"\u{1F4F7}",label:this.t("cameras_short")}]:[],{id:"tt",icon:"\u23EA",label:this.t("tt_chip")},...this.canShare(t)?[{id:"share",icon:"\u{1F4E4}",label:this.t("share_btn")}]:[],{id:"settings",icon:"\u2699",label:this.t("settings")},{id:"menu",icon:"\u2630",label:"Home Assistant"},{id:"off",icon:"\u{1F4F1}",label:this.t("nav_off")}]}phoneMore(t){t==="view"?(k(G),this.setViewOpen(!0)):t==="cards"?this.view3d()?.toggleCardsMenu():t==="cameras"?this._cameraWall=!0:t==="tt"?this.toggleTimeTravel():t==="share"?this.openShare():t==="settings"?this.openSettings():t==="menu"?this.dispatchEvent(new CustomEvent("hass-toggle-menu",{bubbles:!0,composed:!0})):t==="off"&&this.setPhone(!1)}canShare(t){return!this._tablet&&!this._plan2d&&!this.tt.session&&t.floors.some(e=>e.rooms.length>0)}sharing=!1;async openShare(){let t=this.view3d();if(!(!t||this.sharing)){this.sharing=!0,this.setViewOpen(!1);try{await(await Ee(import("./home-3d-open-share-W7VIEJ6D.js"))).openShare(t,(e,i)=>this.t(e,i))}catch(e){await rt(this.t("share_failed",{error:String(e?.message??e)}),{ok:this.t("ask_ok")})}finally{this.sharing=!1}}}get roomPanelShown(){return!!this._roomId&&this._shutRoom!==this._roomId}setPlan2d(t){this._plan2d=t,m.set("plan2d",t?"1":"0")}onViewChange(t){let e=this._theme;this.readPrefs(),t.detail?.id==="theme"&&e!==this._theme&&Ht(Ri(e,this._theme,(i,o)=>this.t(i,o)))}setViewOpen(t,e=!1){this._viewOpen=t,!t&&e&&this.updateComplete.then(()=>this.renderRoot?.querySelector(".fp3d-view-btn")?.focus())}setStylesOpen(t){t!==this._stylesOpen&&(this._stylesOpen=t,t||this.renderRoot?.querySelector("fp3d-view3d")?.previewStyle?.(null))}hasCameras(t){return t.floors.some(e=>e.placements.some(i=>st(i.entity_id)==="camera"))}viewContext(t){return{floors:t.floors.length,floorOpen:!!this._floorId,roof:t.settings.roof.type!=="none",plan2d:this._plan2d,kiosk:this._tablet,vacuums:!!t.settings.vacuum_maps?.length,admin:Pt(this.hass)}}editPlan(t,e=null){let i=this.data.building;i&&this.undoHistory.record(i,t,this.data.homeId,e),this.data.edit(t)}editFurniture(t,e,i=null){let o=this.data.building;if(!o)return;let r=structuredClone(o);for(let n of r.floors){let a=n.furniture.find(d=>d.id===t);a&&e(a,n)}this.editPlan(r,i)}editDevice(t,e,i=null){let o=this.data.building;if(!o)return;let r=structuredClone(o);for(let n of r.floors){let a=n.placements.find(d=>d.entity_id===t);a&&e(a,n)}this.editPlan(r,i)}moveDevice(t){let{id:e,x:i,z:o}=t.detail;this.editDevice(e,(r,n)=>{let[a,d]=Kt(n,r.x,r.z,i,o);Object.assign(r,{x:a,z:d})},`move:${e}`)}turnStep(){return st(this._selDevice??"")==="camera"?15:45}turnDevice(t){this._selDevice&&this.editDevice(this._selDevice,e=>e.rotation=(((e.rotation??0)+t)%360+360)%360)}deleteDevice(){let t=this._selDevice,e=this.data.building;if(!t||!e)return;let i=structuredClone(e);for(let o of i.floors)o.placements=o.placements.filter(r=>r.entity_id!==t);this.editPlan(i),this._selDevice=null}renderDeviceFields(t){let i=this.data.building?.floors.find(g=>g.placements.some(_=>_.entity_id===t)),o=i?.placements.find(g=>g.entity_id===t);if(!i||!o)return u;let r=st(t),n=r==="light",a=r==="camera",d=o.mount==="ceiling",h=r?ye(r,i.height,n||a?o.mount??(a?"wall":"ceiling"):null):1,c=xt(this.hass,this.data.building?.settings.units),p=c==="imperial",v=g=>p?Gt(g):String(Math.round(g*100)/100),E=g=>p?Yt(g,"imperial"):parseFloat(g.replace(",",".")),$=(g,_,I,x,M,S,C=!1)=>l`<label class="fp3d-size" title=${C?J(g,c):g}
        >${C?J(g,c):g}
        <input
          type=${C&&p?"text":"number"}
          inputmode="decimal"
          step=${I}
          min=${x}
          max=${M}
          .value=${C?v(_):String(Math.round(_*100)/100)}
          @change=${N=>{let f=C?E(N.target.value):parseFloat(N.target.value.replace(",","."));f!==null&&Number.isFinite(f)&&S(Math.min(M,Math.max(x,f)))}}
        />
      </label>`;return l`${n?l`<select class="fp3d-size-select" title=${this.t("lamp_mount")} @change=${g=>this.editDevice(t,_=>Object.assign(_,{mount:g.target.value,y:null}))}>
            ${["ceiling","floor","table","wall"].map(g=>l`<option value=${g} ?selected=${g===(o.mount??"ceiling")}>${this.t(`lamp_${g}`)}</option>`)}
          </select>`:u}
      ${a?l`<select class="fp3d-size-select" title=${this.t("camera_mount")} @change=${g=>this.editDevice(t,_=>Object.assign(_,{mount:g.target.value,y:null}))}>
              <option value="wall" ?selected=${!d}>${this.t("camera_mount_wall")}</option>
              <option value="ceiling" ?selected=${d}>${this.t("camera_mount_ceiling")}</option>
            </select>
            ${$(this.t("camera_fov_short"),o.fov??(d?360:90),5,10,360,g=>this.editDevice(t,_=>_.fov=g))}
            ${$(this.t("camera_reach_short"),o.reach??(d?3:4.5),.5,.5,50,g=>this.editDevice(t,_=>_.reach=g),!0)}
            ${$(this.t("camera_tilt_short"),o.tilt??(d?65:20),5,0,90,g=>this.editDevice(t,_=>_.tilt=g))}`:u}
      <label class="fp3d-size" title=${J(this.t("marker_height"),c)}
        >${this.t("size_short_h")}
        <input
          type=${p?"text":"number"}
          inputmode="decimal"
          step="0.05"
          min="0"
          .value=${v(o.y??h)}
          @change=${g=>{let _=E(g.target.value);_!==null&&Number.isFinite(_)&&_>=0&&this.editDevice(t,I=>I.y=Math.round(_*1e3)/1e3)}}
        />
      </label>
      ${o.y!==null?l`<button class="fp3d-chip" @click=${()=>this.editDevice(t,g=>g.y=null)}>${this.t("height_auto")}</button>`:u}`}furnitureName(t){let e=this.data.building?.floors.flatMap(i=>i.furniture).find(i=>i.id===t);return e?ii(this.hass,e.type):""}moveFurniture(t){let{id:e,x:i,z:o}=t.detail,r=this.data.building?.settings.wall_interior??.12;this.editFurniture(e,(n,a)=>{let[d,h]=Kt(a,n.x,n.z,i,o);Object.assign(n,{x:d,z:h});let c=ai(a,n,r);c&&Object.assign(n,c)},`move:${e}`)}renderSizeFields(t){let e=this.data.building?.floors.flatMap(d=>d.furniture).find(d=>d.id===t);if(!e)return u;let i=xt(this.hass,this.data.building?.settings.units)==="imperial",o=d=>i?Gt(d):String(Math.round(d*100)/100),r=d=>i?Yt(d,"imperial"):parseFloat(d.replace(",",".")),n=(d,h)=>l`<label class="fp3d-size" title=${this.t(`size_${d}`)}
      >${h}
      <input
        type=${i?"text":"number"}
        inputmode="decimal"
        step="0.05"
        min="0.05"
        .value=${o(e[d])}
        @change=${c=>{let p=r(c.target.value)??NaN;Number.isFinite(p)&&p>0&&this.editFurniture(t,v=>v[d]=Math.round(p*1e3)/1e3)}}
    /></label>`,a=this.data.building?.floors.find(d=>d.furniture.some(h=>h.id===t));return l`${n("w",this.t("size_short_w"))}${n("d",this.t("size_short_d"))}${n("h",this.t("size_short_h"))}
    ${a&&be(e)?l`<label class="fp3d-size" title=${J(this.t("mount_height"),xt(this.hass,this.data.building?.settings.units))}
            >↕
            <input
              type=${i?"text":"number"}
              inputmode="decimal"
              step="0.05"
              min="0"
              .value=${o(e.mount_y??ve(a,e))}
              @change=${d=>{let h=r(d.target.value)??NaN;Number.isFinite(h)&&h>=0&&this.editFurniture(t,c=>c.mount_y=Math.round(h*1e3)/1e3)}}
          /></label>
          ${e.mount_y!=null?l`<button class="fp3d-chip" @click=${()=>this.editFurniture(t,d=>d.mount_y=null)}>${this.t("height_auto")}</button>`:u}`:u}`}turnFurniture(t){this._selFurniture&&this.editFurniture(this._selFurniture,e=>e.rotation=((e.rotation+t)%360+360)%360)}deleteFurniture(){let t=this._selFurniture,e=this.data.building;if(!t||!e)return;let i=structuredClone(e);for(let o of i.floors)o.furniture=o.furniture.filter(r=>r.id!==t);this.editPlan(i),this._selFurniture=null}view3d(){return $t(this.renderRoot)}toggleTimeTravel(t=null){if(this.tt.active){this.tt.stop();return}let e=this.view3d(),i=this.data.building;!e||!i||!this.hass||(this._furnish=!1,this._cameraWall=!1,this.tt.start({live:this.hass,building:i,spec:e.historyEntities(),quality:this._quality,at:t,t:(o,r)=>T(this.hass,o,r)}))}announcedView=null;announceView(){let t=this.data.building;if(!t)return;let e={home:this.data.homeId,floor:this._floorId},i=Mi(this.announcedView,e);this.announcedView=e,i==="home"?Ht(this.t("announce_home",{name:this.data.homeName??"Home 3D"})):i==="floor"&&Ht(e.floor?this.t("announce_floor",{name:t.floors.find(o=>o.id===e.floor)?.name??""}):this.t("all_floors"))}backLayers=new hi("panel");syncBack(t){let e=[],i=(n,...a)=>t.has(n)&&e.push(a);i("_viewOpen","view",this._viewOpen&&this._mode==="view",()=>this.setViewOpen(!1,!0),()=>this.setViewOpen(!0)),i("_roomsOpen","rooms",this._roomsOpen,()=>this._roomsOpen=!1,()=>this._roomsOpen=!0),i("_findOpen","find",this._findOpen,()=>this._findOpen=!1,()=>this._findOpen=!0),i("_cameraWall","cameras",this._cameraWall&&this._mode==="view",()=>this._cameraWall=!1,()=>this._cameraWall=!0),i("_micProbe","mic",this._micProbe,()=>(this._micProbe=!1,qt()));let o=this._floorId,r=this._roomId;i("_floorId","floor",!!o&&(this.data.building?.floors.length??0)>1,()=>(this._roomId=null,this._floorId=null),o?()=>this._floorId=o:void 0),i("_roomId","room",!!r,()=>this._roomId=null,r?()=>this._roomId=r:void 0),this.backLayers.syncAll(e)}updated(t){if(this.mirror)return this.setAttribute("lang",j(this.hass));this.announceView(),this.syncBack(t),(t.has("_floorId")||t.has("_roomId"))&&(this.navScroll=!0),this.navFrame||(this.navFrame=requestAnimationFrame(()=>{if(this.navFrame=0,this.navScroll){this.navScroll=!1;let r=this.renderRoot.querySelector(".fp3d-floors [aria-pressed='true']"),n=r?.parentElement;r&&n&&n.scrollWidth>n.clientWidth&&r.scrollIntoView?.({block:"nearest",inline:"nearest"})}this.markNavEdges()}));let e=j(this.hass);this.getAttribute("lang")!==e&&this.setAttribute("lang",e);let i=ft(this._theme,this.hass,this.data.building?.settings);if(this.toggleAttribute("light",at(i)),this.toggleAttribute("contrast",lt(i)),!this.locateLab&&this.hass?.user?.is_admin&&this.data.building&&Te()&&(this.locateLab=yi(()=>({hass:this.hass,building:this.data.building}))),this.followLink(),this.ttLinked||!this.data.building||this._mode!=="view"||!this.view3d())return;this.ttLinked=!0;let o=new URLSearchParams(location.search).get("tt");o!==null&&this.toggleTimeTravel(o)}back(){this.view3d()?.endWalk()||(this._roomId?this._roomId=null:this._floorId&&(this.data.building?.floors.length??0)>1?this._floorId=null:this.view3d()?.resetView())}onKey=t=>{if(!(t.key!=="Escape"||this._mode!=="view"))if(this._stylesOpen)this.setStylesOpen(!1);else if(this._viewOpen)this.setViewOpen(!1,!0);else{if(this.phoneOn&&this.phoneShell()?.close())return;this.tt.active?this.tt.stop():this.back()}};connectedCallback(){if(super.connectedCallback(),(!this._plan2d||this.mirror)&&wt(),this.mirror)return k(ei);typeof requestIdleCallback=="function"&&requestIdleCallback(()=>[0,1,2].forEach(e=>He(this.hass,.5,e)),{timeout:2e3}),Y().then(()=>this.requestUpdate(),e=>console.error("Home 3D: the 3D view failed to load",e)),window.addEventListener("keydown",this.onKey),this.addAsked=te();let t=ee(location.hash);t&&this.showPage(t),this.navRelease=li(this.pageNow(),ee,this.showPage),window.addEventListener("hashchange",this.onHash),window.addEventListener("location-changed",this.onHash),this.addEventListener("open-settings",this.onOpenSettings),this.addEventListener("open-extensions",this.onOpenExtensions)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("keydown",this.onKey),window.removeEventListener("hashchange",this.onHash),window.removeEventListener("location-changed",this.onHash),this.removeEventListener("open-settings",this.onOpenSettings),this.removeEventListener("open-extensions",this.onOpenExtensions),this.listenTouches(!1),this.backLayers.closeAll(),this.navRelease?.(),this.navRelease=null,this.tt.stop(),this.locateLab?.(),this.locateLab=null}render(){if(this.hass&&!P(this.hass.language))return u;if(this.mirror)return l`<fp3d-mirror-page .hass=${this.rawHass} .pairId=${this.mirror} .quality=${this._quality}></fp3d-mirror-page>`;let t=this.data.building;this.canEdit&&this.hass&&k(Qe);let e=this.noticeList(this._clean&&this._mode==="view");return this.noticeKey=e.map(i=>i.key).join("|"),l`
      <div class="fp3d-app ${this._clean&&this._mode==="view"?"fp3d-clean":""}" style=${this.accentStyle()}>
        ${this._micProbe&&this.hass?l`<fp3d-mic-probe .hass=${this.rawHass} .building=${t} @close=${()=>(this._micProbe=!1,qt())}></fp3d-mic-probe>`:u}
        ${(this._clean||this.phoneOn)&&this._mode==="view"?u:this._tablet?this.renderTabletHeader():this.renderHeader(e.length)}
        ${this.renderNotices(e)}
        ${this.data.error&&!t?l`<p class="fp3d-message">${this.t("load_error")}: ${this.data.error}</p>`:u}
        ${!t&&!this.data.error?l`<p class="fp3d-message">${this.t("loading")}</p>`:u}
        ${t?this.pageBehind==="editor"&&this.canEdit?this.renderEditor(t):this.pageBehind==="extensions"&&this.canEdit?this.renderExtensions():this.renderView(t):u}
        ${t&&this._mode==="settings"&&!this._tablet?this.renderSettings(t):u}
      </div>
    `}renderTabletHeader(){return l`<header class="fp3d-header fp3d-tablet-head"><h1>${this.data.homeName||"Home 3D"}</h1></header>`}shownAccent(){return mt(this._theme,this._accent,this.hass,t=>getComputedStyle(this).getPropertyValue(t))}accentStyle(){return gt(this.shownAccent())}renderHeader(t){let e=(i,o,r,n,a,d)=>l`<button class="fp3d-tab ${o}" aria-current=${this._mode===i?"page":u} aria-label=${n} title=${a===null?n:u} @click=${d}>
        ${R(r)}<span class="fp3d-tab-word">${n}</span>${a?l`<span class="fp3d-tab-short" aria-hidden="true">${a}</span>`:u}
      </button>`;return l`<header class="fp3d-header">
      <ha-menu-button .hass=${this.rawHass} .narrow=${this.narrow}></ha-menu-button>
      <h1>Home 3D</h1>
      ${this.canEdit&&this.hass?l`<fp3d-home-switcher
            .hass=${this.rawHass}
            .home=${this.data.homeId}
            @home-settings=${()=>this.openSettings("homes","homes")}
            @home-open=${i=>this.openHome(i.detail.home??void 0)}
          ></fp3d-home-switcher>`:u}
      <nav class="fp3d-tabs" aria-label=${this.t("modes")}>
        ${e("view","fp3d-tab-view","cube",this.t("view"),"",()=>this.setMode("view"))}
        ${this.canEdit?l`${e("editor","fp3d-tab-editor","pencil",this.t("editor"),this.t("editor_short"),()=>this.setMode("editor"))}
            ${e("extensions","fp3d-tab-ext","puzzle",this.t("ext_tab"),null,()=>this.setMode("extensions"))}`:u}
        ${e("settings","fp3d-tab-settings","gear",this.t("settings"),null,()=>this.openSettings())}
      </nav>
      <span class="fp3d-grow"></span>
      ${this.renderSaveLine(t)}
    </header>`}renderSaveLine(t){let e=this.data.saveState,i=e==="idle"||this._mode==="settings"?"":this.t(e==="saving"?"saving":e==="saved"?"st_saved_home":"save_error"),o=t>0&&this._noticesHidden!==this.noticeKey;return l`<span class="fp3d-save fp3d-save-${i?e:"idle"}" role="status" aria-live="polite">
        ${i?l`<span class="fp3d-save-dot" aria-hidden="true"></span><span class="fp3d-save-text">${i}</span>`:u}
      </span>
      ${t?l`<button
            class="fp3d-note-badge"
            aria-expanded=${o?"true":"false"}
            aria-label=${this.t("notices_badge",{n:t})}
            title=${this.t("notices_badge",{n:t})}
            @click=${()=>this._noticesHidden=o?this.noticeKey:""}
          >
            <span>${t}</span>
          </button>`:u}`}noticeKey="";noticeList(t){let e=this.data,i=[],o=this.renderUpdateNotice();if(o&&i.push({key:`update:${e.updateNotice}`,body:o}),t)return i;e.needsRestart&&e.versionGap!=="frontend"&&i.push({key:"restart",body:l`<div class="fp3d-notice fp3d-notice-warn"><span>${e.backendVersion?this.t("needs_restart",{version:e.backendVersion,frontend:e.frontendVersion}):this.t("needs_restart_old")}</span></div>`});let r=e.planProblem;if(r&&!this._tablet){let n=r.code==="plan_repaired"?this.t("plan_repaired",{parts:(r.dropped??[]).length}):r.code==="plan_too_new"?this.t("plan_too_new"):this.t("plan_invalid",{error:r.message});i.push({key:`plan:${r.code}`,body:l`<div class="fp3d-notice fp3d-notice-${r.code==="plan_repaired"?"warn":"error"}" role="status"><span>${n}</span></div>`})}if(e.saveState==="error"&&e.saveError&&i.push({key:"save",body:l`<div class="fp3d-notice fp3d-notice-error"><span>${this.t("save_failed_detail",{error:e.saveError})}</span></div>`}),e.draft&&this.canEdit&&!this._tablet){let n=Ce(e.draft.savedAt,Re(this.hass)),a=e.draftNewer,d=e.draft.home?a?"draft_found_newer":"draft_found":"draft_found_old";i.push({key:`draft:${e.draft.savedAt}`,body:l`<div class="fp3d-notice">
          <span>${e.conflict?this.t("save_conflict"):this.t(d,{time:n})}</span>
          <button class="fp3d-btn fp3d-primary" @click=${()=>{e.restoreDraft()}}>${this.t(e.conflict?"draft_restore_conflict":a?"draft_restore_newer":"draft_restore")}</button>
          <button class="fp3d-btn" @click=${()=>e.discardDraft()}>${this.t("draft_discard")}</button>
        </div>`})}return i}noticeShownAt=0;noticeShownKey="";renderNotices(t){return!t.length||this._noticesHidden===this.noticeKey?(this.noticeShownKey="",u):(this.noticeShownKey!==this.noticeKey&&(this.noticeShownKey=this.noticeKey,this.noticeShownAt=performance.now()),l`<div class="fp3d-notices" role="region" aria-label=${this.t("notices")} @click=${{handleEvent:e=>this.guardNoticeTap(e),capture:!0}}>
      <div class="fp3d-notices-list">${t.map(e=>e.body)}</div>
      <button class="fp3d-btn fp3d-notices-hide" @click=${()=>this._noticesHidden=this.noticeKey}>${this.t("notices_hide")}</button>
    </div>`)}guardNoticeTap(t){gs(this.noticeShownAt,performance.now())&&(t.stopPropagation(),t.preventDefault())}renderUpdateNotice(){let t=this.data,e=t.updateNotice;if(!e)return null;let i=t.backendVersion!==t.frontendVersion?this.t("needs_reload",{frontend:t.frontendVersion,backend:t.backendVersion??"?"}):this.t("update_ready");return l`<div class="fp3d-notice fp3d-notice-warn fp3d-notice-update" role="status">
      <span>${i}${e==="ready"?u:l` ${this.t(e==="saving"?"update_saving":"update_unsaved")}`}</span>
      <button class="fp3d-btn" ?disabled=${e==="unsaved"} @click=${()=>{t.reloadWhenSaved()}}>${this.t("reload_page")}</button>
    </div>`}editorPending(){return this._editorReady?null:this._editorError?l`<div class="fp3d-empty"><p>${this.t("load_error")}: ${this._editorError}</p></div>`:(D().then(()=>this._editorReady=!0,t=>this._editorError=String(t)),l`<div class="fp3d-empty"><p>${this.t("loading")}</p></div>`)}renderExtensions(){this.data.loadLibrary();let t=this.editorPending();return t||(customElements.get("fp3d-extensions")?l`<fp3d-extensions
      class="fp3d-body"
      .hass=${this.rawHass}
      .canEdit=${this.data.canEdit}
      .packs=${this.data.packs}
      .building=${this.data.building}
      .card=${this._extFocus}
      .addLink=${this._addLink}
      @adder-close=${()=>this._addLink=null}
      @building-edit=${e=>this.editPlan(e.detail)}
      @packs-changed=${()=>{this.data.reloadPacks()}}
    ></fp3d-extensions>`:(_i().then(()=>this.requestUpdate(),e=>console.error("Home 3D: the Extensions page failed to load",e)),l`<div class="fp3d-empty"><p>${this.t("loading")}</p></div>`))}renderSettings(t){return this._settingsReady?gi(this.settingsKey,l`<fp3d-settings-page
      .hass=${this.rawHass}
      .building=${t}
      .canEdit=${this.data.canEdit}
      .packs=${this.data.packs}
      .t=${this.translator}
      .section=${this._settingsAt.section}
      .focusId=${this._settingsAt.id}
      .saveState=${this.data.saveState}
      .homeName=${this.data.homeName??""}
      .homeId=${this.data.homeId}
      .lastView=${this.lastView}
      .loadEditor=${D}
      .backTo=${this.settingsFrom==="settings"?"view":this.settingsFrom}
      .version=${this.versions()}
      @settings-back=${()=>this.setMode(this.settingsFrom==="settings"?"view":this.settingsFrom)}
      @settings-edit=${e=>this.editPlan(e.detail.building,e.detail.key)}
      @device-change=${()=>(this.readPrefs(),this.requestUpdate())}
      @settings-action=${this.settingsAction}
      @home-reload=${()=>{this.data.reopen()}}
      @home-open=${e=>this.openHome(e.detail.home??void 0)}
      @settings-nav=${e=>{this._settingsAt={section:e.detail.section,id:e.detail.id},yt(this.pageNow())}}
    ></fp3d-settings-page>`):this._settingsError?l`<div class="fp3d-empty fp3d-settings-wait"><p>${this.t("load_error")}: ${this._settingsError}</p></div>`:(vi().then(()=>this._settingsReady=!0,e=>this._settingsError=String(e)),l`<div class="fp3d-empty fp3d-settings-wait"><p>${this.t("loading")}</p></div>`)}versionsMemo;versions(){let t=String(this.data.frontendVersion),e=this.data.backendVersion??null;return(this.versionsMemo?.frontend!==t||this.versionsMemo.backend!==e)&&(this.versionsMemo={frontend:t,backend:e}),this.versionsMemo}translator=(t,e)=>T(this.hass,t,e);renderEditor(t){this.data.loadLibrary();let e=this.editorPending();return e||l`<fp3d-editor
      class="fp3d-body"
      .hass=${this.rawHass}
      .canEdit=${this.data.canEdit}
      .home=${this.data.homeId}
      .homeName=${this.data.homeName}
      .history=${this.undoHistory}
      .building=${t}
      .narrow=${this.narrow}
      .packs=${this.data.packs}
      .agents=${this.data.speaks(7)}
      @packs-changed=${()=>{this.data.reloadPacks()}}
      @director-here=${()=>this._director=jt()}
      @voice-here=${()=>{this._voiceHere=Wt(),this._screen=Ut()}}
      @mic-probe=${()=>Nt().then(()=>this._micProbe=!0).catch(()=>{})}
      @open-extensions=${()=>this.setMode("extensions")}
      @load-sample=${()=>{this.loadSample()}}
      @home-open=${i=>this.openHome(i.detail.home??void 0)}
      @building-changed=${i=>this.data.edit(i.detail.building)}
    ></fp3d-editor>`}async focusRoomPanel(){await this.updateComplete,await customElements.whenDefined("fp3d-room-panel"),await this.renderRoot.querySelector("fp3d-room-panel")?.focusHeading?.()}navFrame=0;navScroll=!1;markNavEdges=()=>{let t=this.renderRoot?.querySelector(".fp3d-floors");if(!t)return;let e=ae(t.scrollLeft,t.scrollWidth,t.clientWidth);t.toggleAttribute("data-more-start",e.start),t.toggleAttribute("data-more-end",e.end)};onNavWheel=t=>{if(!t.deltaY||t.deltaX)return;let e=t.currentTarget;e.scrollWidth<=e.clientWidth||(e.scrollLeft+=t.deltaY,t.preventDefault())};renderFloorBar(t,e){let i=t.floors.length>1,o=n=>{this._floorId=n,this._roomId=null,this._roomsOpen=!1},r=this._roomId?t.floors.flatMap(n=>H(n)).find(n=>n.id===this._roomId):void 0;return l`<nav class="fp3d-nav" aria-label=${this.t("floors")}>
      ${i?l`<div class="fp3d-seg fp3d-floors" role="group" aria-label=${this.t("floors")} @wheel=${this.onNavWheel} @scroll=${this.markNavEdges}>
            <button aria-pressed=${this._floorId===null} @click=${()=>o(null)}>${this.t("all_floors")}</button>
            ${[...t.floors].reverse().map(n=>l`<button aria-pressed=${n.id===this._floorId} @click=${()=>o(n.id)}>${n.name}</button>`)}
          </div>
          <label class="fp3d-floor-pick ${this._floorId?"fp3d-floor-on":""}">
            <select aria-label=${this.t("floors")} @change=${n=>o(n.target.value||null)}>
              <option value="" ?selected=${this._floorId===null}>${this.t("all_floors")}</option>
              ${[...t.floors].reverse().map(n=>l`<option value=${n.id} ?selected=${n.id===this._floorId}>${n.name}</option>`)}
            </select>
            ${R("down")}
          </label>`:u}
      ${this._tablet?u:l`${i?l`<span class="fp3d-sep"></span>`:u}
            <div class="fp3d-rooms">
              <button
                class="fp3d-chip fp3d-rooms-btn ${r?"fp3d-rooms-on":""}"
                aria-haspopup="dialog"
                aria-expanded=${this._roomsOpen}
                aria-label=${r?this.t("rooms_open",{room:r.name}):this.t("rooms")}
                @pointerenter=${()=>k(vt)}
                @focus=${()=>k(vt)}
                @click=${()=>this._roomsOpen=!this._roomsOpen}
              >
                ${r?.name??this.t("rooms")} ${R("down")}
              </button>
              ${this._roomsOpen?(k(vt),l`<fp3d-rooms-picker
                    .groups=${this.roomGroups(t,e)}
                    .selected=${this._roomId}
                    .t=${this.translator}
                    .editFloor=${e&&this.canEdit?e.id:null}
                    .canHide=${this.canEdit}
                    @room-hide=${n=>this.hideRoom(n.detail.roomId,n.detail.hide)}
                    @room-pick=${n=>{i&&(this._floorId=n.detail.floorId),this._roomId=n.detail.roomId,this._shutRoom=null,this._roomsOpen=!1,this.focusRoomPanel()}}
                    @edit-floor=${n=>this.openInEditor(n.detail.floorId,null)}
                    @picker-close=${n=>this.closeRooms(!!n.detail?.focus)}
                  ></fp3d-rooms-picker>`):u}
            </div>`}
      ${this.renderFindBar(t)}
    </nav>`}renderFindBar(t){let e=this._findOpen,i=()=>{this._findOpen=!1,this.updateComplete.then(()=>this.renderRoot.querySelector(".fp3d-find-toggle")?.focus())};return l`<button
        class="fp3d-chip fp3d-find-toggle ${e?"fp3d-rooms-on":""}"
        title=${this.t("find")}
        aria-label=${this.t("find")}
        aria-expanded=${e}
        @pointerenter=${()=>k(zt)}
        @click=${()=>e?i():this._findOpen=!0}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      </button>
      ${e?(k(zt),l`<fp3d-find
            variant="bar"
            .hass=${this.shownHass}
            .building=${t}
            @find-close=${i}
            @find-pick=${o=>{this._findOpen=!1,this.renderRoot.querySelector("fp3d-view3d")?.goTo(o.detail)}}
          ></fp3d-find>`):u}`}hideRoom(t,e){this.updatePlan(i=>{for(let o of i.floors)for(let r of o.rooms)r.id===t&&(e?r.hide_in_picker=!0:delete r.hide_in_picker)})}roomGroupsMemo=null;roomGroups(t,e){let i=this.roomGroupsMemo;if(i&&i.b===t&&i.floor===e)return i.groups;let r=(e?[e]:[...t.floors].reverse()).map(n=>({id:n.id,name:n.name,rooms:H(n).filter((a,d,h)=>a.name.trim()&&!(a.outdoor&&h.findIndex(c=>c.outdoor&&c.area_id===a.area_id&&c.name===a.name)<d)).map(a=>({id:a.id,name:a.name,hidden:a.hide_in_picker===!0}))})).filter(n=>n.rooms.length);return this.roomGroupsMemo={b:t,floor:e,groups:r},r}closeRooms(t){this._roomsOpen=!1,t&&this.updateComplete.then(()=>this.renderRoot.querySelector(".fp3d-rooms-btn")?.focus())}openInEditor(t,e){!this.canEdit||this._tablet||(this._roomsOpen=!1,this.setMode("editor"),D().then(async()=>{this._editorReady=!0,await this.updateComplete;let i=this.renderRoot.querySelector("fp3d-editor");await i?.updateComplete,i?.goToRoom(t,e)},()=>{}))}renderView(t){if(!t.floors.length||!t.floors.some(a=>a.rooms.length))return l`<div class="fp3d-empty">
        <p>${this.t(this.canEdit?"no_building_admin":"no_building")}</p>
        ${this.canEdit?l`<button class="fp3d-btn fp3d-primary" @click=${()=>this.setMode("editor")}>${this.t("open_editor")}</button>
              <button class="fp3d-btn" @click=${()=>{this.loadSample()}}>${this.t("home_sample")}</button>
              <p class="fp3d-phone-only">${this.t("phone_hint")}</p>`:u}
      </div>`;let e=t.floors.find(a=>a.id===this._floorId),i=this.tt.active,o=this.viewHass(this.rawHass,t);this.shownHass=o;let r=l`<div class="fp3d-seg" role="group" aria-label=${this.t("plan_view")}>
      <button aria-pressed=${!this._plan2d} @click=${()=>this.setPlan2d(!1)}>${this.t("view_3d")}</button>
      <button aria-pressed=${this._plan2d} @click=${()=>this.setPlan2d(!0)}>${this.t("view_2d")}</button>
    </div>`,n=this.phoneOn&&!i;return n&&k(bt),l`
      ${this._clean||n||this._tablet&&t.floors.length<2?u:this.renderFloorBar(t,e)}
      <div class="fp3d-stage-wrap ${n?`fp3d-phone fp3d-now-${this._nowMode}`:""} ${this.roomPanelShown?"fp3d-room-open":""} ${this._controlsRight?"fp3d-side-right":""} ${i?"fp3d-tt":""} ${this._cameraWall&&!i?"fp3d-cams-open":""}">
        <!-- the floor bar picks the floor: the floor pictures beside the 3D view are a second picker, shown when Settings
             › Screen and controls says so (#249, #250; the card keeps its own switch) -->
        <fp3d-view3d
          class="fp3d-body"
          .findInBar=${!(this._clean||n||this._tablet&&t.floors.length<2)}
          .canEdit=${this.data.canEdit&&!this._tablet}
          .noSettings=${this._tablet}
          .home=${this.data.homeId}
          .hass=${o}
          .replay=${this.tt.session?.replay??null}
          .building=${t}
          .packs=${this.data.packs}
          .plan2d=${this._plan2d}
          .floorThumbs=${this._floorPics}
          .floorStack=${this._floorStack}
          .roomLabels=${this._roomNames}
          .hiddenTypes=${this._hidden}
          .furnitureOn=${this._furnitureOn}
          .pulse=${this._pulse}
          .controlsRight=${this._controlsRight}
          .keepView=${this._keepView}
          .angleLock=${this._angleLock}
          .windowSpill=${this._windowSpill}
          .sunHeight=${this._sunHeight}
          .navButtons=${this._navButtons}
          ?trail=${this._trail}
          .cameraWall=${this._cameraWall&&!i}
          @camera-wall-close=${()=>this._cameraWall=!1}
          @camera-wall-open=${()=>this._cameraWall=!0}
          .clean=${this._clean||n}
          .cleanButton=${!n}
          .phoneView=${n}
          @status-change=${()=>n&&setTimeout(()=>this.phoneShell()?.requestUpdate(),0)}
          @clean-toggle=${()=>{this._clean=!this._clean,m.set("clean",this._clean?"1":"0"),this._clean&&(this._roomsOpen=this._findOpen=!1)}}
          .weather=${this._weather}
          .flows=${this._flows}
          .holograms=${this._holos}
          @holos-set=${a=>{this._holos=a.detail,m.set("holos",a.detail?"1":"0")}}
          @cards-info=${a=>{this._cards=a.detail,a.detail.open&&(this._viewOpen=!1)}}
          .doorPins=${this._doorPins}
          .vacuumMaps=${this._vacuumMaps}
          .health=${this._health}
          .healthBattery=${this._healthBattery}
          .healthMinutes=${this._healthMinutes}
          .mesh=${this._mesh&&Pt(this.hass)}
          .alarm=${this._alarm}
          .director=${this._director}
          .voice=${this._voiceHere}
          .screen=${this._screen||null}
          .viewButtons=${!0}
          .viewTools=${!this._tablet}
          .panelOpen=${this.roomPanelShown}
          .floorId=${t.floors.length>1?this._floorId:t.floors[0]?.id??null}
          .roomId=${this._roomId}
          .rooms=${Rt({phone:n,solo:this._solo,roomId:this._roomId})}
          .wallMode=${this._wallMode}
          .explode=${this._explode}
          .keepRoof=${this._keepRoof}
          .markerMode=${this._markers}
          .pinSize=${this._pinSize}
          .heatMode=${this._heat}
          .theme=${this._theme}
          .zoomStyle=${this._zoomStyle||null}
          .zoomLate=${this._zoomLate}
          .zoomScope=${this._zoomScope}
          .clock=${this._clock}
          .clockLook=${this._clockLook}
          .clockWeather=${this._clockWeather}
          .accent=${this.shownAccent()}
          ?furnish=${this._furnish&&!i}
          .selectedFurniture=${this._selFurniture}
          @furniture-select=${a=>this._selFurniture=a.detail.id}
          @furniture-move=${this.moveFurniture}
          @device-select=${a=>this._selDevice=a.detail.id}
          @device-move=${this.moveDevice}
          .quality=${this._quality}
          ?showStats=${this._stats}
          @room-tap=${this.onRoomTap}
          @open-extensions=${()=>this.setMode("extensions")}
          @floor-tap=${a=>{this._floorId=a.detail.floorId,this._roomId=null}}
          @back=${()=>this.back()}
          @plan-change=${this.onPlanChange}
        ></fp3d-view3d>
        ${this.roomPanelShown&&!(n&&this._nowMode==="check")?(k(_t),l`<fp3d-room-panel
              class="fp3d-room-panel"
              ?collapsible=${n}
              @camera-look=${a=>this.view3d()?.lookThrough(a.detail.entity)}
              .hass=${o}
              ?readOnly=${i}
              ?noLook=${this._plan2d}
              ?canEdit=${this.canEdit&&!this._tablet}
              @plan-change=${this.onPlanChange}
              .room=${t.floors.flatMap(a=>H(a)).find(a=>a.id===this._roomId)??null}
              .floor=${t.floors.find(a=>H(a).some(d=>d.id===this._roomId))??null}
              .building=${t}
              .confirmEntities=${ot(this.hass,t.floors,t.settings.roof?.windows)}
              .sheets=${this._roomId?this.view3d()?.roomSheets(this._roomId)??null:null}
              @sheet-open=${a=>this._roomId&&this.view3d()?.openRoomSheet(this._roomId,a.detail.id)}
              @close=${()=>this._shutRoom=this._roomId}
            ></fp3d-room-panel>`):u}
        ${n?l`<fp3d-phone-shell
              .hass=${o}
              .building=${t}
              .view=${()=>this.view3d()}
              .floorId=${this._floorId}
              .roomId=${this._roomId}
              .solo=${this._solo}
              @phone-solo=${a=>Mt(this._solo=a.detail)}
              .extras=${this.phoneExtras(t)}
              .start=${this.nowLinkOpen?"now":void 0}
              @phone-mode=${a=>{this._nowMode=a.detail,this.nowLinkOpen=!1}}
              @phone-room=${a=>{this._floorId=t.floors.length>1||a.detail.roomId?a.detail.floorId:null,this._roomId=a.detail.roomId,this._shutRoom=null}}
              @phone-more=${a=>this.phoneMore(a.detail)}
            ></fp3d-phone-shell>`:u}
        ${this._phoneAsk&&!i&&!this._tablet&&this._mode==="view"?l`<div class="fp3d-now-ask" role="dialog" aria-label=${this.t("st_phone_view")}>
              <span>${this.t("now_try")}</span>
              <button class="fp3d-chip" @click=${()=>this.setPhone(!0)}>${this.t("now_try_yes")}</button>
              <button class="fp3d-chip" @click=${()=>this.setPhone(!1)}>${this.t("now_try_no")}</button>
            </div>`:u}
        ${this.tt.session?l`<fp3d-time-bar .session=${this.tt.session} ?demo=${Q(o)}></fp3d-time-bar>`:u}
        ${Q(o)&&!this.tt.session?l`<div class="fp3d-demo-chip" title=${this.t("demo_hint")}>${this.t("demo_chip")}</div>`:u}
        ${this._clean||n?u:l`<div class="fp3d-overlay">
          ${this._tablet?u:r}
          ${this._tablet?u:l`<button class="fp3d-chip fp3d-plan-toggle" title=${this.t("plan_view")} aria-label=${`${this.t("plan_view")}: ${this.t(this._plan2d?"view_3d":"view_2d")}`} @click=${()=>this.setPlan2d(!this._plan2d)}>
                ${this.t(this._plan2d?"view_3d":"view_2d")}
              </button>`}
          <button
            class="fp3d-chip fp3d-view-btn"
            aria-haspopup="dialog"
            aria-expanded=${this._viewOpen}
            aria-controls="fp3d-view-panel"
            aria-label=${this.t("view_btn")}
            @pointerenter=${()=>k(G)}
            @focus=${()=>k(G)}
            @click=${()=>this.setViewOpen(!this._viewOpen)}
          >
            <span class="fp3d-bar-icon">${R("sliders")}</span><span class="fp3d-bar-word">${this.t("view_btn")}</span> <span class="fp3d-caret" aria-hidden="true">${this._viewOpen?"\u25B4":"\u25BE"}</span>
          </button>
          ${this._cards.total&&!this._plan2d?l`<button class="fp3d-chip fp3d-cards-btn" aria-haspopup="dialog" aria-expanded=${this._cards.open} aria-label=${this._cards.hidden?`${this.t("cards_btn")}: ${this.t("cards_hidden_n",{n:this._cards.hidden})}`:this.t("cards_btn")} title=${this.t("cards_hint")} @click=${()=>(this.setViewOpen(!1),this.view3d()?.toggleCardsMenu())}>
                <span class="fp3d-bar-icon">${R("holo")}</span><span class="fp3d-bar-word">${this.t("cards_btn")}</span>${this._cards.hidden?l` <span class="fp3d-cards-n" aria-hidden="true">${this._cards.total-this._cards.hidden}/${this._cards.total}</span>`:u}
              </button>`:u}
          ${!i&&this.hasCameras(t)?l`<button class="fp3d-chip fp3d-cam-btn" aria-pressed=${this._cameraWall} aria-label=${this.t("cameras_short")} title=${this.t("camera_wall_hint")} @click=${()=>this._cameraWall=!this._cameraWall}>
                <span class="fp3d-bar-icon">${R("camera")}</span><span class="fp3d-bar-word">${this.t("cameras_short")}</span>
              </button>`:u}
          ${this._tablet?u:l`<button class="fp3d-chip fp3d-tt-chip" aria-pressed=${i} title=${this.t("tt_hint")} aria-label=${this.t("tt_chip")} @click=${()=>this.toggleTimeTravel()}>
            ⏪ <span class="fp3d-tt-label">${this.t("tt_chip")}</span>
          </button>`}
          ${this.canShare(t)?l`<button class="fp3d-chip fp3d-share-btn" aria-haspopup="dialog" aria-label=${this.t("share_btn")} title=${this.t("share_hint")} @click=${()=>{this.openShare()}}>
                <span class="fp3d-bar-icon">${R("share")}</span><span class="fp3d-bar-word">${this.t("share_btn")}</span>
              </button>`:u}
          ${this._roomId||this._floorId&&t.floors.length>1?l`<button class="fp3d-chip fp3d-back-btn" aria-label=${this.t("back")} @click=${()=>this.back()}><span class="fp3d-bar-icon">${R("back")}</span><span class="fp3d-bar-word">${this.t("back")}</span></button>`:u}
        </div>`}
        ${this._viewOpen&&!this._clean?(k(G),l`<fp3d-view-panel
              id="fp3d-view-panel"
              .hass=${this.rawHass}
              .context=${this.viewContext(t)}
              @view-change=${this.onViewChange}
              @styles-open=${()=>(this.setViewOpen(!1),this._stylesOpen=!0)}
              @view-close=${a=>this.setViewOpen(!1,!a.detail?.outside)}
              >${this._tablet?r:this.canShare(t)?l`<button class="fp3d-btn fp3d-share-row" aria-haspopup="dialog" @click=${()=>{this.openShare()}}>${R("share")} ${this.t("share_btn")}</button>`:u}</fp3d-view-panel
            >`):u}
        ${this._stylesOpen&&!this._clean&&this._mode==="view"?(k(ti),l`<fp3d-styles-dialog
              .hass=${this.rawHass}
              .styles=${t.settings.styles_custom}
              .canEdit=${this.canEdit}
              .current=${Oe(this._theme,this.hass,t.settings)}
              @view-change=${this.onViewChange}
              @styles-preview=${a=>this.view3d()?.previewStyle?.(a.detail.style)}
              @styles-change=${a=>this.editPlan({...t,settings:{...t.settings,styles_custom:a.detail.styles.length?a.detail.styles:null}},"styles_custom")}
              @styles-close=${()=>this.setStylesOpen(!1)}
            ></fp3d-styles-dialog>`):u}
        ${this._furnish?l`<div class="fp3d-furnish-bar">
              ${this._selFurniture?l`<span>${this.furnitureName(this._selFurniture)}</span>
                    ${this.renderSizeFields(this._selFurniture)}
                    <button class="fp3d-chip" @click=${()=>this.turnFurniture(-45)}>↺ 45°</button>
                    <button class="fp3d-chip" @click=${()=>this.turnFurniture(45)}>↻ 45°</button>
                    <button class="fp3d-chip" title=${this.t("furn_mirror_hint")} @click=${()=>this.editFurniture(this._selFurniture,a=>a.mirror=!a.mirror)}>⇋ ${this.t("furn_mirror")}</button>
                    <button class="fp3d-chip fp3d-danger-chip" @click=${()=>this.deleteFurniture()}>${this.t("delete")}</button>`:this._selDevice?l`<span>${we(this.hass,this._selDevice)}</span>
                      ${this.renderDeviceFields(this._selDevice)}
                      <button class="fp3d-chip" @click=${()=>this.turnDevice(-this.turnStep())}>↺ ${this.turnStep()}°</button>
                      <button class="fp3d-chip" @click=${()=>this.turnDevice(this.turnStep())}>↻ ${this.turnStep()}°</button>
                      <button class="fp3d-chip fp3d-danger-chip" @click=${()=>this.deleteDevice()}>${this.t("delete")}</button>`:l`<span>${this.t("furnish_hint")}</span>`}
              <button class="fp3d-chip fp3d-chip-on" @click=${()=>(this._furnish=!1,this._selFurniture=null,this._selDevice=null)}>${this.t("done")}</button>
            </div>`:u}
      </div>
    `}static styles=[dt,ht,tt`.fp3d-badge{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:#ffb547;color:#1a1204;font-size:0.78em;font-weight:700;line-height:1.5;box-shadow:0 0 10px rgba(255,181,71,0.7);vertical-align:middle;white-space:nowrap;animation:fp3d-badge-in 1.6s ease-out 2}@keyframes fp3d-badge-in{0%{box-shadow:0 0 0 0 rgba(255,181,71,0.9)}100%{box-shadow:0 0 0 10px rgba(255,181,71,0)}}:host{display:block;height:calc(100vh - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px));background:var(--fp3d-bg)}@supports (height:100dvh){:host{height:calc(100dvh - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px))}}.fp3d-app{position:relative;display:flex;flex-direction:column;height:100%;min-height:0}.fp3d-header{display:flex;align-items:center;gap:12px;padding:0 12px 0 4px;height:56px;box-sizing:border-box;border-bottom:1px solid var(--fp3d-line);background:var(--fp3d-chrome-solid);flex:none;min-width:0}.fp3d-tablet-head{padding-left:14px}fp3d-home-switcher{flex:0 1 auto;min-width:0}.fp3d-tabs{display:flex;align-self:stretch;gap:2px;flex:none}.fp3d-tab{font:inherit;display:inline-flex;align-items:center;gap:7px;padding:3px 12px 0;min-width:44px;justify-content:center;border:none;border-bottom:3px solid transparent;background:none;color:var(--fp3d-muted);font-weight:600;white-space:nowrap;cursor:pointer}.fp3d-tab:hover{color:var(--fp3d-text)}.fp3d-tab[aria-current="page"]{color:var(--fp3d-text);border-bottom-color:var(--fp3d-accent)}.fp3d-tab[aria-current="page"] .fp3d-ui-icon{color:var(--fp3d-accent)}.fp3d-tab:focus-visible{outline-offset:-2px}.fp3d-tab-short{display:none}.fp3d-save{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-width:0}.fp3d-save-dot{width:8px;height:8px;border-radius:50%;background:var(--fp3d-ok,#4ade80);flex:none}.fp3d-save-saving .fp3d-save-dot{background:var(--fp3d-muted)}.fp3d-save-error .fp3d-save-dot{background:var(--fp3d-danger)}.fp3d-note-badge{font:inherit;flex:none;display:inline-grid;place-items:center;min-width:32px;height:32px;padding:0;border:none;background:none;cursor:pointer}.fp3d-note-badge span{min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:999px;background:#ffb547;color:#1a1204;font-size:12px;font-weight:800;line-height:22px;text-align:center}ha-menu-button{color:var(--fp3d-text)}h1{font-family:var(--fp3d-title-font);font-weight:700;font-size:19px;letter-spacing:-0.01em;margin:0 4px 0 8px;white-space:nowrap}.fp3d-notices{flex:none;display:flex;align-items:flex-start;gap:8px;padding:6px 12px;border-bottom:1px solid var(--fp3d-line);background:var(--fp3d-chrome-solid)}.fp3d-notices-list{flex:1;min-width:0;display:grid;gap:6px}.fp3d-notices-hide{flex:none}.fp3d-notices .fp3d-notice{flex-wrap:nowrap;padding:0 0 0 10px;border:0;border-left:3px solid var(--fp3d-line);border-radius:0;background:none}.fp3d-notices .fp3d-notice span{min-width:0}.fp3d-notices .fp3d-notice-warn{border-left-color:rgba(255,181,71,0.8)}.fp3d-notices .fp3d-notice-error{border-left-color:rgba(255,107,139,0.8)}.fp3d-notice{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:9px 12px;border-radius:10px;border:1px solid var(--fp3d-line);background:var(--fp3d-chrome-solid);font-size:13.5px}.fp3d-notice span{flex:1;min-width:200px}.fp3d-notice-warn{border-color:rgba(255,181,71,0.6);color:var(--fp3d-warm)}.fp3d-notice-error{border-color:rgba(255,107,139,0.6);color:var(--fp3d-danger);word-break:break-word}.fp3d-chip-on{background:var(--fp3d-primary);color:var(--fp3d-primary-text)}.fp3d-furnish-bar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;max-width:calc(100% - 24px);padding:8px 10px 8px 16px;border-radius:999px;background:var(--fp3d-chrome);box-shadow:var(--fp3d-shadow);font-size:13.5px}.fp3d-size-select{font:inherit;color:var(--fp3d-text);background:var(--fp3d-chrome-solid);border:1px solid var(--fp3d-line);border-radius:999px;padding:4px 10px}.fp3d-size{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--fp3d-muted)}.fp3d-size input{width:58px;padding:5px 6px;border:1px solid rgba(127,127,127,0.35);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:13px}.fp3d-danger-chip{color:var(--fp3d-danger)}.fp3d-grow{flex:1}.fp3d-save{font-size:12.5px;color:var(--fp3d-muted)}@media (max-width:${U(String(ue))}px){.fp3d-header{gap:8px;padding-right:8px}.fp3d-header h1{display:none}.fp3d-tab{padding-left:9px;padding-right:9px}.fp3d-tab .fp3d-ui-icon{display:none}.fp3d-save-text{overflow:hidden;text-overflow:ellipsis}}@media ${U(it)}{.fp3d-header{height:52px;gap:2px;padding:0 4px 0 0}.fp3d-tab{padding-left:8px;padding-right:8px;gap:5px}.fp3d-tab .fp3d-ui-icon{display:inline}.fp3d-tab-view .fp3d-ui-icon,.fp3d-tab-editor .fp3d-ui-icon,.fp3d-tab-editor .fp3d-tab-word,.fp3d-tab-ext:not([aria-current]) .fp3d-tab-word,.fp3d-tab-settings:not([aria-current]) .fp3d-tab-word{display:none}.fp3d-tab-editor .fp3d-tab-short{display:inline}.fp3d-save-text{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.fp3d-notices{padding:6px 8px}}.fp3d-save-error{color:var(--fp3d-danger)}.fp3d-body{flex:1;min-height:0}.fp3d-settings-wait{position:absolute;inset:0;z-index:50;display:grid;place-items:center;background:rgba(2,6,14,0.55)}.fp3d-nav{position:relative;display:flex;align-items:center;gap:8px;padding:6px 12px;min-height:50px;box-sizing:border-box;flex:none;min-width:0;border-bottom:1px solid var(--fp3d-line);background:var(--fp3d-chrome-solid)}.fp3d-floors{flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none;box-shadow:none}@media (hover:hover) and (pointer:fine){.fp3d-floors{scrollbar-width:thin;scrollbar-color:transparent transparent;padding-bottom:3px}.fp3d-floors:hover{scrollbar-color:color-mix(in srgb,var(--fp3d-text) 35%,transparent) transparent}}@media not all and (hover:hover) and (pointer:fine){.fp3d-floors:hover{scrollbar-width:thin}}.fp3d-floors{scroll-padding-inline:28px}.fp3d-floors[data-more-end]{mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent)}.fp3d-floors[data-more-start]{mask-image:linear-gradient(to left,#000 calc(100% - 28px),transparent)}.fp3d-floors[data-more-start][data-more-end]{mask-image:linear-gradient(to right,transparent,#000 28px,#000 calc(100% - 28px),transparent)}.fp3d-floors > button{flex:none}.fp3d-floor-pick{display:none;position:relative;flex:0 1 auto;min-width:0}.fp3d-floor-pick select{appearance:none;width:100%;max-width:14em;min-height:44px;padding:0 34px 0 14px;border:1px solid var(--fp3d-line);border-radius:999px;background:var(--fp3d-chrome);color:var(--fp3d-text);font:inherit;font-weight:500;text-overflow:ellipsis;cursor:pointer}.fp3d-floor-pick option{background:var(--fp3d-chrome-solid);color:var(--fp3d-text)}.fp3d-floor-on select{color:var(--fp3d-accent);border-color:var(--fp3d-accent)}.fp3d-floor-pick svg{position:absolute;right:12px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--fp3d-muted)}.fp3d-rooms{position:relative;flex:none}.fp3d-nav .fp3d-chip{box-shadow:none;border:1px solid var(--fp3d-line)}.fp3d-rooms-btn{display:inline-flex;align-items:center;gap:6px;max-width:14em;overflow:hidden;text-overflow:ellipsis}.fp3d-rooms-on,.fp3d-rooms-btn[aria-expanded="true"]{color:var(--fp3d-accent);border-color:var(--fp3d-accent) !important}.fp3d-find-toggle{flex:none;margin-left:auto;display:inline-grid;place-items:center;min-width:36px}.fp3d-find-toggle[aria-expanded="true"]{border-color:var(--fp3d-accent) !important}.fp3d-sep{flex:none;width:1px;margin:4px 4px;background:var(--fp3d-line)}.fp3d-demo-chip{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:3;padding:2px 10px;border-radius:999px;font-size:11px;letter-spacing:0.04em;color:var(--fp3d-s-text,#e8f4ff);background:var(--fp3d-s-chrome,rgba(10,20,35,0.72));border:1px solid var(--fp3d-s-line,rgba(120,200,255,0.35));pointer-events:auto;cursor:help}.fp3d-stage-wrap{position:relative;flex:1;min-height:0;display:flex;container-type:size;container-name:fp3d}.fp3d-stage-wrap fp3d-view3d{flex:1}.fp3d-room-panel{position:absolute;top:58px;right:14px;bottom:14px;width:min(360px,calc(100% - 28px));display:flex;flex-direction:column;justify-content:flex-start;pointer-events:none;z-index:2}fp3d-view3d{--fp3d-bottom-inset:52px}.fp3d-clean fp3d-view3d{--fp3d-bottom-inset:0px}.fp3d-clean .fp3d-nav{display:none}.fp3d-furnish-bar{bottom:68px}.fp3d-tt > *{--fp3d-tt-h:64px}.fp3d-tt fp3d-view3d{--fp3d-bottom-inset:calc(52px + var(--fp3d-tt-h))}.fp3d-tt .fp3d-overlay{bottom:calc(var(--fp3d-tt-h) + 4px)}.fp3d-tt .fp3d-room-panel{bottom:calc(var(--fp3d-tt-h) + 6px)}.fp3d-phone fp3d-view3d{--fp3d-bottom-inset:calc(72px + env(safe-area-inset-bottom,0px))}.fp3d-phone.fp3d-now-check fp3d-view3d{--fp3d-bottom-inset:calc(190px + env(safe-area-inset-bottom,0px))}.fp3d-phone .fp3d-room-panel{bottom:calc(70px + env(safe-area-inset-bottom,0px));height:auto;max-height:calc(62% - 62px)}.fp3d-now-ask{position:absolute;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:10;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-radius:14px;background:var(--fp3d-chrome-solid);border:1px solid var(--fp3d-line);color:var(--fp3d-text)}.fp3d-now-ask span{flex:1 1 180px}.fp3d-tt-chip[aria-pressed="true"]{background:#ffb020;color:#1a1200}@container fp3d ((max-width:700px) or ((orientation:portrait) and (max-width:1000px))){.fp3d-room-panel{top:auto;left:8px;right:8px;bottom:8px;width:auto;height:var(--fp3d-sheet-h,55%);justify-content:flex-end}.fp3d-room-open .fp3d-overlay,.fp3d-room-open fp3d-view-panel{display:none}.fp3d-room-open fp3d-view3d{--fp3d-bottom-inset:calc(var(--fp3d-sheet-h,55%) + 8px)}.fp3d-tt > *{--fp3d-tt-h:calc(120px + env(safe-area-inset-bottom,0px))}@media (pointer:coarse){.fp3d-tt > *{--fp3d-tt-h:calc(138px + env(safe-area-inset-bottom,0px))}}}.fp3d-side-right .fp3d-overlay{left:12px;right:100px}@container fp3d (max-width:1180px){.fp3d-room-open fp3d-view-panel{left:12px;transform:none}}.fp3d-room-open .fp3d-overlay{right:calc(min(360px,100% - 28px) + 26px)}.fp3d-overlay{position:absolute;right:12px;bottom:12px;left:100px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;align-items:center;pointer-events:none}.fp3d-overlay > *{pointer-events:auto}.fp3d-cam-btn[aria-pressed="true"]{background:var(--fp3d-primary);color:var(--fp3d-primary-text)}.fp3d-cards-n{font-size:0.85em;opacity:0.75;font-variant-numeric:tabular-nums}:is(.fp3d-view-btn,.fp3d-cards-btn)[aria-expanded="true"]{color:var(--fp3d-accent);box-shadow:inset 0 0 0 1px var(--fp3d-accent),var(--fp3d-shadow)}.fp3d-tt fp3d-view-panel{bottom:calc(var(--fp3d-tt-h) + 64px)}.fp3d-caret{font-size:0.8em;opacity:0.7}.fp3d-bar-icon,.fp3d-plan-toggle{display:none}.fp3d-message,.fp3d-empty{padding:32px 20px;color:var(--fp3d-muted);text-align:center}.fp3d-phone-only{display:none}@media (max-width:600px){.fp3d-phone-only{display:block}}.fp3d-empty{display:grid;justify-items:center;gap:12px;margin:auto}.fp3d-share-row{display:none;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px}@media ${U(it)}{.fp3d-header{position:relative}.fp3d-tt-label{display:none}.fp3d-nav{position:relative;padding:4px 8px}.fp3d-nav .fp3d-floors{display:none}.fp3d-floor-pick{display:block}.fp3d-rooms{position:static}fp3d-rooms-picker{left:8px}.fp3d-tab,.fp3d-overlay .fp3d-chip,.fp3d-overlay .fp3d-seg button,fp3d-view-panel .fp3d-seg button,.fp3d-nav .fp3d-chip{min-height:44px}.fp3d-overlay .fp3d-tt-chip{min-width:44px;justify-content:center}.fp3d-tt fp3d-view-panel{bottom:0}.fp3d-cams-open .fp3d-overlay{display:none}.fp3d-overlay{left:108px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));flex-wrap:nowrap;justify-content:flex-start;gap:6px}.fp3d-side-right .fp3d-overlay{left:8px;right:108px;justify-content:flex-end}.fp3d-overlay > .fp3d-seg{display:none}.fp3d-overlay:is(:has(.fp3d-cam-btn),:has(.fp3d-back-btn)) .fp3d-share-btn{display:none}.fp3d-share-row{display:flex}.fp3d-overlay .fp3d-chip{flex:none;display:inline-grid;place-items:center;width:44px;min-width:44px;height:44px;padding:0;border-radius:14px}.fp3d-overlay .fp3d-bar-icon{display:contents}.fp3d-overlay:has(.fp3d-cam-btn):has(.fp3d-back-btn) .fp3d-cards-btn{display:none}.fp3d-overlay :is(.fp3d-bar-word,.fp3d-caret,.fp3d-cards-n){display:none}.fp3d-overlay .fp3d-bar-icon svg{width:22px;height:22px}fp3d-view3d{--fp3d-dock-left:8px;--fp3d-dock-bottom:calc(8px + env(safe-area-inset-bottom,0px));--fp3d-dock-menu:calc(60px + env(safe-area-inset-bottom,0px))}.fp3d-tt fp3d-view3d{--fp3d-dock-left:-42px;--fp3d-dock-bottom:calc(var(--fp3d-tt-h) + 4px);--fp3d-dock-menu:calc(var(--fp3d-tt-h) + 56px)}.fp3d-tt .fp3d-overlay{left:58px}.fp3d-side-right.fp3d-tt .fp3d-overlay{left:8px;right:58px}.fp3d-room-open fp3d-view3d{--fp3d-dock-bottom:calc(var(--fp3d-sheet-h,55%) + 18px);--fp3d-dock-menu:calc(var(--fp3d-sheet-h,55%) + 70px)}.fp3d-clean fp3d-view3d{--fp3d-dock-left:initial;--fp3d-dock-bottom:initial;--fp3d-dock-menu:initial}}@media (pointer:coarse),${U(it)}{.fp3d-view-btn,.fp3d-rooms-btn,.fp3d-find-toggle,.fp3d-note-badge{min-width:44px}.fp3d-note-badge{height:44px}.fp3d-tab,.fp3d-floors button,.fp3d-overlay .fp3d-chip,.fp3d-overlay .fp3d-seg button,fp3d-view-panel .fp3d-seg button,.fp3d-nav .fp3d-chip{min-height:44px}}`]};Z("home-3d-panel",se);function Pi(s){let t=s.texts.reduce((e,i)=>e+[...i].length*7.6+26,0);return Math.ceil(t+(s.texts.length>1?6+2*(s.texts.length-1):0))}function Oi(s,t){if((n=>n.reduce((a,d,h)=>a+Pi(d)+(h?8:0),0))(s)<=t)return{bar:s.map(n=>n.id),menu:[]};let i=[],o=[],r=44;for(let n of s){let a=Pi(n)+8;n.keep||o.length===0&&r+a<=t?(i.push(n.id),r+=a):o.push(n.id)}return{bar:i,menu:o}}var Fi=L("home-3d-card-editor",()=>"8f224380abb7");function vs(s,t,e){let i=s.get(t);return i?(s.delete(t),e-i.at<=5e3?i:null):null}var Bi=new Map;function Di(s,t,e=Date.now()){Bi.set(JSON.stringify(s),{floor:t.floor,room:t.room,at:e})}function zi(s,t=Date.now()){return vs(Bi,JSON.stringify(s),t)}function Vi(){try{let s=localStorage.getItem("home3d.card_walls");return s==="auto"||s==="cut"?s:null}catch{return null}}var oe=class extends et{static properties={hass:{attribute:!1},_config:{state:!0},_roomId:{state:!0},_shutRoom:{state:!0},_phoneMode:{state:!0},_solo:{state:!0},_floorId:{state:!0},_walls:{state:!0},_heat:{state:!0},_explode:{state:!0},_plan2d:{state:!0},_fullscreen:{state:!0},_pseudoFull:{state:!0},_upright:{state:!0},_vh:{state:!0},_top:{state:!0},_cameraWall:{state:!0},_clean:{state:!0},_night:{state:!0},_orbit:{state:!0},_barW:{state:!0},_barMenu:{state:!0}};rawHass;hassWatch=new pt({entityLists:!1});shownHass;get hass(){let t=this.rawHass;return t&&this.hassWatch.recording?this.hassWatch.wrap(t):t}set hass(t){this.rawHass=t}yaml=null;appliedTemplate="";roomApplied=!1;cleanTimer;barSizer=null;carried=null;idleTimer;nightTimer;data=new nt(this);tt=new z(this);constructor(){super(),this.preview=!1,this._roomId=null,this._shutRoom=null,this._phoneMode="bar",this._solo=Tt(),this._floorId=void 0,this._walls=Vi(),this._heat=null,this._explode=null,this._plan2d=null,this._fullscreen=!1,this._pseudoFull=!1,this._upright=Ft(globalThis.screen),this._vh=window.innerHeight,this._top=null,this._cameraWall=!1,this._clean=!1,this._night=!1,this._orbit=!1,this._barW=0,this._barMenu=!1}touch=()=>{this._orbit&&(this._orbit=!1),this.armIdle(),this.armClean(!0)};armClean(t=!1){clearTimeout(this.cleanTimer);let e=this._config?.controls_hide_after??0;e>0&&(t&&this._clean&&(this._clean=!1),this.cleanTimer=setTimeout(()=>this._clean=!0,e*1e3))}armIdle(){clearTimeout(this.idleTimer);let t=this._config?.idle_return??0;t>0&&(this.idleTimer=setTimeout(()=>this.returnHome(),t*1e3))}view3d(){return $t(this.shadowRoot)}toggleTimeTravel(){if(this.tt.active){this.tt.stop();return}let t=this.view3d(),e=this.data.building;if(!t||!e||!this.hass)return;this._cameraWall=!1;let i=this._config;this.tt.start({live:this.hass,building:e,spec:t.historyEntities(),quality:i?.quality??"auto",speed:i?.time_travel_speed??null,range:i?.time_travel_range??null,t:(o,r)=>T(this.hass,o,r)})}onKey=t=>{t.key==="Escape"&&this.tt.stop(),this.touch()};returnHome(){if(this.tt.session?.playing){this.armIdle();return}this.tt.stop(),this._roomId=this.startRoom,this._floorId=void 0,this._plan2d=null,this.view3d()?.resetView(),this._config?.idle_orbit&&(this._orbit=!0)}openDashboard(t){$e(t)}onFullscreen=()=>{this._fullscreen=!!document.fullscreenElement&&this.shadowRoot?.contains(document.fullscreenElement)===!0,requestAnimationFrame(this.onViewport)};onViewport=()=>{let t=Ft(globalThis.screen);t!==this._upright&&(this._upright=t);let e=Math.round(window.visualViewport?.height??window.innerHeight);if(Math.abs(e-this._vh)>1&&(this._vh=e),this._config?.fill&&!this._fullscreen){let i=Math.round(this.getBoundingClientRect().top+window.scrollY);(this._top===null||Math.abs(i-this._top)>1)&&(this._top=i)}};viewportTimer;connectedCallback(){super.connectedCallback(),!this.hasUpdated&&!this.preview&&this.yaml&&(this.carried=zi(this.yaml)),this._config&&!Ot(this._config,this._plan2d)&&wt(),Y().then(()=>this.requestUpdate(),t=>console.error("Home 3D: the 3D view failed to load",t)),document.addEventListener("fullscreenchange",this.onFullscreen),window.addEventListener("resize",this.onViewport),window.visualViewport?.addEventListener("resize",this.onViewport),globalThis.screen?.orientation?.addEventListener?.("change",this.onViewport),requestAnimationFrame(this.onViewport),this.viewportTimer=setTimeout(this.onViewport,600),this.armIdle(),this.armClean(),this.nightTimer=setInterval(()=>this._night=X(this._config?.night,this.hass),6e4)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("fullscreenchange",this.onFullscreen),window.removeEventListener("resize",this.onViewport),window.visualViewport?.removeEventListener("resize",this.onViewport),globalThis.screen?.orientation?.removeEventListener?.("change",this.onViewport),this.tt.stop(),clearTimeout(this.viewportTimer),clearTimeout(this.cleanTimer),clearTimeout(this.idleTimer),clearInterval(this.nightTimer),this.barSizer?.disconnect(),this.barSizer=null,!this.preview&&this.yaml&&this.hasUpdated&&Di(this.yaml,this.carried??{floor:this._floorId,room:this._roomId})}toggleFullscreen(){if(this._pseudoFull){this._pseudoFull=!1,this._fullscreen=!1,requestAnimationFrame(this.onViewport);return}if(document.fullscreenElement){document.exitFullscreen();return}let t=this.shadowRoot?.querySelector("ha-card"),e=()=>{this._pseudoFull=!0,this._fullscreen=!0,requestAnimationFrame(this.onViewport)};t?.requestFullscreen?t.requestFullscreen().catch(e):e()}static async getConfigElement(){return await Promise.all([Fi(),Ze()]),document.createElement("home-3d-card-editor")}static getStubConfig(){return{type:"custom:home-3d-card"}}setWalls(t){this._walls=t;try{localStorage.setItem("home3d.card_walls",t)}catch{}}setConfig(t){if(t.height!==void 0&&!(t.height>100))throw new Error("height must be a number of pixels above 100");this.yaml=t,this.appliedTemplate=this.templateKey(),this.applyConfig(Dt(t,this.data.building))}templateKey(){let t=Bt(this.data.building,this.yaml?.template);return t?JSON.stringify([t.name,t.config]):""}applyConfig(t){this._config&&((this._config.home||void 0)!==(t.home||void 0)||this._config.room!==t.room||String(this._config.rooms)!==String(t.rooms))&&(this._roomId=null,this.roomApplied=!1),this._config=t,this.data.setHome(t.home||void 0),this._floorId=void 0,this._walls=Vi(),this._heat=null,this._explode=null,this._plan2d=null,this._orbit=!1,this._night=X(t.night,this.hass),this._clean=t.controls_hidden===!0,this.armClean(),this.armIdle()}getCardSize(){return Math.ceil((this._config?.height??420)/50)}getGridOptions(){return{columns:"full",rows:this._config?.fill?12:Math.ceil((this._config?.height??420)/56),min_rows:4}}shouldUpdate(t){let e=t.get("hass"),i=this.rawHass;if(t.size!==1||!t.has("hass")||!e||!i||this.tt.active||this.hassWatch.matters(e,i)||X(this._config?.night,i)!==this._night)return!0;this.takeHass(i);let o=this.shownHass,r=o&&this.viewHass(i,this.data.building);return ut(this.renderRoot,ct["card.ts"],[[e,i],[o,r]]),this.shownHass=r,!1}update(t){this.hassWatch.begin();try{super.update(t)}finally{this.hassWatch.end()}}takeHass(t){this.data.setHass(t),this.tt.session?.setLive(t);let e=X(this._config?.night,t);e!==this._night&&(this._night=e)}viewHass(t,e){let i=It(this.tt.hass(t),e);return this.viewOnly?ki(i):i}get viewOnly(){return this._config?.view_only===!0}followTemplate(){if(!this.yaml?.template)return;let t=this.templateKey();t!==this.appliedTemplate&&(this.appliedTemplate=t,this.applyConfig(Dt(this.yaml,this.data.building)))}willUpdate(t){this.followTemplate(),t.has("_roomId")&&this._shutRoom!==this._roomId&&(this._shutRoom=null),t.has("hass")&&this.rawHass&&(this.takeHass(this.rawHass),P(this.rawHass.language)||K(this.rawHass.language,this.rawHass).then(()=>this.requestUpdate()));let e=this.data.building;if(e!==this.seenBuilding&&(this.seenBuilding=e,e&&this._roomId&&!e.floors.some(i=>H(i).some(o=>o.id===this._roomId))&&(this._roomId=null)),this.carried&&e){this.followTemplate();let{floor:i,room:o}=this.carried;this.carried=null,(i==null||e.floors.some(r=>r.id===i))&&(this._floorId=i),this._roomId=o&&e.floors.some(r=>H(r).some(n=>n.id===o))?o:null,this.roomApplied=!0}}seenBuilding=null;cardStyle(){let t=this._config,e=o=>o&&A(o)!=="theme"?o:null,i={};if(t?.style_entity)for(let o of xe())i[o.id]=[o.name??T(this.hass,`style_${o.id}`)];return{evening:e(t?.theme_evening),night:e(t?.theme_night),entity:t?.style_entity||null,names:i}}updated(){let t=ft(A(this._config?.theme),this.hass,this.data.building?.settings,this.cardStyle());this.toggleAttribute("light",at(t)),this.toggleAttribute("contrast",lt(t));let e=j(this.hass);this.getAttribute("lang")!==e&&this.setAttribute("lang",e);let i=this.renderRoot.querySelector(".fp3d-card-body");i&&!this.barSizer&&typeof ResizeObserver=="function"&&(this.barSizer=new ResizeObserver(([r])=>{let n=Math.round(r?.contentRect.width??0);Math.abs(n-this._barW)>1&&(this._barW=n)}),this.barSizer.observe(i));let o=this.shadowRoot?.querySelector("fp3d-view3d");if(o){let r=this.shadowRoot?.querySelector(".fp3d-card-panel"),n=Je([...this.shadowRoot?.querySelectorAll(".fp3d-card-full")??[]].map(a=>a.offsetLeft),o.clientWidth,r?.offsetLeft??null);o.style.getPropertyValue("--fp3d-walk-right")!==`${n}px`&&o.style.setProperty("--fp3d-walk-right",`${n}px`)}}closeBarMenu=t=>{if(!this._barMenu)return;t.composedPath().some(i=>i.classList?.contains("fp3d-card-menu")||i.classList?.contains("fp3d-card-more"))||(this._barMenu=!1)};get canSwitch(){return!this._config?.floor||this.thumbs}get thumbs(){return this._config?.floor_thumbs??!this._config?.floor}get shownRooms(){return si(this.data.building,this._config?.rooms)}get startRoom(){let t=this.shownRooms;return this._config?.room??(t.length===1?t[0]:null)}roomsPlan(t,e){if(!e.length)return t;let i=e.join(",");return(this.roomsOf?.from!==t||this.roomsOf.key!==i)&&(this.roomsOf={from:t,key:i,to:ni(t,e)}),this.roomsOf.to}roomsOf=null;currentFloor(){let t=this.data.building,e=t&&!this._config?.floor?oi(t,this.shownRooms):[],i=this._floorId===void 0?this._config?.floor??(e.length===1?e[0]:null):this._floorId;return t&&t.floors.length===1?t.floors[0].id:t?.floors.some(o=>o.id===i)?i:null}onPlanChange(t){t.preventDefault(),!this.viewOnly&&(this.preview||this.data.update(t.detail.change))}back(){this._roomId?this._roomId=null:this.canSwitch&&(this._floorId=null)}render(){if(this.hass&&!P(this.hass.language))return u;let t=this.data.building,e=this._config?.height??420,i=this._config,o=this.startRoom;!this.roomApplied&&t&&o&&(this.roomApplied=!0,t.floors.some(f=>H(f).some(W=>W.id===o))&&(this._roomId=o));let r=this.shownRooms,n=Li(this._solo,i?.phone_solo),a=this.currentFloor(),d=!!this._roomId&&i?.room_panel===!1||!this.thumbs&&this.canSwitch&&!this._roomId&&!!a&&(t?.floors.length??0)>1,h=f=>i?.controls===!0||Array.isArray(i?.controls)&&i.controls.includes(f),c=i?.controls===!0?Pe(this.hass?.states):Le.filter(f=>h(f)),p=this._walls??i?.walls??"auto",v=this._heat??i?.heatmap??"none",E=this._explode??i?.explode??!0,$=Ot(i,this._plan2d),g=this._fullscreen?"100%":i?.fill?this._top!==null?`${Math.max(240,this._vh-this._top-2)}px`:"calc(100vh - var(--header-height, 56px) - 2px)":`${e}px`,_=!!t&&!this._clean&&i?.phone!==!0&&(d||(!!i?.controls||!!i?.time_travel)&&!(this._roomId&&this._shutRoom!==this._roomId&&i.room_panel!==!1)),I=this.tt.active,x=this.viewHass(this.rawHass,t);this.shownHass=x;let M=i?.controls_hidden!==void 0||(i?.controls_hide_after??0)>0,S=i?.phone===!0&&!!t&&!I;S&&k(bt);let C=f=>T(this.hass,f),N=mt(A(i?.theme),i?.accent,this.hass,f=>getComputedStyle(this).getPropertyValue(f));return l`<ha-card class="${this._night?"fp3d-night":""} ${this._pseudoFull?"fp3d-pseudo-full":""}" style=${gt(N)} @pointerdown=${f=>(this.closeBarMenu(f),this.touch())} @keydown=${this.onKey} @wheel=${this.touch}>
      <div class="fp3d-card-body ${I?"fp3d-tt":""} ${S?`fp3d-phone fp3d-now-${this._phoneMode}`:""}" style="height:${g}">
        ${t&&t.floors.some(f=>f.rooms.length)?l`<fp3d-view3d
              .hass=${x}
              .viewOnly=${this.viewOnly}
              .canEdit=${this.viewOnly?!1:this.data.canEdit}
              .home=${this.data.homeId}
              .replay=${this.tt.session?.replay??null}
              .building=${t}
              .packs=${this.data.packs}
              .plan2d=${$}
              .floorId=${a}
              .roomId=${this._roomId}
              .rooms=${Rt({phone:S,solo:n,roomId:this._roomId,rooms:r})}
              .wallMode=${p}
              .explode=${E}
              .keepRoof=${i?.roof_fade===!1}
              .hideRoof=${i?.roof===!1||r.length>0}
              .quality=${this._config?.quality??"auto"}
              ?showStats=${this._config?.stats??!1}
              .markerMode=${this._config?.markers??"important"}
              .pinSize=${this._config?.marker_size??"normal"}
              .markerNames=${this._config?.marker_names===!0}
              .central=${this._config?.central!==!1}
              .walkable=${this._config?.walk!==!1}
              .petsOn=${this._config?.pets!==!1}
              .ghostOn=${this._config?.ghost!==!1}
              .buttons=${this._config?.buttons?.map((f,W)=>({id:`card_${W}`,...f}))??null}
              .deviceActions=${this._config?.device_actions??null}
              .heatMode=${v}
              .theme=${A(this._config?.theme)}
              .themeEvening=${A(this._config?.theme_evening)==="theme"?null:this._config?.theme_evening??null}
              .themeNight=${A(this._config?.theme_night)==="theme"?null:this._config?.theme_night??null}
              .styleEntity=${this._config?.style_entity||null}
              .zoomStyle=${this._config?.zoom_style||null}
              .zoomLate=${this._config?.zoom_late??null}
              .zoomScope=${this._config?.zoom_scope??null}
              .clock=${this._config?.clock??null}
              .accent=${N}
              .showEnergy=${this._config?.energy??!0}
              .flows=${this._config?.flows??null}
              .holograms=${this._config?.holograms??null}
              .floorThumbs=${this.thumbs&&!r.length}
              .floorTabs=${i?.floor_tabs??null}
              .roomLabels=${i?.room_names!==!1}
              .roomCard=${!!i?.room||r.length>0}
              .surroundings=${i?.surroundings!==!1}
              .controlsRight=${i?.controls_side==="right"}
              .keepView=${i?.keep_view===!0}
              .angleLock=${i?.angle_lock===!0}
              .floorStack=${i?.floor_stack??"dim"}
              .panelOpen=${!!this._roomId&&this._shutRoom!==this._roomId&&i?.room_panel!==!1}
              .alerts=${i?.alerts!==!1}
              .householdCard=${i?.household_card!==!1}
              .rackCards=${i?.rack_cards!==!1}
              .alertJump=${!!i?.alert_jump}
              .director=${!!i?.director}
              .voice=${!!i?.voice}
              .screen=${i?.screen?.trim()||null}
              .scenes=${i?.scenes!==!1}
              ?trail=${!!i?.motion_trail}
              .cameraWall=${this._cameraWall&&!I}
              @camera-wall-close=${()=>this._cameraWall=!1}
              @camera-wall-open=${()=>this._cameraWall=!0}
              .clean=${this._clean||S}
              .cleanButton=${M&&!S}
              .phoneView=${S}
              @status-change=${()=>S&&setTimeout(()=>this.renderRoot.querySelector("fp3d-phone-shell")?.requestUpdate(),0)}
              @clean-toggle=${()=>{this._clean=!this._clean,this._clean?clearTimeout(this.cleanTimer):this.armClean()}}
              .weather=${i?.weather!==!1}
              .weatherEntityId=${i?.weather_entity??null}
              .dimmed=${this._night}
              .autoOrbit=${this._orbit}
              .startView=${Xe(i,this._upright)}
              .viewButtons=${i?.view_buttons??!1}
              .viewTools=${i?.view_buttons===!0&&!this.viewOnly}
              .startSaved=${i?.start_saved_view?.trim()||null}
              style=${I?`--fp3d-bottom-inset: ${_?"calc(52px + var(--fp3d-tt-h))":"var(--fp3d-tt-h)"}`:_?"--fp3d-bottom-inset: 52px":""}
              @room-tap=${f=>{if(this.canSwitch&&(t?.floors.length??0)>1&&f.detail.floorId&&this.currentFloor()!==f.detail.floorId){this._floorId=f.detail.floorId,this._roomId=null;return}if(f.detail.roomId){if(f.detail.roomId===this._roomId&&this._shutRoom===this._roomId){this._shutRoom=null;return}this._roomId=f.detail.roomId===this._roomId?null:f.detail.roomId}}}
              @floor-tap=${f=>{this._floorId=f.detail.floorId,this._roomId=null}}
              @back=${()=>this.back()}
              @plan-change=${this.onPlanChange}
            ></fp3d-view3d>`:l`<p class="fp3d-card-msg">${this.data.error??(t?T(this.hass,"no_building"):T(this.hass,"loading"))}</p>`}
        ${t&&i?.template&&!Bt(t,i.template)?l`<div class="fp3d-card-tpl-missing" role="status">${T(this.hass,"card_template_missing",{name:i.template})}</div>`:u}
        ${this._roomId&&this._shutRoom!==this._roomId&&t&&this._config?.room_panel!==!1&&!(S&&this._phoneMode==="check")?(k(_t),l`<fp3d-room-panel
              @camera-look=${f=>this.view3d()?.lookThrough(f.detail.entity)}
              class="fp3d-card-panel"
              ?collapsible=${S}
              .hass=${x}
              ?readOnly=${I||this.viewOnly}
              ?viewOnly=${this.viewOnly&&!I}
              ?noLook=${$}
              ?canEdit=${this.data.canEdit&&!this.viewOnly}
              @plan-change=${this.onPlanChange}
              .room=${t.floors.flatMap(f=>H(f)).find(f=>f.id===this._roomId)??null}
              .floor=${t.floors.find(f=>H(f).some(W=>W.id===this._roomId))??null}
              .building=${t}
              .confirmEntities=${ot(this.hass,t.floors,t.settings.roof?.windows)}
              .sheets=${this._roomId?this.view3d()?.roomSheets(this._roomId)??null:null}
              @sheet-open=${f=>this._roomId&&this.view3d()?.openRoomSheet(this._roomId,f.detail.id)}
              @close=${()=>this._shutRoom=this._roomId}
            ></fp3d-room-panel>`):u}
        ${S&&t?l`<fp3d-phone-shell
              .hass=${x}
              .building=${this.roomsPlan(t,r)}
              .view=${()=>this.view3d()}
              .floorId=${a}
              .roomId=${this._roomId}
              .solo=${n}
              @phone-solo=${f=>Mt(this._solo=f.detail)}
              .extras=${[...i?.camera_wall?[{id:"cams",icon:"\u{1F4F7}",label:C("cameras_short"),pressed:this._cameraWall}]:[],...i?.dashboard?[{id:"dash",icon:"\u2302",label:i.dashboard_label||i.dashboard}]:[]]}
              .hide=${i?.phone_hide??[]}
              .start=${i?.phone_start}
              .places=${i?.phone_places}
              @phone-link=${f=>Ye(f.detail)&&this.openDashboard(f.detail)}
              @phone-mode=${f=>this._phoneMode=f.detail}
              @phone-room=${f=>{this.canSwitch&&(this._floorId=t.floors.length>1||f.detail.roomId?f.detail.floorId:null),this._roomId=f.detail.roomId,this._shutRoom=null}}
              @phone-more=${f=>{f.detail==="cams"?this._cameraWall=!this._cameraWall:f.detail==="dash"&&i?.dashboard&&this.openDashboard(i.dashboard)}}
            ></fp3d-phone-shell>`:u}
        ${_&&t?this.renderBar(t,d,$,p,E,a,c,v,C):u}
        ${this.tt.session?l`<fp3d-time-bar .session=${this.tt.session}></fp3d-time-bar>`:u}
        ${""}
        ${i?.fullscreen_button&&(!this._clean||this._fullscreen)&&(!S||this._fullscreen)&&!(this._roomId&&this._shutRoom!==this._roomId&&i.room_panel!==!1)?l`<button class="fp3d-card-full" title=${C(this._fullscreen?"fullscreen_exit":"fullscreen")} aria-label=${C(this._fullscreen?"fullscreen_exit":"fullscreen")} @click=${()=>this.toggleFullscreen()}>
              ${this._fullscreen?"\u2715":R("expand")}
            </button>`:u}
        ${i?.dashboard&&!this._clean&&!S&&!(this._roomId&&this._shutRoom!==this._roomId&&i.room_panel!==!1)?l`<button class="fp3d-card-full fp3d-card-dash ${i.fullscreen_button?"fp3d-card-dash-2":""}" title=${i.dashboard_label||i.dashboard} aria-label=${i.dashboard_label||i.dashboard} @click=${()=>this.openDashboard(i.dashboard)}>
              ${i.dashboard_label?l`<span>${i.dashboard_label}</span>`:"\u2302"}
            </button>`:u}
      </div>
    </ha-card>`}renderBar(t,e,i,o,r,n,a,d,h){let c=this._config,p=this.tt.active,v=x=>c?.controls===!0||Array.isArray(c?.controls)&&c.controls.includes(x),E=x=>x==="none"?"heat_off":`heat_short_${x}`,$=[];if(e&&$.push({id:"back",keep:!0,texts:[h("back")],tpl:l`<button class="fp3d-chip" @click=${()=>this.back()}>${h("back")}</button>`}),c?.time_travel&&$.push({id:"tt",texts:["\u23EA "+h("tt_chip")],tpl:l`<button class="fp3d-chip fp3d-tt-chip" aria-pressed=${p} title=${h("tt_hint")} @click=${()=>this.toggleTimeTravel()}>⏪ ${h("tt_chip")}</button>`}),c?.camera_wall&&$.push({id:"cameras",texts:[h("cameras_short")],tpl:l`<button class="fp3d-chip" aria-pressed=${this._cameraWall} title=${h("camera_wall_hint")} @click=${()=>this._cameraWall=!this._cameraWall}>${h("cameras_short")}</button>`}),v("view")&&$.push({id:"view",texts:[h("view_3d"),h("view_2d")],tpl:l`<div class="fp3d-seg" role="group" aria-label=${h("plan_view")}>
          <button aria-pressed=${!i} @click=${()=>this._plan2d=!1}>${h("view_3d")}</button>
          <button aria-pressed=${i} @click=${()=>this._plan2d=!0}>${h("view_2d")}</button>
        </div>`}),v("walls")&&!i&&$.push({id:"walls",texts:[h("walls_auto"),h("walls_cut")],tpl:l`<div class="fp3d-seg">
          <button aria-pressed=${o==="auto"} @click=${()=>this.setWalls("auto")}>${h("walls_auto")}</button>
          <button aria-pressed=${o==="cut"} @click=${()=>this.setWalls("cut")}>${h("walls_cut")}</button>
        </div>`}),v("floors")&&!i&&t.floors.length>1&&!n&&$.push({id:"floors",texts:[h("floors_apart"),h("floors_stacked")],tpl:l`<div class="fp3d-seg">
          <button aria-pressed=${r} @click=${()=>this._explode=!0}>${h("floors_apart")}</button>
          <button aria-pressed=${!r} @click=${()=>this._explode=!1}>${h("floors_stacked")}</button>
        </div>`}),a.length){let x=["none",...a];$.push({id:"heat",texts:x.map(M=>h(E(M))),tpl:l`<div class="fp3d-seg" role="group" aria-label=${h("heatmap")}>
          ${x.map(M=>l`<button aria-pressed=${d===M} @click=${()=>this._heat=M}>${h(E(M))}</button>`)}
        </div>`})}let g=this._barW?Oi($,this._barW-70):{bar:$.map(x=>x.id),menu:[]},_=x=>$.find(M=>M.id===x).tpl,I=this._barMenu&&g.menu.length>0;return l`<div class="fp3d-card-controls">
      ${g.bar.map(_)}
      ${g.menu.length?l`<button class="fp3d-chip fp3d-card-more" aria-haspopup="true" aria-expanded=${I?"true":"false"} title=${h("more")} aria-label=${h("more")} @click=${()=>this._barMenu=!this._barMenu}>⋯</button>`:u}
      ${I?l`<div class="fp3d-card-menu" role="group" aria-label=${h("more")} @keydown=${x=>x.key==="Escape"&&(this._barMenu=!1)}>${g.menu.map(_)}</div>`:u}
    </div>`}static styles=[dt,ht,tt`.fp3d-card-controls{position:absolute;left:60px;right:10px;bottom:10px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;pointer-events:none}.fp3d-card-controls > *{pointer-events:auto}.fp3d-card-more{min-width:44px;font-size:18px;line-height:1}.fp3d-card-menu{position:absolute;right:0;bottom:calc(100% + 8px);display:grid;justify-items:end;gap:8px;padding:8px;border-radius:14px;background:var(--fp3d-chrome-solid);border:1px solid var(--fp3d-line);box-shadow:var(--fp3d-shadow);max-width:calc(100% - 16px)}.fp3d-card-menu .fp3d-seg{box-shadow:none;flex-wrap:wrap}.fp3d-tt > *{--fp3d-tt-h:64px}.fp3d-tt .fp3d-card-controls{bottom:calc(var(--fp3d-tt-h) + 2px)}.fp3d-tt .fp3d-card-panel{bottom:calc(var(--fp3d-tt-h) + 4px)}.fp3d-phone fp3d-view3d{--fp3d-bottom-inset:calc(72px + env(safe-area-inset-bottom,0px))}.fp3d-phone.fp3d-now-check fp3d-view3d{--fp3d-bottom-inset:calc(190px + env(safe-area-inset-bottom,0px))}.fp3d-phone .fp3d-card-panel{bottom:calc(70px + env(safe-area-inset-bottom,0px));height:auto;max-height:calc(62% - 62px)}.fp3d-tt-chip[aria-pressed="true"]{background:#ffb020;color:#1a1200}.fp3d-card-dash{width:auto;min-width:38px;padding:0 12px;font-size:14px;font-weight:600}.fp3d-card-dash-2{right:56px}fp3d-view3d{--fp3d-walk-right:12px}.fp3d-card-full{position:absolute;right:10px;top:10px;width:38px;height:38px;border:0;border-radius:12px;background:var(--fp3d-chrome);color:var(--fp3d-text);box-shadow:var(--fp3d-shadow);font-size:18px;cursor:pointer}ha-card.fp3d-pseudo-full{position:fixed;inset:0;z-index:9999;height:100vh !important;max-height:none !important;border-radius:0}@supports (height:100dvh){ha-card.fp3d-pseudo-full{height:100dvh !important}}ha-card{overflow:hidden;background:var(--fp3d-bg);height:100%}ha-card:fullscreen{display:flex;flex-direction:column;width:100vw;height:100vh;border-radius:0;border:0}ha-card:fullscreen .fp3d-card-body{flex:1 1 auto;min-height:0}ha-card.fp3d-night .fp3d-card-body{filter:brightness(0.55)}.fp3d-card-body{position:relative;display:flex;height:100%;container-type:size;container-name:fp3d}fp3d-view3d{flex:1}.fp3d-card-tpl-missing{position:absolute;top:10px;left:50%;transform:translateX(-50%);max-width:calc(100% - 40px);padding:6px 12px;border-radius:10px;background:var(--fp3d-chrome-solid,rgba(10,16,30,0.92));border:1px solid rgba(255,170,60,0.6);color:var(--fp3d-text,#fff);font-size:13px;z-index:5}.fp3d-card-msg{margin:auto;color:var(--fp3d-muted);padding:16px;text-align:center}.fp3d-card-panel{position:absolute;top:10px;right:10px;bottom:10px;width:min(340px,calc(100% - 20px));display:flex;flex-direction:column;pointer-events:none;z-index:2}@container fp3d ((max-width:700px) or ((orientation:portrait) and (max-width:1000px))){.fp3d-card-panel{top:auto;left:8px;right:8px;bottom:8px;width:auto;height:var(--fp3d-sheet-h,55%);justify-content:flex-end}.fp3d-tt > *{--fp3d-tt-h:calc(120px + env(safe-area-inset-bottom,0px))}@media (pointer:coarse){.fp3d-tt > *{--fp3d-tt-h:calc(138px + env(safe-area-inset-bottom,0px))}}}`]};if(Z("home-3d-card",oe)){let s=window;s.customCards=s.customCards??[],s.customCards.push({type:"home-3d-card",name:T(void 0,"card_name"),description:T(void 0,"card_description"),preview:!1})}var bs="/api/home_3d/files/",ws=["/api/home_3d/static/","/home_3d_static/"];function Ni(s){let t=new URL(".",s),e=ws.find(i=>t.pathname.endsWith(i));return e&&(t.pathname=`${t.pathname.slice(0,-e.length)}${bs}`),t.href}async function Wi(s,t=(o,r)=>fetch(o,r),e=Date.now(),i=4e3){let o,r=(async()=>{let a=await t(new URL(`build.json?t=${e}`,s).href,{cache:"no-store",credentials:"same-origin"});if(!a.ok)return null;let d=(await a.json())?.build;return typeof d=="string"&&/^[\w-]{1,64}$/.test(d)?d:null})().catch(()=>null),n=new Promise(a=>o=setTimeout(()=>a(null),i));try{return await Promise.race([r,n])}finally{clearTimeout(o)}}var ne="fp3d_chunk_reload",ys=3e4,$s=/dynamically imported module|importing a module script failed|ChunkLoadError|Loading chunk .* failed/i;function xs(s){if(!s||typeof s!="object")return!1;let{name:t,message:e}=s;return t==="ChunkLoadError"||typeof e=="string"&&$s.test(e)}function re(){let s=null;try{s=globalThis.sessionStorage??null}catch{s=null}return{storage:s,reload:()=>globalThis.location?.reload(),later:(t,e)=>{setTimeout(t,e).unref?.()}}}function Ui(s,t={}){if(!xs(s))return!1;let{storage:e,reload:i}={...re(),...t};if(!e)return!1;try{if(e.getItem(ne))return!1;e.setItem(ne,String(Date.now()))}catch{return!1}return i(),!0}function ks(s={}){let{storage:t,later:e}={...re(),...s};e(()=>{try{t?.removeItem(ne)}catch{}},ys)}function Ki(){globalThis[Se]=s=>{Ui(s)},typeof addEventListener=="function"&&(addEventListener("unhandledrejection",s=>{Ui(s.reason)}),ks())}var qi="fp3d_build_reload",Ss=6e4;async function ji(s,t={}){let{storage:e,reload:i}={...re(),...t},o=t.age??globalThis.performance?.now()??0;if(!e||o>Ss||await(t.current??(()=>Wi(Ni(import.meta.url))))().catch(()=>null)!==s)return!1;try{if(e.getItem(qi)===s)return!1;e.setItem(qi,s)}catch{return!1}return i(),!0}le()?(Ki(),mi(),ri()):(console.info(`Home 3D: this page runs another build; build ${Ct} stays out of it`),ji(Ct));
