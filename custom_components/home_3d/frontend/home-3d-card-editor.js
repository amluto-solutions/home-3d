var E=["temperature","humidity","co2","pm25","voc","illuminance","noise"],Bt=["none",...E,"values"];var dt=Symbol.for("home-3d.custom-elements"),xe=Symbol.for("home-3d.build"),ut=["home-3d-panel","home-3d-card"],Y=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",w;function J(){let s=globalThis;return s[dt]??={defined:new Map,watching:!1}}function ht(){if(w!==void 0)return w;if(Y==="dev")return w=!0;let s=globalThis,e=s[xe];if(e!==void 0)return w=e===Y;let t=globalThis.customElements;return J().defined.size>0||ut.some(o=>t?.get(o)||Se(o,void 0))?w=!1:(s[xe]=Y,w=!0)}function we(){let s=globalThis.customElements;if(s){for(let[e,t]of J().defined)if(t.registry!==s&&(t.registry=s,!s.get(e)))try{s.define(e,t.cls)}catch(n){console.warn(`Home 3D: could not define ${e} in the page's element registry`,n)}}}function Se(s,e){if(typeof document>"u")return;let t;try{t=document.createElement(s)}catch{return}if(Object.getPrototypeOf(t)===HTMLElement.prototype||t instanceof HTMLUnknownElement||!(t instanceof HTMLElement))return;let o=t.constructor;return o===e?void 0:o}function Ae(s,e){if(!ht())return!1;we();let t=globalThis.customElements;if(t.get(s))return!1;let n=J(),o=Se(s,e);if(o){try{t.define(s,o),n.defined.set(s,{cls:o,registry:t})}catch(i){console.warn(`Home 3D: could not define ${s} in the page's element registry`,i)}return!1}return t.define(s,e),n.defined.set(s,{cls:e,registry:t}),n.watching||(n.watching=!0,t.whenDefined("home-assistant").then(we)),!0}var B=globalThis,F=B.ShadowRoot&&(B.ShadyCSS===void 0||B.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,X=Symbol(),Pe=new WeakMap,C=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==X)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(F&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=Pe.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&Pe.set(t,e))}return e}toString(){return this.cssText}},Ee=s=>new C(typeof s=="string"?s:s+"",void 0,X),H=(s,...e)=>{let t=s.length===1?s[0]:e.reduce((n,o,i)=>n+(l=>{if(l._$cssResult$===!0)return l.cssText;if(typeof l=="number")return l;throw Error("Value passed to 'css' function must be a 'css' function result: "+l+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+s[i+1],s[0]);return new C(t,s,X)},Ce=(s,e)=>{if(F)s.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let n=document.createElement("style"),o=B.litNonce;o!==void 0&&n.setAttribute("nonce",o),n.textContent=t.cssText,s.appendChild(n)}},Z=F?s=>s:s=>s instanceof CSSStyleSheet?(e=>{let t="";for(let n of e.cssRules)t+=n.cssText;return Ee(t)})(s):s;var{is:pt,defineProperty:mt,getOwnPropertyDescriptor:gt,getOwnPropertyNames:ft,getOwnPropertySymbols:_t,getPrototypeOf:bt}=Object,j=globalThis,He=j.trustedTypes,yt=He?He.emptyScript:"",$t=j.reactiveElementPolyfillSupport,T=(s,e)=>s,Q={toAttribute(s,e){switch(e){case Boolean:s=s?yt:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,e){let t=s;switch(e){case Boolean:t=s!==null;break;case Number:t=s===null?null:Number(s);break;case Object:case Array:try{t=JSON.parse(s)}catch{t=null}}return t}},Me=(s,e)=>!pt(s,e),Te={attribute:!0,type:String,converter:Q,reflect:!1,useDefault:!1,hasChanged:Me};Symbol.metadata??=Symbol("metadata"),j.litPropertyMetadata??=new WeakMap;var g=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=Te){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),o=this.getPropertyDescriptor(e,n,t);o!==void 0&&mt(this.prototype,e,o)}}static getPropertyDescriptor(e,t,n){let{get:o,set:i}=gt(this.prototype,e)??{get(){return this[t]},set(l){this[t]=l}};return{get:o,set(l){let r=o?.call(this);i?.call(this,l),this.requestUpdate(e,r,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Te}static _$Ei(){if(this.hasOwnProperty(T("elementProperties")))return;let e=bt(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(T("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(T("properties"))){let t=this.properties,n=[...ft(t),..._t(t)];for(let o of n)this.createProperty(o,t[o])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[n,o]of t)this.elementProperties.set(n,o)}this._$Eh=new Map;for(let[t,n]of this.elementProperties){let o=this._$Eu(t,n);o!==void 0&&this._$Eh.set(o,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let o of n)t.unshift(Z(o))}else e!==void 0&&t.push(Z(e));return t}static _$Eu(e,t){let n=t.attribute;return n===!1?void 0:typeof n=="string"?n:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ce(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),o=this.constructor._$Eu(e,n);if(o!==void 0&&n.reflect===!0){let i=(n.converter?.toAttribute!==void 0?n.converter:Q).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,o=n._$Eh.get(e);if(o!==void 0&&this._$Em!==o){let i=n.getPropertyOptions(o),l=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:Q;this._$Em=o;let r=l.fromAttribute(t,i.type);this[o]=r??this._$Ej?.get(o)??r,this._$Em=null}}requestUpdate(e,t,n,o=!1,i){if(e!==void 0){let l=this.constructor;if(o===!1&&(i=this[e]),n??=l.getPropertyOptions(e),!((n.hasChanged??Me)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(l._$Eu(e,n))))return;this.C(e,t,n)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:o,wrapped:i},l){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,l??t??this[e]),i!==!0||l!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),o===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let n=this.constructor.elementProperties;if(n.size>0)for(let[o,i]of n){let{wrapped:l}=i,r=this[o];l!==!0||this._$AL.has(o)||r===void 0||this.C(o,void 0,i,r)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(n=>n.hostUpdate?.()),this.update(t)):this._$EM()}catch(n){throw e=!1,this._$EM(),n}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};g.elementStyles=[],g.shadowRootOptions={mode:"open"},g[T("elementProperties")]=new Map,g[T("finalized")]=new Map,$t?.({ReactiveElement:g}),(j.reactiveElementVersions??=[]).push("2.1.2");var re=globalThis,Le=s=>s,K=re.trustedTypes,Oe=K?K.createPolicy("lit-html",{createHTML:s=>s}):void 0,De="$lit$",_=`lit$${Math.random().toFixed(9).slice(2)}$`,We="?"+_,vt=`<${We}>`,v=document,L=()=>v.createComment(""),O=s=>s===null||typeof s!="object"&&typeof s!="function",ae=Array.isArray,kt=s=>ae(s)||typeof s?.[Symbol.iterator]=="function",ee=`[ 	
\f\r]`,M=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Re=/-->/g,Ie=/>/g,y=RegExp(`>|${ee}(?:([^\\s"'>=/]+)(${ee}*=${ee}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ue=/'/g,Ne=/"/g,Be=/^(?:script|style|textarea|title)$/i,le=s=>(e,...t)=>({_$litType$:s,strings:e,values:t}),c=le(1),Yt=le(2),Jt=le(3),k=Symbol.for("lit-noChange"),u=Symbol.for("lit-nothing"),ze=new WeakMap,$=v.createTreeWalker(v,129);function Fe(s,e){if(!ae(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return Oe!==void 0?Oe.createHTML(e):e}var xt=(s,e)=>{let t=s.length-1,n=[],o,i=e===2?"<svg>":e===3?"<math>":"",l=M;for(let r=0;r<t;r++){let d=s[r],a,h,p=-1,m=0;for(;m<d.length&&(l.lastIndex=m,h=l.exec(d),h!==null);)m=l.lastIndex,l===M?h[1]==="!--"?l=Re:h[1]!==void 0?l=Ie:h[2]!==void 0?(Be.test(h[2])&&(o=RegExp("</"+h[2],"g")),l=y):h[3]!==void 0&&(l=y):l===y?h[0]===">"?(l=o??M,p=-1):h[1]===void 0?p=-2:(p=l.lastIndex-h[2].length,a=h[1],l=h[3]===void 0?y:h[3]==='"'?Ne:Ue):l===Ne||l===Ue?l=y:l===Re||l===Ie?l=M:(l=y,o=void 0);let f=l===y&&s[r+1].startsWith("/>")?" ":"";i+=l===M?d+vt:p>=0?(n.push(a),d.slice(0,p)+De+d.slice(p)+_+f):d+_+(p===-2?r:f)}return[Fe(s,i+(s[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),n]},R=class s{constructor({strings:e,_$litType$:t},n){let o;this.parts=[];let i=0,l=0,r=e.length-1,d=this.parts,[a,h]=xt(e,t);if(this.el=s.createElement(a,n),$.currentNode=this.el.content,t===2||t===3){let p=this.el.content.firstChild;p.replaceWith(...p.childNodes)}for(;(o=$.nextNode())!==null&&d.length<r;){if(o.nodeType===1){if(o.hasAttributes())for(let p of o.getAttributeNames())if(p.endsWith(De)){let m=h[l++],f=o.getAttribute(p).split(_),W=/([.?@])?(.*)/.exec(m);d.push({type:1,index:i,name:W[2],strings:f,ctor:W[1]==="."?ne:W[1]==="?"?se:W[1]==="@"?oe:A}),o.removeAttribute(p)}else p.startsWith(_)&&(d.push({type:6,index:i}),o.removeAttribute(p));if(Be.test(o.tagName)){let p=o.textContent.split(_),m=p.length-1;if(m>0){o.textContent=K?K.emptyScript:"";for(let f=0;f<m;f++)o.append(p[f],L()),$.nextNode(),d.push({type:2,index:++i});o.append(p[m],L())}}}else if(o.nodeType===8)if(o.data===We)d.push({type:2,index:i});else{let p=-1;for(;(p=o.data.indexOf(_,p+1))!==-1;)d.push({type:7,index:i}),p+=_.length-1}i++}}static createElement(e,t){let n=v.createElement("template");return n.innerHTML=e,n}};function S(s,e,t=s,n){if(e===k)return e;let o=n!==void 0?t._$Co?.[n]:t._$Cl,i=O(e)?void 0:e._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(s),o._$AT(s,t,n)),n!==void 0?(t._$Co??=[])[n]=o:t._$Cl=o),o!==void 0&&(e=S(s,o._$AS(s,e.values),o,n)),e}var te=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,o=(e?.creationScope??v).importNode(t,!0);$.currentNode=o;let i=$.nextNode(),l=0,r=0,d=n[0];for(;d!==void 0;){if(l===d.index){let a;d.type===2?a=new I(i,i.nextSibling,this,e):d.type===1?a=new d.ctor(i,d.name,d.strings,this,e):d.type===6&&(a=new ie(i,this,e)),this._$AV.push(a),d=n[++r]}l!==d?.index&&(i=$.nextNode(),l++)}return $.currentNode=v,o}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings!==void 0?(n._$AI(e,n,t),t+=n.strings.length-2):n._$AI(e[t])),t++}},I=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,o){this.type=2,this._$AH=u,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=S(this,e,t),O(e)?e===u||e==null||e===""?(this._$AH!==u&&this._$AR(),this._$AH=u):e!==this._$AH&&e!==k&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):kt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==u&&O(this._$AH)?this._$AA.nextSibling.data=e:this.T(v.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,o=typeof n=="number"?this._$AC(e):(n.el===void 0&&(n.el=R.createElement(Fe(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===o)this._$AH.p(t);else{let i=new te(o,this),l=i.u(this.options);i.p(t),this.T(l),this._$AH=i}}_$AC(e){let t=ze.get(e.strings);return t===void 0&&ze.set(e.strings,t=new R(e)),t}k(e){ae(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,n,o=0;for(let i of e)o===t.length?t.push(n=new s(this.O(L()),this.O(L()),this,this.options)):n=t[o],n._$AI(i),o++;o<t.length&&(this._$AR(n&&n._$AB.nextSibling,o),t.length=o)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let n=Le(e).nextSibling;Le(e).remove(),e=n}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},A=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,o,i){this.type=1,this._$AH=u,this._$AN=void 0,this.element=e,this.name=t,this._$AM=o,this.options=i,n.length>2||n[0]!==""||n[1]!==""?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=u}_$AI(e,t=this,n,o){let i=this.strings,l=!1;if(i===void 0)e=S(this,e,t,0),l=!O(e)||e!==this._$AH&&e!==k,l&&(this._$AH=e);else{let r=e,d,a;for(e=i[0],d=0;d<i.length-1;d++)a=S(this,r[n+d],t,d),a===k&&(a=this._$AH[d]),l||=!O(a)||a!==this._$AH[d],a===u?e=u:e!==u&&(e+=(a??"")+i[d+1]),this._$AH[d]=a}l&&!o&&this.j(e)}j(e){e===u?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},ne=class extends A{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===u?void 0:e}},se=class extends A{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==u)}},oe=class extends A{constructor(e,t,n,o,i){super(e,t,n,o,i),this.type=5}_$AI(e,t=this){if((e=S(this,e,t,0)??u)===k)return;let n=this._$AH,o=e===u&&n!==u||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==u&&(n===u||o);o&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ie=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){S(this,e)}};var wt=re.litHtmlPolyfillSupport;wt?.(R,I),(re.litHtmlVersions??=[]).push("3.3.3");var je=(s,e,t)=>{let n=t?.renderBefore??e,o=n._$litPart$;if(o===void 0){let i=t?.renderBefore??null;n._$litPart$=o=new I(e.insertBefore(L(),i),i,void 0,t??{})}return o._$AI(s),o};var ce=globalThis,b=class extends g{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=je(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return k}};b._$litElement$=!0,b.finalized=!0,ce.litElementHydrateSupport?.({LitElement:b});var St=ce.litElementPolyfillSupport;St?.({LitElement:b});(ce.litElementVersions??=[]).push("4.2.2");var dn=32*1024*1024,un=1024*1024;var At=s=>s?{home_id:s}:{};async function Ke(s,e){return s.callWS({type:"home_3d/building/get",...At(e)})}function qe(s){return s.callWS({type:"home_3d/homes/list"})}var de="#48cdeb";function Pt(s,e){return(s??"").trim().toLowerCase()===(e??"").trim().toLowerCase()}function Et(s,e){return!!s&&!Pt(s,e)}function Ve(s){return Et(s.value,s.fallback)?c`<button
    type="button"
    class="fp3d-colour-reset"
    title=${s.label}
    aria-label=${s.label}
    ?disabled=${s.disabled}
    @click=${e=>{e.preventDefault(),e.stopPropagation(),s.onReset()}}
  >
    ↺
  </button>`:u}var Ge=H`
  .fp3d-colour-reset {
    flex: none;
    border: none;
    background: none;
    color: var(--fp3d-muted, #8aa0b8);
    cursor: pointer;
    font: inherit;
    font-size: 15px;
    line-height: 1;
    padding: 4px 5px;
    border-radius: 6px;
  }
  .fp3d-colour-reset:hover:not(:disabled),
  .fp3d-colour-reset:focus-visible {
    color: var(--fp3d-accent, #37e0ff);
  }
  .fp3d-colour-reset:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;function Ye(s){let e=t=>s.onChange(t.detail.value);return c`<fp3d-colour-field .value=${s.value??null} .label=${s.label} .t=${s.t} .base=${s.base??null} ?clearable=${!!s.clearable} ?disabled=${!!s.disabled} @colour-change=${s.live?null:e} @colour-input=${s.live?e:null} ?menu=${!!s.onMenu} ?expanded=${!!s.expanded} @colour-menu=${s.onMenu??null}></fp3d-colour-field>`}var ue=["pool"];function he(){try{let s=new URLSearchParams(location.search).get("fp3d_lab");return s==="1"?localStorage.setItem("home3d.lab","1"):s==="0"&&localStorage.removeItem("home3d.lab"),localStorage.getItem("home3d.lab")==="1"}catch{return!1}}var pe=["rooms","covers","favorites"],Je=["lights","climate","action","link"];function Xe(s){return typeof s=="string"&&/^\/[^/\\]/.test(s)}var U=["view","walls","floors",...E];function Ze(s,e){let t=e?.trim();if(!t)return;let n=s?.card_templates??[];return n.find(o=>o.id===t)??n.find(o=>o.aliases?.includes(t))}var Ct=/^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i,Qe=globalThis;function me(s,e=Qe.__fp3dShown??"en"){Qe.__fp3dShown=e;let t=Ct.test(e)?"rtl":"ltr";s.getAttribute("lang")!==e&&s.setAttribute("lang",e),s.getAttribute("dir")!==t&&s.setAttribute("dir",t)}function ge(s){return/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(s)?`\u2068${s}\u2069`:s}var P=globalThis.__fp3dLanguages??={extra:new Map,pending:new Map},{extra:N,pending:fe}=P;var Ht="home3d.language",et=/^[a-z]{2,3}(-hant)?$/;function Tt(s){P.chosen=s&&s!=="auto"&&et.test(s.toLowerCase())?s.toLowerCase():null}function tt(){if(P.chosen===void 0)try{Tt(localStorage.getItem(Ht))}catch{P.chosen=null}return P.chosen??null}function q(s){let e=(tt()??s??navigator.language??"en").toLowerCase(),t=/^iw\b/.test(e)?"he":e.startsWith("no")?"nb":/^zh[-_](hant|tw|hk|mo)/.test(e)?"zh-hant":e.split(/[-_]/)[0];return t==="en"||!et.test(t)?null:t}function be(s){let e=q(s);return!e||N.has(e)}var _e="home3d.lang.";function Mt(s){try{let e=JSON.parse(localStorage.getItem(_e+s)??"null");return e&&typeof e.hash=="string"&&e.strings&&typeof e.strings=="object"?e:null}catch{return null}}function Lt(s,e,t){try{Object.keys(t).length?localStorage.setItem(_e+s,JSON.stringify({hash:e,strings:t})):localStorage.removeItem(_e+s)}catch{}}async function Ot(s,e){if(!e?.callWS)return{};let t=Mt(s);try{let n=await e.callWS({type:"home_3d/languages/get",language:s,...t?{hash:t.hash}:{}});return n.strings&&typeof n.strings=="object"?(Lt(s,n.hash,n.strings),n.strings):t&&n.hash===t.hash?t.strings:{}}catch{return t?.strings??{}}}function nt(s,e,t=!1){let n=q(s);if(!n||N.has(n)&&!t)return Promise.resolve();let o=fe.get(n);return o||(o=Ot(n,e).then(i=>{N.set(n,i)}).finally(()=>fe.delete(n)),fe.set(n,o)),o}function st(s){let e=tt()??s?.language??navigator.language??"en",t=q(e);if(!t)return/^en(?:-|$)/i.test(e)?e:"en";let n=N.get(t);for(let o in n)return e;return"en"}function ot(s,e,t={}){let n=q(s?.language??navigator.language),i=(n?N.get(n):void 0)?.[e]??P.en?.[e]??e,l=/_(?:copy|new)_name$/.test(e)?String:r=>ge(String(r));for(let[r,d]of Object.entries(t))i=i.replace(`{${r}}`,l(d));return i}var ye={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},$e=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"focus",base:"neon",group:"neon",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",base:"neon",group:"neon",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"realistic",base:"realistic",group:"homely",aliases:["realistic","real","photo"]},{id:"cozy",base:"day",group:"homely",...ye,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",base:"neon",group:"homely",...ye,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",base:"neon",group:"homely",...ye,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",base:"day",group:"designed",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",base:"day",group:"designed",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",base:"day",group:"designed",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var Rt=new Map($e.map(s=>[s.id,s]));function it(s){return typeof s=="string"&&/^my_[a-z0-9]{1,24}$/i.test(s)}var D=[],It=40,Ut=/^#[0-9a-f]{6}$/i,x=(s,e,t,n)=>typeof s=="number"&&Number.isFinite(s)?Math.min(t,Math.max(e,s)):n,z=(s,e)=>typeof s=="string"&&Ut.test(s)?s:e;function Nt(s){let e=s;if(!e||typeof e!="object"||!it(e.id)||typeof e.name!="string"||!e.name.trim())return null;let t={id:e.id,name:e.name.trim().slice(0,40),base:e.base==="day"||e.base==="blueprint"||e.base==="realistic"?e.base:"neon"},n=e.palette;n&&typeof n=="object"&&!e.natural&&(t.palette={line:z(n.line,"#8a8f98"),dark:z(n.dark,"#202020"),light:z(n.light,"#f0f0f0"),hue:x(n.hue,0,1,0),lift:x(n.lift,0,.6,.2),contrast:x(n.contrast,.5,4,2.5)}),e.natural&&(t.natural=!0,t.floors=x(e.floors,0,1,1),t.cutDark=e.cutDark!==!1,t.dim=x(e.dim,0,.9,0)),t.signal=e.signal!==!1,t.shadows=e.shadows!==!1,t.sun=x(e.sun,0,.7,.3),t.ao=x(e.ao,0,.7,0);let o=e.bg;return Array.isArray(o)&&o.length===2&&(t.bg=[z(o[0],"#202020"),z(o[1],"#101010")]),t}function rt(s){let e=new Set;D=[];for(let t of Array.isArray(s)?s.slice(0,It):[]){let n=Nt(t);!n||e.has(n.id)||(e.add(n.id),D.push({...n,group:"custom",aliases:[n.name]}))}}var zt=["neon","homely","designed","custom"];function V(s={}){let e=[];s.none&&e.push({group:"none",values:[""]});let t=[...s.theme?["theme"]:[],...s.auto?["auto"]:[],...s.house?["house"]:[]];t.length&&e.push({group:"auto",values:t});for(let n of zt){let o=Dt().filter(i=>i.group===n).map(i=>i.id);o.length&&e.push({group:n,values:o})}return e}function Dt(){return D.length?[...$e,...D]:$e}function G(s){return s?Rt.get(s)??D.find(e=>e.id===s):void 0}var ve=70;function at(){return V({none:!0,house:!0}).map(s=>({...s,values:s.values.filter(e=>e!=="realistic")})).filter(s=>s.values.length)}var lt={height:420,view:"3d",walls:"auto",explode:!0,roof_fade:!0,roof:!0,camera_wall:!1,quality:"auto",stats:!1,markers:"auto",heatmap:"none",theme:"theme",energy:!0,room_panel:!0,fill:!1,phone:!1,controls:!1,fullscreen_button:!1,room_names:!0,surroundings:!0,floor_stack:"dim",alerts:!0,alert_jump:!1,director:!1,voice:!1,scenes:!0,view_buttons:!1,motion_trail:!1,time_travel:!1,household_card:!0,rack_cards:!0,weather:!0,idle_return:0,controls_hidden:!1,controls_hide_after:0,marker_names:!1,view_only:!1,central:!0,pets:!0,ghost:!0,night:"off",idle_orbit:!1},ct=["home"],Wt=[["for","card_tab_for"],["view","card_section_view"],["show","card_section_show"],["features","card_section_features"],["kiosk","card_section_kiosk"]],ke=class extends b{static properties={hass:{attribute:!1},building:{attribute:!1},embedded:{type:Boolean,reflect:!0},_tab:{state:!0},_templates:{state:!0},_config:{state:!0},_floors:{state:!0},_styles:{state:!0},_hasMap:{state:!0}};seenPlan=null;floorsOf=void 0;homesAsked=!1;constructor(){super(),this._config={type:"custom:home-3d-card"},this.building=null,this.embedded=!1,this._tab="for",this._templates=[],this._floors=[],this._styles=[],this._hasMap=!1,this._homes=[]}setConfig(e){this._config=e}willUpdate(){if(this.hass&&!be(this.hass.language)&&nt(this.hass.language,this.hass).then(()=>this.requestUpdate()),me(this,st(this.hass)),this.embedded){this.building!==this.seenPlan&&(this.seenPlan=this.building,this.building&&this.takePlan(this.building));return}let e=this._config.home??"";this.hass&&this.floorsOf!==e&&(this.floorsOf=e,Ke(this.hass,e||void 0).then(t=>{this.floorsOf===e&&this.takePlan(t.building)},()=>{})),this.hass&&!this.homesAsked&&(this.homesAsked=!0,qe(this.hass).then(t=>this._homes=t.homes,()=>{}))}takePlan(e){this._floors=e.floors.map(t=>({id:t.id,name:t.name})),this._styles=e.settings?.styles_custom??[],this._hasMap=!!e.settings?.surroundings,this._templates=e.card_templates??[]}t(e,t){return ot(this.hass,e,t)}get value(){return{...lt,...this._config}}set(e,t){let n={...this._config};t===void 0||t===""||lt[e]===t?delete n[e]:n[e]=t,this.emit(n)}emit(e){this._config=e,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:e},bubbles:!0,composed:!0}))}ownOptions(){return Object.keys(this._config).filter(e=>e!=="type"&&e!=="template"&&!ct.includes(e))}pickTemplate(e){let t=Object.fromEntries(ct.filter(n=>this._config[n]!==void 0).map(n=>[n,this._config[n]]));this.emit({type:this._config.type,...t,...e?{template:e}:{}})}renderHome(){let e=this.value;return this._homes.length>1||this._config.home?c`<div class="grid home">
      <label class="field wide"
        >${this.t("card_home")}
        <select
          @change=${t=>{let n={...this._config};delete n.floor,delete n.room,delete n.template;let o=t.target.value;o?n.home=o:delete n.home,this.emit(n)}}
        >
          <option value="" ?selected=${!e.home}>${this.t("card_home_active")}</option>
          ${this._homes.map(t=>c`<option value=${t.id} ?selected=${t.id===e.home}>${t.name}</option>`)}
          ${e.home&&!this._homes.some(t=>t.id===e.home)?c`<option value=${e.home} selected>${e.home}</option>`:u}
        </select>
      </label>
    </div>`:u}renderTemplate(){let e=this._config.template;if(!e&&!this._templates.length)return u;let t=Ze({card_templates:this._templates},e),n=t?.id??e,o=e?this.ownOptions():[];return c`<h3>${this.t("card_template")}</h3>
      <label class="field wide">
        <select aria-label=${this.t("card_template")} @change=${i=>this.pickTemplate(i.target.value||void 0)}>
          <option value="" ?selected=${!e}>${this.t("card_template_none")}</option>
          ${this._templates.map(i=>c`<option value=${i.id} ?selected=${i.id===n}>${i.name||i.id}</option>`)}
          ${e&&!t?c`<option value=${e} selected>${e}</option>`:u}
        </select>
      </label>
      <p class="hint">${this.t(e?"card_template_on":"card_template_hint")}</p>
      ${o.length?c`<p class="hint own">
            ${this.t("card_template_own",{list:o.join(", ")})}
            <button type="button" class="link" @click=${()=>this.pickTemplate(e)}>${this.t("card_template_own_clear")}</button>
          </p>`:u}`}renderPurpose(){let e=this.value.phone===!0;return c`<h3>${this.t("card_for")}</h3>
      <div class="purpose">
        <button type="button" aria-pressed=${!e} @click=${()=>this.set("phone",void 0)}>${this.t("card_for_large")}</button>
        <button type="button" aria-pressed=${e} @click=${()=>this.emit({...this._config,phone:!0,fill:!0})}>${this.t("card_for_phone")}</button>
      </div>
      <p class="hint">${this.t(e?"card_for_phone_hint":"card_for_large_hint")}</p>
      ${e?this.renderPhoneBar():u}`}select(e,t,n,o){return c`<label class="field"
      >${this.t(t)}
      <select @change=${i=>this.set(e,i.target.value)}>
        ${n.map(([i,l])=>c`<option value=${i} ?selected=${i===o}>${this.t(l)}</option>`)}
      </select>
    </label>`}styleSelect(e,t,n,o){rt(this._styles);let i={theme:"theme_theme",auto:"theme_auto",house:"style_house"},l=a=>{let h=G(a)?.group==="custom"?G(a):void 0,p=a===""?this.t(e==="zoom_style"?"zoom_style_off":"style_none"):i[a]?this.t(i[a]):h?h.name??a:this.t(`style_${a}`);return c`<option value=${a} ?selected=${a===n}>${p}</option>`},r=e==="zoom_style"?at():V(o),d=r.some(a=>a.values.includes(n));return c`<label class="field"
      >${this.t(t)}
      <select @change=${a=>this.set(e,a.target.value||void 0)}>
        ${r.map(a=>a.group==="none"||!a.group?a.values.map(l):c`<optgroup label=${this.t(`style_group_${a.group}`)}>${a.values.map(l)}</optgroup>`)}
        ${d?u:c`<option value=${n} selected>${n}</option>`}
      </select>
    </label>`}toggle(e,t,n){let o=this.value[e];return c`<label class="toggle">
      <input type="checkbox" .checked=${o} @change=${i=>this.set(e,i.target.checked)} />
      <span>${this.t(t)}${n?c`<small>${this.t(n)}</small>`:u}</span>
    </label>`}renderPhoneBar(){let e=new Set(this._config.phone_hide??[]),t=n=>c`<label class="toggle">
        <input
          type="checkbox"
          .checked=${!e.has(n)}
          @change=${o=>{let i=new Set(e);o.target.checked?i.delete(n):i.add(n),this.set("phone_hide",i.size?pe.filter(l=>i.has(l)):void 0)}}
        />
        <span>${this.t(`card_phone_${n}`)}<small>${this.t(`card_phone_${n}_hint`)}</small></span>
      </label>`;return c`<h3>${this.t("card_section_phone")}</h3>
      ${pe.map(t)} ${[0,1].map(n=>this.renderPlace(n))}
      <p class="hint">${this.t("card_phone_place_hint")}</p>
      <label class="toggle">
        <input type="checkbox" .checked=${this._config.phone_start==="now"} @change=${n=>this.set("phone_start",n.target.checked?"now":void 0)} />
        <span>${this.t("card_phone_start_now")}<small>${this.t("card_phone_start_now_hint")}</small></span>
      </label>
      <label class="toggle">
        <input type="checkbox" .checked=${this._config.phone_solo===!0} @change=${n=>this.set("phone_solo",n.target.checked||void 0)} />
        <span>${this.t("nav_solo")}<small>${this.t("card_phone_solo_hint")}</small></span>
      </label>`}renderPlace(e){let t=[...this._config.phone_places??[]],n=t[e];if(e>0&&!t[e-1])return u;let o=r=>{r?t[e]=r:t.splice(e,1),this.set("phone_places",t.length?t:void 0)},i=Object.keys(this.hass?.states??{}).filter(r=>/^(scene|script)\./.test(r)).sort(),l=(r,d,a,h,p)=>c`<label class="field"
        >${this.t(r)}
        <input type="text" maxlength=${a} placeholder=${h} .value=${d??""} @change=${m=>p(m.target.value.trim())} />
      </label>`;return c`<div class="grid place">
      <label class="field"
        >${this.t("card_phone_place",{n:e+1})}
        <select
          @change=${r=>{let d=r.target.value;o(d?{kind:d,name:n?.name,icon:n?.icon,...d==="action"?{entity:i[0]}:d==="link"?{path:"/lovelace/0"}:{}}:null)}}
        >
          <option value="" ?selected=${!n}>${this.t("card_phone_place_none")}</option>
          ${Je.map(r=>c`<option value=${r} ?selected=${n?.kind===r}>${this.t(`card_phone_place_${r}`)}</option>`)}
        </select>
      </label>
      ${n?c`${l("card_phone_place_name",n.name,24,"",r=>o({...n,name:r||void 0}))}
          ${l("card_phone_place_icon",n.icon,4,"\u{1F4A1}",r=>o({...n,icon:r||void 0}))}
          ${n.kind==="action"?c`<label class="field"
                >${this.t("card_phone_place_entity")}
                <select @change=${r=>o({...n,entity:r.target.value})}>
                  ${n.entity&&!i.includes(n.entity)?c`<option value=${n.entity} selected>${n.entity}</option>`:u}
                  ${i.map(r=>c`<option value=${r} ?selected=${r===n.entity}>${this.hass?.states[r]?.attributes.friendly_name??r}</option>`)}
                </select>
              </label>`:n.kind==="link"?l("card_phone_place_path",n.path,200,"/lovelace/energy",r=>Xe(r)&&o({...n,path:r})):u}`:u}
    </div>`}renderThumbsToggle(){let e=!this._config.floor,t=this._config.floor_thumbs??e;return c`<label class="toggle">
      <input
        type="checkbox"
        .checked=${t}
        @change=${n=>{let o=n.target.checked,i={...this._config};o===e?delete i.floor_thumbs:i.floor_thumbs=o,this._config=i,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:i},bubbles:!0,composed:!0}))}}
      />
      <span>${this.t("card_floor_thumbs")}<small>${this.t(this._config.floor?"card_floor_thumbs_hint_start":"card_floor_thumbs_hint")}</small></span>
    </label>
    ${t?this.renderTabsChoice():u}`}renderTabsChoice(){let e=this._config.floor_tabs,t=e===!0?"on":e===!1?"off":"auto";return c`<label class="field"
      >${this.t("card_floor_tabs")}
      <select @change=${n=>this.set("floor_tabs",{auto:void 0,on:!0,off:!1}[n.target.value])}>
        ${["auto","on","off"].map(n=>c`<option value=${n} ?selected=${n===t}>${this.t(`card_floor_tabs_${n}`)}</option>`)}
      </select>
    </label>`}renderControls(){let e=this._config.controls,t=!!e&&(e===!0||e.length>0),n=e===!0?[...U]:Array.isArray(e)?e:[],o=r=>this.set("controls",r.length===U.length?!0:r.length?r:void 0),i=this.value,l=[0,10,30,60,120];return c`<label class="toggle">
        <input type="checkbox" .checked=${t} @change=${r=>this.set("controls",r.target.checked?!0:void 0)} />
        <span>${this.t("card_controls")}<small>${this.t("card_controls_hint")}</small></span>
      </label>
      <label class="toggle">
        <input type="checkbox" .checked=${i.central} @change=${r=>this.set("central",r.target.checked?void 0:!1)} />
        <span>${this.t("card_central")}<small>${this.t("card_central_hint")}</small></span>
      </label>
      ${!ue.includes("fun_pets")||he()?c`<label class="toggle">
            <input type="checkbox" .checked=${i.pets} @change=${r=>this.set("pets",r.target.checked?void 0:!1)} />
            <span>${this.t("card_pets")}<small>${this.t("card_pets_hint")}</small></span>
          </label>`:u}
      ${!ue.includes("fun_halloween")||he()?c`<label class="toggle">
            <input type="checkbox" .checked=${i.ghost} @change=${r=>this.set("ghost",r.target.checked?void 0:!1)} />
            <span>${this.t("card_ghost")}<small>${this.t("card_ghost_hint")}</small></span>
          </label>`:u}
      <label class="toggle">
        <input type="checkbox" .checked=${i.marker_names} @change=${r=>this.set("marker_names",r.target.checked?!0:void 0)} />
        <span>${this.t("card_marker_names")}<small>${this.t("card_marker_names_hint")}</small></span>
      </label>
      <label class="toggle">
        <input type="checkbox" .checked=${i.view_only} @change=${r=>this.set("view_only",r.target.checked?!0:void 0)} />
        <span>${this.t("card_view_only")}<small>${this.t("card_view_only_hint")}</small></span>
      </label>
      <label class="toggle">
        <input type="checkbox" .checked=${i.controls_hidden} @change=${r=>this.set("controls_hidden",r.target.checked?!0:void 0)} />
        <span>${this.t("card_controls_hidden")}<small>${this.t("card_controls_hidden_hint")}</small></span>
      </label>
      <label class="field"
        >${this.t("card_controls_hide_after")}
        <select @change=${r=>this.set("controls_hide_after",Number(r.target.value)||void 0)}>
          ${l.map(r=>c`<option value=${r} ?selected=${i.controls_hide_after===r}>${r?this.t("card_hide_after_s",{n:r}):this.t("card_idle_off")}</option>`)}
        </select>
      </label>
      ${t?c`<div class="sub">
            ${U.map(r=>c`<label class="chip">
                <input
                  type="checkbox"
                  .checked=${n.includes(r)}
                  @change=${d=>o(d.target.checked?U.filter(a=>a===r||n.includes(a)):n.filter(a=>a!==r))}
                />
                ${this.t(`card_control_${r}`)}
              </label>`)}
          </div>`:u}`}renderKiosk(){let e=this.value,t=e.night==="off"||e.night==="sun"?e.night:"time",n=[0,1,2,5,10];return c`<h3>${this.t("card_section_kiosk")}</h3>
      <div class="grid">
        <label class="field"
          >${this.t("card_idle_return")}
          <select @change=${o=>this.set("idle_return",Number(o.target.value)||void 0)}>
            ${n.map(o=>c`<option value=${o*60} ?selected=${e.idle_return===o*60}>${o?this.t("card_idle_min",{n:o}):this.t("card_idle_off")}</option>`)}
          </select>
        </label>
        <label class="field"
          >${this.t("card_night")}
          <select @change=${o=>this.set("night",{off:void 0,sun:"sun",time:"22:00-06:00"}[o.target.value])}>
            <option value="off" ?selected=${t==="off"}>${this.t("card_night_off")}</option>
            <option value="sun" ?selected=${t==="sun"}>${this.t("card_night_sun")}</option>
            <option value="time" ?selected=${t==="time"}>${this.t("card_night_time")}</option>
          </select>
        </label>
        ${t==="time"?c`<label class="field wide"
              >${this.t("card_night_range")}
              <input
                type="text"
                pattern="\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}"
                placeholder="22:00-06:00"
                .value=${e.night}
                @change=${o=>this.set("night",o.target.value.trim()||void 0)}
              />
            </label>`:u}
      </div>
      <p class="hint">${this.t("card_idle_hint")}</p>
      ${this.toggle("idle_orbit","card_idle_orbit","card_idle_orbit_hint")}
      <div class="grid">
        <label class="field wide"
          >${this.t("card_dashboard")}
          <input type="text" placeholder="/lovelace/home" .value=${e.dashboard??""} @change=${o=>this.set("dashboard",o.target.value.trim()||void 0)} />
        </label>
        <label class="field wide"
          >${this.t("card_dashboard_label")}
          <input type="text" .value=${e.dashboard_label??""} @change=${o=>this.set("dashboard_label",o.target.value.trim()||void 0)} />
        </label>
      </div>
      <p class="hint">${this.t("card_dashboard_hint")}</p>`}renderFeatures(){let e=this.value,t=Object.keys(this.hass?.states??{}).filter(n=>n.startsWith("weather.")).sort();return c`<h3>${this.t("card_section_features")}</h3>
      ${this.toggle("alerts","card_alerts","card_alerts_hint")} ${this.toggle("alert_jump","card_alert_jump","card_alert_jump_hint")}
      ${this.toggle("director","card_director","card_director_hint")}
      ${this.toggle("voice","card_voice","card_voice_hint")}
      <div class="grid">
        <label class="field wide"
          >${this.t("screen_name")}
          <input type="text" placeholder=${this.t("screen_name_placeholder")} .value=${e.screen??""} @change=${n=>this.set("screen",n.target.value.trim()||void 0)} />
        </label>
      </div>
      <p class="hint">${this.t("screen_name_hint")}</p>
      ${this.toggle("scenes","card_scenes","card_scenes_hint")}
      ${this.toggle("view_buttons","card_view_buttons","card_view_buttons_hint")}
      ${this.toggle("motion_trail","card_motion_trail","card_motion_trail_hint")} ${this.toggle("camera_wall","card_camera_wall","card_camera_wall_hint")}
      ${this.toggle("time_travel","card_time_travel","card_time_travel_hint")}
      ${this.toggle("household_card","card_household","card_household_hint")}
      ${this.toggle("rack_cards","card_rack_cards","card_rack_cards_hint")}
      ${this.toggle("weather","card_weather","card_weather_hint")}
      ${e.weather!==!1?c`<div class="grid">
            <label class="field wide"
              >${this.t("weather_entity")}
              <select @change=${n=>this.set("weather_entity",n.target.value||void 0)}>
                <option value="" ?selected=${!e.weather_entity}>${this.t("card_weather_plan")}</option>
                ${t.map(n=>c`<option value=${n} ?selected=${n===e.weather_entity}>${String(this.hass?.states[n]?.attributes.friendly_name??n)}</option>`)}
              </select>
            </label>
          </div>`:u}`}render(){if(this.hass&&!be(this.hass.language))return u;let e=this.value,t=e.flows===void 0?"switch":e.flows?"on":"off",n=e.holograms===void 0?"switch":e.holograms?"on":"off",o=this.embedded?u:c`${this.renderHome()}${this.renderTemplate()}`;if(!this.embedded&&e.template)return o;let i=e.phone===!0,l=Wt.filter(([a])=>a!=="kiosk"||!i),r=l.some(([a])=>a===this._tab)?this._tab:"for",d=a=>!this.embedded||r===a;return c`
      ${o}
      ${this.embedded?c`<div class="tabs" role="tablist">
            ${l.map(([a,h])=>c`<button type="button" role="tab" aria-selected=${r===a} @click=${()=>this._tab=a}>${this.t(h)}</button>`)}
          </div>`:u}
      <section ?hidden=${!d("for")}>${this.renderPurpose()}</section>
      <section ?hidden=${!d("view")}>
      <h3>${this.t("card_section_view")}</h3>
      <div class="grid">
        <label class="field wide"
          >${this.t("card_floor")}
          <select @change=${a=>this.set("floor",a.target.value||void 0)}>
            <option value="" ?selected=${!e.floor}>${this.t("card_floor_house")}</option>
            ${this._floors.map(a=>c`<option value=${a.id} ?selected=${a.id===e.floor}>${a.name}</option>`)}
            ${e.floor&&!this._floors.some(a=>a.id===e.floor)?c`<option value=${e.floor} selected>${e.floor}</option>`:u}
          </select>
        </label>
        <label class="field"
          >${this.t("card_size")}
          <select @change=${a=>this.set("fill",a.target.value==="fill")}>
            <option value="fixed" ?selected=${!e.fill}>${this.t("card_size_fixed")}</option>
            <option value="fill" ?selected=${e.fill}>${this.t("card_size_fill")}</option>
          </select>
        </label>
        <label class="field" ?hidden=${e.fill}
          >${this.t("card_height")}
          <input
            type="number"
            min="150"
            max="2000"
            step="10"
            .value=${String(e.height)}
            @change=${a=>{let h=Math.round(Number(a.target.value));h>100&&this.set("height",h)}}
          />
        </label>
        ${this.styleSelect("theme","theme",e.theme,{theme:!0,auto:!0,house:!0})}
        ${this.styleSelect("theme_evening","card_theme_evening",this._config.theme_evening??"",{none:!0})}
        ${this.styleSelect("theme_night","card_theme_night",this._config.theme_night??"",{none:!0})}
        <label class="field"
          >${this.t("card_style_entity")}
          <input type="text" placeholder="input_select.style" .value=${this._config.style_entity??""} @change=${a=>this.set("style_entity",a.target.value.trim()||void 0)} />
        </label>
        ${this.styleSelect("zoom_style","zoom_style",this._config.zoom_style??"",{})}
        ${this._config.zoom_style?c`<label class="field" title=${this.t("zoom_late_hint")}
                >${this.t("zoom_late")} (${this.t("zoom_late_early")} … ${this.t("zoom_late_late")})
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  .value=${String(this._config.zoom_late??ve)}
                  @change=${a=>{let h=Math.round(Number(a.target.value));this.set("zoom_late",h===ve?void 0:h)}}
                />
              </label>
              <label class="toggle">
                <input type="checkbox" .checked=${this._config.zoom_scope==="room"} @change=${a=>this.set("zoom_scope",a.target.checked?"room":void 0)} />
                <span>${this.t("zoom_scope_room")}<small>${this.t("zoom_scope_hint")}</small></span>
              </label>
              <p class="hint">${this.t("zoom_style_hint")}</p>`:u}
        ${this.select("clock","clock",[["off","clock_off"],["tl","clock_tl"],["tr","clock_tr"],["bl","clock_bl"],["br","clock_br"]],e.clock??"off")}
        <label class="field"
          >${this.t("accent")}
          <span class="accent-pick"
            >${Ye({value:this._config.accent??null,base:de,label:this.t("accent"),t:(a,h)=>this.t(a,h),live:!0,onChange:a=>a&&this.set("accent",a)})}
            ${Ve({value:this._config.accent,fallback:de,label:this.t("accent_reset"),onReset:()=>this.set("accent",void 0)})}</span
          >
        </label>
        ${this.select("view","card_view",[["3d","card_view_3d"],["2d","card_view_2d"]],e.view)}
        ${this.select("walls","card_walls",[["auto","walls_auto"],["cut","walls_cut"]],e.walls)}
        ${this.select("quality","quality",[["auto","quality_auto"],["low","quality_low"],["high","quality_high"]],e.quality)}
        ${this.select("floor_stack","card_floor_stack",[["dim","floor_stack_dim"],["stacked","floor_stack_stacked"],["single","floor_stack_single"]],e.floor_stack)}
      </div>
      ${e.fill?c`<p class="hint">${this.t("card_fill_hint")}</p>`:u}
      <p class="hint">${this.t("card_quality_hint")}</p>
      </section>
      <section ?hidden=${!d("show")}>
      <h3>${this.t("card_section_show")}</h3>
      <div class="grid">
        ${this.select("markers","markers",[["auto","markers_auto"],["none","markers_none"],["room","markers_room"],["important","markers_important"],["all","markers_all"]],e.markers)}
        ${this.select("marker_size","pin_size",[["small","pin_size_small"],["normal","pin_size_normal"],["large","pin_size_large"]],e.marker_size??"normal")}
        ${this.select("heatmap","heatmap",[["none","heat_off"],...E.map(a=>[a,`heat_${a}`]),["values","heat_values"]],e.heatmap)}
        <label class="field wide"
          >${this.t("flows")}
          <select @change=${a=>{let h=a.target.value;this.set("flows",h==="switch"?void 0:h==="on")}}>
            <option value="switch" ?selected=${t==="switch"}>${this.t("card_flows_switch")}</option>
            <option value="on" ?selected=${t==="on"}>${this.t("card_flows_on")}</option>
            <option value="off" ?selected=${t==="off"}>${this.t("card_flows_off")}</option>
          </select>
        </label>
        <label class="field wide"
          >${this.t("holos")}
          <select @change=${a=>{let h=a.target.value;this.set("holograms",h==="switch"?void 0:h==="on")}}>
            <option value="switch" ?selected=${n==="switch"}>${this.t("card_flows_switch")}</option>
            <option value="on" ?selected=${n==="on"}>${this.t("card_flows_on")}</option>
            <option value="off" ?selected=${n==="off"}>${this.t("card_flows_off")}</option>
          </select>
        </label>
      </div>
      ${i?u:this.renderControls()}
      ${i?u:this.renderThumbsToggle()} ${this.toggle("room_names","card_room_names")}
      ${this._hasMap?this.toggle("surroundings","card_surroundings","card_surroundings_hint"):u}
      ${this.toggle("energy","card_energy")} ${this.toggle("room_panel","card_room_panel","card_room_panel_hint")}
      ${this.toggle("fullscreen_button","card_fullscreen_button","card_fullscreen_button_hint")}
      ${this.toggle("explode","card_explode")} ${this.toggle("roof","card_roof","card_roof_hint")} ${this.toggle("roof_fade","card_roof_fade","card_roof_fade_hint")} ${this.toggle("stats","card_stats","card_stats_hint")}
      </section>
      <section ?hidden=${!d("features")}>${this.renderFeatures()}</section>
      ${i?u:c`<section ?hidden=${!d("kiosk")}>${this.renderKiosk()}</section>`}
    `}static styles=H`
    .accent-pick {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    ${Ge}
    :host {
      display: block;
      color: var(--primary-text-color);
    }
    h3 {
      margin: 18px 0 8px;
      font-size: 14px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--secondary-text-color);
    }
    h3:first-child {
      margin-top: 0;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 12px;
    }
    [hidden] {
      display: none;
    }
    .wide {
      grid-column: 1 / -1;
    }
    .place {
      margin: 6px 0 12px;
    }
    .home {
      margin-bottom: 12px;
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--divider-color, #8884);
    }
    .tabs button {
      padding: 10px 14px;
      border: none;
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      background: none;
      color: var(--secondary-text-color);
      font: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    .tabs button[aria-selected="true"] {
      color: var(--primary-text-color);
      border-bottom-color: var(--primary-color);
      font-weight: 600;
    }
    :host([embedded]) section > h3:first-child {
      display: none;
    }
    .purpose {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .purpose button {
      flex: 1 1 160px;
      min-height: 44px;
      padding: 12px 10px;
      border: 1px solid var(--divider-color, #8884);
      border-radius: 10px;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    .purpose button[aria-pressed="true"] {
      border-color: var(--primary-color);
      box-shadow: inset 0 0 0 1px var(--primary-color);
      font-weight: 600;
    }
    .link {
      padding: 0;
      border: none;
      background: none;
      color: var(--primary-color);
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
    .field {
      display: grid;
      gap: 4px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    select,
    input[type="number"],
    input[type="text"] {
      box-sizing: border-box;
      width: 100%;
      min-height: 40px;
      padding: 8px 10px;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.4));
      border-radius: 8px;
      background: var(--card-background-color, transparent);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
    }
    .toggle {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 0;
      font-size: 14px;
      cursor: pointer;
    }
    .toggle input {
      flex: none;
      width: 18px;
      height: 18px;
      margin: 1px 0 0;
      accent-color: var(--primary-color);
    }
    .sub {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      margin: -2px 0 6px 28px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
    }
    .chip input {
      width: 16px;
      height: 16px;
      margin: 0;
      accent-color: var(--primary-color);
    }
    .toggle small,
    .hint {
      display: block;
      margin: 2px 0 0;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    @media (max-width: 450px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `};Ae("home-3d-card-editor",ke);export{ke as Floorplan3dCardEditor};
