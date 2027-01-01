var Je=/^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i,_e=globalThis,Xe=o=>Je.test(o)?"rtl":"ltr";function X(o,e=_e.__home3dShown??"en"){_e.__home3dShown=e;let t=Xe(e);o.getAttribute("lang")!==e&&o.setAttribute("lang",e),o.getAttribute("dir")!==t&&o.setAttribute("dir",t)}function x(o){return/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(o)?`\u2068${o}\u2069`:o}var z=globalThis,N=z.ShadowRoot&&(z.ShadyCSS===void 0||z.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Q=Symbol(),ye=new WeakMap,M=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==Q)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(N&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=ye.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&ye.set(t,e))}return e}toString(){return this.cssText}},xe=o=>new M(typeof o=="string"?o:o+"",void 0,Q),ee=(o,...e)=>{let t=o.length===1?o[0]:e.reduce((n,r,i)=>n+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+o[i+1],o[0]);return new M(t,o,Q)},ve=(o,e)=>{if(N)o.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),r=z.litNonce;r!==void 0&&n.setAttribute("nonce",r),n.textContent=t.cssText,o.appendChild(n)}},te=N?o=>o:o=>o instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return xe(t)})(o):o;var{is:Qe,defineProperty:et,getOwnPropertyDescriptor:tt,getOwnPropertyNames:nt,getOwnPropertySymbols:rt,getPrototypeOf:ot}=Object,H=globalThis,we=H.trustedTypes,it=we?we.emptyScript:"",st=H.reactiveElementPolyfillSupport,T=(o,e)=>o,ne={toAttribute(o,e){switch(e){case Boolean:o=o?it:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,e){let t=o;switch(e){case Boolean:t=o!==null;break;case Number:t=o===null?null:Number(o);break;case Object:case Array:try{t=JSON.parse(o)}catch{t=null}}return t}},$e=(o,e)=>!Qe(o,e),ke={attribute:!0,type:String,converter:ne,reflect:!1,useDefault:!1,hasChanged:$e};Symbol.metadata??=Symbol("metadata"),H.litPropertyMetadata??=new WeakMap;var b=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ke){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&et(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=tt(this.prototype,e)??{get(){return this[t]},set(s){this[t]=s}};return{get:r,set(s){let a=r?.call(this);i?.call(this,s),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ke}static _$Ei(){if(this.hasOwnProperty(T("elementProperties")))return;let e=ot(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(T("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(T("properties"))){let t=this.properties,n=[...nt(t),...rt(t)];for(let r of n)this.createProperty(r,t[r])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,r]of t)this.elementProperties.set(n,r)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let r=this._$Eu(t,n);r!==void 0&&this._$Eh.set(r,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let r of n)t.unshift(te(r))}else e!==void 0&&t.push(te(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return ve(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&n.reflect===!0){let i=(n.converter?.toAttribute!==void 0?n.converter:ne).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let i=n.getPropertyOptions(r),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:ne;this._$Em=r;let a=s.fromAttribute(t,i.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let s=this.constructor;if(r===!1&&(i=this[e]),n??=s.getPropertyOptions(e),!((n.hasChanged??$e)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(s._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},s){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,s??t??this[e]),i!==!0||s!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),r===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,i]of this._$Ep)this[r]=i;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[r,i]of n){let{wrapped:s}=i,a=this[r];s!==!0||this._$AL.has(r)||a===void 0||this.C(r,void 0,i,a)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};b.elementStyles=[],b.shadowRootOptions={mode:"open"},b[T("elementProperties")]=new Map,b[T("finalized")]=new Map,st?.({ReactiveElement:b}),(H.reactiveElementVersions??=[]).push("2.1.2");var oe=globalThis,Se=o=>o,D=oe.trustedTypes,Ee=D?D.createPolicy("lit-html",{createHTML:o=>o}):void 0,ie="$lit$",_=`lit$${Math.random().toFixed(9).slice(2)}$`,se="?"+_,lt=`<${se}>`,k=document,C=()=>k.createComment(""),L=o=>o===null||typeof o!="object"&&typeof o!="function",le=Array.isArray,Oe=o=>le(o)||typeof o?.[Symbol.iterator]=="function",re=`[ 	
\f\r]`,O=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Pe=/-->/g,Re=/>/g,v=RegExp(`>|${re}(?:([^\\s"'>=/]+)(${re}*=${re}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ae=/'/g,Me=/"/g,Ce=/^(?:script|style|textarea|title)$/i,ae=o=>(e,...t)=>({_$litType$:o,strings:e,values:t}),c=ae(1),Ft=ae(2),zt=ae(3),$=Symbol.for("lit-noChange"),h=Symbol.for("lit-nothing"),Te=new WeakMap,w=k.createTreeWalker(k,129);function Le(o,e){if(!le(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ee!==void 0?Ee.createHTML(e):e}var Ie=(o,e)=>{let t=o.length-1,n=[],r,i=e===2?"<svg>":e===3?"<math>":"",s=O;for(let a=0;a<t;a++){let l=o[a],u,p,d=-1,g=0;for(;g<l.length&&(s.lastIndex=g,p=s.exec(l),p!==null);)g=s.lastIndex,s===O?p[1]==="!--"?s=Pe:p[1]!==void 0?s=Re:p[2]!==void 0?(Ce.test(p[2])&&(r=RegExp("</"+p[2],"g")),s=v):p[3]!==void 0&&(s=v):s===v?p[0]===">"?(s=r??O,d=-1):p[1]===void 0?d=-2:(d=s.lastIndex-p[2].length,u=p[1],s=p[3]===void 0?v:p[3]==='"'?Me:Ae):s===Me||s===Ae?s=v:s===Pe||s===Re?s=O:(s=v,r=void 0);let f=s===v&&o[a+1].startsWith("/>")?" ":"";i+=s===O?l+lt:d>=0?(n.push(u),l.slice(0,d)+ie+l.slice(d)+_+f):l+_+(d===-2?a:f)}return[Le(o,i+(o[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},I=class o{constructor({strings:e,_$litType$:t},n){let r;this.parts=[];let i=0,s=0,a=e.length-1,l=this.parts,[u,p]=Ie(e,t);if(this.el=o.createElement(u,n),w.currentNode=this.el.content,t===2||t===3){let d=this.el.content.firstChild;d.replaceWith(...d.childNodes)}for(;(r=w.nextNode())!==null&&l.length<a;){if(r.nodeType===1){if(r.hasAttributes())for(let d of r.getAttributeNames())if(d.endsWith(ie)){let g=p[s++],f=r.getAttribute(d).split(_),m=/([.?@])?(.*)/.exec(g);l.push({type:1,index:i,name:m[2],strings:f,ctor:m[1]==="."?W:m[1]==="?"?U:m[1]==="@"?B:E}),r.removeAttribute(d)}else d.startsWith(_)&&(l.push({type:6,index:i}),r.removeAttribute(d));if(Ce.test(r.tagName)){let d=r.textContent.split(_),g=d.length-1;if(g>0){r.textContent=D?D.emptyScript:"";for(let f=0;f<g;f++)r.append(d[f],C()),w.nextNode(),l.push({type:2,index:++i});r.append(d[g],C())}}}else if(r.nodeType===8)if(r.data===se)l.push({type:2,index:i});else{let d=-1;for(;(d=r.data.indexOf(_,d+1))!==-1;)l.push({type:7,index:i}),d+=_.length-1}i++}}static createElement(e,t){let n=k.createElement("template");return n.innerHTML=e,n}};function S(o,e,t=o,n){if(e===$)return e;let r=n!==void 0?t._$Co?.[n]:t._$Cl,i=L(e)?void 0:e._$litDirective$;return r?.constructor!==i&&(r?._$AO?.(!1),i===void 0?r=void 0:(r=new i(o),r._$AT(o,t,n)),n!==void 0?(t._$Co??=[])[n]=r:t._$Cl=r),r!==void 0&&(e=S(o,r._$AS(o,e.values),r,n)),e}var V=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??k).importNode(t,!0);w.currentNode=r;let i=w.nextNode(),s=0,a=0,l=n[0];for(;l!==void 0;){if(s===l.index){let u;l.type===2?u=new P(i,i.nextSibling,this,e):l.type===1?u=new l.ctor(i,l.name,l.strings,this,e):l.type===6&&(u=new j(i,this,e)),this._$AV.push(u),l=n[++a]}s!==l?.index&&(i=w.nextNode(),s++)}return w.currentNode=k,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},P=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=h,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=S(this,e,t),L(e)?e===h||e==null||e===""?(this._$AH!==h&&this._$AR(),this._$AH=h):e!==this._$AH&&e!==$&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Oe(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==h&&L(this._$AH)?this._$AA.nextSibling.data=e:this.T(k.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=I.createElement(Le(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let i=new V(r,this),s=i.u(this.options);i.p(t),this.T(s),this._$AH=i}}_$AC(e){let t=Te.get(e.strings);return t===void 0&&Te.set(e.strings,t=new I(e)),t}k(e){le(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,r=0;for(let i of e)r===t.length?t.push(n=new o(this.O(C()),this.O(C()),this,this.options)):n=t[r],n._$AI(i),r++;r<t.length&&(this._$AR(n&&n._$AB.nextSibling,r),t.length=r)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=Se(e).nextSibling;Se(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},E=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=h,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=h}_$AI(e,t=this,n,r){let i=this.strings,s=!1;if(i===void 0)e=S(this,e,t,0),s=!L(e)||e!==this._$AH&&e!==$,s&&(this._$AH=e);else{let a=e,l,u;for(e=i[0],l=0;l<i.length-1;l++)u=S(this,a[n+l],t,l),u===$&&(u=this._$AH[l]),s||=!L(u)||u!==this._$AH[l],u===h?e=h:e!==h&&(e+=(u??"")+i[l+1]),this._$AH[l]=u}s&&!r&&this.j(e)}j(e){e===h?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},W=class extends E{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===h?void 0:e}},U=class extends E{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==h)}},B=class extends E{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=S(this,e,t,0)??h)===$)return;let n=this._$AH,r=e===h&&n!==h||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==h&&(n===h||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},j=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){S(this,e)}},Fe={M:ie,P:_,A:se,C:1,L:Ie,R:V,D:Oe,V:S,I:P,H:E,N:U,U:B,B:W,F:j},at=oe.litHtmlPolyfillSupport;at?.(I,P),(oe.litHtmlVersions??=[]).push("3.3.3");var ze=(o,e,t)=>{let n=t?.renderBefore??e,r=n._$litPart$;if(r===void 0){let i=t?.renderBefore??null;n._$litPart$=r=new P(e.insertBefore(C(),i),i,void 0,t??{})}return r._$AI(o),r};var ue=globalThis,y=class extends b{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=ze(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return $}};y._$litElement$=!0,y.finalized=!0,ue.litElementHydrateSupport?.({LitElement:y});var ut=ue.litElementPolyfillSupport;ut?.({LitElement:y});(ue.litElementVersions??=[]).push("4.2.2");var{I:Jt}=Fe;var Ne=o=>o.strings===void 0;var He={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},ce=o=>(...e)=>({_$litDirective$:o,values:e}),G=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var F=(o,e)=>{let t=o._$AN;if(t===void 0)return!1;for(let n of t)n._$AO?.(e,!1),F(n,e);return!0},K=o=>{let e,t;do{if((e=o._$AM)===void 0)break;t=e._$AN,t.delete(o),o=e}while(t?.size===0)},De=o=>{for(let e;e=o._$AM;o=e){let t=e._$AN;if(t===void 0)e._$AN=t=new Set;else if(t.has(o))break;t.add(o),pt(e)}};function ct(o){this._$AN!==void 0?(K(this),this._$AM=o,De(this)):this._$AM=o}function dt(o,e=!1,t=0){let n=this._$AH,r=this._$AN;if(r!==void 0&&r.size!==0)if(e)if(Array.isArray(n))for(let i=t;i<n.length;i++)F(n[i],!1),K(n[i]);else n!=null&&(F(n,!1),K(n));else F(this,o)}var pt=o=>{o.type==He.CHILD&&(o._$AP??=dt,o._$AQ??=ct)},Y=class extends G{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,t,n){super._$AT(e,t,n),De(this),this.isConnected=e._$AU}_$AO(e,t=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),t&&(F(this,e),K(this))}setValue(e){if(Ne(this._$Ct))this._$Ct._$AI(e,this);else{let t=[...this._$Ct._$AH];t[this._$Ci]=e,this._$Ct._$AI(t,this,0)}}disconnected(){}reconnected(){}};var ht=800,de=class extends Y{release=null;close=()=>{};name="";since=0;render(e,t){return h}update(e,[t,n]){return this.close=n,this.name=t,this.open(),h}open(){let e=globalThis.__home3dNavOpen;this.release||!e||Date.now()-this.since<ht||(this.release=e(()=>{this.release=null,this.since=Date.now(),this.close()},`pane:${this.name}`))}disconnected(){let e=this.release;this.release=null,e?.()}reconnected(){this.since=0,this.open()}},Ve=ce(de);var mt=Symbol.for("home-3d.custom-elements"),We=Symbol.for("home-3d.build"),gt=["home-3d-panel","home-3d-card"],pe=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",R;function he(){let o=globalThis;return o[mt]??={defined:new Map,watching:!1}}function ft(){if(R!==void 0)return R;if(pe==="dev")return R=!0;let o=globalThis,e=o[We];if(e!==void 0)return R=e===pe;let t=globalThis.customElements;return he().defined.size>0||gt.some(r=>t?.get(r)||Be(r,void 0))?R=!1:(o[We]=pe,R=!0)}function Ue(){let o=globalThis.customElements;if(o){for(let[e,t]of he().defined)if(t.registry!==o&&(t.registry=o,!o.get(e)))try{o.define(e,t.cls)}catch(n){console.warn(`Home 3D: could not define ${e} in the page's element registry`,n)}}}function Be(o,e){if(typeof document>"u")return;let t;try{t=document.createElement(o)}catch{return}if(Object.getPrototypeOf(t)===HTMLElement.prototype||t instanceof HTMLUnknownElement||!(t instanceof HTMLElement))return;let r=t.constructor;return r===e?void 0:r}function je(o,e){if(!ft())return!1;Ue();let t=globalThis.customElements;if(t.get(o))return!1;let n=he(),r=Be(o,e);if(r){try{t.define(o,r),n.defined.set(o,{cls:r,registry:t})}catch(i){console.warn(`Home 3D: could not define ${o} in the page's element registry`,i)}return!1}return t.define(o,e),n.defined.set(o,{cls:e,registry:t}),n.watching||(n.watching=!0,t.whenDefined("home-assistant").then(Ue)),!0}var A=globalThis.__home3dLanguages??={extra:new Map,pending:new Map},{extra:bt,pending:pn}=A;var _t="home3d.language",Ge=/^[a-z]{2,3}(-hant)?$/;function yt(o){A.chosen=o&&o!=="auto"&&Ge.test(o.toLowerCase())?o.toLowerCase():null}function xt(){if(A.chosen===void 0)try{yt(localStorage.getItem(_t))}catch{A.chosen=null}return A.chosen??null}function vt(o){let e=(xt()??o??navigator.language??"en").toLowerCase(),t=/^iw\b/.test(e)?"he":e.startsWith("no")?"nb":/^zh[-_](hant|tw|hk|mo)/.test(e)?"zh-hant":e.split(/[-_]/)[0];return t==="en"||!Ge.test(t)?null:t}function Ke(o,e,t={}){let n=vt(o?.language??navigator.language),i=(n?bt.get(n):void 0)?.[e]??A.en?.[e]??e;return wt(i,t,/_(?:copy|new)_name$/.test(e)?String:void 0)}function wt(o,e,t=n=>x(String(n))){for(let[n,r]of Object.entries(e))o=o.replace(`{${n}}`,t(r));return o}var Ye=globalThis;function kt(o){let e=o??{};return String(e.message??e.error?.message??e.code??o)}var q,me=160;function $t(o){if(o.length<=me)return o;let e=o.slice(0,me),t=e.lastIndexOf(" ");return`${(t>me*.6?e.slice(0,t):e).trimEnd()} \u2026`}function St(o){if(Ye.__home3dFailureSink)return Ye.__home3dFailureSink(o);if(typeof document>"u")return;let e=document.fullscreenElement;for(;e?.shadowRoot?.fullscreenElement;)e=e.shadowRoot.fullscreenElement;let t=e??document.body,n=t.querySelector(":scope > .fp3d-failure");n||(n=document.createElement("div"),n.className="fp3d-failure",n.setAttribute("role","alert"),n.style.cssText="position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top, 0px));transform:translateX(-50%);cursor:pointer;z-index:2147483000;max-width:min(92vw,520px);padding:12px 16px;border-radius:12px;background:#8a1f1f;color:#fff;font:14px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);",t.appendChild(n));let r=n;r.textContent=$t(o),r.title=o,r.onclick=()=>{r.textContent=o,clearTimeout(q),q=setTimeout(()=>r.remove(),12e3)},clearTimeout(q),q=setTimeout(()=>r.remove(),6e3)}function ge(o,e,t,n,r){let i=s=>St(r(kt(s)));try{Promise.resolve(o.callService(e,t,n,void 0,!1)).catch(i)}catch(s){i(s)}}var Pt={type:"none",pitch:35,overhang:.4},Fn={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...Pt}};var Rt=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);var Et=new Set([...Rt,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);function Z(o,e){let t=!1;for(let n=0,r=e.length-1;n<e.length;r=n++){let[i,s]=e[n],[a,l]=e[r];s>o[1]!=l>o[1]&&o[0]<(a-i)*(o[1]-s)/(l-s)+i&&(t=!t)}return t}function qe(o){return o.floors.flatMap(e=>e.rooms.map(t=>({id:t.id,name:t.name,floor:e.name,area_id:t.area_id??null})))}function fe(o,e,t,n){return o.floors.find(i=>i.id===e)?.rooms.find(i=>Z([t,n],i.points))?.id??null}function Ze(o){let e=o.trim().replace(/^irk:/i,""),t=e.replace(/[\s:-]/g,"");if(/^[0-9a-f]{32}$/i.test(t))return t.toLowerCase();try{let n=atob(e.replace(/\s/g,""));if(n.length===16)return[...n].map(r=>r.charCodeAt(0).toString(16).padStart(2,"0")).join("")}catch{}return null}var At=/^([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})_(\d{1,5})_(\d{1,5})$/i;function Mt(o){let e=[],t=n=>n.toString(16).padStart(4,"0");for(let[n,r]of Object.entries(o.states)){if(!n.startsWith("sensor."))continue;let i=r.attributes??{};if(!("Transmitting power"in i))continue;let s=At.exec(String(i.id??""));if(!s)continue;let a=Number(s[6]),l=Number(s[7]);if(a>65535||l>65535)continue;let u=o.entities?.[n]?.device_id??null,p=u?o.devices?.[u]:void 0,d=String(i.friendly_name??n).replace(/\s*BLE[\s_-]*Transmitter\s*$/i,""),g=u&&Object.entries(o.states).find(([f,m])=>f.startsWith("person.")&&(m.attributes?.device_trackers??[]).some(J=>o.entities?.[J]?.device_id===u))?.[0]||null;e.push({entity:n,name:p?.name_by_user||p?.name||d,key:(s.slice(1,6).join("")+t(a)+t(l)).toLowerCase(),state:String(r.state),power:String(i["Transmitting power"]??""),mode:String(i["Advertise mode"]??""),person:g})}return e.sort((n,r)=>n.name.localeCompare(r.name))}var be=class extends y{static properties={hass:{attribute:!1},building:{attribute:!1},_step:{state:!0},_cfg:{state:!0},_near:{state:!0},_live:{state:!0},_quality:{state:!0},_error:{state:!0}};constructor(){super(),this._step="scanners",this._cfg=null,this._near=[],this._live=null,this._quality=null,this._error=""}timer=0;hassSource=null;setLook=null;unsub=null;get t(){let e=this.hass;return new Proxy({},{get:(t,n)=>Ke(e,`loc_${String(n)}`)})}get voiceLanguage(){return/^en/.test(this.hass?.language??"en")}tr(e,t){return e.replace(/\{(\w+)\}/g,(n,r)=>String(t[r]??""))}get rooms(){return qe(this.building)}connectedCallback(){super.connectedCallback(),this.closed=!1,this.load().catch(e=>this._error=`load: ${e?.stack??String(e)}`),this.timer=window.setInterval(()=>{this.tick()},1e3),this.hass.connection.subscribeMessage(e=>this._live=e,{type:"home_3d/locate/subscribe"}).then(e=>{this.closed?e():this.unsub=e}).catch(()=>{})}closed=!1;disconnectedCallback(){super.disconnectedCallback(),this.closed=!0,window.clearInterval(this.timer),this.unsub?.(),this.unsub=null}async call(e,t=!1){try{return t||(this._error=""),await this.hass.callWS(e)}catch(n){return this._error=n.message??String(n),null}}async load(){let e=await this.call({type:"home_3d/locate/config"});if(!e)return;let t={...e.scanner_rooms},n=!1;for(let r of e.scanners){if(t[r.source])continue;let i=this.guessRoom(r)??e.scanner_hints?.[r.source]??null;i&&(t[r.source]=i,n=!0)}this._cfg={...e,scanner_rooms:t},n&&await this.save({scanner_rooms:t})}guessRoom(e){let t=u=>typeof u=="string"&&!!e.device_id&&this.hass.entities?.[u]?.device_id===e.device_id;if(e.device_id)for(let u of this.building.floors){for(let p of u.placements){let d=t(p.entity_id)?fe(this.building,u.id,p.x,p.z):null;if(d)return d}for(let p of u.furniture){if(!Object.values(p).some(t))continue;let d=fe(this.building,u.id,p.x,p.z);if(d)return d}}let n=e.device_id??Object.values(this.hass.devices??{}).find(u=>[u.name_by_user,u.name].some(p=>p&&p.toLowerCase()===e.name.toLowerCase()))?.id??null,r=n?Object.values(this.hass.entities??{}).filter(u=>u.device_id===n&&u.area_id).map(u=>u.area_id):[],i=e.area_id??(n?this.hass.devices?.[n]?.area_id:null)??r[0]??null;if(i){let u=this.rooms.find(p=>p.area_id===i);if(u)return u.id}let s=u=>u.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," "),a=` ${s(e.name)} `,l=this.rooms.filter(u=>s(u.name).trim().length>=3&&a.includes(s(u.name).trim()));return l.sort((u,p)=>s(p.name).length-s(u.name).length),l.length&&l.filter(u=>s(u.name)===s(l[0].name)).length===1?l[0].id:null}async save(e){let t=await this.call({type:"home_3d/locate/configure",...e});t&&(this._cfg={...t,scanner_rooms:{...t.scanner_rooms}})}async tick(){let e=this.hassSource?.();if(e&&e!==this.hass&&(this.hass=e),this._step==="devices"&&this.nearOpen){let t=await this.call({type:"home_3d/locate/nearby"},!0);t&&(this._near=t.devices)}if(this._step==="walk"){let t=await this.call({type:"home_3d/locate/calibrate",action:"status"},!0);t&&this._cfg&&(this._cfg={...this._cfg,samples:t.samples},this._live={...this._live??{running:!0,devices:[]},calibration:t.calibration})}}render(){let e=this.t,t=this._cfg,n=[["scanners",e.s_scanners],["devices",e.s_devices],["walk",e.s_walk],["live",e.s_live]];return c`<div class="box" role="dialog" aria-label=${e.title} ${Ve("locate",()=>this.remove())}>
      <header>
        <b>📡 ${e.title}</b>
        <button class="x" @click=${()=>this.remove()} aria-label=${e.close}>✕</button>
      </header>
      <nav>${n.map(([r,i])=>c`<button class=${this._step===r?"on":""} @click=${()=>this._step=r}>${i}</button>`)}</nav>
      ${this._error?c`<pre class="err">${this._error}</pre>`:h}
      ${t?t.bluetooth?this.renderStep(t):c`<p>${e.no_bt}</p>`:c`<p>…</p>`}
    </div>`}renderStep(e){switch(this._step){case"scanners":return this.renderScanners(e);case"devices":return this.renderDevices(e);case"walk":return this.renderWalk(e);default:return this.renderLive(e)}}roomSelect(e,t){let n=[...new Set(this.rooms.map(r=>r.floor))];return c`<select @change=${r=>t(r.target.value||null)}>
      <option value="" ?selected=${!e}>${this.t.not_placed}</option>
      ${n.map(r=>c`<optgroup label=${r}>${this.rooms.filter(i=>i.floor===r).map(i=>c`<option value=${i.id} ?selected=${i.id===e}>${i.name}</option>`)}</optgroup>`)}
    </select>`}renderScanners(e){let t=this.t,n=new Set(Object.values(e.scanner_rooms)),r=this.rooms.filter(i=>!n.has(i.id));return c`<p>${t.scanners_intro}</p>
      <ul class="list">
        ${e.scanners.map(i=>c`<li>
            <span><b>${i.name}</b><small>${i.offline?`\u26A0 ${t.offline}`:i.kind==="shelly"?"Shelly":i.kind==="esphome"?"ESPHome":"Bluetooth"}</small></span>
            ${this.roomSelect(e.scanner_rooms[i.source]??null,s=>{let a={...e.scanner_rooms};s?a[i.source]=s:delete a[i.source],this.save({scanner_rooms:a})})}
            ${e.scanner_hints?.[i.source]&&e.scanner_hints[i.source]!==e.scanner_rooms[i.source]?c`<button class="ghost" @click=${()=>{this.save({scanner_rooms:{...e.scanner_rooms,[i.source]:e.scanner_hints[i.source]}})}}>
                  ${this.tr(t.hint_room,{room:this.rooms.find(s=>s.id===e.scanner_hints[i.source])?.name??""})}
                </button>`:h}
          </li>`)}
      </ul>
      ${r.length?c`<p class="hint">${t.coverage} ${r.map(i=>x(i.name)).join(", ")}</p>`:h}
      <p class="end"><button class="primary" @click=${()=>this._step="devices"}>${t.next} →</button></p>`}personSelect(e,t){let n=Object.keys(this.hass.states).filter(r=>r.startsWith("person."));return c`<select @change=${r=>t(r.target.value||null)}>
      <option value="" ?selected=${!e}>${this.t.person}: ${this.t.none}</option>
      ${n.map(r=>c`<option value=${r} ?selected=${r===e}>${this.hass.states[r].attributes.friendly_name??r}</option>`)}
    </select>`}keyHelpers(){let e=[];for(let[t,n]of Object.entries(this.hass.states)){let r=n.attributes.options;if(!t.startsWith("select.")||!Array.isArray(r)||!r.includes("Heart Sensor")||!r.includes("Keyboard"))continue;let i=this.hass.entities?.[t]?.device_id,s=Object.values(this.hass.entities??{}).find(d=>d.device_id===i&&/_irk$/.test(d.entity_id))?.entity_id,a=s?this.hass.states[s]?.state:void 0,l=i?this.hass.devices?.[i]:void 0,u=l?.name_by_user||l?.name||String(n.attributes.friendly_name??t),p=Object.values(this.hass.entities??{}).find(d=>d.device_id===i&&/_refresh_ble_identity$/.test(d.entity_id))?.entity_id??null;e.push({name:u,select:t,option:n.state,irk:a?Ze(a):null,ours:l?.model==="home3d_key"||/home3d[ _]key/i.test(t),refresh:p})}return e.sort((t,n)=>Number(n.ours)-Number(t.ours))}notCarried=new Set;nearOpen=!1;helperId=null;helperName="";helperPerson=null;helperAdded=null;renderKeyHelper(e){let t=this.t,n=this.keyHelpers(),r=n.find(m=>m.select===this.helperId)??n[0],i=c`<div class="helper-head">
        <h4>${t.helper_title}</h4>
      </div>
      <p class="hint">${t.helper_pitch}</p>
      <p class="hint">${t.helper_android}</p>`;if(!r)return i;let s=r.option==="Heart Sensor",a=m=>ge(this.hass,"select","select_option",{entity_id:r.select,option:m},J=>J),l=m=>m.match(/../g).reverse().join(""),u=m=>!!r.irk&&!!m&&(m.toLowerCase()===r.irk||m.toLowerCase()===l(r.irk)),p=e.devices.find(m=>u(m.key))?.name??null,d=e.private_ble.find(m=>u(m.key))?.title??null,g=this.helperName||(s?"Apple Watch":"iPhone"),f=m=>`${m.slice(0,4)}\u2026${m.slice(-4)}`;return c`${i}
      ${n.length>1?c`<p class="hint">
            <select
              @change=${m=>{this.helperId=m.target.value,this.requestUpdate()}}
            >
              ${n.map(m=>c`<option value=${m.select} ?selected=${m.select===r.select}>${m.name}</option>`)}
            </select>
          </p>`:c`<p class="hint">${this.tr(t.helper_found,{name:r.name})}</p>`}
      <div class="row">
        <button class=${s?"on":""} @click=${()=>a("Heart Sensor")}>⌚ ${t.helper_watch}</button>
        <button class=${s?"":"on"} @click=${()=>a("Keyboard")}>📱 ${t.helper_phone}</button>
      </div>
      <div class="row">
        <input
          placeholder=${t.helper_name}
          title=${t.helper_name}
          .value=${this.helperName}
          @input=${m=>this.helperName=m.target.value}
        />
        ${this.personSelect(this.helperPerson,m=>{this.helperPerson=m,this.requestUpdate()})}
      </div>
      <p class="hint">${s?t.helper_watch_steps:t.helper_phone_steps}</p>
      <ul class="list">
        <li>
          <span>
            <b>${t.helper_irk}</b>
            <small>${r.irk?f(r.irk):t.helper_wait}</small>
            ${p||d?c`<small>${this.tr(t.helper_belongs,{name:p??d??""})}</small>`:h}
          </span>
          ${r.irk&&!p?c`<button
                class="primary"
                @click=${()=>{this.addDevice(e,{name:g,kind:"irk",key:r.irk},this.helperPerson),this.helperAdded=g,this.helperName=""}}
              >
                ${this.tr(t.helper_add_as,{name:g})}
              </button>`:h}
        </li>
      </ul>
      ${this.helperAdded?c`<p class="hint">${this.tr(t.helper_added,{name:this.helperAdded})}</p>`:h}
      <p class="hint">${t.helper_after}</p>
      ${r.refresh?c`<p class="end">
            <small>${t.helper_next_hint}</small>
            <button @click=${()=>ge(this.hass,"button","press",{entity_id:r.refresh},m=>m)}>${t.helper_next}</button>
          </p>`:h}`}notifySelect(e,t){let n=this.hass.services,r=Object.keys(n?.notify??{}).filter(i=>i.startsWith("mobile_app_"));return r.length?c`<select title=${this.t.ring_hint} @change=${i=>t(i.target.value||null)}>
      <option value="" ?selected=${!e}>🔔 ${this.t.ring}: ${this.t.none}</option>
      ${r.map(i=>c`<option value=${`notify.${i}`} ?selected=${e===`notify.${i}`}>🔔 ${i.replace(/^mobile_app_/,"").replace(/_/g," ")}</option>`)}
    </select>`:h}phoneGuide(e,t=!1,n){let r=this.t,i=e==="android",s=i?[r.guide_android_1,r.guide_android_2,r.guide_android_3,r.guide_android_4]:[r.guide_iphone_1,r.guide_iphone_2,r.guide_iphone_3,r.guide_iphone_4],a=i?"https://companion.home-assistant.io/docs/core/sensors/#bluetooth-sensors":"https://www.home-assistant.io/integrations/private_ble_device/";return c`<details class="guide" ?open=${t}>
      <summary>${i?r.guide_android_title:r.guide_iphone_title}</summary>
      <ol>
        ${s.map(l=>c`<li class=${n&&l!==n?"dim":""}>${l}</li>`)}
      </ol>
      <a href=${a} target="_blank" rel="noopener noreferrer">${i?r.guide_android_link:r.guide_iphone_link}</a>
    </details>`}unheardBadge(e,t){let n=this._live;if(!n?.running)return h;let r=n.devices.find(i=>i.id===e);return!r||r.room||r.last_seen&&Date.now()/1e3-r.last_seen<120?h:c`<small class="warn" title=${this.t.unheard_hint}>${this.t.unheard}</small>${this.phoneGuide(t==="irk"?"iphone":"android")}`}addDevice(e,t,n=null){let r=`${t.kind}_${t.key.replace(/[^a-z0-9]/gi,"").slice(-10).toLowerCase()}`;e.devices.some(i=>i.id===r)||this.save({devices:[...e.devices,{...t,id:r,person:n,icon:null}]})}renderDevices(e){let t=this.t,n=s=>e.devices.some(a=>a.key.toLowerCase()===s.toLowerCase()),r=(s,a)=>{this.save({devices:e.devices.map(l=>l.id===s?{...l,...a}:l)})},i=Mt(this.hass);return c`<p>${t.devices_intro}</p>
      ${e.devices.length?c`<ul class="list">
            ${e.devices.map(s=>c`<li>
                <input .value=${s.name} @change=${a=>r(s.id,{name:a.target.value})} />
                ${this.personSelect(s.person,a=>r(s.id,{person:a}))}
                ${this.notifySelect(s.notify??null,a=>r(s.id,{notify:a}))}
                <label class="row" title=${t.worn_hint}
                  ><input type="checkbox" .checked=${!!s.wearable} @change=${a=>r(s.id,{wearable:a.target.checked})} />⌚
                  ${t.worn}</label
                >
                ${this.unheardBadge(s.id,s.kind)}
                <button @click=${()=>{this.save({devices:e.devices.filter(a=>a.id!==s.id)})}}>${t.remove}</button>
              </li>`)}
          </ul>`:h}
      ${i.length?c`<h4>📱 ${t.app_title}</h4>
            <ul class="list">
              ${i.map(s=>{let a=[s.state!=="Transmitting"?{text:t.app_off,step:t.guide_android_2}:null,s.power==="ultraLow"||s.power==="low"?{text:t.app_power,step:t.guide_android_3}:null,s.mode==="lowPower"?{text:t.app_mode,step:t.guide_android_4}:null].filter(l=>!!l);return c`<li>
                  <span
                    ><b>${s.name}</b>${a.map(l=>c`<small class="warn">⚠ ${l.text}</small>`)}${a.length?this.phoneGuide("android",!0,a[0].step):h}</span
                  >
                  ${n(s.key)?c`<small>${t.added}</small>`:c`<button @click=${()=>this.addDevice(e,{name:s.name,kind:"ibeacon",key:s.key},s.person)}>${t.add}</button>`}
                </li>`})}
            </ul>`:h}
      ${i.length?h:this.phoneGuide("android")}
      ${this.phoneGuide("iphone")}
      ${this.renderKeyHelper(e)}
      <details
        class="pbd"
        @toggle=${s=>{this.nearOpen=s.target.open}}
      >
        <summary>📱 ${t.near_summary}</summary>
        <p class="hint">${t.near_intro}</p>
        ${i.length?h:c`<p class="hint">${t.app_none}</p>`}
        <ul class="list">
          ${(()=>{let s=new Set,a=this._near.filter(l=>l.ibeacon?l.rssi>=-90:!l.random&&l.rssi>=-68).sort((l,u)=>+!!u.ibeacon-+!!l.ibeacon||u.rssi-l.rssi).filter(l=>!l.ibeacon||!s.has(l.ibeacon)&&!!s.add(l.ibeacon)).slice(0,5);return a.length?a.map(l=>c`<li>
                    <span><b>${l.ibeacon?`\u{1F4F1} ${t.android_label}`:l.name??l.address}</b><small>${l.rssi} dBm</small></span>
                    ${n(l.ibeacon??l.address)?c`<small>${t.added}</small>`:c`<button @click=${()=>this.addDevice(e,l.ibeacon?{name:t.android_label,kind:"ibeacon",key:l.ibeacon}:{name:l.name??l.address,kind:"mac",key:l.address})}>${t.add}</button>`}
                  </li>`):c`<li><small>${t.near_empty}</small></li>`})()}
        </ul>
      </details>
      <details class="pbd">
        <summary>🔑 ${t.paste_summary}</summary>
      <div class="row">
        <input id="keyname" placeholder=${t.key_name} />
        <input id="keyvalue" placeholder=${t.key_value} spellcheck="false" autocomplete="off" />
        <button
          @click=${()=>{let s=this.renderRoot.querySelector("#keyname").value.trim(),a=Ze(this.renderRoot.querySelector("#keyvalue").value);if(!a){this._error=t.key_bad;return}this._error="",this.addDevice(e,{name:s||"iPhone",kind:"irk",key:a})}}
        >
          ${t.add}
        </button>
      </div>
      </details>
      <p class="hint">${t.irk_help}</p>
      <p class="end"><button class="primary" ?disabled=${!e.devices.length} @click=${()=>this._step="walk"}>${t.next} →</button></p>`}renderWalk(e){let t=this.t,n=this._live?.calibration??null;if(!e.devices.length)return c`<p>${t.need_device}</p>`;let r=a=>Math.max(0,...e.devices.map(l=>e.samples[l.id]?.[a]??0)),i=[...new Set(this.rooms.map(a=>a.floor))],s=this._quality;return c`<p>${t.walk_intro}</p>
      ${e.devices.length>1?c`<div class="row">
            <b>${t.carry}</b>
            ${e.devices.map(a=>c`<label class="row"
                ><input
                  type="checkbox"
                  .checked=${!this.notCarried.has(a.id)}
                  @change=${l=>{l.target.checked?this.notCarried.delete(a.id):this.notCarried.add(a.id),this.requestUpdate()}}
                />
                ${x(a.name)} ${this.unheardBadge(a.id)}</label
              >`)}
          </div>`:h}
      ${n?c`<div class="learning">
            ${this.tr(t.learning,{room:this.rooms.find(a=>a.id===n.room)?.name??"",left:n.left})}
            <div class="bar"><i style="width:${Math.round((90-n.left)/90*100)}%"></i></div>
            <button @click=${()=>{this.call({type:"home_3d/locate/calibrate",action:"stop"})}}>${t.stop}</button>
          </div>`:h}
      ${i.map(a=>c`<h4>${a}</h4>
          <div class="rooms">
            ${this.rooms.filter(l=>l.floor===a).map(l=>{let u=r(l.id),p=s&&u>0?e.devices.map(g=>s[g.id]?.rooms[l.id]).filter(g=>typeof g=="number"):[],d=p.length?Math.min(...p):null;return c`<button
                  class=${n?.room===l.id?"on":u>=30?"done":""}
                  ?disabled=${!!n}
                  @click=${async()=>{let g=e.devices.filter(m=>!this.notCarried.has(m.id)).map(m=>m.id),f=await this.call({type:"home_3d/locate/calibrate",action:"start",room:l.id,seconds:90,devices:g});f&&(this._live={...this._live??{running:!0,devices:[]},calibration:f.calibration}),f&&!e.enabled&&await this.save({enabled:!0})}}
                >
                  ${u>=30?"\u2713 ":""}${l.name}<small>${this.tr(t.samples,{n:u})}${d!==null?` \xB7 ${Math.round(d*100)} %`:""}</small>
                </button>`})}
          </div>`)}
      <p class="end">
        <button @click=${async()=>this._quality=await this.call({type:"home_3d/locate/quality"})}>${t.quality}</button>
        ${s?c`<b>${this.tr(t.quality_result,{p:e.devices.map(a=>`${x(a.name)} ${s[a.id]?.overall!=null?Math.round(s[a.id].overall*100):"\u2013"} %`).join(" \xB7 ")})}</b>`:h}
        <button class="primary" @click=${()=>this._step="live"}>${t.next} →</button>
      </p>
      <p class="end"><button class="ghost" @click=${()=>{this.call({type:"home_3d/locate/calibrate",action:"clear"}).then(()=>this.load())}}>${t.relearn_all}</button></p>`}renderLive(e){let t=this.t,n=this._live,r=i=>this.rooms.find(s=>s.id===i)?.name;return c`<p>${t.live_intro}</p>
      ${this.voiceLanguage?c`<p class="hint">${t.voice_hint}</p>`:h}
      <label class="row"><input type="checkbox" .checked=${e.enabled} @change=${i=>{this.save({enabled:i.target.checked})}} /> ${t.enabled}</label>
      <label class="row"><input type="checkbox" .checked=${e.admins_only} @change=${i=>{this.save({admins_only:i.target.checked})}} /> ${t.admins_only}</label>
      <label class="row" title=${t.person_sensors_hint}
        ><input type="checkbox" .checked=${e.person_sensors===!1} @change=${i=>{this.save({person_sensors:!i.target.checked})}} /> ${t.person_sensors}</label
      >
      <label class="row" title=${t.fly_hint}
        ><input type="checkbox" .checked=${e.fly!==!1} @change=${i=>{this.save({fly:i.target.checked})}} /> ${t.fly}</label
      >
      ${this.setLook?c`<div class="row">
            <b>${t.look_title}</b>
            ${["figure","pin","off"].map(i=>c`<button
                class=${(this.building.settings.person_look??"figure")===i?"on":""}
                @click=${()=>{this.setLook?.(i),this.building={...this.building,settings:{...this.building.settings,person_look:i==="figure"?null:i}}}}
              >
                ${i==="figure"?t.look_figure:i==="pin"?t.look_pin:t.look_off}
              </button>`)}
          </div>`:h}
      <ul class="list big">
        ${(n?.devices??[]).map(i=>c`<li>
            <span><b>${i.name}</b></span>
            <span>${i.room?c`<b class="room">${r(i.room)}</b> <small>${Math.round((i.probability??0)*100)} %</small>`:c`<small>${t.not_heard}</small>`}</span>
          </li>`)}
      </ul>`}static styles=ee`
    :host {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: grid;
      place-items: center;
      background: #02060fcc;
      font: 14px/1.4 system-ui, sans-serif;
      color: #e6f7ff;
    }
    .box {
      width: min(640px, calc(100vw - 16px));
      max-height: calc(100vh - 16px);
      overflow: auto;
      background: #0b1120;
      border: 1px solid #37e0ff66;
      border-radius: 14px;
      padding: 14px;
      box-shadow: 0 10px 40px #000a;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    header small {
      font-weight: 400;
      color: #ffb86b;
      margin-left: 6px;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin: 10px 0;
    }
    button,
    select,
    input {
      font: inherit;
      color: #e6f7ff;
      background: #16233d;
      border: 1px solid #37e0ff44;
      border-radius: 8px;
      padding: 7px 10px;
    }
    button {
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button.on,
    button.primary {
      background: #37e0ff;
      color: #04121c;
      font-weight: 700;
    }
    button.done {
      border-color: #5dd39e;
    }
    button.ghost {
      background: transparent;
    }
    .x {
      background: transparent;
      border: none;
      font-size: 18px;
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 8px 0;
      display: grid;
      gap: 6px;
    }
    .list li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      background: #101a2e;
      border-radius: 10px;
      padding: 8px 10px;
    }
    .list li span {
      display: flex;
      flex-direction: column;
    }
    .list.big li {
      font-size: 16px;
    }
    small {
      opacity: 0.75;
      font-size: 12px;
    }
    .rooms {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .rooms button {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 120px;
    }
    .learning {
      background: #13233f;
      border: 1px solid #37e0ff;
      border-radius: 10px;
      padding: 10px;
      margin: 8px 0;
      font-weight: 700;
    }
    .bar {
      height: 8px;
      background: #0b1120;
      border-radius: 4px;
      margin: 8px 0;
      overflow: hidden;
    }
    .bar i {
      display: block;
      height: 100%;
      background: #37e0ff;
    }
    .hint {
      opacity: 0.8;
      font-size: 13px;
    }
    details.guide {
      font-size: 13px;
      margin: 4px 0;
    }
    details.guide summary {
      cursor: pointer;
      opacity: 0.9;
    }
    details.guide ol {
      margin: 4px 0;
      padding-left: 20px;
    }
    details.guide li.dim {
      opacity: 0.65;
    }
    details.guide a {
      color: #37e0ff;
    }
    .warn {
      display: block;
      color: #ffb74d;
      font-size: 12px;
    }
    .end {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin: 6px 0;
    }
    .room {
      color: #37e0ff;
    }
    a {
      color: #37e0ff;
    }
    .helper-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 12px;
    }
    .helper-head h4 {
      margin: 0;
    }
    a.install {
      background: #37e0ff;
      color: #04121c;
      font-weight: 700;
      text-decoration: none;
      border-radius: 10px;
      padding: 8px 14px;
    }
    details.pbd summary {
      cursor: pointer;
      opacity: 0.85;
      margin: 8px 0;
    }
    .err {
      color: #ff8fa3;
      white-space: pre-wrap;
      font-size: 12px;
    }
    h4 {
      margin: 12px 0 4px;
    }
  `};je("h3d-locate-setup",be);function ir(o,e,t,n){document.querySelector("h3d-locate-setup")?.remove();let r=document.createElement("h3d-locate-setup");r.hass=o,r.hassSource=t??null,r.setLook=n??null,r.building=e,X(r),document.body.append(r)}export{ir as openLocateSetup};
