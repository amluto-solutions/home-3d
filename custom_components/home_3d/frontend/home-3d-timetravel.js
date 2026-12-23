var zt=new Map,lr=new Map,$e=new Map;var Re=0;function ur(n){return lr.get(n)??n}function cr(n){return Array.isArray(n.parts)}function Ae(n){return n.startsWith("pack:")}var fr={meter:"meter",consumer_unit:"meter",energy_monitor:"meter",inverter:"inverter",home_battery:"home_battery",power_station:"home_battery",ev_charger:"wallbox",solar_panel:"solar"},Ee=new Map;function Te(n){let t=Ee.get(n);if(t&&t.v===Re)return t.role;let e=dr(n);return Ee.set(n,{v:Re,role:e}),e}function dr(n){if(n==="meter"||n==="inverter"||n==="home_battery"||n==="wallbox")return n;let t=Ot(n),e=t?.family?fr[t.family]??(/^ev_charger_/.test(t.family)?"wallbox":null):null;return e==="meter"&&(t.tags??[]).some(r=>/^(gas|water)$/i.test(r))?null:e}function Fe(n){if(!Ae(n))return;let t=zt.get(n);return $e.get(n)??(t&&cr(t)?t:void 0)}function Ot(n){if(Ae(n))return $e.get(n)??zt.get(n)??zt.get(ur(n))}var hr={type:"none",pitch:35,overhang:.4},li={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...hr}};var Pe=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);function It(n){return Pe.has(n)||!!Fe(n)?.light}var pr=new Set([...Pe,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);function R(n,t){let e=!1;for(let r=0,o=t.length-1;r<t.length;o=r++){let[i,s]=t[r],[a,l]=t[o];s>n[1]!=l>n[1]&&n[0]<(a-i)*(n[1]-s)/(l-s)+i&&(e=!e)}return e}var gr=(n,t)=>[n[0]-t[0],n[1]-t[1]],br=(n,t)=>[n[0]+t[0],n[1]+t[1]];var yr=n=>Math.hypot(n[0],n[1]),_r=n=>{let t=yr(n)||1;return[n[0]/t,n[1]/t]};function Oe(n,t,e){if(n.wall){let o=e.find(a=>a.id===n.wall);if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return null;let i=_r(gr(o.b,o.a));return{room:{id:n.room_id,name:"",area_id:null,points:[o.a,o.b,br(o.a,[-i[1],i[0]])]},edge:0}}let r=t.find(o=>o.id===n.room_id);return r&&n.edge<r.points.length?{room:r,edge:n.edge}:null}var hi=Math.PI/180;var Ai=Math.PI/180;var Pi=15*6e4;var wr=/^(binary_sensor|schedule|input_boolean|switch)\./;function Mr(n){return/off[\s_-]?peak|night|cheap|low|economy|e7/i.test(n)}function kr(n,t,e){if(wr.test(e))return t?.state==="on";let r=t?.state;if(!r||r==="unavailable"||r==="unknown")return!1;let o=n.cheap_states??[];return o.length?o.some(i=>i.toLowerCase()===r.toLowerCase()):Mr(r)}function Ne(n,t,e){let r=`${e??""}/kWh`,o=i=>{if(typeof i=="number")return Number.isFinite(i)?{value:i,unit:r}:null;let s=i&&i!=="none"?t[i]:void 0,a=Number(s?.state);return s&&s.state!==""&&Number.isFinite(a)?{value:a,unit:String(s.attributes.unit_of_measurement||r)}:null};if(n.price_mode==="split"){let i=n.rate_entity,s=!!i&&i!=="none"&&kr(n,t[i],i);return o(s?n.price_cheap:n.price_peak)}return n.tariff?o(n.tariff):o(n.price_fixed)}function Nt(n,t){return n===null?t:t===null?n:n+t}function Sr(n,t){return(t.systems??[]).map(e=>{let r=e.battery_soc?Number(n.states[e.battery_soc]?.state):NaN,o=e.solar?E(n.states[e.solar]):null;return{id:e.id,name:e.name,inverter:e.inverter??null,grid:e.grid?E(n.states[e.grid],e.grid_invert):null,solar:o===null?null:Math.max(0,o),battery:e.battery?E(n.states[e.battery],e.battery_invert):null,soc:Number.isFinite(r)?r:null}})}function Rr(n){let t=new Map,e=new Set(n.map(r=>r.powerEntity));for(let r of n)r.circuit&&r.circuit!==r.powerEntity&&e.has(r.circuit)&&t.set(r.circuit,(t.get(r.circuit)??0)+r.power);return n.map(r=>Math.max(0,r.power-(t.get(r.powerEntity)??0)))}var ut=n=>n&&n!=="none"?n:null;function Ct(n,t=e=>ut(e.power)){let e={grid:null,gridExport:null,solar:[],battery:[],charge:[],batteries:[],soc:[]};for(let r of n.floors)for(let o of r.furniture){let i=t(o),s=Te(o.type);if(s==="meter")e.grid??=i,e.gridExport??=ut(o.export);else if((s==="inverter"||s==="solar")&&i&&!e.solar.includes(i))e.solar.push(i);else if(s==="home_battery"){i&&!e.battery.includes(i)&&e.battery.push(i);let a=ut(o.charge);a&&!e.charge.includes(a)&&e.charge.push(a),(i||a)&&e.batteries.push({power:i,charge:a});let l=ut(o.soc);l&&!e.soc.includes(l)&&e.soc.push(l)}}return e}function E(n,t=!1){if(!n)return null;let e=Number(n.state);if(!Number.isFinite(e))return null;let r=e*Er(n.attributes.unit_of_measurement);return t?-r:r}function Er(n){switch(typeof n=="string"?n.trim():""){case"mW":return .001;case"kW":return 1e3;case"MW":return 1e6;case"GW":return 1e9;case"TW":return 1e12;default:return 1}}function $r(n,t,e,r){let o=(t.settings.roof.strings??[]).filter(i=>(e===void 0||i.inverter===e)&&!(i.inverter&&r?.has(i.inverter))&&i.entity&&i.entity!=="none").map(i=>E(n.states[i.entity])).filter(i=>i!==null);return o.length?o.reduce((i,s)=>i+Math.max(0,s),0):null}function Ar(n,t){return t===null?n:n===null||Math.max(0,n)<5&&t>50?t:n}function Ce(n,t,e,r=Ct(t)){let o=t.energy,i=o.grid??r.grid,s=i?E(n.states[i],o.grid_invert):null;if(!o.grid&&r.gridExport){let y=Math.max(0,E(n.states[r.gridExport])??0);(s!==null||!i||y>0)&&(s=Math.max(0,s??0)-y)}let a=o.solar?E(n.states[o.solar]):null;if(!o.solar&&r.solar.length){let y=r.solar.map(g=>E(n.states[g])).filter(g=>g!==null);a=y.length?y.reduce((g,b)=>g+b,0):null}let l=new Set((o.systems??[]).filter(y=>y.solar&&y.inverter).map(y=>y.inverter));a=Ar(a,$r(n,t,void 0,l));let u=o.battery?E(n.states[o.battery],o.battery_invert):null;if(!o.battery&&r.batteries.length){let y=r.batteries.map(g=>{if(g.charge){let b=g.power?Math.max(0,E(n.states[g.power])??0):0,M=Math.max(0,E(n.states[g.charge])??0);return b-M}return g.power?E(n.states[g.power],o.battery_invert):null}).filter(g=>g!==null);u=y.length?y.reduce((g,b)=>g+b,0):null}let m=(o.battery_soc?[o.battery_soc]:r.soc).map(y=>Number(n.states[y]?.state)).filter(y=>Number.isFinite(y)),f=Sr(n,o),h=!!i&&s===null||(o.systems??[]).some((y,g)=>!!y.grid&&f[g].grid===null);for(let y of f)s=Nt(s,y.grid),a=Nt(a,y.solar),u=Nt(u,y.battery),y.soc!==null&&m.push(y.soc);let p=m.length?m.reduce((y,g)=>y+g,0)/m.length:NaN,d=o.tariff?n.states[o.tariff]:void 0,_=Number(d?.state),x=o.consumption?E(n.states[o.consumption]):null;return x!==null?x=Math.max(0,x):h?x=null:s!==null||a!==null||u!==null?x=Math.max(0,(s??0)+Math.max(0,a??0)+(u??0)):e.length&&(x=Rr(e).reduce((y,g)=>y+g,0)),{grid:s,solar:a===null?null:Math.max(0,a),battery:u,soc:Number.isFinite(p)?p:null,tariff:o.rates_from==="sensors"?Ne(o,n.states,n.config?.currency):d&&Number.isFinite(_)?{value:_,unit:String(d.attributes.unit_of_measurement??"")}:null,consumption:x,...f.length?{systems:f}:{}}}var Tr=Symbol.for("home-3d.custom-elements"),He=Symbol.for("home-3d.build"),Fr=["home-3d-panel","home-3d-card"],Ht=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",W;function Vt(){let n=globalThis;return n[Tr]??={defined:new Map,watching:!1}}function Pr(){if(W!==void 0)return W;if(Ht==="dev")return W=!0;let n=globalThis,t=n[He];if(t!==void 0)return W=t===Ht;let e=globalThis.customElements;return Vt().defined.size>0||Fr.some(o=>e?.get(o)||Le(o,void 0))?W=!1:(n[He]=Ht,W=!0)}function Ve(){let n=globalThis.customElements;if(n){for(let[t,e]of Vt().defined)if(e.registry!==n&&(e.registry=n,!n.get(t)))try{n.define(t,e.cls)}catch(r){console.warn(`Home 3D: could not define ${t} in the page's element registry`,r)}}}function Le(n,t){if(typeof document>"u")return;let e;try{e=document.createElement(n)}catch{return}if(Object.getPrototypeOf(e)===HTMLElement.prototype||e instanceof HTMLUnknownElement||!(e instanceof HTMLElement))return;let o=e.constructor;return o===t?void 0:o}function De(n,t){if(!Pr())return!1;Ve();let e=globalThis.customElements;if(e.get(n))return!1;let r=Vt(),o=Le(n,t);if(o){try{e.define(n,o),r.defined.set(n,{cls:o,registry:e})}catch(i){console.warn(`Home 3D: could not define ${n} in the page's element registry`,i)}return!1}return e.define(n,t),r.defined.set(n,{cls:t,registry:e}),r.watching||(r.watching=!0,e.whenDefined("home-assistant").then(Ve)),!0}var ct=globalThis,ft=ct.ShadowRoot&&(ct.ShadyCSS===void 0||ct.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Lt=Symbol(),We=new WeakMap,Y=class{constructor(t,e,r){if(this._$cssResult$=!0,r!==Lt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(ft&&t===void 0){let r=e!==void 0&&e.length===1;r&&(t=We.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),r&&We.set(e,t))}return t}toString(){return this.cssText}},Be=n=>new Y(typeof n=="string"?n:n+"",void 0,Lt),X=(n,...t)=>{let e=n.length===1?n[0]:t.reduce((r,o,i)=>r+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+n[i+1],n[0]);return new Y(e,n,Lt)},Ue=(n,t)=>{if(ft)n.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let r=document.createElement("style"),o=ct.litNonce;o!==void 0&&r.setAttribute("nonce",o),r.textContent=e.cssText,n.appendChild(r)}},Dt=ft?n=>n:n=>n instanceof CSSStyleSheet?(t=>{let e="";for(let r of t.cssRules)e+=r.cssText;return Be(e)})(n):n;var{is:zr,defineProperty:Or,getOwnPropertyDescriptor:Ir,getOwnPropertyNames:Nr,getOwnPropertySymbols:Cr,getPrototypeOf:Hr}=Object,dt=globalThis,Ke=dt.trustedTypes,Vr=Ke?Ke.emptyScript:"",Lr=dt.reactiveElementPolyfillSupport,Z=(n,t)=>n,Wt={toAttribute(n,t){switch(t){case Boolean:n=n?Vr:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,t){let e=n;switch(t){case Boolean:e=n!==null;break;case Number:e=n===null?null:Number(n);break;case Object:case Array:try{e=JSON.parse(n)}catch{e=null}}return e}},Ge=(n,t)=>!zr(n,t),je={attribute:!0,type:String,converter:Wt,reflect:!1,useDefault:!1,hasChanged:Ge};Symbol.metadata??=Symbol("metadata"),dt.litPropertyMetadata??=new WeakMap;var T=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=je){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let r=Symbol(),o=this.getPropertyDescriptor(t,r,e);o!==void 0&&Or(this.prototype,t,o)}}static getPropertyDescriptor(t,e,r){let{get:o,set:i}=Ir(this.prototype,t)??{get(){return this[e]},set(s){this[e]=s}};return{get:o,set(s){let a=o?.call(this);i?.call(this,s),this.requestUpdate(t,a,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??je}static _$Ei(){if(this.hasOwnProperty(Z("elementProperties")))return;let t=Hr(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(Z("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Z("properties"))){let e=this.properties,r=[...Nr(e),...Cr(e)];for(let o of r)this.createProperty(o,e[o])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[r,o]of e)this.elementProperties.set(r,o)}this._$Eh=new Map;for(let[e,r]of this.elementProperties){let o=this._$Eu(e,r);o!==void 0&&this._$Eh.set(o,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let r=new Set(t.flat(1/0).reverse());for(let o of r)e.unshift(Dt(o))}else t!==void 0&&e.push(Dt(t));return e}static _$Eu(t,e){let r=e.attribute;return r===!1?void 0:typeof r=="string"?r:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let r of e.keys())this.hasOwnProperty(r)&&(t.set(r,this[r]),delete this[r]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ue(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,r){this._$AK(t,r)}_$ET(t,e){let r=this.constructor.elementProperties.get(t),o=this.constructor._$Eu(t,r);if(o!==void 0&&r.reflect===!0){let i=(r.converter?.toAttribute!==void 0?r.converter:Wt).toAttribute(e,r.type);this._$Em=t,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(t,e){let r=this.constructor,o=r._$Eh.get(t);if(o!==void 0&&this._$Em!==o){let i=r.getPropertyOptions(o),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:Wt;this._$Em=o;let a=s.fromAttribute(e,i.type);this[o]=a??this._$Ej?.get(o)??a,this._$Em=null}}requestUpdate(t,e,r,o=!1,i){if(t!==void 0){let s=this.constructor;if(o===!1&&(i=this[t]),r??=s.getPropertyOptions(t),!((r.hasChanged??Ge)(i,e)||r.useDefault&&r.reflect&&i===this._$Ej?.get(t)&&!this.hasAttribute(s._$Eu(t,r))))return;this.C(t,e,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:r,reflect:o,wrapped:i},s){r&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,s??e??this[t]),i!==!0||s!==void 0)||(this._$AL.has(t)||(this.hasUpdated||r||(e=void 0),this._$AL.set(t,e)),o===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[o,i]of r){let{wrapped:s}=i,a=this[o];s!==!0||this._$AL.has(o)||a===void 0||this.C(o,void 0,i,a)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(e)):this._$EM()}catch(r){throw t=!1,this._$EM(),r}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};T.elementStyles=[],T.shadowRootOptions={mode:"open"},T[Z("elementProperties")]=new Map,T[Z("finalized")]=new Map,Lr?.({ReactiveElement:T}),(dt.reactiveElementVersions??=[]).push("2.1.2");var qt=globalThis,Qe=n=>n,mt=qt.trustedTypes,qe=mt?mt.createPolicy("lit-html",{createHTML:n=>n}):void 0,en="$lit$",P=`lit$${Math.random().toFixed(9).slice(2)}$`,nn="?"+P,Dr=`<${nn}>`,C=document,tt=()=>C.createComment(""),et=n=>n===null||typeof n!="object"&&typeof n!="function",Yt=Array.isArray,Wr=n=>Yt(n)||typeof n?.[Symbol.iterator]=="function",Bt=`[ 	
\f\r]`,J=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Ye=/-->/g,Xe=/>/g,I=RegExp(`>|${Bt}(?:([^\\s"'>=/]+)(${Bt}*=${Bt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ze=/'/g,Je=/"/g,rn=/^(?:script|style|textarea|title)$/i,Xt=n=>(t,...e)=>({_$litType$:n,strings:t,values:e}),v=Xt(1),on=Xt(2),_s=Xt(3),H=Symbol.for("lit-noChange"),w=Symbol.for("lit-nothing"),tn=new WeakMap,N=C.createTreeWalker(C,129);function sn(n,t){if(!Yt(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return qe!==void 0?qe.createHTML(t):t}var Br=(n,t)=>{let e=n.length-1,r=[],o,i=t===2?"<svg>":t===3?"<math>":"",s=J;for(let a=0;a<e;a++){let l=n[a],u,c,m=-1,f=0;for(;f<l.length&&(s.lastIndex=f,c=s.exec(l),c!==null);)f=s.lastIndex,s===J?c[1]==="!--"?s=Ye:c[1]!==void 0?s=Xe:c[2]!==void 0?(rn.test(c[2])&&(o=RegExp("</"+c[2],"g")),s=I):c[3]!==void 0&&(s=I):s===I?c[0]===">"?(s=o??J,m=-1):c[1]===void 0?m=-2:(m=s.lastIndex-c[2].length,u=c[1],s=c[3]===void 0?I:c[3]==='"'?Je:Ze):s===Je||s===Ze?s=I:s===Ye||s===Xe?s=J:(s=I,o=void 0);let h=s===I&&n[a+1].startsWith("/>")?" ":"";i+=s===J?l+Dr:m>=0?(r.push(u),l.slice(0,m)+en+l.slice(m)+P+h):l+P+(m===-2?a:h)}return[sn(n,i+(n[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),r]},nt=class n{constructor({strings:t,_$litType$:e},r){let o;this.parts=[];let i=0,s=0,a=t.length-1,l=this.parts,[u,c]=Br(t,e);if(this.el=n.createElement(u,r),N.currentNode=this.el.content,e===2||e===3){let m=this.el.content.firstChild;m.replaceWith(...m.childNodes)}for(;(o=N.nextNode())!==null&&l.length<a;){if(o.nodeType===1){if(o.hasAttributes())for(let m of o.getAttributeNames())if(m.endsWith(en)){let f=c[s++],h=o.getAttribute(m).split(P),p=/([.?@])?(.*)/.exec(f);l.push({type:1,index:i,name:p[2],strings:h,ctor:p[1]==="."?Kt:p[1]==="?"?jt:p[1]==="@"?Gt:U}),o.removeAttribute(m)}else m.startsWith(P)&&(l.push({type:6,index:i}),o.removeAttribute(m));if(rn.test(o.tagName)){let m=o.textContent.split(P),f=m.length-1;if(f>0){o.textContent=mt?mt.emptyScript:"";for(let h=0;h<f;h++)o.append(m[h],tt()),N.nextNode(),l.push({type:2,index:++i});o.append(m[f],tt())}}}else if(o.nodeType===8)if(o.data===nn)l.push({type:2,index:i});else{let m=-1;for(;(m=o.data.indexOf(P,m+1))!==-1;)l.push({type:7,index:i}),m+=P.length-1}i++}}static createElement(t,e){let r=C.createElement("template");return r.innerHTML=t,r}};function B(n,t,e=n,r){if(t===H)return t;let o=r!==void 0?e._$Co?.[r]:e._$Cl,i=et(t)?void 0:t._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(n),o._$AT(n,e,r)),r!==void 0?(e._$Co??=[])[r]=o:e._$Cl=o),o!==void 0&&(t=B(n,o._$AS(n,t.values),o,r)),t}var Ut=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:r}=this._$AD,o=(t?.creationScope??C).importNode(e,!0);N.currentNode=o;let i=N.nextNode(),s=0,a=0,l=r[0];for(;l!==void 0;){if(s===l.index){let u;l.type===2?u=new rt(i,i.nextSibling,this,t):l.type===1?u=new l.ctor(i,l.name,l.strings,this,t):l.type===6&&(u=new Qt(i,this,t)),this._$AV.push(u),l=r[++a]}s!==l?.index&&(i=N.nextNode(),s++)}return N.currentNode=C,o}p(t){let e=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(t,r,e),e+=r.strings.length-2):r._$AI(t[e])),e++}},rt=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,r,o){this.type=2,this._$AH=w,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=r,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=B(this,t,e),et(t)?t===w||t==null||t===""?(this._$AH!==w&&this._$AR(),this._$AH=w):t!==this._$AH&&t!==H&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Wr(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==w&&et(this._$AH)?this._$AA.nextSibling.data=t:this.T(C.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:r}=t,o=typeof r=="number"?this._$AC(t):(r.el===void 0&&(r.el=nt.createElement(sn(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===o)this._$AH.p(e);else{let i=new Ut(o,this),s=i.u(this.options);i.p(e),this.T(s),this._$AH=i}}_$AC(t){let e=tn.get(t.strings);return e===void 0&&tn.set(t.strings,e=new nt(t)),e}k(t){Yt(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,r,o=0;for(let i of t)o===e.length?e.push(r=new n(this.O(tt()),this.O(tt()),this,this.options)):r=e[o],r._$AI(i),o++;o<e.length&&(this._$AR(r&&r._$AB.nextSibling,o),e.length=o)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let r=Qe(t).nextSibling;Qe(t).remove(),t=r}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},U=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,r,o,i){this.type=1,this._$AH=w,this._$AN=void 0,this.element=t,this.name=e,this._$AM=o,this.options=i,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=w}_$AI(t,e=this,r,o){let i=this.strings,s=!1;if(i===void 0)t=B(this,t,e,0),s=!et(t)||t!==this._$AH&&t!==H,s&&(this._$AH=t);else{let a=t,l,u;for(t=i[0],l=0;l<i.length-1;l++)u=B(this,a[r+l],e,l),u===H&&(u=this._$AH[l]),s||=!et(u)||u!==this._$AH[l],u===w?t=w:t!==w&&(t+=(u??"")+i[l+1]),this._$AH[l]=u}s&&!o&&this.j(t)}j(t){t===w?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},Kt=class extends U{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===w?void 0:t}},jt=class extends U{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==w)}},Gt=class extends U{constructor(t,e,r,o,i){super(t,e,r,o,i),this.type=5}_$AI(t,e=this){if((t=B(this,t,e,0)??w)===H)return;let r=this._$AH,o=t===w&&r!==w||t.capture!==r.capture||t.once!==r.once||t.passive!==r.passive,i=t!==w&&(r===w||o);o&&this.element.removeEventListener(this.name,this,r),i&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},Qt=class{constructor(t,e,r){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(t){B(this,t)}};var Ur=qt.litHtmlPolyfillSupport;Ur?.(nt,rt),(qt.litHtmlVersions??=[]).push("3.3.3");var an=(n,t,e)=>{let r=e?.renderBefore??t,o=r._$litPart$;if(o===void 0){let i=e?.renderBefore??null;r._$litPart$=o=new rt(t.insertBefore(tt(),i),i,void 0,e??{})}return o._$AI(n),o};var Zt=globalThis,z=class extends T{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=an(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return H}};z._$litElement$=!0,z.finalized=!0,Zt.litElementHydrateSupport?.({LitElement:z});var Kr=Zt.litElementPolyfillSupport;Kr?.({LitElement:z});(Zt.litElementVersions??=[]).push("4.2.2");var jr=new Set(["ob","on_battery","onbattery","on battery","battery","outage","power_outage","power outage","offline","off_grid","no_grid"]),Gr=new Set(["power","plug","connectivity","running"]);function ln(n){if(!n||n.state==="unavailable"||n.state==="unknown")return!1;let t=n.entity_id.split(".")[0];if(t==="binary_sensor")return Gr.has(String(n.attributes.device_class))?n.state==="off":n.state==="on";if(t==="input_boolean"||t==="switch")return n.state==="on";let e=Number(n.state);if(n.state!==""&&Number.isFinite(e))return n.attributes.unit_of_measurement==="V"&&e<100;let r=String(n.state).toLowerCase().trim();return jr.has(r)||r.startsWith("ob ")}function V(n,t,e=9e5){let r=n.mean.length;if(!r||t<n.start)return NaN;let o=(t-n.start)/n.step-.5,i=Math.floor(o);if(i<0)return n.mean[0];if(i>=r-1){let c=un(n,r-1);return c>=0&&t-(n.start+(c+.5)*n.step)<=e?n.mean[c]:NaN}let s=n.mean[i],a=n.mean[i+1],l=o-i;if(!Number.isNaN(s)&&!Number.isNaN(a))return s+(a-s)*l;let u=un(n,i);return u>=0&&t-(n.start+(u+.5)*n.step)<=e?n.mean[u]:NaN}function un(n,t){for(let e=t;e>=0;e--)if(!Number.isNaN(n.mean[e]))return e;return-1}function cn(n,t,e=0){if(typeof t=="number"&&t>=0&&t<=6)return 10**-t;switch(typeof n=="string"?n:""){case"\xB0C":case"\xB0F":case"K":case"A":case"bar":case"km/h":case"m/s":return .1;case"%":case"V":case"hPa":case"mbar":case"dB":case"dBm":return 1;case"W":case"VA":case"var":case"ppm":case"lx":case"\xB5g/m\xB3":return Math.abs(e)>=1e3?10:1;case"kW":case"kWh":case"kVA":return .01;default:return Math.abs(e)>=100?1:Math.abs(e)>=10?.1:.01}}function fn(n,t){if(!Number.isFinite(n))return"unknown";let e=t>=1?0:Math.min(6,Math.max(0,Math.round(-Math.log10(t)))),o=(Math.round(n/t)*t).toFixed(e);return/^-0(\.0*)?$/.test(o)?o.slice(1):o}var Qr=n=>typeof n=="string"?{s:n,a:null}:{s:String(n[0]),a:n[1]&&typeof n[1]=="object"?n[1]:null},O=n=>`${n.s}\0${n.a?JSON.stringify(n.a):""}`;function mn(n){let t=[...n].sort((f,h)=>f.day_start-h.day_start),e=new Map,r=new Map,o=new Set,i=1/0,s=-1/0,a=null,l=!1,u=null;for(let f of t){i=Math.min(i,f.day_start*1e3),s=Math.max(s,f.end*1e3),f.oldest===null?l=!0:a=a===null?f.oldest*1e3:Math.min(a,f.oldest*1e3),u??=f.keep_days;for(let[h,p]of Object.entries(f.entities??{})){let d=e.get(h)??[],_=f.day_start*1e3,x=Math.min(p.t.length,p.v.length);for(let y=0;y<x;y++){let g=p.tab[p.v[y]];if(g===void 0)continue;let b=Qr(g),M=O(b),$=d[d.length-1],q=_+p.t[y]*1e3;$&&(q<$.t||$.k===M)||d.push({t:q,v:b,k:M})}e.set(h,d)}for(let[h,p]of Object.entries(f.stats??{})){let d=r.get(h)??[];d.push({start:p.start*1e3,step:p.step*1e3,mean:p.mean}),r.set(h,d)}for(let h of f.missing??[])o.add(h)}let c=new Map;for(let[f,h]of e){if(!h.length)continue;let p=[],d=new Map,_=new Float64Array(h.length),x=new Uint32Array(h.length),y=new Float64Array(h.length);for(let g=0;g<h.length;g++){let b=d.get(h[g].k);b===void 0&&(b=p.length,p.push(h[g].v),d.set(h[g].k,b)),_[g]=h[g].t,x[g]=b,y[g]=g>0&&h[g-1].v.s===h[g].v.s?y[g-1]:h[g].t}c.set(f,{id:f,times:_,vals:x,values:p,since:y}),o.delete(f)}let m=new Map;for(let[f,h]of r){let p=h[0].step;if(!(p>0))continue;let d=Math.min(...h.map(g=>g.start)),_=Math.max(...h.map(g=>g.start+g.mean.length*g.step)),x=Math.max(0,Math.round((_-d)/p));if(!x)continue;let y=new Float32Array(x).fill(NaN);for(let g of h)g.mean.forEach((b,M)=>{let $=Math.round((g.start+M*g.step-d)/p);typeof b=="number"&&Number.isFinite(b)&&$>=0&&$<x&&(y[$]=b)});y.every(g=>Number.isNaN(g))||(m.set(f,{id:f,start:d,step:p,mean:y}),o.delete(f))}return{start:Number.isFinite(i)?i:0,end:Number.isFinite(s)?s:0,oldest:l?null:a,keepDays:u,tracks:c,series:m,missing:o}}function S(n,t){let e=0,r=n.length-1;if(r<0||n[0]>t)return-1;for(;e<r;){let o=e+r+1>>1;n[o]<=t?e=o:r=o-1}return e}var K=class{tracks;idx;t=-1/0;constructor(t){this.tracks=[...t.tracks.values()],this.idx=new Int32Array(this.tracks.length).fill(-1)}at(t){let e=t>=this.t;for(let r=0;r<this.tracks.length;r++){let o=this.tracks[r].times,i=this.idx[r];if(!e)i=S(o,t);else{let s=0;for(;i+1<o.length&&o[i+1]<=t&&s<8;)i++,s++;i+1<o.length&&o[i+1]<=t&&(i=S(o,t))}this.idx[r]=i}return this.t=t,this.idx}value(t){let e=this.idx[t];return e<0?null:this.tracks[t].values[this.tracks[t].vals[e]]}},qr=new Set(["unavailable","unknown"]);function Jt(n,t=5*6e4,e=.6,r=10*6e4,o=-1/0){let i=new K(n);if(!i.tracks.length)return[];let s=Math.max(n.oldest??n.start,o),a=[],l=null;for(let u=s;u<=n.end;u+=t){i.at(u);let c=0;for(let f=0;f<i.tracks.length;f++){let h=i.value(f);(!h||qr.has(h.s))&&c++}let m=c/i.tracks.length>=e;m&&l===null&&(l=u),!m&&l!==null&&(u-l>=r&&a.push([l,u]),l=null)}return l!==null&&n.end-l>=r&&a.push([l,n.end]),a}function pn(n){for(let t=0;t<n.times.length;t++)n.since[t]=t>0&&n.values[n.vals[t-1]].s===n.values[n.vals[t]].s?n.since[t-1]:n.times[t]}function Yr(n,t){let e=[...n.values],r=new Map(e.map((u,c)=>[O(u),c])),o=t.values.map(u=>{let c=O(u),m=r.get(c);return m===void 0&&(m=e.length,e.push(u),r.set(c,m)),m}),i=t.times.length?t.times[0]:1/0,s=[],a=[];for(let u=0;u<n.times.length&&n.times[u]<i;u++)s.push(n.times[u]),a.push(n.vals[u]);for(let u=0;u<t.times.length;u++){let c=o[t.vals[u]];a.length&&a[a.length-1]===c||(s.push(t.times[u]),a.push(c))}let l={id:n.id,times:Float64Array.from(s),vals:Uint32Array.from(a),values:e,since:new Float64Array(s.length)};return(n.dropped||t.dropped)&&(l.dropped=Float64Array.from([...n.dropped??[],...t.dropped??[]]).sort()),pn(l),l}function Xr(n,t){let e=n.step,r=Math.min(n.start,t.start),o=Math.max(n.start+n.mean.length*n.step,t.start+t.mean.length*t.step),i=Math.max(0,Math.round((o-r)/e)),s=new Float32Array(i).fill(NaN);for(let a of[n,t])for(let l=0;l<a.mean.length;l++){let u=Math.round((a.start+l*a.step-r)/e);!Number.isNaN(a.mean[l])&&u>=0&&u<i&&(s[u]=a.mean[l])}return{id:n.id,start:r,step:e,mean:s}}function hn(n,t){let[e,r]=n.start<=t.start?[n,t]:[t,n],o=new Map;for(let l of new Set([...e.tracks.keys(),...r.tracks.keys()])){let u=e.tracks.get(l),c=r.tracks.get(l);o.set(l,u&&c?Yr(u,c):u??c)}let i=new Map;for(let l of new Set([...e.series.keys(),...r.series.keys()])){let u=e.series.get(l),c=r.series.get(l);i.set(l,u&&c?Xr(u,c):u??c)}let s=new Set([...e.missing,...r.missing].filter(l=>!o.has(l)&&!i.has(l))),a=e.oldest===null?null:e.oldest<e.end?e.oldest:r.oldest??r.start;return{start:e.start,end:Math.max(e.end,r.end),oldest:a,keepDays:r.keepDays??e.keepDays,tracks:o,series:i,missing:s}}function gn(n){let t=0;for(let e of n.tracks.values())t+=e.times.length;return t}function bn(n){let t=0;for(let e of n.tracks.values())t+=e.times.length*20+e.values.length*120;for(let e of n.series.values())t+=e.mean.length*4;return t}var yn=3e5;function _n(n,t,e=6e4,r=5*6e4){let o=0;for(let i of t){let s=n.tracks.get(i);if(!s||s.times.length<3)continue;let a=s.times.length,l=p=>s.values[s.vals[p]].s,u=[],c=[],m=null;for(let p=0;p<a;p++){let d=u.length?u[u.length-1]:-1;if(d>=0&&m!==null&&l(d)==="off"&&l(p)==="on"&&p+1<a&&l(p+1)==="off"&&s.times[p+1]-s.times[p]<e&&s.times[p]-m<=r){c.push(s.times[p]),p++,o+=2;continue}if(d>=0&&s.vals[d]===s.vals[p]){o++;continue}d>=0&&l(d)==="on"&&l(p)!=="on"&&(m=s.times[p]),u.push(p)}if(u.length===a)continue;let f=Float64Array.from(u,p=>s.times[p]),h=Uint32Array.from(u,p=>s.vals[p]);s.times=f,s.vals=h,s.since=new Float64Array(u.length),c.length&&(s.dropped=Float64Array.from([...s.dropped??[],...c]).sort()),pn(s)}return o}var dn=new WeakMap;function Zr(n){let t=dn.get(n);return(!t||t.size!==n.values.length)&&(t=new Map(n.values.map((e,r)=>[O(e),r])),dn.set(n,t)),t}function te(n,t){let e=Zr(n),r=n.times.length,o=r?n.times[r-1]:-1/0,i=r?n.vals[r-1]:-1,s=[],a=[];for(let f of t){if(f.t<o)continue;let h=O(f.v),p=e.get(h);p!==i&&(p===void 0&&(p=n.values.length,n.values.push(f.v),e.set(h,p)),s.push(f.t),a.push(p),o=f.t,i=p)}if(!s.length)return 0;let l=r+s.length,u=new Float64Array(l);u.set(n.times),u.set(s,r);let c=new Uint32Array(l);c.set(n.vals),c.set(a,r);let m=new Float64Array(l);m.set(n.since);for(let f=r;f<l;f++)m[f]=f>0&&n.values[c[f-1]].s===n.values[c[f]].s?m[f-1]:u[f];return n.times=u,n.vals=c,n.since=m,s.length}function xn(n,t){let e=-1;for(let o of t)Number.isFinite(o.value)&&o.t>=n.start&&(e=Math.max(e,Math.floor((o.t-n.start)/n.step)));if(e<0)return 0;if(e>=n.mean.length){let o=new Float32Array(e+1).fill(NaN);o.set(n.mean),n.mean=o}let r=0;for(let o of t){if(!Number.isFinite(o.value)||o.t<n.start)continue;let i=Math.floor((o.t-n.start)/n.step);Number.isNaN(n.mean[i])&&(n.mean[i]=o.value,r++)}return r}function vn(n,t){let e={id:n,times:new Float64Array(0),vals:new Uint32Array(0),values:[],since:new Float64Array(0)};return te(e,t)?e:null}function wn(n,t){if(t<=n.start)return n;let e=new Map;for(let[i,s]of n.tracks){let a=Math.max(0,S(s.times,t));if(a===0){e.set(i,s);continue}let l={id:i,times:s.times.slice(a),vals:s.vals.slice(a),values:s.values,since:s.since.slice(a)};s.dropped&&(l.dropped=s.dropped.filter(u=>u>=t)),e.set(i,l)}let r=new Map;for(let[i,s]of n.series){let a=Math.max(0,Math.floor((t-s.start)/s.step));r.set(i,a?{id:i,start:s.start+a*s.step,step:s.step,mean:s.mean.slice(a)}:s)}let o=n.oldest!==null&&n.oldest>t?n.oldest:null;return{...n,start:t,oldest:o,tracks:e,series:r}}function Mn(n,t,e,r){let o={};for(let s of t){let a=n.series.get(s),l=n.tracks.get(s);if(!a&&!l)continue;let u=[];for(let c=Math.floor(e/3e5)*3e5;c<r;c+=3e5){let m=NaN;if(a){let f=Math.floor((c+15e4-a.start)/a.step);m=f>=0&&f<a.mean.length?a.mean[f]:NaN}else if(l){let f=S(l.times,c+15e4);m=f<0?NaN:Number(l.values[l.vals[f]].s)}Number.isFinite(m)&&u.push({start:c,mean:m})}u.length&&(o[s]=u)}return o}var L=null;function ee(n){let t=n?.locale?.time_zone,e=n?.config?.time_zone;if(t!=="server"||!e)return null;try{return new Intl.DateTimeFormat("en-US",{timeZone:e}),e}catch{return null}}function ne(n){L=n}var kn=new Map;function Jr(n){let t=kn.get(n);return t||(t=new Intl.DateTimeFormat("en-US",{timeZone:n,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}),kn.set(n,t)),t}function ht(n,t){let e=[0,0,0,0,0,0];for(let r of Jr(t).formatToParts(n)){let o=Number(r.value);r.type==="year"?e[0]=o:r.type==="month"?e[1]=o-1:r.type==="day"?e[2]=o:r.type==="hour"?e[3]=o%24:r.type==="minute"?e[4]=o:r.type==="second"&&(e[5]=o)}return e}function pt(n,t){let[e,r,o,i,s,a]=ht(n,t),l=n-(n%1e3+1e3)%1e3;return Date.UTC(e,r,o,i,s,a)-l}function j(n,t=L){return t?ht(n,t)[3]:new Date(n).getHours()}function F(n,t=L){if(!t)return new Date(n).setHours(0,0,0,0);let[e,r,o]=ht(n,t),i=Date.UTC(e,r,o)-pt(n,t);return i=Date.UTC(e,r,o)-pt(i,t),i}function gt(n,t=L){return F(F(n,t)+27*36e5,t)}function bt(n,t=L){if(!t)return new Date(n).setMinutes(0,0,0);let[,,,,e,r]=ht(n,t);return n-(n%1e3+1e3)%1e3-(e*60+r)*1e3}function re(n,t,e,r=L){if(!r){let s=new Date(n);return s.setHours(t,e,0,0),s.getTime()}let o=F(n,r),i=o+(t*60+e)*6e4;return i-(pt(i,r)-pt(o,r))}function ot(n=L){return n?{timeZone:n}:{}}var yt={alarm:100,smoke:95,gas:95,co:95,water:90,outage:88,rain:70,door:50,lock:45,garage:40,camera:38,motion:35,washer:25,robot_done:20,robot_start:15,window:12,battery_full:10,pv_peak:8},Rn=new Set(["window","battery_full","pv_peak"]),_t=new Set(["alarm","smoke","gas","co","water","outage"]),oe={alarm:"safety",smoke:"safety",gas:"safety",co:"safety",water:"safety",outage:"safety",motion:"safety",camera:"safety",door:"openings",lock:"openings",garage:"openings",rain:"openings",window:"openings",washer:"devices",robot_start:"devices",robot_done:"devices",battery_full:"energy",pv_peak:"energy"},to=new Set(["rainy","pouring","lightning-rainy","hail","snowy-rainy"]),it=new Set(["unavailable","unknown"]),D=new Set(["on","open","opening","tilted"]);function eo(n){let t=j(n);return t>=23||t<5}function*st(n){let t=null;for(let e=0;e<n.times.length;e++){let r=n.values[n.vals[e]].s;r!==t&&(yield{t:n.times[e],from:t,to:r}),t=r}}function G(n,t,e){let r=[],o=null;for(let i of st(n)){let s=t.has(i.to);s&&o===null&&(o=i.t),!s&&o!==null&&(r.push([o,i.t]),o=null)}return o!==null&&r.push([o,e]),r}function no(n,t){let e=n.tracks.get(t);if(e){let i=[];for(let s=0;s<e.times.length;s++){let a=Number(e.values[e.vals[s]].s);Number.isFinite(a)&&i.push({t:e.times[s],w:a})}return i}let r=n.series.get(t);if(!r)return[];let o=[];for(let i=0;i<r.mean.length;i++){let s=r.start+(i+.5)*r.step,a=V(r,s);Number.isFinite(a)&&o.push({t:s,w:a})}return o}function ro(n,t=10,e=5,r=20*6e4){let o=[],i=null;for(let s of n)i===null&&s.w>t?i=s.t:i!==null&&s.w<e&&(s.t-i>=r&&o.push(s.t),i=null);return o}function Sn(n,t,e,r,o=3e5){let i=Math.max(0,Math.ceil((r-e)/o)),s=new Float64Array(i).fill(NaN),a=n.series.get(t),l=n.tracks.get(t);for(let u=0;u<i;u++){let c=e+(u+.5)*o;if(a)s[u]=V(a,c);else if(l){let m=S(l.times,c);s[u]=m<0?NaN:Number(l.values[l.vals[m]].s)}}return s}function oo(n,t){let e=[],o=Math.floor(n.start/3e5)*3e5;for(let i of t.soc){let s=Sn(n,i,o,n.end),a=!1;s.forEach((l,u)=>{Number.isNaN(l)||(l<95?a=!0:l>=99&&a&&(a=!1,e.push({t:o+(u+.5)*3e5,kind:"battery_full",entity:i})))})}if(t.solar.length){let i=t.solar.map(c=>Sn(n,c,o,n.end)),s=i[0].length,a=-1,l={t:0,w:0},u=()=>{l.w>100&&e.push({t:l.t,kind:"pv_peak",entity:t.solar[0]}),l={t:0,w:0}};for(let c=0;c<s;c++){let m=o+(c+.5)*3e5,f=F(m);f!==a&&(a>=0&&u(),a=f);let h=0;for(let p of i)Number.isNaN(p[c])||(h+=Math.max(0,p[c]));h>l.w&&(l={t:m,w:h})}a>=0&&(n.end>=gt(a)||t.sunDown?.(n.end))&&u()}return e}function En({timeline:n,roles:t,weather:e,night:r=eo,energy:o=null,outage:i=null}){let s=[],a=(f,h,p)=>{f>=n.start&&f<=n.end&&s.push({t:f,kind:h,entity:p})},l=e?n.tracks.get(e):void 0,u=l?G(l,to,n.end):[];for(let[f,h]of t){if(h==="washer"){for(let d of ro(no(n,f)))a(d,"washer",f);continue}let p=n.tracks.get(f);if(p){if(h==="window"||h==="window_more"){for(let[d,_]of G(p,D,n.end)){h==="window"&&d>n.start&&d>p.times[0]&&a(d,"window",f);for(let[x,y]of u)d<y&&x<_&&a(Math.max(d,x),"rain",f)}continue}for(let d of st(p))if(d.from!==null)switch(h){case"door":D.has(d.to)&&!D.has(d.from)&&!it.has(d.from)&&a(d.t,"door",f);break;case"garage":(d.to==="on"||d.to==="open"||d.to==="opening")&&(d.from==="off"||d.from==="closed"||d.from==="closing")&&a(d.t,"garage",f);break;case"lock":(d.to==="unlocked"||d.to==="open")&&(d.from==="locked"||d.from==="locking")&&a(d.t,"lock",f);break;case"alarm":d.to==="triggered"&&a(d.t,"alarm",f);break;case"smoke":case"gas":case"co":case"water":d.to==="on"&&d.from!=="on"&&!it.has(d.from)&&a(d.t,h,f);break;case"motion":d.to==="on"&&d.from==="off"&&r(d.t)&&a(d.t,"motion",f);break;case"camera":d.to==="on"&&d.from!=="on"&&!it.has(d.from)&&a(d.t,"camera",f);break;case"robot":d.to==="cleaning"&&d.from!=="cleaning"&&d.from!=="paused"?a(d.t,"robot_start",f):d.to==="docked"&&(d.from==="cleaning"||d.from==="returning"||d.from==="paused")&&a(d.t,"robot_done",f);break}}}if(o)for(let f of oo(n,o))a(f.t,f.kind,f.entity);let c=i?n.tracks.get(i.id):void 0;if(i&&c){let f=h=>ln({entity_id:i.id,state:h,attributes:i.attributes});for(let h of st(c))h.from!==null&&f(h.to)&&!f(h.from)&&a(h.t,"outage",i.id)}s.sort((f,h)=>f.t-h.t||yt[h.kind]-yt[f.kind]);let m=new Map;return s.filter(f=>{let h=`${f.kind}:${f.entity}`,p=m.get(h),d=f.kind==="motion"?30*6e4:5*6e4;return p!==void 0&&f.t-p<d?!1:(m.set(h,f.t),!0)})}function $n(n,t){let e=[];for(let r=n.length-1;r>=0;r--){let o=n[r];if(!t.has(oe[o.kind]))continue;let i=bt(o.t),s=e[e.length-1];s&&s.hour===i?s.events.unshift(o):e.push({hour:i,events:[o]})}return e}function An(n,t,e=14){let r=[];for(let o of n){let i=t(o.t),s=r[r.length-1];s&&i-s.x<e?(s.events.push(o),yt[o.kind]>yt[s.top.kind]&&(s.top=o,s.t=o.t)):r.push({x:i,t:o.t,top:o,events:[o]})}return r}var io="home3d.time_format",xt={};function so(n){xt.pref=n==="12"||n==="24"?n:"auto"}function ao(){if(xt.pref===void 0)try{so(localStorage.getItem(io))}catch{xt.pref="auto"}return xt.pref??"auto"}function Tn(n,t){let e=ao();if(e!=="auto")return e==="12";let r=n?.time_format;if(r==="12"||r==="am_pm")return!0;if(r==="24"||r==="twenty_four")return!1;try{let o=r==="system"?void 0:(n?.language||t||void 0)?.replace("_","-");return new Intl.DateTimeFormat(o,{hour:"numeric"}).resolvedOptions().hourCycle?.startsWith("h12")??!1}catch{return!1}}function vt(n){return{h12:Tn(n?.locale,n?.language),language:n?.language}}function lo(n){return n?{hour12:!0}:{hourCycle:"h23"}}var Fn=new Map;function uo(n,t,e){let r=n?.replace("_","-"),o=`${r}|${e}|${JSON.stringify(t)}`,i=Fn.get(o);if(!i){try{i=new Intl.DateTimeFormat(r,e?{...t,timeZone:e}:t)}catch{i=new Intl.DateTimeFormat(void 0,t)}Fn.set(o,i)}return i}function ie(n,t,e={}){if(!Number.isFinite(+n))return"\u2013";let r={hour:t.h12?"numeric":"2-digit",minute:"2-digit",...e.seconds?{second:"2-digit"}:{},...lo(t.h12)};return uo(t.language,r,e.timeZone).format(n)}var Mt=[60,360,900,3600],se=[60,360,900,3600,14400],Pn=360;function zn(n,t){return n==="low"||t?500:n==="high"?167:250}var wt=class{start;end;t;playing=!1;speed;speeds;constructor(t,e,r,o=Pn,i=Mt){this.start=t,this.end=e,this.speeds=i,this.t=Math.min(e,Math.max(t,r)),this.speed=i.includes(o)?o:Pn}setRange(t,e,r=this.speeds){this.start=t,this.end=e,this.speeds=r,r.includes(this.speed)||(this.speed=r.includes(3600)?3600:r[r.length-1]),this.t=Math.min(e,Math.max(t,this.t))}play(){this.t>=this.end&&(this.t=this.start),this.playing=!0}pause(){this.playing=!1}toggle(){this.playing?this.pause():this.play()}seek(t){this.t=Math.min(this.end,Math.max(this.start,t))}advance(t){if(!this.playing||!(t>0))return!1;let e=Math.min(this.end,this.t+t*this.speed),r=e!==this.t;return this.t=e,this.t>=this.end&&(this.playing=!1),r}nextSpeed(){let t=this.speeds.indexOf(this.speed);return this.speed=this.speeds[(t+1)%this.speeds.length],this.speed}};function On(n,t,e,r=3e4){if(e>0)return n.find(o=>o.t>t+r)??null;for(let o=n.length-1;o>=0;o--)if(n[o].t<t-r)return n[o];return null}function In(n,t,e){let r=0,o=n.length;for(;r<o;){let s=r+o>>1;n[s].t<t?r=s+1:o=s}let i=r;for(;i<n.length&&n[i].t<=e;)i++;return r===0&&i===n.length?n:n.slice(r,i)}function ae(n,t,e,r){if(!(e>t))return null;let o=0,i=n.length;for(;o<i;){let s=o+i>>1;n[s].t<=t?o=s+1:i=s}for(let s=o;s<n.length&&n[s].t<=e;s++)if(r(n[s]))return n[s];return null}function kt(n,t){let e=(n??"").trim(),r=/^-(\d+(?:[.,]\d+)?)\s*(h|m|min)$/i.exec(e);if(r)return t-Number(r[1].replace(",","."))*(r[2].toLowerCase()==="h"?36e5:6e4);let o=/^(\d{1,2}):(\d{2})$/.exec(e);if(!o||Number(o[1])>23||Number(o[2])>59)return null;let i=re(t,Number(o[1]),Number(o[2]));return i>t?re(i-864e5,Number(o[1]),Number(o[2])):i}var Nn=X`
  b,
  h2,
  h3,
  small,
  span {
    unicode-bidi: plaintext;
    text-align: -webkit-match-parent;
    text-align: match-parent;
  }
  button {
    unicode-bidi: plaintext;
  }
`;var at={prev:"M6 6h2v12H6zM20 6v12l-10-6z",play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",next:"M16 6h2v12h-2zM4 6v12l10-6z",list:"M4 6h16v2H4zM4 11h16v2H4zM4 16h16v2H4z"},St=n=>on`<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d=${n} /></svg>`,co=60,fo=(n,t)=>n-t>=co,Cn={alarm:"#ff3b4f",smoke:"#ff3b4f",outage:"#ffc83a",gas:"#ff3b4f",co:"#ff3b4f",water:"#3aa0ff",rain:"#6cc8ff",door:"#ffb020",lock:"#ffb020",garage:"#ffb020",window:"#ffd27a",motion:"#b48cff",camera:"#e07aff",washer:"#4dff9a",robot_start:"#4dff9a",robot_done:"#4dff9a",battery_full:"#ffe27a",pv_peak:"#ffe27a"},mo={alarm:"#ff3b4f",door:"#ffb020",window:"#ffd27a",window_open:"#6cc8ff",light_on:"#ffe27a",motion:"#b48cff",appliance:"#4dff9a"},po=6,le=class extends z{static properties={session:{attribute:!1},demo:{type:Boolean},_w:{state:!0},_label:{state:!0},_toast:{state:!0},_sheet:{state:!0},_filters:{state:!0},_awayFrom:{state:!0},_compare:{state:!0}};unlisten=null;listened=null;resize=null;sig="";dragT=null;pressX=null;scrubAt=0;scrubTimer;holdTimer;held=!1;labelTimer;toastTimer;clusters=[];clusterSig="";awayOffer=null;awayCache=null;constructor(){super(),this.session=null,this.demo=!1,this._w=0,this._label=null,this._toast=!1,this._sheet=null,this._filters=new Set(["safety","openings","devices","energy"]),this._awayFrom=null,this._compare=!1}onBlocked=()=>{this._toast=!0,clearTimeout(this.toastTimer),this.toastTimer=setTimeout(()=>this._toast=!1,2600)};onKey=t=>{let e=this.session,r=t.composedPath()[0];if(!(!e?.playback||t.ctrlKey||t.metaKey||t.altKey||r&&/^(INPUT|TEXTAREA|SELECT)$/.test(r.tagName)||r?.isContentEditable))if(t.key===" "){if(r?.tagName==="BUTTON")return;t.preventDefault(),e.toggle()}else(t.key==="ArrowLeft"||t.key==="ArrowRight")&&(t.preventDefault(),e.seek(e.playback.t+(t.key==="ArrowLeft"?-1:1)*(t.shiftKey?36e5:3e5)))};onEscape=t=>{t.key!=="Escape"||!this._sheet||(t.stopImmediatePropagation(),this._sheet=null)};connectedCallback(){super.connectedCallback(),window.addEventListener("fp3d-replay-blocked",this.onBlocked),window.addEventListener("keydown",this.onKey),window.addEventListener("keydown",this.onEscape,!0)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("fp3d-replay-blocked",this.onBlocked),window.removeEventListener("keydown",this.onKey),window.removeEventListener("keydown",this.onEscape,!0),this.unlisten?.(),this.unlisten=null,this.listened=null,this.resize?.disconnect(),this.resize=null;for(let t of[this.scrubTimer,this.holdTimer,this.labelTimer,this.toastTimer])clearTimeout(t)}updated(){this.session!==this.listened&&(this.unlisten?.(),this.listened=this.session,this.unlisten=this.session?this.session.listen(()=>this.onTick()):null);let t=this.renderRoot.querySelector(".track");t&&!this.resize&&typeof ResizeObserver=="function"&&(this.resize=new ResizeObserver(e=>{let r=Math.round(e[0]?.contentRect.width??0);r!==this._w&&(this._w=r)}),this.resize.observe(t)),this.onTick()}signature(){let t=this.session,e=t?.playback,r=this._sheet==="day"&&e?F(e.t):0;return`${t?.state}|${t?.error}|${Math.round((t?.progress??0)*20)}|${e?.playing}|${e?.speed}|${t?.events.length}|${t?.allEvents.length}|${t?.range}|${t?.maxDays}|${t?.loadingDay}|${t?.full}|${t?.version}|${t?.atNow}|${t?.follow}|${t?.stopImportant}|${r}`}onTick(){let t=this.signature();t!==this.sig&&(this.sig=t,this.requestUpdate());let e=this.session,r=e?.playback;!e||!r||this.showTime(this.dragT??r.t)}showTime(t){let e=this.renderRoot.querySelector(".clock-time"),r=this.renderRoot.querySelector(".clock-ago");e&&(e.textContent=this.clockText(t)),r&&(r.textContent=this.agoText(t)),this.placeHead(this.xOf(t))}placeHead(t){let e=this.renderRoot.querySelector(".head");e&&(e.style.transform=`translateX(${t.toFixed(1)}px)`)}get language(){return this.session?.opts.live.language??navigator.language}xOf(t){let e=this.session;return!e||!this._w?0:(t-e.start)/(e.end-e.start)*this._w}tOf(t){let e=this.session;return e.start+Math.min(this._w,Math.max(0,t))/Math.max(1,this._w)*(e.end-e.start)}weekday(t){return new Date(t).toLocaleDateString(this.language,{weekday:"short",...ot()}).replace(/\.$/,"")}clockText(t){return`${this.weekday(t)} ${this.time(t)}`}agoText(t){let e=this.session,r=Math.round((e.end-t)/6e4);return r<1?e.t("tt_now"):e.t("tt_ago",{d:this.duration(r*6e4)})}duration(t){let e=this.session,r=Math.round(t/6e4),o=Math.floor(r/1440),i=Math.floor(r%1440/60),s=r%60;return o?`${e.t("tt_days",{n:o})}${i?` ${i} h`:""}`:i?`${i} h${s?` ${s} min`:""}`:`${s} min`}name(t){let e=this.session;return e.names.get(t)??e.opts.live.states[t]?.attributes.friendly_name??t}eventText(t){return this.session.t(`tt_ev_${t.kind}`,{name:this.name(t.entity)})}time(t){return ie(t,vt(this.session?.opts.live),ot())}onDown(t){this.session?.playback&&(t.target.closest(".mark")?this.pressX=t.clientX:this.startDrag(t))}startDrag(t){t.currentTarget.setPointerCapture?.(t.pointerId),this._label=null,this.session.pause(),this.scrub(t,!0)}onMove(t){this.dragT!==null?this.scrub(t,!1):t.buttons===0?this.pressX=null:this.pressX!==null&&Math.abs(t.clientX-this.pressX)>=po&&(this.pressX=null,clearTimeout(this.holdTimer),this.held=!0,this.startDrag(t))}onUp(t){this.pressX=null,this.dragT!==null&&(this.scrub(t,!0),this.dragT=null,setTimeout(()=>this.held=!1))}scrub(t,e){let r=this.session,o=this.renderRoot.querySelector(".track"),i=t.clientX-o.getBoundingClientRect().left,s=Math.max(r.playback?.start??r.start,this.tOf(i));this.dragT=s,this.showTime(s),clearTimeout(this.scrubTimer);let a=r.opts.spec.low||r.opts.quality==="low"?160:70,l=performance.now();e||l-this.scrubAt>=a?(this.scrubAt=l,r.seek(s)):this.scrubTimer=setTimeout(()=>{this.scrubAt=performance.now(),r.seek(s)},a)}markDown(t){this.held=!1,clearTimeout(this.holdTimer),this.holdTimer=setTimeout(()=>{this.held=!0,this.showLabel(t)},450)}markUp(){clearTimeout(this.holdTimer)}markClick(t){if(this.held){this.held=!1;return}this.session?.seek(t.t,!0),this.showLabel(t,2500)}showLabel(t,e=4500){this._label={x:t.x,lines:t.events.slice(0,4).map(r=>`${this.time(r.t)} \xB7 ${this.eventText(r)}`).concat(t.events.length>4?[`+${t.events.length-4}`]:[])},clearTimeout(this.labelTimer),this.labelTimer=setTimeout(()=>this._label=null,e)}renderTrack(){let t=this.session,e=this._w;if(!e)return w;let r=t.range==="7d",o=d=>`${((d-t.start)/(t.end-t.start)*100).toFixed(3)}%`,i=(d,_,x,y)=>_>d?v`<i class=${x} style="left:${o(Math.max(d,t.start))};width:calc(${o(Math.min(_,t.end))} - ${o(Math.max(d,t.start))})">${y?v`<span>${y}</span>`:w}</i>`:w,s=t.timeline?.oldest??null,a=t.playback?.start??t.start,l=t.recorderStart,u=w;a>t.start+6e4&&(t.loadingDay!==null?u=i(t.start,a,"loading",t.t("tt_loading_day",{day:this.weekday(t.loadingDay+12*36e5)})):l!==null&&l>t.start?u=i(t.start,a,"nodata",t.t("tt_recorder_days",{n:t.timeline?.keepDays??0})):u=i(t.start,a,"nodata",t.full?t.t("tt_memory_full"):""));let c=r?e/(t.end-t.start)*36e5*3>=12?3:6:1,m=e>=640?3:6,f=[],h=bt(t.start);for(h<t.start&&(h+=36e5);h<=t.end;h+=36e5){let d=j(h);if(d%c)continue;let _=d===0,x=_?r?`${this.weekday(h)} ${new Date(h).toLocaleDateString(this.language,{day:"numeric",...ot()}).replace(/\.$/,"")}.`:this.weekday(h):!r&&d%m===0?this.time(h):"",y=x&&fo(e,this.xOf(h))?x:"";f.push(v`<b class="tick ${_?"tick-day":x?"tick-major":""}" style="left:${o(h)}">${y?v`<span>${y}</span>`:w}</b>`)}let p=`${e}|${t.events.length}|${t.start}|${t.end}|${t.version}|${a}`;return p!==this.clusterSig&&(this.clusterSig=p,this.clusters=An(t.shownEvents(),d=>this.xOf(d),e<500?18:14)),v`${t.nights.map(([d,_])=>i(d,_,"night"))} ${u} ${s!==null&&s>a?i(a,s,"nodata"):w}
      ${t.gaps.map(([d,_])=>i(d,_,"gap"))} ${f}
      ${this.clusters.map(d=>v`<button
          class="mark ${d.events.length>1?"mark-many":""}"
          style="left:${d.x.toFixed(1)}px;--c:${Cn[d.top.kind]}"
          title=${d.events.map(_=>`${this.time(_.t)} ${this.eventText(_)}`).join(`
`)}
          aria-label=${`${this.time(d.t)} ${this.eventText(d.top)}`}
          @pointerdown=${()=>this.markDown(d)}
          @pointerup=${()=>this.markUp()}
          @pointerleave=${()=>this.markUp()}
          @contextmenu=${_=>_.preventDefault()}
          @click=${()=>this.markClick(d)}
        >
          ${d.events.length>1?v`<span>${d.events.length}</span>`:w}
        </button>`)}
      <div class="head" style="transform:translateX(${this.xOf(this.dragT??t.playback?.t??t.end).toFixed(1)}px)"></div>
      ${this._label?v`<div class="label" style="--x:${this._label.x.toFixed(1)}px">${this._label.lines.map(d=>v`<span>${d}</span>`)}</div>`:w}`}toggleSheet(t="events"){this._sheet=this._sheet===t||this._sheet&&t==="events"?null:t}toggleFilter(t){let e=new Set(this._filters);e.has(t)?e.delete(t):e.add(t),this._filters=e}where(t){return this.session.roomOf.get(t)?.name??""}renderEvents(){let t=this.session,e=t.t,r=["safety","openings","devices",...t.energy?["energy"]:[]],o=$n(t.shownEvents(!0).filter(s=>t.energy||oe[s.kind]!=="energy"),this._filters),i=0;return v`<div class="filters">
        ${r.map(s=>v`<button class="fchip" aria-pressed=${this._filters.has(s)} @click=${()=>this.toggleFilter(s)}>${e(`tt_f_${s}`)}</button>`)}
      </div>
      <label class="opt"><input type="checkbox" .checked=${t.follow} @change=${s=>t.setFollow(s.target.checked)} />${e("tt_follow")}</label>
      <label class="opt"><input type="checkbox" .checked=${t.stopImportant} @change=${s=>t.setStopImportant(s.target.checked)} />${e("tt_stop")}</label>
      ${o.length?o.map(s=>i>=300?w:(i+=s.events.length,v`<h4>${this.clockText(s.hour)}</h4>
              ${s.events.map(a=>this.row(Cn[a.kind],this.time(a.t),this.eventText(a),this.where(a.entity),()=>t.goTo(a)))}`)):v`<p class="none">${e("tt_no_events")}</p>`}`}row(t,e,r,o,i){return v`<button class="row" @click=${i}>
      <i style="background:${t}"></i><time>${e}</time><span>${r}${o?v`<small>${o}</small>`:w}</span>
    </button>`}awayText(t){let e=this.session.t,r=this.name(t.entity);switch(t.kind){case"alarm":case"appliance":return this.eventText({kind:t.event??"alarm",entity:t.entity});case"door":case"window":return e("tt_away_door",{name:r,n:t.count});case"motion":return e("tt_away_motion",{name:r,n:t.count});case"light_on":return e("tt_away_light",{name:r,d:this.duration(t.ms)});case"window_open":return e("tt_away_open",{name:r,d:this.duration(t.ms)})}}renderAway(){let t=this.session,e=t.t,r=t.playback;this.awayOffer?.version!==t.version&&(this.awayOffer={version:t.version,offer:t.awayOffer()});let o=this.awayOffer.offer,[i,s]=this._awayFrom??o??[t.lastClosed!==null&&t.lastClosed>=r.start?t.lastClosed:Math.max(r.start,t.end-3*36e5),t.end],a=`${t.version}|${i}|${s}`;this.awayCache?.key!==a&&(this.awayCache={key:a,rows:t.away(i,s)});let l=this.awayCache.rows,u=_=>this._awayFrom=_,c=(_,x)=>`${this.clockText(_)} \u2013 ${x>=t.end-6e4?e("tt_now"):this.clockText(x)}`,m=vt(t.opts.live).h12,f=_=>{let x=_.currentTarget.closest(".when"),y=M=>x.querySelector(`[data-p="${M}"]`)?.value??"";if(y("h")==="")return;let g=m?Number(y("h"))%12+(y("p")==="pm"?12:0):Number(y("h")),b=kt(`${g}:${String(Number(y("m"))).padStart(2,"0")}`,t.end);b!==null&&u([Math.max(r.start,b),t.end])},h=_=>String(_).padStart(2,"0"),p=m?[12,...Array.from({length:11},(_,x)=>x+1)]:Array.from({length:24},(_,x)=>x),d=v`<span class="when" role="group" aria-label=${e("tt_away_since")}>
      <select data-p="h" aria-label=${e("time_hour")} @change=${f}>
        <option value="">–</option>${p.map(_=>v`<option value=${_}>${m?_:h(_)}</option>`)}
      </select
      >:<select data-p="m" aria-label=${e("time_minute")} @change=${f}>${Array.from({length:12},(_,x)=>v`<option value=${x*5}>${h(x*5)}</option>`)}</select>
      ${m?v`<select data-p="p" aria-label="AM/PM" @change=${f}><option value="am">AM</option><option value="pm">PM</option></select>`:w}
    </span>`;return v`<p class="since">${e("tt_away_since")}:</p>
      <div class="filters">
        ${t.lastClosed!==null&&t.lastClosed>=r.start?v`<button class="fchip" aria-pressed=${i===t.lastClosed} @click=${()=>u([t.lastClosed,t.end])}>${e("tt_away_last")}</button>`:w}
        ${o?v`<button class="fchip" aria-pressed=${i===o[0]&&s===o[1]} @click=${()=>u(o)}>${e("tt_away_quiet",{from:this.time(o[0]),to:this.time(o[1])})}</button>`:w}
        ${d}
      </div>
      <h4>${c(i,s)}</h4>
      ${l.length?l.slice(0,200).map(_=>this.row(mo[_.kind],this.time(_.t),this.awayText(_),this.where(_.entity),()=>t.goTo(_))):v`<p class="none">${e("tt_away_none")}</p>`}`}renderDay(){let t=this.session,e=t.t,r=t.playback,o=F(r.t),i=t.daySummary(o),s=F(o-12*36e5),a=this._compare?t.daySummary(s):null;this._compare&&(!a||a.from>s+6e4)&&queueMicrotask(()=>t.ensureLoaded(s));let l=(b,M)=>b&&b.from>M+6e4?e("tt_day_partial",{time:this.time(b.from)}):"",u=(b,M=1)=>b.toLocaleString(this.language,{maximumFractionDigits:M,minimumFractionDigits:M}),c=b=>b>=6e4?`${u(b/36e5)} h`:"\u2013",m=b=>b&&b.tMin!==null&&b.tMax!==null?`${u(b.tMin)}\u2013${u(b.tMax)}\xB0`:"\u2013",f=b=>v`<td>${b?c(b.lightMs):"\u2013"}</td><td>${b?c(b.windowMs):"\u2013"}</td><td>${b?c(b.heatMs):"\u2013"}</td><td>${m(b)}</td>`,h=new Date(o).toLocaleDateString(this.language,{weekday:"short",day:"numeric",month:"numeric",...ot()}),p=b=>b?.energy??null,d=p(i),_=p(a),x=b=>b===void 0?"\u2013":`${u(b)} kWh`,y=b=>b==null?"\u2013":`${Math.round(b*100)} %`,g=this._compare?a?l(a,s):t.loadingDay!==null?e("tt_loading"):"":"";return v`<h4>${e("tt_day_title",{day:h})}</h4>
      ${l(i,o)?v`<p class="since">${l(i,o)}</p>`:w}
      ${g?v`<p class="since">${e("tt_day_before")}: ${g}</p>`:w}
      <div class="filters">
        <button class="fchip" @click=${()=>t.yesterday()}>⟲ ${e("tt_yesterday")}</button>
        <button class="fchip" aria-pressed=${this._compare} @click=${()=>this._compare=!this._compare}>${e("tt_day_compare")}</button>
      </div>
      ${i&&(i.rooms.length||d)?v`${i.rooms.length?v`<table>
                  <thead>
                    <tr><th></th><th>${e("tt_day_light")}</th><th>${e("tt_day_window")}</th><th>${e("tt_day_heat")}</th><th>${e("tt_day_temp")}</th></tr>
                  </thead>
                  <tbody>
                    ${i.rooms.map(b=>v`<tr><th>${b.name}</th>${f(b)}</tr>
                        ${a?v`<tr class="before"><th>${e("tt_day_before")}</th>${f(a.rooms.find(M=>M.roomId===b.roomId))}</tr>`:w}`)}
                  </tbody>
                </table>`:w}
            ${d?v`<div class="energy">
                  ${[["tt_day_pv",x(d.pv),x(_?.pv)],["tt_day_use",x(d.use),x(_?.use)],["tt_day_import",x(d.imp),x(_?.imp)],["tt_day_export",x(d.exp),x(_?.exp)],["tt_day_self",y(d.self),y(_?.self)]].map(([b,M,$])=>v`<span>${e(b)}</span><b>${M}</b>${a?v`<em>${$}</em>`:w}`)}
                </div>`:w}`:v`<p class="none">${e("tt_day_none")}</p>`}`}renderSheet(){let e=this.session.t,r=this._sheet,o=["events","away","day"];return v`<aside class="sheet" role="dialog" aria-label=${e("tt_sheet")}>
      <header>
        ${o.map(i=>v`<button class="tab" aria-pressed=${r===i} title=${i==="away"?e("tt_away_title"):w} @click=${()=>this._sheet=i}>${e(i==="events"?"tt_tab_events":i==="away"?"tt_tab_away":"tt_tab_day")}</button>`)}
        <button class="x" title=${e("tt_close")} aria-label=${e("tt_close")} @click=${()=>this._sheet=null}>×</button>
      </header>
      <div class="body">${r==="events"?this.renderEvents():r==="away"?this.renderAway():this.renderDay()}</div>
    </aside>`}render(){let t=this.session;if(!t)return w;let e=t.t,r=t.playback,o=t.state==="ready"&&!!r,i=t.state==="error"?t.error==="no_recorder"?e("tt_no_recorder"):t.error==="unknown_command"?e("tt_restart"):e("tt_error",{error:t.error??"?"}):null,s=r?3600/r.speed:10,a=Math.round((t.end-t.start)/6e4);return v`<div class="frame"></div>
      <div class="clock" role="status" aria-live="off">
        <span class="badge">⏪ ${e("tt_badge")}${this.demo?v`<em class="demo" title=${e("demo_hint")}>${e("demo_chip")}</em>`:w}</span>
        ${o?v`<b class="clock-time"></b><span class="clock-ago"></span>`:v`<span class="clock-msg">${i??`${e("tt_loading")} ${Math.round(t.progress*100)} %`}</span>`}
      </div>
      ${this._toast?v`<div class="toast" role="alert">${e("tt_readonly")}</div>`:w}
      ${o&&this._sheet?this.renderSheet():w}
      <div class="bar">
        <button class="btn prev" ?disabled=${!o} title=${e("tt_prev")} aria-label=${e("tt_prev")} @click=${()=>t.step(-1)}>${St(at.prev)}</button>
        <button class="btn play" ?disabled=${!o} title=${e(r?.playing?"tt_pause":"tt_play")} aria-label=${e(r?.playing?"tt_pause":"tt_play")} @click=${()=>t.toggle()}>
          ${St(r?.playing?at.pause:at.play)}
        </button>
        <button class="btn next" ?disabled=${!o} title=${e("tt_next")} aria-label=${e("tt_next")} @click=${()=>t.step(1)}>${St(at.next)}</button>
        <div
          class="track ${o?"":"track-wait"}"
          role="slider"
          tabindex="0"
          aria-label=${e("tt_chip")}
          aria-valuemin="0"
          aria-valuemax=${a}
          aria-valuenow=${r?Math.round((r.t-t.start)/6e4):a}
          @pointerdown=${l=>this.onDown(l)}
          @pointermove=${l=>this.onMove(l)}
          @pointerup=${l=>this.onUp(l)}
          @pointercancel=${l=>this.onUp(l)}
        >
          ${o?this.renderTrack():i?v`<em class="msg">${i}</em>`:v`<i class="progress" style="width:${Math.round(t.progress*100)}%"></i>`}
        </div>
        ${i?v`<button class="chip" @click=${()=>{t.load()}}>${e("tt_retry")}</button>`:w}
        <button class="chip range" ?disabled=${!o} title=${e("tt_range_hint")} aria-label=${e("tt_range_hint")} @click=${()=>t.setRange(t.range==="7d"?"24h":"7d")}>
          ${t.range==="7d"?e("tt_days",{n:t.maxDays}):"24 h"}
        </button>
        <button class="btn sheet-btn" ?disabled=${!o} aria-pressed=${!!this._sheet} title=${e("tt_sheet")} aria-label=${e("tt_sheet")} @click=${()=>this.toggleSheet()}>${St(at.list)}</button>
        <button class="chip speed" ?disabled=${!o} title=${e("tt_speed",{s:s>=60?"1 min":s>=1?`${Math.round(s)} s`:`${s.toFixed(2).replace(/0$/,"")} s`})} @click=${()=>t.nextSpeed()}>
          ${r?.speed??360}×
        </button>
        <button class="chip live ${t.atNow?"live-now":""}" title=${e("tt_live_hint")} @click=${()=>t.exit()}>
          <i></i>${t.atNow?`${e("tt_now_reached")} \xB7 ${e("tt_live")}`:e("tt_live")}
        </button>
      </div>`}static styles=X`
    ${Nn}
    :host {
      position: absolute;
      inset: 0;
      z-index: 3;
      pointer-events: none;
      container-type: size;
      container-name: fp3dtt;
      font-family: var(--fp3d-font, system-ui, sans-serif);
      color: var(--fp3d-text, #e6eefc);
      --tt: #ffb020;
    }
    .frame {
      position: absolute;
      inset: 0;
      box-shadow: inset 0 0 0 3px var(--tt);
      border-radius: inherit;
    }
    .clock {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      display: grid;
      justify-items: center;
      gap: 1px;
      padding: 6px 16px 7px;
      border-radius: 14px;
      background: var(--fp3d-chrome-solid, #0f1729);
      border: 1px solid rgba(255, 176, 32, 0.55);
      box-shadow: var(--fp3d-shadow, none);
      white-space: nowrap;
      max-width: calc(100% - 260px);
    }
    .badge {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: var(--tt);
    }
    .demo {
      margin-left: 8px;
      padding: 1px 7px;
      border-radius: 999px;
      border: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
      font-style: normal;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: var(--fp3d-text, #e6eefc);
      cursor: help;
      pointer-events: auto;
    }
    .clock-time {
      font-family: var(--fp3d-title-font, inherit);
      font-size: 24px;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .clock-ago,
    .clock-msg {
      font-size: 12px;
      color: var(--fp3d-muted, #8a9bb8);
      white-space: normal;
      text-align: center;
    }
    .toast,
    .label {
      position: absolute;
      bottom: calc(var(--fp3d-tt-h, 64px) + 4px);
      z-index: 3;
      padding: 7px 12px;
      border-radius: 10px;
      background: var(--fp3d-chrome-solid, #0f1729);
      border: 1px solid rgba(255, 176, 32, 0.55);
      box-shadow: var(--fp3d-shadow, none);
      font-size: 13px;
    }
    .toast {
      left: 50%;
      transform: translateX(-50%);
      color: var(--tt);
      font-weight: 600;
    }
    .label {
      /* above its marker on the track, kept within the track */
      bottom: calc(100% + 12px);
      left: clamp(0px, calc(var(--x) - 120px), calc(100% - 240px));
      width: 240px;
      box-sizing: border-box;
      display: grid;
      gap: 3px;
      pointer-events: none;
    }
    .bar {
      position: absolute;
      left: 8px;
      right: 8px;
      bottom: 8px;
      height: calc(var(--fp3d-tt-h, 64px) - 16px);
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 8px;
      border-radius: 14px;
      background: var(--fp3d-chrome-solid, #0f1729);
      border: 1px solid rgba(255, 176, 32, 0.45);
      box-shadow: var(--fp3d-shadow, none);
      pointer-events: auto;
      touch-action: none;
    }
    button {
      font: inherit;
      color: inherit;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .btn {
      flex: none;
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 10px;
      background: transparent;
    }
    .btn:hover:not(:disabled),
    .sheet-btn[aria-pressed="true"] {
      background: rgba(255, 255, 255, 0.07);
    }
    .sheet-btn[aria-pressed="true"] {
      color: var(--tt);
    }
    .play {
      background: var(--tt);
      color: #1a1200;
    }
    .play:hover:not(:disabled) {
      background: var(--tt);
      filter: brightness(1.1);
    }
    .chip {
      flex: none;
      height: 32px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
      background: transparent;
      font-size: 13px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-color: var(--fp3d-accent, #37e0ff);
    }
    .live i {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ff3b4f;
    }
    .live-now {
      background: var(--fp3d-accent, #37e0ff);
      color: #04121c;
    }
    .track {
      position: relative;
      flex: 1;
      min-width: 0;
      height: 34px;
      /* a gutter at the end: the handle and the last label stay clear of the chip beside the track (#257) */
      margin: 0 12px 0 4px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.05);
      cursor: pointer;
      outline-offset: 2px;
    }
    /* a fingertip is taller than the track: the touch area reaches above and below it */
    .track::before {
      content: "";
      position: absolute;
      inset: -9px 0;
    }
    .track-wait {
      cursor: default;
      overflow: hidden;
    }
    .track i {
      position: absolute;
      top: 0;
      bottom: 0;
      overflow: hidden;
    }
    .track i span {
      position: absolute;
      left: 4px;
      bottom: 2px;
      font-size: 10px;
      font-style: normal;
      white-space: nowrap;
      color: var(--fp3d-muted, #8a9bb8);
    }
    .night {
      background: rgba(40, 60, 140, 0.35);
    }
    .nodata {
      background: rgba(140, 150, 170, 0.28);
    }
    .loading {
      background: repeating-linear-gradient(135deg, rgba(255, 176, 32, 0.22) 0 6px, transparent 6px 12px);
    }
    .loading span {
      color: var(--tt) !important;
    }
    .gap {
      background: repeating-linear-gradient(135deg, rgba(160, 170, 190, 0.32) 0 4px, transparent 4px 8px);
    }
    .progress {
      left: 0;
      background: rgba(255, 176, 32, 0.4);
      transition: width 0.2s;
    }
    .msg {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      padding: 0 10px;
      font-size: 12px;
      font-style: normal;
      color: var(--fp3d-muted, #8a9bb8);
      overflow: hidden;
    }
    .tick {
      position: absolute;
      top: 0;
      width: 1px;
      height: 5px;
      background: rgba(200, 215, 240, 0.28);
      pointer-events: none;
    }
    .tick-major {
      height: 9px;
      background: rgba(200, 215, 240, 0.5);
    }
    .tick-day {
      height: 100%;
      background: rgba(255, 176, 32, 0.45);
    }
    .tick span {
      position: absolute;
      left: 3px;
      top: 22px;
      font-size: 10px;
      line-height: 11px;
      font-weight: 500;
      color: var(--fp3d-muted, #8a9bb8);
      white-space: nowrap;
    }
    .tick-day span {
      color: var(--tt);
      font-weight: 700;
    }
    .mark {
      position: absolute;
      top: 6px;
      width: 14px;
      height: 14px;
      margin-left: -7px;
      padding: 0;
      border-radius: 50%;
      border: 2px solid var(--fp3d-chrome-solid, #0f1729);
      background: var(--c);
      box-shadow: 0 0 0 1px var(--c);
      z-index: 1;
    }
    .mark-many {
      width: 18px;
      height: 18px;
      margin-left: -9px;
      top: 4px;
    }
    .mark span {
      display: block;
      font-size: 9px;
      font-weight: 800;
      line-height: 14px;
      color: #0a0f1c;
    }
    .head {
      position: absolute;
      left: -1px;
      top: -5px;
      bottom: -5px;
      width: 3px;
      border-radius: 2px;
      background: var(--tt);
      box-shadow: 0 0 6px var(--tt);
      pointer-events: none;
      z-index: 2;
      will-change: transform;
    }
    .head::after {
      content: "";
      position: absolute;
      left: -5px;
      bottom: -6px;
      width: 13px;
      height: 13px;
      border-radius: 50%;
      background: var(--tt);
    }
    .sheet {
      position: absolute;
      top: 78px;
      right: 8px;
      bottom: calc(var(--fp3d-tt-h, 64px) + 4px);
      width: min(380px, calc(100% - 16px));
      box-sizing: border-box;
      display: grid;
      grid-template-rows: auto 1fr;
      border-radius: 14px;
      background: var(--fp3d-chrome-solid, #0f1729);
      border: 1px solid rgba(255, 176, 32, 0.45);
      box-shadow: var(--fp3d-shadow, none);
      pointer-events: auto;
      z-index: 2;
      font-size: 13px;
      overflow: hidden;
    }
    .sheet header {
      display: flex;
      gap: 4px;
      padding: 8px 8px 6px;
      border-bottom: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
    }
    .tab {
      flex: 1 1 auto;
      min-width: 0;
      padding: 6px 8px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tab[aria-pressed="true"] {
      background: rgba(255, 176, 32, 0.18);
      color: var(--tt);
    }
    .x {
      flex: none;
      width: 30px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      font-size: 18px;
    }
    .body {
      overflow-y: auto;
      padding: 8px 10px 12px;
      overscroll-behavior: contain;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 6px;
    }
    .fchip {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
      background: transparent;
      font-size: 12px;
    }
    .fchip[aria-pressed="true"] {
      border-color: var(--tt);
      background: rgba(255, 176, 32, 0.14);
    }
    .when {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-size: 12px;
      color-scheme: dark;
    }
    .when select {
      font: inherit;
      color: inherit;
      background: transparent;
      border: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
      border-radius: 999px;
      padding: 3px 4px;
    }
    .opt {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--fp3d-muted, #8a9bb8);
      margin: 2px 0;
    }
    .since {
      margin: 0 0 4px;
      font-size: 12px;
      color: var(--fp3d-muted, #8a9bb8);
    }
    .sheet h4 {
      margin: 10px 0 4px;
      font-size: 12px;
      font-weight: 700;
      color: var(--tt);
    }
    .row {
      display: grid;
      grid-template-columns: 10px 44px 1fr;
      align-items: start;
      gap: 6px;
      width: 100%;
      padding: 5px 4px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      text-align: left;
      font-size: 13px;
    }
    .row:hover {
      background: rgba(255, 255, 255, 0.06);
    }
    .row i {
      width: 8px;
      height: 8px;
      margin-top: 5px;
      border-radius: 50%;
    }
    .row time {
      font-variant-numeric: tabular-nums;
      color: var(--fp3d-muted, #8a9bb8);
    }
    .row small {
      display: block;
      font-size: 11px;
      color: var(--fp3d-muted, #8a9bb8);
    }
    .none {
      color: var(--fp3d-muted, #8a9bb8);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 4px 3px;
      text-align: right;
      white-space: nowrap;
    }
    th:first-child {
      text-align: left;
      max-width: 110px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    thead th {
      font-weight: 600;
      color: var(--fp3d-muted, #8a9bb8);
    }
    tbody tr:not(.before) {
      border-top: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
    }
    .before {
      color: var(--fp3d-muted, #8a9bb8);
      font-size: 11px;
    }
    .before th {
      font-weight: 400;
      padding-left: 10px;
    }
    .energy {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 4px 12px;
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid var(--fp3d-line, rgba(120, 170, 255, 0.16));
      font-variant-numeric: tabular-nums;
    }
    .energy b {
      text-align: right;
    }
    .energy em {
      font-style: normal;
      text-align: right;
      color: var(--fp3d-muted, #8a9bb8);
    }
    /* phones and narrow cards: two rows, the track and the way back to the present on top, the buttons below (#257);
       the bar grows upwards from the bottom edge (the safe area included), never past it */
    @container fp3dtt ((max-width: 700px) or ((orientation: portrait) and (max-width: 1000px))) {
      .bar {
        flex-wrap: wrap;
        align-content: center;
        justify-content: center;
        row-gap: 3px;
        height: auto;
        bottom: calc(8px + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)));
        padding: 6px 8px;
      }
      /* the line break between the two rows */
      .bar::after {
        content: "";
        order: -1;
        flex: 1 0 100%;
        height: 0;
      }
      .track {
        order: -2;
        flex: 1 1 0;
        margin: 14px 4px 0 0;
      }
      .live {
        order: -1;
        margin-top: 14px;
      }
      .chip {
        padding: 0 9px;
      }
      .clock {
        top: 8px;
        padding: 4px 12px 5px;
        max-width: calc(100% - 120px);
      }
      .clock-time {
        font-size: 19px;
      }
      .sheet {
        top: 64px;
      }
    }
    /* a phone: beside the view's clock, which is at the left (#754) */
    @container fp3dtt (max-width: 600px) {
      .clock {
        left: auto;
        right: 10px;
        transform: none;
      }
    }
    @media (pointer: coarse) {
      .btn,
      .x {
        min-width: 44px;
        min-height: 44px;
      }
      .chip,
      .track {
        min-height: 44px;
      }
    }
  `};De("fp3d-time-bar",le);var go=globalThis.__fp3dLanguages??={extra:new Map,pending:new Map},{extra:fa,pending:da}=go;var _o=new Map;function ue(n,t){return _o.get(t)??xo(n,t)}function xo(n,t){let e=n.entities?.[t]?.device_id;return e?(vo(n.entities??{}).get(e)??[]).filter(r=>["motion","occupancy","presence"].includes(String(n.states[r]?.attributes.device_class))):[]}var Hn=new WeakMap;function vo(n){let t=Hn.get(n);if(!t){t=new Map;for(let e of Object.values(n)){if(!e.device_id||!e.entity_id.startsWith("binary_sensor."))continue;let r=t.get(e.device_id);r||t.set(e.device_id,r=[]),r.push(e.entity_id)}Hn.set(n,t)}return t}var ce=new Set(["front","front_glass","sidelight","sidelights"]);function Vn(n,t){if(t.type==="garage"||t.type==="door"&&t.style&&ce.has(t.style))return!0;let e=Oe(t,n.rooms,n.walls??[]);if(!e)return!0;let r=e.room.points,o=r[e.edge],i=r[(e.edge+1)%r.length],s=Math.hypot(i[0]-o[0],i[1]-o[1]);if(s<1e-6)return!0;let a=[(i[0]-o[0])/s,(i[1]-o[1])/s],l=m=>[o[0]+a[0]*t.offset-a[1]*m,o[1]+a[1]*t.offset+a[0]*m],u=(m,f)=>n.rooms.some(h=>h.id!==f&&h.points.length>=3&&R(m,h.points));if(t.wall)return!u(l(.4))||!u(l(-.4));let c=R(l(.05),r)?-1:1;return![.1,.25,.4].some(m=>u(l(c*m),t.room_id))}var wo=new Set(["person","device_tracker","zone","camera","scene","script","button","input_button","update","event","image","tts","stt","notify","conversation","automation","calendar","todo"]),Mo=new Set(["light","cover","switch","fan","lock","climate","media_player","binary_sensor","sensor","vacuum","alarm_control_panel","water_heater","input_boolean","humidifier","valve"]),ko=600,fe=n=>n.slice(0,n.indexOf("."));function So(n,t){let e=n.states[t];return!t.startsWith("sensor.")||!e||e.attributes.state_class!=="measurement"?!1:Number.isFinite(Number(e.state))||e.state==="unavailable"||e.state==="unknown"}var Ln=new Set(["geocoded_location","location"]),Ro=/location|address|geocoded|ssid|bssid|standort|adresse/i;function Eo(n,t){let e=n.states[t]?.attributes??{},r=n.entities?.[t]?.translation_key??"";return Ln.has(String(e.device_class??""))||Ln.has(r)||"latitude"in e||"longitude"in e?!0:e.unit_of_measurement||e.state_class?!1:Ro.test(`${t} ${String(e.friendly_name??"")} ${r}`)}function Dn(n){let t=n.show_rules;return[t?.icon,t?.card].flatMap(e=>Array.isArray(e?.conditions)?e.conditions:[]).flatMap(e=>e?.type==="state"&&typeof e.entity=="string"?[e.entity]:[])}function $o(n){let t=new Set,e=r=>{r&&(r.startsWith("person.")||r.startsWith("device_tracker."))&&t.add(r)};for(let r of n.floors){for(let o of r.furniture)[o.show_when?.entity,...Dn(o)].forEach(e);for(let o of r.placements)Dn(o).forEach(e)}return[...t]}function Bn(n){let t=new Set;for(let e of Object.values(n.states))if(e.entity_id.startsWith("person.")&&Array.isArray(e.attributes.device_trackers))for(let r of e.attributes.device_trackers)typeof r=="string"&&t.add(r);return t}function Ao(n,t=Bn(n)){let e=new Set;for(let r of t){let o=n.entities?.[r]?.device_id;o&&e.add(o)}return e}function de(n,t,e,r=ko){let o=new Set(t.presence.flatMap(g=>[g.person,g.sensor]).filter(g=>!!g)),i=Bn(n);for(let g of i)o.add(g);let s=Ao(n,i),a=new Set($o(t)),l=new Set([...e.cars??[],...a].filter(g=>(a.has(g)||g.startsWith("device_tracker.")&&!o.has(g))&&!!n.states[g])),u=new Set(t.floors.flatMap(g=>g.rooms.map(b=>b.area_id)).filter(g=>!!g)),c=[];for(let[g,b]of Object.entries(n.entities??{})){if(!b.area_id&&b.device_id){let M=n.devices?.[b.device_id];if(!M?.area_id||!u.has(M.area_id))continue}else if(!b.area_id||!u.has(b.area_id))continue;b.hidden||b.entity_category||!Mo.has(fe(g))||c.push(g)}let m=Object.keys(n.states).filter(g=>g.startsWith("weather.")),f=t.floors.flatMap(g=>g.placements.filter(b=>b.entity_id.startsWith("camera.")).flatMap(b=>ue(n,b.entity_id))),h=[...new Set([...l,...e.entities,...f,"sun.sun",...t.settings.weather_entity?[t.settings.weather_entity]:[],...t.settings.outage_entity?[t.settings.outage_entity]:[],...m.slice(0,1),...c])],p=[],d=h.filter(g=>{if(!g.includes(".")||!n.states[g])return!1;if(l.has(g))return!0;if(wo.has(fe(g))||o.has(g))return!1;let b=n.entities?.[g]?.device_id;return b&&s.has(b)||Eo(n,g)?(p.push(g),!1):!0}),_=d.slice(0,r),x=_.filter(g=>So(n,g)),y=new Set(x);return{entities:_.filter(g=>!y.has(g)),stats:x,overflow:d.slice(r),cars:_.filter(g=>l.has(g)),hidden:p}}var Wn={smoke:"smoke",gas:"gas",carbon_monoxide:"co",moisture:"water"},To=new Set(["washer","dryer","dishwasher"]);function Fo(n,t){return t.type!=="door"||t.wall||t.style&&!ce.has(t.style)?!1:(!!t.style||n.rooms.some(e=>e.id===t.room_id))&&Vn(n,t)}function me(n,t,e){let r=new Map,o=new Map(e.furniture);for(let i of t.floors)for(let s of i.furniture){if(!To.has(s.type))continue;let a=o.get(s.id)?.power,l=i.placements.find(c=>n.states[c.entity_id]?.attributes.device_class==="power"&&Math.hypot(c.x-s.x,c.z-s.z)<=1.2)?.entity_id,u=a??l;u&&!r.has(u)&&r.set(u,s)}return r}function Un(n,t,e,r){let o=new Map,i=(a,l)=>{a&&r.has(a)&&!o.has(a)&&o.set(a,l)},s=new Map(e.openings);for(let a of t.floors)for(let l of a.openings){let u=s.get(l.id);if(u)if(l.type==="garage")for(let c of[u.contact,u.cover])i(c,"garage");else if(l.type==="door"){if(Fo(a,l))for(let c of[u.contact,u.contact2])i(c,"door")}else[u.contact,u.tilt,u.contact2,u.tilt2].filter(m=>!!m&&r.has(m)).forEach((m,f)=>i(m,f?"window_more":"window"))}for(let a of me(n,t,e).keys())i(a,"washer");for(let a of t.floors)for(let l of a.placements)if(l.entity_id.startsWith("camera."))for(let u of ue(n,l.entity_id))i(u,"camera");for(let a of r){if(o.has(a))continue;let l=fe(a),u=String(n.states[a]?.attributes.device_class??"");l==="lock"?i(a,"lock"):l==="alarm_control_panel"?i(a,"alarm"):l==="vacuum"?i(a,"robot"):l==="weather"?i(a,"weather"):l==="cover"&&(u==="garage"||u==="gate")?i(a,"garage"):l==="binary_sensor"&&(Wn[u]?i(a,Wn[u]):u==="garage_door"?i(a,"garage"):u==="motion"&&i(a,"motion"))}return o}var Po={light:["brightness","color_mode","rgb_color","color_temp_kelvin"],cover:["current_position","current_tilt_position"],climate:["hvac_action","current_temperature","temperature"],media_player:["media_title","media_artist","app_name","source","volume_level"],weather:["cloud_coverage","wind_speed","wind_speed_unit"],vacuum:["current_room"],fan:[],alarm_control_panel:[],lock:[],water_heater:[]};function zo(n,t){if(n==="rgb_color")return Array.isArray(t)&&t.every(e=>typeof e=="number")?t.map(e=>Math.round(e)):null;if(typeof t!="number"||!Number.isFinite(t))return t;switch(n){case"brightness":return Math.max(0,Math.min(255,Math.round(Math.round(t/255*50)*2*255/100)));case"color_temp_kelvin":return Math.round(t/50)*50;case"current_position":case"current_tilt_position":case"cloud_coverage":return Math.round(t);case"volume_level":return Math.round(Math.round(t*20)*5)/100;case"current_temperature":case"temperature":case"wind_speed":return Math.round(t*10)/10;default:return t}}function Oo(n){return n==="home"||n==="unavailable"||n==="unknown"?n:"not_home"}function pe(n){let t=n.entity_id.slice(0,n.entity_id.indexOf("."));if(t==="device_tracker"||t==="person")return{s:Oo(n.state),a:null};let e=Po[t];if(!e?.length)return{s:n.state,a:null};let r={};for(let o of e){let i=n.attributes[o];if(i==null)continue;let s=zo(o,i);s!=null&&(r[o]=s)}return{s:n.state,a:Object.keys(r).length?r:null}}var he=3e5,Kn=2e4,Io=[6e4,he,15*6e4,36e5],No=(n,t)=>n.startsWith("sensor.")&&t.state!==""&&Number.isFinite(Number(t.state));function Co(n,t){let e=[];for(let r of n){let o=e[e.length-1];o&&Math.floor(o.t/t)===Math.floor(r.t/t)?e[e.length-1]=r:e.push(r);let i=e[e.length-2];i&&i.k===e[e.length-1].k&&e.pop()}return e}var Rt=class{ids;seen=new Map;lastKey=new Map;startStates;startedAt;seeded=new Set;rows=new Map;count=0;constructor(t,e,r=Date.now()){this.ids=t,this.startStates=e,this.startedAt=r;for(let o of t)this.seen.set(o,e[o]),e[o]&&this.lastKey.set(o,O(pe(e[o])))}get pending(){return this.count}record(t,e){for(let r of this.ids){let o=t[r];if(o===this.seen.get(r)||(this.seen.set(r,o),!o))continue;let i=pe(o),s=O(i);if(this.lastKey.get(r)===s)continue;let a=this.rows.get(r),l=a?.[a.length-1],u=Date.parse(o.last_updated??o.last_changed??""),c=Math.max(Number.isFinite(u)?Math.min(e,u):e,l?.t??-1/0);if(l&&No(r,o)&&Math.floor(l.t/he)===Math.floor(c/he)){a[a.length-1]={t:c,v:i,k:s},this.lastKey.set(r,s);continue}this.lastKey.set(r,s),a?a.push({t:c,v:i,k:s}):this.rows.set(r,[{t:c,v:i,k:s}]),this.count++}this.count>Kn&&this.compact()}compact(){for(let t of Io){let e=0;for(let[r,o]of this.rows){let i=Co(o,t);this.rows.set(r,i),e+=i.length}if(this.count=e,e<=Kn/2)return}}flush(t,e){let r=0,o=0;for(let i of this.ids){if(this.seeded.has(i)||t.tracks.has(i)||t.series.has(i))continue;this.seeded.add(i);let s=this.startStates[i],a=[...s?[{t:this.startedAt,v:pe(s)}]:[],...this.rows.get(i)??[]],l=vn(i,a);this.rows.delete(i),l&&(t.tracks.set(i,l),t.missing.delete(i),o++,r+=l.times.length)}for(let[i,s]of this.rows){let a=t.tracks.get(i);if(a){r+=te(a,s);continue}let l=t.series.get(i);l&&(r+=xn(l,s.map(u=>({t:u.t,value:Number(u.v.s)}))))}return this.rows=new Map,this.count=0,t.end=Math.max(t.end,e),{added:r,created:o}}};function jn(n,t,e){if(!(t.state==="opening"||t.state==="closing")||t.pos===null||!e||e.pos===null)return t.pos;let o=e.t-t.t;return!(o>0)||o>18e4||n<=t.t?t.pos:n>=e.t?e.pos:Math.round(t.pos+(e.pos-t.pos)*(n-t.t)/o)}var k=Math.PI/180;function Et(n,t,e){let r=(e/864e5+24405875e-1-2451545)/36525,o=(280.46646+r*(36000.76983+r*3032e-7))%360,i=357.52911+r*(35999.05029-1537e-7*r),s=.016708634-r*(42037e-9+1267e-10*r),a=Math.sin(i*k)*(1.914602-r*(.004817+14e-6*r))+Math.sin(2*i*k)*(.019993-101e-6*r)+Math.sin(3*i*k)*289e-6,l=125.04-1934.136*r,u=o+a-.00569-.00478*Math.sin(l*k),m=23+(26+(21.448-r*(46.815+r*(59e-5-r*.001813)))/60)/60+.00256*Math.cos(l*k),f=Math.asin(Math.sin(m*k)*Math.sin(u*k)),h=Math.tan(m/2*k)**2,p=4/k*(h*Math.sin(2*o*k)-2*s*Math.sin(i*k)+4*s*h*Math.sin(i*k)*Math.cos(2*o*k)-.5*h*h*Math.sin(4*o*k)-1.25*s*s*Math.sin(2*i*k)),_=(((e/6e4%1440+1440)%1440+p+4*t)%1440+1440)%1440,x=(_/4<0?_/4+180:_/4-180)*k,y=n*k,g=Math.min(1,Math.max(-1,Math.sin(y)*Math.sin(f)+Math.cos(y)*Math.cos(f)*Math.cos(x))),b=Math.acos(g),M=90-b/k;M+=Ho(M);let $=Math.cos(y)*Math.sin(b),q=180;if(Math.abs($)>1e-9){let Se=Math.acos(Math.min(1,Math.max(-1,(Math.sin(y)*Math.cos(b)-Math.sin(f))/$)))/k;q=x>0?(Se+180)%360:(540-Se)%360}return{elevation:M,azimuth:q}}function Ho(n){if(n>85)return 0;let t=Math.tan(n*k);return(n>5?58.1/t-.07/t**3+86e-6/t**5:n>-.575?1735+n*(-518.2+n*(103.4+n*(-12.79+n*.711))):-20.772/t)/3600}function ge(n,t,e){return Et(n,t,e).elevation<-.833}function Gn(n,t,e,r,o=5*6e4){let i=[],s=null;for(let a=e;a<=r;a+=o){let l=ge(n,t,a);l&&s===null&&(s=a),!l&&s!==null&&(i.push([s,a]),s=null)}return s!==null&&i.push([s,r]),i}var Tt=class extends Error{constructor(t){super(`Time travel is read-only: ${t}`),this.name="ReplayReadOnly"}},Vo=new Set(["home_3d/building/get","home_3d/image/get","home_3d/packs/list","home_3d/timetravel/history","config/area_registry/list","history/history_during_period","recorder/statistics_during_period"]),Lo=new Set(["home_3d/building/subscribe"]),be={light:["brightness","color_mode","rgb_color","color_temp_kelvin","color_temp","hs_color","xy_color","rgbw_color","rgbww_color","effect"],cover:["current_position","current_tilt_position"],climate:["hvac_action","current_temperature","temperature","target_temp_high","target_temp_low","current_humidity","preset_mode","fan_mode"],media_player:["media_title","media_artist","media_album_name","app_name","app_id","source","volume_level","is_volume_muted","entity_picture","media_content_id","media_duration","media_position","media_position_updated_at","media_series_title","media_season","media_episode","media_channel"],weather:["cloud_coverage","wind_speed","wind_speed_unit","temperature","humidity","pressure","wind_bearing","visibility","dew_point","uv_index","apparent_temperature","precipitation"],fan:["percentage","preset_mode","oscillating","direction"],vacuum:["battery_level","status","fan_speed"],water_heater:["current_temperature","temperature","operation_mode"],humidifier:["humidity","current_humidity","mode"],alarm_control_panel:["changed_by"],lock:["changed_by"],device_tracker:["latitude","longitude","gps_accuracy","altitude","course","speed","vertical_accuracy","battery_level","ip","host_name","mac","zone","in_zones"],sun:["elevation","azimuth","rising","next_rising","next_setting","next_dawn","next_dusk","next_noon","next_midnight"]},Qn=["person.","device_tracker."],ye=n=>n.slice(0,n.indexOf("."));function $t(n,t){if(!t?.some(r=>r in n))return n;let e={...n};for(let r of t)delete e[r];return e}function At(n){throw typeof window<"u"&&window.dispatchEvent(new CustomEvent("fp3d-replay-blocked",{detail:{what:n}})),new Tt(n)}function Do(n,t){let e=n,r={...n,states:t};r.callService=(o,i)=>At(`${o}.${i}`),r.callWS=o=>Vo.has(String(o.type))?n.callWS(o):At(String(o.type)),r.connection={subscribeMessage:(o,i)=>Lo.has(String(i.type))?n.connection.subscribeMessage(o,i):Promise.reject(new Tt(String(i.type)))};for(let o of["callApi","callApiRaw"]){let i=e[o];typeof i=="function"&&(r[o]=(s,...a)=>String(s).toUpperCase()==="GET"?i.call(n,s,...a):At(`${s} ${String(a[0])}`))}for(let o of["sendWS","fetchWithAuth"])o in e&&(r[o]=()=>At(o));return r}var Wo=new Set(["light","switch","input_boolean","binary_sensor","fan"]),Ft=class{timeline;cursor;requested;allowed;trackAt=new Map;location;slots=new Map;steps=new Map;live=null;frozen;base=null;states={};hass=null;pulses=[];constructor(t,e){this.timeline=t,this.cursor=new K(t),this.cursor.tracks.forEach((o,i)=>this.trackAt.set(o.id,i)),this.location=e.location??null,this.frozen=e.states??null;let r=new Set([...e.allowed??[]].filter(o=>o.startsWith("device_tracker.")||o.startsWith("person.")));this.allowed=r,this.requested=[...new Set([...e.requested,...t.tracks.keys(),...t.series.keys()])].filter(o=>r.has(o)||!Qn.some(i=>o.startsWith(i)))}refresh(){let t=this.cursor.t;this.cursor=new K(this.timeline),this.trackAt.clear(),this.cursor.tracks.forEach((e,r)=>this.trackAt.set(e.id,r)),Number.isFinite(t)&&this.cursor.at(t)}hassAt(t,e,r=!0){let o=this.frozen??=t.states,i=!1;if(!this.base){this.base={};for(let[l,u]of Object.entries(o))Qn.some(c=>l.startsWith(c))||(this.base[l]=l.startsWith("camera.")&&u.attributes.entity_picture?{...u,attributes:$t(u.attributes,["entity_picture","access_token"])}:u);i=!0}this.sameContext(t)||(this.live=t,i=!0);let s=!r&&e>this.cursor.t&&Number.isFinite(this.cursor.t)?this.cursor.idx.slice():null;this.cursor.at(e),this.pulses=s?this.findPulses(s):[];let a=[];for(let l of this.requested){let u=this.slots.get(l),c=this.slot(l,e,o[l],u);c!==u&&(this.slots.set(l,c),a.push(l))}if(!i&&!a.length&&this.hass)return this.hass;if(i){this.states={...this.base};for(let l of this.requested){let u=this.slots.get(l);u&&(this.states[l]=u.obj)}}else{this.states={...this.states};for(let l of a)this.states[l]=this.slots.get(l).obj}return this.hass=Do(this.live,this.states),this.hass}findPulses(t){let e=[],r=this.cursor.idx;for(let o=0;o<r.length;o++){let i=t[o],s=r[o];if(i<0||s-i<2)continue;let a=this.cursor.tracks[o];if(!Wo.has(ye(a.id)))continue;let l=a.values[a.vals[i]].s;if(a.values[a.vals[s]].s===l){for(let u=i+1;u<s;u++)if(a.values[a.vals[u]].s!==l){e.push(a.id);break}}}return e}sameContext(t){let e=this.live;if(!e)return!1;if(e===t)return!0;let r=t;for(let o in r)if(o!=="states"&&r[o]!==e[o])return!1;for(let o in e)if(!(o in r))return!1;return!0}slot(t,e,r,o){let i=this.allowed.has(t)?void 0:r,s=this.trackAt.get(t),a=this.timeline.series.get(t),l,u;if(t==="sun.sun"&&this.location){let c=Et(this.location.lat,this.location.lon,e),m=Math.round(c.elevation*2)/2,f=Math.round(c.azimuth*2)/2,h=Et(this.location.lat,this.location.lon,e+6e5).elevation>c.elevation;l=`${m}|${f}|${h}`,u=()=>({entity_id:t,state:c.elevation>-.833?"above_horizon":"below_horizon",attributes:{...$t(i?.attributes??{},be.sun),elevation:m,azimuth:f,rising:h}})}else if(s!==void 0&&this.cursor.idx[s]>=0){let c=this.cursor.tracks[s],m=this.cursor.idx[s],f=c.values[c.vals[m]],h=t.startsWith("cover.")?this.coverPos(c,m,e):null;l=h===null?`${m}`:`${m}:${h}`,u=()=>{let p={...$t(i?.attributes??{},be[ye(t)]),...f.a??{}};h!==null&&(p.current_position=h),t==="sun.sun"&&p.elevation===void 0&&Object.assign(p,{elevation:f.s==="above_horizon"?25:-12,azimuth:180});let d=c.since[m];return d>this.timeline.start?{entity_id:t,state:f.s,attributes:p,last_changed:new Date(d).toISOString()}:{entity_id:t,state:f.s,attributes:p}}}else if(a){let c=V(a,e),m=this.stepOf(t,a,i),f=fn(c,m);l=`n${f}`,u=()=>({entity_id:t,state:f,attributes:i?.attributes??{},last_changed:new Date(e).toISOString()})}else l="none",u=()=>({entity_id:t,state:"unknown",attributes:$t(i?.attributes??{},be[ye(t)])});return o&&o.key===l&&o.attrs===i?.attributes?o:{key:l,attrs:i?.attributes,obj:u()}}coverPos(t,e,r){let o=t.values[t.vals[e]];if(o.s!=="opening"&&o.s!=="closing")return null;let i=a=>typeof a.a?.current_position=="number"?a.a.current_position:null,s=e+1<t.times.length?{t:t.times[e+1],pos:i(t.values[t.vals[e+1]])}:null;return jn(r,{t:t.times[e],state:o.s,pos:i(o)},s)}stepOf(t,e,r){let o=this.steps.get(t);if(o===void 0){let i=e.mean.find(s=>!Number.isNaN(s))??0;o=cn(r?.attributes.unit_of_measurement,this.live?.entities?.[t]?.display_precision,i),this.steps.set(t,o)}return o}rows(t,e,r){let o={};for(let i of t){let s=this.timeline.tracks.get(i);if(!s)continue;let a=[];for(let l=Math.max(0,S(s.times,e));l<s.times.length&&s.times[l]<=r;l++)a.push({s:s.values[s.vals[l]].s,lu:s.times[l]/1e3});a.length&&(o[i]=a)}return o}};var qn=new Set(["cleaning","paused","returning"]),Bo=new Set(["","unknown","unavailable","none","null"]);function Yn(n,t,e){if(!n)return[];let r=u=>n.values[n.vals[u]].s,o=S(n.times,e);if(o<0||!qn.has(r(o)))return[];let i=o;for(;i>0&&qn.has(r(i-1));)i--;let s=n.times[i],a=[],l=u=>{let c=typeof u=="string"?u.trim():"";!Bo.has(c.toLowerCase())&&a[a.length-1]!==c&&a.push(c)};if(t){let u=Math.max(0,S(t.times,s));for(t.times[u]<s-6e4&&u++;u<t.times.length&&t.times[u]<=e;u++)l(t.values[t.vals[u]].s)}else for(let u=i;u<=o;u++)l(n.values[n.vals[u]].a?.current_room);return a}var _e=n=>n.slice(0,n.indexOf("."));function Uo(n,t){let e=n.entities?.[t];return e?e.area_id??(e.device_id?n.devices?.[e.device_id]?.area_id??null:null):null}function xe(n,t){let e=new Map(t.furniture),r=n.floors.flatMap(o=>o.furniture.filter(i=>It(i.type)).map(i=>e.get(i.id)?.entity));return new Set(r.filter(o=>!!o&&o.startsWith("switch.")))}function Xn(n,t,e){let r=[],o=new Map;for(let l of Object.keys(n.entities??{})){let u=Uo(n,l);u&&o.set(u,[...o.get(u)??[],l])}let i=new Map(e.openings),s=new Map(e.furniture),a=xe(t,e);for(let l of t.floors)for(let u of l.rooms){if(u.points.length<3)continue;let c=new Set(u.area_id?o.get(u.area_id)??[]:[]);for(let p of l.placements)R([p.x,p.z],u.points)&&c.add(p.entity_id);for(let p of l.furniture){let d=s.get(p.id);d?.entity&&R([p.x,p.z],u.points)&&c.add(d.entity)}let m=[];for(let p of l.openings){if(p.room_id!==u.id)continue;let d=i.get(p.id),_=d?[d.contact,d.tilt,d.contact2,d.tilt2].filter(x=>!!x):[];for(let x of _)c.add(x);_.length&&p.type!=="door"&&p.type!=="garage"&&m.push(_)}let f=[...c].filter(p=>!!n.states[p]),h=p=>n.states[p]?.attributes.device_class;r.push({floorId:l.id,roomId:u.id,name:u.name,lights:f.filter(p=>_e(p)==="light"||a.has(p)),windows:m,climates:f.filter(p=>_e(p)==="climate"),temps:f.filter(p=>_e(p)==="sensor"&&h(p)==="temperature"),all:f})}return r}function Zn(n){let t=new Map;for(let e of n)for(let r of e.all)t.has(r)||t.set(r,e);return t}var ve=36e5;function lt(n,t,e){let r=n.map(([i,s])=>[Math.max(i,t),Math.min(s,e)]).filter(([i,s])=>s>i);r.sort((i,s)=>i[0]-s[0]);let o=[];for(let i of r){let s=o[o.length-1];s&&i[0]<=s[1]?s[1]=Math.max(s[1],i[1]):o.push([i[0],i[1]])}return o}var Pt=n=>n.reduce((t,[e,r])=>t+(r-e),0);function Ko(n,t,e){let r=[],o=null;for(let i=0;i<n.times.length;i++){let s=t(n.values[n.vals[i]]);s&&o===null&&(o=n.times[i]),!s&&o!==null&&(r.push([o,n.times[i]]),o=null)}return o!==null&&e>o&&r.push([o,e]),r}function tr(n,t,e,r,o=2*ve){let i=lt(t.flatMap(l=>{let u=n.tracks.get(l);return u?G(u,D,n.end):[]}),e,r);if(!t.some(l=>n.tracks.has(l)))return[];let s=[],a=e;for(let[l,u]of i)l-a>=o&&s.push([a,l]),a=Math.max(a,u);return r-a>=o&&s.push([a,r]),s}function er(n){for(let t=n.length-1;t>=0;t--){let[e,r]=n[t],o=0;for(let i=e;i<r;i+=6e5){let s=j(i);s>=7&&s<22&&(o+=Math.min(6e5,r-i))}if(o>=ve)return[e,r]}return null}var Jn=["alarm","door","window","window_open","light_on","motion","appliance"];function nr(n){let{timeline:t,roles:e,events:r,from:o,to:i}=n,s=[],a=new Map,l=(c,m,f)=>{let h=`${c}:${m}`,p=a.get(h);if(p)p.count++,p.t=Math.min(p.t,f);else{let d={kind:c,entity:m,t:f,count:1,ms:0};a.set(h,d),s.push(d)}};for(let c of r)c.t<o||c.t>i||(_t.has(c.kind)||c.kind==="rain"?s.push({kind:"alarm",entity:c.entity,t:c.t,count:1,ms:0,event:c.kind}):c.kind==="door"||c.kind==="garage"||c.kind==="lock"?l("door",c.entity,c.t):c.kind==="window"?l("window",c.entity,c.t):(c.kind==="washer"||c.kind==="robot_done")&&s.push({kind:"appliance",entity:c.entity,t:c.t,count:1,ms:0,event:c.kind}));for(let c of n.motion){let m=t.tracks.get(c);if(m){for(let f of st(m))f.from!==null&&f.t>=o&&f.t<=i&&f.to==="on"&&f.from!=="on"&&!it.has(f.from)&&l("motion",c,f.t);if(m.dropped)for(let f of m.dropped)f>=o&&f<=i&&l("motion",c,f)}}let u=(c,m,f,h)=>{let p=lt(f,o,i),d=Pt(p);(d>=h||p.length&&p[p.length-1][1]>=i&&d>=6e4)&&s.push({kind:c,entity:m,t:p[0][0],count:p.length,ms:d})};for(let c of n.lights){let m=t.tracks.get(c);m&&u("light_on",c,G(m,jo,t.end),15*6e4)}for(let[c,m]of e){if(m!=="window"&&m!=="window_more")continue;let f=t.tracks.get(c);f&&u("window_open",c,G(f,D,t.end),30*6e4)}return s.sort((c,m)=>Jn.indexOf(c.kind)-Jn.indexOf(m.kind)||(c.kind==="light_on"||c.kind==="window_open"?m.ms-c.ms:c.t-m.t))}var jo=new Set(["on"]);function Go(n,t,e,r){let o=1/0,i=-1/0,s=n.series.get(t);if(s)for(let a=0;a<s.mean.length;a++){let l=s.start+(a+.5)*s.step,u=s.mean[a];l<e||l>r||Number.isNaN(u)||(o=Math.min(o,u),i=Math.max(i,u))}else{let a=n.tracks.get(t);if(a)for(let l=Math.max(0,S(a.times,e));l<a.times.length&&a.times[l]<=r;l++){let u=Number(a.values[a.vals[l]].s);Number.isFinite(u)&&(o=Math.min(o,u),i=Math.max(i,u))}}return Number.isFinite(o)?[o,i]:null}function rr(n,t,e,r,o=null){let i=Math.min(r,n.end),s=[],a=(l,u)=>l.flatMap(c=>{let m=n.tracks.get(c);return m?Ko(m,u,n.end):[]});for(let l of t){let u=Pt(lt(a(l.lights,p=>p.s==="on"),e,i)),c=Pt(lt(a(l.windows.flat(),p=>D.has(p.s)),e,i)),m=Pt(lt(a(l.climates,p=>p.a?.hvac_action==="heating"),e,i)),f=null,h=null;for(let p of l.temps){let d=Go(n,p,e,i);d&&(f=f===null?d[0]:Math.min(f,d[0]),h=h===null?d[1]:Math.max(h,d[1]))}(u||c||m||f!==null)&&s.push({roomId:l.roomId,name:l.name,lightMs:u,windowMs:c,heatMs:m,tMin:f,tMax:h})}return{from:e,to:r,rooms:s,energy:o}}function Qo(n,t,e){let r=n.series.get(t);if(r){let s=V(r,e);return Number.isFinite(s)?String(s):null}let o=n.tracks.get(t);if(!o)return null;let i=S(o.times,e);return i<0?null:o.values[o.vals[i]].s}function or(n,t,e,r,o,i){let s={};for(let a of o){let l=Qo(n,a,i);l!==null&&(s[a]={entity_id:a,state:l,attributes:t[a]?.attributes??{}})}return Ce({states:s},e,[],r)}function ir(n,t){let e=n.energy;return[...new Set([e.grid,e.solar,e.battery,e.battery_soc,e.consumption,...(e.systems??[]).flatMap(r=>[r.grid,r.solar,r.battery,r.battery_soc]),t.grid,t.gridExport,...t.solar,...t.battery,...t.charge,...t.soc].filter(r=>!!r))]}function sr(n,t,e,r=3e5){let o=0,i=0,s=0,a=0,l=!1,u=r/ve/1e3;for(let c=t+r/2;c<e;c+=r){let m=n(c);m.solar===null&&m.grid===null&&m.consumption===null||(l=!0,o+=Math.max(0,m.solar??0)*u,i+=Math.max(0,m.grid??0)*u,s+=Math.max(0,-(m.grid??0))*u,a+=Math.max(0,m.consumption??0)*u)}return l?{pv:o,imp:i,exp:s,use:a,self:a>0?Math.min(1,Math.max(0,1-i/a)):null}:null}var A=24*36e5,we=150,Me=250,qo=10*1024*1024,Yo=6e4,Xo=6e4,ar=1e4;function Q(n,t){try{return t!==void 0&&localStorage.setItem(`fp3d-tt-${n}`,t),localStorage.getItem(`fp3d-tt-${n}`)}catch{return null}}var ke=class{hass=null;replay;state="loading";error=null;progress=0;playback=null;timeline=null;events=[];allEvents=[];names=new Map;gaps=[];nights=[];rooms=[];roomOf=new Map;opts;end;range;loadingDay=null;full=!1;version=0;follow=Q("follow")==="1";stopImportant=Q("stop")!=="0";lastClosed;t;live;startStates;replayer=null;roles=new Map;weather=null;devices=null;energyIds=[];requested=[];cars=[];liveLog=null;quality;low;timer;last=0;followAt=0;eventsAt=0;flushedAt=0;derivePending=!1;gapsTo=0;wanted=null;needFrom=null;olderRunning=!1;disposed=!1;daySummaries=new Map;listeners=new Set;onVisible=()=>{document.hidden||!this.playback?.playing||(this.last=performance.now(),this.schedule())};constructor(t){this.opts=t,this.live=t.live,this.startStates=t.live.states,this.quality=t.quality,this.low=t.spec.low,this.t=t.t,ne(ee(t.live)),this.end=Date.now(),this.range=t.range==="7d"?"7d":"24h";let e=Number(Q("closed"));this.lastClosed=Number.isFinite(e)&&e>0&&e<this.end?e:null;let r=this;this.replay={t:this.end,seek:0,pulses:[],focus:null,focusSeq:0,rows:(o,i,s)=>r.replayer?.rows(o,i,s)??{},listen:o=>r.listen(o),stats:(o,i,s)=>r.timeline?Mn(r.timeline,o,i,s):{},robotRooms:(o,i)=>r.timeline?Yn(r.timeline.tracks.get(o),i?r.timeline.tracks.get(i):void 0,r.replay.t):[],setQuality:(o,i)=>r.setQuality(o,i)},document.addEventListener("visibilitychange",this.onVisible),this.load()}listen(t){return this.listeners.add(t),()=>this.listeners.delete(t)}notify(){for(let t of this.listeners)t()}get playing(){return!!this.playback?.playing}get maxDays(){return(this.quality==="low"||this.low)&&this.opts.range!=="7d"?2:7}get start(){return this.end-(this.range==="7d"?this.maxDays:1)*A}get recorderStart(){let t=this.timeline?.keepDays;return typeof t=="number"&&t>0?this.end-t*A:null}get atNow(){let t=this.playback;return!!t&&!t.playing&&t.t>=t.end-1e3&&Date.now()-t.end<12e4}get location(){let t=this.live.config;return typeof t?.latitude=="number"&&typeof t?.longitude=="number"?{lat:t.latitude,lon:t.longitude}:null}get energy(){return!!this.opts.spec.energy&&this.energyIds.length>0}async fetchWindow(t,e,r){let o=de(this.live,this.opts.building,this.opts.spec),i=Math.max(1,Math.ceil(o.entities.length/we),Math.ceil(o.stats.length/Me)),s=[];for(let a=0;a<i;a++){let l=o.entities.slice(a*we,(a+1)*we),u=o.stats.slice(a*Me,(a+1)*Me),c={type:"home_3d/timetravel/history",start_time:t/1e3,end_time:e/1e3,entity_ids:l,statistic_ids:u},m=o.cars.filter(f=>l.includes(f));if(m.length&&(c.car_trackers=m),s.push(await this.live.callWS(c)),this.disposed)return null;r?.((a+1)/i)}return mn(s)}async load(){this.state="loading",this.error=null,this.progress=0,this.notify();let{building:t,spec:e}=this.opts,r=this.live,o=de(r,t,e),i;try{i=await this.fetchWindow(this.end-A,this.end,u=>{this.progress=u,this.notify()})}catch(u){if(this.disposed)return;let c=u;this.state="error",this.error=c?.code??c?.message??String(u),this.notify();return}if(!i)return;let s=t.presence.flatMap(u=>[u.sensor]).filter(u=>!!u);this.requested=[...o.entities,...o.stats,...o.overflow,...o.hidden,...s],this.cars=o.cars;let a=new Map(e.furniture);this.devices=e.energy?Ct(t,u=>a.get(u.id)?.power??null):null,this.energyIds=this.devices?ir(t,this.devices):[],this.rooms=Xn(r,t,e),this.roomOf=Zn(this.rooms);for(let[u,c]of me(r,t,e))this.names.set(u,c.name||this.t(`furn_${c.type}`));this.setTimeline(i);let l=typeof this.opts.at=="number"?this.opts.at:kt(this.opts.at??null,this.end);this.playback=new wt(i.start,this.end,l??this.end-36e5,this.opts.speed??void 0,this.range==="7d"?se:Mt),this.liveLog=new Rt([...o.entities,...o.stats,...o.overflow],this.startStates,this.end),this.liveLog.record(this.live.states,Date.now()),this.flushedAt=Date.now(),this.state="ready",this.apply(!0),this.range==="7d"&&this.loadOlder()}setTimeline(t){let{building:e,spec:r}=this.opts,o=this.live,i=new Set([...t.tracks.keys(),...t.series.keys()]);this.roles=Un(o,e,r,i),gn(t)>yn&&_n(t,this.motion()),this.timeline=t,this.version++,this.daySummaries.clear(),this.replayer=new Ft(t,{requested:this.requested,location:this.location,states:this.startStates,allowed:this.cars}),this.weather??=[e.settings.weather_entity,...Object.keys(o.states).filter(s=>s.startsWith("weather."))].find(s=>!!s&&i.has(s))??null,this.findEvents(),this.gaps=Jt(t),this.gapsTo=t.end,this.updateNights()}findEvents(){let t=this.timeline;if(!t)return;let{building:e,spec:r}=this.opts,o=this.devices,i=o&&r.energy?{solar:e.energy.solar?[e.energy.solar]:o.solar,soc:e.energy.battery_soc?[e.energy.battery_soc]:o.soc,sunDown:l=>this.sunDown(l)}:null,s=e.settings.outage_entity,a=s&&this.live.states[s]?{id:s,attributes:this.live.states[s].attributes}:null;this.allEvents=En({timeline:t,roles:this.roles,weather:this.weather,energy:i,outage:a}),this.events=this.allEvents.filter(l=>!Rn.has(l.kind))}sunDown(t){let e=this.location;if(e)return ge(e.lat,e.lon,t);let r=this.timeline?.tracks.get("sun.sun"),o=r?S(r.times,t):-1;return!!r&&o>=0&&r.values[r.vals[o]].s==="below_horizon"}shownEvents(t=!1){let e=this.playback,r=t?this.allEvents:this.events;return e?In(r,Math.max(e.start,this.start),this.end):r}motion(){return[...this.roles].filter(([,t])=>t==="motion"||t==="camera").map(([t])=>t)}updateNights(){let t=this.location;this.nights=t?Gn(t.lat,t.lon,this.start,this.end):this.sunNights()}async loadOlder(){if(!this.olderRunning){this.olderRunning=!0;try{for(;!this.disposed&&this.timeline&&!this.full;){let t=this.timeline.start,e=Math.min(this.range==="7d"?this.start:1/0,this.needFrom??1/0);if(t<=e+6e4)break;let r=this.recorderStart;if(r!==null&&t<=r||this.timeline.oldest!==null&&this.timeline.oldest>this.timeline.start)break;this.loadingDay=t-A,this.notify();let o;try{o=await this.fetchWindow(t-A,t)}catch(l){console.warn("Home 3D: time travel could not load an older day",l);break}if(!o||this.disposed||!this.timeline)return;let i=hn(o,this.timeline);this.setTimeline(i),bn(i)>qo&&(this.full=!0);let s=this.playback;if(!s)continue;s.setRange(Math.max(i.start,this.start),this.end);let a=!1;this.wanted!==null&&this.wanted>=s.start&&(s.seek(this.wanted),this.wanted=null,a=!0),this.apply(!0,a)}}finally{this.olderRunning=!1,this.disposed||(this.loadingDay=null,this.notify())}}}setRange(t){let e=this.playback;if(t===this.range||!e||!this.timeline)return;this.range=t;let r=e.t;e.setRange(Math.max(this.timeline.start,this.start),this.end,t==="7d"?se:Mt),this.updateNights(),e.t!==r?this.apply(!0):this.notify(),t==="7d"&&this.loadOlder()}sunNights(){let t=this.timeline?.tracks.get("sun.sun");if(!t)return[];let e=[],r=null;for(let o=0;o<t.times.length;o++){let i=t.values[t.vals[o]].s==="below_horizon";i&&r===null&&(r=t.times[o]),!i&&r!==null&&(e.push([r,t.times[o]]),r=null)}return r!==null&&e.push([r,this.end]),e}apply(t,e=t){let r=this.playback;if(!r||!this.replayer||this.disposed)return;this.replay.t=r.t,e&&this.replay.seek++;let o=this.replayer.hassAt(this.live,r.t,t);this.replay.pulses=this.replayer.pulses,(o!==this.hass||t)&&(this.hass=o,this.opts.onChange()),this.notify()}setLive(t){this.live=t,ne(ee(t));let e=Date.now();this.liveLog?.record(t.states,e);let r=this.playback,o=!1;if(this.state==="ready"&&r&&this.liveLog&&(this.liveLog.pending&&e-this.flushedAt>=Xo||this.derivePending&&e-this.eventsAt>ar)){let i=!r.playing&&r.t>=r.end-1e3;this.edge(e),i&&r.seek(r.end),this.replay.t=r.t,o=!0}this.replayer&&r&&(this.hass=this.replayer.hassAt(t,r.t)),o&&this.notify()}setQuality(t,e){let r=this.maxDays;this.quality=t,this.low=e;let o=this.playback;if(r===this.maxDays||!o||!this.timeline)return;let i=this.end-this.maxDays*A,s=this.timeline.start<i-6e4;if(s)this.setTimeline(wn(this.timeline,i)),this.full=!1,this.needFrom!==null&&this.needFrom<i&&(this.needFrom=null),this.wanted!==null&&this.wanted<i&&(this.wanted=null);else if(this.range!=="7d")return;let a=o.t;o.setRange(Math.max(this.timeline.start,this.start),this.end),this.updateNights(),s||o.t!==a?this.apply(!0,o.t!==a):this.notify(),this.loadOlder()}play(){let t=this.playback;if(!t)return;let e=t.t>=t.end;t.play(),e&&this.apply(!0),this.last=performance.now(),this.schedule(),this.notify()}pause(){this.playback?.pause(),clearTimeout(this.timer),this.timer=void 0,this.derivePending&&this.derive(Date.now()),this.notify()}toggle(){this.playback?.playing?this.pause():this.play()}seek(t,e=!1){this.playback&&(e&&this.pause(),this.wanted=null,this.playback.seek(t),this.last=performance.now(),this.apply(!0))}step(t){let e=this.playback;if(!e)return;let r=On(this.shownEvents(),e.t,t);this.seek(r?r.t:t>0?e.end:e.start,!0)}goTo(t){this.seek(t.t,!0),this.focusOn(t.entity)}focusOn(t){this.replay.focus=t,this.replay.focusSeq++,this.notify()}yesterday(){let t=this.playback;if(!t)return;let e=t.t-A;e<t.start&&this.range==="24h"&&this.setRange("7d"),this.seek(Math.max(e,t.start),!0),e<t.start&&this.olderRunning&&(this.wanted=e)}setFollow(t){this.follow=t,Q("follow",t?"1":"0"),this.notify()}setStopImportant(t){this.stopImportant=t,Q("stop",t?"1":"0"),this.notify()}nextSpeed(){this.playback?.nextSpeed(),this.notify()}awayOffer(){let t=this.timeline;return t?er(tr(t,this.motion(),t.start,this.end)):null}away(t,e){let r=this.timeline;if(!r)return[];let o=xe(this.opts.building,this.opts.spec);return nr({timeline:r,roles:this.roles,events:this.allEvents,lights:[...r.tracks.keys()].filter(i=>i.startsWith("light.")||o.has(i)),motion:this.motion(),from:t,to:e})}ensureLoaded(t){let e=this.timeline;!e||e.start<=t+6e4||this.needFrom!==null&&this.needFrom<=t||t<this.end-this.maxDays*A-A||(this.needFrom=t,this.loadOlder())}daySummary(t){let e=this.timeline;if(!e||t+A<=e.start||t>e.end)return null;let r=`${t}|${this.version}`,o=this.daySummaries.get(r);if(!o){let i=gt(t),s=Math.max(t,e.start),a=Math.min(i,e.end),l=this.devices,u=this.energy&&l?sr(c=>or(e,this.live.states,this.opts.building,l,this.energyIds,c),s,a):null;o=rr(e,this.rooms,s,a,u),this.daySummaries.set(r,o)}return o}schedule(){clearTimeout(this.timer),this.timer=void 0;let t=this.playback;!t?.playing||this.disposed||document.hidden||(this.timer=setTimeout(()=>{this.timer=void 0;let e=performance.now(),r=Math.min(2e3,e-this.last);this.last=e;let o=t.t;if(t.end-t.t<=Yo+r*t.speed&&this.edge(),t.advance(r)){let i=this.stopImportant&&t.speed>=900?ae(this.allEvents,o,t.t,s=>_t.has(s.kind)):null;if(i){t.seek(i.t),t.pause(),this.apply(!0),this.focusOn(i.entity);return}if(this.apply(!1),this.follow&&e-this.followAt>2500){let s=ae(this.events,o,t.t,()=>!0);s&&(this.followAt=e,this.focusOn(s.entity))}}t.playing?this.schedule():(this.derivePending&&this.derive(Date.now()),this.notify())},zn(this.quality,this.low)))}edge(t=Date.now()){let e=this.playback,r=this.timeline;if(!e||!r||!this.liveLog||t-this.end<1e3&&!this.liveLog.pending&&!this.derivePending)return;let{added:o,created:i}=this.liveLog.flush(r,t);this.flushedAt=t,this.end=t,e.setRange(Math.max(r.start,this.start),t),i&&this.replayer?.refresh(),(o||i)&&(this.derivePending=!0),this.derivePending&&(!e.playing||t-this.eventsAt>ar)&&this.derive(t)}derive(t){let e=this.timeline;if(!e)return;this.derivePending=!1,this.eventsAt=t,this.findEvents();let r=Math.max(e.start,this.gapsTo-30*6e4),o=this.gaps.filter(([a])=>a<r).map(([a,l])=>[a,Math.min(l,r)]),i=Jt(e,void 0,void 0,void 0,r),s=o[o.length-1];s&&i.length&&s[1]>=r&&i[0][0]<=r&&(s[1]=i.shift()[1]),this.gaps=[...o,...i],this.gapsTo=e.end,this.updateNights(),this.version++,this.daySummaries.clear()}exit(){this.opts.onExit()}dispose(){!this.disposed&&this.state==="ready"&&Q("closed",String(Date.now())),this.disposed=!0,clearTimeout(this.timer),this.timer=void 0,this.listeners.clear(),this.liveLog=null,document.removeEventListener("visibilitychange",this.onVisible)}};function Nl(n){return new ke(n)}export{qo as MAX_BYTES,ke as Session,Nl as startTimeTravel};
