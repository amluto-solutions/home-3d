var J=globalThis,Z=J.ShadowRoot&&(J.ShadyCSS===void 0||J.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,me=Symbol(),Ye=new WeakMap,z=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==me)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(Z&&e===void 0){let r=t!==void 0&&t.length===1;r&&(e=Ye.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&Ye.set(t,e))}return e}toString(){return this.cssText}},$=n=>new z(typeof n=="string"?n:n+"",void 0,me),b=(n,...e)=>{let t=n.length===1?n[0]:e.reduce((r,i,o)=>r+(l=>{if(l._$cssResult$===!0)return l.cssText;if(typeof l=="number")return l;throw Error("Value passed to 'css' function must be a 'css' function result: "+l+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+n[o+1],n[0]);return new z(t,n,me)},qe=(n,e)=>{if(Z)n.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let r=document.createElement("style"),i=J.litNonce;i!==void 0&&r.setAttribute("nonce",i),r.textContent=t.cssText,n.appendChild(r)}},he=Z?n=>n:n=>n instanceof CSSStyleSheet?(e=>{let t="";for(let r of e.cssRules)t+=r.cssText;return $(t)})(n):n;var{is:dn,defineProperty:pn,getOwnPropertyDescriptor:mn,getOwnPropertyNames:hn,getOwnPropertySymbols:fn,getPrototypeOf:gn}=Object,Q=globalThis,Ke=Q.trustedTypes,bn=Ke?Ke.emptyScript:"",_n=Q.reactiveElementPolyfillSupport,N=(n,e)=>n,fe={toAttribute(n,e){switch(e){case Boolean:n=n?bn:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,e){let t=n;switch(e){case Boolean:t=n!==null;break;case Number:t=n===null?null:Number(n);break;case Object:case Array:try{t=JSON.parse(n)}catch{t=null}}return t}},Je=(n,e)=>!dn(n,e),Xe={attribute:!0,type:String,converter:fe,reflect:!1,useDefault:!1,hasChanged:Je};Symbol.metadata??=Symbol("metadata"),Q.litPropertyMetadata??=new WeakMap;var P=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=Xe){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let r=Symbol(),i=this.getPropertyDescriptor(e,r,t);i!==void 0&&pn(this.prototype,e,i)}}static getPropertyDescriptor(e,t,r){let{get:i,set:o}=mn(this.prototype,e)??{get(){return this[t]},set(l){this[t]=l}};return{get:i,set(l){let s=i?.call(this);o?.call(this,l),this.requestUpdate(e,s,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Xe}static _$Ei(){if(this.hasOwnProperty(N("elementProperties")))return;let e=gn(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(N("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(N("properties"))){let t=this.properties,r=[...hn(t),...fn(t)];for(let i of r)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[r,i]of t)this.elementProperties.set(r,i)}this._$Eh=new Map;for(let[t,r]of this.elementProperties){let i=this._$Eu(t,r);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let i of r)t.unshift(he(i))}else e!==void 0&&t.push(he(e));return t}static _$Eu(e,t){let r=t.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let r of t.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return qe(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,r){this._$AK(e,r)}_$ET(e,t){let r=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,r);if(i!==void 0&&r.reflect===!0){let o=(r.converter?.toAttribute!==void 0?r.converter:fe).toAttribute(t,r.type);this._$Em=e,o==null?this.removeAttribute(i):this.setAttribute(i,o),this._$Em=null}}_$AK(e,t){let r=this.constructor,i=r._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let o=r.getPropertyOptions(i),l=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:fe;this._$Em=i;let s=l.fromAttribute(t,o.type);this[i]=s??this._$Ej?.get(i)??s,this._$Em=null}}requestUpdate(e,t,r,i=!1,o){if(e!==void 0){let l=this.constructor;if(i===!1&&(o=this[e]),r??=l.getPropertyOptions(e),!((r.hasChanged??Je)(o,t)||r.useDefault&&r.reflect&&o===this._$Ej?.get(e)&&!this.hasAttribute(l._$Eu(e,r))))return;this.C(e,t,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:r,reflect:i,wrapped:o},l){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,l??t??this[e]),o!==!0||l!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,o]of this._$Ep)this[i]=o;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[i,o]of r){let{wrapped:l}=o,s=this[i];l!==!0||this._$AL.has(i)||s===void 0||this.C(i,void 0,o,s)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(t)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};P.elementStyles=[],P.shadowRootOptions={mode:"open"},P[N("elementProperties")]=new Map,P[N("finalized")]=new Map,_n?.({ReactiveElement:P}),(Q.reactiveElementVersions??=[]).push("2.1.2");var be=globalThis,Ze=n=>n,ee=be.trustedTypes,Qe=ee?ee.createPolicy("lit-html",{createHTML:n=>n}):void 0,_e="$lit$",S=`lit$${Math.random().toFixed(9).slice(2)}$`,ye="?"+S,yn=`<${ye}>`,R=document,U=()=>R.createComment(""),W=n=>n===null||typeof n!="object"&&typeof n!="function",xe=Array.isArray,ot=n=>xe(n)||typeof n?.[Symbol.iterator]=="function",ge=`[ 	
\f\r]`,D=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,et=/-->/g,tt=/>/g,E=RegExp(`>|${ge}(?:([^\\s"'>=/]+)(${ge}*=${ge}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),nt=/'/g,rt=/"/g,st=/^(?:script|style|textarea|title)$/i,we=n=>(e,...t)=>({_$litType$:n,strings:e,values:t}),p=we(1),Cr=we(2),Hr=we(3),_=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),it=new WeakMap,A=R.createTreeWalker(R,129);function at(n,e){if(!xe(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return Qe!==void 0?Qe.createHTML(e):e}var lt=(n,e)=>{let t=n.length-1,r=[],i,o=e===2?"<svg>":e===3?"<math>":"",l=D;for(let s=0;s<t;s++){let u=n[s],a,d,m=-1,h=0;for(;h<u.length&&(l.lastIndex=h,d=l.exec(u),d!==null);)h=l.lastIndex,l===D?d[1]==="!--"?l=et:d[1]!==void 0?l=tt:d[2]!==void 0?(st.test(d[2])&&(i=RegExp("</"+d[2],"g")),l=E):d[3]!==void 0&&(l=E):l===E?d[0]===">"?(l=i??D,m=-1):d[1]===void 0?m=-2:(m=l.lastIndex-d[2].length,a=d[1],l=d[3]===void 0?E:d[3]==='"'?rt:nt):l===rt||l===nt?l=E:l===et||l===tt?l=D:(l=E,i=void 0);let y=l===E&&n[s+1].startsWith("/>")?" ":"";o+=l===D?u+yn:m>=0?(r.push(a),u.slice(0,m)+_e+u.slice(m)+S+y):u+S+(m===-2?s:y)}return[at(n,o+(n[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},B=class n{constructor({strings:e,_$litType$:t},r){let i;this.parts=[];let o=0,l=0,s=e.length-1,u=this.parts,[a,d]=lt(e,t);if(this.el=n.createElement(a,r),A.currentNode=this.el.content,t===2||t===3){let m=this.el.content.firstChild;m.replaceWith(...m.childNodes)}for(;(i=A.nextNode())!==null&&u.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let m of i.getAttributeNames())if(m.endsWith(_e)){let h=d[l++],y=i.getAttribute(m).split(S),X=/([.?@])?(.*)/.exec(h);u.push({type:1,index:o,name:X[2],strings:y,ctor:X[1]==="."?ne:X[1]==="?"?re:X[1]==="@"?ie:M}),i.removeAttribute(m)}else m.startsWith(S)&&(u.push({type:6,index:o}),i.removeAttribute(m));if(st.test(i.tagName)){let m=i.textContent.split(S),h=m.length-1;if(h>0){i.textContent=ee?ee.emptyScript:"";for(let y=0;y<h;y++)i.append(m[y],U()),A.nextNode(),u.push({type:2,index:++o});i.append(m[h],U())}}}else if(i.nodeType===8)if(i.data===ye)u.push({type:2,index:o});else{let m=-1;for(;(m=i.data.indexOf(S,m+1))!==-1;)u.push({type:7,index:o}),m+=S.length-1}o++}}static createElement(e,t){let r=R.createElement("template");return r.innerHTML=e,r}};function T(n,e,t=n,r){if(e===_)return e;let i=r!==void 0?t._$Co?.[r]:t._$Cl,o=W(e)?void 0:e._$litDirective$;return i?.constructor!==o&&(i?._$AO?.(!1),o===void 0?i=void 0:(i=new o(n),i._$AT(n,t,r)),r!==void 0?(t._$Co??=[])[r]=i:t._$Cl=i),i!==void 0&&(e=T(n,i._$AS(n,e.values),i,r)),e}var te=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:r}=this._$AD,i=(e?.creationScope??R).importNode(t,!0);A.currentNode=i;let o=A.nextNode(),l=0,s=0,u=r[0];for(;u!==void 0;){if(l===u.index){let a;u.type===2?a=new O(o,o.nextSibling,this,e):u.type===1?a=new u.ctor(o,u.name,u.strings,this,e):u.type===6&&(a=new oe(o,this,e)),this._$AV.push(a),u=r[++s]}l!==u?.index&&(o=A.nextNode(),l++)}return A.currentNode=R,i}p(e){let t=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,t),t+=r.strings.length-2):r._$AI(e[t])),t++}},O=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,r,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=r,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=T(this,e,t),W(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==_&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):ot(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&W(this._$AH)?this._$AA.nextSibling.data=e:this.T(R.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:r}=e,i=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=B.createElement(at(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===i)this._$AH.p(t);else{let o=new te(i,this),l=o.u(this.options);o.p(t),this.T(l),this._$AH=o}}_$AC(e){let t=it.get(e.strings);return t===void 0&&it.set(e.strings,t=new B(e)),t}k(e){xe(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,r,i=0;for(let o of e)i===t.length?t.push(r=new n(this.O(U()),this.O(U()),this,this.options)):r=t[i],r._$AI(o),i++;i<t.length&&(this._$AR(r&&r._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let r=Ze(e).nextSibling;Ze(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},M=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,r,i,o){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=o,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=c}_$AI(e,t=this,r,i){let o=this.strings,l=!1;if(o===void 0)e=T(this,e,t,0),l=!W(e)||e!==this._$AH&&e!==_,l&&(this._$AH=e);else{let s=e,u,a;for(e=o[0],u=0;u<o.length-1;u++)a=T(this,s[r+u],t,u),a===_&&(a=this._$AH[u]),l||=!W(a)||a!==this._$AH[u],a===c?e=c:e!==c&&(e+=(a??"")+o[u+1]),this._$AH[u]=a}l&&!i&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},ne=class extends M{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},re=class extends M{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},ie=class extends M{constructor(e,t,r,i,o){super(e,t,r,i,o),this.type=5}_$AI(e,t=this){if((e=T(this,e,t,0)??c)===_)return;let r=this._$AH,i=e===c&&r!==c||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,o=e!==c&&(r===c||i);i&&this.element.removeEventListener(this.name,this,r),o&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},oe=class{constructor(e,t,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){T(this,e)}},ut={M:_e,P:S,A:ye,C:1,L:lt,R:te,D:ot,V:T,I:O,H:M,N:re,U:ie,B:ne,F:oe},xn=be.litHtmlPolyfillSupport;xn?.(B,O),(be.litHtmlVersions??=[]).push("3.3.3");var ct=(n,e,t)=>{let r=t?.renderBefore??e,i=r._$litPart$;if(i===void 0){let o=t?.renderBefore??null;r._$litPart$=i=new O(e.insertBefore(U(),o),o,void 0,t??{})}return i._$AI(n),i};var ve=globalThis,v=class extends P{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=ct(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return _}};v._$litElement$=!0,v.finalized=!0,ve.litElementHydrateSupport?.({LitElement:v});var wn=ve.litElementPolyfillSupport;wn?.({LitElement:v});(ve.litElementVersions??=[]).push("4.2.2");var{I:Xr}=ut;var se=n=>n.strings===void 0;var vn={},dt=(n,e=vn)=>n._$AH=e;var x={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},I=n=>(...e)=>({_$litDirective$:n,values:e}),L=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,r){this._$Ct=e,this._$AM=t,this._$Ci=r}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var V=(n,e)=>{let t=n._$AN;if(t===void 0)return!1;for(let r of t)r._$AO?.(e,!1),V(r,e);return!0},ae=n=>{let e,t;do{if((e=n._$AM)===void 0)break;t=e._$AN,t.delete(n),n=e}while(t?.size===0)},pt=n=>{for(let e;e=n._$AM;n=e){let t=e._$AN;if(t===void 0)e._$AN=t=new Set;else if(t.has(n))break;t.add(n),Sn(e)}};function kn(n){this._$AN!==void 0?(ae(this),this._$AM=n,pt(this)):this._$AM=n}function Pn(n,e=!1,t=0){let r=this._$AH,i=this._$AN;if(i!==void 0&&i.size!==0)if(e)if(Array.isArray(r))for(let o=t;o<r.length;o++)V(r[o],!1),ae(r[o]);else r!=null&&(V(r,!1),ae(r));else V(this,n)}var Sn=n=>{n.type==x.CHILD&&(n._$AP??=Pn,n._$AQ??=kn)},C=class extends L{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,t,r){super._$AT(e,t,r),pt(this),this.isConnected=e._$AU}_$AO(e,t=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),t&&(V(this,e),ae(this))}setValue(e){if(se(this._$Ct))this._$Ct._$AI(e,this);else{let t=[...this._$Ct._$AH];t[this._$Ci]=e,this._$Ct._$AI(t,this,0)}}disconnected(){}reconnected(){}};var $n=800,ke=class extends C{release=null;close=()=>{};name="";since=0;render(e,t){return c}update(e,[t,r]){return this.close=r,this.name=t,this.open(),c}open(){let e=globalThis.__home3dNavOpen;this.release||!e||Date.now()-this.since<$n||(this.release=e(()=>{this.release=null,this.since=Date.now(),this.close()},`pane:${this.name}`))}disconnected(){let e=this.release;this.release=null,e?.()}reconnected(){this.since=0,this.open()}},mt=I(ke);var En=Symbol.for("home-3d.custom-elements"),ht=Symbol.for("home-3d.build"),An=["home-3d-panel","home-3d-card"],Pe=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",H;function Se(){let n=globalThis;return n[En]??={defined:new Map,watching:!1}}function Rn(){if(H!==void 0)return H;if(Pe==="dev")return H=!0;let n=globalThis,e=n[ht];if(e!==void 0)return H=e===Pe;let t=globalThis.customElements;return Se().defined.size>0||An.some(i=>t?.get(i)||gt(i,void 0))?H=!1:(n[ht]=Pe,H=!0)}function ft(){let n=globalThis.customElements;if(n){for(let[e,t]of Se().defined)if(t.registry!==n&&(t.registry=n,!n.get(e)))try{n.define(e,t.cls)}catch(r){console.warn(`Home 3D: could not define ${e} in the page's element registry`,r)}}}function gt(n,e){if(typeof document>"u")return;let t;try{t=document.createElement(n)}catch{return}if(Object.getPrototypeOf(t)===HTMLElement.prototype||t instanceof HTMLUnknownElement||!(t instanceof HTMLElement))return;let i=t.constructor;return i===e?void 0:i}function le(n,e){if(!Rn())return!1;ft();let t=globalThis.customElements;if(t.get(n))return!1;let r=Se(),i=gt(n,e);if(i){try{t.define(n,i),r.defined.set(n,{cls:i,registry:t})}catch(o){console.warn(`Home 3D: could not define ${n} in the page's element registry`,o)}return!1}return t.define(n,e),r.defined.set(n,{cls:e,registry:t}),r.watching||(r.watching=!0,t.whenDefined("home-assistant").then(ft)),!0}var ui=32*1024*1024,ci=1024*1024;async function $e(n,e){return(await n.callWS({type:"home_3d/items/save",item:e})).item}async function bt(n,e){await n.callWS({type:"home_3d/items/remove",item_id:e})}var Tn='a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';function Mn(n,e,t,r){if(!n.length)return null;let i=n[0],o=n[n.length-1],l=e===null?-1:n.indexOf(e);return l<0?r?null:t?o:i:t&&l===0?o:!t&&l===n.length-1?i:null}function _t(n){return[...n.querySelectorAll(Tn)].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length>0&&!e.closest("[inert]"))}function yt(n){return n.getRootNode().activeElement??null}function Ae(n,e){if(n.key!=="Tab"||n.altKey||n.ctrlKey||n.metaKey)return;let t=_t(e),r=yt(e),i=!!r&&r!==e&&e.contains(r),o=t.length?Mn(t,i?r:null,n.shiftKey,i):e;o&&(n.preventDefault(),o.focus())}function In(n=document){let e=n.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}function On(n){return n.hasAttribute("tabindex")?n:_t(n)[0]??null}var Ee=class extends C{box=null;back=null;onKey=e=>{this.box&&Ae(e,this.box)};constructor(e){if(super(e),e.type!==x.ELEMENT)throw new Error("modalFocus() goes on the dialog element")}render(){return c}update(e){let t=e.element;return t!==this.box&&(this.release(!1),this.box=t,this.back=In(),t.addEventListener("keydown",this.onKey),requestAnimationFrame(()=>{if(this.box!==t||!t.isConnected)return;let r=yt(t);(!r||r===t||!t.contains(r))&&On(t)?.focus()})),c}release(e){this.box?.removeEventListener("keydown",this.onKey);let t=this.back;this.box=null,this.back=null,e&&t?.isConnected&&t.focus()}disconnected(){this.release(!0)}reconnected(){}},xt=I(Ee);var j=["box","cyl","loft","sphere","lathe","rbox","shell","poly"],Ln=["body","fabric","cushion","wood","white","front","metal","dark","glass","plant","pot","accent","paint"],Cn=["main","second","third","details","paint","trim","tyres","tyres_trim","wheels","windows","lights","frame","legs","seat","fabric","cushion","wood","metal","glass","plant","pot","case","panels","valves","grille","buttons","screen","top","base","fronts","handles","shade","carcass"],Re=["floor","surface","wall","ceiling"],Te=["ceiling","downlight","spot","panel","pendant","floor","uplight","table","wall","strip","bollard","garden"];var k={shapes:j,colourRoles:Ln,partNames:Cn,mounts:Re,lights:Te,maxParts:60,maxProfilePoints:12,maxShellPoints:16,maxPolyPoints:24,maxNameLength:80,maxRooms:12,maxTags:12,maxTagLength:30,metres:[.01,10],centre:[-.5,.5],extent:[.001,1],level:[0,1],round:[.01,.5],taper:[.1,1.5],wallY:[0,3],rot:[-360,360]};var Hn={type:"none",pitch:35,overhang:.4},ki={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...Hn}};var Fn=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);var zn=new Set([...Fn,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);var Wn=/^[a-z0-9][a-z0-9_.-]{0,39}$/;function Me(n){return n.normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,34).replace(/_+$/,"")||"item"}function G(n,e){let t=new Set(e),r=Wn.test(n)?n:Me(n);if(!t.has(r))return r;for(let i=2;;i++){let o=`${r.slice(0,40-String(i).length-1)}_${i}`;if(!t.has(o))return o}}function vt(n,e){return{id:G(Me(n),e),name:{en:n.trim()||"New item"},size:[.6,.6,.75],parts:[{shape:"box",x:0,z:0,w:1,d:1,y:0,h:.5,color:"body"}]}}var Bn=[[-.5,-.5],[.5,-.5],[-.5,.5]],Vn=[[0,0],[.7,0],[1,.4],[.5,1],[0,1]],jn=[[0,.1,.6],[.15,0,.9],[.5,0,1],[.85,0,.9],[1,.1,.6]],f=(n,e,t,r)=>Number.isFinite(n)?Math.min(t,Math.max(e,n)):r,g=n=>Math.round(n*1e3)/1e3;function kt(n){let e={...n,x:g(f(n.x,-.5,.5,0)),z:g(f(n.z,-.5,.5,0)),w:g(f(n.w,.001,1,1)),d:g(f(n.d,.001,1,1)),y:g(f(n.y,0,1,0)),h:g(f(n.h,.001,1,1))};if(e.shape==="lathe"?e.profile=e.profile?.length?e.profile:Vn.map(t=>[...t]):delete e.profile,e.shape==="rbox"?e.round=g(f(e.round??.2,.01,.5,.2)):e.shape==="shell"&&e.round!==void 0?e.round=g(f(e.round,.01,.5,.25)):delete e.round,e.shape==="shell"?(e.side=e.side?.length?e.side:jn.map(t=>[...t]),e.taper!==void 0&&(e.taper=g(f(e.taper,.1,1.5,1)))):(delete e.side,delete e.plan,delete e.taper),e.shape!=="loft")for(let t of["tx","tz","tw","td"])delete e[t];return e.shape==="poly"?e.pts=e.pts?.length?e.pts:Bn.map(t=>[...t]):delete e.pts,e.shape!=="cyl"&&e.shape!=="poly"&&delete e.axis,e}function Y(n,e){return{...n,parts:e}}function Pt(n,e){if(n.parts.length>=60)return n;let t=Math.min(.75,Math.max(0,...n.parts.map(o=>o.y+o.h))),r=Math.max(.25,Math.min(.5,1-t)),i=kt({shape:e,x:0,z:0,w:.5,d:.5,y:t,h:r,color:e==="lathe"||e==="sphere"?"accent":"body"});return Y(n,[...n.parts,i])}function St(n,e,t){return Y(n,n.parts.map((r,i)=>i===e?kt({...r,...t}):r))}function $t(n,e,t){return Y(n,n.parts.map((r,i)=>{if(i!==e)return r;let o=new Set(r.fix??"");o.has(t)?o.delete(t):o.add(t);let l=["w","d","h"].filter(a=>o.has(a)).join(""),{fix:s,...u}=r;return l?{...u,fix:l}:u}))}function Et(n,e){return n.parts.length<=1?n:Y(n,n.parts.filter((t,r)=>r!==e))}function At(n,e){if(n.parts.length>=60||!n.parts[e])return n;let t=structuredClone(n.parts[e]);return Y(n,[...n.parts.slice(0,e+1),t,...n.parts.slice(e+1)])}function Rt(n,e,t){let r={...n},i=e.name?.trim().slice(0,80);if(i&&(r.name={...n.name,en:i},t&&(r.id=G(Me(i),t))),e.group!==void 0&&(e.group?r.group=e.group:delete r.group),e.room!==void 0&&(e.room.length?r.room=[...new Set(e.room)].slice(0,12):delete r.room),e.tags!==void 0){let o=[...new Set(e.tags.split(",").map(l=>l.trim().slice(0,30)).filter(Boolean))].slice(0,12);o.length?r.tags=o:delete r.tags}if(e.ikea!==void 0){let o=e.ikea.trim().slice(0,40);o?r.ikea=o:delete r.ikea}return r}var Gn={electric:!1,mount:"floor",surface:!1,vehicle:!1,hole:!1},Yn={edges:!1,glow:!1,screen:!1};function wt(n,e){return Object.fromEntries(Object.entries(n).filter(([t,r])=>r!==void 0&&e[t]!==r))}function Tt(n){let e=wt(n,Gn);return e.mount!=="wall"&&delete e.wall_y,e.parts=n.parts.map(t=>wt(t,Yn)),{name:`${n.id}.json`,text:`${JSON.stringify(e,null,2)}
`}}function qn(n){let e=["{}","[]"].map(t=>[n.indexOf(t[0]),n.lastIndexOf(t[1])]).filter(([t,r])=>t>=0&&r>t);e.sort((t,r)=>t[0]-r[0]);for(let t of[n,...e.map(([r,i])=>n.slice(r,i+1))])try{return{data:JSON.parse(t)}}catch{}return null}function Mt(n,e){let t=qn(n);if(!t)return[{error:"not_json"}];let r=t.data;if(r?.format==="home3d-pack"||r?.format==="fp3dpack")return[{error:"pack_file"}];let i=Array.isArray(r)?r:Array.isArray(r?.items)&&!r.parts?r.items:[r];if(!i.length)return[{error:"not_an_item"}];let o=[...e];return i.map(l=>{let s=l;return!s||typeof s!="object"||typeof s.id!="string"||!Array.isArray(s.parts)?{error:"not_an_item"}:(o.push(G(s.id,o)),{item:{...s,id:o[o.length-1]}})})}function Ie(n){return(n??[]).map(([e,t])=>`${e} ${t}`).join(", ")}function It(n){let e=n.split(/[,;]/).map(t=>t.trim()).filter(Boolean).map(t=>t.split(/\s+/).map(Number));return e.length<2||e.length>12||e.some(t=>t.length!==2||t.some(r=>!Number.isFinite(r)))?null:e.map(([t,r])=>[g(f(t,0,1,0)),g(f(r,0,1,0))])}function Oe(n){return(n??[]).map(e=>e.join(" ")).join(", ")}function Le(n,e){let t=n.split(/[,;]/).map(i=>i.trim()).filter(Boolean).map(i=>i.split(/\s+/).map(Number));if(t.length<2||t.length>16||t.some(i=>i.length!==e||i.some(o=>!Number.isFinite(o))))return null;let r=t.map(i=>i.map(o=>g(f(o,0,1,0))));if(e===3)for(let i of r)i[2]<i[1]&&([i[1],i[2]]=[i[2],i[1]]);return r.sort((i,o)=>i[0]-o[0])}function Ce(n){return(n??[]).map(([e,t])=>`${e} ${t}`).join(", ")}function Ot(n){let e=n.split(/[,;]/).map(t=>t.trim()).filter(Boolean).map(t=>t.split(/\s+/).map(Number));return e.length<3||e.length>24||e.some(t=>t.length!==2||t.some(r=>!Number.isFinite(r)))?null:e.map(([t,r])=>[g(f(t,-.5,.5,0)),g(f(r,-.5,.5,0))])}var Kn="__home3dImportFailed";function Lt(n){return n.catch(e=>{throw globalThis[Kn]?.(e),e})}var Xn="242d715cac5a",Jn=new URL(import.meta.url),Zn=new URL(`./home-3d-3d.js?v=${Xn}`,Jn).href,Ct;function He(){return Ct??=Lt(import(Zn)),Ct}var ue=class{waiting=[];onChange=null;get current(){return this.waiting[0]?.req??null}ask(e){return new Promise(t=>{this.waiting.push({req:e,resolve:t}),this.waiting.length===1&&this.onChange?.()})}answer(e,t=""){let r=this.waiting.shift();r&&(r.resolve({ok:e,value:t}),this.onChange?.())}},q=globalThis;function Ft(n){q.__home3dAskFactory||(q.__home3dAskFactory=n)}function Ht(){return q.__home3dAskHost??q.__home3dAskFactory?.()??null}var Qn={ok:!1,value:""};async function zt(n){return Ht()||await q.__home3dAskLoad?.().catch(()=>{}),Ht()?.ask(n)??Qn}async function Nt(n,e){return(await zt({text:n,...e})).ok}async function Dt(n,e,t){return(await zt({text:n,detail:e,...t})).ok}var Ut=I(class extends L{constructor(n){if(super(n),n.type!==x.PROPERTY&&n.type!==x.ATTRIBUTE&&n.type!==x.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!se(n))throw Error("`live` bindings can only contain a single expression")}render(n){return n}update(n,[e]){if(e===_||e===c)return e;let t=n.element,r=n.name;if(n.type===x.PROPERTY){if(e===t[r])return _}else if(n.type===x.BOOLEAN_ATTRIBUTE){if(!!e===t.hasAttribute(r))return _}else if(n.type===x.ATTRIBUTE&&t.getAttribute(r)===e+"")return _;return dt(n),e}});function er(n,e){return(n??"").trim().toLowerCase()===(e??"").trim().toLowerCase()}function tr(n,e){return!!n&&!er(n,e)}function Wt(n){return tr(n.value,n.fallback)?p`<button
    type="button"
    class="fp3d-colour-reset"
    title=${n.label}
    aria-label=${n.label}
    ?disabled=${n.disabled}
    @click=${e=>{e.preventDefault(),e.stopPropagation(),n.onReset()}}
  >
    ↺
  </button>`:c}var Bt=b`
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
`;var nr={1:4,2:8,3:12,4:16,5:20,6:24,8:32},rr={control:6,card:8,pill:999},ir={section:18,card:15,body:14,hint:12,label:12},or=44;function Vt(){let n=[];for(let[e,t]of Object.entries(nr))n.push(`--fp3d-space-${e}: ${t}px;`);for(let[e,t]of Object.entries(rr))n.push(`--fp3d-radius-${e}: ${t}px;`);for(let[e,t]of Object.entries(ir))n.push(`--fp3d-type-${e}: ${t}px;`);return n.push(`--fp3d-touch: ${or}px;`),n.join(`
`)}var jt=b`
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
`;var Fe={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},sr=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"realistic",base:"realistic",group:"neon",aliases:["realistic","real","photo"]}],Gt=[{id:"focus",ref:"amluto.style-night/focus",base:"neon",group:"used",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",ref:"amluto.style-night/synthwave",base:"neon",group:"used",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"cozy",ref:"amluto.style-cozy/cozy",base:"day",group:"used",...Fe,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",ref:"amluto.style-cozy/evening",base:"neon",group:"used",...Fe,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",ref:"amluto.style-cozy/winter",base:"neon",group:"used",...Fe,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",ref:"amluto.style-studio/model",base:"day",group:"used",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",ref:"amluto.style-studio/pastel",base:"day",group:"used",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",ref:"amluto.style-studio/warm",base:"day",group:"used",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var ao=new Map(sr.map(n=>[n.id,n])),lo=new Map(Gt.map(n=>[n.id,n])),uo=new Map(Gt.map(n=>[n.ref,n]));var ze={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",switchOff:"rgba(255, 255, 255, 0.1)",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},Yt={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",switchOff:"#75849a",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},qt={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",switchOff:"#6b7280",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function Ne(n){let e=t=>t.replace(/[A-Z]/g,r=>`-${r.toLowerCase()}`);return Object.entries(n).map(([t,r])=>`--fp3d-s-${e(t)}: ${r};`).join(`
`)}var Kt=n=>n.replace(/[A-Z]/g,e=>`-${e.toLowerCase()}`),ar=Object.keys(ze).filter(n=>n!=="colorScheme").map(n=>`--fp3d-${Kt(n)}: var(--fp3d-s-${Kt(n)}, ${ze[n]});`).join(`
`),lr=Vt(),ce=b`
  ${jt}
  :host {
    ${$(ar)}
    ${$(lr)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${$(Ne(Yt))}
  }
  :host([contrast]) {
    ${$(Ne(qt))}
  }
`,de=b`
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
  .fp3d-sub + .fp3d-actions {
    margin-top: 12px;
  }
  .fp3d-form + .fp3d-actions {
    margin-top: 12px;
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
      box-sizing: border-box;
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
  ${Bt}
`;var ur=/^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i,Xt=globalThis,cr=n=>ur.test(n)?"rtl":"ltr";function De(n,e=Xt.__home3dShown??"en"){Xt.__home3dShown=e;let t=cr(e);n.getAttribute("lang")!==e&&n.setAttribute("lang",e),n.getAttribute("dir")!==t&&n.setAttribute("dir",t)}var Jt="fp3d-ask-dialog";function dr(){let n=document.activeElement;for(;n?.shadowRoot?.activeElement;)n=n.shadowRoot.activeElement;return n}function pr(n=typeof document>"u"?null:document.activeElement){let e=null;for(let t=n;t;t=t.shadowRoot?.activeElement??null)t.hasAttribute("contrast")?e="contrast":t.hasAttribute("light")&&(e="light");return e}function mr(n){for(let e=n??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function We(n,e){let t=mr(e)??pr();n.toggleAttribute("light",t==="light"),n.toggleAttribute("contrast",t==="contrast"),De(n)}function hr(){let n=document.fullscreenElement;for(;n?.shadowRoot?.fullscreenElement;)n=n.shadowRoot.fullscreenElement;return n??document.body}var Ue=class extends v{queue=new ue;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let t=this.queue.current;if(t){if(e&&t.matches&&!t.matches(this.typed)){this.showWrong();return}this.queue.answer(e||t.cancel===void 0,t.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):Ae(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=dr(),We(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,t=globalThis.__home3dNavOpen;if(e&&!this.backRelease&&t)this.backRelease=t(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let i=this.backRelease;this.backRelease=null,i()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let r=this.renderRoot.querySelector("input");r?(r.focus(),r.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?p`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${t=>this.key(t)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?p`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:c}
        ${e.input!==void 0?p`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${Ut(this.typed)} @input=${t=>{this.typed=t.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?p`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:c}`:c}
        <div class="buttons">
          ${e.cancel!==void 0?p`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:c}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:c}static styles=[ce,de,b`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: none;
        touch-action: pan-x pan-y;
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
        min-height: 48px;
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
        /* the danger colour of a light look is too dark for dark words: one red for all looks, 5.9:1 */
        background: #c2204c;
        color: #fff;
        border-color: transparent;
      }
      button:focus-visible,
      textarea:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
    `]};le(Jt,Ue);var K=null;Ft(()=>typeof document>"u"?null:{ask(n){K??=document.createElement(Jt);let e=hr();return K.parentNode!==e&&!K.queue?.current&&e.appendChild(K),K.ask(n)}});function Zt(n){let e=t=>n.onChange(t.detail.value);return p`<h3d-colour-field .value=${n.value??null} .label=${n.label} .t=${n.t} .base=${n.base??null} ?clearable=${!!n.clearable} ?disabled=${!!n.disabled} @colour-change=${n.live?null:e} @colour-input=${n.live?e:null} ?menu=${!!n.onMenu} ?expanded=${!!n.expanded} @colour-menu=${n.onMenu??null}></h3d-colour-field>`}var Qt={id:"round_side_table_40",name:{en:"Round side table 40"},size:[.4,.4,.52],group:"table",room:["living","bedroom","conservatory"],tags:["side table","lamp table","end table","occasional table","round","tripod"],family:"round_side_table",variant:{en:"\xD840"},surface:!0,parts:[{shape:"cyl",x:0,z:0,w:1,d:1,y:.9519,h:.0481,color:"wood",fix:"h"},{shape:"cyl",x:0,z:0,w:.8,d:.8,y:.32,h:.0385,color:"wood",fix:"h"},{shape:"loft",x:0,z:-.425,w:.075,d:.075,y:0,h:.9519,color:"wood",tx:0,tz:-.3,tw:.075,td:.075,fix:"wd"},{shape:"loft",x:.3681,z:.2125,w:.075,d:.075,y:0,h:.9519,color:"wood",tx:.2598,tz:.15,tw:.075,td:.075,fix:"wd"},{shape:"loft",x:-.3681,z:.2125,w:.075,d:.075,y:0,h:.9519,color:"wood",tx:-.2598,tz:.15,tw:.075,td:.075,fix:"wd"}]};var en={id:"vase",name:{en:"Vase"},size:[.2,.2,.42],group:"vase",tags:["vase","ceramic","flower vase","ornament","tall","floor vase"],family:"vase",variant:{en:"Tall"},mount:"surface",parts:[{shape:"lathe",x:0,z:0,w:1,d:1,y:0,h:1,color:"pot",profile:[[0,0],[.55,0],[.9,.18],[1,.4],[.8,.68],[.42,.85],[.4,.95],[.5,1],[0,1]]}]};var tn=globalThis.__home3dLanguages??={extra:new Map,pending:new Map},{extra:Co,pending:Ho}=tn;function nn(){return tn.en??{}}var rn=()=>nn();var Be=rn(),_r=[["A round side table (cylinders for the top and shelf, splayed lofts for the legs, fixed measures)",Qt],["A vase (one lathe)",en]],on="```";function yr(n){let{family:e,variant:t,parts:r,...i}=n,o=JSON.stringify(i).slice(0,-1),l=r.map(s=>`  ${JSON.stringify(s)}`).join(`,
`);return`${o},"parts":[
${l}
]}`}var xr={box:"a box filling the part's box.",cyl:'a cylinder, upright; its diameter is the smaller of w and d. With "axis": "x" or "z" it lies down along that axis (wheels, rollers, pipes, rails).',loft:`a box whose top face is another rectangle: "tx", "tz" give its centre and "tw", "td" its size (same ranges as x, z, w, d; default: the bottom's). For sloped or tapered things: lamp shades, splayed legs, bonnets.`,sphere:"a ball filling the part's box, squashed when w, d and h differ (knobs, globe lamps, pouffes).",lathe:`a "profile" turned around the part's upright axis (vases, bowls, lamp bases, planters). The profile is 2 to ${k.maxProfilePoints} points [radius, height], each ${w(k.level)}: radius 1 touches the part's box, 0 is the axis; height 0 is the part's bottom, 1 its top. Write them from the bottom up the outside, like the right half of the silhouette; for a bowl go up the outside, over the rim and down the inside. A lathe must have a profile, and only a lathe may have one.`,rbox:`a box with rounded edges (cushions, mattresses, appliances, soft seats); optional "round" ${w(k.round)} of its shortest side (default 0.2; 0.5 is fully round). Only an rbox or a shell may have "round".`,shell:`a curved body (car bodies, boats). "side" (required, shell only): 2 to ${k.maxShellPoints} stations [z, bottom, top], each ${w(k.level)}, z from the part's back (0) to its front (1), never going down. Optional "plan": [z, width] points (width of the part's, default 1), "round" (default 0.25) and "taper" ${w(k.taper)} (top width against the bottom). Smooth curves join the stations. Windows: a second shell in "glass".`,poly:`a flat outline pushed along an axis, in one closed piece (a winder stair's wedge, a stringer's side view, a sloped board, a plate of any outline). "pts" (required, poly only): 3 to ${k.maxPolyPoints} points [a, c], each value ${w(k.centre)}, as fractions of the part's own box, in order round the outline (either turn, no crossing). "axis" says how it is pushed: "y" (default) a plate over x and z, pushed up over the part's height; "z" a side view over x and y, pushed over the depth d; "x" a side view over z and y (z across), pushed over the width w.`},wr={body:"the main painted or laminate body",fabric:"upholstery, rugs, curtains",cushion:"seat and back cushions, pillows",wood:"wood",white:"white ceramics, white goods, white plastic; in a cabinet, kitchen unit or dresser the carcass (the body behind the fronts)",front:'door and drawer fronts of a cabinet, kitchen unit or dresser (drawn like "white" until the owner gives fronts and carcass colours of their own)',metal:"steel, chrome, brass, handles",dark:"black parts, screens, rubber, shadows",glass:"glass (drawn see-through)",plant:"leaves",pot:"plant pots, ceramics, terracotta",accent:"a highlight colour: buttons, LEDs, a coloured detail",paint:"the paint of a vehicle body, which the owner can change to any car colour"};function w([n,e]){return`${n} to ${e}`}var pe=n=>n.map(e=>`"${e}"`).join(", ");function sn({kinds:n,rooms:e}){let t=k;return`You design one item (a piece of furniture or another thing in a home) for Home 3D, a 3D floor plan for Home Assistant. Ask me what the item is if I have not said, then answer with the item.

ANSWER
Answer with ONE JSON object and nothing else: no explanation, no comments, no trailing commas. If I ask for several items, answer with one JSON list of those objects instead ([{...}, {...}]). I paste it into Home 3D's item editor (${Be.ie_paste} \u2192 ${Be.ie_paste_import}), or save it as <id>.json for "${Be.ie_import}"; the editor checks it against the rules below, and it must import as it is.

THE ITEM
- "id" (required): 1 to 40 characters: lower-case letters, digits, "_", "." and "-", starting with a letter or a digit. Make it from the name ("Oak wall shelf" \u2192 "oak_wall_shelf").
- "name" (required): the name by language code, at least English: {"en": "Oak wall shelf"}. 1 to ${t.maxNameLength} characters, a readable name in UK English (Wardrobe, Hob, Worktop), not a product name.
- "size" (required): the real size in metres as [width, depth, height], each ${w(t.metres)}. Width runs left to right as you face the item's front, depth from back to front.
- "parts" (required): 1 to ${t.maxParts} parts (see PARTS). 5 to 30 is usually right; keep it low-poly.
- "group": what it is, its section in the library: ${pe(n)}.
- "room": up to ${t.maxRooms} rooms it is made for: ${pe(e)}. Leave it out for any room.
- "tags": up to ${t.maxTags} more search words, 1 to ${t.maxTagLength} characters each.
- "mount": where it sits: ${pe(t.mounts)}. "floor" is the default; "surface" stands on the item below it (a lamp on a table); "wall" hangs on a wall with its bottom "wall_y" metres above the floor (${w(t.wallY)}, default 1); "ceiling" hangs from the ceiling.
- "surface": true when its top carries other items (tables, worktops, sideboards).
- "electric": true when it can be linked to a switch and a power sensor (appliances, lamps, TVs).
- "light": for a lamp, how its light spreads: ${pe(t.lights)}.
- "ikea": the IKEA product name, only if it is one ("KALLAX").
No other fields are allowed, in the item or in a part. Leave out any optional field you do not need.

PARTS
Every measure of a part is a fraction of the item's size, so the item can be resized in the plan:
- "x", "z": the part's centre across and in depth, ${w(t.centre)}. x 0.5 is the right edge, z 0.5 is the FRONT edge, z -0.5 the back (against the wall).
- "w", "d", "h": the part's width, depth and height, ${w(t.extent)} (1 is the item's whole width, depth or height).
- "y": the part's bottom, ${w(t.level)} of the item's height (0 is the floor). Keep y + h at most 1 and every part inside the item's box: x \xB1 w/2 and z \xB1 d/2 within -0.5 to 0.5.
- "shape": one of:
${t.shapes.map(r=>`  - "${r}": ${xr[r]}`).join(`
`)}
- "color": a colour role (preferred: the plan's theme colours it) or "#rrggbb" for a fixed colour. Roles:
${t.colourRoles.map(r=>`  - "${r}": ${wr[r]}`).join(`
`)}
- "top": another colour (role or "#rrggbb") for the part's top face.
- "finish": a colour role a part in a colour of its own ("#rrggbb" or a role like "dark") follows: it keeps its colour until the owner gives that role a colour. A gaming chair's red cover with "finish": "fabric", a table's oak top with "finish": "wood". Rarely needed: a part in the role itself already follows it.
- "fix": the measures the part KEEPS when the item is resized: "w", "d", "h" or several ("wd", "wdh"). Legs keep "wd", table tops, shelves and plinths keep "h", handles keep "wdh". Parts without fix (the carcass, a seat) stretch between them.
- "rot": a turn of the part around its own upright axis in degrees (${w(t.rot)}), for diagonal struts or spiral steps.
- "glow": true for the part of a lamp that lights up (shade, bulb).
- "screen": true for a TV or monitor screen; its front (+z) shows the picture.
- "edges": true, "glow" or "faint" draws outlines; rarely needed.

GOOD ITEMS
- Parts touch or overlap; nothing floats. Legs stand on y 0, a top sits on its legs.
- Use the real proportions of the thing; fractions are of the item's own size, so a 2 cm top on a 75 cm table is h 0.027.
- Put the front (doors, drawers, the screen, the seat) towards +z.

EXAMPLES (items Home 3D ships with)
${_r.map(([r,i])=>`${r}:
${on}json
${yr(i)}
${on}`).join(`

`)}
`}var an=null;typeof document<"u"&&document.addEventListener("pointerdown",n=>an=n.composedPath()[0]??null,!0);function vr(n,e,t){return n===e&&(t===null||t===e)}function ln(n){let e=vr(n.target,n.currentTarget,an);return e&&globalThis.__home3dQuiet?.(),e}var kr={m:1,cm:.01,mm:.001,in:.0254,ft:.3048},qo=Object.keys(kr);function Pr(n){let e=Math.min(1,10/Math.max(...n));return n.map(t=>Math.min(10,Math.max(.01,Math.round(t*e*1e3)/1e3)))}function un(n,e,t){let r=n[e]>0?t/n[e]:1;return Pr(n.map((i,o)=>o===e?t:i*r))}var Ve="#888888",je={x:"ie_px",z:"ie_pz",w:"ie_pw",d:"ie_pd",y:"ie_py",h:"ie_ph"};function Sr(n){return Math.round(n*1e3)/10}var $r=/^#[0-9a-f]{6}$/i,Er=[["ie_view_angle",35,25],["ie_view_front",0,0],["ie_view_side",90,0],["ie_view_top",0,80]];async function Ar(n){try{await navigator.clipboard.writeText(n);return}catch(e){let t=document.createElement("textarea");t.value=n,t.style.position="fixed",t.style.opacity="0",document.body.append(t),t.select();let r=document.execCommand("copy");if(t.remove(),!r)throw e}}var cn="home3d.items.light";function Rr(){try{return localStorage.getItem(cn)==="1"}catch{return!1}}function Tr(n,e){let t=URL.createObjectURL(new Blob([e],{type:"application/json"})),r=document.createElement("a");r.href=t,r.download=n,r.click(),setTimeout(()=>URL.revokeObjectURL(t),1e3)}var Ge=class extends v{static properties={options:{attribute:!1},_items:{state:!0},_draft:{state:!0},_savedId:{state:!0},_dirty:{state:!0},_picture:{state:!0},_msg:{state:!0},_busy:{state:!0},_yaw:{state:!0},_pitch:{state:!0},_zoom:{state:!0},_addShape:{state:!0},_paste:{state:!0},_note:{state:!0},_light:{state:!0},_model:{state:!0},_ownLook:{state:!0},_keep:{state:!0}};modelData=null;ui=null;picture=async(e,t,r,i,o,l)=>{let s=await He();if(!e.model)return s.itemPicture(e,t,r,i,o,l);s.setModelSource(this);let u=this.modelData?.file===e.model.file?this.modelData.data:void 0;return(await s.loadModelsBundle()).modelPicture(e,t,r,i,o,l,this._ownLook,u)};drawn="";drawing=!1;drag=null;constructor(){super(),this._items=[],this._draft=null,this._savedId=null,this._dirty=!1,this._picture=null,this._msg=null,this._busy=!1,this._yaw=35,this._pitch=25,this._zoom=1,this._addShape="box",this._paste=null,this._note=null,this._light=Rr(),this._model=null,this._ownLook=!1,this._keep=!0}setLight(e){this._light=e;try{localStorage.setItem(cn,e?"1":"0")}catch{}}connectedCallback(){super.connectedCallback(),this._items=[...this.options?.items??[]];let e=this.options?.open;e==="new"?this.startNew():e?this.pick(this._items.find(t=>t.id===e&&!t.kit)??null):this._items.some(t=>!t.kit)&&this.pick(this._items.find(t=>!t.kit))}get hass(){return this.options.hassSource?.()??this.options.hass}t(e,t){return this.options.t(e,t)}itemName(e){let t=(this.hass.language??"en").split("-")[0];return e.name[t]??e.name.en??Object.values(e.name)[0]??e.id}async leave(){return!this._dirty||!this._draft||await this.ask(this.t("ie_discard",{name:this.itemName(this._draft)}),this.t("ie_discard_ok"),!0)}ask(e,t,r,i=this.t("ie_cancel")){return Nt(e,{ok:t,cancel:i,danger:r})}pick(e){this._draft=e?structuredClone(e):null,this._savedId=e?.id??null,this._dirty=!1,this._msg=null}startNew(){this._draft=vt(this.t("ie_new_name"),this._items.map(e=>e.id)),this._savedId=null,this._dirty=!0,this._msg=null}edit(e){this._draft=e,this._dirty=!0,this._msg=null}async close(){await this.leave()&&this.remove()}updated(){let e=this._draft?.model?.file;e&&this._model?.file!==e&&this.readModel(this._draft);let t=JSON.stringify([this._draft,Math.round(this._yaw),Math.round(this._pitch),this._light,this._ownLook,Math.round(this._zoom*20)]);!this._draft||t===this.drawn||this.drawing||(this.drawing=!0,requestAnimationFrame(()=>{this.draw(t)}))}async draw(e){try{let t=this._draft;t&&(this._picture=await this.picture(t,420,this._yaw,this._pitch,this._light,this._zoom)),this.drawn=e}catch(t){this._msg={ok:!1,text:String(t?.message??t)},this.drawn=e}finally{this.drawing=!1}this.requestUpdate()}async modelUi(){return this.ui=await(await He()).loadModelsBundle(),this.ui}modelHost(){return{html:p,nothing:c,t:(e,t)=>this.t(e,t),edit:e=>this.edit(e),keep:this._keep,setKeep:e=>this._keep=e,fetch:(e,t)=>this.hass.fetchWithAuth(e,t),busy:this._busy,work:e=>{this.modelWork(e)}}}async modelWork(e){let t=this._draft;if(!(!t?.model||this._busy)){this._busy=!0,this._msg={ok:!0,text:this.t("ie_model_uploading",{name:t.model.name??""})};try{let r=await e(t,this.modelData?.file===t.model.file?this.modelData.data:void 0);if(this._draft?.id!==t.id)return;r.state&&r.data&&(this.modelData={file:r.state.file,data:r.data},this._model=r.state),this.edit({...this._draft,model:{...this._draft.model,...r.item.model}}),this._msg=null}catch(r){this._msg={ok:!1,text:this.t("ie_model_failed",{why:String(r?.message??r)})}}finally{this._busy=!1}}}async readModel(e){let{file:t}=e.model;this._model={file:t};try{let r=await this.modelUi(),i=this.modelData?.file===t?this.modelData.data:void 0,o=await r.readModelState(this.modelHost(),e,i);if(this._model?.file!==t)return;o.data&&(this.modelData={file:t,data:o.data}),this._model=o.state}catch(r){this._model?.file===t&&(this._model={file:t,error:String(r?.message??r)})}}async importModel(e){let t=e.target,r=t.files?.[0];if(t.value="",!(!r||this._busy||!await this.leave())){this._busy=!0,this._note={ok:!0,text:this.t("ie_model_uploading",{name:r.name})};try{let i=await(await this.modelUi()).importModelFile(this.modelHost(),r,this._items.map(o=>o.id));this.modelData={file:i.state.file,data:i.data},this._model=i.state,this._draft=i.item,this._savedId=null,this._dirty=!0,this._msg=null,this._note=null,this._ownLook=!0}catch(i){this._note={ok:!1,text:this.t("ie_model_failed",{why:String(i?.message??i)})}}finally{this._busy=!1}}}pointerDown(e){e.currentTarget.setPointerCapture(e.pointerId),this.drag={x:e.clientX,y:e.clientY,yaw:this._yaw,pitch:this._pitch}}wheel=e=>{e.preventDefault(),e.stopPropagation();let t=e.deltaMode===1?e.deltaY*16:e.deltaY;this._zoom=Math.max(.4,Math.min(5,this._zoom*Math.exp(-t*.0015)))};pointerMove(e){this.drag&&(this._yaw=this.drag.yaw-(e.clientX-this.drag.x)*.6,this._pitch=Math.max(-10,Math.min(80,this.drag.pitch+(e.clientY-this.drag.y)*.4)))}async save(){let e=this._draft;if(!(!e||this._busy)){this._busy=!0;try{let t=this.modelData?.file===e.model?.file?this.modelData?.data:void 0,r=await $e(this.hass,e.model?.light&&this.ui?await this.ui.freshLight(this.modelHost(),e,t):e),i=this._items.some(o=>o.id===r.id);this._items=i?this._items.map(o=>o.id===r.id?r:o):[...this._items,r],this._draft=structuredClone(r),this._savedId=r.id,this._dirty=!1,this._msg={ok:!0,text:this.t("ie_saved")},this.options.changed()}catch(t){let r=t??{};this._msg={ok:!1,text:this.t("ie_save_failed",{why:r.message??r.code??String(t)})}}finally{this._busy=!1}}}exportItem(){if(!this._draft)return;let e=Tt(this._draft);Tr(e.name,e.text)}async deleteItem(){let e=this._draft;if(e){if(this._savedId===null){this.pick(this._items[0]??null);return}if(await this.ask(this.t("ie_delete_confirm",{name:this.itemName(e)}),this.t("ie_delete"),!0))try{await bt(this.hass,this._savedId),this._items=this._items.filter(t=>t.id!==this._savedId),this.pick(this._items[0]??null),this.options.changed()}catch(t){this._msg={ok:!1,text:String(t?.message??t)}}}}async showBrief(){let e=sn({kinds:this.options.kinds,rooms:this.options.rooms});if(await Dt(this.t("ie_brief_hint"),e,{ok:this.t("ie_brief_copy"),cancel:this.t("ie_close")}))try{await Ar(e),this._note={ok:!0,text:this.t("ie_brief_copied")}}catch(t){this._note={ok:!1,text:this.t("ie_brief_failed",{why:String(t?.message??t)})}}}async importFiles(e){let t=e.target,r=[...t.files??[]];t.value="",!(!r.length||!await this.leave())&&await this.importTexts(await Promise.all(r.map(async i=>({name:i.name,text:await i.text()}))))}async importPasted(){let e=this._paste?.trim();if(!(!e||this._busy||!await this.leave())){this._busy=!0;try{await this.importTexts([{name:this.t("ie_paste"),text:e}])&&(this._paste="")}finally{this._busy=!1}}}async importTexts(e){let t=[],r=[];for(let[o,l]of e.flatMap(s=>Mt(s.text,[]).map(u=>[s,u]))){if("error"in l){r.push(this.t("ie_import_failed",{file:o.name,why:this.t(`ie_err_${l.error}`)}));continue}let s=l.item,u=this._items.find(a=>a.id===s.id);u&&!await this.ask(this.t("ie_import_replace",{name:this.itemName(u)}),this.t("ie_replace"),!0,this.t("ie_keep_both"))&&(s={...s,id:G(s.id,this._items.map(a=>a.id))});try{let a=await $e(this.hass,s);this._items=this._items.some(d=>d.id===a.id)?this._items.map(d=>d.id===a.id?a:d):[...this._items,a],t.push(a)}catch(a){let d=a?.message??String(a);r.push(this.t("ie_import_failed",{file:o.name,why:d}))}}t.length&&(this.pick(t[t.length-1]),this.options.changed());let i=t.length?[this.t("ie_imported",{names:t.map(o=>this.itemName(o)).join(", ")})]:[];return this._msg={ok:r.length===0,text:[...i,...r].join(" \xB7 ")},this._note=this._draft?null:this._msg,r.length===0}render(){return p`<div class="ie-backdrop" @click=${e=>ln(e)&&this.close()}>
      <div class="ie" role="dialog" aria-modal="true" aria-label=${this.t("ie_title")} ${xt()} ${mt("item-editor",()=>this.close())}>
        <header class="ie-head">
          <h2>${this.t("ie_title")}</h2>
          ${this._draft?this.renderActions():c}
          <button class="fp3d-btn ie-close" @click=${()=>this.close()}>${this.t("ie_close")}</button>
        </header>
        ${this._draft&&this._msg?p`<p class="ie-msg ${this._msg.ok?"ok":"bad"}" role="status">${this._msg.text}</p>`:c}
        <div class="ie-body">
          ${this.renderList()}
          ${this._draft?this.renderDraft(this._draft):p`<p class="ie-sub ie-empty">${this.t("ie_intro")}</p>`}
        </div>
      </div>
    </div>`}renderActions(){return p`<div class="ie-actions" role="toolbar" aria-label=${this.t("ie_actions")}>
      ${this._dirty?p`<span class="ie-sub">${this.t("ie_unsaved")}</span>`:c}
      <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${()=>this.save()}>${this.t("ie_save")}</button>
      <button class="fp3d-btn" @click=${()=>this.exportItem()}>${this.t("ie_export")}</button>
      <button class="fp3d-btn fp3d-danger" @click=${()=>this.deleteItem()}>${this.t("ie_delete")}</button>
    </div>`}renderList(){return p`<nav class="ie-list">
      ${this._draft?p`<p class="ie-sub">${this.t("ie_intro")}</p>`:c}
      <button class="fp3d-btn fp3d-primary" @click=${async()=>await this.leave()&&this.startNew()}>+ ${this.t("ie_new")}</button>
      <label class="fp3d-btn ie-file">
        ${this.t("ie_import")}
        <input type="file" accept=".json,application/json" multiple hidden @change=${e=>this.importFiles(e)} />
      </label>
      <label class="fp3d-btn ie-file" title=${this.t("ie_model_import_hint")}>
        ${this.t("ie_model_import")}
        <input type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden ?disabled=${this._busy} @change=${e=>this.importModel(e)} />
      </label>
      <button class="fp3d-btn ie-paste-open" aria-expanded=${this._paste!==null} @click=${()=>this._paste=this._paste===null?"":null}>${this.t("ie_paste")}</button>
      ${this._paste!==null?p`<label class="fp3d-field ie-paste"
              >${this.t("ie_paste_label")}<textarea rows="6" spellcheck="false" .value=${this._paste} @input=${e=>this._paste=e.target.value}></textarea
            ></label>
            <button class="fp3d-btn fp3d-primary ie-paste-import" ?disabled=${!this._paste.trim()||this._busy} @click=${()=>this.importPasted()}>${this.t("ie_paste_import")}</button>`:c}
      <button class="fp3d-btn ie-brief" title=${this.t("ie_brief_hint")} @click=${()=>this.showBrief()}>${this.t("ie_brief")}</button>
      ${this._note?p`<p class="ie-msg ${this._note.ok?"ok":"bad"}" role="status">${this._note.text}</p>`:c}
      ${this._items.some(e=>!e.kit)?c:p`<p class="ie-sub">${this.t("ie_none")}</p>`}
      <ul>
        ${this._items.filter(e=>!e.kit).map(e=>p`<li>
            <button class="ie-pick ${e.id===this._savedId?"on":""}" @click=${async()=>e.id!==this._savedId&&await this.leave()&&this.pick(e)}>
              ${this.itemName(e)}
            </button>
          </li>`)}
      </ul>
    </nav>`}renderDraft(e){return p`<section class="ie-stage">
        <div class="ie-picture ${this._light?"light":""}" @pointerdown=${t=>this.pointerDown(t)} @pointermove=${t=>this.pointerMove(t)} @pointerup=${()=>this.drag=null} @pointercancel=${()=>this.drag=null} @wheel=${{handleEvent:this.wheel,passive:!1}} @dblclick=${()=>this._zoom=1}>
          ${this._picture?p`<img src=${this._picture} alt=${this.itemName(e)} draggable="false" />`:c}
        </div>
        <div class="ie-views">
          ${Er.map(([t,r,i])=>p`<button
              class="fp3d-btn"
              @click=${()=>{this._yaw=r,this._pitch=i}}
            >
              ${this.t(t)}
            </button>`)}
          <button class="fp3d-btn ie-look" aria-pressed=${this._light} title=${this.t("ie_light_hint")} @click=${()=>this.setLight(!this._light)}>${this.t("ie_light")}</button>
          ${e.model?p`<button class="fp3d-btn ie-own" aria-pressed=${this._ownLook} title=${this.t("ie_model_light_hint")} @click=${()=>this._ownLook=!this._ownLook}>${this.t("ie_model_light")}</button>`:c}
        </div>
        <p class="ie-sub">${this.t("ie_turn_hint")}</p>
      </section>
      <section class="ie-form">${this.renderDetails(e)} ${e.model?this.ui?.modelSection(this.modelHost(),e,this._model?.file===e.model.file?this._model:null)??c:this.renderParts(e)}</section>`}renderDetails(e){let t=s=>this.edit(Rt(e,s,this._savedId===null?this._items.map(u=>u.id):void 0)),r=s=>{let u={...e,...s};for(let[a,d]of Object.entries(s))(d===void 0||d===!1)&&delete u[a];this.edit(u)},i=s=>s.target.value,o=new Set(e.room??[]),l=e.mount??"floor";return p`<h3>${this.t("ie_details")}</h3>
      <label class="fp3d-field">${this.t("ie_name")}<input type="text" maxlength="80" .value=${e.name.en??this.itemName(e)} @change=${s=>t({name:i(s)})} /></label>
      <label class="fp3d-field"
        >${this.t("ie_section")}
        <select @change=${s=>t({group:i(s)})}>
          <option value="" ?selected=${!e.group}>${this.t("ie_section_none")}</option>
          ${this.options.kinds.map(s=>p`<option value=${s} ?selected=${e.group===s}>${this.t(`lib_kind_${s}`)}</option>`)}
        </select>
      </label>
      <div class="fp3d-field">
        ${this.t("ie_rooms")}
        <div class="ie-chips">
          ${this.options.rooms.map(s=>p`<button
              class="ie-chip ${o.has(s)?"on":""}"
              aria-pressed=${o.has(s)}
              @click=${()=>t({room:o.has(s)?[...o].filter(u=>u!==s):[...o,s]})}
            >
              ${this.t(`lib_room_${s}`)}
            </button>`)}
        </div>
      </div>
      <label class="fp3d-field">${this.t("ie_tags")}<input type="text" .value=${(e.tags??[]).join(", ")} @change=${s=>t({tags:i(s)})} /></label>
      <label class="fp3d-field">${this.t("ie_ikea")}<input type="text" maxlength="40" .value=${e.ikea??""} @change=${s=>t({ikea:i(s)})} /></label>
      <div class="fp3d-field" role="group" aria-label=${this.t("ie_size")}>
        ${this.t("ie_size")}
        <div class="ie-row3">
          ${["ie_pw","ie_pd","ie_ph"].map((s,u)=>p`<label class="ie-num"
              >${this.t(s)}<span class="ie-unit-box"
                ><input
                  type="number"
                  min="0.01"
                  max="10"
                  step="0.01"
                  aria-label=${`${this.t(s)} (m)`}
                  .value=${String(e.size[u])}
                  @change=${a=>{let d=[...e.size],m=Number(i(a)),h=Number.isFinite(m)?Math.min(10,Math.max(.01,Math.round(m*1e3)/1e3)):d[u];r({size:e.model&&this._keep?un(e.size,u,h):(d[u]=h,d)})}}
                /><span class="ie-unit" aria-hidden="true">m</span></span
              ></label
            >`)}
        </div>
      </div>
      <label class="fp3d-field"
        >${this.t("ie_mount")}
        <select @change=${s=>r({mount:i(s)==="floor"?void 0:i(s)})}>
          ${Re.map(s=>p`<option value=${s} ?selected=${l===s}>${this.t(`ie_mount_${s}`)}</option>`)}
        </select>
      </label>
      ${l==="wall"?p`<label class="fp3d-field"
            >${this.t("ie_wall_y")}<input
              type="number"
              min="0"
              max="3"
              step="0.05"
              .value=${String(e.wall_y??1)}
              @change=${s=>r({wall_y:Math.min(3,Math.max(0,Number(i(s))||0))})}
          /></label>`:c}
      <div class="ie-flags">
        <label class="fp3d-check"><input type="checkbox" .checked=${!!e.surface} @change=${s=>r({surface:s.target.checked})} /> ${this.t("ie_flag_surface")}</label>
        <label class="fp3d-check"><input type="checkbox" .checked=${!!e.electric} @change=${s=>r({electric:s.target.checked})} /> ${this.t("ie_flag_electric")}</label>
        <label class="fp3d-field"
          >${this.t("ie_flag_light")}
          <select @change=${s=>r({light:i(s)||void 0})}>
            <option value="" ?selected=${!e.light}>–</option>
            ${Te.map(s=>p`<option value=${s} ?selected=${e.light===s}>${s}</option>`)}
          </select>
        </label>
      </div>`}renderParts(e){return p`<h3>${this.t("ie_parts",{n:e.parts.length,max:60})}</h3>
      <p class="ie-sub">${this.t("ie_parts_hint")}</p>
      <div class="ie-add">
        <select aria-label=${this.t("ie_add")} @change=${t=>this._addShape=t.target.value}>
          ${j.map(t=>p`<option value=${t} ?selected=${this._addShape===t}>${this.t(`ie_shape_${t}`)}</option>`)}
        </select>
        <button class="fp3d-btn" ?disabled=${e.parts.length>=60} @click=${()=>this.edit(Pt(e,this._addShape))}>+ ${this.t("ie_add")}</button>
      </div>
      ${e.parts.map((t,r)=>this.renderPart(e,t,r))}`}renderPart(e,t,r){let i=a=>this.edit(St(e,r,a)),o=this.t("ie_pct"),l=(a,d,m)=>p`<label class="ie-num"
        >${this.t(je[a])}<span class="ie-unit-box"
          ><input
            type="number"
            min=${d*100}
            max=${m*100}
            step="0.1"
            aria-label=${`${this.t(je[a])} (${o})`}
            .value=${String(Sr(t[a]))}
            @change=${h=>{let y=Number(h.target.value);Number.isFinite(y)&&i({[a]:Math.round(y*10)/1e3})}}
          /><span class="ie-unit" aria-hidden="true">${o}</span></span
        ></label
      >`,s=(a,d,m)=>p`<label class="ie-num"
        >${this.t(a==="round"?"ie_round":"ie_taper")}<input
          type="number"
          min=${d}
          max=${m}
          step="0.01"
          .value=${String(t[a]??(a==="taper"?1:t.shape==="shell"?.25:.2))}
          @change=${h=>i({[a]:Number(h.target.value)})}
      /></label>`,u=$r.test(t.color);return p`<fieldset class="ie-part">
      <legend>${this.t("ie_part",{n:r+1})}</legend>
      <div class="ie-part-top">
        <select aria-label=${this.t("ie_add")} @change=${a=>i({shape:a.target.value})}>
          ${j.map(a=>p`<option value=${a} ?selected=${t.shape===a}>${this.t(`ie_shape_${a}`)}</option>`)}
        </select>
        <select
          aria-label=${this.t("ie_colour")}
          @change=${a=>{let d=a.target.value;i({color:d==="own"?Ve:d})}}
        >
          ${this.options.roles.map(a=>p`<option value=${a} ?selected=${t.color===a}>${this.t(`colour_role_${a}`)}</option>`)}
          <option value="own" ?selected=${u}>${this.t("ie_colour_own")}</option>
        </select>
        ${u?p`${Zt({value:t.color,label:this.t("ie_colour_own"),t:(a,d)=>this.t(a,d),onChange:a=>a&&i({color:a})})}${Wt({value:t.color,fallback:Ve,label:this.t("colour_reset"),onReset:()=>i({color:Ve})})}`:c}
        <button class="fp3d-btn" ?disabled=${e.parts.length>=60} @click=${()=>this.edit(At(e,r))}>${this.t("ie_duplicate")}</button>
        <button class="fp3d-btn fp3d-danger" title=${this.t("ie_remove_part")} aria-label=${this.t("ie_remove_part")} ?disabled=${e.parts.length<=1} @click=${()=>this.edit(Et(e,r))}>✕</button>
      </div>
      <div class="ie-nums">${l("x",-.5,.5)} ${l("z",-.5,.5)} ${l("w",.001,1)} ${l("d",.001,1)} ${l("y",0,1)} ${l("h",.001,1)} ${t.shape==="rbox"||t.shape==="shell"?s("round",.01,.5):c} ${t.shape==="shell"?s("taper",.1,1.5):c}</div>
      ${t.shape==="lathe"?p`<label class="fp3d-field"
            >profile<input
              type="text"
              .value=${Ie(t.profile)}
              @change=${a=>{let d=a.target,m=It(d.value);m?i({profile:m}):d.value=Ie(t.profile)}}
          /></label>`:c}
      ${t.shape==="poly"?p`<label class="fp3d-field"
              >axis<select
                @change=${a=>{let d=a.target.value;i({axis:d==="y"?void 0:d})}}
              >
                ${["y","z","x"].map(a=>p`<option value=${a} ?selected=${(t.axis??"y")===a}>${a}</option>`)}
              </select></label
            ><label class="fp3d-field"
              >pts<input
                type="text"
                .value=${Ce(t.pts)}
                @change=${a=>{let d=a.target,m=Ot(d.value);m?i({pts:m}):d.value=Ce(t.pts)}}
            /></label>`:c}
      ${t.shape==="shell"?["side","plan"].map(a=>p`<label class="fp3d-field"
              >${a}<input
                type="text"
                .value=${Oe(t[a])}
                @change=${d=>{let m=d.target;if(a==="plan"&&!m.value.trim())return i({plan:void 0});let h=a==="side"?Le(m.value,3):Le(m.value,2);h?i({[a]:h}):m.value=Oe(t[a])}}
            /></label>`):c}
      <div class="ie-fix" title=${this.t("ie_fixed_hint")}>
        <span class="ie-sub">${this.t("ie_fixed")}</span>
        ${["w","d","h"].map(a=>p`<button class="ie-chip ${t.fix?.includes(a)?"on":""}" aria-pressed=${!!t.fix?.includes(a)} @click=${()=>this.edit($t(e,r,a))}>${this.t(je[a])}</button>`)}
      </div>
    </fieldset>`}static styles=[ce,de,b`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .ie-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .ie {
        width: min(1240px, 100%);
        max-height: 100%;
        overflow: auto;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        padding: 14px 16px;
        box-sizing: border-box;
      }
      /* the header bar: title, the item's actions, Close (#420, CONS-7) */
      .ie-head {
        position: sticky;
        top: -14px;
        z-index: 2;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        margin: -14px -16px 0;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      .ie-head .ie-actions {
        margin-left: auto;
      }
      .ie-close {
        margin-left: auto;
      }
      .ie-head .ie-actions + .ie-close {
        margin-left: 0;
      }
      .ie > .ie-msg {
        margin-top: 8px;
      }
      .ie-head h2 {
        margin: 0;
        font-size: 20px;
      }
      .ie-body {
        display: grid;
        grid-template-columns: 220px minmax(280px, 1fr) minmax(320px, 1.1fr);
        gap: 16px;
        margin-top: 12px;
      }
      @media (max-width: 960px) {
        .ie-body {
          grid-template-columns: 1fr;
        }
      }
      .ie-list {
        display: grid;
        gap: 8px;
        align-content: start;
      }
      .ie-list ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 4px;
      }
      .ie-pick {
        width: 100%;
        text-align: left;
        font: inherit;
        color: inherit;
        background: none;
        border: 1px solid transparent;
        border-radius: 8px;
        padding: 6px 8px;
        cursor: pointer;
      }
      .ie-pick.on,
      .ie-pick:hover {
        border-color: var(--fp3d-accent);
      }
      .ie-file {
        text-align: center;
        cursor: pointer;
      }
      /* hints in the muted text colour, not the link blue (#420, CONS-7) */
      .ie-sub {
        color: var(--fp3d-muted);
        font-size: 13px;
        margin: 0;
      }
      .ie-stage {
        display: grid;
        gap: 8px;
        align-content: start;
      }
      .ie-picture {
        aspect-ratio: 1;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: radial-gradient(circle at 50% 60%, rgba(55, 224, 255, 0.08), transparent 70%);
        display: grid;
        place-items: center;
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .ie-picture.light {
        background: radial-gradient(circle at 50% 60%, #ffffff, #dfe5ec 75%);
        border-color: rgba(0, 0, 0, 0.12);
      }
      .ie-look {
        margin-left: auto;
      }
      .ie-look[aria-pressed="true"] {
        border-color: var(--fp3d-accent);
      }
      .ie-picture img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
      }
      .ie-views,
      .ie-actions,
      .ie-add,
      .ie-part-top,
      .ie-flags,
      .ie-fix,
      .ie-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .ie-msg {
        margin: 0;
        font-size: 13px;
      }
      .ie-msg.ok {
        color: var(--fp3d-accent);
      }
      .ie-msg.bad {
        color: var(--fp3d-danger);
      }
      .ie-form {
        display: grid;
        gap: 10px;
        align-content: start;
      }
      .ie-form h3 {
        margin: 6px 0 0;
        font-size: 13px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--fp3d-muted);
      }
      .ie-row3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .ie-chip {
        font: inherit;
        font-size: 13px;
        color: inherit;
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 4px 10px;
        cursor: pointer;
      }
      .ie-chip.on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      .ie-part {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 8px 10px;
        display: grid;
        gap: 8px;
        margin: 0;
      }
      .ie-part legend {
        font-size: 12px;
        color: var(--fp3d-muted);
        padding: 0 4px;
      }
      .ie-nums {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(124px, 1fr));
        gap: 6px;
      }
      .ie-num {
        display: grid;
        gap: 2px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      /* the unit inside the field, at its end ("m", "% of item") */
      .ie-unit-box {
        position: relative;
        display: grid;
      }
      .ie-unit-box > input {
        padding-right: 64px;
      }
      .ie-row3 .ie-unit-box > input {
        padding-right: 24px;
      }
      .ie-unit {
        position: absolute;
        right: 8px;
        top: 50%;
        transform: translateY(-50%);
        font-size: 11px;
        color: var(--fp3d-muted);
        pointer-events: none;
        white-space: nowrap;
      }
      input,
      select,
      textarea {
        font: inherit;
        font-size: 14px;
        color: var(--fp3d-text);
        background: color-mix(in srgb, var(--fp3d-panel) 40%, transparent);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 6px 8px;
        min-width: 0;
      }
      textarea {
        font-family: ui-monospace, monospace;
        font-size: 12px;
        resize: vertical;
      }
      input[type="checkbox"] {
        width: auto;
      }
      .fp3d-check {
        display: flex;
        gap: 6px;
        align-items: center;
        font-size: 13px;
      }
    `]};le("h3d-item-editor",Ge);function gs(n){document.querySelector("h3d-item-editor")?.remove();let e=document.createElement("h3d-item-editor");e.options=n,We(e,n.from),document.body.append(e)}export{gs as openItemEditor};
