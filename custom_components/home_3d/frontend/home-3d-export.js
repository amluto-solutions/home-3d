var Zn=Symbol.for("home-3d.custom-elements"),Ct=Symbol.for("home-3d.build"),Jn=["home-3d-panel","home-3d-card"],rt=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",ye;function ot(){let t=globalThis;return t[Zn]??={defined:new Map,watching:!1}}function Qn(){if(ye!==void 0)return ye;if(rt==="dev")return ye=!0;let t=globalThis,e=t[Ct];if(e!==void 0)return ye=e===rt;let n=globalThis.customElements;return ot().defined.size>0||Jn.some(o=>n?.get(o)||Lt(o,void 0))?ye=!1:(t[Ct]=rt,ye=!0)}function It(){let t=globalThis.customElements;if(t){for(let[e,n]of ot().defined)if(n.registry!==t&&(n.registry=t,!t.get(e)))try{t.define(e,n.cls)}catch(r){console.warn(`Home 3D: could not define ${e} in the page's element registry`,r)}}}function Lt(t,e){if(typeof document>"u")return;let n;try{n=document.createElement(t)}catch{return}if(Object.getPrototypeOf(n)===HTMLElement.prototype||n instanceof HTMLUnknownElement||!(n instanceof HTMLElement))return;let o=n.constructor;return o===e?void 0:o}function De(t,e){if(!Qn())return!1;It();let n=globalThis.customElements;if(n.get(t))return!1;let r=ot(),o=Lt(t,e);if(o){try{n.define(t,o),r.defined.set(t,{cls:o,registry:n})}catch(i){console.warn(`Home 3D: could not define ${t} in the page's element registry`,i)}return!1}return n.define(t,e),r.defined.set(t,{cls:e,registry:n}),r.watching||(r.watching=!0,n.whenDefined("home-assistant").then(It)),!0}var Ve=globalThis,Ne=Ve.ShadowRoot&&(Ve.ShadyCSS===void 0||Ve.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,it=Symbol(),Ft=new WeakMap,$e=class{constructor(e,n,r){if(this._$cssResult$=!0,r!==it)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=n}get styleSheet(){let e=this.o,n=this.t;if(Ne&&e===void 0){let r=n!==void 0&&n.length===1;r&&(e=Ft.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&Ft.set(n,e))}return e}toString(){return this.cssText}},ce=t=>new $e(typeof t=="string"?t:t+"",void 0,it),J=(t,...e)=>{let n=t.length===1?t[0]:e.reduce((r,o,i)=>r+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+t[i+1],t[0]);return new $e(n,t,it)},zt=(t,e)=>{if(Ne)t.adoptedStyleSheets=e.map(n=>n instanceof CSSStyleSheet?n:n.styleSheet);else for(let n of e){let r=document.createElement("style"),o=Ve.litNonce;o!==void 0&&r.setAttribute("nonce",o),r.textContent=n.cssText,t.appendChild(r)}},st=Ne?t=>t:t=>t instanceof CSSStyleSheet?(e=>{let n="";for(let r of e.cssRules)n+=r.cssText;return ce(n)})(t):t;var{is:er,defineProperty:tr,getOwnPropertyDescriptor:nr,getOwnPropertyNames:rr,getOwnPropertySymbols:or,getPrototypeOf:ir}=Object,Ue=globalThis,Dt=Ue.trustedTypes,sr=Dt?Dt.emptyScript:"",ar=Ue.reactiveElementPolyfillSupport,Me=(t,e)=>t,at={toAttribute(t,e){switch(e){case Boolean:t=t?sr:null;break;case Object:case Array:t=t==null?t:JSON.stringify(t)}return t},fromAttribute(t,e){let n=t;switch(e){case Boolean:n=t!==null;break;case Number:n=t===null?null:Number(t);break;case Object:case Array:try{n=JSON.parse(t)}catch{n=null}}return n}},Nt=(t,e)=>!er(t,e),Vt={attribute:!0,type:String,converter:at,reflect:!1,useDefault:!1,hasChanged:Nt};Symbol.metadata??=Symbol("metadata"),Ue.litPropertyMetadata??=new WeakMap;var ne=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,n=Vt){if(n.state&&(n.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((n=Object.create(n)).wrapped=!0),this.elementProperties.set(e,n),!n.noAccessor){let r=Symbol(),o=this.getPropertyDescriptor(e,r,n);o!==void 0&&tr(this.prototype,e,o)}}static getPropertyDescriptor(e,n,r){let{get:o,set:i}=nr(this.prototype,e)??{get(){return this[n]},set(s){this[n]=s}};return{get:o,set(s){let l=o?.call(this);i?.call(this,s),this.requestUpdate(e,l,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Vt}static _$Ei(){if(this.hasOwnProperty(Me("elementProperties")))return;let e=ir(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Me("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Me("properties"))){let n=this.properties,r=[...rr(n),...or(n)];for(let o of r)this.createProperty(o,n[o])}let e=this[Symbol.metadata];if(e!==null){let n=litPropertyMetadata.get(e);if(n!==void 0)for(let[r,o]of n)this.elementProperties.set(r,o)}this._$Eh=new Map;for(let[n,r]of this.elementProperties){let o=this._$Eu(n,r);o!==void 0&&this._$Eh.set(o,n)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let n=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let o of r)n.unshift(st(o))}else e!==void 0&&n.push(st(e));return n}static _$Eu(e,n){let r=n.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,n=this.constructor.elementProperties;for(let r of n.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return zt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,n,r){this._$AK(e,r)}_$ET(e,n){let r=this.constructor.elementProperties.get(e),o=this.constructor._$Eu(e,r);if(o!==void 0&&r.reflect===!0){let i=(r.converter?.toAttribute!==void 0?r.converter:at).toAttribute(n,r.type);this._$Em=e,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(e,n){let r=this.constructor,o=r._$Eh.get(e);if(o!==void 0&&this._$Em!==o){let i=r.getPropertyOptions(o),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:at;this._$Em=o;let l=s.fromAttribute(n,i.type);this[o]=l??this._$Ej?.get(o)??l,this._$Em=null}}requestUpdate(e,n,r,o=!1,i){if(e!==void 0){let s=this.constructor;if(o===!1&&(i=this[e]),r??=s.getPropertyOptions(e),!((r.hasChanged??Nt)(i,n)||r.useDefault&&r.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(s._$Eu(e,r))))return;this.C(e,n,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,n,{useDefault:r,reflect:o,wrapped:i},s){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,s??n??this[e]),i!==!0||s!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(n=void 0),this._$AL.set(e,n)),o===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(n){Promise.reject(n)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[o,i]of r){let{wrapped:s}=i,l=this[o];s!==!0||this._$AL.has(o)||l===void 0||this.C(o,void 0,i,l)}}let e=!1,n=this._$AL;try{e=this.shouldUpdate(n),e?(this.willUpdate(n),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(n)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(n)}willUpdate(e){}_$AE(e){this._$EO?.forEach(n=>n.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(n=>this._$ET(n,this[n])),this._$EM()}updated(e){}firstUpdated(e){}};ne.elementStyles=[],ne.shadowRootOptions={mode:"open"},ne[Me("elementProperties")]=new Map,ne[Me("finalized")]=new Map,ar?.({ReactiveElement:ne}),(Ue.reactiveElementVersions??=[]).push("2.1.2");var ct=globalThis,Ut=t=>t,He=ct.trustedTypes,Ht=He?He.createPolicy("lit-html",{createHTML:t=>t}):void 0,ut="$lit$",re=`lit$${Math.random().toFixed(9).slice(2)}$`,dt="?"+re,lr=`<${dt}>`,pe=document,Ee=()=>pe.createComment(""),Ae=t=>t===null||typeof t!="object"&&typeof t!="function",pt=Array.isArray,Yt=t=>pt(t)||typeof t?.[Symbol.iterator]=="function",lt=`[ 	
\f\r]`,Pe=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Wt=/-->/g,Bt=/>/g,ue=RegExp(`>|${lt}(?:([^\\s"'>=/]+)(${lt}*=${lt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Gt=/'/g,jt=/"/g,qt=/^(?:script|style|textarea|title)$/i,ft=t=>(e,...n)=>({_$litType$:t,strings:e,values:n}),D=ft(1),vo=ft(2),Ro=ft(3),j=Symbol.for("lit-noChange"),T=Symbol.for("lit-nothing"),Kt=new WeakMap,de=pe.createTreeWalker(pe,129);function Xt(t,e){if(!pt(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ht!==void 0?Ht.createHTML(e):e}var Zt=(t,e)=>{let n=t.length-1,r=[],o,i=e===2?"<svg>":e===3?"<math>":"",s=Pe;for(let l=0;l<n;l++){let a=t[l],c,d,f=-1,m=0;for(;m<a.length&&(s.lastIndex=m,d=s.exec(a),d!==null);)m=s.lastIndex,s===Pe?d[1]==="!--"?s=Wt:d[1]!==void 0?s=Bt:d[2]!==void 0?(qt.test(d[2])&&(o=RegExp("</"+d[2],"g")),s=ue):d[3]!==void 0&&(s=ue):s===ue?d[0]===">"?(s=o??Pe,f=-1):d[1]===void 0?f=-2:(f=s.lastIndex-d[2].length,c=d[1],s=d[3]===void 0?ue:d[3]==='"'?jt:Gt):s===jt||s===Gt?s=ue:s===Wt||s===Bt?s=Pe:(s=ue,o=void 0);let h=s===ue&&t[l+1].startsWith("/>")?" ":"";i+=s===Pe?a+lr:f>=0?(r.push(c),a.slice(0,f)+ut+a.slice(f)+re+h):a+re+(f===-2?l:h)}return[Xt(t,i+(t[n]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},Te=class t{constructor({strings:e,_$litType$:n},r){let o;this.parts=[];let i=0,s=0,l=e.length-1,a=this.parts,[c,d]=Zt(e,n);if(this.el=t.createElement(c,r),de.currentNode=this.el.content,n===2||n===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(o=de.nextNode())!==null&&a.length<l;){if(o.nodeType===1){if(o.hasAttributes())for(let f of o.getAttributeNames())if(f.endsWith(ut)){let m=d[s++],h=o.getAttribute(f).split(re),_=/([.?@])?(.*)/.exec(m);a.push({type:1,index:i,name:_[2],strings:h,ctor:_[1]==="."?Be:_[1]==="?"?Ge:_[1]==="@"?je:he}),o.removeAttribute(f)}else f.startsWith(re)&&(a.push({type:6,index:i}),o.removeAttribute(f));if(qt.test(o.tagName)){let f=o.textContent.split(re),m=f.length-1;if(m>0){o.textContent=He?He.emptyScript:"";for(let h=0;h<m;h++)o.append(f[h],Ee()),de.nextNode(),a.push({type:2,index:++i});o.append(f[m],Ee())}}}else if(o.nodeType===8)if(o.data===dt)a.push({type:2,index:i});else{let f=-1;for(;(f=o.data.indexOf(re,f+1))!==-1;)a.push({type:7,index:i}),f+=re.length-1}i++}}static createElement(e,n){let r=pe.createElement("template");return r.innerHTML=e,r}};function fe(t,e,n=t,r){if(e===j)return e;let o=r!==void 0?n._$Co?.[r]:n._$Cl,i=Ae(e)?void 0:e._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(t),o._$AT(t,n,r)),r!==void 0?(n._$Co??=[])[r]=o:n._$Cl=o),o!==void 0&&(e=fe(t,o._$AS(t,e.values),o,r)),e}var We=class{constructor(e,n){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=n}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:n},parts:r}=this._$AD,o=(e?.creationScope??pe).importNode(n,!0);de.currentNode=o;let i=de.nextNode(),s=0,l=0,a=r[0];for(;a!==void 0;){if(s===a.index){let c;a.type===2?c=new _e(i,i.nextSibling,this,e):a.type===1?c=new a.ctor(i,a.name,a.strings,this,e):a.type===6&&(c=new Ke(i,this,e)),this._$AV.push(c),a=r[++l]}s!==a?.index&&(i=de.nextNode(),s++)}return de.currentNode=pe,o}p(e){let n=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,n),n+=r.strings.length-2):r._$AI(e[n])),n++}},_e=class t{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,n,r,o){this.type=2,this._$AH=T,this._$AN=void 0,this._$AA=e,this._$AB=n,this._$AM=r,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,n=this._$AM;return n!==void 0&&e?.nodeType===11&&(e=n.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,n=this){e=fe(this,e,n),Ae(e)?e===T||e==null||e===""?(this._$AH!==T&&this._$AR(),this._$AH=T):e!==this._$AH&&e!==j&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Yt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==T&&Ae(this._$AH)?this._$AA.nextSibling.data=e:this.T(pe.createTextNode(e)),this._$AH=e}$(e){let{values:n,_$litType$:r}=e,o=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=Te.createElement(Xt(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===o)this._$AH.p(n);else{let i=new We(o,this),s=i.u(this.options);i.p(n),this.T(s),this._$AH=i}}_$AC(e){let n=Kt.get(e.strings);return n===void 0&&Kt.set(e.strings,n=new Te(e)),n}k(e){pt(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,o=0;for(let i of e)o===n.length?n.push(r=new t(this.O(Ee()),this.O(Ee()),this,this.options)):r=n[o],r._$AI(i),o++;o<n.length&&(this._$AR(r&&r._$AB.nextSibling,o),n.length=o)}_$AR(e=this._$AA.nextSibling,n){for(this._$AP?.(!1,!0,n);e!==this._$AB;){let r=Ut(e).nextSibling;Ut(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},he=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,n,r,o,i){this.type=1,this._$AH=T,this._$AN=void 0,this.element=e,this.name=n,this._$AM=o,this.options=i,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=T}_$AI(e,n=this,r,o){let i=this.strings,s=!1;if(i===void 0)e=fe(this,e,n,0),s=!Ae(e)||e!==this._$AH&&e!==j,s&&(this._$AH=e);else{let l=e,a,c;for(e=i[0],a=0;a<i.length-1;a++)c=fe(this,l[r+a],n,a),c===j&&(c=this._$AH[a]),s||=!Ae(c)||c!==this._$AH[a],c===T?e=T:e!==T&&(e+=(c??"")+i[a+1]),this._$AH[a]=c}s&&!o&&this.j(e)}j(e){e===T?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Be=class extends he{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===T?void 0:e}},Ge=class extends he{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==T)}},je=class extends he{constructor(e,n,r,o,i){super(e,n,r,o,i),this.type=5}_$AI(e,n=this){if((e=fe(this,e,n,0)??T)===j)return;let r=this._$AH,o=e===T&&r!==T||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,i=e!==T&&(r===T||o);o&&this.element.removeEventListener(this.name,this,r),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},Ke=class{constructor(e,n,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=n,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){fe(this,e)}},Jt={M:ut,P:re,A:dt,C:1,L:Zt,R:We,D:Yt,V:fe,I:_e,H:he,N:Ge,U:je,B:Be,F:Ke},cr=ct.litHtmlPolyfillSupport;cr?.(Te,_e),(ct.litHtmlVersions??=[]).push("3.3.3");var Qt=(t,e,n)=>{let r=n?.renderBefore??e,o=r._$litPart$;if(o===void 0){let i=n?.renderBefore??null;r._$litPart$=o=new _e(e.insertBefore(Ee(),i),i,void 0,n??{})}return o._$AI(t),o};var ht=globalThis,Q=class extends ne{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let n=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Qt(n,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return j}};Q._$litElement$=!0,Q.finalized=!0,ht.litElementHydrateSupport?.({LitElement:Q});var ur=ht.litElementPolyfillSupport;ur?.({LitElement:Q});(ht.litElementVersions??=[]).push("4.2.2");var{I:Do}=Jt;var Ye=t=>t.strings===void 0;var dr={},en=(t,e=dr)=>t._$AH=e;var Y={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Oe=t=>(...e)=>({_$litDirective$:t,values:e}),we=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,n,r){this._$Ct=e,this._$AM=n,this._$Ci=r}_$AS(e,n){return this.update(e,n)}update(e,n){return this.render(...n)}};var Ce=(t,e)=>{let n=t._$AN;if(n===void 0)return!1;for(let r of n)r._$AO?.(e,!1),Ce(r,e);return!0},qe=t=>{let e,n;do{if((e=t._$AM)===void 0)break;n=e._$AN,n.delete(t),t=e}while(n?.size===0)},tn=t=>{for(let e;e=t._$AM;t=e){let n=e._$AN;if(n===void 0)e._$AN=n=new Set;else if(n.has(t))break;n.add(t),hr(e)}};function pr(t){this._$AN!==void 0?(qe(this),this._$AM=t,tn(this)):this._$AM=t}function fr(t,e=!1,n=0){let r=this._$AH,o=this._$AN;if(o!==void 0&&o.size!==0)if(e)if(Array.isArray(r))for(let i=n;i<r.length;i++)Ce(r[i],!1),qe(r[i]);else r!=null&&(Ce(r,!1),qe(r));else Ce(this,t)}var hr=t=>{t.type==Y.CHILD&&(t._$AP??=fr,t._$AQ??=pr)},Xe=class extends we{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,n,r){super._$AT(e,n,r),tn(this),this.isConnected=e._$AU}_$AO(e,n=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),n&&(Ce(this,e),qe(this))}setValue(e){if(Ye(this._$Ct))this._$Ct._$AI(e,this);else{let n=[...this._$Ct._$AH];n[this._$Ci]=e,this._$Ct._$AI(n,this,0)}}disconnected(){}reconnected(){}};var mr='a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';function gr(t,e,n,r){if(!t.length)return null;let o=t[0],i=t[t.length-1],s=e===null?-1:t.indexOf(e);return s<0?r?null:n?i:o:n&&s===0?i:!n&&s===t.length-1?o:null}function nn(t){return[...t.querySelectorAll(mr)].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length>0&&!e.closest("[inert]"))}function rn(t){return t.getRootNode().activeElement??null}function gt(t,e){if(t.key!=="Tab"||t.altKey||t.ctrlKey||t.metaKey)return;let n=nn(e),r=rn(e),o=!!r&&r!==e&&e.contains(r),i=n.length?gr(n,o?r:null,t.shiftKey,o):e;i&&(t.preventDefault(),i.focus())}function br(t=document){let e=t.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}function xr(t){return t.hasAttribute("tabindex")?t:nn(t)[0]??null}var mt=class extends Xe{box=null;back=null;onKey=e=>{this.box&&gt(e,this.box)};constructor(e){if(super(e),e.type!==Y.ELEMENT)throw new Error("modalFocus() goes on the dialog element")}render(){return T}update(e){let n=e.element;return n!==this.box&&(this.release(!1),this.box=n,this.back=br(),n.addEventListener("keydown",this.onKey),requestAnimationFrame(()=>{if(this.box!==n||!n.isConnected)return;let r=rn(n);(!r||r===n||!n.contains(r))&&xr(n)?.focus()})),T}release(e){this.box?.removeEventListener("keydown",this.onKey);let n=this.back;this.box=null,this.back=null,e&&n?.isConnected&&n.focus()}disconnected(){this.release(!0)}reconnected(){}},on=Oe(mt);var sn=Oe(class extends we{constructor(t){if(super(t),t.type!==Y.PROPERTY&&t.type!==Y.ATTRIBUTE&&t.type!==Y.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Ye(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===j||e===T)return e;let n=t.element,r=t.name;if(t.type===Y.PROPERTY){if(e===n[r])return j}else if(t.type===Y.BOOLEAN_ATTRIBUTE){if(!!e===n.hasAttribute(r))return j}else if(t.type===Y.ATTRIBUTE&&n.getAttribute(r)===e+"")return j;return en(t),e}});var Ze=class{waiting=[];onChange=null;get current(){return this.waiting[0]?.req??null}ask(e){return new Promise(n=>{this.waiting.push({req:e,resolve:n}),this.waiting.length===1&&this.onChange?.()})}answer(e,n=""){let r=this.waiting.shift();r&&(r.resolve({ok:e,value:n}),this.onChange?.())}},an=globalThis;function ln(t){an.__fp3dAskFactory||(an.__fp3dAskFactory=t)}var cn=J`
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
`;var yr={1:4,2:8,3:12,4:16,5:20,6:24,8:32},_r={control:6,card:8,pill:999},wr={section:18,card:15,body:14,hint:12,label:12},kr=44;function un(){let t=[];for(let[e,n]of Object.entries(yr))t.push(`--fp3d-space-${e}: ${n}px;`);for(let[e,n]of Object.entries(_r))t.push(`--fp3d-radius-${e}: ${n}px;`);for(let[e,n]of Object.entries(wr))t.push(`--fp3d-type-${e}: ${n}px;`);return t.push(`--fp3d-touch: ${kr}px;`),t.join(`
`)}var bt={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},vr=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"focus",base:"neon",group:"neon",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",base:"neon",group:"neon",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"realistic",base:"realistic",group:"homely",aliases:["realistic","real","photo"]},{id:"cozy",base:"day",group:"homely",...bt,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",base:"neon",group:"homely",...bt,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",base:"neon",group:"homely",...bt,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",base:"day",group:"designed",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",base:"day",group:"designed",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",base:"day",group:"designed",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var ai=new Map(vr.map(t=>[t.id,t]));var xt={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},dn={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},pn={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function yt(t){let e=n=>n.replace(/[A-Z]/g,r=>`-${r.toLowerCase()}`);return Object.entries(t).map(([n,r])=>`--fp3d-s-${e(n)}: ${r};`).join(`
`)}var fn=t=>t.replace(/[A-Z]/g,e=>`-${e.toLowerCase()}`),Rr=Object.keys(xt).filter(t=>t!=="colorScheme").map(t=>`--fp3d-${fn(t)}: var(--fp3d-s-${fn(t)}, ${xt[t]});`).join(`
`),Sr=un(),Je=J`
  :host {
    ${ce(Rr)}
    ${ce(Sr)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${ce(yt(dn))}
  }
  :host([contrast]) {
    ${ce(yt(pn))}
  }
`,Qe=J`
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
  ${cn}
`;var hn="fp3d-ask-dialog";function $r(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function wt(t=typeof document>"u"?null:document.activeElement){let e=null;for(let n=t;n;n=n.shadowRoot?.activeElement??null)n.hasAttribute("contrast")?e="contrast":n.hasAttribute("light")&&(e="light");return e}function mn(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function Mr(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var _t=class extends Q{queue=new Ze;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let n=this.queue.current;if(n){if(e&&n.matches&&!n.matches(this.typed)){this.showWrong();return}this.queue.answer(e||n.cancel===void 0,n.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):gt(e,e.currentTarget)}willUpdate(){let e=this.queue.current;if(e!==this.shown){if(e&&!this.shown){this.returnFocus=$r();let n=wt();this.toggleAttribute("light",n==="light"),this.toggleAttribute("contrast",n==="contrast")}this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e)}}backRelease=null;updated(){let e=this.queue.current,n=globalThis.__fp3dNavOpen;if(e&&!this.backRelease&&n)this.backRelease=n(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let o=this.backRelease;this.backRelease=null,o()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let r=this.renderRoot.querySelector("input");r?(r.focus(),r.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?D`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${n=>this.key(n)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?D`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:T}
        ${e.input!==void 0?D`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${sn(this.typed)} @input=${n=>{this.typed=n.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?D`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:T}`:T}
        <div class="buttons">
          ${e.cancel!==void 0?D`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:T}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:T}static styles=[Je,Qe,J`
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
    `]};De(hn,_t);var Ie=null;ln(()=>typeof document>"u"?null:{ask(t){Ie??=document.createElement(hn);let e=Mr();return Ie.parentNode!==e&&!Ie.queue?.current&&e.appendChild(Ie),Ie.ask(t)}});var gn=null;typeof document<"u"&&document.addEventListener("pointerdown",t=>gn=t.composedPath()[0]??null,!0);function Pr(t,e,n){return t===e&&(n===null||n===e)}var bn=t=>Pr(t.target,t.currentTarget,gn);var Er=new Map;var Ar=new Map;function Tr(t){return Array.isArray(t.parts)}function xn(t){return t.startsWith("pack:")}function et(t){if(!xn(t))return;let e=Er.get(t);return Ar.get(t)??(e&&Tr(e)?e:void 0)}var Cr={type:"none",pitch:35,overhang:.4},Fi={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...Cr}};var yn=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);function _n(t){return yn.has(t)||!!et(t)?.light}var Or=new Set([...yn,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);var Ir=["interior","front","front_glass","sidelight","sidelights","glass","sliding","passage"],Lr=["standard","bars","glass_wall"],Fr=["sectional","up_and_over","roller"];function wn(t,e){return t.type==="garage"?t.style&&Fr.includes(t.style)?t.style:"sectional":t.type==="door"?t.style&&Ir.includes(t.style)?t.style:e?"front":"interior":t.style&&Lr.includes(t.style)?t.style:"standard"}function kn(t,e,n,r){if(e!=="sidelight"&&e!=="sidelights")return null;let o=e==="sidelights",i=t-.04,s=Math.min(1.05,Math.max(.6,i-(o?.6:.3))),l=(i-s)/(o?2:1),a=r.sidelight_width??l,c=o?r.sidelight_width2??r.sidelight_width??l:0;a=Math.max(.1,a),c=o?Math.max(.1,c):0;let d=i-.5;if(a+c>d){let m=Math.max(0,d)/(a+c);a*=m,c*=m}return o?{panels:[[.02,.02+a],[t-.02-c,t-.02]],x0:.02+a,x1:t-.02-c}:(n?!!r.sidelight_hinge:!r.sidelight_hinge)?{panels:[[.02,.02+a]],x0:.02+a,x1:t-.02}:{panels:[[t-.02-a,t-.02]],x0:.02,x1:t-.02-a}}function vn(t){return t==="front"||t==="front_glass"||t==="sidelight"||t==="sidelights"}function me(t){let e=0;for(let n=0;n<t.length;n++){let[r,o]=t[n],[i,s]=t[(n+1)%t.length];e+=r*s-i*o}return e/2}function Rn(t){return Math.abs(me(t))}function kt(t,e){let n=1/0;for(let r=0;r<e.length;r++){let o=e[r],i=e[(r+1)%e.length],s=i[0]-o[0],l=i[1]-o[1],a=s*s+l*l,c=a>0?Math.max(0,Math.min(1,((t[0]-o[0])*s+(t[1]-o[1])*l)/a)):0;n=Math.min(n,Math.hypot(t[0]-o[0]-c*s,t[1]-o[1]-c*l))}return n}function vt(t){let e=zr(t);if(t.length<3||oe(e,t)&&kt(e,t)>=.6)return e;let n=t.map(f=>f[0]),r=t.map(f=>f[1]),[o,i,s,l]=[Math.min(...n),Math.max(...n),Math.min(...r),Math.max(...r)],a=24,c=e,d=oe(e,t)?kt(e,t):-1;for(let f=0;f<=a;f++)for(let m=0;m<=a;m++){let h=[o+(i-o)*f/a,s+(l-s)*m/a];if(!oe(h,t))continue;let _=kt(h,t);_>d+1e-9&&([c,d]=[h,_])}return c}function zr(t){let e=me(t);if(Math.abs(e)<1e-9){let o=t.length||1;return[t.reduce((i,s)=>i+s[0],0)/o,t.reduce((i,s)=>i+s[1],0)/o]}let n=0,r=0;for(let o=0;o<t.length;o++){let[i,s]=t[o],[l,a]=t[(o+1)%t.length],c=i*a-l*s;n+=(i+l)*c,r+=(s+a)*c}return[n/(6*e),r/(6*e)]}function oe(t,e){let n=!1;for(let r=0,o=e.length-1;r<e.length;o=r++){let[i,s]=e[r],[l,a]=e[o];s>t[1]!=a>t[1]&&t[0]<(l-i)*(t[1]-s)/(a-s)+i&&(n=!n)}return n}var N=(t,e)=>[t[0]-e[0],t[1]-e[1]],ee=(t,e)=>[t[0]+e[0],t[1]+e[1]],K=(t,e)=>[t[0]*e,t[1]*e],ke=(t,e)=>t[0]*e[0]+t[1]*e[1],ge=(t,e)=>t[0]*e[1]-t[1]*e[0],Le=t=>Math.hypot(t[0],t[1]),q=t=>{let e=Le(t)||1;return[t[0]/e,t[1]/e]},Rt=t=>[-t[1],t[0]],Sn=t=>[t[1],-t[0]];function tt(t,e,n=[]){let r=e.eps??.005,o=[],i=n.filter(u=>Math.hypot(u.b[0]-u.a[0],u.b[1]-u.a[1])>.05),s=[],l=u=>{for(let p=0;p<s.length;p++)if(Math.abs(s[p][0]-u[0])<=r&&Math.abs(s[p][1]-u[1])<=r)return p;return s.push([u[0],u[1]]),s.length-1},a=[];for(let u of t){let p=u.points;if(p.length<3||Math.abs(me(p))<1e-6)continue;let g=me(p)>0,y=p.map(l);for(let R=0;R<p.length;R++){let z=y[R],I=y[(R+1)%p.length];z!==I&&a.push(g?{u:z,v:I,room:u.id,edge:R,forward:!0}:{u:I,v:z,room:u.id,edge:R,forward:!1})}}let c=i.map(u=>[l(u.a),l(u.b)]),d=new Set;for(let u of t){let p=u.points;p.length<3||(u.wall_splits??[]).forEach((g,y)=>{if(!g||y>=p.length)return;let R=p[y],z=N(p[(y+1)%p.length],R),I=Le(z);for(let G of g)G>r&&G<I-r&&d.add(l(ee(R,K(z,G/I))))})}let f=[];for(let u of a){let p=s[u.u],g=s[u.v],y=N(g,p),R=Le(y),z=K(y,1/R),I=[];for(let L=0;L<s.length;L++){if(L===u.u||L===u.v)continue;let U=N(s[L],p),H=ke(U,z);H<=r||H>=R-r||Math.abs(ge(z,U))<=r&&I.push({t:H,id:L})}I.sort((L,U)=>L.t-U.t);let G=[{t:0,id:u.u},...I,{t:R,id:u.v}];for(let L=0;L+1<G.length;L++){let U=G[L],H=G[L+1],be=u.forward?U.t:R-H.t,xe=u.forward?H.t:R-U.t;f.push({u:U.id,v:H.id,room:u.room,edge:u.edge,t0:be,t1:xe})}}let m=new Map;for(let u of f){let p=u.u<u.v?`${u.u}-${u.v}`:`${u.v}-${u.u}`,g=m.get(p);g||m.set(p,g=[]),g.push(u)}let h=u=>({room_id:u.room,edge:u.edge,t0:u.t0,t1:u.t1}),_=new Map;for(let u of f){let p=`${u.room}:${u.edge}`;_.set(p,[..._.get(p)??[],u.t0].sort((g,y)=>g-y))}let P=u=>{let p=t.find(y=>y.id===u.room)?.wall_heights?.[u.edge];if(!Array.isArray(p))return p;let g=_.get(`${u.room}:${u.edge}`)??[];return p[g.indexOf(u.t0)]??null},x=u=>{let p=u.map(P).filter(y=>typeof y=="number"&&y>0);if(p.length)return Math.min(...p);let g=u.map(y=>t.find(R=>R.id===y.room)?.ceiling_height);return g.every(y=>typeof y=="number"&&y>0)?Math.max(...g):void 0},A=u=>{let p=u.map(g=>t.find(y=>y.id===g.room)?.wall_thickness?.[g.edge]).filter(g=>typeof g=="number"&&g>0);return p.length?Math.max(...p):void 0},$=u=>{for(let p of u){let g=t.find(I=>I.id===p.room),y=g?.wall_slopes?.[p.edge];if(!g||!y)continue;let R=g.points[p.edge],z=g.points[(p.edge+1)%g.points.length];return{p:[R[0],R[1]],q:[z[0],z[1]],h0:Math.max(.05,y[0]),h1:Math.max(.05,y[1])}}},k=u=>u.some(p=>P(p)===0),C=u=>{let p=$(u);return p?{height:Math.max(p.h0,p.h1),slope:p}:{height:x(u)}},w=[],O=[],b=[];for(let u of m.values()){let p=u[0],g=u.find(y=>y!==p&&y.u===p.v&&y.v===p.u&&y.room!==p.room);for(let y of u)y!==p&&y!==g&&y.room!==p.room&&o.push(`overlap:${p.room}:${y.room}`);if(k(g?[p,g]:[p])){g&&w.push([p.room,g.room]),O.push(g?[h(p),h(g)]:[h(p)]);continue}if(g){let y=A([p,g])??e.interior;b.push({a:p.u,b:p.v,left:y/2,right:y/2,exterior:!1,roomLeft:p.room,roomRight:g.room,sources:[h(p),h(g)],...C([p,g])})}else b.push({a:p.u,b:p.v,left:0,right:A([p])??e.exterior,exterior:!0,roomLeft:p.room,roomRight:null,sources:[h(p)],...C([p])})}let S=u=>q(N(s[u.b],s[u.a])),M=new Set;for(let u of b){if(u.exterior||u.free)continue;let p=new Set;for(let y of[u.a,u.b])for(let R of b)!R.exterior||R.free||R.a!==y&&R.b!==y||Math.abs(ge(S(u),S(R)))>1e-6||(R.roomLeft===u.roomLeft?p.add("left"):R.roomLeft===u.roomRight&&p.add("right"));if(p.size!==1)continue;let g=u.left+u.right;p.has("left")?(u.left=0,u.right=g):(u.left=g,u.right=0),M.add(u)}for(let u of[...M]){let p=[u];for(;p.length;){let g=p.pop();for(let y of[g.a,g.b])for(let R of b){if(R===g||R.exterior||R.free||M.has(R)||R.a!==y&&R.b!==y||Math.abs(ge(S(g),S(R)))>1e-6)continue;let z=R.left+R.right,I=g.right===0==ke(S(g),S(R))>0;R.left=I?z:0,R.right=I?0:z,M.add(R),p.push(R)}}}i.forEach((u,p)=>{let[g,y]=c[p];if(g===y)return;let R=[(u.a[0]+u.b[0])/2,(u.a[1]+u.b[1])/2],z=t.find(L=>L.points.length>=3&&oe(R,L.points))?.id??null,I=(u.thickness??e.interior)/2,G=typeof u.height=="number"&&u.height>0?u.height:void 0;b.push({free:u.id,a:g,b:y,left:I,right:I,exterior:!1,roomLeft:z,roomRight:z,sources:[],height:G})}),b=Vr(b,s,d);let E=Ur(b,s);return{walls:b.map((u,p)=>{let g=s[u.a],y=s[u.b],R=E.get(`${p}:a`),z=E.get(`${p}:b`),I=Hr([R.right,z.left,y,z.right,R.left,g],1e-6);return{id:Dr(g,y),a:[g[0],g[1]],b:[y[0],y[1]],left:u.left,right:u.right,exterior:u.exterior,roomLeft:u.roomLeft,roomRight:u.roomRight,sources:u.sources,footprint:I,...u.free?{free:u.free}:{},...u.height!==void 0?{height:u.height}:{},...u.slope?{slope:u.slope}:{}}}),warnings:[...new Set(o)],open:w,noWalls:O,parts:_}}function Dr(t,e){let n=i=>Math.round(i*100),[r,o]=t[0]<e[0]||t[0]===e[0]&&t[1]<=e[1]?[t,e]:[e,t];return`w_${n(r[0])}_${n(r[1])}_${n(o[0])}_${n(o[1])}`}function $n(t){return{...t,a:t.b,b:t.a,left:t.right,right:t.left,roomLeft:t.roomRight,roomRight:t.roomLeft}}function Vr(t,e,n=new Set){let r=t.slice(),o=!0;for(;o;){o=!1;let i=new Map;r.forEach((s,l)=>{for(let a of[s.a,s.b]){let c=i.get(a);c||i.set(a,c=[]),c.push(l)}});for(let[s,l]of i){if(l.length!==2||n.has(s))continue;let a=r[l[0]],c=r[l[1]];if(a.b!==s&&(a=$n(a)),c.a!==s&&(c=$n(c)),a.a===c.b)continue;let d=q(N(e[a.b],e[a.a])),f=q(N(e[c.b],e[c.a]));if(Math.abs(ge(d,f))>1e-6||ke(d,f)<=0||a.free||c.free||a.height!==c.height||a.slope||c.slope||a.exterior!==c.exterior||a.roomLeft!==c.roomLeft||a.roomRight!==c.roomRight||Math.abs(a.left-c.left)>1e-9||Math.abs(a.right-c.right)>1e-9)continue;let m={...a,b:c.b,sources:Nr(a.sources,c.sources)},h=r.filter((_,P)=>P!==l[0]&&P!==l[1]);h.push(m),r.length=0,r.push(...h),o=!0;break}}return r}function Nr(t,e){let n=t.map(r=>({...r}));for(let r of e){let o=n.find(i=>i.room_id===r.room_id&&i.edge===r.edge&&(Math.abs(i.t1-r.t0)<1e-6||Math.abs(r.t1-i.t0)<1e-6));o?(o.t0=Math.min(o.t0,r.t0),o.t1=Math.max(o.t1,r.t1)):n.push({...r})}return n}function Ur(t,e){let n=new Map;t.forEach((o,i)=>{let s=q(N(e[o.b],e[o.a])),l=[[o.a,{key:`${i}:a`,d:s,left:o.left,right:o.right,angle:Math.atan2(s[1],s[0])}],[o.b,{key:`${i}:b`,d:K(s,-1),left:o.right,right:o.left,angle:Math.atan2(-s[1],-s[0])}]];for(let[a,c]of l){let d=n.get(a);d||n.set(a,d=[]),d.push(c)}});let r=new Map;for(let[o,i]of n){let s=e[o];i.sort((c,d)=>c.angle-d.angle);let l=c=>({left:ee(s,K(Rt(c.d),c.left)),right:ee(s,K(Sn(c.d),c.right))});for(let c of i)r.set(c.key,l(c));if(i.length<2)continue;let a=4*Math.max(...i.map(c=>Math.max(c.left,c.right)))+1e-9;for(let c=0;c<i.length;c++){let d=i[c],f=i[(c+1)%i.length],m=ee(s,K(Rt(d.d),d.left)),h=ee(s,K(Sn(f.d),f.right)),_=ge(d.d,f.d);if(Math.abs(_)<1e-4)continue;let P=ge(N(h,m),f.d)/_,x=ee(m,K(d.d,P));Le(N(x,s))>a||(r.get(d.key).left=x,r.get(f.key).right=x)}}return r}function Hr(t,e){let n=t.filter((o,i)=>Le(N(o,t[(i+1)%t.length]))>e),r=!0;for(;r&&n.length>3;){r=!1;for(let o=0;o<n.length;o++){let i=n[(o+n.length-1)%n.length],s=n[o],l=n[(o+1)%n.length],a=N(s,i),c=N(l,s);if(Math.abs(ge(q(a),q(c)))<1e-7&&ke(a,c)>0){n=n.filter((d,f)=>f!==o),r=!0;break}}}return n}function le(t,e,n){let r=t.points[e],o=t.points[(e+1)%t.points.length],i=q(N(o,r));return ee(r,K(i,n))}function Wr(t,e){let n=N(t.b,t.a),r=Rt(q(n)),o=l=>e.some(a=>a.points.length>=3&&oe(l,a.points)),i=0,s=0;for(let l of[.2,.5,.8]){let a=ee(t.a,K(n,l));o(ee(a,K(r,t.left+.2)))&&i++,o(N(a,K(r,t.right+.2)))&&s++}return i>=2&&s===0?!0:s>=2&&i===0?!1:null}function Mn(t,e,n,r){let o=t.wall?n.find(s=>s.id===t.wall):void 0;if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return!1;let i=(o.thickness??r)/2;return Wr({a:o.a,b:o.b,left:i,right:i},e)===!1}function Pn(t,e,n){if(t.wall){let o=n.find(l=>l.id===t.wall);if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return null;let i=q(N(o.b,o.a));return{room:{id:t.room_id,name:"",area_id:null,points:[o.a,o.b,ee(o.a,[-i[1],i[0]])]},edge:0}}let r=e.find(o=>o.id===t.room_id);return r&&t.edge<r.points.length?{room:r,edge:t.edge}:null}function En(t,e,n){if(!e.wall)return Br(t,n.room,n.edge,e.offset);let r=t.find(i=>i.free===e.wall);if(!r)return null;let o=le(n.room,0,e.offset);return{wall:r,s:ke(N(o,r.a),q(N(r.b,r.a)))}}function Br(t,e,n,r){for(let o of t){if(!o.sources.find(l=>l.room_id===e.id&&l.edge===n&&r>=l.t0-1e-6&&r<=l.t1+1e-6))continue;let s=le(e,n,r);return{wall:o,s:ke(N(s,o.a),q(N(o.b,o.a)))}}return null}function An(t,e,n,r,o){let i=o??tt(t.rooms,e,t.walls??[]).walls,s=[];for(let l of t.openings){let a=Pn(l,t.rooms,t.walls??[]);if(!a)continue;let{room:c,edge:d}=a,f=En(i,l,a),m=le(c,d,l.offset-l.width/2),h=le(c,d,l.offset+l.width/2),_=(h[0]-m[0])/(l.width||1),P=(h[1]-m[1])/(l.width||1),x=(me(c.points)>=0?1:-1)*(Mn(l,t.rooms,t.walls??[],e.interior)?-1:1),A=[-P*x,_*x],$=[.06,.06];f&&($=f.wall.free||f.wall.roomLeft===c.id?[f.wall.left,f.wall.right]:[f.wall.right,f.wall.left]);let k=(E,v)=>[E[0]+A[0]*v,E[1]+A[1]*v],C=wn(l,f?.wall.exterior??!1),w=($[0]-$[1])/2,O=[],b=[],S=[];if(l.type==="garage"&&C==="roller"){let E=l.blind_side==="inside",v=E?$[0]:-$[1],u=E?.24:-.24,p=.07,g=le(c,d,l.offset-l.width/2-p),y=le(c,d,l.offset+l.width/2+p);O.push([k(m,E?v-.04:v+.04),k(h,E?v-.04:v+.04)],[k(g,v),k(y,v)],[k(g,v+u),k(y,v+u)],[k(g,v),k(g,v+u)],[k(y,v),k(y,v+u)])}else if(l.type==="garage"){let E=k(m,$[0]-.04),v=k(h,$[0]-.04);O.push([E,v]),b.push([E,k(m,$[0]+Math.min(2,l.height))],[v,k(h,$[0]+Math.min(2,l.height))])}else if(l.type==="door"){let E=l.swing==="out",v=E?-$[1]:$[0],u=l.hinge==="left"==x>0,p=l.leaves===2,g=m,y=h,R=kn(l.width,C,u,l);if(R){let L=U=>U<=.02?m:U>=l.width-.02?h:le(c,d,l.offset-l.width/2+U);g=L(R.x0),y=L(R.x1);for(let[U,H]of R.panels)O.push([k(L(U),w+.035),k(L(H),w+.035)],[k(L(U),w-.035),k(L(H),w-.035)])}let z=[(g[0]+y[0])/2,(g[1]+y[1])/2],I=(p?.5:1)*Math.hypot(y[0]-g[0],y[1]-g[1]),G=(L,U)=>{let H=k(L,v),be=k(U,v),xe=k(L,v+(E?-I:I)),Xn=(xe[0]-H[0])*(be[1]-H[1])-(xe[1]-H[1])*(be[0]-H[0]);S.push({d:`M${H[0]} ${H[1]}L${xe[0]} ${xe[1]}A${I} ${I} 0 0 ${Xn>0?1:0} ${be[0]} ${be[1]}`,r:I})};C==="passage"?b.push([k(m,w),k(h,w)]):C==="sliding"?O.push([k(g,v),k(y,v)]):p?(G(g,z),G(y,z)):G(u?g:y,u?y:g)}else if(O.push([k(m,w+.035),k(h,w+.035)],[k(m,w-.035),k(h,w-.035)]),l.leaves===2){let E=[(m[0]+h[0])/2,(m[1]+h[1])/2];O.push([k(E,$[0]),k(E,-$[1])])}let M=r.get(l.id);s.push({id:l.id,type:l.type,front:l.type==="door"&&vn(C),gap:[k(m,$[0]+.01),k(h,$[0]+.01),k(h,-$[1]-.01),k(m,-$[1]-.01)],lines:O,dashed:b,arcs:S,hit:[k(m,w),k(h,w)],pick:n.get(l.id)??null,open:!!M?.sensed&&(M.open>.05||(M.open2??0)>.05||M.tilt>.05||(M.tilt2??0)>.05||l.type==="garage"&&M.cover!==null&&M.cover<.95),covered:!!M&&l.type!=="garage"&&M.cover!==null&&M.cover>.5})}return s}function Tn(t,e){return String(Number(t.toFixed(e)))}function St(t,e=2){let n=t<0?"-":"",r=Math.round(Math.abs(t)/.0254*(e>=2?10:1))/(e>=2?10:1),o=Math.floor(r/12+1e-9),i=r-o*12,s=Tn(i,e>=2?1:0);return o?i<.05?`${n}${o}'`:`${n}${o}' ${s}"`:`${n}${s}"`}function On(t,e,n){return e==="imperial"?`${Tn(t/(.3048*.3048),1)} ft\xB2`:`${n(t)} m\xB2`}function te(t,e=!0){let n=t.map(([r,o],i)=>i?["L",r,o]:["M",r,o]);return e&&n.length&&n.push(["Z"]),n}function X(t,e,n,r){return[["M",t,e],["L",n,r]]}function $t(t,e,n,r,o){let i=Math.max(1,Math.ceil(Math.abs(o)/(Math.PI/2)-1e-9)),s=o/i,l=4/3*Math.tan(s/4),a=[],c=r;for(let d=0;d<i;d++){let f=c+s,[m,h]=[t+n*Math.cos(c),e+n*Math.sin(c)],[_,P]=[t+n*Math.cos(f),e+n*Math.sin(f)];a.push(["C",m-l*n*Math.sin(c),h+l*n*Math.cos(c),_+l*n*Math.sin(f),P-l*n*Math.cos(f),_,P]),c=f}return a}function Cn(t,e,n){return[["M",t+n,e],...$t(t,e,n,0,2*Math.PI),["Z"]]}var Kr=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],Yr=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];function ve(t,e,n=!1){let r=n?Yr:Kr,o=0;for(let i of t){let s=i.codePointAt(0);o+=s>=32&&s<=126?r[s-32]:556}return o/1e3*e}var Fe=[50,100,200,500],F=10,Vn=26,Mt=110,In=22,qr=8,Xr=15,B="#1d1f23",Ln="#2b2d31",Zr="#7a7f88",Fn="#f6f6f4";function Jr(t,e){let[n,r]=t==="a3"?[297,420]:[210,297];return e==="portrait"?{w:n,h:r}:{w:r,h:n}}function Nn(t,e){return{x0:F+4,y0:F+4,x1:t-F-4,y1:e-F-Vn-4}}function Qr(t,e){let n=[...t.rooms.filter(i=>i.points.length>=3).flatMap(i=>i.points),...e.flatMap(i=>i.footprint)];if(!n.length)return null;let r=n.map(i=>i[0]),o=n.map(i=>i[1]);return{x0:Math.min(...r),z0:Math.min(...o),x1:Math.max(...r),z1:Math.max(...o)}}function zn(t,e,n){let r=1e3/e,o=Nn(n.w,n.h);return(t.x1-t.x0)*r+2*In<=o.x1-o.x0&&(t.z1-t.z0)*r+2*In<=o.y1-o.y0}function eo(t,e,n){if(e!=="auto")return{scale:e,fits:!t||zn(t,e,n)};if(!t)return{scale:100,fits:!0};for(let r of Fe)if(zn(t,r,n))return{scale:r,fits:!0};return{scale:Fe[Fe.length-1],fits:!1}}var Z=(t,e)=>t[0]*e[0]+t[1]*e[1],se=(t,e)=>[t[0]-e[0],t[1]-e[1]],ie=(t,e,n,r=[0,0],o=0)=>[t[0]+e[0]*n+r[0]*o,t[1]+e[1]*n+r[1]*o];function to(t){let e=[];for(let n of t){if(!n.exterior||n.free)continue;let r=Math.hypot(n.b[0]-n.a[0],n.b[1]-n.a[1]);if(r<.05)continue;let o=[(n.b[0]-n.a[0])/r,(n.b[1]-n.a[1])/r],i=[o[1],-o[0]],s=ie(n.a,o,0,i,n.right),l=n.footprint.filter(c=>Math.abs(Z(se(c,n.a),i)-n.right)<.005).map(c=>Z(se(c,s),o)),a=l.length>=2?l:[0,r];e.push({o:s,u:o,n:i,s0:Math.min(...a),s1:Math.max(...a),depth:n.left+n.right})}for(let n=!0;n;){n=!1;for(let r=0;r<e.length&&!n;r++)for(let o=r+1;o<e.length&&!n;o++){let i=e[r],s=e[o];if(Z(i.u,s.u)<.9999||Math.abs(Z(se(s.o,i.o),i.n))>.01)continue;let l=Z(se(ie(s.o,s.u,s.s0),i.o),i.u),a=Z(se(ie(s.o,s.u,s.s1),i.o),i.u);Math.min(l,a)>i.s1+.02||Math.max(l,a)<i.s0-.02||(e[r]={...i,s0:Math.min(i.s0,l,a),s1:Math.max(i.s1,l,a),depth:Math.max(i.depth,s.depth)},e.splice(o,1),n=!0)}}return e}function no(t,e){let n=[t.s0,t.s1];for(let r of e){let o=Z(se(r.mid,t.o),t.n),i=Z(se(r.mid,t.o),t.u);if(!(o>.02||o<-t.depth-.05||i<t.s0-.01||i>t.s1+.01))for(let s of r.ends)n.push(Math.min(t.s1,Math.max(t.s0,Z(se(s,t.o),t.u))))}return n.sort((r,o)=>r-o),n.filter((r,o)=>o===0||r-n[o-1]>.005)}function ro(t){if(t.length!==4)return null;let e=t.map((r,o)=>se(t[(o+1)%4],r)),n=e.map(r=>Math.hypot(r[0],r[1]));if(n.some(r=>r<.05))return null;for(let r=0;r<4;r++)if(Math.abs(Z(e[r],e[(r+1)%4])/(n[r]*n[(r+1)%4]))>.01)return null;return[n[0],n[1]]}function oo(t){let e=t.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi)?.map(Number)??[];return e.length!==11?null:{h:[e[0],e[1]],leaf:[e[2],e[3]],f:[e[9],e[10]],sweep:e[8]===1}}function Un(t,e,n){let{w:r,h:o}=Jr(n.paper,n.orientation),i={exterior:t.settings.wall_exterior,interior:t.settings.wall_interior},s=tt(e.rooms,i,e.walls??[]).walls,l=Qr(e,s),{scale:a,fits:c}=eo(l,n.scale,{w:r,h:o}),d=1e3/a,f=Nn(r,o),m=l?(l.x0+l.x1)/2:0,h=l?(l.z0+l.z1)/2:0,_=(f.x0+f.x1)/2,P=(f.y0+f.y1)/2,x=b=>[_+(b[0]-m)*d,P+(b[1]-h)*d],A=[],$=(b,S)=>A.push({k:"path",d:b,...S}),k=(b,S,M,E,v={})=>A.push({k:"text",x:b,y:S,text:M,size:E,anchor:"middle",color:B,...v}),C=b=>n.unit==="imperial"?St(b,1):n.num(b,2);for(let b of e.rooms)b.points.length>=3&&$(te(b.points.map(x)),{fill:Fn});if(n.furniture){let b=e.rooms.filter(S=>S.points.length>=3);for(let S of e.furniture){if(!(S.w>=.1&&S.d>=.1)||S.w*S.d<.03||_n(S.type)||!b.some(p=>oe([S.x,S.z],p.points)))continue;let M=S.rotation*Math.PI/180,[E,v]=[Math.cos(M),Math.sin(M)],u=[[-S.w/2,-S.d/2],[S.w/2,-S.d/2],[S.w/2,S.d/2],[-S.w/2,S.d/2]].map(([p,g])=>[S.x+p*E-g*v,S.z+p*v+g*E]);$(te(u.map(x)),{stroke:Zr,width:.18})}}for(let b of s)$(te(b.footprint.map(x)),{fill:Ln});let w=An(e,i,new Map,new Map,s);for(let b of w){let S=b.gap.map(x);$(te(S),{fill:"#ffffff"}),$([...X(...S[0],...S[3]),...X(...S[1],...S[2])],{stroke:Ln,width:.25});for(let[M,E]of b.lines)$(X(...x(M),...x(E)),{stroke:B,width:.2});for(let[M,E]of b.dashed)$(X(...x(M),...x(E)),{stroke:B,width:.18,dash:[1.2,.8]});for(let M of b.arcs){let E=oo(M.d);if(!E)continue;let[v,u,p]=[x(E.h),x(E.leaf),x(E.f)],g=Math.hypot(u[0]-v[0],u[1]-v[1]),y=Math.atan2(u[1]-v[1],u[0]-v[0]),R=Math.atan2(p[1]-v[1],p[0]-v[0])-y;if(E.sweep)for(;R<=0;)R+=2*Math.PI;else for(;R>=0;)R-=2*Math.PI;$(X(...v,...u),{stroke:B,width:.25}),$([["M",...u],...$t(v[0],v[1],g,y,R)],{stroke:B,width:.13})}}for(let b of e.rooms){if(b.points.length<3)continue;let S=b.label_offset?vt(b.points).map((g,y)=>g+b.label_offset[y]):vt(b.points),[M,E]=x(S),v=ro(b.points),u=[[b.name,3,!0],[On(Rn(b.points),n.unit,g=>n.num(g,1)),2.4,!1]];v&&u.push([`${C(v[0])} \xD7 ${C(v[1])}`,2.2,!1]);let p=E-(u.length-1)*3.2/2+1;for(let[g,y,R]of u)k(M,p,g,y,{bold:R,halo:Fn}),p+=3.4}let O=w.map(b=>({ends:[b.gap[0],b.gap[1]],mid:[(b.hit[0][0]+b.hit[1][0])/2,(b.hit[0][1]+b.hit[1][1])/2]}));for(let b of to(s)){let S=no(b,O);(S.length>2?[S,[b.s0,b.s1]]:[S]).forEach((E,v)=>io(b,E,(v?Xr:qr)/d,d,x,$,k,C))}return so(A,r,o,a,n,e.name,t.settings.north??0),{sheet:{w:r,h:o,title:`${n.home} \u2013 ${e.name}`,items:A},scale:a,fits:c}}function io(t,e,n,r,o,i,s,l){let a=1.5/r,c=1.5/r;i(X(...o(ie(t.o,t.u,e[0],t.n,n)),...o(ie(t.o,t.u,e[e.length-1],t.n,n))),{stroke:B,width:.15});let d=1.2/r,f=[(t.u[0]+t.n[0])*Math.SQRT1_2,(t.u[1]+t.n[1])*Math.SQRT1_2];for(let A of e){i(X(...o(ie(t.o,t.u,A,t.n,a)),...o(ie(t.o,t.u,A,t.n,n+c))),{stroke:B,width:.1});let $=ie(t.o,t.u,A,t.n,n);i(X(...o([$[0]-f[0]*d,$[1]-f[1]*d]),...o([$[0]+f[0]*d,$[1]+f[1]*d])),{stroke:B,width:.35})}let m=Math.atan2(t.u[1],t.u[0])*180/Math.PI;m>90.01?m-=180:m<=-89.99&&(m+=180);let h=m*Math.PI/180,_=[Math.sin(h),-Math.cos(h)],P=2.2,x=Z(_,t.n)>0;for(let A=1;A<e.length;A++){let $=e[A]-e[A-1],k=l($),C=ve(k,P)+1>$*r,w=(x?.8:.8+P*.72)+(C?P+.6:0),[O,b]=o(ie(t.o,t.u,(e[A]+e[A-1])/2,t.n,n+w/r));s(O,b,k,P,{angle:m})}}function so(t,e,n,r,o,i,s){let l=(M,E,v)=>t.push({k:"path",d:M,stroke:B,width:E,...v?{fill:v}:{}}),a=(M,E,v,u,p="start",g=!1)=>t.push({k:"text",x:M,y:E,text:v,size:u,anchor:p,bold:g,color:B});l(te([[F,F],[e-F,F],[e-F,n-F],[F,n-F]]),.5);let c=e-F-Mt,d=n-F-Vn;l(te([[c,d],[e-F,d],[e-F,n-F],[c,n-F]]),.35,"#ffffff"),l(X(c,d+10,e-F,d+10),.2),l(X(c,d+18,e-F,d+18),.2),a(c+3,d+7,Dn(o.home,Mt-6,4.2,!0),4.2,"start",!0),a(c+3,d+15.2,Dn(i,Mt-6,3.2),3.2);let f=`${o.paper.toUpperCase()}`;a(c+3,d+23.2,o.scaleText(`1:${r}`,f),2.6),a(e-F-3,d+23.2,o.date,2.6,"end"),a(e-F-3,d+15.2,o.unitsText,2.4,"end");let m=1e3/r,h=[20,10,5,4,2,1].find(M=>M*m<=70)??1,_=4,P=F+6,x=n-F-12;for(let M=0;M<_;M++){let E=P+h*m*M/_,v=P+h*m*(M+1)/_;l(te([[E,x],[v,x],[v,x+2],[E,x+2]]),.2,M%2?"#ffffff":B)}let A=o.unit==="imperial"?M=>St(M,0):M=>`${o.num(M,M%1?1:0)} m`;a(P,x+6,"0",2.4,"middle"),a(P+h*m/2,x+6,A(h/2),2.4,"middle"),a(P+h*m,x+6,A(h),2.4,"middle");let $=e-F-14,k=F+16,C=7,w=s*Math.PI/180;t.push({k:"path",d:Cn($,k,C),stroke:B,width:.25});let O=(M,E)=>[$+M*Math.cos(w)-E*Math.sin(w),k+M*Math.sin(w)+E*Math.cos(w)];t.push({k:"path",d:te([O(0,-C+.5),O(2.6,C-2),O(0,C-3.6)]),fill:B}),t.push({k:"path",d:te([O(0,-C+.5),O(-2.6,C-2),O(0,C-3.6)]),stroke:B,width:.25,fill:"#ffffff"});let[b,S]=O(0,-C-3.2);a(b,S+1.3,"N",3.6,"middle",!0)}function Dn(t,e,n,r=!1){if(ve(t,n,r)<=e)return t;let o=t;for(;o.length>1&&ve(`${o}\u2026`,n,r)>e;)o=o.slice(0,-1);return`${o}\u2026`}var W=t=>String(Math.round(t*1e3)/1e3),Hn=t=>t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");function ao(t){return t.map(e=>e[0]+e.slice(1).map(n=>W(n)).join(" ")).join("")}function lo(t){if(t.k==="path"){let n=[`d="${ao(t.d)}"`,`fill="${t.fill??"none"}"`];return t.stroke&&n.push(`stroke="${t.stroke}"`,`stroke-width="${W(t.width??.25)}"`,'stroke-linejoin="round"'),t.dash&&n.push(`stroke-dasharray="${t.dash.map(W).join(" ")}"`),`<path ${n.join(" ")}/>`}let e=[`x="${W(t.x)}"`,`y="${W(t.y)}"`,`font-size="${W(t.size)}"`,`fill="${t.color??"#000"}"`];return t.anchor!=="start"&&e.push(`text-anchor="${t.anchor}"`),t.bold&&e.push('font-weight="bold"'),t.halo&&e.push(`stroke="${t.halo}" stroke-width="0.8" stroke-linejoin="round" paint-order="stroke"`),t.angle&&e.push(`transform="rotate(${W(t.angle)} ${W(t.x)} ${W(t.y)})"`),`<text ${e.join(" ")}>${Hn(t.text)}</text>`}function Pt(t){let e=Math.max(...t.map(s=>s.w)),n=t.reduce((s,l)=>s+l.h,0)+10*(t.length-1),r=0,o=t.map(s=>{let l=`<g transform="translate(0 ${W(r)})"><rect width="${W(s.w)}" height="${W(s.h)}" fill="#fff"/>${s.items.map(lo).join("")}</g>`;return r+=s.h+10,l}),i=t.length===1?t[0].title:t[0]?.title.split(" \u2013 ")[0]??"";return`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W(e)}mm" height="${W(n)}mm" viewBox="0 0 ${W(e)} ${W(n)}" font-family="Helvetica, Arial, sans-serif"><title>${Hn(i)}</title>${o.join("")}</svg>
`}var ze=72/25.4,V=t=>{let e=(Math.round(t*1e3)/1e3).toFixed(3).replace(/\.?0+$/,"");return e==="-0"?"0":e};function nt(t){let e=/^#?([0-9a-f]{6})$/i.exec(t??""),n=e?parseInt(e[1],16):0;return[n>>16&255,n>>8&255,n&255].map(r=>r/255)}var co={"\u20AC":128,"\u201A":130,"\u201E":132,"\u2026":133,"\u2018":145,"\u2019":146,"\u201C":147,"\u201D":148,"\u2022":149,"\u2013":150,"\u2014":151,"\u2122":153};function Wn(t){let e="(";for(let n of t){let r=n.codePointAt(0),o=co[n]??(r>=32&&r<=126||r>=160&&r<=255?r:63);o===40||o===41||o===92?e+=`\\${String.fromCharCode(o)}`:o>126?e+=`\\${o.toString(8).padStart(3,"0")}`:e+=String.fromCharCode(o)}return`${e})`}function uo(t){return t.map(e=>e[0]==="M"?`${V(e[1])} ${V(e[2])} m`:e[0]==="L"?`${V(e[1])} ${V(e[2])} l`:e[0]==="C"?`${e.slice(1).map(n=>V(n)).join(" ")} c`:"h").join(`
`)}function po(t){let e=[`${V(ze)} 0 0 ${V(-ze)} 0 ${V(t.h*ze)} cm`,"1 J 1 j"];for(let n of t.items)if(n.k==="path"){if(!n.fill&&!n.stroke)continue;let r=[uo(n.d)];n.fill&&r.unshift(`${nt(n.fill).map(V).join(" ")} rg`),n.stroke&&r.unshift(`${nt(n.stroke).map(V).join(" ")} RG ${V(n.width??.25)} w [${(n.dash??[]).map(V).join(" ")}] 0 d`),r.push(n.fill&&n.stroke?"B":n.fill?"f":"S"),e.push(r.join(`
`))}else{let r=(n.angle??0)*Math.PI/180,[o,i]=[Math.cos(r),Math.sin(r)],s=n.anchor==="start"?0:ve(n.text,n.size,!!n.bold)*(n.anchor==="middle"?.5:1),l=n.x-o*s,a=n.y-i*s,c=`/${n.bold?"F2":"F1"} ${V(n.size)} Tf ${V(o)} ${V(i)} ${V(i)} ${V(-o)} ${V(l)} ${V(a)} Tm ${Wn(n.text)}`;n.halo&&e.push(`BT ${nt(n.halo).map(V).join(" ")} RG 0.8 w [] 0 d 1 Tr ${c} Tj 0 Tr ET`),e.push(`BT ${nt(n.color).map(V).join(" ")} rg ${c} Tj ET`)}return e.join(`
`)}function Bn(t,e=new Date){let n=[],r=x=>n.push(x),o=r(""),i=r(""),s=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),l=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),a=[];for(let x of t){let A=po(x),$=r(`<< /Length ${A.length} >>
stream
${A}
endstream`);a.push(r(`<< /Type /Page /Parent ${i} 0 R /MediaBox [0 0 ${V(x.w*ze)} ${V(x.h*ze)}] /Resources << /Font << /F1 ${s} 0 R /F2 ${l} 0 R >> >> /Contents ${$} 0 R >>`))}n[o-1]=`<< /Type /Catalog /Pages ${i} 0 R >>`,n[i-1]=`<< /Type /Pages /Kids [${a.map(x=>`${x} 0 R`).join(" ")}] /Count ${a.length} >>`;let c=x=>String(x).padStart(2,"0"),d=`D:${e.getUTCFullYear()}${c(e.getUTCMonth()+1)}${c(e.getUTCDate())}${c(e.getUTCHours())}${c(e.getUTCMinutes())}${c(e.getUTCSeconds())}Z`,f=r(`<< /Title ${Wn(t[0]?.title??"")} /Producer (Home 3D) /CreationDate (${d}) >>`),m=`%PDF-1.4
%\xE2\xE3\xCF\xD3
`,h=[];n.forEach((x,A)=>{h.push(m.length),m+=`${A+1} 0 obj
${x}
endobj
`});let _=m.length;m+=`xref
0 ${n.length+1}
0000000000 65535 f 
${h.map(x=>`${String(x).padStart(10,"0")} 00000 n 
`).join("")}`,m+=`trailer
<< /Size ${n.length+1} /Root ${o} 0 R /Info ${f} 0 R >>
startxref
${_}
%%EOF
`;let P=new Uint8Array(m.length);for(let x=0;x<m.length;x++)P[x]=m.charCodeAt(x)&255;return P}var ae=class{p=[];c=[];add(e,n,r=()=>!0){let o=e?.attributes.position;if(!e||!o)return;let i=e.attributes.color,s=e.attributes.fold,l=e.index?.array,a=l?e.index.count:o.count,c=o.array,d=f=>l?l[f]:f;for(let f=0;f*3+2<a;f++){if(!r(f))continue;let m=[d(f*3),d(f*3+1),d(f*3+2)];if(s){let b=s.array[m[0]];if(b>=16&&b<32||b>=48&&b<64)continue}let h=m.map(b=>[c[b*3],c[b*3+1]+n,c[b*3+2]]),_=h[1][0]-h[0][0],P=h[1][1]-h[0][1],x=h[1][2]-h[0][2],A=h[2][0]-h[0][0],$=h[2][1]-h[0][1],k=h[2][2]-h[0][2],C=P*k-x*$,w=x*A-_*k,O=_*$-P*A;if(!(C*C+w*w+O*O<1e-10)&&!h.some(b=>b.some(S=>!Number.isFinite(S)))){for(let b of h)this.p.push(b[0],b[1],b[2]);for(let b of m)for(let S=0;S<3;S++)this.c.push(i?Math.min(1,Math.max(0,i.array[b*i.itemSize+S])):.8)}}}part(e,n){return this.p.length?{group:e,kind:n,positions:new Float32Array(this.p),colors:new Float32Array(this.c)}:null}};function Gn(t,e){let n=[],r=i=>i&&n.push(i),o=t.floors.filter(i=>!e.floors||e.floors.includes(i.floor.id)).sort((i,s)=>i.floor.elevation-s.floor.elevation);for(let i of o){let s=i.floor.elevation,l=i.floor.name,a=i.geo.furnitureTris??[],c=_=>a.some(P=>_>=P.start&&_<P.end),d=new ae;d.add(i.geo.floor,s),r(d.part(l,"floors"));let f=new ae;f.add(i.geo.walls,s,_=>!c(_)),r(f.part(l,"walls"));let m=new ae;m.add(i.framesMesh?.geometry,s),m.add(i.blindsMesh?.geometry,s),r(m.part(l,"openings"));let h=new ae;if(h.add(i.glassMesh?.geometry,s),r(h.part(l,"glass")),e.furniture&&a.length){let _=new ae;_.add(i.geo.walls,s,c),r(_.part(l,"furniture"))}}if(e.roof){let i=new ae,s=new ae,l=new Set(o.map(a=>a.floor.id));for(let a of t.roofGeos??[]){if(e.floors&&!l.has(a.floor.id))continue;let c=a.floor.elevation+a.base;for(let d of[a.solid,a.cheeks,a.win?.solid,a.winRoof?.solid])d?.count&&i.add(d.geometry(),c);for(let d of[a.glass,a.win?.glass,a.winRoof?.glass])d?.count&&s.add(d.geometry(),c)}r(i.part(e.roofName,"roof")),r(s.part(e.roofName,"glass"))}return n}var jn=t=>t.reduce((e,n)=>e+n.positions.length/9,0);var Et={walls:"Walls",floors:"Floors",openings:"Doors and windows",glass:"Glass",furniture:"Furniture",roof:"Roof"};function fo(t){let e=new Float32Array(t.length);for(let n=0;n<t.length;n+=9){let r=t[n+3]-t[n],o=t[n+4]-t[n+1],i=t[n+5]-t[n+2],s=t[n+6]-t[n],l=t[n+7]-t[n+1],a=t[n+8]-t[n+2],c=o*a-i*l,d=i*s-r*a,f=r*l-o*s,m=Math.hypot(c,d,f)||1;c/=m,d/=m,f/=m;for(let h=0;h<3;h++)e.set([c,d,f],n+h*3)}return e}function Kn(t,e="Home 3D"){let n=[],r=0,o=[],i=[],s=(w,O,b)=>{n.push(w),o.push({buffer:0,byteOffset:r,byteLength:w.byteLength,target:34962}),r+=w.byteLength;let S={bufferView:o.length-1,componentType:5126,count:w.length/3,type:O};if(b){let M=[1/0,1/0,1/0],E=[-1/0,-1/0,-1/0];for(let v=0;v<w.length;v++)M[v%3]=Math.min(M[v%3],w[v]),E[v%3]=Math.max(E[v%3],w[v]);S.min=M,S.max=E}return i.push(S),i.length-1},l=[...new Set(t.map(w=>w.kind))],a=l.map(w=>({name:Et[w],pbrMetallicRoughness:{baseColorFactor:[1,1,1,w==="glass"?.35:1],metallicFactor:0,roughnessFactor:w==="glass"?.1:.9},doubleSided:!0,...w==="glass"?{alphaMode:"BLEND"}:{}})),c=[],d=[],f=new Map;for(let w of t){let O=s(w.positions,"VEC3",!0),b=s(fo(w.positions),"VEC3",!1),S=s(w.colors,"VEC3",!1);c.push({name:`${w.group} \u2013 ${Et[w.kind]}`,primitives:[{attributes:{POSITION:O,NORMAL:b,COLOR_0:S},material:l.indexOf(w.kind),mode:4}]}),d.push({name:Et[w.kind],mesh:c.length-1});let M=f.get(w.group)??[];M.push(d.length-1),f.set(w.group,M)}let m=[];for(let[w,O]of f)d.push({name:w,children:O}),m.push(d.length-1);let h={asset:{version:"2.0",generator:e},scene:0,scenes:[{name:"House",nodes:m}],nodes:d,meshes:c,materials:a,accessors:i,bufferViews:o,buffers:[{byteLength:r}]},_=new TextEncoder().encode(JSON.stringify(h)),P=Math.ceil(_.length/4)*4,x=Math.ceil(r/4)*4,A=20+P+8+x,$=new Uint8Array(A),k=new DataView($.buffer);k.setUint32(0,1179937895,!0),k.setUint32(4,2,!0),k.setUint32(8,A,!0),k.setUint32(12,P,!0),k.setUint32(16,1313821514,!0),$.set(_,20),$.fill(32,20+_.length,20+P),k.setUint32(20+P,x,!0),k.setUint32(24+P,5130562,!0);let C=28+P;for(let w of n)$.set(new Uint8Array(w.buffer,w.byteOffset,w.byteLength),C),C+=w.byteLength;return $}function Yn(t,e=100,n="Home 3D"){let r=t.filter(h=>h.kind!=="glass"),o=r.reduce((h,_)=>h+_.positions.length/9,0),i=new Uint8Array(84+o*50),s=new DataView(i.buffer),l=new TextEncoder().encode(`${n} \u2013 binary STL, mm, 1:${e}`.replace(/^solid/i,"model")).subarray(0,80);i.set(l,0),s.setUint32(80,o,!0);let a=1e3/e,c=[1/0,1/0,1/0],d=[-1/0,-1/0,-1/0];for(let h of r)for(let _=0;_<h.positions.length;_+=3){let P=[h.positions[_]*a,-h.positions[_+2]*a,h.positions[_+1]*a];c=c.map((x,A)=>Math.min(x,P[A])),d=d.map((x,A)=>Math.max(x,P[A]))}let f=o?[-(c[0]+d[0])/2,-(c[1]+d[1])/2,-c[2]]:[0,0,0],m=84;for(let h of r){let _=h.positions;for(let P=0;P<_.length;P+=9){let x=[0,3,6].map(w=>[_[P+w]*a+f[0],-_[P+w+2]*a+f[1],_[P+w+1]*a+f[2]]),A=[x[1][0]-x[0][0],x[1][1]-x[0][1],x[1][2]-x[0][2]],$=[x[2][0]-x[0][0],x[2][1]-x[0][1],x[2][2]-x[0][2]],k=[A[1]*$[2]-A[2]*$[1],A[2]*$[0]-A[0]*$[2],A[0]*$[1]-A[1]*$[0]],C=Math.hypot(k[0],k[1],k[2])||1;for(let w of[...k.map(O=>O/C),...x.flat()])s.setFloat32(m,w,!0),m+=4;s.setUint16(m,0,!0),m+=2}}return i}function Re(t){return t.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"home"}function Se(t,e,n){let r=URL.createObjectURL(new Blob([e],{type:n})),o=document.createElement("a");o.href=r,o.download=t,o.click(),setTimeout(()=>URL.revokeObjectURL(r),2e3)}function At(t,e,n,r){let o=Math.max(.1,Math.min(n,r/Math.max(1,t),r/Math.max(1,e)));return{w:Math.max(1,Math.round(t*o)),h:Math.max(1,Math.round(e*o)),ratio:o}}function ho(t){for(let e=t;e;e=e.parentElement??e.getRootNode?.()?.host??null){let n=getComputedStyle(e).backgroundColor;if(n&&n!=="transparent"&&!/rgba\([^)]*,\s*0\)$/.test(n))return n}return"#ffffff"}function Tt(t){let e=t.renderer.domElement,n=t.renderer.getContext(),r=n.getParameter(n.MAX_VIEWPORT_DIMS),o=Math.min(n.getParameter(n.MAX_RENDERBUFFER_SIZE),r[0],r[1],16384);return{w:e.clientWidth,h:e.clientHeight,max:o}}function qn(t,e,n){let r=t.renderer,o=r.domElement,{w:i,h:s,max:l}=Tt(t),a=At(i,s,e,l),c=document.createElement("canvas");c.width=a.w,c.height=a.h;let d=c.getContext("2d"),f=r.getPixelRatio();try{if(!n){d.fillStyle=ho(o.parentElement),d.fillRect(0,0,a.w,a.h);let m=o.getBoundingClientRect();for(let h of Array.from(o.parentElement?.querySelectorAll("canvas")??[])){if(h===o||h.hidden||!h.width||!h.height)continue;let _=h.getBoundingClientRect();if(!_.width||!_.height)continue;let P=a.w/m.width,x=a.h/m.height;d.drawImage(h,(_.left-m.left)*P,(_.top-m.top)*x,_.width*P,_.height*x)}}r.setPixelRatio(a.ratio),r.render(t.scene,t.camera),d.drawImage(o,0,0,a.w,a.h)}finally{r.setPixelRatio(f),t.invalidate?.()}return new Promise((m,h)=>c.toBlob(_=>_?m(_):h(new Error("png")),"image/png"))}var mo=[1,2,4],go=[50,100,200],Ot=class extends Q{static properties={_floor:{state:!0},_paper:{state:!0},_orient:{state:!0},_scale:{state:!0},_furniture:{state:!0},_factor:{state:!0},_transparent:{state:!0},_modelFloor:{state:!0},_modelFurniture:{state:!0},_roof:{state:!0},_printScale:{state:!0},_msg:{state:!0},_tick:{state:!0}};options;poll;constructor(){super(),this._floor="all",this._paper="a4",this._orient="landscape",this._scale="auto",this._furniture=!0,this._factor=2,this._transparent=!1,this._modelFloor="all",this._modelFurniture=!0,this._roof=!0,this._printScale=100,this._msg=null,this._tick=0}t(e,n){return this.options.t(e,n)}connectedCallback(){super.connectedCallback();let e=this.options.floorId;e&&this.floors.some(r=>r.id===e)&&(this._floor=e);let n=!!this.options.viewer();this.poll=setInterval(()=>{let r=!!this.options.viewer();r!==n&&this._tick++,n=r},700)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.poll)}get floors(){return[...this.options.building.floors].filter(e=>e.rooms.some(n=>n.points.length>=3)).sort((e,n)=>e.elevation-n.elevation)}close=()=>this.remove();onKey=e=>{e.key==="Escape"&&(e.stopPropagation(),this.close())};num=(e,n)=>new Intl.NumberFormat(this.options.lang,{minimumFractionDigits:n,maximumFractionDigits:n}).format(e);get day(){return new Date().toISOString().slice(0,10)}memo=null;sheets(){let e=[this._floor,this._paper,this._orient,this._scale,this._furniture].join("|");return this.memo?.key!==e&&(this.memo={key:e,sheets:this.makeSheets()}),this.memo.sheets}makeSheets(){let e=this.options,n=new Intl.DateTimeFormat(e.lang,{dateStyle:"long"}).format(new Date);return(this._floor==="all"?this.floors:this.floors.filter(o=>o.id===this._floor)).map(o=>Un(e.building,o,{paper:this._paper,orientation:this._orient,scale:this._scale,furniture:this._furniture,home:e.home,date:n,unit:e.unit,num:this.num,scaleText:(i,s)=>this.t("export_sheet_scale",{scale:i,paper:s}),unitsText:this.t(e.unit==="imperial"?"export_sheet_feet":"export_sheet_metres")}))}planName(e){let n=this._floor==="all"?"plans":Re(this.floors.find(r=>r.id===this._floor)?.name??"plan");return`home-3d-${Re(this.options.home)}-${n}-${this.day}.${e}`}savePlan(e){try{let n=this.sheets().map(r=>r.sheet);e==="pdf"?Se(this.planName("pdf"),Bn(n),"application/pdf"):Se(this.planName("svg"),Pt(n),"image/svg+xml")}catch(n){this.fail(n)}}fail(e){this._msg={text:this.t("export_failed",{error:String(e?.message??e)}),ok:!1}}async savePng(){let e=this.options.viewer();if(e)try{let n=await qn(e,this._factor,this._transparent);Se(`home-3d-${Re(this.options.home)}-view-${this.day}.png`,n,"image/png"),this._msg=null}catch(n){this.fail(n)}}saveModel(e){let n=this.options.viewer();if(n)try{let r=Gn(n,{floors:this._modelFloor==="all"?null:[this._modelFloor],furniture:this._modelFurniture,roof:this._roof,roofName:this.t("export_roof")}),o=jn(r.filter(l=>e==="glb"||l.kind!=="glass"));if(!o){this._msg={text:this.t("export_model_empty"),ok:!1};return}let i=this._modelFloor==="all"?"house":Re(this.floors.find(l=>l.id===this._modelFloor)?.name??"floor"),s=`home-3d-${Re(this.options.home)}-${i}-${this.day}`;e==="glb"?Se(`${s}.glb`,Kn(r),"model/gltf-binary"):Se(`${s}-1-${this._printScale}.stl`,Yn(r,this._printScale,this.options.home),"model/stl"),this._msg={text:this.t("export_model_done",{n:new Intl.NumberFormat(this.options.lang).format(o)}),ok:!0}}catch(r){this.fail(r)}}seg(e,n,r,o){return D`<div class="ex-field">
      <span class="ex-label">${e}</span>
      <div class="fp3d-seg" role="group" aria-label=${e}>
        ${r.map(([i,s])=>D`<button type="button" aria-pressed=${String(i===n)} @click=${()=>o(i)}>${s}</button>`)}
      </div>
    </div>`}floorSelect(e,n){return D`<label class="fp3d-field ex-select"
      >${this.t("export_floor")}
      <select @change=${r=>n(r.target.value)}>
        <option value="all" ?selected=${e==="all"}>${this.t("export_all_floors")}</option>
        ${this.floors.map(r=>D`<option value=${r.id} ?selected=${e===r.id}>${r.name}</option>`)}
      </select></label
    >`}check(e,n,r){return D`<label class="ex-check"><input type="checkbox" .checked=${n} @change=${o=>r(o.target.checked)} /> ${e}</label>`}render(){this._tick;let e=this.floors.length?this.sheets():[],n=e[0],r=this._paper.toUpperCase(),o=n?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(Pt([n.sheet]))}`:null,i=e.filter(a=>!a.fits),s=this.options.viewer(),l="";if(s)try{let a=Tt(s),c=At(a.w,a.h,this._factor,a.max);l=`${c.w} \xD7 ${c.h} px`}catch{l=""}return D`<div class="ex-backdrop" @click=${a=>bn(a)&&this.close()} @keydown=${this.onKey}>
      <div class="ex" role="dialog" aria-modal="true" aria-label=${this.t("export_title")} ${on()}>
        <header class="ex-head">
          <h2>${this.t("export_title")}</h2>
          <button class="fp3d-btn ex-close" @click=${this.close}>${this.t("export_close")}</button>
        </header>
        ${this._msg?D`<p class="ex-msg ${this._msg.ok?"ok":"bad"}" role="status">${this._msg.text}</p>`:T}
        <div class="ex-body">
          <section class="ex-card ex-plan">
            <h3>${this.t("export_plan")}</h3>
            <p class="fp3d-sub">${this.t("export_plan_hint")}</p>
            <div class="ex-row">
              ${this.floorSelect(this._floor,a=>this._floor=a)}
              ${this.seg(this.t("export_paper"),this._paper,[["a4","A4"],["a3","A3"]],a=>this._paper=a)}
              ${this.seg(this.t("export_orientation"),this._orient,[["landscape",this.t("export_landscape")],["portrait",this.t("export_portrait")]],a=>this._orient=a)}
            </div>
            <div class="ex-row">
              ${this.seg(this.t("export_scale"),this._scale,[["auto",this.t("export_scale_auto")],...Fe.slice(0,3).map(a=>[a,`1:${a}`])],a=>this._scale=a)}
              ${this.check(this.t("export_furniture"),this._furniture,a=>this._furniture=a)}
            </div>
            ${n?D`<p class="fp3d-sub ${i.length?"ex-warn":""}" role="status">
                  ${i.length?this.t("export_too_big",{scale:`1:${i[0].scale}`,paper:r}):this.t("export_fits",{scale:`1:${n.scale}`,paper:r})}
                </p>`:D`<p class="fp3d-sub">${this.t("export_no_rooms")}</p>`}
            ${o?D`<img class="ex-preview ${this._orient}" src=${o} alt=${this.t("export_preview")} />`:T}
            <div class="fp3d-actions">
              <button class="fp3d-btn fp3d-primary" ?disabled=${!n} @click=${()=>this.savePlan("pdf")}>${this.t("export_pdf")}</button>
              <button class="fp3d-btn" ?disabled=${!n} @click=${()=>this.savePlan("svg")}>${this.t("export_svg")}</button>
            </div>
          </section>
          <div class="ex-side">
            <section class="ex-card">
              <h3>${this.t("export_png")}</h3>
              <p class="fp3d-sub">${this.t("export_png_hint")}</p>
              ${s?D`<div class="ex-row">
                      ${this.seg(this.t("export_png_size"),this._factor,mo.map(a=>[a,`${a}\xD7`]),a=>this._factor=a)}
                      ${this.check(this.t("export_png_transparent"),this._transparent,a=>this._transparent=a)}
                    </div>
                    ${l?D`<p class="fp3d-sub">${l}</p>`:T}
                    <div class="fp3d-actions"><button class="fp3d-btn fp3d-primary" @click=${()=>this.savePng()}>${this.t("export_png_download")}</button></div>`:this.needs3d()}
            </section>
            <section class="ex-card">
              <h3>${this.t("export_model")}</h3>
              <p class="fp3d-sub">${this.t("export_model_hint")}</p>
              ${s?D`<div class="ex-row">${this.floorSelect(this._modelFloor,a=>this._modelFloor=a)}</div>
                    <div class="ex-row">
                      ${this.check(this.t("export_furniture"),this._modelFurniture,a=>this._modelFurniture=a)}
                      ${this.check(this.t("export_roof"),this._roof,a=>this._roof=a)}
                    </div>
                    <div class="ex-row">
                      ${this.seg(this.t("export_stl_scale"),this._printScale,go.map(a=>[a,`1:${a}`]),a=>this._printScale=a)}
                    </div>
                    <div class="fp3d-actions">
                      <button class="fp3d-btn fp3d-primary" @click=${()=>this.saveModel("glb")}>${this.t("export_glb")}</button>
                      <button class="fp3d-btn" @click=${()=>this.saveModel("stl")}>${this.t("export_stl")}</button>
                    </div>`:this.needs3d()}
            </section>
          </div>
        </div>
      </div>
    </div>`}needs3d(){let e=this.options.showViewer;return e?D`<p class="fp3d-sub">${this.t("export_needs_3d")}</p>
      <div class="fp3d-actions"><button class="fp3d-btn" @click=${()=>e()}>${this.t("export_show_3d")}</button></div>`:D`<p class="fp3d-sub">${this.t("export_needs_editor")}</p>`}static styles=[Je,Qe,J`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .ex-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .ex {
        width: min(1180px, 100%);
        max-height: 100%;
        overflow: auto;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        padding: 0 16px 16px;
        box-sizing: border-box;
      }
      .ex-head {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 0 -16px;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      .ex-head h2 {
        margin: 0;
        font-size: 20px;
      }
      .ex-close {
        margin-left: auto;
      }
      .ex-msg {
        margin: 12px 0 0;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line);
      }
      .ex-msg.bad {
        border-color: var(--fp3d-danger);
      }
      .ex-body {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr);
        gap: 16px;
        margin-top: 14px;
        align-items: start;
      }
      @media (max-width: 860px) {
        .ex-body {
          grid-template-columns: 1fr;
        }
      }
      .ex-side {
        display: grid;
        gap: 16px;
      }
      .ex-card {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 12px 14px 14px;
        display: grid;
        gap: 10px;
        align-content: start;
      }
      .ex-card h3 {
        margin: 0;
        font-size: 16px;
      }
      .ex-card .fp3d-sub {
        margin: 0;
        color: var(--fp3d-muted);
        font-size: 13px;
      }
      .ex-card .fp3d-sub.ex-warn {
        color: var(--fp3d-danger);
      }
      .ex-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 14px;
        align-items: end;
      }
      .ex-field {
        display: grid;
        gap: 4px;
      }
      .ex-label {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .ex-select select {
        min-width: 160px;
      }
      .ex-check {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 34px;
        font-size: 14px;
      }
      .ex-check input {
        width: 18px;
        height: 18px;
        accent-color: var(--fp3d-primary);
      }
      .ex-preview {
        display: block;
        max-width: 100%;
        max-height: 62vh;
        width: auto;
        height: auto;
        margin: 0 auto;
        border-radius: 6px;
        background: #fff;
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
      }
      .fp3d-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
    `]};De("fp3d-export-dialog",Ot);function bo(t){document.querySelector("fp3d-export-dialog")?.remove();let e=document.createElement("fp3d-export-dialog");e.options=t;let n=mn(t.from)??wt();e.toggleAttribute("light",n==="light"),e.toggleAttribute("contrast",n==="contrast"),document.body.append(e)}export{bo as openExportDialog};
