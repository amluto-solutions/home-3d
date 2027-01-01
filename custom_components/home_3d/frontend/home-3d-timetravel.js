var eo={type:"none",pitch:35,overhang:.4},fs={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...eo}};var en=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);function ee(n){return en.has(n)||!!nn(n)?.light}var no=new Set([...en,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);function H(n,t){let e=!1;for(let r=0,o=t.length-1;r<t.length;o=r++){let[i,s]=t[r],[a,l]=t[o];s>n[1]!=l>n[1]&&n[0]<(a-i)*(n[1]-s)/(l-s)+i&&(e=!e)}return e}var rn={dekad_alarm_clock_10:{parts:11,hands:[{part:3,of:"hour",x:0,y:.3571,at:0},{part:2,of:"minute",x:0,y:.3571,at:90,moved:.2}]},clock_radio:{parts:11,digits:[2,3,4,5]}},ro=/clock|uhr|klok|klock|horloge|pendule|reloj|orologi|rel[oó]gio|zegar|kello|ceas|hodin|(^|\W)[oó]ra|(^|\W)ura(\W|$)|[时時][钟鐘]|[钟鐘]$/i;function oo(n,t,e,r){if(n.rot||n.bind)return null;let o=(l,u)=>[(n.x+l*n.w)*e,(n.y+n.h/2+u*n.h)*r],i,s;if(n.shape==="box"||n.shape==="rbox"){let[l,u]=[n.w*e,n.h*r];i=l>u?[o(-.5,0),o(.5,0)]:[o(0,-.5),o(0,.5)],s=Math.min(l,u)}else if(n.shape==="poly"&&n.axis==="z"&&n.pts?.length===4){let l=n.pts.map(([d,h])=>o(d,h)),u=d=>Math.hypot(l[d][0]-l[(d+1)%4][0],l[d][1]-l[(d+1)%4][1]),c=d=>[(l[d][0]+l[(d+1)%4][0])/2,(l[d][1]+l[(d+1)%4][1])/2],p=u(0)<u(1)?0:1;i=[c(p),c(p+2)],s=u(p)}else return null;let a=Math.hypot(i[0][0]-i[1][0],i[0][1]-i[1][1]);return a>s*2.5?{part:t,ends:i,long:a,thin:s}:null}function io(n){let[t,,e]=n.size,r=n.parts.flatMap((i,s)=>oo(i,s,t,e)??[]),o=n.parts.filter(i=>i.axis==="z"&&(i.shape==="cyl"||(i.pts?.length??0)>=12)).sort((i,s)=>i.w-s.w);for(let i of o){let s=[i.x*t,(i.y+i.h/2)*e],a=([d,h])=>Math.hypot(d-s[0],h-s[1]),l=r.flatMap(d=>{let[h,m]=a(d.ends[0])<a(d.ends[1])?d.ends:[d.ends[1],d.ends[0]],[f,y]=[(m[0]-h[0])/d.long,(m[1]-h[1])/d.long],[w,k]=[s[0]-h[0],s[1]-h[1]],g=w*f+k*y;if(Math.abs(w*y-k*f)>Math.max(d.thin*.75,d.long*.06)||g<d.long*-.25||g>d.long*.35)return[];let b=Math.atan2(m[0]-h[0],m[1]-h[1])*180/Math.PI;return{part:d.part,reach:a(m),at:(b+360)%360,color:n.parts[d.part].color}});if(l.length!==2||l[0].color!==l[1].color)continue;let[u,c]=l.sort((d,h)=>d.reach-h.reach);if(c.reach<u.reach*1.05)continue;let p={x:i.x,y:i.y+i.h/2};return[{part:u.part,of:"hour",...p,at:u.at},{part:c.part,of:"minute",...p,at:c.at}]}return null}var on=new WeakMap;function sn(n){if(!n.parts)return n;let t=on.get(n.parts);return t===void 0&&on.set(n.parts,t=so(n)),t??n}function so(n){let t=Object.prototype.hasOwnProperty.call(rn,n.id)?rn[n.id]:void 0,e=t?.parts===n.parts.length?t:void 0,r=e?e.hands:ro.test(`${n.id} ${Object.values(n.name??{}).join(" ")}`)?io(n):null;if(!r&&!e)return null;let o=n.parts.slice();for(let{part:i,moved:s,...a}of r??[])o[i]={...o[i],...s===void 0?{}:{x:s},hand:a};return e?.digits?.forEach((i,s)=>{let{bind:a,...l}=o[i];o[i]={...l,digit:s+1}}),{...n,parts:o}}var ne=new Map,ao=new Map,un=new Map;var an=0;function lo(n){return ao.get(n)??n}function uo(n){return Array.isArray(n.parts)}function cn(n){return n.startsWith("pack:")}var co={meter:"meter",consumer_unit:"meter",energy_monitor:"meter",inverter:"inverter",home_battery:"home_battery",power_station:"home_battery",ev_charger:"wallbox",solar_panel:"solar"},ln=new Map;function Z(n){let t=ln.get(n);if(t&&t.v===an)return t.role;let e=po(n);return ln.set(n,{v:an,role:e}),e}function po(n){if(n==="meter"||n==="inverter"||n==="home_battery"||n==="wallbox")return n;let t=J(n),e=t?.family?co[t.family]??(/^ev_charger_/.test(t.family)?"wallbox":null):null;return e==="meter"&&(t.tags??[]).some(r=>/^(gas|water)$/i.test(r))?null:e}function nn(n){if(!cn(n))return;let t=ne.get(n),e=un.get(n)??(t&&uo(t)?t:void 0);return e&&sn(e)}function J(n){if(cn(n))return un.get(n)??ne.get(n)??ne.get(lo(n))}var dn="grid",re="none",mo="meter",fo=n=>n&&n!=="none"?n:null;function pn(n){return n.floors.flatMap(t=>t.furniture.filter(e=>Z(e.type)==="meter").map(e=>({floor:t,item:e})))}function mn(n){let t=pn(n).filter(({item:a})=>a.fed_by!==re);if(!t.length){let a=pn(n).length?null:n.energy.meter;return a?[{id:mo,item:null,floorId:a.floor_id,x:a.x,z:a.z,parent:null,sensor:null,invert:!1}]:[]}let e=new Set(t.map(({item:a})=>a.id)),r=(t.find(({item:a})=>!a.fed_by||a.fed_by===dn)??t[0]).item.id,o=new Set;for(let a of n.energy.circuits??[])a.board&&o.add(a.board);for(let a of n.floors)for(let l of[...a.furniture,...a.placements])l.board&&o.add(l.board);let i=t.filter(({item:a})=>a.id===r||a.fed_by||o.has(a.id)),s=new Map(i.map(({item:a})=>[a.id,a.id===r||a.fed_by===dn?null:a.fed_by&&e.has(a.fed_by)&&a.fed_by!==a.id?a.fed_by:r]));for(let a of[...s.keys()]){s.get(a)&&!s.has(s.get(a))&&s.set(a,r);let l=new Set([a]);for(let u=s.get(a);u;u=s.get(u)){if(l.has(u)){s.set(a,a===r?null:r);break}l.add(u)}}return i.map(({floor:a,item:l})=>({id:l.id,item:l,floorId:a.id,x:l.x,z:l.z,parent:s.get(l.id)??null,sensor:fo(l.power),invert:!!l.feed_invert})).sort((a,l)=>+(l.id===r)-+(a.id===r))}var ho=new Set(["wheelie_bin","recycling_box","food_caddy"]),go=new Set(["bin","wheelie bin","recycling box","kerbside box","food caddy","bin day"]),bo=/pedal|kitchen bin|bathroom bin|shredder|laundry|toy|bread|pull.?out/,fn=new Set(["mailbox","letterbox","letter box","post box","postbox","parcel box"]);function yo(n){if(n.vehicle)return"car";let t=n.family??"",e=(n.tags??[]).map(o=>o.toLowerCase()),r=(...o)=>o.some(i=>e.includes(i));return n.electric?e.some(o=>fn.has(o))?"mailbox":/dishwasher/.test(t)||r("dishwasher")?"dishwasher":/(^|_)(washing_machine|washer_dryer)$/.test(t)||r("washing machine","washer")?"washer":/(^|_)tumble_dryer$/.test(t)||r("tumble dryer","clothes dryer")?"dryer":/(^|_)(fridge|freezer|wine_cooler)$/.test(t)||r("fridge","freezer","refrigerator","drinks fridge","wine fridge")?"fridge":null:ho.has(t)||e.some(o=>go.has(o))&&![t,...e].some(o=>bo.test(o))?"waste_bin":e.some(o=>fn.has(o))?"mailbox":null}var hn=new WeakMap;function _o(n){if(n==="fridge_smart")return"fridge";let t=J(n);if(!t)return n;let e=hn.get(t);return e===void 0&&hn.set(t,e=yo(t)),e??n}function gn(n){let t=_o(n);return t==="washer"||t==="dryer"||t==="dishwasher"}var Is=15*6e4;var xo=/^(binary_sensor|schedule|input_boolean|switch)\./;function ko(n){return/off[\s_-]?peak|night|cheap|low|economy|e7/i.test(n)}function So(n,t,e){if(xo.test(e))return t?.state==="on";let r=t?.state;if(!r||r==="unavailable"||r==="unknown")return!1;let o=n.cheap_states??[];return o.length?o.some(i=>i.toLowerCase()===r.toLowerCase()):ko(r)}function bn(n,t,e){let r=`${e??""}/kWh`,o=i=>{if(typeof i=="number")return Number.isFinite(i)?{value:i,unit:r}:null;let s=i&&i!=="none"?t[i]:void 0,a=Number(s?.state);return s&&s.state!==""&&Number.isFinite(a)?{value:a,unit:String(s.attributes.unit_of_measurement||r)}:null};if(n.price_mode==="split"){let i=n.rate_entity,s=!!i&&i!=="none"&&So(n,t[i],i);return o(s?n.price_cheap:n.price_peak)}return n.tariff?o(n.tariff):o(n.price_fixed)}function oe(n,t){return n===null?t:t===null?n:n+t}function Mo(n,t){return(t.systems??[]).map(e=>{let r=e.battery_soc?Number(n.states[e.battery_soc]?.state):NaN,o=e.solar?T(n.states[e.solar]):null;return{id:e.id,name:e.name,inverter:e.inverter??null,grid:e.grid?T(n.states[e.grid],e.grid_invert):null,solar:o===null?null:Math.max(0,o),battery:e.battery?T(n.states[e.battery],e.battery_invert):null,soc:Number.isFinite(r)?r:null}})}function Eo(n){let t=new Map,e=new Set(n.map(r=>r.powerEntity));for(let r of n)r.circuit&&r.circuit!==r.powerEntity&&e.has(r.circuit)&&t.set(r.circuit,(t.get(r.circuit)??0)+r.power);return n.map(r=>Math.max(0,r.power-(t.get(r.powerEntity)??0)))}var vt=n=>n&&n!=="none"?n:null;function ie(n,t=e=>vt(e.power)){let e={grid:null,gridExport:null,solar:[],battery:[],charge:[],batteries:[],suns:[],soc:[],feeds:[]},r=new Set(mn(n).slice(1).map(o=>o.id));for(let o of n.floors)for(let i of o.furniture){let s=t(i),a=Z(i.type);if(a==="meter"&&(r.has(i.id)||i.fed_by===re))s&&e.feeds.push(s);else if(a==="meter")e.grid??=s,e.gridExport??=vt(i.export);else if((a==="inverter"||a==="solar")&&s)e.solar.includes(s)||e.solar.push(s),e.suns.push({id:i.id,power:s});else if(a==="home_battery"){s&&!e.battery.includes(s)&&e.battery.push(s);let l=vt(i.charge);l&&!e.charge.includes(l)&&e.charge.push(l),(s||l)&&e.batteries.push({id:i.id,power:s,charge:l});let u=vt(i.soc);u&&!e.soc.includes(u)&&e.soc.push(u)}}return e}function T(n,t=!1){if(!n)return null;let e=Number(n.state);if(!Number.isFinite(e))return null;let r=e*Ao(n.attributes.unit_of_measurement);return t?-r:r}function Ao(n){switch(typeof n=="string"?n.trim():""){case"mW":return .001;case"kW":return 1e3;case"MW":return 1e6;case"GW":return 1e9;case"TW":return 1e12;default:return 1}}function Ro(n,t,e,r){let o=(t.settings.roof.strings??[]).filter(i=>(e===void 0||i.inverter===e)&&!(i.inverter&&r?.has(i.inverter))&&i.entity&&i.entity!=="none").map(i=>T(n.states[i.entity])).filter(i=>i!==null);return o.length?o.reduce((i,s)=>i+Math.max(0,s),0):null}function To(n,t){let e=n.settings.roof.strings??[];return(n.settings.roof.solar??[]).filter(r=>!!r.entity&&r.entity!=="none"&&!t.has(e.find(o=>o.id===r.string)?.inverter??""))}function $o(n,t){return t===null?n:n===null||Math.max(0,n)<5&&t>50?t:n}function yn(n,t,e,r=ie(t)){let o=t.energy,i=o.grid??r.grid,s=i?T(n.states[i],o.grid_invert):null;if(!o.grid&&r.gridExport){let _=Math.max(0,T(n.states[r.gridExport])??0);(s!==null||!i||_>0)&&(s=Math.max(0,s??0)-_)}let a=o.solar?T(n.states[o.solar]):null;if(!o.solar&&r.solar.length){let _=r.solar.map(S=>T(n.states[S])).filter(S=>S!==null);a=_.length?_.reduce((S,$)=>S+$,0):null}let l=new Set((o.systems??[]).filter(_=>_.solar&&_.inverter).map(_=>_.inverter)),u=Ro(n,t,void 0,l),c=u===null?To(t,l):[],p=[...new Set(c.map(_=>_.entity))].map(_=>T(n.states[_])).filter(_=>_!==null),d=u??(p.length?p.reduce((_,S)=>_+Math.max(0,S),0):null),h=a;a=$o(a,d);let m=o.battery?T(n.states[o.battery],o.battery_invert):null;if(!o.battery&&r.batteries.length){let _=r.batteries.map(S=>{if(S.charge){let $=S.power?Math.max(0,T(n.states[S.power])??0):0,te=Math.max(0,T(n.states[S.charge])??0);return $-te}return S.power?T(n.states[S.power],o.battery_invert):null}).filter(S=>S!==null);m=_.length?_.reduce((S,$)=>S+$,0):null}let y=(o.battery_soc?[o.battery_soc]:r.soc).map(_=>Number(n.states[_]?.state)).filter(_=>Number.isFinite(_)),w=Mo(n,o),k=!!i&&s===null||(o.systems??[]).some((_,S)=>!!_.grid&&w[S].grid===null);for(let _ of w)s=oe(s,_.grid),a=oe(a,_.solar),m=oe(m,_.battery),_.soc!==null&&y.push(_.soc);let g=y.length?y.reduce((_,S)=>_+S,0)/y.length:NaN,b=o.tariff?n.states[o.tariff]:void 0,M=Number(b?.state),E=o.consumption?T(n.states[o.consumption]):null;E!==null?E=Math.max(0,E):k?E=null:s!==null||a!==null||m!==null?E=Math.max(0,(s??0)+Math.max(0,a??0)+(m??0)):e.length&&(E=Eo(e).reduce((_,S)=>_+S,0));let P=[],_t=n.states["sun.sun"]?.state!=="below_horizon",Ye=_=>t.floors.some(S=>S.furniture.some($=>(Z($.type)??$.type)===_)),Xe=(_,S,$,te)=>{let Qe=S.filter(X=>!X.power||T(n.states[X.power])===null),[wt,tn]=[Qe.map(X=>X.id),Qe.some(X=>X.power)];$&&wt.length&&wt.length<S.length?P.push({source:_,dead:tn,some:{ids:wt,all:S.length}}):(wt.length||!$&&te)&&P.push({source:_,dead:tn})},Ze=c.map(_=>({id:_.id,power:_.entity})),Je=o.solar?[{id:o.solar,power:o.solar}]:r.suns;_t&&u===null&&Xe("solar",p.length&&a!==h?Ze:Je.length?Je:Ze,a!==null,!!t.settings.roof.solar?.length||Ye("solar"));let to=(o.systems??[]).some(_=>_.battery)?[]:t.floors.flatMap(_=>_.furniture.filter(S=>Z(S.type)==="home_battery"&&!r.batteries.some($=>$.id===S.id)));return Xe("battery",o.battery?[{id:o.battery,power:o.battery}]:[...r.batteries.map(_=>({id:_.id,power:_.power??_.charge})),...to.map(_=>({id:_.id,power:null}))],m!==null,Ye("home_battery")),(s===null||k)&&P.push({source:"grid",dead:k}),{grid:s,solar:a===null?null:Math.max(0,a),battery:m,soc:Number.isFinite(g)?g:null,tariff:o.rates_from==="sensors"?bn(o,n.states,n.config?.currency):b&&Number.isFinite(M)?{value:M,unit:String(b.attributes.unit_of_measurement??"")}:null,consumption:E,...w.length?{systems:w}:{},...P.some(_=>_.dead||_.source!=="grid")?{unread:P}:{}}}var xt=globalThis,kt=xt.ShadowRoot&&(xt.ShadyCSS===void 0||xt.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,se=Symbol(),_n=new WeakMap,it=class{constructor(t,e,r){if(this._$cssResult$=!0,r!==se)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(kt&&t===void 0){let r=e!==void 0&&e.length===1;r&&(t=_n.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),r&&_n.set(e,t))}return t}toString(){return this.cssText}},st=n=>new it(typeof n=="string"?n:n+"",void 0,se),at=(n,...t)=>{let e=n.length===1?n[0]:t.reduce((r,o,i)=>r+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+n[i+1],n[0]);return new it(e,n,se)},wn=(n,t)=>{if(kt)n.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let r=document.createElement("style"),o=xt.litNonce;o!==void 0&&r.setAttribute("nonce",o),r.textContent=e.cssText,n.appendChild(r)}},ae=kt?n=>n:n=>n instanceof CSSStyleSheet?(t=>{let e="";for(let r of t.cssRules)e+=r.cssText;return st(e)})(n):n;var{is:Po,defineProperty:Oo,getOwnPropertyDescriptor:Ho,getOwnPropertyNames:Co,getOwnPropertySymbols:Io,getPrototypeOf:No}=Object,St=globalThis,vn=St.trustedTypes,Lo=vn?vn.emptyScript:"",Fo=St.reactiveElementPolyfillSupport,lt=(n,t)=>n,le={toAttribute(n,t){switch(t){case Boolean:n=n?Lo:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,t){let e=n;switch(t){case Boolean:e=n!==null;break;case Number:e=n===null?null:Number(n);break;case Object:case Array:try{e=JSON.parse(n)}catch{e=null}}return e}},kn=(n,t)=>!Po(n,t),xn={attribute:!0,type:String,converter:le,reflect:!1,useDefault:!1,hasChanged:kn};Symbol.metadata??=Symbol("metadata"),St.litPropertyMetadata??=new WeakMap;var I=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=xn){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let r=Symbol(),o=this.getPropertyDescriptor(t,r,e);o!==void 0&&Oo(this.prototype,t,o)}}static getPropertyDescriptor(t,e,r){let{get:o,set:i}=Ho(this.prototype,t)??{get(){return this[e]},set(s){this[e]=s}};return{get:o,set(s){let a=o?.call(this);i?.call(this,s),this.requestUpdate(t,a,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??xn}static _$Ei(){if(this.hasOwnProperty(lt("elementProperties")))return;let t=No(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(lt("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(lt("properties"))){let e=this.properties,r=[...Co(e),...Io(e)];for(let o of r)this.createProperty(o,e[o])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[r,o]of e)this.elementProperties.set(r,o)}this._$Eh=new Map;for(let[e,r]of this.elementProperties){let o=this._$Eu(e,r);o!==void 0&&this._$Eh.set(o,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let r=new Set(t.flat(1/0).reverse());for(let o of r)e.unshift(ae(o))}else t!==void 0&&e.push(ae(t));return e}static _$Eu(t,e){let r=e.attribute;return r===!1?void 0:typeof r=="string"?r:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let r of e.keys())this.hasOwnProperty(r)&&(t.set(r,this[r]),delete this[r]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return wn(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,r){this._$AK(t,r)}_$ET(t,e){let r=this.constructor.elementProperties.get(t),o=this.constructor._$Eu(t,r);if(o!==void 0&&r.reflect===!0){let i=(r.converter?.toAttribute!==void 0?r.converter:le).toAttribute(e,r.type);this._$Em=t,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(t,e){let r=this.constructor,o=r._$Eh.get(t);if(o!==void 0&&this._$Em!==o){let i=r.getPropertyOptions(o),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:le;this._$Em=o;let a=s.fromAttribute(e,i.type);this[o]=a??this._$Ej?.get(o)??a,this._$Em=null}}requestUpdate(t,e,r,o=!1,i){if(t!==void 0){let s=this.constructor;if(o===!1&&(i=this[t]),r??=s.getPropertyOptions(t),!((r.hasChanged??kn)(i,e)||r.useDefault&&r.reflect&&i===this._$Ej?.get(t)&&!this.hasAttribute(s._$Eu(t,r))))return;this.C(t,e,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:r,reflect:o,wrapped:i},s){r&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,s??e??this[t]),i!==!0||s!==void 0)||(this._$AL.has(t)||(this.hasUpdated||r||(e=void 0),this._$AL.set(t,e)),o===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[o,i]of r){let{wrapped:s}=i,a=this[o];s!==!0||this._$AL.has(o)||a===void 0||this.C(o,void 0,i,a)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(e)):this._$EM()}catch(r){throw t=!1,this._$EM(),r}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};I.elementStyles=[],I.shadowRootOptions={mode:"open"},I[lt("elementProperties")]=new Map,I[lt("finalized")]=new Map,Fo?.({ReactiveElement:I}),(St.reactiveElementVersions??=[]).push("2.1.2");var ce=globalThis,Sn=n=>n,Mt=ce.trustedTypes,Mn=Mt?Mt.createPolicy("lit-html",{createHTML:n=>n}):void 0,de="$lit$",N=`lit$${Math.random().toFixed(9).slice(2)}$`,pe="?"+N,Do=`<${pe}>`,B=document,ct=()=>B.createComment(""),dt=n=>n===null||typeof n!="object"&&typeof n!="function",me=Array.isArray,Pn=n=>me(n)||typeof n?.[Symbol.iterator]=="function",ue=`[ 	
\f\r]`,ut=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,En=/-->/g,An=/>/g,W=RegExp(`>|${ue}(?:([^\\s"'>=/]+)(${ue}*=${ue}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Rn=/'/g,Tn=/"/g,On=/^(?:script|style|textarea|title)$/i,fe=n=>(t,...e)=>({_$litType$:n,strings:t,values:e}),x=fe(1),Hn=fe(2),ka=fe(3),U=Symbol.for("lit-noChange"),v=Symbol.for("lit-nothing"),$n=new WeakMap,V=B.createTreeWalker(B,129);function Cn(n,t){if(!me(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return Mn!==void 0?Mn.createHTML(t):t}var In=(n,t)=>{let e=n.length-1,r=[],o,i=t===2?"<svg>":t===3?"<math>":"",s=ut;for(let a=0;a<e;a++){let l=n[a],u,c,p=-1,d=0;for(;d<l.length&&(s.lastIndex=d,c=s.exec(l),c!==null);)d=s.lastIndex,s===ut?c[1]==="!--"?s=En:c[1]!==void 0?s=An:c[2]!==void 0?(On.test(c[2])&&(o=RegExp("</"+c[2],"g")),s=W):c[3]!==void 0&&(s=W):s===W?c[0]===">"?(s=o??ut,p=-1):c[1]===void 0?p=-2:(p=s.lastIndex-c[2].length,u=c[1],s=c[3]===void 0?W:c[3]==='"'?Tn:Rn):s===Tn||s===Rn?s=W:s===En||s===An?s=ut:(s=W,o=void 0);let h=s===W&&n[a+1].startsWith("/>")?" ":"";i+=s===ut?l+Do:p>=0?(r.push(u),l.slice(0,p)+de+l.slice(p)+N+h):l+N+(p===-2?a:h)}return[Cn(n,i+(n[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),r]},pt=class n{constructor({strings:t,_$litType$:e},r){let o;this.parts=[];let i=0,s=0,a=t.length-1,l=this.parts,[u,c]=In(t,e);if(this.el=n.createElement(u,r),V.currentNode=this.el.content,e===2||e===3){let p=this.el.content.firstChild;p.replaceWith(...p.childNodes)}for(;(o=V.nextNode())!==null&&l.length<a;){if(o.nodeType===1){if(o.hasAttributes())for(let p of o.getAttributeNames())if(p.endsWith(de)){let d=c[s++],h=o.getAttribute(p).split(N),m=/([.?@])?(.*)/.exec(d);l.push({type:1,index:i,name:m[2],strings:h,ctor:m[1]==="."?At:m[1]==="?"?Rt:m[1]==="@"?Tt:j}),o.removeAttribute(p)}else p.startsWith(N)&&(l.push({type:6,index:i}),o.removeAttribute(p));if(On.test(o.tagName)){let p=o.textContent.split(N),d=p.length-1;if(d>0){o.textContent=Mt?Mt.emptyScript:"";for(let h=0;h<d;h++)o.append(p[h],ct()),V.nextNode(),l.push({type:2,index:++i});o.append(p[d],ct())}}}else if(o.nodeType===8)if(o.data===pe)l.push({type:2,index:i});else{let p=-1;for(;(p=o.data.indexOf(N,p+1))!==-1;)l.push({type:7,index:i}),p+=N.length-1}i++}}static createElement(t,e){let r=B.createElement("template");return r.innerHTML=t,r}};function K(n,t,e=n,r){if(t===U)return t;let o=r!==void 0?e._$Co?.[r]:e._$Cl,i=dt(t)?void 0:t._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(n),o._$AT(n,e,r)),r!==void 0?(e._$Co??=[])[r]=o:e._$Cl=o),o!==void 0&&(t=K(n,o._$AS(n,t.values),o,r)),t}var Et=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:r}=this._$AD,o=(t?.creationScope??B).importNode(e,!0);V.currentNode=o;let i=V.nextNode(),s=0,a=0,l=r[0];for(;l!==void 0;){if(s===l.index){let u;l.type===2?u=new Q(i,i.nextSibling,this,t):l.type===1?u=new l.ctor(i,l.name,l.strings,this,t):l.type===6&&(u=new $t(i,this,t)),this._$AV.push(u),l=r[++a]}s!==l?.index&&(i=V.nextNode(),s++)}return V.currentNode=B,o}p(t){let e=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(t,r,e),e+=r.strings.length-2):r._$AI(t[e])),e++}},Q=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,r,o){this.type=2,this._$AH=v,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=r,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=K(this,t,e),dt(t)?t===v||t==null||t===""?(this._$AH!==v&&this._$AR(),this._$AH=v):t!==this._$AH&&t!==U&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Pn(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==v&&dt(this._$AH)?this._$AA.nextSibling.data=t:this.T(B.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:r}=t,o=typeof r=="number"?this._$AC(t):(r.el===void 0&&(r.el=pt.createElement(Cn(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===o)this._$AH.p(e);else{let i=new Et(o,this),s=i.u(this.options);i.p(e),this.T(s),this._$AH=i}}_$AC(t){let e=$n.get(t.strings);return e===void 0&&$n.set(t.strings,e=new pt(t)),e}k(t){me(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,r,o=0;for(let i of t)o===e.length?e.push(r=new n(this.O(ct()),this.O(ct()),this,this.options)):r=e[o],r._$AI(i),o++;o<e.length&&(this._$AR(r&&r._$AB.nextSibling,o),e.length=o)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let r=Sn(t).nextSibling;Sn(t).remove(),t=r}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},j=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,r,o,i){this.type=1,this._$AH=v,this._$AN=void 0,this.element=t,this.name=e,this._$AM=o,this.options=i,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=v}_$AI(t,e=this,r,o){let i=this.strings,s=!1;if(i===void 0)t=K(this,t,e,0),s=!dt(t)||t!==this._$AH&&t!==U,s&&(this._$AH=t);else{let a=t,l,u;for(t=i[0],l=0;l<i.length-1;l++)u=K(this,a[r+l],e,l),u===U&&(u=this._$AH[l]),s||=!dt(u)||u!==this._$AH[l],u===v?t=v:t!==v&&(t+=(u??"")+i[l+1]),this._$AH[l]=u}s&&!o&&this.j(t)}j(t){t===v?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},At=class extends j{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===v?void 0:t}},Rt=class extends j{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==v)}},Tt=class extends j{constructor(t,e,r,o,i){super(t,e,r,o,i),this.type=5}_$AI(t,e=this){if((t=K(this,t,e,0)??v)===U)return;let r=this._$AH,o=t===v&&r!==v||t.capture!==r.capture||t.once!==r.once||t.passive!==r.passive,i=t!==v&&(r===v||o);o&&this.element.removeEventListener(this.name,this,r),i&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},$t=class{constructor(t,e,r){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(t){K(this,t)}},Nn={M:de,P:N,A:pe,C:1,L:In,R:Et,D:Pn,V:K,I:Q,H:j,N:Rt,U:Tt,B:At,F:$t},zo=ce.litHtmlPolyfillSupport;zo?.(pt,Q),(ce.litHtmlVersions??=[]).push("3.3.3");var Ln=(n,t,e)=>{let r=e?.renderBefore??t,o=r._$litPart$;if(o===void 0){let i=e?.renderBefore??null;r._$litPart$=o=new Q(t.insertBefore(ct(),i),i,void 0,e??{})}return o._$AI(n),o};var he=globalThis,F=class extends I{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=Ln(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return U}};F._$litElement$=!0,F.finalized=!0,he.litElementHydrateSupport?.({LitElement:F});var Wo=he.litElementPolyfillSupport;Wo?.({LitElement:F});(he.litElementVersions??=[]).push("4.2.2");var{I:La}=Nn;var Fn=n=>n.strings===void 0;var Dn={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},ge=n=>(...t)=>({_$litDirective$:n,values:t}),Pt=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,r){this._$Ct=t,this._$AM=e,this._$Ci=r}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};var mt=(n,t)=>{let e=n._$AN;if(e===void 0)return!1;for(let r of e)r._$AO?.(t,!1),mt(r,t);return!0},Ot=n=>{let t,e;do{if((t=n._$AM)===void 0)break;e=t._$AN,e.delete(n),n=t}while(e?.size===0)},zn=n=>{for(let t;t=n._$AM;n=t){let e=t._$AN;if(e===void 0)t._$AN=e=new Set;else if(e.has(n))break;e.add(n),Uo(t)}};function Vo(n){this._$AN!==void 0?(Ot(this),this._$AM=n,zn(this)):this._$AM=n}function Bo(n,t=!1,e=0){let r=this._$AH,o=this._$AN;if(o!==void 0&&o.size!==0)if(t)if(Array.isArray(r))for(let i=e;i<r.length;i++)mt(r[i],!1),Ot(r[i]);else r!=null&&(mt(r,!1),Ot(r));else mt(this,n)}var Uo=n=>{n.type==Dn.CHILD&&(n._$AP??=Bo,n._$AQ??=Vo)},Ht=class extends Pt{constructor(){super(...arguments),this._$AN=void 0}_$AT(t,e,r){super._$AT(t,e,r),zn(this),this.isConnected=t._$AU}_$AO(t,e=!0){t!==this.isConnected&&(this.isConnected=t,t?this.reconnected?.():this.disconnected?.()),e&&(mt(this,t),Ot(this))}setValue(t){if(Fn(this._$Ct))this._$Ct._$AI(t,this);else{let e=[...this._$Ct._$AH];e[this._$Ci]=t,this._$Ct._$AI(e,this,0)}}disconnected(){}reconnected(){}};var Ko=800,be=class extends Ht{release=null;close=()=>{};name="";since=0;render(t,e){return v}update(t,[e,r]){return this.close=r,this.name=e,this.open(),v}open(){let t=globalThis.__home3dNavOpen;this.release||!t||Date.now()-this.since<Ko||(this.release=t(()=>{this.release=null,this.since=Date.now(),this.close()},`pane:${this.name}`))}disconnected(){let t=this.release;this.release=null,t?.()}reconnected(){this.since=0,this.open()}},Wn=ge(be);var jo=Symbol.for("home-3d.custom-elements"),Vn=Symbol.for("home-3d.build"),Go=["home-3d-panel","home-3d-card"],ye=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",tt;function _e(){let n=globalThis;return n[jo]??={defined:new Map,watching:!1}}function qo(){if(tt!==void 0)return tt;if(ye==="dev")return tt=!0;let n=globalThis,t=n[Vn];if(t!==void 0)return tt=t===ye;let e=globalThis.customElements;return _e().defined.size>0||Go.some(o=>e?.get(o)||Un(o,void 0))?tt=!1:(n[Vn]=ye,tt=!0)}function Bn(){let n=globalThis.customElements;if(n){for(let[t,e]of _e().defined)if(e.registry!==n&&(e.registry=n,!n.get(t)))try{n.define(t,e.cls)}catch(r){console.warn(`Home 3D: could not define ${t} in the page's element registry`,r)}}}function Un(n,t){if(typeof document>"u")return;let e;try{e=document.createElement(n)}catch{return}if(Object.getPrototypeOf(e)===HTMLElement.prototype||e instanceof HTMLUnknownElement||!(e instanceof HTMLElement))return;let o=e.constructor;return o===t?void 0:o}function Kn(n,t){if(!qo())return!1;Bn();let e=globalThis.customElements;if(e.get(n))return!1;let r=_e(),o=Un(n,t);if(o){try{e.define(n,o),r.defined.set(n,{cls:o,registry:e})}catch(i){console.warn(`Home 3D: could not define ${n} in the page's element registry`,i)}return!1}return e.define(n,t),r.defined.set(n,{cls:t,registry:e}),r.watching||(r.watching=!0,e.whenDefined("home-assistant").then(Bn)),!0}var we="(max-width: 600px)";var Yo=480,Xa=`(max-width: ${Yo}px)`,jn=1024,Xo=500,Za=`(min-width: 601px) and (max-width: ${jn}px)`,Ja=`(min-width: ${jn+1}px)`,Qa=`(max-height: ${Xo}px)`;function Zo(n,t,e){let r=t-e*250;return n.reduce((o,i)=>Math.abs(i-r)<Math.abs(o-r)?i:o)}function Jo(n,t){let e=n.filter(i=>t-i.t<=100);if(e.length<2)return 0;let r=e[0],o=e[e.length-1];return o.t>r.t?(o.y-r.y)/(o.t-r.t):0}function Qo(n){return n.own||Math.abs(n.dx)>Math.abs(n.dy)?!1:n.head||n.dy>0&&!n.scrolled}var Gn="width: 40px; height: 5px; border-radius: 3px; background: var(--fp3d-muted, #94a3b8); opacity: 0.6;";var ti=()=>typeof matchMedia=="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches,Ct=class{el=null;pull=null;timer;o;constructor(t){this.o=t}attach(t){let e=t??null;e!==this.el&&(this.listen("removeEventListener"),this.pull=null,clearTimeout(this.timer),this.el=e,this.listen("addEventListener"))}listen(t){let e=this.el;e&&(e[t]?.("touchstart",this.touch,{passive:!0}),e[t]?.("touchmove",this.touchMove,{passive:!1}),e[t]?.("touchend",this.letGo),e[t]?.("touchcancel",this.stop),e[t]?.("pointerdown",this.mouse))}begin(t,e,r){let o=this.el;if(this.pull=null,!o||this.o.on&&!this.o.on())return;clearTimeout(this.timer);let i=t.composedPath(),s=i.slice(0,i.indexOf(o)).filter(u=>u instanceof HTMLElement),a=s.findIndex(u=>u.hasAttribute("data-pull")),l=s.some(u=>u.matches('input[type="range"], [role="slider"]')||a<0&&getComputedStyle(u).touchAction==="none");this.pull={x:e,y:r,head:a>=0,own:l,path:s,height:o.getBoundingClientRect().height,moving:!1,trail:[{y:r,t:t.timeStamp}]}}follow(t,e,r){let o=this.pull;if(!o)return!1;if(!o.moving){let s=t-o.x,a=e-o.y;if(Math.hypot(s,a)<6)return!1;if(!Qo({head:o.head,own:o.own,dx:s,dy:a,scrolled:[...o.path,this.el].some(l=>l.scrollTop>0)}))return this.pull=null,!1;o.moving=!0,o.y=e,o.trail=[],this.o.start?.(o.height)}o.trail.push({y:e,t:r}),o.trail.length>12&&o.trail.shift();let i=e-o.y;return this.place(Math.max(0,i),0),this.o.grow?.(Math.max(0,-i)),!0}place(t,e){let r=this.el;if(!r)return;let o=r.style;o.transition=e?`translate ${e}ms ease-out, clip-path ${e}ms ease-out`:"none",o.translate=`0 ${t}px`,o.clipPath=`inset(-60px -60px ${t}px -60px)`;let i=this.o.veil?.();i&&(i.style.transition=e?`opacity ${e}ms ease-out`:"none",i.style.opacity=String(Math.max(0,1-t/(this.pull?.height||r.offsetHeight||1))))}clear(){for(let t of[this.el,this.o.veil?.()])if(t)for(let e of["transition","translate","clip-path","opacity"])t.style.removeProperty(e)}touch=t=>{if(t.touches.length>1)return this.stop();this.begin(t,t.touches[0].clientX,t.touches[0].clientY)};touchMove=t=>{!t.cancelable&&!this.pull?.moving&&(this.pull=null),this.follow(t.touches[0].clientX,t.touches[0].clientY,t.timeStamp)&&t.cancelable&&t.preventDefault()};mouse=t=>{if(t.pointerType==="touch"||t.button!==0)return;this.begin(t,t.clientX,t.clientY);let e=this.pull;if(!e?.head||e.path.some(i=>i.matches("button:not([data-pull]), a"))){this.pull=null;return}let r=i=>{this.follow(i.clientX,i.clientY,i.timeStamp)},o=i=>{removeEventListener("pointermove",r),removeEventListener("pointerup",o),removeEventListener("pointercancel",o),i.type==="pointerup"?this.letGo(i):this.stop()};addEventListener("pointermove",r),addEventListener("pointerup",o),addEventListener("pointercancel",o)};letGo=t=>{this.pull?.moving&&t.cancelable&&t.type==="touchend"&&t.preventDefault(),this.finish(t.timeStamp)};stop=()=>this.finish(null);finish(t){let e=this.pull;if(this.pull=null,!e?.moving||!this.el)return;let o=e.trail[e.trail.length-1].y-e.y,i=e.height-o,s=t===null?0:Jo(e.trail,t),a=t===null?e.height:Zo([0,e.height,...this.o.rests?.()??[]],i,s);if(a<=0)return this.glide(e.height,this.o.close);this.clear(),!(this.o.rest?.(a,i,t!==null&&Math.abs(s)<.15)||o<=0)&&(this.place(o,0),this.el.offsetHeight,this.glide(0))}glide(t,e){let r=ti()?0:200,o=()=>{e?.(),this.clear()};if(!r)return o();this.place(t,r),this.timer=setTimeout(o,r)}};var ei=new Set(["ob","on_battery","onbattery","on battery","battery","outage","power_outage","power outage","offline","off_grid","no_grid"]),ni=new Set(["power","plug","connectivity","running"]);function qn(n){if(!n||n.state==="unavailable"||n.state==="unknown")return!1;let t=n.entity_id.split(".")[0];if(t==="binary_sensor")return ni.has(String(n.attributes.device_class))?n.state==="off":n.state==="on";if(t==="input_boolean"||t==="switch")return n.state==="on";let e=Number(n.state);if(n.state!==""&&Number.isFinite(e))return n.attributes.unit_of_measurement==="V"&&e<100;let r=String(n.state).toLowerCase().trim();return ei.has(r)||r.startsWith("ob ")}function G(n,t,e=9e5){let r=n.mean.length;if(!r||t<n.start)return NaN;let o=(t-n.start)/n.step-.5,i=Math.floor(o);if(i<0)return n.mean[0];if(i>=r-1){let c=Yn(n,r-1);return c>=0&&t-(n.start+(c+.5)*n.step)<=e?n.mean[c]:NaN}let s=n.mean[i],a=n.mean[i+1],l=o-i;if(!Number.isNaN(s)&&!Number.isNaN(a))return s+(a-s)*l;let u=Yn(n,i);return u>=0&&t-(n.start+(u+.5)*n.step)<=e?n.mean[u]:NaN}function Yn(n,t){for(let e=t;e>=0;e--)if(!Number.isNaN(n.mean[e]))return e;return-1}function Xn(n,t,e=0){if(typeof t=="number"&&t>=0&&t<=6)return 10**-t;switch(typeof n=="string"?n:""){case"\xB0C":case"\xB0F":case"K":case"A":case"bar":case"km/h":case"m/s":return .1;case"%":case"V":case"hPa":case"mbar":case"dB":case"dBm":return 1;case"W":case"VA":case"var":case"ppm":case"lx":case"\xB5g/m\xB3":return Math.abs(e)>=1e3?10:1;case"kW":case"kWh":case"kVA":return .01;default:return Math.abs(e)>=100?1:Math.abs(e)>=10?.1:.01}}function Zn(n,t){if(!Number.isFinite(n))return"unknown";let e=t>=1?0:Math.min(6,Math.max(0,Math.round(-Math.log10(t)))),o=(Math.round(n/t)*t).toFixed(e);return/^-0(\.0*)?$/.test(o)?o.slice(1):o}var ri=n=>typeof n=="string"?{s:n,a:null}:{s:String(n[0]),a:n[1]&&typeof n[1]=="object"?n[1]:null},D=n=>`${n.s}\0${n.a?JSON.stringify(n.a):""}`;function Qn(n){let t=[...n].sort((d,h)=>d.day_start-h.day_start),e=new Map,r=new Map,o=new Set,i=1/0,s=-1/0,a=null,l=!1,u=null;for(let d of t){i=Math.min(i,d.day_start*1e3),s=Math.max(s,d.end*1e3),d.oldest===null?l=!0:a=a===null?d.oldest*1e3:Math.min(a,d.oldest*1e3),u??=d.keep_days;for(let[h,m]of Object.entries(d.entities??{})){let f=e.get(h)??[],y=d.day_start*1e3,w=Math.min(m.t.length,m.v.length);for(let k=0;k<w;k++){let g=m.tab[m.v[k]];if(g===void 0)continue;let b=ri(g),M=D(b),E=f[f.length-1],P=y+m.t[k]*1e3;E&&(P<E.t||E.k===M)||f.push({t:P,v:b,k:M})}e.set(h,f)}for(let[h,m]of Object.entries(d.stats??{})){let f=r.get(h)??[];f.push({start:m.start*1e3,step:m.step*1e3,mean:m.mean}),r.set(h,f)}for(let h of d.missing??[])o.add(h)}let c=new Map;for(let[d,h]of e){if(!h.length)continue;let m=[],f=new Map,y=new Float64Array(h.length),w=new Uint32Array(h.length),k=new Float64Array(h.length);for(let g=0;g<h.length;g++){let b=f.get(h[g].k);b===void 0&&(b=m.length,m.push(h[g].v),f.set(h[g].k,b)),y[g]=h[g].t,w[g]=b,k[g]=g>0&&h[g-1].v.s===h[g].v.s?k[g-1]:h[g].t}c.set(d,{id:d,times:y,vals:w,values:m,since:k}),o.delete(d)}let p=new Map;for(let[d,h]of r){let m=h[0].step;if(!(m>0))continue;let f=Math.min(...h.map(g=>g.start)),y=Math.max(...h.map(g=>g.start+g.mean.length*g.step)),w=Math.max(0,Math.round((y-f)/m));if(!w)continue;let k=new Float32Array(w).fill(NaN);for(let g of h)g.mean.forEach((b,M)=>{let E=Math.round((g.start+M*g.step-f)/m);typeof b=="number"&&Number.isFinite(b)&&E>=0&&E<w&&(k[E]=b)});k.every(g=>Number.isNaN(g))||(p.set(d,{id:d,start:f,step:m,mean:k}),o.delete(d))}return{start:Number.isFinite(i)?i:0,end:Number.isFinite(s)?s:0,oldest:l?null:a,keepDays:u,tracks:c,series:p,missing:o}}function R(n,t){let e=0,r=n.length-1;if(r<0||n[0]>t)return-1;for(;e<r;){let o=e+r+1>>1;n[o]<=t?e=o:r=o-1}return e}var et=class{tracks;idx;t=-1/0;constructor(t){this.tracks=[...t.tracks.values()],this.idx=new Int32Array(this.tracks.length).fill(-1)}at(t){let e=t>=this.t;for(let r=0;r<this.tracks.length;r++){let o=this.tracks[r].times,i=this.idx[r];if(!e)i=R(o,t);else{let s=0;for(;i+1<o.length&&o[i+1]<=t&&s<8;)i++,s++;i+1<o.length&&o[i+1]<=t&&(i=R(o,t))}this.idx[r]=i}return this.t=t,this.idx}value(t){let e=this.idx[t];return e<0?null:this.tracks[t].values[this.tracks[t].vals[e]]}},oi=new Set(["unavailable","unknown"]);function ve(n,t=5*6e4,e=.6,r=10*6e4,o=-1/0){let i=new et(n);if(!i.tracks.length)return[];let s=Math.max(n.oldest??n.start,o),a=[],l=null;for(let u=s;u<=n.end;u+=t){i.at(u);let c=0;for(let d=0;d<i.tracks.length;d++){let h=i.value(d);(!h||oi.has(h.s))&&c++}let p=c/i.tracks.length>=e;p&&l===null&&(l=u),!p&&l!==null&&(u-l>=r&&a.push([l,u]),l=null)}return l!==null&&n.end-l>=r&&a.push([l,n.end]),a}function tr(n){for(let t=0;t<n.times.length;t++)n.since[t]=t>0&&n.values[n.vals[t-1]].s===n.values[n.vals[t]].s?n.since[t-1]:n.times[t]}function ii(n,t){let e=[...n.values],r=new Map(e.map((u,c)=>[D(u),c])),o=t.values.map(u=>{let c=D(u),p=r.get(c);return p===void 0&&(p=e.length,e.push(u),r.set(c,p)),p}),i=t.times.length?t.times[0]:1/0,s=[],a=[];for(let u=0;u<n.times.length&&n.times[u]<i;u++)s.push(n.times[u]),a.push(n.vals[u]);for(let u=0;u<t.times.length;u++){let c=o[t.vals[u]];a.length&&a[a.length-1]===c||(s.push(t.times[u]),a.push(c))}let l={id:n.id,times:Float64Array.from(s),vals:Uint32Array.from(a),values:e,since:new Float64Array(s.length)};return(n.dropped||t.dropped)&&(l.dropped=Float64Array.from([...n.dropped??[],...t.dropped??[]]).sort()),tr(l),l}function si(n,t){let e=n.step,r=Math.min(n.start,t.start),o=Math.max(n.start+n.mean.length*n.step,t.start+t.mean.length*t.step),i=Math.max(0,Math.round((o-r)/e)),s=new Float32Array(i).fill(NaN);for(let a of[n,t])for(let l=0;l<a.mean.length;l++){let u=Math.round((a.start+l*a.step-r)/e);!Number.isNaN(a.mean[l])&&u>=0&&u<i&&(s[u]=a.mean[l])}return{id:n.id,start:r,step:e,mean:s}}function er(n,t){let[e,r]=n.start<=t.start?[n,t]:[t,n],o=new Map;for(let l of new Set([...e.tracks.keys(),...r.tracks.keys()])){let u=e.tracks.get(l),c=r.tracks.get(l);o.set(l,u&&c?ii(u,c):u??c)}let i=new Map;for(let l of new Set([...e.series.keys(),...r.series.keys()])){let u=e.series.get(l),c=r.series.get(l);i.set(l,u&&c?si(u,c):u??c)}let s=new Set([...e.missing,...r.missing].filter(l=>!o.has(l)&&!i.has(l))),a=e.oldest===null?null:e.oldest<e.end?e.oldest:r.oldest??r.start;return{start:e.start,end:Math.max(e.end,r.end),oldest:a,keepDays:r.keepDays??e.keepDays,tracks:o,series:i,missing:s}}function nr(n){let t=0;for(let e of n.tracks.values())t+=e.times.length;return t}function rr(n){let t=0;for(let e of n.tracks.values())t+=e.times.length*20+e.values.length*120;for(let e of n.series.values())t+=e.mean.length*4;return t}var or=3e5;function ir(n,t,e=6e4,r=5*6e4){let o=0;for(let i of t){let s=n.tracks.get(i);if(!s||s.times.length<3)continue;let a=s.times.length,l=m=>s.values[s.vals[m]].s,u=[],c=[],p=null;for(let m=0;m<a;m++){let f=u.length?u[u.length-1]:-1;if(f>=0&&p!==null&&l(f)==="off"&&l(m)==="on"&&m+1<a&&l(m+1)==="off"&&s.times[m+1]-s.times[m]<e&&s.times[m]-p<=r){c.push(s.times[m]),m++,o+=2;continue}if(f>=0&&s.vals[f]===s.vals[m]){o++;continue}f>=0&&l(f)==="on"&&l(m)!=="on"&&(p=s.times[m]),u.push(m)}if(u.length===a)continue;let d=Float64Array.from(u,m=>s.times[m]),h=Uint32Array.from(u,m=>s.vals[m]);s.times=d,s.vals=h,s.since=new Float64Array(u.length),c.length&&(s.dropped=Float64Array.from([...s.dropped??[],...c]).sort()),tr(s)}return o}var Jn=new WeakMap;function ai(n){let t=Jn.get(n);return(!t||t.size!==n.values.length)&&(t=new Map(n.values.map((e,r)=>[D(e),r])),Jn.set(n,t)),t}function xe(n,t){let e=ai(n),r=n.times.length,o=r?n.times[r-1]:-1/0,i=r?n.vals[r-1]:-1,s=[],a=[];for(let d of t){if(d.t<o)continue;let h=D(d.v),m=e.get(h);m!==i&&(m===void 0&&(m=n.values.length,n.values.push(d.v),e.set(h,m)),s.push(d.t),a.push(m),o=d.t,i=m)}if(!s.length)return 0;let l=r+s.length,u=new Float64Array(l);u.set(n.times),u.set(s,r);let c=new Uint32Array(l);c.set(n.vals),c.set(a,r);let p=new Float64Array(l);p.set(n.since);for(let d=r;d<l;d++)p[d]=d>0&&n.values[c[d-1]].s===n.values[c[d]].s?p[d-1]:u[d];return n.times=u,n.vals=c,n.since=p,s.length}function sr(n,t){let e=-1;for(let o of t)Number.isFinite(o.value)&&o.t>=n.start&&(e=Math.max(e,Math.floor((o.t-n.start)/n.step)));if(e<0)return 0;if(e>=n.mean.length){let o=new Float32Array(e+1).fill(NaN);o.set(n.mean),n.mean=o}let r=0;for(let o of t){if(!Number.isFinite(o.value)||o.t<n.start)continue;let i=Math.floor((o.t-n.start)/n.step);Number.isNaN(n.mean[i])&&(n.mean[i]=o.value,r++)}return r}function ar(n,t){let e={id:n,times:new Float64Array(0),vals:new Uint32Array(0),values:[],since:new Float64Array(0)};return xe(e,t)?e:null}function lr(n,t){if(t<=n.start)return n;let e=new Map;for(let[i,s]of n.tracks){let a=Math.max(0,R(s.times,t));if(a===0){e.set(i,s);continue}let l={id:i,times:s.times.slice(a),vals:s.vals.slice(a),values:s.values,since:s.since.slice(a)};s.dropped&&(l.dropped=s.dropped.filter(u=>u>=t)),e.set(i,l)}let r=new Map;for(let[i,s]of n.series){let a=Math.max(0,Math.floor((t-s.start)/s.step));r.set(i,a?{id:i,start:s.start+a*s.step,step:s.step,mean:s.mean.slice(a)}:s)}let o=n.oldest!==null&&n.oldest>t?n.oldest:null;return{...n,start:t,oldest:o,tracks:e,series:r}}function ur(n,t,e,r){let o={};for(let s of t){let a=n.series.get(s),l=n.tracks.get(s);if(!a&&!l)continue;let u=[];for(let c=Math.floor(e/3e5)*3e5;c<r;c+=3e5){let p=NaN;if(a){let d=Math.floor((c+15e4-a.start)/a.step);p=d>=0&&d<a.mean.length?a.mean[d]:NaN}else if(l){let d=R(l.times,c+15e4);p=d<0?NaN:Number(l.values[l.vals[d]].s)}Number.isFinite(p)&&u.push({start:c,mean:p})}u.length&&(o[s]=u)}return o}var q=null;function ke(n){let t=n?.locale?.time_zone,e=n?.config?.time_zone;if(t!=="server"||!e)return null;try{return new Intl.DateTimeFormat("en-US",{timeZone:e}),e}catch{return null}}function Se(n){q=n}var cr=new Map;function li(n){let t=cr.get(n);return t||(t=new Intl.DateTimeFormat("en-US",{timeZone:n,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}),cr.set(n,t)),t}function Nt(n,t){let e=[0,0,0,0,0,0];for(let r of li(t).formatToParts(n)){let o=Number(r.value);r.type==="year"?e[0]=o:r.type==="month"?e[1]=o-1:r.type==="day"?e[2]=o:r.type==="hour"?e[3]=o%24:r.type==="minute"?e[4]=o:r.type==="second"&&(e[5]=o)}return e}function It(n,t){let[e,r,o,i,s,a]=Nt(n,t),l=n-(n%1e3+1e3)%1e3;return Date.UTC(e,r,o,i,s,a)-l}function nt(n,t=q){return t?Nt(n,t)[3]:new Date(n).getHours()}function L(n,t=q){if(!t)return new Date(n).setHours(0,0,0,0);let[e,r,o]=Nt(n,t),i=Date.UTC(e,r,o)-It(n,t);return i=Date.UTC(e,r,o)-It(i,t),i}function Lt(n,t=q){return L(L(n,t)+27*36e5,t)}function Ft(n,t=q){if(!t)return new Date(n).setMinutes(0,0,0);let[,,,,e,r]=Nt(n,t);return n-(n%1e3+1e3)%1e3-(e*60+r)*1e3}function Me(n,t,e,r=q){if(!r){let s=new Date(n);return s.setHours(t,e,0,0),s.getTime()}let o=L(n,r),i=o+(t*60+e)*6e4;return i-(It(i,r)-It(o,r))}function ft(n=q){return n?{timeZone:n}:{}}var Dt={alarm:100,smoke:95,gas:95,co:95,water:90,outage:88,rain:70,door:50,lock:45,garage:40,camera:38,motion:35,washer:25,robot_done:20,robot_start:15,window:12,battery_full:10,pv_peak:8},pr=new Set(["window","battery_full","pv_peak"]),zt=new Set(["alarm","smoke","gas","co","water","outage"]),Ee={alarm:"safety",smoke:"safety",gas:"safety",co:"safety",water:"safety",outage:"safety",motion:"safety",camera:"safety",door:"openings",lock:"openings",garage:"openings",rain:"openings",window:"openings",washer:"devices",robot_start:"devices",robot_done:"devices",battery_full:"energy",pv_peak:"energy"},ui=new Set(["rainy","pouring","lightning-rainy","hail","snowy-rainy"]),ht=new Set(["unavailable","unknown"]),Y=new Set(["on","open","opening","tilted"]);function ci(n){let t=nt(n);return t>=23||t<5}function*gt(n){let t=null;for(let e=0;e<n.times.length;e++){let r=n.values[n.vals[e]].s;r!==t&&(yield{t:n.times[e],from:t,to:r}),t=r}}function rt(n,t,e){let r=[],o=null;for(let i of gt(n)){let s=t.has(i.to);s&&o===null&&(o=i.t),!s&&o!==null&&(r.push([o,i.t]),o=null)}return o!==null&&r.push([o,e]),r}function di(n,t){let e=n.tracks.get(t);if(e){let i=[];for(let s=0;s<e.times.length;s++){let a=Number(e.values[e.vals[s]].s);Number.isFinite(a)&&i.push({t:e.times[s],w:a})}return i}let r=n.series.get(t);if(!r)return[];let o=[];for(let i=0;i<r.mean.length;i++){let s=r.start+(i+.5)*r.step,a=G(r,s);Number.isFinite(a)&&o.push({t:s,w:a})}return o}function pi(n,t=10,e=5,r=20*6e4){let o=[],i=null;for(let s of n)i===null&&s.w>t?i=s.t:i!==null&&s.w<e&&(s.t-i>=r&&o.push(s.t),i=null);return o}function dr(n,t,e,r,o=3e5){let i=Math.max(0,Math.ceil((r-e)/o)),s=new Float64Array(i).fill(NaN),a=n.series.get(t),l=n.tracks.get(t);for(let u=0;u<i;u++){let c=e+(u+.5)*o;if(a)s[u]=G(a,c);else if(l){let p=R(l.times,c);s[u]=p<0?NaN:Number(l.values[l.vals[p]].s)}}return s}function mi(n,t){let e=[],o=Math.floor(n.start/3e5)*3e5;for(let i of t.soc){let s=dr(n,i,o,n.end),a=!1;s.forEach((l,u)=>{Number.isNaN(l)||(l<95?a=!0:l>=99&&a&&(a=!1,e.push({t:o+(u+.5)*3e5,kind:"battery_full",entity:i})))})}if(t.solar.length){let i=t.solar.map(c=>dr(n,c,o,n.end)),s=i[0].length,a=-1,l={t:0,w:0},u=()=>{l.w>100&&e.push({t:l.t,kind:"pv_peak",entity:t.solar[0]}),l={t:0,w:0}};for(let c=0;c<s;c++){let p=o+(c+.5)*3e5,d=L(p);d!==a&&(a>=0&&u(),a=d);let h=0;for(let m of i)Number.isNaN(m[c])||(h+=Math.max(0,m[c]));h>l.w&&(l={t:p,w:h})}a>=0&&(n.end>=Lt(a)||t.sunDown?.(n.end))&&u()}return e}function mr({timeline:n,roles:t,weather:e,night:r=ci,energy:o=null,outage:i=null}){let s=[],a=(d,h,m)=>{d>=n.start&&d<=n.end&&s.push({t:d,kind:h,entity:m})},l=e?n.tracks.get(e):void 0,u=l?rt(l,ui,n.end):[];for(let[d,h]of t){if(h==="washer"){for(let f of pi(di(n,d)))a(f,"washer",d);continue}let m=n.tracks.get(d);if(m){if(h==="window"||h==="window_more"){for(let[f,y]of rt(m,Y,n.end)){h==="window"&&f>n.start&&f>m.times[0]&&a(f,"window",d);for(let[w,k]of u)f<k&&w<y&&a(Math.max(f,w),"rain",d)}continue}for(let f of gt(m))if(f.from!==null)switch(h){case"door":Y.has(f.to)&&!Y.has(f.from)&&!ht.has(f.from)&&a(f.t,"door",d);break;case"garage":(f.to==="on"||f.to==="open"||f.to==="opening")&&(f.from==="off"||f.from==="closed"||f.from==="closing")&&a(f.t,"garage",d);break;case"lock":(f.to==="unlocked"||f.to==="open")&&(f.from==="locked"||f.from==="locking")&&a(f.t,"lock",d);break;case"alarm":f.to==="triggered"&&a(f.t,"alarm",d);break;case"smoke":case"gas":case"co":case"water":f.to==="on"&&f.from!=="on"&&!ht.has(f.from)&&a(f.t,h,d);break;case"motion":f.to==="on"&&f.from==="off"&&r(f.t)&&a(f.t,"motion",d);break;case"camera":f.to==="on"&&f.from!=="on"&&!ht.has(f.from)&&a(f.t,"camera",d);break;case"robot":f.to==="cleaning"&&f.from!=="cleaning"&&f.from!=="paused"?a(f.t,"robot_start",d):f.to==="docked"&&(f.from==="cleaning"||f.from==="returning"||f.from==="paused")&&a(f.t,"robot_done",d);break}}}if(o)for(let d of mi(n,o))a(d.t,d.kind,d.entity);let c=i?n.tracks.get(i.id):void 0;if(i&&c){let d=h=>qn({entity_id:i.id,state:h,attributes:i.attributes});for(let h of gt(c))h.from!==null&&d(h.to)&&!d(h.from)&&a(h.t,"outage",i.id)}s.sort((d,h)=>d.t-h.t||Dt[h.kind]-Dt[d.kind]);let p=new Map;return s.filter(d=>{let h=`${d.kind}:${d.entity}`,m=p.get(h),f=d.kind==="motion"?30*6e4:5*6e4;return m!==void 0&&d.t-m<f?!1:(p.set(h,d.t),!0)})}function fr(n,t){let e=[];for(let r=n.length-1;r>=0;r--){let o=n[r];if(!t.has(Ee[o.kind]))continue;let i=Ft(o.t),s=e[e.length-1];s&&s.hour===i?s.events.unshift(o):e.push({hour:i,events:[o]})}return e}function hr(n,t,e=14){let r=[];for(let o of n){let i=t(o.t),s=r[r.length-1];s&&i-s.x<e?(s.events.push(o),Dt[o.kind]>Dt[s.top.kind]&&(s.top=o,s.t=o.t)):r.push({x:i,t:o.t,top:o,events:[o]})}return r}var fi="home3d.time_format",Wt={};function hi(n){Wt.pref=n==="12"||n==="24"?n:"auto"}function Vt(n,t=n?.language){let e=t?.replace("_","-"),r=n?.config?.country;if(!e||!r)return e||void 0;try{return new Intl.Locale(e).region?e:new Intl.Locale(e,{region:r}).toString()}catch{return e}}function gi(){if(Wt.pref===void 0)try{hi(localStorage.getItem(fi))}catch{Wt.pref="auto"}return Wt.pref??"auto"}function gr(n,t){let e=gi();if(e!=="auto")return e==="12";let r=n?.time_format;if(r==="12"||r==="am_pm")return!0;if(r==="24"||r==="twenty_four")return!1;try{let o=r==="system"?void 0:(n?.language||t||void 0)?.replace("_","-");return new Intl.DateTimeFormat(o,{hour:"numeric"}).resolvedOptions().hourCycle?.startsWith("h12")??!1}catch{return!1}}function Bt(n){return{h12:gr(n?.locale,n?.language),language:Vt(n)}}function bi(n){return n?{hour12:!0}:{hourCycle:"h23"}}var br=new Map;function yi(n,t,e){let r=n?.replace("_","-"),o=`${r}|${e}|${JSON.stringify(t)}`,i=br.get(o);if(!i){try{i=new Intl.DateTimeFormat(r,e?{...t,timeZone:e}:t)}catch{i=new Intl.DateTimeFormat(void 0,t)}br.set(o,i)}return i}function Ae(n,t,e={}){if(!Number.isFinite(+n))return"\u2013";let r={hour:t.h12?"numeric":"2-digit",minute:"2-digit",...e.seconds?{second:"2-digit"}:{},...bi(t.h12)};return yi(t.language,r,e.timeZone).format(n)}var Kt=[60,360,900,3600],Re=[60,360,900,3600,14400],yr=360;function _r(n,t){return n==="low"||t?500:n==="high"?167:250}var Ut=class{start;end;t;playing=!1;speed;speeds;constructor(t,e,r,o=yr,i=Kt){this.start=t,this.end=e,this.speeds=i,this.t=Math.min(e,Math.max(t,r)),this.speed=i.includes(o)?o:yr}setRange(t,e,r=this.speeds){this.start=t,this.end=e,this.speeds=r,r.includes(this.speed)||(this.speed=r.includes(3600)?3600:r[r.length-1]),this.t=Math.min(e,Math.max(t,this.t))}play(){this.t>=this.end&&(this.t=this.start),this.playing=!0}pause(){this.playing=!1}toggle(){this.playing?this.pause():this.play()}seek(t){this.t=Math.min(this.end,Math.max(this.start,t))}advance(t){if(!this.playing||!(t>0))return!1;let e=Math.min(this.end,this.t+t*this.speed),r=e!==this.t;return this.t=e,this.t>=this.end&&(this.playing=!1),r}nextSpeed(){let t=this.speeds.indexOf(this.speed);return this.speed=this.speeds[(t+1)%this.speeds.length],this.speed}};function wr(n,t,e,r=3e4){if(e>0)return n.find(o=>o.t>t+r)??null;for(let o=n.length-1;o>=0;o--)if(n[o].t<t-r)return n[o];return null}function vr(n,t,e){let r=0,o=n.length;for(;r<o;){let s=r+o>>1;n[s].t<t?r=s+1:o=s}let i=r;for(;i<n.length&&n[i].t<=e;)i++;return r===0&&i===n.length?n:n.slice(r,i)}function Te(n,t,e,r){if(!(e>t))return null;let o=0,i=n.length;for(;o<i;){let s=o+i>>1;n[s].t<=t?o=s+1:i=s}for(let s=o;s<n.length&&n[s].t<=e;s++)if(r(n[s]))return n[s];return null}function jt(n,t){let e=(n??"").trim(),r=/^-(\d+(?:[.,]\d+)?)\s*(h|m|min)$/i.exec(e);if(r)return t-Number(r[1].replace(",","."))*(r[2].toLowerCase()==="h"?36e5:6e4);let o=/^(\d{1,2}):(\d{2})$/.exec(e);if(!o||Number(o[1])>23||Number(o[2])>59)return null;let i=Me(t,Number(o[1]),Number(o[2]));return i>t?Me(i-864e5,Number(o[1]),Number(o[2])):i}var xr=at`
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
`;var ot={prev:"M6 6h2v12H6zM20 6v12l-10-6z",play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",next:"M16 6h2v12h-2zM4 6v12l10-6z",list:"M4 6h16v2H4zM4 11h16v2H4zM4 16h16v2H4z",close:"M6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"},bt=n=>Hn`<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d=${n} /></svg>`,_i=60,wi=(n,t)=>n-t>=_i,kr={alarm:"#ff3b4f",smoke:"#ff3b4f",outage:"#ffc83a",gas:"#ff3b4f",co:"#ff3b4f",water:"#3aa0ff",rain:"#6cc8ff",door:"#ffb020",lock:"#ffb020",garage:"#ffb020",window:"#ffd27a",motion:"#b48cff",camera:"#e07aff",washer:"#4dff9a",robot_start:"#4dff9a",robot_done:"#4dff9a",battery_full:"#ffe27a",pv_peak:"#ffe27a"},vi={alarm:"#ff3b4f",door:"#ffb020",window:"#ffd27a",window_open:"#6cc8ff",light_on:"#ffe27a",motion:"#b48cff",appliance:"#4dff9a"},xi=6,$e=class extends F{static properties={session:{attribute:!1},demo:{type:Boolean},_w:{state:!0},_label:{state:!0},_toast:{state:!0},_sheet:{state:!0},_filters:{state:!0},_awayFrom:{state:!0},_compare:{state:!0}};unlisten=null;listened=null;resize=null;sig="";dragT=null;pressX=null;scrubAt=0;scrubTimer;holdTimer;held=!1;labelTimer;toastTimer;clusters=[];clusterSig="";awayOffer=null;awayCache=null;constructor(){super(),this.session=null,this.demo=!1,this._w=0,this._label=null,this._toast=!1,this._sheet=null,this._filters=new Set(["safety","openings","devices","energy"]),this._awayFrom=null,this._compare=!1}onBlocked=()=>{this._toast=!0,clearTimeout(this.toastTimer),this.toastTimer=setTimeout(()=>this._toast=!1,2600)};onKey=t=>{let e=this.session,r=t.composedPath()[0];if(!(!e?.playback||t.ctrlKey||t.metaKey||t.altKey||r&&/^(INPUT|TEXTAREA|SELECT)$/.test(r.tagName)||r?.isContentEditable))if(t.key===" "){if(r?.tagName==="BUTTON")return;t.preventDefault(),e.toggle()}else(t.key==="ArrowLeft"||t.key==="ArrowRight")&&(t.preventDefault(),e.seek(e.playback.t+(t.key==="ArrowLeft"?-1:1)*(t.shiftKey?36e5:3e5)))};onEscape=t=>{t.key!=="Escape"||!this._sheet||(t.stopImmediatePropagation(),this._sheet=null)};connectedCallback(){super.connectedCallback(),window.addEventListener("home3d-replay-blocked",this.onBlocked),window.addEventListener("keydown",this.onKey),window.addEventListener("keydown",this.onEscape,!0)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("home3d-replay-blocked",this.onBlocked),window.removeEventListener("keydown",this.onKey),window.removeEventListener("keydown",this.onEscape,!0),this.unlisten?.(),this.unlisten=null,this.listened=null,this.resize?.disconnect(),this.resize=null;for(let t of[this.scrubTimer,this.holdTimer,this.labelTimer,this.toastTimer])clearTimeout(t)}puller=new Ct({on:()=>matchMedia(we).matches,close:()=>this._sheet=null});updated(){this.puller.attach(this.renderRoot.querySelector(".sheet")),this.session!==this.listened&&(this.unlisten?.(),this.listened=this.session,this.unlisten=this.session?this.session.listen(()=>this.onTick()):null);let t=this.renderRoot.querySelector(".track");t&&!this.resize&&typeof ResizeObserver=="function"&&(this.resize=new ResizeObserver(e=>{let r=Math.round(e[0]?.contentRect.width??0);r!==this._w&&(this._w=r)}),this.resize.observe(t)),this.onTick()}signature(){let t=this.session,e=t?.playback,r=this._sheet==="day"&&e?L(e.t):0;return`${t?.state}|${t?.error}|${Math.round((t?.progress??0)*20)}|${e?.playing}|${e?.speed}|${t?.events.length}|${t?.allEvents.length}|${t?.range}|${t?.maxDays}|${t?.loadingDay}|${t?.full}|${t?.version}|${t?.atNow}|${t?.follow}|${t?.stopImportant}|${r}`}onTick(){let t=this.signature();t!==this.sig&&(this.sig=t,this.requestUpdate());let e=this.session,r=e?.playback;!e||!r||this.showTime(this.dragT??r.t)}showTime(t){let e=this.renderRoot.querySelector(".clock-time"),r=this.renderRoot.querySelector(".clock-ago");e&&(e.textContent=this.clockText(t)),r&&(r.textContent=this.agoText(t)),this.placeHead(this.xOf(t))}placeHead(t){let e=this.renderRoot.querySelector(".head");e&&(e.style.transform=`translateX(${t.toFixed(1)}px)`)}get language(){return this.session?.opts.live.language??navigator.language}xOf(t){let e=this.session;return!e||!this._w?0:(t-e.start)/(e.end-e.start)*this._w}tOf(t){let e=this.session;return e.start+Math.min(this._w,Math.max(0,t))/Math.max(1,this._w)*(e.end-e.start)}weekday(t){return new Date(t).toLocaleDateString(this.language,{weekday:"short",...ft()}).replace(/\.$/,"")}clockText(t){return`${this.weekday(t)} ${this.time(t)}`}agoText(t){let e=this.session,r=Math.round((e.end-t)/6e4);return r<1?e.t("tt_now"):e.t("tt_ago",{d:this.duration(r*6e4)})}duration(t){let e=this.session,r=Math.round(t/6e4),o=Math.floor(r/1440),i=Math.floor(r%1440/60),s=r%60;return o?`${e.t("tt_days",{n:o})}${i?` ${i} h`:""}`:i?`${i} h${s?` ${s} min`:""}`:`${s} min`}name(t){let e=this.session;return e.names.get(t)??e.opts.name?.(t)??e.opts.live.states[t]?.attributes.friendly_name??t}eventText(t){return this.session.t(`tt_ev_${t.kind}`,{name:this.name(t.entity)})}time(t){return Ae(t,Bt(this.session?.opts.live),ft())}onDown(t){this.session?.playback&&(t.target.closest(".mark")?this.pressX=t.clientX:this.startDrag(t))}startDrag(t){t.currentTarget.setPointerCapture?.(t.pointerId),this._label=null,this.session.pause(),this.scrub(t,!0)}onMove(t){this.dragT!==null?this.scrub(t,!1):t.buttons===0?this.pressX=null:this.pressX!==null&&Math.abs(t.clientX-this.pressX)>=xi&&(this.pressX=null,clearTimeout(this.holdTimer),this.held=!0,this.startDrag(t))}onUp(t){this.pressX=null,this.dragT!==null&&(this.scrub(t,!0),this.dragT=null,setTimeout(()=>this.held=!1))}scrub(t,e){let r=this.session,o=this.renderRoot.querySelector(".track"),i=t.clientX-o.getBoundingClientRect().left,s=Math.max(r.playback?.start??r.start,this.tOf(i));this.dragT=s,this.showTime(s),clearTimeout(this.scrubTimer);let a=r.opts.spec.low||r.opts.quality==="low"?160:70,l=performance.now();e||l-this.scrubAt>=a?(this.scrubAt=l,r.seek(s)):this.scrubTimer=setTimeout(()=>{this.scrubAt=performance.now(),r.seek(s)},a)}markDown(t){this.held=!1,clearTimeout(this.holdTimer),this.holdTimer=setTimeout(()=>{this.held=!0,this.showLabel(t)},450)}markUp(){clearTimeout(this.holdTimer)}markClick(t){if(this.held){this.held=!1;return}this.session?.seek(t.t,!0),this.showLabel(t,2500)}showLabel(t,e=4500){this._label={x:t.x,lines:t.events.slice(0,4).map(r=>`${this.time(r.t)} \xB7 ${this.eventText(r)}`).concat(t.events.length>4?[`+${t.events.length-4}`]:[])},clearTimeout(this.labelTimer),this.labelTimer=setTimeout(()=>this._label=null,e)}renderTrack(){let t=this.session,e=this._w;if(!e)return v;let r=t.range==="7d",o=f=>`${((f-t.start)/(t.end-t.start)*100).toFixed(3)}%`,i=(f,y,w,k)=>y>f?x`<i class=${w} style="left:${o(Math.max(f,t.start))};width:calc(${o(Math.min(y,t.end))} - ${o(Math.max(f,t.start))})">${k?x`<span>${k}</span>`:v}</i>`:v,s=t.timeline?.oldest??null,a=t.playback?.start??t.start,l=t.recorderStart,u=v;a>t.start+6e4&&(t.loadingDay!==null?u=i(t.start,a,"loading",t.t("tt_loading_day",{day:this.weekday(t.loadingDay+12*36e5)})):l!==null&&l>t.start?u=i(t.start,a,"nodata",t.t("tt_recorder_days",{n:t.timeline?.keepDays??0})):u=i(t.start,a,"nodata",t.full?t.t("tt_memory_full"):""));let c=r?e/(t.end-t.start)*36e5*3>=12?3:6:1,p=e>=640?3:6,d=[],h=Ft(t.start);for(h<t.start&&(h+=36e5);h<=t.end;h+=36e5){let f=nt(h);if(f%c)continue;let y=f===0,w=y?r?`${this.weekday(h)} ${new Date(h).toLocaleDateString(this.language,{day:"numeric",...ft()}).replace(/\.$/,"")}.`:this.weekday(h):!r&&f%p===0?this.time(h):"",k=w&&wi(e,this.xOf(h))?w:"";d.push(x`<b class="tick ${y?"tick-day":w?"tick-major":""}" style="left:${o(h)}">${k?x`<span>${k}</span>`:v}</b>`)}let m=`${e}|${t.events.length}|${t.start}|${t.end}|${t.version}|${a}`;return m!==this.clusterSig&&(this.clusterSig=m,this.clusters=hr(t.shownEvents(),f=>this.xOf(f),e<500?18:14)),x`${t.nights.map(([f,y])=>i(f,y,"night"))} ${u} ${s!==null&&s>a?i(a,s,"nodata"):v}
      ${t.gaps.map(([f,y])=>i(f,y,"gap"))} ${d}
      ${this.clusters.map(f=>x`<button
          class="mark ${f.events.length>1?"mark-many":""}"
          style="left:${f.x.toFixed(1)}px;--c:${kr[f.top.kind]}"
          title=${f.events.map(y=>`${this.time(y.t)} ${this.eventText(y)}`).join(`
`)}
          aria-label=${`${this.time(f.t)} ${this.eventText(f.top)}`}
          @pointerdown=${()=>this.markDown(f)}
          @pointerup=${()=>this.markUp()}
          @pointerleave=${()=>this.markUp()}
          @contextmenu=${y=>y.preventDefault()}
          @click=${()=>this.markClick(f)}
        >
          ${f.events.length>1?x`<span>${f.events.length}</span>`:v}
        </button>`)}
      <div class="head" style="transform:translateX(${this.xOf(this.dragT??t.playback?.t??t.end).toFixed(1)}px)"></div>`}toggleSheet(t="events"){this._sheet=this._sheet===t||this._sheet&&t==="events"?null:t}toggleFilter(t){let e=new Set(this._filters);e.has(t)?e.delete(t):e.add(t),this._filters=e}where(t){return this.session.roomOf.get(t)?.name??""}renderEvents(){let t=this.session,e=t.t,r=["safety","openings","devices",...t.energy?["energy"]:[]],o=fr(t.shownEvents(!0).filter(s=>t.energy||Ee[s.kind]!=="energy"),this._filters),i=0;return x`<div class="filters">
        ${r.map(s=>x`<button class="fchip" aria-pressed=${this._filters.has(s)} @click=${()=>this.toggleFilter(s)}>${e(`tt_f_${s}`)}</button>`)}
      </div>
      <label class="opt"><input type="checkbox" .checked=${t.follow} @change=${s=>t.setFollow(s.target.checked)} />${e("tt_follow")}</label>
      <label class="opt"><input type="checkbox" .checked=${t.stopImportant} @change=${s=>t.setStopImportant(s.target.checked)} />${e("tt_stop")}</label>
      ${o.length?o.map(s=>i>=300?v:(i+=s.events.length,x`<h4>${this.clockText(s.hour)}</h4>
              ${s.events.map(a=>this.row(kr[a.kind],this.time(a.t),this.eventText(a),this.where(a.entity),()=>t.goTo(a)))}`)):x`<p class="none">${e("tt_no_events")}</p>`}`}row(t,e,r,o,i){return x`<button class="row" @click=${i}>
      <i style="background:${t}"></i><time>${e}</time><span>${r}${o?x`<small>${o}</small>`:v}</span>
    </button>`}awayText(t){let e=this.session.t,r=this.name(t.entity);switch(t.kind){case"alarm":case"appliance":return this.eventText({kind:t.event??"alarm",entity:t.entity});case"door":case"window":return e("tt_away_door",{name:r,n:t.count});case"motion":return e("tt_away_motion",{name:r,n:t.count});case"light_on":return e("tt_away_light",{name:r,d:this.duration(t.ms)});case"window_open":return e("tt_away_open",{name:r,d:this.duration(t.ms)})}}renderAway(){let t=this.session,e=t.t,r=t.playback;this.awayOffer?.version!==t.version&&(this.awayOffer={version:t.version,offer:t.awayOffer()});let o=this.awayOffer.offer,[i,s]=this._awayFrom??o??[t.lastClosed!==null&&t.lastClosed>=r.start?t.lastClosed:Math.max(r.start,t.end-3*36e5),t.end],a=`${t.version}|${i}|${s}`;this.awayCache?.key!==a&&(this.awayCache={key:a,rows:t.away(i,s)});let l=this.awayCache.rows,u=y=>this._awayFrom=y,c=(y,w)=>`${this.clockText(y)} \u2013 ${w>=t.end-6e4?e("tt_now"):this.clockText(w)}`,p=Bt(t.opts.live).h12,d=y=>{let w=y.currentTarget.closest(".when"),k=M=>w.querySelector(`[data-p="${M}"]`)?.value??"";if(k("h")==="")return;let g=p?Number(k("h"))%12+(k("p")==="pm"?12:0):Number(k("h")),b=jt(`${g}:${String(Number(k("m"))).padStart(2,"0")}`,t.end);b!==null&&u([Math.max(r.start,b),t.end])},h=y=>String(y).padStart(2,"0"),m=p?[12,...Array.from({length:11},(y,w)=>w+1)]:Array.from({length:24},(y,w)=>w),f=x`<span class="when" role="group" aria-label=${e("tt_away_since")}>
      <select data-p="h" aria-label=${e("time_hour")} @change=${d}>
        <option value="">–</option>${m.map(y=>x`<option value=${y}>${p?y:h(y)}</option>`)}
      </select
      >:<select data-p="m" aria-label=${e("time_minute")} @change=${d}>${Array.from({length:12},(y,w)=>x`<option value=${w*5}>${h(w*5)}</option>`)}</select>
      ${p?x`<select data-p="p" aria-label="AM/PM" @change=${d}><option value="am">AM</option><option value="pm">PM</option></select>`:v}
    </span>`;return x`<p class="since">${e("tt_away_since")}:</p>
      <div class="filters">
        ${t.lastClosed!==null&&t.lastClosed>=r.start?x`<button class="fchip" aria-pressed=${i===t.lastClosed} @click=${()=>u([t.lastClosed,t.end])}>${e("tt_away_last")}</button>`:v}
        ${o?x`<button class="fchip" aria-pressed=${i===o[0]&&s===o[1]} @click=${()=>u(o)}>${e("tt_away_quiet",{from:this.time(o[0]),to:this.time(o[1])})}</button>`:v}
        ${f}
      </div>
      <h4>${c(i,s)}</h4>
      ${l.length?l.slice(0,200).map(y=>this.row(vi[y.kind],this.time(y.t),this.awayText(y),this.where(y.entity),()=>t.goTo(y))):x`<p class="none">${e("tt_away_none")}</p>`}`}renderDay(){let t=this.session,e=t.t,r=t.playback,o=L(r.t),i=t.daySummary(o),s=L(o-12*36e5),a=this._compare?t.daySummary(s):null;this._compare&&(!a||a.from>s+6e4)&&queueMicrotask(()=>t.ensureLoaded(s));let l=(b,M)=>b&&b.from>M+6e4?e("tt_day_partial",{time:this.time(b.from)}):"",u=(b,M=1)=>b.toLocaleString(this.language,{maximumFractionDigits:M,minimumFractionDigits:M}),c=b=>b>=6e4?`${u(b/36e5)} h`:"\u2013",p=b=>b&&b.tMin!==null&&b.tMax!==null?`${u(b.tMin)}\u2013${u(b.tMax)}\xB0`:"\u2013",d=b=>x`<td>${b?c(b.lightMs):"\u2013"}</td><td>${b?c(b.windowMs):"\u2013"}</td><td>${b?c(b.heatMs):"\u2013"}</td><td>${p(b)}</td>`,h=new Date(o).toLocaleDateString(Vt(this.session?.opts.live)??this.language,{weekday:"short",day:"numeric",month:"numeric",...ft()}),m=b=>b?.energy??null,f=m(i),y=m(a),w=b=>b===void 0?"\u2013":`${u(b)} kWh`,k=b=>b==null?"\u2013":`${Math.round(b*100)} %`,g=this._compare?a?l(a,s):t.loadingDay!==null?e("tt_loading"):"":"";return x`<h4>${e("tt_day_title",{day:h})}</h4>
      ${l(i,o)?x`<p class="since">${l(i,o)}</p>`:v}
      ${g?x`<p class="since">${e("tt_day_before")}: ${g}</p>`:v}
      <div class="filters">
        <button class="fchip" @click=${()=>t.yesterday()}>⟲ ${e("tt_yesterday")}</button>
        <button class="fchip" aria-pressed=${this._compare} @click=${()=>this._compare=!this._compare}>${e("tt_day_compare")}</button>
      </div>
      ${i&&(i.rooms.length||f)?x`${i.rooms.length?x`<table>
                  <thead>
                    <tr><th></th><th>${e("tt_day_light")}</th><th>${e("tt_day_window")}</th><th>${e("tt_day_heat")}</th><th>${e("tt_day_temp")}</th></tr>
                  </thead>
                  <tbody>
                    ${i.rooms.map(b=>x`<tr><th>${b.name}</th>${d(b)}</tr>
                        ${a?x`<tr class="before"><th>${e("tt_day_before")}</th>${d(a.rooms.find(M=>M.roomId===b.roomId))}</tr>`:v}`)}
                  </tbody>
                </table>`:v}
            ${f?x`<div class="energy">
                  ${[["tt_day_pv",w(f.pv),w(y?.pv)],["tt_day_use",w(f.use),w(y?.use)],["tt_day_import",w(f.imp),w(y?.imp)],["tt_day_export",w(f.exp),w(y?.exp)],["tt_day_self",k(f.self),k(y?.self)]].map(([b,M,E])=>x`<span>${e(b)}</span><b>${M}</b>${a?x`<em>${E}</em>`:v}`)}
                </div>`:v}`:x`<p class="none">${e("tt_day_none")}</p>`}`}renderSheet(){let e=this.session.t,r=this._sheet,o=["events","away","day"];return x`<aside class="sheet" role="dialog" aria-label=${e("tt_sheet")} ${Wn("time-sheet",()=>this._sheet=null)}>
      <header data-pull>
        <i class="pull" aria-hidden="true"></i>
        ${o.map(i=>x`<button class="tab" aria-pressed=${r===i} title=${i==="away"?e("tt_away_title"):v} @click=${()=>this._sheet=i}>${e(i==="events"?"tt_tab_events":i==="away"?"tt_tab_away":"tt_tab_day")}</button>`)}
        <button class="x" title=${e("tt_close")} aria-label=${e("tt_close")} @click=${()=>this._sheet=null}>×</button>
      </header>
      <div class="body">${r==="events"?this.renderEvents():r==="away"?this.renderAway():this.renderDay()}</div>
    </aside>`}render(){let t=this.session;if(!t)return v;let e=t.t,r=t.playback,o=t.state==="ready"&&!!r,i=t.state==="error"?t.error==="no_recorder"?e("tt_no_recorder"):t.error==="unknown_command"?e("tt_restart"):e("tt_error",{error:t.error??"?"}):null,s=r?3600/r.speed:10,a=Math.round((t.end-t.start)/6e4);return x`<div class="frame"></div>
      <div class="clock" role="status" aria-live="off">
        <span class="badge">⏪ ${e("tt_badge")}${this.demo?x`<em class="demo" title=${e("demo_hint")}>${e("demo_chip")}</em>`:v}</span>
        ${o?x`<b class="clock-time"></b><span class="clock-ago"></span>${this._label?x`<span class="happened">${this._label.lines.map(l=>x`<span>${l}</span>`)}</span>`:v}`:x`<span class="clock-msg">${i??`${e("tt_loading")} ${Math.round(t.progress*100)} %`}</span>`}
        <button class="out" title=${e("tt_live_hint")} aria-label="${e("tt_close")}: ${e("tt_live_hint")}" @click=${()=>t.exit()}>${bt(ot.close)}</button>
      </div>
      ${this._toast?x`<div class="toast" role="alert">${e("tt_readonly")}</div>`:v}
      ${o&&this._sheet?this.renderSheet():v}
      <div class="bar">
        <button class="btn prev" ?disabled=${!o} title=${e("tt_prev")} aria-label=${e("tt_prev")} @click=${()=>t.step(-1)}>${bt(ot.prev)}</button>
        <button class="btn play" ?disabled=${!o} title=${e(r?.playing?"tt_pause":"tt_play")} aria-label=${e(r?.playing?"tt_pause":"tt_play")} @click=${()=>t.toggle()}>
          ${bt(r?.playing?ot.pause:ot.play)}
        </button>
        <button class="btn next" ?disabled=${!o} title=${e("tt_next")} aria-label=${e("tt_next")} @click=${()=>t.step(1)}>${bt(ot.next)}</button>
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
          ${o?this.renderTrack():i?x`<em class="msg">${i}</em>`:x`<i class="progress" style="width:${Math.round(t.progress*100)}%"></i>`}
        </div>
        ${i?x`<button class="chip" @click=${()=>{t.load()}}>${e("tt_retry")}</button>`:v}
        <button class="chip range" ?disabled=${!o} title=${e("tt_range_hint")} aria-label=${e("tt_range_hint")} @click=${()=>t.setRange(t.range==="7d"?"24h":"7d")}>
          ${t.range==="7d"?e("tt_days",{n:t.maxDays}):"24 h"}
        </button>
        <button class="btn sheet-btn" ?disabled=${!o} aria-pressed=${!!this._sheet} title=${e("tt_sheet")} aria-label=${e("tt_sheet")} @click=${()=>this.toggleSheet()}>${bt(ot.list)}</button>
        <button class="chip speed" ?disabled=${!o} title=${e("tt_speed",{s:s>=60?"1 min":s>=1?`${Math.round(s)} s`:`${s.toFixed(2).replace(/0$/,"")} s`})} @click=${()=>t.nextSpeed()}>
          ${r?.speed??360}×
        </button>
        <button class="chip live ${t.atNow?"live-now":""}" title=${e("tt_live_hint")} @click=${()=>t.exit()}>
          <i></i>${t.atNow?`${e("tt_now_reached")} \xB7 ${e("tt_live")}`:e("tt_live")}
        </button>
      </div>`}static styles=at`
    ${xr}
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
      top: calc(10px + var(--fp3d-safe-t, 0px));
      /* the middle of what a room's panel leaves (panel.ts) */
      left: var(--fp3d-tt-mid, 50%);
      transform: translateX(-50%);
      display: grid;
      justify-items: center;
      gap: 1px;
      padding: 6px 48px 7px;
      border-radius: 14px;
      background: var(--fp3d-chrome-solid, #0f1729);
      border: 1px solid rgba(255, 176, 32, 0.55);
      box-shadow: var(--fp3d-shadow, none);
      white-space: nowrap;
      max-width: min(calc(100% - 260px), var(--fp3d-tt-w, 100%));
    }
    /* the way out, where a window has it */
    .clock .out {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-end: 2px;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: 0;
      border-radius: 12px;
      background: transparent;
      pointer-events: auto;
    }
    .clock .out:hover {
      background: rgba(255, 255, 255, 0.07);
    }
    .clock .out:focus-visible {
      outline: 2px solid var(--fp3d-accent, #37e0ff);
      outline-offset: -2px;
    }
    /* the menu lies on it (view-places.ts) */
    .clock[data-away] {
      visibility: hidden;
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
    /* what happened there: with the time it belongs to, clear of the rows at the foot (#820) */
    .happened {
      display: grid;
      gap: 2px;
      margin-top: 5px;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 176, 32, 0.45);
      max-width: 340px;
      font-size: 14px;
      line-height: 1.3;
      white-space: normal;
      text-align: center;
      overflow-wrap: anywhere;
    }
    .toast {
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
      top: calc(78px + var(--fp3d-safe-t, 0px));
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
    .pull {
      display: none;
    }
    @media ${st(we)} {
      .sheet header {
        position: relative;
        padding-top: 18px;
        touch-action: none;
      }
      .pull {
        display: block;
        position: absolute;
        top: 7px;
        left: calc(50% - 20px);
        ${st(Gn)}
      }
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
        top: calc(8px + var(--fp3d-safe-t, 0px));
        padding: 4px 48px 5px;
        max-width: min(calc(100% - 120px), var(--fp3d-tt-w, 100%));
      }
      .clock-time {
        font-size: 19px;
      }
      .sheet {
        top: calc(64px + var(--fp3d-safe-t, 0px));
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
      .clock .out,
      .x {
        min-width: 44px;
        min-height: 44px;
      }
      .chip,
      .track {
        min-height: 44px;
      }
    }
  `};Kn("h3d-time-bar",$e);var Pe="home3d-prefs",Sr=()=>({at:0,device:new Map,home:new Map,far:[]}),O=globalThis.__home3dChanges??={load:null,hosts:new Set,waiting:Sr(),timer:void 0,quiet:0},ki=250;function Si(){O.waiting.at||=Date.now(),clearTimeout(O.timer),O.timer=setTimeout(()=>{let n=O.waiting;O.waiting=Sr(),O.load?.().then(t=>t.settle(n)).catch(()=>{})},ki)}var Mi=()=>!!O.load&&!O.quiet;function Mr(n,t,e){!Mi()||t===e||(O.waiting.device.has(n)||O.waiting.device.set(n,t),Si())}function Er(n,t){try{let e=localStorage.getItem(n);t===null?localStorage.removeItem(n):localStorage.setItem(n,t),Mr(n,e,t)}catch{}}var Ai=globalThis.__home3dLanguages??={extra:new Map,pending:new Map},{extra:Bl,pending:Ul}=Ai;var Ri="M12 3.5s-5.5 6-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.5 12 3.5 12 3.5z",Oe="M13 3L5.5 13.5H11L10 21l8-11h-5.5z",Ar="M6 21V4h12v17M4 21h16M14.5 12.5h.01",Rr="M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5.5 20.5c0-4 2.6-7 6.5-7s6.5 3 6.5 7",Zl={temperature:"M14 14.2V5.5a2.5 2.5 0 0 0-5 0v8.7a4.3 4.3 0 1 0 5 0zM11.5 9v8M17.5 6H20M17.5 9.5H20",humidity:`${Ri}M9.5 14.2a2.6 2.6 0 0 0 2.5 2.6`,moisture:"M8.5 4S4.5 8.6 4.5 11.4a4 4 0 0 0 8 0C12.5 8.6 8.5 4 8.5 4zM17 11s-2.6 3-2.6 4.9a2.6 2.6 0 0 0 5.2 0C19.6 14 17 11 17 11zM4 20.5h8",power:Oe,energy:"M4.5 17a8 8 0 1 1 15 0zM12 14l3.5-4.5M7.5 13.5h.01M12 9h.01",current:Oe,voltage:Oe,battery:"M4 8h14v8H4zM18 10.5h2.5v3H18M7 10.8v2.4M10 10.8v2.4M13 10.8v2.4",illuminance:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",carbon_dioxide:"M7 16.5a4 4 0 0 1 .4-8A5 5 0 0 1 17 9.6a3.5 3.5 0 0 1 0 6.9zM9.5 20h.01M13 20.5h.01",pressure:"M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 12l3.5-3M8 15.5h8",motion:"M13 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 9.5l-3.5 2-1 3M12 9.5l1.5 4.5 3 2.5.5 4M12 9.5l3 2.5h3M12.5 14.5L9 20.5",occupancy:Rr,presence:Rr,door:Ar,garage_door:"M4 20V9l8-5 8 5v11M7 20v-8h10v8M7 14.5h10M7 17h10",opening:Ar,window:"M5 4h14v16H5zM12 4v16M5 12h14",smoke:"M12 20.5a5.5 5.5 0 0 0 5.5-5.5c0-4-4-5.5-3.5-10-3 1.5-4.5 4-4.3 6.5-1-.5-1.6-1.4-1.7-2.5C6.8 11 6.5 13 6.5 15a5.5 5.5 0 0 0 5.5 5.5z",sound:"M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4",vibration:"M9 5h6v14H9zM5 9v6M19 9v6M2.5 11v2M21.5 11v2",duration:"M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 7.5V12l3 2"};var Pi=new Map;function He(n,t){return Pi.get(t)??Oi(n,t)}function Oi(n,t){let e=n.entities?.[t]?.device_id;return e?(Hi(n.entities??{}).get(e)??[]).filter(r=>["motion","occupancy","presence"].includes(String(n.states[r]?.attributes.device_class))):[]}var Tr=new WeakMap;function Hi(n){let t=Tr.get(n);if(!t){t=new Map;for(let e of Object.values(n)){if(!e.device_id||!e.entity_id.startsWith("binary_sensor."))continue;let r=t.get(e.device_id);r||t.set(e.device_id,r=[]),r.push(e.entity_id)}Tr.set(n,t)}return t}var Ci=(n,t)=>[n[0]-t[0],n[1]-t[1]],Ii=(n,t)=>[n[0]+t[0],n[1]+t[1]];var Ni=n=>Math.hypot(n[0],n[1]),Li=n=>{let t=Ni(n)||1;return[n[0]/t,n[1]/t]};function $r(n,t,e){if(n.wall){let o=e.find(a=>a.id===n.wall);if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return null;let i=Li(Ci(o.b,o.a));return{room:{id:n.room_id,name:"",area_id:null,points:[o.a,o.b,Ii(o.a,[-i[1],i[0]])]},edge:0}}let r=t.find(o=>o.id===n.room_id);return r&&n.edge<r.points.length?{room:r,edge:n.edge}:null}var Ce=new Set(["front","front_glass","sidelight","sidelights"]);function Pr(n,t){if(t.type==="garage"||t.type==="door"&&t.style&&Ce.has(t.style))return!0;let e=$r(t,n.rooms,n.walls??[]);if(!e)return!0;let r=e.room.points,o=r[e.edge],i=r[(e.edge+1)%r.length],s=Math.hypot(i[0]-o[0],i[1]-o[1]);if(s<1e-6)return!0;let a=[(i[0]-o[0])/s,(i[1]-o[1])/s],l=p=>[o[0]+a[0]*t.offset-a[1]*p,o[1]+a[1]*t.offset+a[0]*p],u=(p,d)=>n.rooms.some(h=>h.id!==d&&h.points.length>=3&&H(p,h.points));if(t.wall)return!u(l(.4))||!u(l(-.4));let c=H(l(.05),r)?-1:1;return![.1,.25,.4].some(p=>u(l(c*p),t.room_id))}var Fi=new Set(["person","device_tracker","zone","camera","scene","script","button","input_button","update","event","image","tts","stt","notify","conversation","automation","calendar","todo"]),Di=new Set(["light","cover","switch","fan","lock","climate","media_player","binary_sensor","sensor","vacuum","alarm_control_panel","water_heater","input_boolean","humidifier","valve"]),zi=600,Ie=n=>n.slice(0,n.indexOf("."));function Wi(n,t){let e=n.states[t];return!t.startsWith("sensor.")||!e||e.attributes.state_class!=="measurement"?!1:Number.isFinite(Number(e.state))||e.state==="unavailable"||e.state==="unknown"}var Or=new Set(["geocoded_location","location"]),Vi=/location|address|geocoded|ssid|bssid|standort|adresse/i;function Bi(n,t){let e=n.states[t]?.attributes??{},r=n.entities?.[t]?.translation_key??"";return Or.has(String(e.device_class??""))||Or.has(r)||"latitude"in e||"longitude"in e?!0:e.unit_of_measurement||e.state_class?!1:Vi.test(`${t} ${String(e.friendly_name??"")} ${r}`)}function Hr(n){let t=n.show_rules;return[t?.icon,t?.card].flatMap(e=>Array.isArray(e?.conditions)?e.conditions:[]).flatMap(e=>e?.type==="state"&&typeof e.entity=="string"?[e.entity]:[])}function Ui(n){let t=new Set,e=r=>{r&&(r.startsWith("person.")||r.startsWith("device_tracker."))&&t.add(r)};for(let r of n.floors){for(let o of r.furniture)[o.show_when?.entity,...Hr(o)].forEach(e);for(let o of r.placements)Hr(o).forEach(e)}return[...t]}function Ir(n){let t=new Set;for(let e of Object.values(n.states))if(e.entity_id.startsWith("person.")&&Array.isArray(e.attributes.device_trackers))for(let r of e.attributes.device_trackers)typeof r=="string"&&t.add(r);return t}function Ki(n,t=Ir(n)){let e=new Set;for(let r of t){let o=n.entities?.[r]?.device_id;o&&e.add(o)}return e}function Ne(n,t,e,r=zi){let o=new Set(t.presence.flatMap(g=>[g.person,g.sensor]).filter(g=>!!g)),i=Ir(n);for(let g of i)o.add(g);let s=Ki(n,i),a=new Set(Ui(t)),l=new Set([...e.cars??[],...a].filter(g=>(a.has(g)||g.startsWith("device_tracker.")&&!o.has(g))&&!!n.states[g])),u=new Set(t.floors.flatMap(g=>g.rooms.map(b=>b.area_id)).filter(g=>!!g)),c=[];for(let[g,b]of Object.entries(n.entities??{})){if(!b.area_id&&b.device_id){let M=n.devices?.[b.device_id];if(!M?.area_id||!u.has(M.area_id))continue}else if(!b.area_id||!u.has(b.area_id))continue;b.hidden||b.entity_category||!Di.has(Ie(g))||c.push(g)}let p=Object.keys(n.states).filter(g=>g.startsWith("weather.")),d=t.floors.flatMap(g=>g.placements.filter(b=>b.entity_id.startsWith("camera.")).flatMap(b=>He(n,b.entity_id))),h=[...new Set([...l,...e.entities,...d,"sun.sun",...t.settings.weather_entity?[t.settings.weather_entity]:[],...t.settings.outage_entity?[t.settings.outage_entity]:[],...p.slice(0,1),...c])],m=[],f=h.filter(g=>{if(!g.includes(".")||!n.states[g])return!1;if(l.has(g))return!0;if(Fi.has(Ie(g))||o.has(g))return!1;let b=n.entities?.[g]?.device_id;return b&&s.has(b)||Bi(n,g)?(m.push(g),!1):!0}),y=f.slice(0,r),w=y.filter(g=>Wi(n,g)),k=new Set(w);return{entities:y.filter(g=>!k.has(g)),stats:w,overflow:f.slice(r),cars:y.filter(g=>l.has(g)),hidden:m}}var Cr={smoke:"smoke",gas:"gas",carbon_monoxide:"co",moisture:"water"};function ji(n,t){return t.type!=="door"||t.wall||t.style&&!Ce.has(t.style)?!1:(!!t.style||n.rooms.some(e=>e.id===t.room_id))&&Pr(n,t)}function Le(n,t,e){let r=new Map,o=new Map(e.furniture);for(let i of t.floors)for(let s of i.furniture){if(!gn(s.type))continue;let a=o.get(s.id)?.power,l=i.placements.find(c=>n.states[c.entity_id]?.attributes.device_class==="power"&&Math.hypot(c.x-s.x,c.z-s.z)<=1.2)?.entity_id,u=a??l;u&&!r.has(u)&&r.set(u,s)}return r}function Nr(n,t,e,r){let o=new Map,i=(a,l)=>{a&&r.has(a)&&!o.has(a)&&o.set(a,l)},s=new Map(e.openings);for(let a of t.floors)for(let l of a.openings){let u=s.get(l.id);if(u)if(l.type==="garage")for(let c of[u.contact,u.cover])i(c,"garage");else if(l.type==="door"){if(ji(a,l))for(let c of[u.contact,u.contact2])i(c,"door")}else[u.contact,u.tilt,u.contact2,u.tilt2].filter(p=>!!p&&r.has(p)).forEach((p,d)=>i(p,d?"window_more":"window"))}for(let a of Le(n,t,e).keys())i(a,"washer");for(let a of t.floors)for(let l of a.placements)if(l.entity_id.startsWith("camera."))for(let u of He(n,l.entity_id))i(u,"camera");for(let a of r){if(o.has(a))continue;let l=Ie(a),u=String(n.states[a]?.attributes.device_class??"");l==="lock"?i(a,"lock"):l==="alarm_control_panel"?i(a,"alarm"):l==="vacuum"?i(a,"robot"):l==="weather"?i(a,"weather"):l==="cover"&&(u==="garage"||u==="gate")?i(a,"garage"):l==="binary_sensor"&&(Cr[u]?i(a,Cr[u]):u==="garage_door"?i(a,"garage"):u==="motion"&&i(a,"motion"))}return o}var Gi={light:["brightness","color_mode","rgb_color","color_temp_kelvin"],cover:["current_position","current_tilt_position"],climate:["hvac_action","current_temperature","temperature"],media_player:["media_title","media_artist","app_name","source","volume_level"],weather:["cloud_coverage","wind_speed","wind_speed_unit"],vacuum:["current_room"],fan:[],alarm_control_panel:[],lock:[],water_heater:[]};function qi(n,t){if(n==="rgb_color")return Array.isArray(t)&&t.every(e=>typeof e=="number")?t.map(e=>Math.round(e)):null;if(typeof t!="number"||!Number.isFinite(t))return t;switch(n){case"brightness":return Math.max(0,Math.min(255,Math.round(Math.round(t/255*50)*2*255/100)));case"color_temp_kelvin":return Math.round(t/50)*50;case"current_position":case"current_tilt_position":case"cloud_coverage":return Math.round(t);case"volume_level":return Math.round(Math.round(t*20)*5)/100;case"current_temperature":case"temperature":case"wind_speed":return Math.round(t*10)/10;default:return t}}function Yi(n){return n==="home"||n==="unavailable"||n==="unknown"?n:"not_home"}function Fe(n){let t=n.entity_id.slice(0,n.entity_id.indexOf("."));if(t==="device_tracker"||t==="person")return{s:Yi(n.state),a:null};let e=Gi[t];if(!e?.length)return{s:n.state,a:null};let r={};for(let o of e){let i=n.attributes[o];if(i==null)continue;let s=qi(o,i);s!=null&&(r[o]=s)}return{s:n.state,a:Object.keys(r).length?r:null}}var De=3e5,Lr=2e4,Xi=[6e4,De,15*6e4,36e5],Zi=(n,t)=>n.startsWith("sensor.")&&t.state!==""&&Number.isFinite(Number(t.state));function Ji(n,t){let e=[];for(let r of n){let o=e[e.length-1];o&&Math.floor(o.t/t)===Math.floor(r.t/t)?e[e.length-1]=r:e.push(r);let i=e[e.length-2];i&&i.k===e[e.length-1].k&&e.pop()}return e}var Gt=class{ids;seen=new Map;lastKey=new Map;startStates;startedAt;seeded=new Set;rows=new Map;count=0;constructor(t,e,r=Date.now()){this.ids=t,this.startStates=e,this.startedAt=r;for(let o of t)this.seen.set(o,e[o]),e[o]&&this.lastKey.set(o,D(Fe(e[o])))}get pending(){return this.count}record(t,e){for(let r of this.ids){let o=t[r];if(o===this.seen.get(r)||(this.seen.set(r,o),!o))continue;let i=Fe(o),s=D(i);if(this.lastKey.get(r)===s)continue;let a=this.rows.get(r),l=a?.[a.length-1],u=Date.parse(o.last_updated??o.last_changed??""),c=Math.max(Number.isFinite(u)?Math.min(e,u):e,l?.t??-1/0);if(l&&Zi(r,o)&&Math.floor(l.t/De)===Math.floor(c/De)){a[a.length-1]={t:c,v:i,k:s},this.lastKey.set(r,s);continue}this.lastKey.set(r,s),a?a.push({t:c,v:i,k:s}):this.rows.set(r,[{t:c,v:i,k:s}]),this.count++}this.count>Lr&&this.compact()}compact(){for(let t of Xi){let e=0;for(let[r,o]of this.rows){let i=Ji(o,t);this.rows.set(r,i),e+=i.length}if(this.count=e,e<=Lr/2)return}}flush(t,e){let r=0,o=0;for(let i of this.ids){if(this.seeded.has(i)||t.tracks.has(i)||t.series.has(i))continue;this.seeded.add(i);let s=this.startStates[i],a=[...s?[{t:this.startedAt,v:Fe(s)}]:[],...this.rows.get(i)??[]],l=ar(i,a);this.rows.delete(i),l&&(t.tracks.set(i,l),t.missing.delete(i),o++,r+=l.times.length)}for(let[i,s]of this.rows){let a=t.tracks.get(i);if(a){r+=xe(a,s);continue}let l=t.series.get(i);l&&(r+=sr(l,s.map(u=>({t:u.t,value:Number(u.v.s)}))))}return this.rows=new Map,this.count=0,t.end=Math.max(t.end,e),{added:r,created:o}}};function Fr(n,t,e){if(!(t.state==="opening"||t.state==="closing")||t.pos===null||!e||e.pos===null)return t.pos;let o=e.t-t.t;return!(o>0)||o>18e4||n<=t.t?t.pos:n>=e.t?e.pos:Math.round(t.pos+(e.pos-t.pos)*(n-t.t)/o)}var A=Math.PI/180;function qt(n,t,e){let r=(e/864e5+24405875e-1-2451545)/36525,o=(280.46646+r*(36000.76983+r*3032e-7))%360,i=357.52911+r*(35999.05029-1537e-7*r),s=.016708634-r*(42037e-9+1267e-10*r),a=Math.sin(i*A)*(1.914602-r*(.004817+14e-6*r))+Math.sin(2*i*A)*(.019993-101e-6*r)+Math.sin(3*i*A)*289e-6,l=125.04-1934.136*r,u=o+a-.00569-.00478*Math.sin(l*A),p=23+(26+(21.448-r*(46.815+r*(59e-5-r*.001813)))/60)/60+.00256*Math.cos(l*A),d=Math.asin(Math.sin(p*A)*Math.sin(u*A)),h=Math.tan(p/2*A)**2,m=4/A*(h*Math.sin(2*o*A)-2*s*Math.sin(i*A)+4*s*h*Math.sin(i*A)*Math.cos(2*o*A)-.5*h*h*Math.sin(4*o*A)-1.25*s*s*Math.sin(2*i*A)),y=(((e/6e4%1440+1440)%1440+m+4*t)%1440+1440)%1440,w=(y/4<0?y/4+180:y/4-180)*A,k=n*A,g=Math.min(1,Math.max(-1,Math.sin(k)*Math.sin(d)+Math.cos(k)*Math.cos(d)*Math.cos(w))),b=Math.acos(g),M=90-b/A;M+=Qi(M);let E=Math.cos(k)*Math.sin(b),P=180;if(Math.abs(E)>1e-9){let _t=Math.acos(Math.min(1,Math.max(-1,(Math.sin(k)*Math.cos(b)-Math.sin(d))/E)))/A;P=w>0?(_t+180)%360:(540-_t)%360}return{elevation:M,azimuth:P}}function Qi(n){if(n>85)return 0;let t=Math.tan(n*A);return(n>5?58.1/t-.07/t**3+86e-6/t**5:n>-.575?1735+n*(-518.2+n*(103.4+n*(-12.79+n*.711))):-20.772/t)/3600}function ze(n,t,e){return qt(n,t,e).elevation<-.833}function Dr(n,t,e,r,o=5*6e4){let i=[],s=null;for(let a=e;a<=r;a+=o){let l=ze(n,t,a);l&&s===null&&(s=a),!l&&s!==null&&(i.push([s,a]),s=null)}return s!==null&&i.push([s,r]),i}var Zt=class extends Error{constructor(t){super(`Time travel is read-only: ${t}`),this.name="ReplayReadOnly"}},ts=new Set(["home_3d/building/get","home_3d/image/get","home_3d/packs/list","home_3d/timetravel/history","config/area_registry/list","history/history_during_period","recorder/statistics_during_period"]),es=new Set(["home_3d/building/subscribe"]),We={light:["brightness","color_mode","rgb_color","color_temp_kelvin","color_temp","hs_color","xy_color","rgbw_color","rgbww_color","effect"],cover:["current_position","current_tilt_position"],climate:["hvac_action","current_temperature","temperature","target_temp_high","target_temp_low","current_humidity","preset_mode","fan_mode"],media_player:["media_title","media_artist","media_album_name","app_name","app_id","source","volume_level","is_volume_muted","entity_picture","media_content_id","media_duration","media_position","media_position_updated_at","media_series_title","media_season","media_episode","media_channel"],weather:["cloud_coverage","wind_speed","wind_speed_unit","temperature","humidity","pressure","wind_bearing","visibility","dew_point","uv_index","apparent_temperature","precipitation"],fan:["percentage","preset_mode","oscillating","direction"],vacuum:["battery_level","status","fan_speed"],water_heater:["current_temperature","temperature","operation_mode"],humidifier:["humidity","current_humidity","mode"],alarm_control_panel:["changed_by"],lock:["changed_by"],device_tracker:["latitude","longitude","gps_accuracy","altitude","course","speed","vertical_accuracy","battery_level","ip","host_name","mac","zone","in_zones"],sun:["elevation","azimuth","rising","next_rising","next_setting","next_dawn","next_dusk","next_noon","next_midnight"]},zr=["person.","device_tracker."],Ve=n=>n.slice(0,n.indexOf("."));function Yt(n,t){if(!t?.some(r=>r in n))return n;let e={...n};for(let r of t)delete e[r];return e}function Xt(n){throw typeof window<"u"&&window.dispatchEvent(new CustomEvent("home3d-replay-blocked",{detail:{what:n}})),new Zt(n)}function ns(n,t){let e=n,r={...n,states:t};r.callService=(o,i)=>Xt(`${o}.${i}`),r.callWS=o=>ts.has(String(o.type))?n.callWS(o):Xt(String(o.type)),r.connection={subscribeMessage:(o,i)=>es.has(String(i.type))?n.connection.subscribeMessage(o,i):Promise.reject(new Zt(String(i.type)))};for(let o of["callApi","callApiRaw"]){let i=e[o];typeof i=="function"&&(r[o]=(s,...a)=>String(s).toUpperCase()==="GET"?i.call(n,s,...a):Xt(`${s} ${String(a[0])}`))}for(let o of["sendWS","fetchWithAuth"])o in e&&(r[o]=()=>Xt(o));return r}var rs=new Set(["light","switch","input_boolean","binary_sensor","fan"]),Jt=class{timeline;cursor;requested;allowed;trackAt=new Map;location;slots=new Map;steps=new Map;live=null;frozen;base=null;states={};hass=null;pulses=[];constructor(t,e){this.timeline=t,this.cursor=new et(t),this.cursor.tracks.forEach((o,i)=>this.trackAt.set(o.id,i)),this.location=e.location??null,this.frozen=e.states??null;let r=new Set([...e.allowed??[]].filter(o=>o.startsWith("device_tracker.")||o.startsWith("person.")));this.allowed=r,this.requested=[...new Set([...e.requested,...t.tracks.keys(),...t.series.keys()])].filter(o=>r.has(o)||!zr.some(i=>o.startsWith(i)))}refresh(){let t=this.cursor.t;this.cursor=new et(this.timeline),this.trackAt.clear(),this.cursor.tracks.forEach((e,r)=>this.trackAt.set(e.id,r)),Number.isFinite(t)&&this.cursor.at(t)}hassAt(t,e,r=!0){let o=this.frozen??=t.states,i=!1;if(!this.base){this.base={};for(let[l,u]of Object.entries(o))zr.some(c=>l.startsWith(c))||(this.base[l]=l.startsWith("camera.")&&u.attributes.entity_picture?{...u,attributes:Yt(u.attributes,["entity_picture","access_token"])}:u);i=!0}this.sameContext(t)||(this.live=t,i=!0);let s=!r&&e>this.cursor.t&&Number.isFinite(this.cursor.t)?this.cursor.idx.slice():null;this.cursor.at(e),this.pulses=s?this.findPulses(s):[];let a=[];for(let l of this.requested){let u=this.slots.get(l),c=this.slot(l,e,o[l],u);c!==u&&(this.slots.set(l,c),a.push(l))}if(!i&&!a.length&&this.hass)return this.hass;if(i){this.states={...this.base};for(let l of this.requested){let u=this.slots.get(l);u&&(this.states[l]=u.obj)}}else{this.states={...this.states};for(let l of a)this.states[l]=this.slots.get(l).obj}return this.hass=ns(this.live,this.states),this.hass}findPulses(t){let e=[],r=this.cursor.idx;for(let o=0;o<r.length;o++){let i=t[o],s=r[o];if(i<0||s-i<2)continue;let a=this.cursor.tracks[o];if(!rs.has(Ve(a.id)))continue;let l=a.values[a.vals[i]].s;if(a.values[a.vals[s]].s===l){for(let u=i+1;u<s;u++)if(a.values[a.vals[u]].s!==l){e.push(a.id);break}}}return e}sameContext(t){let e=this.live;if(!e)return!1;if(e===t)return!0;let r=t;for(let o in r)if(o!=="states"&&r[o]!==e[o])return!1;for(let o in e)if(!(o in r))return!1;return!0}slot(t,e,r,o){let i=this.allowed.has(t)?void 0:r,s=this.trackAt.get(t),a=this.timeline.series.get(t),l,u;if(t==="sun.sun"&&this.location){let c=qt(this.location.lat,this.location.lon,e),p=Math.round(c.elevation*2)/2,d=Math.round(c.azimuth*2)/2,h=qt(this.location.lat,this.location.lon,e+6e5).elevation>c.elevation;l=`${p}|${d}|${h}`,u=()=>({entity_id:t,state:c.elevation>-.833?"above_horizon":"below_horizon",attributes:{...Yt(i?.attributes??{},We.sun),elevation:p,azimuth:d,rising:h}})}else if(s!==void 0&&this.cursor.idx[s]>=0){let c=this.cursor.tracks[s],p=this.cursor.idx[s],d=c.values[c.vals[p]],h=t.startsWith("cover.")?this.coverPos(c,p,e):null;l=h===null?`${p}`:`${p}:${h}`,u=()=>{let m={...Yt(i?.attributes??{},We[Ve(t)]),...d.a??{}};h!==null&&(m.current_position=h),t==="sun.sun"&&m.elevation===void 0&&Object.assign(m,{elevation:d.s==="above_horizon"?25:-12,azimuth:180});let f=c.since[p];return f>this.timeline.start?{entity_id:t,state:d.s,attributes:m,last_changed:new Date(f).toISOString()}:{entity_id:t,state:d.s,attributes:m}}}else if(a){let c=G(a,e),p=this.stepOf(t,a,i),d=Zn(c,p);l=`n${d}`,u=()=>({entity_id:t,state:d,attributes:i?.attributes??{},last_changed:new Date(e).toISOString()})}else l="none",u=()=>({entity_id:t,state:"unknown",attributes:Yt(i?.attributes??{},We[Ve(t)])});return o&&o.key===l&&o.attrs===i?.attributes?o:{key:l,attrs:i?.attributes,obj:u()}}coverPos(t,e,r){let o=t.values[t.vals[e]];if(o.s!=="opening"&&o.s!=="closing")return null;let i=a=>typeof a.a?.current_position=="number"?a.a.current_position:null,s=e+1<t.times.length?{t:t.times[e+1],pos:i(t.values[t.vals[e+1]])}:null;return Fr(r,{t:t.times[e],state:o.s,pos:i(o)},s)}stepOf(t,e,r){let o=this.steps.get(t);if(o===void 0){let i=e.mean.find(s=>!Number.isNaN(s))??0;o=Xn(r?.attributes.unit_of_measurement,this.live?.entities?.[t]?.display_precision,i),this.steps.set(t,o)}return o}rows(t,e,r){let o={};for(let i of t){let s=this.timeline.tracks.get(i);if(!s)continue;let a=[];for(let l=Math.max(0,R(s.times,e));l<s.times.length&&s.times[l]<=r;l++)a.push({s:s.values[s.vals[l]].s,lu:s.times[l]/1e3});a.length&&(o[i]=a)}return o}};var Wr=new Set(["cleaning","paused","returning"]),os=new Set(["","unknown","unavailable","none","null"]);function Vr(n,t,e){if(!n)return[];let r=u=>n.values[n.vals[u]].s,o=R(n.times,e);if(o<0||!Wr.has(r(o)))return[];let i=o;for(;i>0&&Wr.has(r(i-1));)i--;let s=n.times[i],a=[],l=u=>{let c=typeof u=="string"?u.trim():"";!os.has(c.toLowerCase())&&a[a.length-1]!==c&&a.push(c)};if(t){let u=Math.max(0,R(t.times,s));for(t.times[u]<s-6e4&&u++;u<t.times.length&&t.times[u]<=e;u++)l(t.values[t.vals[u]].s)}else for(let u=i;u<=o;u++)l(n.values[n.vals[u]].a?.current_room);return a}var Be=n=>n.slice(0,n.indexOf("."));function is(n,t){let e=n.entities?.[t];return e?e.area_id??(e.device_id?n.devices?.[e.device_id]?.area_id??null:null):null}function Ue(n,t){let e=new Map(t.furniture),r=n.floors.flatMap(o=>o.furniture.filter(i=>ee(i.type)).map(i=>e.get(i.id)?.entity));return new Set(r.filter(o=>!!o&&o.startsWith("switch.")))}function Br(n,t,e){let r=[],o=new Map;for(let l of Object.keys(n.entities??{})){let u=is(n,l);u&&o.set(u,[...o.get(u)??[],l])}let i=new Map(e.openings),s=new Map(e.furniture),a=Ue(t,e);for(let l of t.floors)for(let u of l.rooms){if(u.points.length<3)continue;let c=new Set(u.area_id?o.get(u.area_id)??[]:[]);for(let m of l.placements)H([m.x,m.z],u.points)&&c.add(m.entity_id);for(let m of l.furniture){let f=s.get(m.id);f?.entity&&H([m.x,m.z],u.points)&&c.add(f.entity)}let p=[];for(let m of l.openings){if(m.room_id!==u.id)continue;let f=i.get(m.id),y=f?[f.contact,f.tilt,f.contact2,f.tilt2].filter(w=>!!w):[];for(let w of y)c.add(w);y.length&&m.type!=="door"&&m.type!=="garage"&&p.push(y)}let d=[...c].filter(m=>!!n.states[m]),h=m=>n.states[m]?.attributes.device_class;r.push({floorId:l.id,roomId:u.id,name:u.name,lights:d.filter(m=>Be(m)==="light"||a.has(m)),windows:p,climates:d.filter(m=>Be(m)==="climate"),temps:d.filter(m=>Be(m)==="sensor"&&h(m)==="temperature"),all:d})}return r}function Ur(n){let t=new Map;for(let e of n)for(let r of e.all)t.has(r)||t.set(r,e);return t}var Ke=36e5;function yt(n,t,e){let r=n.map(([i,s])=>[Math.max(i,t),Math.min(s,e)]).filter(([i,s])=>s>i);r.sort((i,s)=>i[0]-s[0]);let o=[];for(let i of r){let s=o[o.length-1];s&&i[0]<=s[1]?s[1]=Math.max(s[1],i[1]):o.push([i[0],i[1]])}return o}var Qt=n=>n.reduce((t,[e,r])=>t+(r-e),0);function ss(n,t,e){let r=[],o=null;for(let i=0;i<n.times.length;i++){let s=t(n.values[n.vals[i]]);s&&o===null&&(o=n.times[i]),!s&&o!==null&&(r.push([o,n.times[i]]),o=null)}return o!==null&&e>o&&r.push([o,e]),r}function jr(n,t,e,r,o=2*Ke){let i=yt(t.flatMap(l=>{let u=n.tracks.get(l);return u?rt(u,Y,n.end):[]}),e,r);if(!t.some(l=>n.tracks.has(l)))return[];let s=[],a=e;for(let[l,u]of i)l-a>=o&&s.push([a,l]),a=Math.max(a,u);return r-a>=o&&s.push([a,r]),s}function Gr(n){for(let t=n.length-1;t>=0;t--){let[e,r]=n[t],o=0;for(let i=e;i<r;i+=6e5){let s=nt(i);s>=7&&s<22&&(o+=Math.min(6e5,r-i))}if(o>=Ke)return[e,r]}return null}var Kr=["alarm","door","window","window_open","light_on","motion","appliance"];function qr(n){let{timeline:t,roles:e,events:r,from:o,to:i}=n,s=[],a=new Map,l=(c,p,d)=>{let h=`${c}:${p}`,m=a.get(h);if(m)m.count++,m.t=Math.min(m.t,d);else{let f={kind:c,entity:p,t:d,count:1,ms:0};a.set(h,f),s.push(f)}};for(let c of r)c.t<o||c.t>i||(zt.has(c.kind)||c.kind==="rain"?s.push({kind:"alarm",entity:c.entity,t:c.t,count:1,ms:0,event:c.kind}):c.kind==="door"||c.kind==="garage"||c.kind==="lock"?l("door",c.entity,c.t):c.kind==="window"?l("window",c.entity,c.t):(c.kind==="washer"||c.kind==="robot_done")&&s.push({kind:"appliance",entity:c.entity,t:c.t,count:1,ms:0,event:c.kind}));for(let c of n.motion){let p=t.tracks.get(c);if(p){for(let d of gt(p))d.from!==null&&d.t>=o&&d.t<=i&&d.to==="on"&&d.from!=="on"&&!ht.has(d.from)&&l("motion",c,d.t);if(p.dropped)for(let d of p.dropped)d>=o&&d<=i&&l("motion",c,d)}}let u=(c,p,d,h)=>{let m=yt(d,o,i),f=Qt(m);(f>=h||m.length&&m[m.length-1][1]>=i&&f>=6e4)&&s.push({kind:c,entity:p,t:m[0][0],count:m.length,ms:f})};for(let c of n.lights){let p=t.tracks.get(c);p&&u("light_on",c,rt(p,as,t.end),15*6e4)}for(let[c,p]of e){if(p!=="window"&&p!=="window_more")continue;let d=t.tracks.get(c);d&&u("window_open",c,rt(d,Y,t.end),30*6e4)}return s.sort((c,p)=>Kr.indexOf(c.kind)-Kr.indexOf(p.kind)||(c.kind==="light_on"||c.kind==="window_open"?p.ms-c.ms:c.t-p.t))}var as=new Set(["on"]);function ls(n,t,e,r){let o=1/0,i=-1/0,s=n.series.get(t);if(s)for(let a=0;a<s.mean.length;a++){let l=s.start+(a+.5)*s.step,u=s.mean[a];l<e||l>r||Number.isNaN(u)||(o=Math.min(o,u),i=Math.max(i,u))}else{let a=n.tracks.get(t);if(a)for(let l=Math.max(0,R(a.times,e));l<a.times.length&&a.times[l]<=r;l++){let u=Number(a.values[a.vals[l]].s);Number.isFinite(u)&&(o=Math.min(o,u),i=Math.max(i,u))}}return Number.isFinite(o)?[o,i]:null}function Yr(n,t,e,r,o=null){let i=Math.min(r,n.end),s=[],a=(l,u)=>l.flatMap(c=>{let p=n.tracks.get(c);return p?ss(p,u,n.end):[]});for(let l of t){let u=Qt(yt(a(l.lights,m=>m.s==="on"),e,i)),c=Qt(yt(a(l.windows.flat(),m=>Y.has(m.s)),e,i)),p=Qt(yt(a(l.climates,m=>m.a?.hvac_action==="heating"),e,i)),d=null,h=null;for(let m of l.temps){let f=ls(n,m,e,i);f&&(d=d===null?f[0]:Math.min(d,f[0]),h=h===null?f[1]:Math.max(h,f[1]))}(u||c||p||d!==null)&&s.push({roomId:l.roomId,name:l.name,lightMs:u,windowMs:c,heatMs:p,tMin:d,tMax:h})}return{from:e,to:r,rooms:s,energy:o}}function us(n,t,e){let r=n.series.get(t);if(r){let s=G(r,e);return Number.isFinite(s)?String(s):null}let o=n.tracks.get(t);if(!o)return null;let i=R(o.times,e);return i<0?null:o.values[o.vals[i]].s}function Xr(n,t,e,r,o,i){let s={};for(let a of o){let l=us(n,a,i);l!==null&&(s[a]={entity_id:a,state:l,attributes:t[a]?.attributes??{}})}return yn({states:s},e,[],r)}function Zr(n,t){let e=n.energy;return[...new Set([e.grid,e.solar,e.battery,e.battery_soc,e.consumption,...(e.systems??[]).flatMap(r=>[r.grid,r.solar,r.battery,r.battery_soc]),t.grid,t.gridExport,...t.solar,...t.battery,...t.charge,...t.soc].filter(r=>!!r))]}function Jr(n,t,e,r=3e5){let o=0,i=0,s=0,a=0,l=!1,u=r/Ke/1e3;for(let c=t+r/2;c<e;c+=r){let p=n(c);p.solar===null&&p.grid===null&&p.consumption===null||(l=!0,o+=Math.max(0,p.solar??0)*u,i+=Math.max(0,p.grid??0)*u,s+=Math.max(0,-(p.grid??0))*u,a+=Math.max(0,p.consumption??0)*u)}return l?{pv:o,imp:i,exp:s,use:a,self:a>0?Math.min(1,Math.max(0,1-i/a)):null}:null}var C=24*36e5,je=150,Ge=250,cs=10*1024*1024,ds=6e4,ps=6e4,Qr=1e4;function z(n,t){try{return t!==void 0&&Er(`home3d.tt-${n}`,t),localStorage.getItem(`home3d.tt-${n}`)}catch{return null}}var qe=class{hass=null;replay;state="loading";error=null;progress=0;playback=null;timeline=null;events=[];allEvents=[];names=new Map;gaps=[];nights=[];rooms=[];roomOf=new Map;opts;end;range;loadingDay=null;full=!1;version=0;follow=z("follow")==="1";stopImportant=z("stop")!=="0";lastClosed;t;live;startStates;replayer=null;roles=new Map;weather=null;devices=null;energyIds=[];requested=[];cars=[];liveLog=null;quality;low;timer;last=0;followAt=0;eventsAt=0;flushedAt=0;derivePending=!1;gapsTo=0;wanted=null;needFrom=null;olderRunning=!1;disposed=!1;daySummaries=new Map;listeners=new Set;onVisible=()=>{document.hidden||!this.playback?.playing||(this.last=performance.now(),this.schedule())};constructor(t){this.opts=t,this.live=t.live,this.startStates=t.live.states,this.quality=t.quality,this.low=t.spec.low,this.t=t.t,globalThis.window?.addEventListener?.(Pe,this.onPrefs),Se(ke(t.live)),this.end=Date.now(),this.range=t.range==="7d"?"7d":"24h";let e=Number(z("closed"));this.lastClosed=Number.isFinite(e)&&e>0&&e<this.end?e:null;let r=this;this.replay={t:this.end,seek:0,pulses:[],focus:null,focusSeq:0,rows:(o,i,s)=>r.replayer?.rows(o,i,s)??{},listen:o=>r.listen(o),stats:(o,i,s)=>r.timeline?ur(r.timeline,o,i,s):{},robotRooms:(o,i)=>r.timeline?Vr(r.timeline.tracks.get(o),i?r.timeline.tracks.get(i):void 0,r.replay.t):[],setQuality:(o,i)=>r.setQuality(o,i)},document.addEventListener("visibilitychange",this.onVisible),this.load()}listen(t){return this.listeners.add(t),()=>this.listeners.delete(t)}notify(){for(let t of this.listeners)t()}get playing(){return!!this.playback?.playing}get maxDays(){return(this.quality==="low"||this.low)&&this.opts.range!=="7d"?2:7}get start(){return this.end-(this.range==="7d"?this.maxDays:1)*C}get recorderStart(){let t=this.timeline?.keepDays;return typeof t=="number"&&t>0?this.end-t*C:null}get atNow(){let t=this.playback;return!!t&&!t.playing&&t.t>=t.end-1e3&&Date.now()-t.end<12e4}get location(){let t=this.live.config;return typeof t?.latitude=="number"&&typeof t?.longitude=="number"?{lat:t.latitude,lon:t.longitude}:null}get energy(){return!!this.opts.spec.energy&&this.energyIds.length>0}async fetchWindow(t,e,r){let o=Ne(this.live,this.opts.building,this.opts.spec),i=Math.max(1,Math.ceil(o.entities.length/je),Math.ceil(o.stats.length/Ge)),s=[];for(let a=0;a<i;a++){let l=o.entities.slice(a*je,(a+1)*je),u=o.stats.slice(a*Ge,(a+1)*Ge),c={type:"home_3d/timetravel/history",start_time:t/1e3,end_time:e/1e3,entity_ids:l,statistic_ids:u},p=o.cars.filter(d=>l.includes(d));if(p.length&&(c.car_trackers=p),s.push(await this.live.callWS(c)),this.disposed)return null;r?.((a+1)/i)}return Qn(s)}async load(){this.state="loading",this.error=null,this.progress=0,this.notify();let{building:t,spec:e}=this.opts,r=this.live,o=Ne(r,t,e),i;try{i=await this.fetchWindow(this.end-C,this.end,u=>{this.progress=u,this.notify()})}catch(u){if(this.disposed)return;let c=u;this.state="error",this.error=c?.code??c?.message??String(u),this.notify();return}if(!i)return;let s=t.presence.flatMap(u=>[u.sensor]).filter(u=>!!u);this.requested=[...o.entities,...o.stats,...o.overflow,...o.hidden,...s],this.cars=o.cars;let a=new Map(e.furniture);this.devices=e.energy?ie(t,u=>a.get(u.id)?.power??null):null,this.energyIds=this.devices?Zr(t,this.devices):[],this.rooms=Br(r,t,e),this.roomOf=Ur(this.rooms);for(let[u,c]of Le(r,t,e))this.names.set(u,c.name||this.t(`furn_${c.type}`));this.setTimeline(i);let l=typeof this.opts.at=="number"?this.opts.at:jt(this.opts.at??null,this.end);this.playback=new Ut(i.start,this.end,l??this.end-36e5,this.opts.speed??void 0,this.range==="7d"?Re:Kt),this.liveLog=new Gt([...o.entities,...o.stats,...o.overflow],this.startStates,this.end),this.liveLog.record(this.live.states,Date.now()),this.flushedAt=Date.now(),this.state="ready",this.apply(!0),this.range==="7d"&&this.loadOlder()}setTimeline(t){let{building:e,spec:r}=this.opts,o=this.live,i=new Set([...t.tracks.keys(),...t.series.keys()]);this.roles=Nr(o,e,r,i),nr(t)>or&&ir(t,this.motion()),this.timeline=t,this.version++,this.daySummaries.clear(),this.replayer=new Jt(t,{requested:this.requested,location:this.location,states:this.startStates,allowed:this.cars}),this.weather??=[e.settings.weather_entity,...Object.keys(o.states).filter(s=>s.startsWith("weather."))].find(s=>!!s&&i.has(s))??null,this.findEvents(),this.gaps=ve(t),this.gapsTo=t.end,this.updateNights()}findEvents(){let t=this.timeline;if(!t)return;let{building:e,spec:r}=this.opts,o=this.devices,i=o&&r.energy?{solar:e.energy.solar?[e.energy.solar]:o.solar,soc:e.energy.battery_soc?[e.energy.battery_soc]:o.soc,sunDown:l=>this.sunDown(l)}:null,s=e.settings.outage_entity,a=s&&this.live.states[s]?{id:s,attributes:this.live.states[s].attributes}:null;this.allEvents=mr({timeline:t,roles:this.roles,weather:this.weather,energy:i,outage:a}),this.events=this.allEvents.filter(l=>!pr.has(l.kind))}sunDown(t){let e=this.location;if(e)return ze(e.lat,e.lon,t);let r=this.timeline?.tracks.get("sun.sun"),o=r?R(r.times,t):-1;return!!r&&o>=0&&r.values[r.vals[o]].s==="below_horizon"}shownEvents(t=!1){let e=this.playback,r=t?this.allEvents:this.events;return e?vr(r,Math.max(e.start,this.start),this.end):r}motion(){return[...this.roles].filter(([,t])=>t==="motion"||t==="camera").map(([t])=>t)}updateNights(){let t=this.location;this.nights=t?Dr(t.lat,t.lon,this.start,this.end):this.sunNights()}async loadOlder(){if(!this.olderRunning){this.olderRunning=!0;try{for(;!this.disposed&&this.timeline&&!this.full;){let t=this.timeline.start,e=Math.min(this.range==="7d"?this.start:1/0,this.needFrom??1/0);if(t<=e+6e4)break;let r=this.recorderStart;if(r!==null&&t<=r||this.timeline.oldest!==null&&this.timeline.oldest>this.timeline.start)break;this.loadingDay=t-C,this.notify();let o;try{o=await this.fetchWindow(t-C,t)}catch(l){console.warn("Home 3D: time travel could not load an older day",l);break}if(!o||this.disposed||!this.timeline)return;let i=er(o,this.timeline);this.setTimeline(i),rr(i)>cs&&(this.full=!0);let s=this.playback;if(!s)continue;s.setRange(Math.max(i.start,this.start),this.end);let a=!1;this.wanted!==null&&this.wanted>=s.start&&(s.seek(this.wanted),this.wanted=null,a=!0),this.apply(!0,a)}}finally{this.olderRunning=!1,this.disposed||(this.loadingDay=null,this.notify())}}}setRange(t){let e=this.playback;if(t===this.range||!e||!this.timeline)return;this.range=t;let r=e.t;e.setRange(Math.max(this.timeline.start,this.start),this.end,t==="7d"?Re:Kt),this.updateNights(),e.t!==r?this.apply(!0):this.notify(),t==="7d"&&this.loadOlder()}sunNights(){let t=this.timeline?.tracks.get("sun.sun");if(!t)return[];let e=[],r=null;for(let o=0;o<t.times.length;o++){let i=t.values[t.vals[o]].s==="below_horizon";i&&r===null&&(r=t.times[o]),!i&&r!==null&&(e.push([r,t.times[o]]),r=null)}return r!==null&&e.push([r,this.end]),e}apply(t,e=t){let r=this.playback;if(!r||!this.replayer||this.disposed)return;this.replay.t=r.t,e&&this.replay.seek++;let o=this.replayer.hassAt(this.live,r.t,t);this.replay.pulses=this.replayer.pulses,(o!==this.hass||t)&&(this.hass=o,this.opts.onChange()),this.notify()}setLive(t){this.live=t,Se(ke(t));let e=Date.now();this.liveLog?.record(t.states,e);let r=this.playback,o=!1;if(this.state==="ready"&&r&&this.liveLog&&(this.liveLog.pending&&e-this.flushedAt>=ps||this.derivePending&&e-this.eventsAt>Qr)){let i=!r.playing&&r.t>=r.end-1e3;this.edge(e),i&&r.seek(r.end),this.replay.t=r.t,o=!0}this.replayer&&r&&(this.hass=this.replayer.hassAt(t,r.t)),o&&this.notify()}setQuality(t,e){let r=this.maxDays;this.quality=t,this.low=e;let o=this.playback;if(r===this.maxDays||!o||!this.timeline)return;let i=this.end-this.maxDays*C,s=this.timeline.start<i-6e4;if(s)this.setTimeline(lr(this.timeline,i)),this.full=!1,this.needFrom!==null&&this.needFrom<i&&(this.needFrom=null),this.wanted!==null&&this.wanted<i&&(this.wanted=null);else if(this.range!=="7d")return;let a=o.t;o.setRange(Math.max(this.timeline.start,this.start),this.end),this.updateNights(),s||o.t!==a?this.apply(!0,o.t!==a):this.notify(),this.loadOlder()}play(){let t=this.playback;if(!t)return;let e=t.t>=t.end;t.play(),e&&this.apply(!0),this.last=performance.now(),this.schedule(),this.notify()}pause(){this.playback?.pause(),clearTimeout(this.timer),this.timer=void 0,this.derivePending&&this.derive(Date.now()),this.notify()}toggle(){this.playback?.playing?this.pause():this.play()}seek(t,e=!1){this.playback&&(e&&this.pause(),this.wanted=null,this.playback.seek(t),this.last=performance.now(),this.apply(!0))}step(t){let e=this.playback;if(!e)return;let r=wr(this.shownEvents(),e.t,t);this.seek(r?r.t:t>0?e.end:e.start,!0)}goTo(t){this.seek(t.t,!0),this.focusOn(t.entity)}focusOn(t){this.replay.focus=t,this.replay.focusSeq++,this.notify()}yesterday(){let t=this.playback;if(!t)return;let e=t.t-C;e<t.start&&this.range==="24h"&&this.setRange("7d"),this.seek(Math.max(e,t.start),!0),e<t.start&&this.olderRunning&&(this.wanted=e)}setFollow(t){this.follow=t,z("follow",t?"1":"0"),this.notify()}setStopImportant(t){this.stopImportant=t,z("stop",t?"1":"0"),this.notify()}nextSpeed(){this.playback?.nextSpeed(),this.notify()}awayOffer(){let t=this.timeline;return t?Gr(jr(t,this.motion(),t.start,this.end)):null}away(t,e){let r=this.timeline;if(!r)return[];let o=Ue(this.opts.building,this.opts.spec);return qr({timeline:r,roles:this.roles,events:this.allEvents,lights:[...r.tracks.keys()].filter(i=>i.startsWith("light.")||o.has(i)),motion:this.motion(),from:t,to:e})}ensureLoaded(t){let e=this.timeline;!e||e.start<=t+6e4||this.needFrom!==null&&this.needFrom<=t||t<this.end-this.maxDays*C-C||(this.needFrom=t,this.loadOlder())}daySummary(t){let e=this.timeline;if(!e||t+C<=e.start||t>e.end)return null;let r=`${t}|${this.version}`,o=this.daySummaries.get(r);if(!o){let i=Lt(t),s=Math.max(t,e.start),a=Math.min(i,e.end),l=this.devices,u=this.energy&&l?Jr(c=>Xr(e,this.live.states,this.opts.building,l,this.energyIds,c),s,a):null;o=Yr(e,this.rooms,s,a,u),this.daySummaries.set(r,o)}return o}schedule(){clearTimeout(this.timer),this.timer=void 0;let t=this.playback;!t?.playing||this.disposed||document.hidden||(this.timer=setTimeout(()=>{this.timer=void 0;let e=performance.now(),r=Math.min(2e3,e-this.last);this.last=e;let o=t.t;if(t.end-t.t<=ds+r*t.speed&&this.edge(),t.advance(r)){let i=this.stopImportant&&t.speed>=900?Te(this.allEvents,o,t.t,s=>zt.has(s.kind)):null;if(i){t.seek(i.t),t.pause(),this.apply(!0),this.focusOn(i.entity);return}if(this.apply(!1),this.follow&&e-this.followAt>2500){let s=Te(this.events,o,t.t,()=>!0);s&&(this.followAt=e,this.focusOn(s.entity))}}t.playing?this.schedule():(this.derivePending&&this.derive(Date.now()),this.notify())},_r(this.quality,this.low)))}edge(t=Date.now()){let e=this.playback,r=this.timeline;if(!e||!r||!this.liveLog||t-this.end<1e3&&!this.liveLog.pending&&!this.derivePending)return;let{added:o,created:i}=this.liveLog.flush(r,t);this.flushedAt=t,this.end=t,e.setRange(Math.max(r.start,this.start),t),i&&this.replayer?.refresh(),(o||i)&&(this.derivePending=!0),this.derivePending&&(!e.playing||t-this.eventsAt>Qr)&&this.derive(t)}derive(t){let e=this.timeline;if(!e)return;this.derivePending=!1,this.eventsAt=t,this.findEvents();let r=Math.max(e.start,this.gapsTo-30*6e4),o=this.gaps.filter(([a])=>a<r).map(([a,l])=>[a,Math.min(l,r)]),i=ve(e,void 0,void 0,void 0,r),s=o[o.length-1];s&&i.length&&s[1]>=r&&i[0][0]<=r&&(s[1]=i.shift()[1]),this.gaps=[...o,...i],this.gapsTo=e.end,this.updateNights(),this.version++,this.daySummaries.clear()}exit(){this.opts.onExit()}onPrefs=()=>{this.follow=z("follow")==="1",this.stopImportant=z("stop")!=="0",this.notify()};dispose(){globalThis.window?.removeEventListener?.(Pe,this.onPrefs),!this.disposed&&this.state==="ready"&&z("closed",String(Date.now())),this.disposed=!0,clearTimeout(this.timer),this.timer=void 0,this.listeners.clear(),this.liveLog=null,document.removeEventListener("visibilitychange",this.onVisible)}};function Ac(n){return new qe(n)}export{cs as MAX_BYTES,qe as Session,Ac as startTimeTravel};
