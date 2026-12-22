var le=globalThis,he=le.ShadowRoot&&(le.ShadyCSS===void 0||le.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Re=Symbol(),at=new WeakMap,X=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==Re)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(he&&e===void 0){let i=t!==void 0&&t.length===1;i&&(e=at.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&at.set(t,e))}return e}toString(){return this.cssText}},O=n=>new X(typeof n=="string"?n:n+"",void 0,Re),P=(n,...e)=>{let t=n.length===1?n[0]:e.reduce((i,s,r)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+n[r+1],n[0]);return new X(t,n,Re)},lt=(n,e)=>{if(he)n.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let i=document.createElement("style"),s=le.litNonce;s!==void 0&&i.setAttribute("nonce",s),i.textContent=t.cssText,n.appendChild(i)}},Ce=he?n=>n:n=>n instanceof CSSStyleSheet?(e=>{let t="";for(let i of e.cssRules)t+=i.cssText;return O(t)})(n):n;var{is:_n,defineProperty:kn,getOwnPropertyDescriptor:$n,getOwnPropertyNames:Sn,getOwnPropertySymbols:Mn,getPrototypeOf:An}=Object,de=globalThis,ht=de.trustedTypes,En=ht?ht.emptyScript:"",Tn=de.reactiveElementPolyfillSupport,Z=(n,e)=>n,Le={toAttribute(n,e){switch(e){case Boolean:n=n?En:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,e){let t=n;switch(e){case Boolean:t=n!==null;break;case Number:t=n===null?null:Number(n);break;case Object:case Array:try{t=JSON.parse(n)}catch{t=null}}return t}},ct=(n,e)=>!_n(n,e),dt={attribute:!0,type:String,converter:Le,reflect:!1,useDefault:!1,hasChanged:ct};Symbol.metadata??=Symbol("metadata"),de.litPropertyMetadata??=new WeakMap;var C=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=dt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let i=Symbol(),s=this.getPropertyDescriptor(e,i,t);s!==void 0&&kn(this.prototype,e,s)}}static getPropertyDescriptor(e,t,i){let{get:s,set:r}=$n(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:s,set(o){let l=s?.call(this);r?.call(this,o),this.requestUpdate(e,l,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??dt}static _$Ei(){if(this.hasOwnProperty(Z("elementProperties")))return;let e=An(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Z("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Z("properties"))){let t=this.properties,i=[...Sn(t),...Mn(t)];for(let s of i)this.createProperty(s,t[s])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[i,s]of t)this.elementProperties.set(i,s)}this._$Eh=new Map;for(let[t,i]of this.elementProperties){let s=this._$Eu(t,i);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let i=new Set(e.flat(1/0).reverse());for(let s of i)t.unshift(Ce(s))}else e!==void 0&&t.push(Ce(e));return t}static _$Eu(e,t){let i=t.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return lt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){let i=this.constructor.elementProperties.get(e),s=this.constructor._$Eu(e,i);if(s!==void 0&&i.reflect===!0){let r=(i.converter?.toAttribute!==void 0?i.converter:Le).toAttribute(t,i.type);this._$Em=e,r==null?this.removeAttribute(s):this.setAttribute(s,r),this._$Em=null}}_$AK(e,t){let i=this.constructor,s=i._$Eh.get(e);if(s!==void 0&&this._$Em!==s){let r=i.getPropertyOptions(s),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:Le;this._$Em=s;let l=o.fromAttribute(t,r.type);this[s]=l??this._$Ej?.get(s)??l,this._$Em=null}}requestUpdate(e,t,i,s=!1,r){if(e!==void 0){let o=this.constructor;if(s===!1&&(r=this[e]),i??=o.getPropertyOptions(e),!((i.hasChanged??ct)(r,t)||i.useDefault&&i.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,i))))return;this.C(e,t,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:s,wrapped:r},o){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),s===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,r]of this._$Ep)this[s]=r;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[s,r]of i){let{wrapped:o}=r,l=this[s];o!==!0||this._$AL.has(s)||l===void 0||this.C(s,void 0,r,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(t)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};C.elementStyles=[],C.shadowRootOptions={mode:"open"},C[Z("elementProperties")]=new Map,C[Z("finalized")]=new Map,Tn?.({ReactiveElement:C}),(de.reactiveElementVersions??=[]).push("2.1.2");var He=globalThis,ut=n=>n,ce=He.trustedTypes,pt=ce?ce.createPolicy("lit-html",{createHTML:n=>n}):void 0,Fe="$lit$",L=`lit$${Math.random().toFixed(9).slice(2)}$`,ze="?"+L,Pn=`<${ze}>`,B=document,ee=()=>B.createComment(""),te=n=>n===null||typeof n!="object"&&typeof n!="function",Oe=Array.isArray,vt=n=>Oe(n)||typeof n?.[Symbol.iterator]=="function",Ie=`[ 	
\f\r]`,Q=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,mt=/-->/g,ft=/>/g,D=RegExp(`>|${Ie}(?:([^\\s"'>=/]+)(${Ie}*=${Ie}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),gt=/'/g,bt=/"/g,xt=/^(?:script|style|textarea|title)$/i,De=n=>(e,...t)=>({_$litType$:n,strings:e,values:t}),y=De(1),v=De(2),Ji=De(3),E=Symbol.for("lit-noChange"),g=Symbol.for("lit-nothing"),yt=new WeakMap,U=B.createTreeWalker(B,129);function wt(n,e){if(!Oe(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return pt!==void 0?pt.createHTML(e):e}var _t=(n,e)=>{let t=n.length-1,i=[],s,r=e===2?"<svg>":e===3?"<math>":"",o=Q;for(let l=0;l<t;l++){let a=n[l],d,h,c=-1,p=0;for(;p<a.length&&(o.lastIndex=p,h=o.exec(a),h!==null);)p=o.lastIndex,o===Q?h[1]==="!--"?o=mt:h[1]!==void 0?o=ft:h[2]!==void 0?(xt.test(h[2])&&(s=RegExp("</"+h[2],"g")),o=D):h[3]!==void 0&&(o=D):o===D?h[0]===">"?(o=s??Q,c=-1):h[1]===void 0?c=-2:(c=o.lastIndex-h[2].length,d=h[1],o=h[3]===void 0?D:h[3]==='"'?bt:gt):o===bt||o===gt?o=D:o===mt||o===ft?o=Q:(o=D,s=void 0);let u=o===D&&n[l+1].startsWith("/>")?" ":"";r+=o===Q?a+Pn:c>=0?(i.push(d),a.slice(0,c)+Fe+a.slice(c)+L+u):a+L+(c===-2?l:u)}return[wt(n,r+(n[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),i]},ne=class n{constructor({strings:e,_$litType$:t},i){let s;this.parts=[];let r=0,o=0,l=e.length-1,a=this.parts,[d,h]=_t(e,t);if(this.el=n.createElement(d,i),U.currentNode=this.el.content,t===2||t===3){let c=this.el.content.firstChild;c.replaceWith(...c.childNodes)}for(;(s=U.nextNode())!==null&&a.length<l;){if(s.nodeType===1){if(s.hasAttributes())for(let c of s.getAttributeNames())if(c.endsWith(Fe)){let p=h[o++],u=s.getAttribute(c).split(L),m=/([.?@])?(.*)/.exec(p);a.push({type:1,index:r,name:m[2],strings:u,ctor:m[1]==="."?pe:m[1]==="?"?me:m[1]==="@"?fe:V}),s.removeAttribute(c)}else c.startsWith(L)&&(a.push({type:6,index:r}),s.removeAttribute(c));if(xt.test(s.tagName)){let c=s.textContent.split(L),p=c.length-1;if(p>0){s.textContent=ce?ce.emptyScript:"";for(let u=0;u<p;u++)s.append(c[u],ee()),U.nextNode(),a.push({type:2,index:++r});s.append(c[p],ee())}}}else if(s.nodeType===8)if(s.data===ze)a.push({type:2,index:r});else{let c=-1;for(;(c=s.data.indexOf(L,c+1))!==-1;)a.push({type:7,index:r}),c+=L.length-1}r++}}static createElement(e,t){let i=B.createElement("template");return i.innerHTML=e,i}};function N(n,e,t=n,i){if(e===E)return e;let s=i!==void 0?t._$Co?.[i]:t._$Cl,r=te(e)?void 0:e._$litDirective$;return s?.constructor!==r&&(s?._$AO?.(!1),r===void 0?s=void 0:(s=new r(n),s._$AT(n,t,i)),i!==void 0?(t._$Co??=[])[i]=s:t._$Cl=s),s!==void 0&&(e=N(n,s._$AS(n,e.values),s,i)),e}var ue=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:i}=this._$AD,s=(e?.creationScope??B).importNode(t,!0);U.currentNode=s;let r=U.nextNode(),o=0,l=0,a=i[0];for(;a!==void 0;){if(o===a.index){let d;a.type===2?d=new W(r,r.nextSibling,this,e):a.type===1?d=new a.ctor(r,a.name,a.strings,this,e):a.type===6&&(d=new ge(r,this,e)),this._$AV.push(d),a=i[++l]}o!==a?.index&&(r=U.nextNode(),o++)}return U.currentNode=B,s}p(e){let t=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}},W=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,i,s){this.type=2,this._$AH=g,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=i,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=N(this,e,t),te(e)?e===g||e==null||e===""?(this._$AH!==g&&this._$AR(),this._$AH=g):e!==this._$AH&&e!==E&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):vt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==g&&te(this._$AH)?this._$AA.nextSibling.data=e:this.T(B.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:i}=e,s=typeof i=="number"?this._$AC(e):(i.el===void 0&&(i.el=ne.createElement(wt(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===s)this._$AH.p(t);else{let r=new ue(s,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=yt.get(e.strings);return t===void 0&&yt.set(e.strings,t=new ne(e)),t}k(e){Oe(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,i,s=0;for(let r of e)s===t.length?t.push(i=new n(this.O(ee()),this.O(ee()),this,this.options)):i=t[s],i._$AI(r),s++;s<t.length&&(this._$AR(i&&i._$AB.nextSibling,s),t.length=s)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let i=ut(e).nextSibling;ut(e).remove(),e=i}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},V=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,s,r){this.type=1,this._$AH=g,this._$AN=void 0,this.element=e,this.name=t,this._$AM=s,this.options=r,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=g}_$AI(e,t=this,i,s){let r=this.strings,o=!1;if(r===void 0)e=N(this,e,t,0),o=!te(e)||e!==this._$AH&&e!==E,o&&(this._$AH=e);else{let l=e,a,d;for(e=r[0],a=0;a<r.length-1;a++)d=N(this,l[i+a],t,a),d===E&&(d=this._$AH[a]),o||=!te(d)||d!==this._$AH[a],d===g?e=g:e!==g&&(e+=(d??"")+r[a+1]),this._$AH[a]=d}o&&!s&&this.j(e)}j(e){e===g?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},pe=class extends V{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===g?void 0:e}},me=class extends V{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==g)}},fe=class extends V{constructor(e,t,i,s,r){super(e,t,i,s,r),this.type=5}_$AI(e,t=this){if((e=N(this,e,t,0)??g)===E)return;let i=this._$AH,s=e===g&&i!==g||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,r=e!==g&&(i===g||s);s&&this.element.removeEventListener(this.name,this,i),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ge=class{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){N(this,e)}},kt={M:Fe,P:L,A:ze,C:1,L:_t,R:ue,D:vt,V:N,I:W,H:V,N:me,U:fe,B:pe,F:ge},Rn=He.litHtmlPolyfillSupport;Rn?.(ne,W),(He.litHtmlVersions??=[]).push("3.3.3");var $t=(n,e,t)=>{let i=t?.renderBefore??e,s=i._$litPart$;if(s===void 0){let r=t?.renderBefore??null;i._$litPart$=s=new W(e.insertBefore(ee(),r),r,void 0,t??{})}return s._$AI(n),s};var Ue=globalThis,R=class extends C{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=$t(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return E}};R._$litElement$=!0,R.finalized=!0,Ue.litElementHydrateSupport?.({LitElement:R});var Cn=Ue.litElementPolyfillSupport;Cn?.({LitElement:R});(Ue.litElementVersions??=[]).push("4.2.2");var Ln=Symbol.for("home-3d.custom-elements"),St=Symbol.for("home-3d.build"),In=["home-3d-panel","home-3d-card"],Be=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",q;function Ne(){let n=globalThis;return n[Ln]??={defined:new Map,watching:!1}}function Hn(){if(q!==void 0)return q;if(Be==="dev")return q=!0;let n=globalThis,e=n[St];if(e!==void 0)return q=e===Be;let t=globalThis.customElements;return Ne().defined.size>0||In.some(s=>t?.get(s)||At(s,void 0))?q=!1:(n[St]=Be,q=!0)}function Mt(){let n=globalThis.customElements;if(n){for(let[e,t]of Ne().defined)if(t.registry!==n&&(t.registry=n,!n.get(e)))try{n.define(e,t.cls)}catch(i){console.warn(`Home 3D: could not define ${e} in the page's element registry`,i)}}}function At(n,e){if(typeof document>"u")return;let t;try{t=document.createElement(n)}catch{return}if(Object.getPrototypeOf(t)===HTMLElement.prototype||t instanceof HTMLUnknownElement||!(t instanceof HTMLElement))return;let s=t.constructor;return s===e?void 0:s}function be(n,e){if(!Hn())return!1;Mt();let t=globalThis.customElements;if(t.get(n))return!1;let i=Ne(),s=At(n,e);if(s){try{t.define(n,s),i.defined.set(n,{cls:s,registry:t})}catch(r){console.warn(`Home 3D: could not define ${n} in the page's element registry`,r)}return!1}return t.define(n,e),i.defined.set(n,{cls:e,registry:t}),i.watching||(i.watching=!0,t.whenDefined("home-assistant").then(Mt)),!0}var T={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},ie=n=>(...e)=>({_$litDirective$:n,values:e}),j=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var{I:us}=kt;var ye=n=>n.strings===void 0;var Fn={},Et=(n,e=Fn)=>n._$AH=e;var Tt=ie(class extends j{constructor(n){if(super(n),n.type!==T.PROPERTY&&n.type!==T.ATTRIBUTE&&n.type!==T.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!ye(n))throw Error("`live` bindings can only contain a single expression")}render(n){return n}update(n,[e]){if(e===E||e===g)return e;let t=n.element,i=n.name;if(n.type===T.PROPERTY){if(e===t[i])return E}else if(n.type===T.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(i))return E}else if(n.type===T.ATTRIBUTE&&t.getAttribute(i)===e+"")return E;return Et(n),e}});var ve=class{waiting=[];onChange=null;get current(){return this.waiting[0]?.req??null}ask(e){return new Promise(t=>{this.waiting.push({req:e,resolve:t}),this.waiting.length===1&&this.onChange?.()})}answer(e,t=""){let i=this.waiting.shift();i&&(i.resolve({ok:e,value:t}),this.onChange?.())}},Pt=globalThis;function Rt(n){Pt.__fp3dAskFactory||(Pt.__fp3dAskFactory=n)}var se=(n,e)=>{let t=n._$AN;if(t===void 0)return!1;for(let i of t)i._$AO?.(e,!1),se(i,e);return!0},xe=n=>{let e,t;do{if((e=n._$AM)===void 0)break;t=e._$AN,t.delete(n),n=e}while(t?.size===0)},Ct=n=>{for(let e;e=n._$AM;n=e){let t=e._$AN;if(t===void 0)e._$AN=t=new Set;else if(t.has(n))break;t.add(n),Dn(e)}};function zn(n){this._$AN!==void 0?(xe(this),this._$AM=n,Ct(this)):this._$AM=n}function On(n,e=!1,t=0){let i=this._$AH,s=this._$AN;if(s!==void 0&&s.size!==0)if(e)if(Array.isArray(i))for(let r=t;r<i.length;r++)se(i[r],!1),xe(i[r]);else i!=null&&(se(i,!1),xe(i));else se(this,n)}var Dn=n=>{n.type==T.CHILD&&(n._$AP??=On,n._$AQ??=zn)},we=class extends j{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,t,i){super._$AT(e,t,i),Ct(this),this.isConnected=e._$AU}_$AO(e,t=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),t&&(se(this,e),xe(this))}setValue(e){if(ye(this._$Ct))this._$Ct._$AI(e,this);else{let t=[...this._$Ct._$AH];t[this._$Ci]=e,this._$Ct._$AI(t,this,0)}}disconnected(){}reconnected(){}};var Un='a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';function Bn(n,e,t,i){if(!n.length)return null;let s=n[0],r=n[n.length-1],o=e===null?-1:n.indexOf(e);return o<0?i?null:t?r:s:t&&o===0?r:!t&&o===n.length-1?s:null}function Lt(n){return[...n.querySelectorAll(Un)].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length>0&&!e.closest("[inert]"))}function It(n){return n.getRootNode().activeElement??null}function We(n,e){if(n.key!=="Tab"||n.altKey||n.ctrlKey||n.metaKey)return;let t=Lt(e),i=It(e),s=!!i&&i!==e&&e.contains(i),r=t.length?Bn(t,s?i:null,n.shiftKey,s):e;r&&(n.preventDefault(),r.focus())}function Nn(n=document){let e=n.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}function Vn(n){return n.hasAttribute("tabindex")?n:Lt(n)[0]??null}var Ve=class extends we{box=null;back=null;onKey=e=>{this.box&&We(e,this.box)};constructor(e){if(super(e),e.type!==T.ELEMENT)throw new Error("modalFocus() goes on the dialog element")}render(){return g}update(e){let t=e.element;return t!==this.box&&(this.release(!1),this.box=t,this.back=Nn(),t.addEventListener("keydown",this.onKey),requestAnimationFrame(()=>{if(this.box!==t||!t.isConnected)return;let i=It(t);(!i||i===t||!t.contains(i))&&Vn(t)?.focus()})),g}release(e){this.box?.removeEventListener("keydown",this.onKey);let t=this.back;this.box=null,this.back=null,e&&t?.isConnected&&t.focus()}disconnected(){this.release(!0)}reconnected(){}},Ht=ie(Ve);var Ft=P`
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
`;var Wn={1:4,2:8,3:12,4:16,5:20,6:24,8:32},qn={control:6,card:8,pill:999},jn={section:18,card:15,body:14,hint:12,label:12},Kn=44;function zt(){let n=[];for(let[e,t]of Object.entries(Wn))n.push(`--fp3d-space-${e}: ${t}px;`);for(let[e,t]of Object.entries(qn))n.push(`--fp3d-radius-${e}: ${t}px;`);for(let[e,t]of Object.entries(jn))n.push(`--fp3d-type-${e}: ${t}px;`);return n.push(`--fp3d-touch: ${Kn}px;`),n.join(`
`)}var qe={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},Gn=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"focus",base:"neon",group:"neon",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",base:"neon",group:"neon",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"realistic",base:"realistic",group:"homely",aliases:["realistic","real","photo"]},{id:"cozy",base:"day",group:"homely",...qe,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",base:"neon",group:"homely",...qe,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",base:"neon",group:"homely",...qe,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",base:"day",group:"designed",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",base:"day",group:"designed",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",base:"day",group:"designed",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var Is=new Map(Gn.map(n=>[n.id,n]));var je={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},Ot={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},Dt={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function Ke(n){let e=t=>t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`);return Object.entries(n).map(([t,i])=>`--fp3d-s-${e(t)}: ${i};`).join(`
`)}var Ut=n=>n.replace(/[A-Z]/g,e=>`-${e.toLowerCase()}`),Yn=Object.keys(je).filter(n=>n!=="colorScheme").map(n=>`--fp3d-${Ut(n)}: var(--fp3d-s-${Ut(n)}, ${je[n]});`).join(`
`),Jn=zt(),_e=P`
  :host {
    ${O(Yn)}
    ${O(Jn)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${O(Ke(Ot))}
  }
  :host([contrast]) {
    ${O(Ke(Dt))}
  }
`,ke=P`
  .fp3d-seg {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    border-radius: 999px;
    background: var(--fp3d-chrome);
    box-shadow: var(--fp3d-shadow);
  }
  .fp3d-seg button,
  .fp3d-chip {
    font: inherit;
    font-weight: 500;
    border: none;
    background: none;
    color: var(--fp3d-muted);
    padding: 7px 13px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    min-height: 34px;
  }
  /* a chosen choice is a fill: the primary blue with its own text (#246); cyan stays for text, icons and outlines */
  .fp3d-seg button[aria-pressed="true"],
  .fp3d-chip[aria-pressed="true"] {
    background: var(--fp3d-primary);
    color: var(--fp3d-primary-text);
  }
  .fp3d-seg button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .fp3d-chip {
    background: var(--fp3d-chrome);
    color: var(--fp3d-text);
    box-shadow: var(--fp3d-shadow);
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--fp3d-accent);
    outline-offset: 2px;
  }
  .fp3d-btn {
    font: inherit;
    font-weight: 600;
    border: 1px solid var(--fp3d-line);
    background: rgba(55, 224, 255, 0.06);
    color: var(--fp3d-text);
    border-radius: 10px;
    padding: 7px 12px;
    cursor: pointer;
    min-height: 34px;
  }
  .fp3d-btn:hover {
    border-color: var(--fp3d-accent);
  }
  /* a link or a file label drawn as a button centres its text like a real button does (#236) */
  a.fp3d-btn,
  label.fp3d-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    text-decoration: none;
    line-height: 1.2;
  }
  /* buttons under a hint line or a form get room above them (#236) */
  .fp3d-sub + .fp3d-actions,
  .fp3d-sub + .fp3d-ext-actions {
    margin-top: 12px;
  }
  .fp3d-form + .fp3d-actions {
    margin-top: 12px;
  }
  .fp3d-help .fp3d-btn,
  .fp3d-ext-actions .fp3d-btn {
    padding: 8px 16px;
  }
  .fp3d-btn.fp3d-danger {
    color: var(--fp3d-danger);
  }
  .fp3d-btn.fp3d-primary {
    background: var(--fp3d-primary);
    color: var(--fp3d-primary-text);
    border-color: transparent;
  }
  .fp3d-field {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--fp3d-muted);
  }
  .fp3d-field input,
  .fp3d-field select {
    font: inherit;
    font-size: 14px;
    color: var(--fp3d-text);
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    padding: 7px 9px;
    min-width: 0;
  }
  .fp3d-field input[type="range"] {
    padding: 0;
    accent-color: var(--fp3d-primary);
  }
  input[type="checkbox"],
  input[type="radio"] {
    accent-color: var(--fp3d-primary);
  }
  /* a round colour swatch to pick (#12) */
  .fp3d-swatch {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.35);
    cursor: pointer;
  }
  .fp3d-swatch[aria-pressed="true"] {
    border-color: var(--fp3d-accent, #37e0ff);
    box-shadow: 0 0 0 2px var(--fp3d-accent, #37e0ff);
  }
  /* a picker with its reset (#230) on a line of its own: the swatch takes the width */
  .fp3d-colour-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .fp3d-field select option,
  select option {
    /* the opened list keeps the dark look (else light text on the browser's white list) */
    background: var(--fp3d-chrome-solid);
    color: var(--fp3d-text);
  }
  /* a list to edit line by line (a module's sentences): ✕ per line, a field to add one */
  .fp3d-lines {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--fp3d-muted);
  }
  .fp3d-lines-row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 4px 4px 9px;
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    font-size: 14px;
    color: var(--fp3d-text);
  }
  .fp3d-lines-row span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .fp3d-lines-row button {
    border: 0;
    background: none;
    color: var(--fp3d-muted);
    font: inherit;
    cursor: pointer;
    padding: 2px 8px;
    border-radius: 6px;
  }
  .fp3d-lines-row button:hover:not(:disabled) {
    color: var(--fp3d-danger);
  }
  .fp3d-lines-add {
    display: flex;
    gap: 6px;
  }
  .fp3d-lines-add input {
    flex: 1;
    min-width: 0;
    font: inherit;
    font-size: 14px;
    color: var(--fp3d-text);
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--fp3d-line);
    border-radius: 8px;
    padding: 7px 9px;
  }
  /* fingers need 44 px (#181, the --fp3d-touch token #246): buttons, chips, fields and swatches */
  @media (pointer: coarse) {
    .fp3d-seg button,
    .fp3d-chip,
    .fp3d-btn,
    .fp3d-field select,
    .fp3d-field input:not([type="checkbox"]):not([type="radio"]):not([type="range"]) {
      min-height: var(--fp3d-touch, 44px);
    }
    .fp3d-seg button,
    .fp3d-btn {
      min-width: var(--fp3d-touch, 44px);
    }
    .fp3d-swatch {
      width: var(--fp3d-touch, 44px);
      height: var(--fp3d-touch, 44px);
    }
  }
  ${Ft}
`;var Bt="fp3d-ask-dialog";function Xn(){let n=document.activeElement;for(;n?.shadowRoot?.activeElement;)n=n.shadowRoot.activeElement;return n}function Ye(n=typeof document>"u"?null:document.activeElement){let e=null;for(let t=n;t;t=t.shadowRoot?.activeElement??null)t.hasAttribute("contrast")?e="contrast":t.hasAttribute("light")&&(e="light");return e}function Nt(n){for(let e=n??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function Zn(){let n=document.fullscreenElement;for(;n?.shadowRoot?.fullscreenElement;)n=n.shadowRoot.fullscreenElement;return n??document.body}var Ge=class extends R{queue=new ve;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let t=this.queue.current;if(t){if(e&&t.matches&&!t.matches(this.typed)){this.showWrong();return}this.queue.answer(e||t.cancel===void 0,t.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):We(e,e.currentTarget)}willUpdate(){let e=this.queue.current;if(e!==this.shown){if(e&&!this.shown){this.returnFocus=Xn();let t=Ye();this.toggleAttribute("light",t==="light"),this.toggleAttribute("contrast",t==="contrast")}this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e)}}backRelease=null;updated(){let e=this.queue.current,t=globalThis.__fp3dNavOpen;if(e&&!this.backRelease&&t)this.backRelease=t(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let s=this.backRelease;this.backRelease=null,s()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let i=this.renderRoot.querySelector("input");i?(i.focus(),i.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?y`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${t=>this.key(t)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?y`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:g}
        ${e.input!==void 0?y`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${Tt(this.typed)} @input=${t=>{this.typed=t.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?y`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:g}`:g}
        <div class="buttons">
          ${e.cancel!==void 0?y`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:g}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:g}static styles=[_e,ke,P`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: none;
      }
      :host([open]) {
        display: block;
      }
      .backdrop {
        position: absolute;
        inset: 0;
        background: rgba(4, 8, 16, 0.55);
      }
      .box {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: min(400px, calc(100% - 32px));
        max-height: calc(100% - 40px);
        overflow-y: auto;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 18px 18px 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 18px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
      }
      .box.wide {
        width: min(720px, calc(100% - 32px));
      }
      .detail {
        font: 12px/1.45 ui-monospace, monospace;
        color: var(--fp3d-text);
        background: rgba(127, 127, 127, 0.08);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        padding: 8px 10px;
        min-height: 160px;
        max-height: 55vh;
        resize: vertical;
      }
      .text {
        margin: 0;
        font-size: 1rem;
        line-height: 1.45;
        white-space: pre-line;
        overflow-wrap: anywhere;
      }
      .fp3d-field input {
        font-size: 16px; /* 16 px: phones do not zoom into the field */
        padding: 9px 10px;
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
      }
      .buttons .fp3d-btn {
        min-height: 40px;
        min-width: 88px;
      }
      .ask-error {
        margin: -6px 0 0;
        font-size: 0.9rem;
        line-height: 1.4;
        color: var(--fp3d-danger);
      }
      .ask-ok[aria-disabled="true"] {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .ask-danger {
        background: var(--fp3d-danger);
        color: #1a0208;
        border-color: transparent;
      }
      button:focus-visible,
      textarea:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
    `]};be(Bt,Ge);var re=null;Rt(()=>typeof document>"u"?null:{ask(n){re??=document.createElement(Bt);let e=Zn();return re.parentNode!==e&&!re.queue?.current&&e.appendChild(re),re.ask(n)}});var Qn={"split-off":v`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>`,"split-on":v`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/><path d="M12 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7z" fill="currentColor" stroke="none" opacity=".45"/>`,window:v`<path d="M11 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/><path d="M14 3h7v7M21 3l-9 9"/>`,"panel-left":v`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 5v14"/><path d="M5 5h5v14H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="currentColor" stroke="none" opacity=".45"/>`,"panel-right":v`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 5v14"/><path d="M14 5h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5z" fill="currentColor" stroke="none" opacity=".45"/>`,holo:v`<rect x="5" y="3" width="14" height="12" rx="2"/><path d="M8 7h8M8 11h5M3 19h18M7 21.5h10"/>`,flow:v`<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>`,undo:v`<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`,redo:v`<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>`,expand:v`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`,cube:v`<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>`,pencil:v`<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>`,puzzle:v`<path d="M9 3h4v3a2 2 0 1 0 4 0V3h4v6h-3a2 2 0 1 0 0 4h3v8h-6v-3a2 2 0 1 0-4 0v3H3v-6h3a2 2 0 1 0 0-4H3V3z"/>`,gear:v`<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>`,pointer:v`<path d="m5 3 14 7-6 2-2 6z"/>`,wall:v`<rect x="3" y="5" width="18" height="14"/><path d="M3 12h18M9 5v7M15 12v7"/>`,tree:v`<path d="M12 3 6 11h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>`,sofa:v`<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/>`,bolt:v`<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>`,more:v`<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>`,help:v`<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4V14M12 17.5v.01"/>`,down:v`<path d="m6 9 6 6 6-6"/>`,x:v`<path d="M6 6l12 12M18 6 6 18"/>`,right:v`<path d="m9 6 6 6-6 6"/>`,sliders:v`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`,camera:v`<path d="M3 8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m16 10.5 5-3v9l-5-3"/>`,back:v`<path d="M19 12H5M11 6l-6 6 6 6"/>`,share:v`<path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>`};function oe(n){return v`<svg class="fp3d-ui-icon" viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="vertical-align:-0.2em">${Qn[n]}</svg>`}var Vt=null;typeof document<"u"&&document.addEventListener("pointerdown",n=>Vt=n.composedPath()[0]??null,!0);function ei(n,e,t){return n===e&&(t===null||t===e)}var Wt=n=>ei(n.target,n.currentTarget,Vt);var ti=["avc1.640028","avc1.4d0028","avc1.42e028"],ni=["avc1.64001f","avc1.4d001f","avc1.42e01f"],ii=["video/mp4;codecs=avc1.42E01F","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"];function si(){let n=typeof MediaRecorder=="function"&&typeof MediaRecorder.isTypeSupported=="function"&&typeof HTMLCanvasElement<"u"&&"captureStream"in HTMLCanvasElement.prototype;return{encodes:typeof VideoEncoder=="function"&&typeof VideoFrame=="function"?async e=>!!(await VideoEncoder.isConfigSupported({...e,avc:{format:"avc"}})).supported:null,records:n?e=>MediaRecorder.isTypeSupported(e):null}}async function qt(n,e,t=si()){let i=[];if(t.encodes){for(let[r,o,l]of[...e?[]:[[n.video,ti,6e6]],[n.small,ni,35e5]])for(let a of o)if(await t.encodes({codec:a,width:r[0],height:r[1],bitrate:l,framerate:30}).catch(()=>!1)){i.push({kind:"encoder",size:r,codec:a,bitrate:l});break}}let s=t.records&&ii.find(r=>t.records(r));return s&&i.push({kind:"recorder",size:n.small,mime:s,bitrate:35e5}),i}var $e=n=>`home-3d-share.${n}`,Je=n=>n==="png"?"image/png":`video/${n}`,Xe=n=>/mp4/.test(n)?"mp4":"webm";function Ze(n){try{return typeof navigator.share=="function"&&typeof navigator.canShare=="function"&&navigator.canShare({files:[n]})}catch{return!1}}async function jt(n){try{return await navigator.share({files:[n]}),"done"}catch(e){let t=e?.name;if(t==="AbortError")return"closed";if(t==="NotAllowedError")return"late";throw e}}var Qe=()=>typeof ClipboardItem=="function"&&typeof navigator.clipboard?.write=="function",Kt=n=>navigator.clipboard.write([new ClipboardItem({"image/png":n})]);function Se(n=typeof window>"u"?void 0:window){let e=n;return!!(e?.externalApp||e?.externalAppV2||e?.webkit?.messageHandlers?.getExternalAuth||e?.webkit?.messageHandlers?.externalBus)}var ri=12e4;function Gt(n){let e=URL.createObjectURL(n),t=document.createElement("a");t.href=e,t.download=n.name,t.click(),setTimeout(()=>URL.revokeObjectURL(e),ri)}var K=new TextEncoder,F=(...n)=>n.flatMap(e=>[e>>>8&255,e&255]),x=(...n)=>n.flatMap(e=>[e>>>24&255,e>>>16&255,e>>>8&255,e&255]);function tt(n){let e=new Uint8Array(n.reduce((i,s)=>i+s.length,0)),t=0;for(let i of n)e.set(i,t),t+=i.length;return e}function w(n,...e){let t=tt(e);return tt([x(t.length+8),K.encode(n),t])}var Yt=x(65536,0,0,0,65536,0,0,0,1073741824),et=3e4;function Jt(n){let e=n.frames.length;if(!e)throw new Error("no frames");let t=Math.round(et/n.fps),i=t*e,s=n.frames.flatMap((p,u)=>p.key?[u+1]:[]),r=n.frames.map((p,u)=>(p.at??u)-u),o=Math.max(0,-r.reduce((p,u)=>Math.min(p,u),0)),l=r.some(p=>p!==0),a=w("ftyp",K.encode("isom"),x(512),K.encode("isomiso2avc1mp41")),d=p=>{let u=w("avc1",x(0),F(0,1),x(0,0,0,0),F(n.width,n.height),x(4718592,4718592,0),F(1),new Uint8Array(32),F(24,65535),w("avcC",n.avcc),...n.colour?[w("colr",K.encode("nclx"),F(...n.colour),[0])]:[]),m=w("stbl",w("stsd",x(0,1),u),w("stts",x(0,1,e,t)),...l?[w("ctts",x(0,e),r.flatMap(_=>x(1,(_+o)*t)))]:[],w("stss",x(0,s.length,...s)),w("stsc",x(0,1,1,e,1)),w("stsz",x(0,0,e),n.frames.flatMap(_=>x(_.data.length))),w("stco",x(0,1,p))),f=w("minf",w("vmhd",x(1,0,0)),w("dinf",w("dref",x(0,1),w("url ",x(1)))),m),b=w("mdia",w("mdhd",x(0,0,0,et,i),F(21956,0)),w("hdlr",x(0,0),K.encode("vide"),x(0,0,0),[0]),f),k=w("trak",w("tkhd",x(3,0,0,1,0,i,0,0),F(0,0,0,0),Yt,x(n.width*65536,n.height*65536)),...o?[w("edts",w("elst",x(0,1,i,o*t,65536)))]:[],b);return w("moov",w("mvhd",x(0,0,0,et,i,65536),F(256,0),x(0,0),Yt,x(0,0,0,0,0,0,2)),k)},h=a.length+d(0).length+8,c=n.frames.reduce((p,u)=>p+u.data.length,8);return tt([a,d(h),x(c),K.encode("mdat"),...n.frames.map(p=>p.data)])}var ir=Math.PI/180,G=n=>Math.min(1,Math.max(0,n)),I=(n,e,t)=>n.map((i,s)=>i+(e[s]-i)*t);var Xt=.3;var Zt={top:[74,140,214],horizon:[178,208,234]},Qt={top:[148,155,164],horizon:[192,197,203]},en={top:[8,12,26],horizon:[24,32,54]},oi=[244,156,104],tn=[186,190,195],ai=[88,112,70],li=[226,231,238];function nn(n,e){let t=e??{cloud:0,rain:0,snow:0,fog:0},i=n??90,s=G(t.cloud),r=G((i+6)/12),o=1-.32*G(t.rain),l=I(Zt.top,Qt.top,s).map(m=>m*o),a=I(Zt.horizon,Qt.horizon,s).map(m=>m*o),d=G(1-Math.abs(i-1)/7)*(1-s);a=I(a,oi,d*.85),l=I(l,[92,112,168],d*.4);let h=G(t.fog);l=I(l,tn,h),a=I(a,tn,h),l=I(en.top,l,r),a=I(en.horizon,a,r);let p=I(ai,li,G(t.snow*1.25)).map(m=>m*(Xt+(1-Xt)*r)),u=m=>m.map(f=>Math.round(f));return{top:u(l),horizon:u(a),ground:u(p)}}var nt={neon:{night:[[11,17,32],[7,11,20]],day:[[26,44,78],[12,20,36]]},blueprint:{night:[[26,70,130],[10,38,78]],day:[[34,86,150],[14,48,96]]},day:{night:[[214,224,238],[176,190,210]],day:[[242,246,251],[205,216,230]]},realistic:{night:[[24,32,54],[8,12,26]],day:[[178,208,234],[74,140,214]]}};var hr=Math.PI/180;function sn(n,e=.75){let t=[1/0,1/0,1/0],i=[-1/0,-1/0,-1/0],s=(p,u,m)=>{t[0]=Math.min(t[0],p),t[1]=Math.min(t[1],u),t[2]=Math.min(t[2],m),i[0]=Math.max(i[0],p),i[1]=Math.max(i[1],u),i[2]=Math.max(i[2],m)};for(let p of n)for(let u of p.rooms)for(let[m,f]of u)s(m,p.y0,f),s(m,p.y0+p.height,f);let r=t[0]<=i[0],o=r?Math.max(4,e*Math.max(i[0]-t[0],i[2]-t[2])):0,l=t[0]-o,a=i[0]+o,d=t[2]-o,h=i[2]+o,c=r?t[1]:0;for(let p of n)for(let u of p.outdoor)for(let[m,f]of u)s(r?Math.min(a,Math.max(l,m)):m,r?c:p.y0,r?Math.min(h,Math.max(d,f)):f);return t[0]<=i[0]?{min:t,max:i}:null}var on=[{id:"wide",picture:[2560,1440],video:[1920,1080],small:[1280,720]},{id:"square",picture:[2048,2048],video:[1080,1080],small:[720,720]},{id:"tall",picture:[1440,2560],video:[1080,1920],small:[720,1280]}],it=10,H=30,Y=it*H;function hi(n,e=.22){let t=Math.min(1,Math.max(0,n)),i=1/(1-e),s=r=>i*(r-e/Math.PI*Math.sin(Math.PI*r/e))/2;return t<e?s(t):t>1-e?1-s(1-t):s(e)+i*(t-e)}var Me=(n,e,t)=>t+2*Math.PI*hi(n/e),di=Math.PI/180;function an(n,e=14,t=32){let i=1/0,s=-1/0,r=[];for(let h of n)Number.isFinite(h[0]+h[1]+h[2])&&(r.push(h),i=Math.min(i,h[1]),s=Math.max(s,h[1]));if(!r.length)return[];let o=(s-i)/e||1,l=new Map,a=Array.from({length:t},(h,c)=>[Math.cos(2*Math.PI*c/t),Math.sin(2*Math.PI*c/t)]);for(let h of r){let c=Math.min(e-1,Math.floor((h[1]-i)/o));for(let p=0;p<t;p++){let u=h[0]*a[p][0]+h[2]*a[p][1],m=c*t+p,f=l.get(m);(!f||u>f.v)&&l.set(m,{p:h,v:u})}}let d=[];for(let[h,{p:c}]of l){let p=Math.floor(h/t);d.push([c[0],i+p*o,c[2]],[c[0],i+(p+1)*o,c[2]])}return d}function ci(n){let[e,t,i,s]=[1/0,-1/0,1/0,-1/0];for(let[r,,o]of n)e=Math.min(e,r),t=Math.max(t,r),i=Math.min(i,o),s=Math.max(s,o);return[(e+t)/2,(i+s)/2]}var ln=(n,e,t,i,s,r)=>{let o=n[0]-e[0],l=n[1]-e[1],a=n[2]-e[2];return[o*s*t+l*r+a*s*i,o*i-a*t,-o*r*t+l*s-a*r*i]};function rn(n,e,t,i,s){let[r,o]=[Math.sin(i),Math.cos(i)],l=0;for(let a of t){let[d,h]=[Math.sin(a),Math.cos(a)];for(let c of n){let[p,u,m]=ln(c,e,d,h,r,o);l=Math.max(l,p+Math.abs(u)/s.side,p+(m>0?m/s.up:-m/s.down))}}return l}function ui(n,e,t,i,s){let[r,o]=[Math.sin(s),Math.cos(s)],l=[1/0,-1/0,1/0,-1/0];for(let a of i){let[d,h]=[Math.sin(a),Math.cos(a)];for(let c of n){let[p,u,m]=ln(c,e,d,h,r,o),f=Math.max(.1,t-p);l[0]=Math.min(l[0],u/f),l[1]=Math.max(l[1],u/f),l[2]=Math.min(l[2],m/f),l[3]=Math.max(l[3],m/f)}}return l}function hn(n,e){if(!n.length)return{target:[0,1,0],radius:12};let t=e.margin??{x:.05,top:.06,bottom:.09},i=Math.tan(e.fov*di/2),s={side:i*e.aspect*(1-2*t.x),up:i*(1-2*t.top),down:i*(1-2*t.bottom)},r=e.theta!==void 0,o=r?[e.theta]:Array.from({length:48},(u,m)=>m*Math.PI/24),[l,a]=ci(n),d=1/0,h=-1/0;for(let u of n)d=Math.min(d,u[1]),h=Math.max(h,u[1]);let c=[l,(d+h)/2,a],p=rn(n,c,o,e.phi,s);for(let u=0;u<(r?10:6);u++){let[m,f,b,k]=ui(n,c,p,o,e.phi),_=((k+b)/2-(s.up-s.down)/2)*p;if(r){let $=(m+f)/2*p,[M,A,wn,ot]=[Math.sin(e.theta),Math.cos(e.theta),Math.sin(e.phi),Math.cos(e.phi)];c[0]+=A*$-ot*M*_,c[1]+=wn*_,c[2]-=M*$+ot*A*_}else c[1]+=_/Math.max(.3,Math.sin(e.phi));p=rn(n,c,o,e.phi,s)}return{target:c,radius:Math.max(2,p)}}var pi=720,mi=38,J=n=>{let e=pi/Math.min(...n.video);return[Math.round(n.video[0]*e),Math.round(n.video[1]*e)]};function dn(n,e){let t=((215-e)%360+360)%360;return n==="day"?{elevation:48,azimuth:t}:{elevation:-7,azimuth:t}}var Ae=n=>`rgb(${n.map(e=>Math.round(e)).join(",")})`;function fi(n,e,t,i,s,r){let o=h=>{let c=n.createLinearGradient(0,0,0,t);for(let[p,u]of h)c.addColorStop(p,u);return c},l=s.settings.backdrop,{elevation:a}=dn(r,0),d=(h,c)=>h&&/^#[0-9a-f]{3,8}$/i.test(h)?h:c;if(l?.kind==="color")n.fillStyle=d(l.color,"#0b1426");else if(l?.kind==="gradient")n.fillStyle=o([[0,d(l.color,"#0b1426")],[1,d(l.color2,"#03060c")]]);else if(i.base==="realistic"){let h=nn(a,null);n.fillStyle=o([[0,Ae(h.top)],[.62,Ae(h.horizon)],[1,Ae(h.ground)]])}else if(i.bg)n.fillStyle=o([[0,i.bg[0]],[1,i.bg[1]]]);else{let h=nt[i.base]??nt.neon,c=Math.min(1,Math.max(0,(a+4)/16)),p=m=>Ae(h.night[m].map((f,b)=>f+(h.day[m][b]-f)*c));n.fillStyle=p(1),n.fillRect(0,0,e,t),n.save(),n.translate(e*.5,t*.35),n.scale(e*.5*Math.SQRT2,t*.65*Math.SQRT2);let u=n.createRadialGradient(0,0,0,0,0,1);u.addColorStop(0,p(0)),u.addColorStop(.72,p(1)),n.fillStyle=u,n.fillRect(-2,-2,4,4),n.restore();return}n.fillRect(0,0,e,t)}function gi(n,e,t,i){let s=Math.round(Math.min(e,t)*.026),r=Math.round(s*1.15);n.save(),n.textBaseline="alphabetic";let o=(l,a,d,h,c)=>{n.font=`${c} ${h}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,n.textAlign=d,n.shadowColor="rgba(0,0,0,.65)",n.shadowBlur=h*.35,n.lineJoin="round",n.lineWidth=h*.2,n.strokeStyle="rgba(12,18,30,.8)",n.strokeText(l,a,t-r),n.shadowColor="transparent",n.fillStyle="#fff",n.fillText(l,a,t-r)};i.made&&o(i.made,e-r,"right",s,600),i.map&&o(i.map,r,"left",Math.round(s*.8),500),n.restore()}var cn=()=>new Promise(n=>{let e=new MessageChannel;e.port1.onmessage=()=>{e.port1.close(),n()},e.port2.postMessage(null)}),bi=n=>new Promise(e=>setTimeout(e,n)),Ee=class{canvas=document.createElement("canvas");host=document.createElement("div");viewer;ctx=this.canvas.getContext("2d",{alpha:!1});draw;asks;look;scene=null;shape;points=[];held=!1;disposed=!1;credits={made:null,map:null};beforeFrame=null;constructor(e,t,i,s){this.shape=s,this.look=i,this.host.className="share-host",this.canvas.className="share-canvas",this.sizeHost(),e.append(this.canvas,this.host);try{this.viewer=t(this.host)}catch(o){throw this.host.remove(),this.canvas.remove(),o}let r=this.viewer;this.draw=r.render.bind(r),this.asks=r.invalidate.bind(r),r.render=o=>{this.held||this.disposed||(this.beforeFrame?.(),this.paint(o))},this.applyLook()}sizeHost(){let[e,t]=J(this.shape);this.host.style.width=`${e}px`,this.host.style.height=`${t}px`}setLook(e){this.look=e,this.applyLook()}applyLook(){let e=this.viewer;e.setStyle(this.look.style),e.setAccent(this.look.accent),e.setWallMode(this.look.wallMode),e.setWindowSpill(this.look.windowSpill),e.setKeepRoof(!0),e.setHideRoof(this.look.hideRoof)}setPreview(e){if(this.held)return;let[t,i]=J(this.shape),s=Math.min(2,Math.max(.4,e*Math.min(2,window.devicePixelRatio||1)/t));this.size(Math.round(t*s),Math.round(i*s)),this.asks()}size(e,t){(this.canvas.width!==e||this.canvas.height!==t)&&(this.canvas.width=e,this.canvas.height=t),this.viewer.renderer.setPixelRatio((e+.01)/J(this.shape)[0])}setShape(e){this.shape=e,this.sizeHost(),this.viewer.resize()}paint(e){let t=this.viewer;t.sky.t0=t.flowStart=performance.now()-4e3;let i=t.renderer.info.render.frame;if(this.draw(e),t.renderer.info.render.frame===i||!this.scene)return!1;let{width:s,height:r}=this.canvas,o=this.ctx;fi(o,s,r,this.look.style,this.scene.plan,this.scene.light);let l=t.sky.canvas;return!l.hidden&&l.width&&l.height&&o.drawImage(l,0,0,s,r),o.drawImage(t.renderer.domElement,0,0,s,r),gi(o,s,r,this.credits),!0}redraw(){this.asks()}async show(e,t){let i=this.viewer,s=this.scene;return this.scene=e,i.setExplode(e.explode),i.setFloor(e.floorId,!1),i.setSun(dn(e.light,e.plan.settings.north??0)),s?.plan!==e.plan&&i.setBuilding(e.plan),i.setDevices(e.lamps),this.settle(t)}async settle(e){let t=this.viewer,i=performance.now(),s=i,r=0;for(;r<3;){if(e()||this.disposed)return!1;if(t.contextLost)throw new Error("WebGL");if(performance.now()-i>6e4)throw new Error("timeout");if(await bi(12),t.busy()||!t.floors.length){r=0,this.asks();continue}if(s+=100,!this.paint(s))continue;r=t.floors.some(l=>Math.abs(l.y-l.ty)>.001||Math.abs(l.o-l.to)>.001)?0:r+1}return this.points=this.measure(),!0}measure(){let e=this.viewer,t=e.floors.filter(a=>a.to>.5&&(e.floorId===null||a.floor.id===e.floorId)),i=sn(t.map(a=>({y0:a.floor.elevation+a.ty,height:a.floor.height,rooms:a.floor.rooms.map(d=>d.points),outdoor:(a.floor.outdoor??[]).map(d=>d.points)}))),s=new Set,r=[],o=(a,d,h)=>{if(!Number.isFinite(a+d+h))return;i&&(a=Math.min(i.max[0],Math.max(i.min[0],a)),h=Math.min(i.max[2],Math.max(i.min[2],h)),d=Math.max(i.min[1]-1,d));let c=(Math.round(a*5)+4e3)*64e6+(Math.round(d*5)+4e3)*8e3+Math.round(h*5)+4e3;s.has(c)||(s.add(c),r.push([a,d,h]))},l=a=>{if(!a.visible)return;let d=a.isMesh?a.geometry?.getAttribute("position"):void 0;if(d){let h=a.matrixWorld.elements,c=a.geometry.drawRange,p=a.geometry.index,u=Math.min(p?p.count:d.count,c?c.start+c.count:1/0),m=a.isInstancedMesh?Math.min(a.count??0,400):1;for(let f=0;f<m;f++){let b=a.isInstancedMesh?Array.prototype.slice.call(a.instanceMatrix.array,f*16,f*16+16):null;for(let k=c?.start??0;k<u;k++){let _=p?p.getX(k):k,[$,M,A]=[d.getX(_),d.getY(_),d.getZ(_)];b&&([$,M,A]=[b[0]*$+b[4]*M+b[8]*A+b[12],b[1]*$+b[5]*M+b[9]*A+b[13],b[2]*$+b[6]*M+b[10]*A+b[14]]),o(h[0]*$+h[4]*M+h[8]*A+h[12],h[1]*$+h[5]*M+h[9]*A+h[13],h[2]*$+h[6]*M+h[10]*A+h[14])}}}for(let h of a.children)l(h)};for(let a of t)a.group.updateMatrixWorld(!0),l(a.group);return e.roof?.group.visible&&(e.roof.group.updateMatrixWorld(!0),l(e.roof.group)),an(r)}get aspect(){let[e,t]=J(this.shape);return e/t}get theta(){return this.viewer.controls.view.theta}get phi(){return this.viewer.controls.view.phi}fit(e,t){return hn(this.points,{aspect:this.aspect,fov:mi,phi:e,theta:t})}place(e,t,i,s=1){let r=this.viewer.controls;r.flight=null,r.velocity={theta:0,phi:0},r.minRadius=e.radius/s,r.maxRadius=e.radius*Math.min(s,1.6),r.view.target.set(...e.target),Object.assign(r.view,{radius:e.radius,theta:t,phi:i}),this.asks()}capped([e,t]){let i=this.viewer.renderer.getContext(),s=i.getParameter(i.MAX_VIEWPORT_DIMS),r=Math.min(i.getParameter(i.MAX_RENDERBUFFER_SIZE),s[0],s[1]),o=Math.min(1,r/Math.max(e,t));return[Math.floor(e*o/2)*2,Math.floor(t*o/2)*2]}async film(e,t){let i=this.viewer,s=i.controls.view,r={size:[this.canvas.width,this.canvas.height],target:[s.target.x,s.target.y,s.target.z],radius:s.radius,theta:s.theta,phi:s.phi},o=performance.now();this.held=!0,i.invalidate=()=>{};try{return this.size(...this.capped(e)),await t((l,a,d)=>{if(this.disposed||i.contextLost)throw new Error("WebGL");return a&&(s.target.set(...a.target),s.radius=a.radius),l!==void 0&&(s.theta=l),d!==void 0&&(s.phi=d),o+=1e3/30,this.paint(o),this.canvas})}finally{this.held=!1,this.disposed||(delete i.invalidate,this.size(...r.size),s.target.set(...r.target),Object.assign(s,{radius:r.radius,theta:r.theta,phi:r.phi}),this.asks())}}dispose(){this.disposed||(this.disposed=!0,this.viewer.dispose(),this.host.remove(),this.canvas.remove(),this.canvas.width=this.canvas.height=0)}};var z=class extends Error{},ae=n=>{if(n.cancelled)throw new z},st=(n,e)=>new File([n],$e(e),{type:Je(e),lastModified:0}),un=(n,e,t)=>new Promise((i,s)=>n.toBlob(r=>r?i(r):s(new Error(e)),e,t));function pn(n,e){return n.film(e,async t=>(t(),st(await un(t(),"image/png"),"png")))}async function mn(n,e,t,i,s){let r=new Error("video");for(let o of e){ae(s);try{let l=o.kind==="encoder"?await wi(n,o,t,i,s):await ki(n,o,t,i,s);if(l.size>0)return l}catch(l){if(l instanceof z)throw l;console.warn("Home 3D: video",o,l),r=l}}throw r}function fn(n,e,t,i,s,r,o){let l=n.fit(i);return n.film(e,async a=>{for(let d=0;d<3;d++)a(t,l,i);for(let d=0;d<Y;d++)ae(s),await o(a(Me(d,Y,t)),d),s.progress((d+1)/Y*r),await cn()})}var yi={bt709:1,bt470bg:5,smpte170m:6},vi={bt709:1,smpte170m:6,"iec61966-2-1":13},xi={rgb:0,bt709:1,bt470bg:5,smpte170m:6},Te=20;async function wi(n,e,t,i,s){let[r,o]=e.size,l=1e6/H,a=[],d=null,h=null,c=null,p=new VideoEncoder({output:(u,m)=>{let f=m?.decoderConfig;if(f?.description){let _=f.description;d=ArrayBuffer.isView(_)?new Uint8Array(_.buffer,_.byteOffset,_.byteLength).slice():new Uint8Array(_).slice();let $=f.colorSpace,M=[yi[$?.primaries??""],vi[$?.transfer??""],xi[$?.matrix??""]];M.every(A=>A!==void 0)&&(h=M)}let b=Math.round(u.timestamp/l)-Te;if(b<0)return;let k=new Uint8Array(u.byteLength);u.copyTo(k),a.push({data:k,key:u.type==="key",at:b})},error:u=>c=u});try{p.configure({codec:e.codec,width:r,height:o,bitrate:e.bitrate,framerate:H,latencyMode:"quality",avc:{format:"avc"}});let u=async(f,b)=>{for(;p.encodeQueueSize>3&&!c&&!s.cancelled;)await new Promise($=>setTimeout($,4));if(c)throw c;let k=f.width===r&&f.height===o?f:_i(f,r,o),_=new VideoFrame(k,{timestamp:Math.round((b+Te)*l),duration:Math.round(l)});p.encode(_,{keyFrame:b===-Te||b>=0&&b%(2*H)===0}),_.close()};if(await fn(n,e.size,t,i,s,.97,async(f,b)=>{if(b===0)for(let k=-Te;k<0;k++)await u(f,k);await u(f,b)}),await p.flush(),c)throw c;if(ae(s),!d||a.length!==Y)throw new Error(`${a.length}/${Y}`);let m=Jt({width:r,height:o,fps:H,avcc:d,frames:a,colour:h});return s.progress(1),st(new Blob([m],{type:"video/mp4"}),"mp4")}finally{p.state!=="closed"&&p.close()}}function _i(n,e,t){let i=document.createElement("canvas");return i.width=e,i.height=t,i.getContext("2d").drawImage(n,0,0,e,t),i}async function ki(n,e,t,i,s){let r=[];await fn(n,e.size,t,i,s,.6,async o=>{r.push(await un(o,"image/jpeg",.93))});for(let o=0;o<3;o++){let l=await $i(r,e,s);if(l)return st(new Blob([l],{type:Je(Xe(e.mime))}),Xe(e.mime))}throw new Error("hidden")}async function $i(n,e,t){for(;document.hidden;)ae(t),await new Promise(u=>setTimeout(u,250));let i=document.createElement("canvas");[i.width,i.height]=e.size;let s=i.getContext("2d",{alpha:!1}),r=new Map,o=u=>{u<n.length&&!r.has(u)&&r.set(u,createImageBitmap(n[u]))};for(let u=0;u<12;u++)o(u);s.drawImage(await r.get(0),0,0,i.width,i.height),await Promise.all(r.values());let l=i.captureStream(H),a=new MediaRecorder(l,{mimeType:e.mime,videoBitsPerSecond:e.bitrate}),d=[],h=!1,c=()=>h||=document.hidden;document.addEventListener("visibilitychange",c);let p=new Promise((u,m)=>{a.ondataavailable=f=>f.data.size&&d.push(f.data),a.onstop=()=>u(),a.onerror=f=>m(f.error??new Error("MediaRecorder"))});p.catch(()=>{});try{a.start();let u=performance.now();for(let m=0;m<n.length;m++){if(ae(t),h)return null;let f=u+m*1e3/H-performance.now();f>0&&await new Promise(k=>setTimeout(k,f)),o(m+12);let b=await r.get(m);s.drawImage(b,0,0,i.width,i.height),b.close(),t.progress(.6+.4*(m+1)/n.length)}return await new Promise(m=>setTimeout(m,1e3/H)),a.stop(),await p,h?null:new Blob(d)}finally{document.removeEventListener("visibilitychange",c),a.state!=="inactive"&&a.stop();for(let u of l.getTracks())u.stop()}}var Pe=n=>String(n).padStart(2,"0");function Si(n){return`${Pe(n.getHours())}:${Pe(n.getMinutes())}`}function Mi(n,e,t){return e<=t?n>=e&&n<=t:n>=e||n<=t}function Ai(n,e,t){return e<=t?n>=e&&n<t:n>=e||n<t}function Ei(n){return!!n.from==!!n.to&&!!n.start==!!n.end}function Ti(n,e){if(!Ei(n))return!1;let t=Si(e),s=!!n.start&&!!n.end&&n.start>n.end&&t<n.end?new Date(e.getFullYear(),e.getMonth(),e.getDate()-1):e,r=`${Pe(s.getMonth()+1)}-${Pe(s.getDate())}`;return n.from&&n.to&&!Mi(r,n.from,n.to)?!1:!n.start||!n.end||Ai(t,n.start,n.end)}function Pi(n){let e=n?.entity;return!!n?.when&&!!e&&e!=="none"}function Ri(n,e,t){let i=n.show_when;if(!i)return!1;let s=i.entity;if(!Pi(i)&&s&&s!=="none"&&(e[s]?.state??"unavailable")==="unavailable")return!0;let r=i.intervals??[];return!!r.length&&!r.some(o=>Ti(o,t))}function gn(n,e,t){return n.floors.flatMap(i=>i.furniture.filter(s=>Ri(s,e,t)).map(s=>s.id))}var S=(n,e)=>{let t={};for(let i of e)n[i]!==void 0&&(t[i]=n[i]);return t},Ci=["id","points","floor_material","floor_color","wall_heights","wall_slopes","ceiling_height","wall_thickness","wall_colors","wall_color","wall_splits","facades"],Li=["id","room_id","edge","offset","wall","width","type","sill","height","hinge","leaves","swing","style","shape","shape_low","sidelight_hinge","sidelight_width","sidelight_width2","blind_side","shut","open_angle","well","well_rim","sill_board"],Ii=["id","type","x","z","rotation","w","d","h","variant","colors","materials","stair_open","stair_turn","stair_landing","stair_top","awning_pitch","awning_valance","bin_kind","bin_color","bin_lid","valve_position","valve_open","mount_y","mirror","uncut","tilt","rise","upright","scale"],Hi=["id","type","points","height","outline","offset","slope","slope_dir","open","bracing","cut","pool_shape","above","depth","rim"],Fi=["id","face","u","v","rows","cols","portrait","tilt","flip","layout","align","skip","look","module_w","module_h","rotation","base"],zi=["id","face","u","v","w","h","float"],Oi=["id","x0","z0","x1","z1","shape","axis","eave_a","eave_b","pitch_a","pitch_b","pitch_upper","base","overhang","flip","points","dormer","open","end_u0","end_u1","rotation","pivot","material","color"],Di=["id","a","b","thickness","height","color"],Ui=["wall_exterior","wall_interior","grid","facade_color","terrain","sky","sun_shadow","sun_patches"],Bi=/key_safe|home_safe|siren|alarm_keypad|alarm_panel|alarmhub|careline|motion_|presence_sensor|(door|window|contact)_sensor/;function Ni(n,e){if(e.hidden.has(n.id)||n.type==="parking"||n.type==="neon_sign"||n.look_of||n.show_when?.entity&&n.show_when.entity!=="none"||Bi.test(n.type))return!1;let t=e.kind(n.type);return!t.vehicle&&!t.camera&&(e.ownModels||!t.ownModel)}function bn(n,e){let t=new Set(gn(n,{},e.now??new Date)),i=n.floors.map(a=>{let d=a.furniture.filter(h=>!t.has(h.id)&&Ni(h,e)).map(h=>({...S(h,Ii),...h.gangs?{gangs:h.gangs.map(()=>({entity:null}))}:{},...h.rack?{rack:{slots:h.rack.slots.map(c=>S(c,["id","type","u","col","face","on"]))}}:{}}));return{...S(a,["id","elevation","height","cut_height"]),name:"",rooms:a.rooms.map(h=>({...S(h,Ci),name:"",area_id:null})),openings:a.openings.map(h=>({...S(h,Li),cover:"none",contact:"none",contact2:null,tilt:"none"})),furniture:d,placements:[],background:null,outdoor:(a.outdoor??[]).map(h=>S(h,Hi)),walls:(a.walls??[]).map(h=>S(h,Di)),ha_floor:null}}),s=n.settings.roof,r=n.settings.surroundings,o=e.map&&r?r:null,l=n.settings.backdrop?.kind==="color"||n.settings.backdrop?.kind==="gradient"?S(n.settings.backdrop,["kind","color","color2"]):null;return{version:n.version,floors:i,settings:{...S(n.settings,Ui),backdrop:l,north:o?n.settings.north:0,roof:{...S(s,["type","pitch","overhang","ridge","material","color"]),sections:(s.sections??[]).map(a=>S(a,Oi)),solar:(s.solar??[]).map(a=>S(a,Fi)),windows:(s.windows??[]).map(a=>S(a,zi))},...o?{surroundings:{...S(o,["radius","x","z","own","hide","show","flat","roofs","buildings","ways","areas","trees"]),on:!0,lat:0,lon:0,at:0},surroundings_y:n.settings.surroundings_y}:{}},energy:{meter:null,grid:null,grid_invert:!1,solar:null,battery:null,battery_invert:!1,battery_soc:null,consumption:null,tariff:null},presence:[],recipes:n.recipes}}var yn=n=>{let e=n.settings.surroundings;return!!e&&!!(e.buildings.length||e.ways.length||e.areas.length)},vn=(n,e)=>n.floors.some(t=>t.furniture.some(i=>e(i.type).ownModel)),Vi=["floorId","x","z","y","lamp","rotation","mirror","colors","materials","roll","upright","rise","size","base","top","furnitureId","pack","lightY","variant"];function xn(n,e,t){return{...S(n,Vi),id:`lamp:${e}`,roomId:null,icon:"",name:"",text:"",active:t,unavailable:!1,pickable:!1,fanSpeed:0,glow:t?{color:[1,.8,.55],level:.8}:null}}var Wi=(n,e)=>new Intl.NumberFormat(e,{maximumFractionDigits:1}).format(n/1e6),rt=class extends R{static properties={_phase:{state:!0},_video:{state:!0},_shape:{state:!0},_floor:{state:!0},_light:{state:!0},_made:{state:!0},_map:{state:!0},_models:{state:!0},_apart:{state:!0},_ways:{state:!0},_playing:{state:!0},_free:{state:!0},_progress:{state:!0},_msg:{state:!0},_file:{state:!0}};options;stage=null;job=null;showing=0;theta=-.6;phi=1;turnFrame=0;turnFrom=0;turnFraming=null;pressed=!1;placed={radius:0,x:0,y:0,z:0};resizer=null;backRelease=null;plans=new Map;constructor(){super(),this._phase="loading",this._video=!1,this._shape="wide",this._floor="all",this._light="day",this._made=!0,this._map=!1,this._models=!1,this._apart=!1,this._ways=null,this._playing=!1,this._free=!1,this._progress=0,this._msg=null,this._file=null}t(e,t){return this.options.t(e,t)}get shape(){return on.find(e=>e.id===this._shape)}get floors(){return this.options.building.floors.filter(e=>e.rooms.some(t=>t.points.length>=3)).sort((e,t)=>e.elevation-t.elevation)}connectedCallback(){super.connectedCallback();let e=this.options;e.floorId&&this.floors.length>1&&this.floors.some(i=>i.id===e.floorId)&&(this._floor=e.floorId),this._apart=e.explode,this._light=e.look.style.base==="day"||e.look.style.base==="realistic"?"day":"evening",matchMedia("(orientation: portrait) and (max-width: 700px)").matches&&(this._shape="tall"),e.view&&(this.theta=e.view.theta,this.phi=Math.min(1.25,Math.max(.6,e.view.phi))),window.addEventListener("pointerup",this.onRelease,!0),window.addEventListener("pointercancel",this.onRelease,!0),e.rest(!0);let t=globalThis.__fp3dNavOpen;this.backRelease=t?.(()=>(this.backRelease=null,this.close()),"share:dialog")??null}disconnectedCallback(){super.disconnectedCallback(),this.job&&(this.job.cancelled=!0),this.showing++,cancelAnimationFrame(this.turnFrame),window.removeEventListener("pointerup",this.onRelease,!0),window.removeEventListener("pointercancel",this.onRelease,!0),this.resizer?.disconnect(),this.stage?.dispose(),this.stage=null,this.dropFile(),this.backRelease?.(),this.backRelease=null,this.options.rest(!1)}firstUpdated(){this.start()}async start(){let e=this.options,t=this.renderRoot.querySelector(".sh-view");try{let i=new Ee(t,e.create,e.look,this.shape);this.stage=i,i.viewer.setDescription(this.t("share_preview")),i.beforeFrame=()=>this.follow(),this.resizer=new ResizeObserver(()=>this.layout()),this.resizer.observe(t),this.layout(),i.host.addEventListener("pointerdown",this.onPress,!0),i.host.addEventListener("keydown",this.onTurnKey)}catch(i){this.fail(i);return}this.findWays(),await this.show(),this.stage&&(await e.dress(this.stage.viewer).catch(()=>{}),this.stage?.redraw())}async findWays(){let e=this.shape,t=await(this.options.ways??qt)(e,!!this.stage?.viewer.low).catch(()=>[]);e===this.shape&&(this._ways=t,!t.length&&this._video&&this.setVideo(!1))}plan(){let e=`${this._map}|${this._models}`,t=this.plans.get(e);return t||this.plans.set(e,t=bn(this.options.building,{map:this._map,ownModels:this._models,hidden:this.options.hidden,kind:this.options.kind})),t}async show(){let e=this.stage;if(!e)return;let t=++this.showing;this._phase="loading",this.stopTurn();let i=this.plan();this.credit();try{let s=this._light==="evening";if(!await e.show({plan:i,lamps:this.options.lamps(i).map((o,l)=>xn(o,l,s)),floorId:this._floor==="all"?null:this._floor,explode:this._apart,light:this._light},()=>t!==this.showing))return;this._phase="ready",this.aim(),this._video&&this._playing&&this.startTurn()}catch(s){t===this.showing&&this.fail(s)}}fail(e){console.error("Home 3D: share",e),this.stopTurn(),this._phase="failed";let t=/WebGL/i.test(String(e))?this.t("error_webgl"):this.t("share_failed",{error:String(e?.message??e)});this._msg={text:t,ok:!1}}credit(){this.stage&&(this.stage.credits={made:this._made?this.t("share_made_with"):null,map:this._map?this.options.mapCredit:null},this.stage.redraw())}layout(){let e=this.stage,t=this.renderRoot.querySelector(".sh-view");!e||!t?.clientWidth||(e.host.style.transform=`scale(${t.clientWidth/J(this.shape)[0]})`,e.setPreview(t.clientWidth))}aim(){let e=this.stage;if(!e)return;this._free=!1,this.turnFraming=this._video?e.fit(this.phi):null;let t=this.turnFraming??e.fit(this.phi,this.theta);e.place(t,this.theta,this.phi,this._video?1:5),this.keepPlace()}keepPlace(){let e=this.stage.viewer.controls.view;this.placed={radius:e.radius,x:e.target.x,y:e.target.y,z:e.target.z}}follow(){let e=this.stage;if(!e||this._phase!=="ready"||this._video)return;let t=e.viewer.controls.view,i=this.placed;if(!this._free&&(Math.abs(t.radius-i.radius)>.001||Math.hypot(t.target.x-i.x,t.target.y-i.y,t.target.z-i.z)>.001)&&(this._free=!0),this.theta===t.theta&&this.phi===t.phi||(this.theta=t.theta,this.phi=t.phi,this._free))return;let s=e.fit(this.phi,this.theta);t.target.set(...s.target),t.radius=s.radius,this.keepPlace()}startTurn(){cancelAnimationFrame(this.turnFrame),this.turnFrom=performance.now();let e=t=>{this.turnFrame=requestAnimationFrame(e);let i=this.stage;if(!i||!this.turnFraming||this.pressed||this._phase!=="ready")return;let s=Math.max(0,t-this.turnFrom)/(it*1e3)%1;i.place(this.turnFraming,Me(s,1,this.theta),this.phi)};this.turnFrame=requestAnimationFrame(e)}stopTurn(){cancelAnimationFrame(this.turnFrame),this.turnFrame=0}onPress=()=>{this.pressed=!0};onRelease=()=>{this.pressed&&(this.pressed=!1,this.takeAngle())};takeAngle(){let e=this.stage;!e||!this._video||this._phase!=="ready"||(this.theta=e.theta,this.phi=e.phi,this.aim(),this._playing&&this.startTurn())}onTurnKey=e=>{!/^Arrow/.test(e.key)||!this._video||(this._playing&&this.setPlaying(!1),requestAnimationFrame(()=>this.takeAngle()))};setPlaying(e){this._playing=e,e?this.startTurn():(this.stopTurn(),this.stage&&(this.theta=this.stage.theta))}setVideo(e){e!==this._video&&(this._video=e,this._msg=null,this._playing=e&&!matchMedia("(prefers-reduced-motion: reduce)").matches,e||(this.stopTurn(),this.stage&&(this.theta=this.stage.theta)),this._phase==="ready"&&(this.aim(),this._playing&&this.startTurn()))}async setShape(e){e!==this._shape&&(this._shape=e,this._msg=null,await this.updateComplete,this.stage?.setShape(this.shape),this.layout(),this.findWays(),this._phase==="ready"&&(this.aim(),this._video&&this._playing&&this.startTurn()))}choose(e){e(),this._msg=null,this.show()}dropFile(){let e=this._file;this._file=null,e&&URL.revokeObjectURL(e.url)}async make(){let e=this.stage;if(!e||this._phase!=="ready")return null;let t={cancelled:!1,progress:i=>this._progress=i};this.job=t,this._msg=null,this._progress=0,this.stopTurn(),this._phase="making";try{let i=this._video?await mn(e,this._ways??[],this.theta,this.phi,t):await pn(e,this.shape.picture);return t.cancelled?null:(this._phase="ready",i)}catch(i){return this.isConnected&&(this._phase="ready",i instanceof z||(console.error("Home 3D: share",i),this._msg={text:this.t(this._video?"share_video_failed":"share_failed",{error:String(i?.message??i)}),ok:!1})),null}finally{this.job=null,this.isConnected&&this._video&&this._playing&&this._phase==="ready"&&!this._file&&this.startTurn()}}present(e){this.dropFile(),this.stopTurn(),this._file={file:e,url:URL.createObjectURL(e)},this._phase="done"}again(){this.dropFile(),this._msg=null,this._phase="ready",this._video&&this._playing&&this.startTurn()}async makeAndPresent(){let e=await this.make();e&&this.present(e)}async send(e){try{let t=await jt(e);t==="done"?this._msg={text:this.t("share_sent"),ok:!0}:t==="late"&&(this._phase!=="done"&&this.present(e),this._msg={text:this.t("share_tap_again"),ok:!0})}catch(t){this._phase!=="done"&&this.present(e),this._msg={text:this.t("share_failed",{error:String(t?.message??t)}),ok:!1}}}save(e){Gt(e),this._msg={text:this.t(Se()?"share_saved_app":"share_saved"),ok:!0}}async sharePicture(){let e=await this.make();e&&await this.send(e)}async savePicture(){let e=await this.make();e&&(Se()&&this.present(e),this.save(e))}async copy(e){try{let t=e?Promise.resolve(e):this.make().then(i=>i??Promise.reject(new z));await Kt(t),this._msg={text:this.t("share_copied"),ok:!0}}catch(t){!(t instanceof z)&&this.isConnected&&!this._msg&&(this._msg={text:this.t("share_copy_failed"),ok:!1})}}cancelJob(){this.job&&(this.job.cancelled=!0)}close=()=>this.remove();onKey=e=>{e.stopPropagation(),e.key==="Escape"&&(this.job?this.cancelJob():this.close())};seg(e,t,i,s){return y`<div class="sh-field">
      <span class="sh-label">${e}</span>
      <div class="fp3d-seg" role="group" aria-label=${e}>
        ${i.map(([r,o,l])=>y`<button type="button" aria-pressed=${String(r===t)} ?disabled=${!!l} @click=${()=>s(r)}>${o}</button>`)}
      </div>
    </div>`}check(e,t,i,s,r=!1){return y`<label class="sh-check"
      ><input type="checkbox" .checked=${t} @change=${o=>i(o.target.checked)} /><span
        >${e}${s?y`<small class=${r?"warn":""}>${s}</small>`:g}</span
      ></label
    >`}renderChoices(){let e=this.options,t=e.building,i=!!this._ways&&!this._ways.length,s=this.floors,r=this._phase==="making";return y`<div class="sh-choices" ?inert=${r}>
      ${this.seg(this.t("share_as"),this._video?"video":"picture",[["picture",this.t("share_picture")],["video",this.t("share_video"),i]],o=>this.setVideo(o==="video"))}
      ${i?y`<p class="fp3d-sub">${this.t("share_no_video")}</p>`:g}
      ${this.seg(this.t("share_shape"),this._shape,[["wide",this.t("export_landscape")],["square",this.t("share_square")],["tall",this.t("export_portrait")]],o=>{this.setShape(o)})}
      ${s.length>1?y`<label class="fp3d-field sh-floor"
            >${this.t("share_shows")}
            <select @change=${o=>this.choose(()=>this._floor=o.target.value)}>
              <option value="all" ?selected=${this._floor==="all"}>${this.t("all_floors")}</option>
              ${s.map(o=>y`<option value=${o.id} ?selected=${this._floor===o.id}>${o.name}</option>`)}
            </select></label
          >`:g}
      ${this.seg(this.t("share_light"),this._light,[["day",this.t("style_day")],["evening",this.t("share_evening")]],o=>this.choose(()=>this._light=o))}
      <div class="sh-checks">
        ${s.length>1&&this._floor==="all"?this.check(this.t("share_apart"),this._apart,o=>this.choose(()=>this._apart=o)):g}
        ${this.check(this.t("share_line"),this._made,o=>(this._made=o,this.credit()))}
        ${vn(t,e.kind)?this.check(this.t("share_models"),this._models,o=>this.choose(()=>this._models=o),this.t("share_models_hint")):g}
        ${yn(t)?this.check(this.t("share_map"),this._map,o=>this.choose(()=>this._map=o),this.t("share_map_hint"),!0):g}
      </div>
      <p class="fp3d-sub sh-private">${this.t("share_private")}</p>
    </div>`}renderActions(){let e=this._file?.file,t=this._phase==="ready";if(this._phase==="making")return y`<div class="sh-making">
        ${this._video?y`<progress max="1" .value=${this._progress} aria-label=${this.t("share_making")}></progress><span aria-hidden="true">${Math.round(this._progress*100)} %</span>
              <button class="fp3d-btn" @click=${()=>this.cancelJob()}>${this.t("cancel")}</button>`:y`<span>${this.t("share_making")}</span>`}
      </div>`;if(e){let s=Ze(e),r=e.type==="image/png";return y`${s?y`<button class="fp3d-btn fp3d-primary" @click=${()=>{this.send(e)}}>${oe("share")} ${this.t("share_send")}</button>`:g}
        <button class="fp3d-btn ${s?"":"fp3d-primary"}" @click=${()=>this.save(e)}>${this.t("share_download")}</button>
        ${r&&Qe()?y`<button class="fp3d-btn" @click=${()=>{this.copy(e)}}>${this.t("share_copy")}</button>`:g}
        <button class="fp3d-btn" @click=${()=>this.again()}>${this.t("share_change")}</button>`}if(this._video)return y`<button class="fp3d-btn fp3d-primary" ?disabled=${!t||!this._ways?.length} @click=${()=>{this.makeAndPresent()}}>${this.t("share_make_video")}</button>`;let i=Ze(new File([new Uint8Array(1)],$e("png"),{type:"image/png"}));return y`${i?y`<button class="fp3d-btn fp3d-primary" ?disabled=${!t} @click=${()=>{this.sharePicture()}}>${oe("share")} ${this.t("share_send")}</button>`:g}
      <button class="fp3d-btn ${i?"":"fp3d-primary"}" ?disabled=${!t} @click=${()=>{this.savePicture()}}>${this.t("share_download")}</button>
      ${Qe()?y`<button class="fp3d-btn" ?disabled=${!t} @click=${()=>{this.copy()}}>${this.t("share_copy")}</button>`:g}`}render(){let[e,t]=this.shape.picture,i=this._file,s=document.documentElement.lang||"en",r=Se();return y`<div class="sh-backdrop" @click=${o=>Wt(o)&&!this.job&&this.close()} @keydown=${this.onKey}>
      <div class="sh" role="dialog" aria-modal="true" aria-label=${this.t("share_title")} ${Ht()}>
        <header class="sh-head">
          <h2>${this.t("share_title")}</h2>
          <button class="sh-close" aria-label=${this.t("close")} title=${this.t("close")} @click=${this.close}>${oe("x")}</button>
        </header>
        <div class="sh-body">
          <div class="sh-left">
            <div class="sh-view ${this._phase}" style="--r:${e/t};aspect-ratio:${e}/${t}">
              ${i?i.file.type==="image/png"?y`<img class="sh-file" src=${i.url} alt=${this.t("share_preview")} />`:y`<video class="sh-file" src=${i.url} controls loop autoplay muted playsinline aria-label=${this.t("share_preview")}></video>`:g}
              ${this._phase==="loading"?y`<span class="sh-wait" role="status">${this.t("loading")}</span>`:g}
              ${this._phase==="ready"&&this._video?y`<button class="sh-over" @click=${()=>this.setPlaying(!this._playing)}>${this.t(this._playing?"tt_pause":"tt_play")}</button>`:g}
              ${this._phase==="ready"&&!this._video&&this._free?y`<button class="sh-over" @click=${()=>this.aim()}>${oe("expand")} ${this.t("fit")}</button>`:g}
            </div>
            <p class="fp3d-sub sh-hint">
              ${i?`${i.file.type==="image/png"?this.t("share_picture"):`${this.t("share_video")} (${/mp4/.test(i.file.type)?"MP4":"WebM"})`}, ${Wi(i.file.size,s)} MB`:this.t(this._video?"share_turn_video":"share_turn_picture")}
            </p>
          </div>
          <div class="sh-right">
            ${i?r?y`<p class="fp3d-sub">${this.t(i.file.type==="image/png"?"share_app_picture":"share_app_video")}</p>`:g:this.renderChoices()}
            <div class="sh-actions">${this.renderActions()}</div>
            <p class="sh-msg ${this._msg?this._msg.ok?"ok":"bad":""}" role="status">${this._msg?.text??""}</p>
          </div>
        </div>
      </div>
    </div>`}static styles=[_e,ke,P`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .sh-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .sh {
        width: min(1040px, 100%);
        max-height: 100%;
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        box-sizing: border-box;
      }
      .sh-head {
        position: sticky;
        top: 0;
        z-index: 3;
        display: flex;
        align-items: center;
        padding: 8px 8px 8px 18px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      .sh-close {
        margin-left: auto;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        font-size: 18px;
        border: 0;
        border-radius: 10px;
        background: none;
        color: var(--fp3d-muted);
        cursor: pointer;
      }
      .sh-close:hover {
        color: var(--fp3d-text);
      }
      .sh-body {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 316px;
        gap: 20px;
        padding: 16px 18px 18px;
      }
      .sh-left {
        display: grid;
        align-content: start;
        justify-items: center;
        gap: 8px;
      }
      /* the picture's own shape, as large as the dialog has room for */
      .sh-view {
        position: relative;
        width: min(100%, calc(min(66vh, 600px) * var(--r)));
        overflow: hidden;
        border-radius: 8px;
        background: #0b1120;
        box-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
        touch-action: none;
      }
      .share-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
      .sh-view.loading .share-canvas {
        opacity: 0.35;
      }
      /* the 3D view that is filmed: unseen over the picture, it takes the fingers */
      .share-host {
        position: absolute;
        left: 0;
        top: 0;
        transform-origin: 0 0;
        opacity: 0;
        overflow: hidden;
        cursor: grab;
      }
      .share-host:active {
        cursor: grabbing;
      }
      .share-host .fp3d-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
      .share-host .fp3d-labels {
        visibility: hidden;
        pointer-events: none;
      }
      .sh-view:not(.ready) .share-host {
        pointer-events: none;
      }
      .sh-view:has(.share-host canvas:focus-visible) {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .sh-file {
        position: absolute;
        inset: 0;
        z-index: 2;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #000;
      }
      .sh-wait {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        color: #fff;
        text-shadow: 0 1px 4px #000;
      }
      .sh-over {
        position: absolute;
        left: 10px;
        top: 10px;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 6px 14px;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        border: 0;
        border-radius: 999px;
        background: rgba(6, 10, 20, 0.72);
        color: #fff;
        cursor: pointer;
      }
      .fp3d-sub {
        margin: 0;
        color: var(--fp3d-muted);
        font-size: 13px;
        line-height: 1.45;
      }
      .sh-hint {
        text-align: center;
      }
      .sh-right,
      .sh-choices {
        display: grid;
        gap: 14px;
        align-content: start;
      }
      .sh-field {
        display: grid;
        gap: 4px;
        justify-items: start;
      }
      .sh-label {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .sh-floor select {
        min-height: 38px;
      }
      .sh-checks {
        display: grid;
        gap: 4px;
      }
      .sh-check {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        padding: 6px 0;
        font-size: 14px;
        cursor: pointer;
      }
      .sh-check input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
      }
      .sh-check small {
        display: block;
        margin-top: 2px;
        font-size: 12.5px;
        line-height: 1.4;
        color: var(--fp3d-muted);
      }
      .sh-check small.warn {
        color: var(--fp3d-text);
      }
      .sh-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .sh-actions .fp3d-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 42px;
        padding: 8px 16px;
      }
      .sh-actions .fp3d-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .sh-making {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 42px;
        font-variant-numeric: tabular-nums;
      }
      progress {
        flex: 1;
        min-width: 0;
        height: 8px;
        accent-color: var(--fp3d-primary);
      }
      .sh-msg {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.4;
      }
      .sh-msg:empty {
        display: none;
      }
      .sh-msg.bad {
        color: var(--fp3d-danger);
      }
      @media (max-width: 760px) {
        .sh-backdrop {
          padding: 0;
          place-items: stretch;
        }
        .sh {
          border: 0;
          border-radius: 0;
          height: 100%;
        }
        .sh-body {
          grid-template-columns: minmax(0, 1fr);
          gap: 14px;
          padding: 12px 14px 0;
        }
        .sh-view {
          width: min(100%, calc(44vh * var(--r)));
        }
        .sh-actions {
          position: sticky;
          bottom: 0;
          z-index: 2;
          margin: 0 -14px;
          padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
          background: var(--fp3d-chrome-solid, #0d1424);
          border-top: 1px solid var(--fp3d-line);
        }
        .sh-actions .fp3d-btn {
          flex: 1 1 auto;
          justify-content: center;
          min-height: 44px;
        }
      }
      @media (max-height: 520px) and (min-width: 560px) {
        .sh-body {
          grid-template-columns: minmax(0, 1fr) minmax(260px, 46%);
        }
      }
    `]};be("fp3d-share-dialog",rt);function qi(n){document.querySelector("fp3d-share-dialog")?.remove();let e=document.createElement("fp3d-share-dialog");e.options=n;let t=Nt(n.from)??Ye();e.toggleAttribute("light",t==="light"),e.toggleAttribute("contrast",t==="contrast");let i=document.fullscreenElement;for(;i?.shadowRoot?.fullscreenElement;)i=i.shadowRoot.fullscreenElement;return(i??document.body).append(e),e}export{qi as openShareDialog};
