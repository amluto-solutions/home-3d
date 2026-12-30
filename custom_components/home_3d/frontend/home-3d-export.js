var Ne=globalThis,Ve=Ne.ShadowRoot&&(Ne.ShadyCSS===void 0||Ne.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,rt=Symbol(),Ft=new WeakMap,Me=class{constructor(e,n,r){if(this._$cssResult$=!0,r!==rt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=n}get styleSheet(){let e=this.o,n=this.t;if(Ve&&e===void 0){let r=n!==void 0&&n.length===1;r&&(e=Ft.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&Ft.set(n,e))}return e}toString(){return this.cssText}},ue=t=>new Me(typeof t=="string"?t:t+"",void 0,rt),j=(t,...e)=>{let n=t.length===1?t[0]:e.reduce((r,o,i)=>r+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+t[i+1],t[0]);return new Me(n,t,rt)},zt=(t,e)=>{if(Ve)t.adoptedStyleSheets=e.map(n=>n instanceof CSSStyleSheet?n:n.styleSheet);else for(let n of e){let r=document.createElement("style"),o=Ne.litNonce;o!==void 0&&r.setAttribute("nonce",o),r.textContent=n.cssText,t.appendChild(r)}},ot=Ve?t=>t:t=>t instanceof CSSStyleSheet?(e=>{let n="";for(let r of e.cssRules)n+=r.cssText;return ue(n)})(t):t;var{is:ir,defineProperty:sr,getOwnPropertyDescriptor:ar,getOwnPropertyNames:lr,getOwnPropertySymbols:ur,getPrototypeOf:cr}=Object,Ue=globalThis,Dt=Ue.trustedTypes,dr=Dt?Dt.emptyScript:"",pr=Ue.reactiveElementPolyfillSupport,Ee=(t,e)=>t,it={toAttribute(t,e){switch(e){case Boolean:t=t?dr:null;break;case Object:case Array:t=t==null?t:JSON.stringify(t)}return t},fromAttribute(t,e){let n=t;switch(e){case Boolean:n=t!==null;break;case Number:n=t===null?null:Number(t);break;case Object:case Array:try{n=JSON.parse(t)}catch{n=null}}return n}},Vt=(t,e)=>!ir(t,e),Nt={attribute:!0,type:String,converter:it,reflect:!1,useDefault:!1,hasChanged:Vt};Symbol.metadata??=Symbol("metadata"),Ue.litPropertyMetadata??=new WeakMap;var ne=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,n=Nt){if(n.state&&(n.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((n=Object.create(n)).wrapped=!0),this.elementProperties.set(e,n),!n.noAccessor){let r=Symbol(),o=this.getPropertyDescriptor(e,r,n);o!==void 0&&sr(this.prototype,e,o)}}static getPropertyDescriptor(e,n,r){let{get:o,set:i}=ar(this.prototype,e)??{get(){return this[n]},set(s){this[n]=s}};return{get:o,set(s){let l=o?.call(this);i?.call(this,s),this.requestUpdate(e,l,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Nt}static _$Ei(){if(this.hasOwnProperty(Ee("elementProperties")))return;let e=cr(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Ee("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Ee("properties"))){let n=this.properties,r=[...lr(n),...ur(n)];for(let o of r)this.createProperty(o,n[o])}let e=this[Symbol.metadata];if(e!==null){let n=litPropertyMetadata.get(e);if(n!==void 0)for(let[r,o]of n)this.elementProperties.set(r,o)}this._$Eh=new Map;for(let[n,r]of this.elementProperties){let o=this._$Eu(n,r);o!==void 0&&this._$Eh.set(o,n)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let n=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let o of r)n.unshift(ot(o))}else e!==void 0&&n.push(ot(e));return n}static _$Eu(e,n){let r=n.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,n=this.constructor.elementProperties;for(let r of n.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return zt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,n,r){this._$AK(e,r)}_$ET(e,n){let r=this.constructor.elementProperties.get(e),o=this.constructor._$Eu(e,r);if(o!==void 0&&r.reflect===!0){let i=(r.converter?.toAttribute!==void 0?r.converter:it).toAttribute(n,r.type);this._$Em=e,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(e,n){let r=this.constructor,o=r._$Eh.get(e);if(o!==void 0&&this._$Em!==o){let i=r.getPropertyOptions(o),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:it;this._$Em=o;let l=s.fromAttribute(n,i.type);this[o]=l??this._$Ej?.get(o)??l,this._$Em=null}}requestUpdate(e,n,r,o=!1,i){if(e!==void 0){let s=this.constructor;if(o===!1&&(i=this[e]),r??=s.getPropertyOptions(e),!((r.hasChanged??Vt)(i,n)||r.useDefault&&r.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(s._$Eu(e,r))))return;this.C(e,n,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,n,{useDefault:r,reflect:o,wrapped:i},s){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,s??n??this[e]),i!==!0||s!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(n=void 0),this._$AL.set(e,n)),o===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(n){Promise.reject(n)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[o,i]of r){let{wrapped:s}=i,l=this[o];s!==!0||this._$AL.has(o)||l===void 0||this.C(o,void 0,i,l)}}let e=!1,n=this._$AL;try{e=this.shouldUpdate(n),e?(this.willUpdate(n),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(n)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(n)}willUpdate(e){}_$AE(e){this._$EO?.forEach(n=>n.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(n=>this._$ET(n,this[n])),this._$EM()}updated(e){}firstUpdated(e){}};ne.elementStyles=[],ne.shadowRootOptions={mode:"open"},ne[Ee("elementProperties")]=new Map,ne[Ee("finalized")]=new Map,pr?.({ReactiveElement:ne}),(Ue.reactiveElementVersions??=[]).push("2.1.2");var at=globalThis,Ut=t=>t,He=at.trustedTypes,Ht=He?He.createPolicy("lit-html",{createHTML:t=>t}):void 0,lt="$lit$",re=`lit$${Math.random().toFixed(9).slice(2)}$`,ut="?"+re,fr=`<${ut}>`,pe=document,Te=()=>pe.createComment(""),Oe=t=>t===null||typeof t!="object"&&typeof t!="function",ct=Array.isArray,Yt=t=>ct(t)||typeof t?.[Symbol.iterator]=="function",st=`[ 	
\f\r]`,Ae=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Wt=/-->/g,Bt=/>/g,ce=RegExp(`>|${st}(?:([^\\s"'>=/]+)(${st}*=${st}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Gt=/'/g,jt=/"/g,qt=/^(?:script|style|textarea|title)$/i,dt=t=>(e,...n)=>({_$litType$:t,strings:e,values:n}),D=dt(1),Vo=dt(2),Uo=dt(3),K=Symbol.for("lit-noChange"),T=Symbol.for("lit-nothing"),Kt=new WeakMap,de=pe.createTreeWalker(pe,129);function Xt(t,e){if(!ct(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ht!==void 0?Ht.createHTML(e):e}var Zt=(t,e)=>{let n=t.length-1,r=[],o,i=e===2?"<svg>":e===3?"<math>":"",s=Ae;for(let l=0;l<n;l++){let a=t[l],u,d,f=-1,h=0;for(;h<a.length&&(s.lastIndex=h,d=s.exec(a),d!==null);)h=s.lastIndex,s===Ae?d[1]==="!--"?s=Wt:d[1]!==void 0?s=Bt:d[2]!==void 0?(qt.test(d[2])&&(o=RegExp("</"+d[2],"g")),s=ce):d[3]!==void 0&&(s=ce):s===ce?d[0]===">"?(s=o??Ae,f=-1):d[1]===void 0?f=-2:(f=s.lastIndex-d[2].length,u=d[1],s=d[3]===void 0?ce:d[3]==='"'?jt:Gt):s===jt||s===Gt?s=ce:s===Wt||s===Bt?s=Ae:(s=ce,o=void 0);let m=s===ce&&t[l+1].startsWith("/>")?" ":"";i+=s===Ae?a+fr:f>=0?(r.push(u),a.slice(0,f)+lt+a.slice(f)+re+m):a+re+(f===-2?l:m)}return[Xt(t,i+(t[n]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},Ce=class t{constructor({strings:e,_$litType$:n},r){let o;this.parts=[];let i=0,s=0,l=e.length-1,a=this.parts,[u,d]=Zt(e,n);if(this.el=t.createElement(u,r),de.currentNode=this.el.content,n===2||n===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(o=de.nextNode())!==null&&a.length<l;){if(o.nodeType===1){if(o.hasAttributes())for(let f of o.getAttributeNames())if(f.endsWith(lt)){let h=d[s++],m=o.getAttribute(f).split(re),_=/([.?@])?(.*)/.exec(h);a.push({type:1,index:i,name:_[2],strings:m,ctor:_[1]==="."?Be:_[1]==="?"?Ge:_[1]==="@"?je:me}),o.removeAttribute(f)}else f.startsWith(re)&&(a.push({type:6,index:i}),o.removeAttribute(f));if(qt.test(o.tagName)){let f=o.textContent.split(re),h=f.length-1;if(h>0){o.textContent=He?He.emptyScript:"";for(let m=0;m<h;m++)o.append(f[m],Te()),de.nextNode(),a.push({type:2,index:++i});o.append(f[h],Te())}}}else if(o.nodeType===8)if(o.data===ut)a.push({type:2,index:i});else{let f=-1;for(;(f=o.data.indexOf(re,f+1))!==-1;)a.push({type:7,index:i}),f+=re.length-1}i++}}static createElement(e,n){let r=pe.createElement("template");return r.innerHTML=e,r}};function fe(t,e,n=t,r){if(e===K)return e;let o=r!==void 0?n._$Co?.[r]:n._$Cl,i=Oe(e)?void 0:e._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(t),o._$AT(t,n,r)),r!==void 0?(n._$Co??=[])[r]=o:n._$Cl=o),o!==void 0&&(e=fe(t,o._$AS(t,e.values),o,r)),e}var We=class{constructor(e,n){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=n}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:n},parts:r}=this._$AD,o=(e?.creationScope??pe).importNode(n,!0);de.currentNode=o;let i=de.nextNode(),s=0,l=0,a=r[0];for(;a!==void 0;){if(s===a.index){let u;a.type===2?u=new _e(i,i.nextSibling,this,e):a.type===1?u=new a.ctor(i,a.name,a.strings,this,e):a.type===6&&(u=new Ke(i,this,e)),this._$AV.push(u),a=r[++l]}s!==a?.index&&(i=de.nextNode(),s++)}return de.currentNode=pe,o}p(e){let n=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,n),n+=r.strings.length-2):r._$AI(e[n])),n++}},_e=class t{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,n,r,o){this.type=2,this._$AH=T,this._$AN=void 0,this._$AA=e,this._$AB=n,this._$AM=r,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,n=this._$AM;return n!==void 0&&e?.nodeType===11&&(e=n.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,n=this){e=fe(this,e,n),Oe(e)?e===T||e==null||e===""?(this._$AH!==T&&this._$AR(),this._$AH=T):e!==this._$AH&&e!==K&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Yt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==T&&Oe(this._$AH)?this._$AA.nextSibling.data=e:this.T(pe.createTextNode(e)),this._$AH=e}$(e){let{values:n,_$litType$:r}=e,o=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=Ce.createElement(Xt(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===o)this._$AH.p(n);else{let i=new We(o,this),s=i.u(this.options);i.p(n),this.T(s),this._$AH=i}}_$AC(e){let n=Kt.get(e.strings);return n===void 0&&Kt.set(e.strings,n=new Ce(e)),n}k(e){ct(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,o=0;for(let i of e)o===n.length?n.push(r=new t(this.O(Te()),this.O(Te()),this,this.options)):r=n[o],r._$AI(i),o++;o<n.length&&(this._$AR(r&&r._$AB.nextSibling,o),n.length=o)}_$AR(e=this._$AA.nextSibling,n){for(this._$AP?.(!1,!0,n);e!==this._$AB;){let r=Ut(e).nextSibling;Ut(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},me=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,n,r,o,i){this.type=1,this._$AH=T,this._$AN=void 0,this.element=e,this.name=n,this._$AM=o,this.options=i,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=T}_$AI(e,n=this,r,o){let i=this.strings,s=!1;if(i===void 0)e=fe(this,e,n,0),s=!Oe(e)||e!==this._$AH&&e!==K,s&&(this._$AH=e);else{let l=e,a,u;for(e=i[0],a=0;a<i.length-1;a++)u=fe(this,l[r+a],n,a),u===K&&(u=this._$AH[a]),s||=!Oe(u)||u!==this._$AH[a],u===T?e=T:e!==T&&(e+=(u??"")+i[a+1]),this._$AH[a]=u}s&&!o&&this.j(e)}j(e){e===T?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Be=class extends me{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===T?void 0:e}},Ge=class extends me{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==T)}},je=class extends me{constructor(e,n,r,o,i){super(e,n,r,o,i),this.type=5}_$AI(e,n=this){if((e=fe(this,e,n,0)??T)===K)return;let r=this._$AH,o=e===T&&r!==T||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,i=e!==T&&(r===T||o);o&&this.element.removeEventListener(this.name,this,r),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},Ke=class{constructor(e,n,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=n,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){fe(this,e)}},Jt={M:lt,P:re,A:ut,C:1,L:Zt,R:We,D:Yt,V:fe,I:_e,H:me,N:Ge,U:je,B:Be,F:Ke},mr=at.litHtmlPolyfillSupport;mr?.(Ce,_e),(at.litHtmlVersions??=[]).push("3.3.3");var Qt=(t,e,n)=>{let r=n?.renderBefore??e,o=r._$litPart$;if(o===void 0){let i=n?.renderBefore??null;r._$litPart$=o=new _e(e.insertBefore(Te(),i),i,void 0,n??{})}return o._$AI(t),o};var pt=globalThis,Q=class extends ne{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let n=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Qt(n,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return K}};Q._$litElement$=!0,Q.finalized=!0,pt.litElementHydrateSupport?.({LitElement:Q});var hr=pt.litElementPolyfillSupport;hr?.({LitElement:Q});(pt.litElementVersions??=[]).push("4.2.2");var{I:ti}=Jt;var Ye=t=>t.strings===void 0;var gr={},en=(t,e=gr)=>t._$AH=e;var q={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},he=t=>(...e)=>({_$litDirective$:t,values:e}),we=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,n,r){this._$Ct=e,this._$AM=n,this._$Ci=r}_$AS(e,n){return this.update(e,n)}update(e,n){return this.render(...n)}};var Le=(t,e)=>{let n=t._$AN;if(n===void 0)return!1;for(let r of n)r._$AO?.(e,!1),Le(r,e);return!0},qe=t=>{let e,n;do{if((e=t._$AM)===void 0)break;n=e._$AN,n.delete(t),t=e}while(n?.size===0)},tn=t=>{for(let e;e=t._$AM;t=e){let n=e._$AN;if(n===void 0)e._$AN=n=new Set;else if(n.has(t))break;n.add(t),yr(e)}};function br(t){this._$AN!==void 0?(qe(this),this._$AM=t,tn(this)):this._$AM=t}function xr(t,e=!1,n=0){let r=this._$AH,o=this._$AN;if(o!==void 0&&o.size!==0)if(e)if(Array.isArray(r))for(let i=n;i<r.length;i++)Le(r[i],!1),qe(r[i]);else r!=null&&(Le(r,!1),qe(r));else Le(this,t)}var yr=t=>{t.type==q.CHILD&&(t._$AP??=xr,t._$AQ??=br)},ke=class extends we{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,n,r){super._$AT(e,n,r),tn(this),this.isConnected=e._$AU}_$AO(e,n=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),n&&(Le(this,e),qe(this))}setValue(e){if(Ye(this._$Ct))this._$Ct._$AI(e,this);else{let n=[...this._$Ct._$AH];n[this._$Ci]=e,this._$Ct._$AI(n,this,0)}}disconnected(){}reconnected(){}};var _r=800,ft=class extends ke{release=null;close=()=>{};name="";since=0;render(e,n){return T}update(e,[n,r]){return this.close=r,this.name=n,this.open(),T}open(){let e=globalThis.__home3dNavOpen;this.release||!e||Date.now()-this.since<_r||(this.release=e(()=>{this.release=null,this.since=Date.now(),this.close()},`pane:${this.name}`))}disconnected(){let e=this.release;this.release=null,e?.()}reconnected(){this.since=0,this.open()}},nn=he(ft);var wr=Symbol.for("home-3d.custom-elements"),rn=Symbol.for("home-3d.build"),kr=["home-3d-panel","home-3d-card"],mt=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",ve;function ht(){let t=globalThis;return t[wr]??={defined:new Map,watching:!1}}function vr(){if(ve!==void 0)return ve;if(mt==="dev")return ve=!0;let t=globalThis,e=t[rn];if(e!==void 0)return ve=e===mt;let n=globalThis.customElements;return ht().defined.size>0||kr.some(o=>n?.get(o)||sn(o,void 0))?ve=!1:(t[rn]=mt,ve=!0)}function on(){let t=globalThis.customElements;if(t){for(let[e,n]of ht().defined)if(n.registry!==t&&(n.registry=t,!t.get(e)))try{t.define(e,n.cls)}catch(r){console.warn(`Home 3D: could not define ${e} in the page's element registry`,r)}}}function sn(t,e){if(typeof document>"u")return;let n;try{n=document.createElement(t)}catch{return}if(Object.getPrototypeOf(n)===HTMLElement.prototype||n instanceof HTMLUnknownElement||!(n instanceof HTMLElement))return;let o=n.constructor;return o===e?void 0:o}function Xe(t,e){if(!vr())return!1;on();let n=globalThis.customElements;if(n.get(t))return!1;let r=ht(),o=sn(t,e);if(o){try{n.define(t,o),r.defined.set(t,{cls:o,registry:n})}catch(i){console.warn(`Home 3D: could not define ${t} in the page's element registry`,i)}return!1}return n.define(t,e),r.defined.set(t,{cls:e,registry:n}),r.watching||(r.watching=!0,n.whenDefined("home-assistant").then(on)),!0}var Sr='a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';function Rr(t,e,n,r){if(!t.length)return null;let o=t[0],i=t[t.length-1],s=e===null?-1:t.indexOf(e);return s<0?r?null:n?i:o:n&&s===0?i:!n&&s===t.length-1?o:null}function an(t){return[...t.querySelectorAll(Sr)].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length>0&&!e.closest("[inert]"))}function ln(t){return t.getRootNode().activeElement??null}function bt(t,e){if(t.key!=="Tab"||t.altKey||t.ctrlKey||t.metaKey)return;let n=an(e),r=ln(e),o=!!r&&r!==e&&e.contains(r),i=n.length?Rr(n,o?r:null,t.shiftKey,o):e;i&&(t.preventDefault(),i.focus())}function $r(t=document){let e=t.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}function Pr(t){return t.hasAttribute("tabindex")?t:an(t)[0]??null}var gt=class extends ke{box=null;back=null;onKey=e=>{this.box&&bt(e,this.box)};constructor(e){if(super(e),e.type!==q.ELEMENT)throw new Error("modalFocus() goes on the dialog element")}render(){return T}update(e){let n=e.element;return n!==this.box&&(this.release(!1),this.box=n,this.back=$r(),n.addEventListener("keydown",this.onKey),requestAnimationFrame(()=>{if(this.box!==n||!n.isConnected)return;let r=ln(n);(!r||r===n||!n.contains(r))&&Pr(n)?.focus()})),T}release(e){this.box?.removeEventListener("keydown",this.onKey);let n=this.back;this.box=null,this.back=null,e&&n?.isConnected&&n.focus()}disconnected(){this.release(!0)}reconnected(){}},un=he(gt);var cn=he(class extends we{constructor(t){if(super(t),t.type!==q.PROPERTY&&t.type!==q.ATTRIBUTE&&t.type!==q.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Ye(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===K||e===T)return e;let n=t.element,r=t.name;if(t.type===q.PROPERTY){if(e===n[r])return K}else if(t.type===q.BOOLEAN_ATTRIBUTE){if(!!e===n.hasAttribute(r))return K}else if(t.type===q.ATTRIBUTE&&n.getAttribute(r)===e+"")return K;return en(t),e}});var Ze=class{waiting=[];onChange=null;get current(){return this.waiting[0]?.req??null}ask(e){return new Promise(n=>{this.waiting.push({req:e,resolve:n}),this.waiting.length===1&&this.onChange?.()})}answer(e,n=""){let r=this.waiting.shift();r&&(r.resolve({ok:e,value:n}),this.onChange?.())}},dn=globalThis;function pn(t){dn.__home3dAskFactory||(dn.__home3dAskFactory=t)}var fn=j`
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
`;var Mr={1:4,2:8,3:12,4:16,5:20,6:24,8:32},Er={control:6,card:8,pill:999},Ar={section:18,card:15,body:14,hint:12,label:12},Tr=44;function mn(){let t=[];for(let[e,n]of Object.entries(Mr))t.push(`--fp3d-space-${e}: ${n}px;`);for(let[e,n]of Object.entries(Er))t.push(`--fp3d-radius-${e}: ${n}px;`);for(let[e,n]of Object.entries(Ar))t.push(`--fp3d-type-${e}: ${n}px;`);return t.push(`--fp3d-touch: ${Tr}px;`),t.join(`
`)}var hn=j`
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
`;var xt={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},Or=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"realistic",base:"realistic",group:"neon",aliases:["realistic","real","photo"]}],gn=[{id:"focus",ref:"amluto.style-night/focus",base:"neon",group:"used",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",ref:"amluto.style-night/synthwave",base:"neon",group:"used",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"cozy",ref:"amluto.style-cozy/cozy",base:"day",group:"used",...xt,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",ref:"amluto.style-cozy/evening",base:"neon",group:"used",...xt,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",ref:"amluto.style-cozy/winter",base:"neon",group:"used",...xt,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",ref:"amluto.style-studio/model",base:"day",group:"used",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",ref:"amluto.style-studio/pastel",base:"day",group:"used",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",ref:"amluto.style-studio/warm",base:"day",group:"used",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var Ai=new Map(Or.map(t=>[t.id,t])),Ti=new Map(gn.map(t=>[t.id,t])),Oi=new Map(gn.map(t=>[t.ref,t]));var yt={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",switchOff:"rgba(255, 255, 255, 0.1)",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},bn={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",switchOff:"#75849a",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},xn={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",switchOff:"#6b7280",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function _t(t){let e=n=>n.replace(/[A-Z]/g,r=>`-${r.toLowerCase()}`);return Object.entries(t).map(([n,r])=>`--fp3d-s-${e(n)}: ${r};`).join(`
`)}var yn=t=>t.replace(/[A-Z]/g,e=>`-${e.toLowerCase()}`),Cr=Object.keys(yt).filter(t=>t!=="colorScheme").map(t=>`--fp3d-${yn(t)}: var(--fp3d-s-${yn(t)}, ${yt[t]});`).join(`
`),Lr=mn(),Je=j`
  ${hn}
  :host {
    ${ue(Cr)}
    ${ue(Lr)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${ue(_t(bn))}
  }
  :host([contrast]) {
    ${ue(_t(xn))}
  }
`,Qe=j`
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
  ${fn}
`;var Ir=/^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i,_n=globalThis,Fr=t=>Ir.test(t)?"rtl":"ltr";function wn(t,e=_n.__home3dShown??"en"){_n.__home3dShown=e;let n=Fr(e);t.getAttribute("lang")!==e&&t.setAttribute("lang",e),t.getAttribute("dir")!==n&&t.setAttribute("dir",n)}var kn="fp3d-ask-dialog";function zr(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function Dr(t=typeof document>"u"?null:document.activeElement){let e=null;for(let n=t;n;n=n.shadowRoot?.activeElement??null)n.hasAttribute("contrast")?e="contrast":n.hasAttribute("light")&&(e="light");return e}function Nr(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function kt(t,e){let n=Nr(e)??Dr();t.toggleAttribute("light",n==="light"),t.toggleAttribute("contrast",n==="contrast"),wn(t)}function Vr(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var wt=class extends Q{queue=new Ze;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let n=this.queue.current;if(n){if(e&&n.matches&&!n.matches(this.typed)){this.showWrong();return}this.queue.answer(e||n.cancel===void 0,n.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):bt(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=zr(),kt(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,n=globalThis.__home3dNavOpen;if(e&&!this.backRelease&&n)this.backRelease=n(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let o=this.backRelease;this.backRelease=null,o()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let r=this.renderRoot.querySelector("input");r?(r.focus(),r.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?D`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${n=>this.key(n)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?D`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:T}
        ${e.input!==void 0?D`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${cn(this.typed)} @input=${n=>{this.typed=n.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?D`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:T}`:T}
        <div class="buttons">
          ${e.cancel!==void 0?D`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:T}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:T}static styles=[Je,Qe,j`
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
    `]};Xe(kn,wt);var Ie=null;pn(()=>typeof document>"u"?null:{ask(t){Ie??=document.createElement(kn);let e=Vr();return Ie.parentNode!==e&&!Ie.queue?.current&&e.appendChild(Ie),Ie.ask(t)}});var vn=null;typeof document<"u"&&document.addEventListener("pointerdown",t=>vn=t.composedPath()[0]??null,!0);function Ur(t,e,n){return t===e&&(n===null||n===e)}function Sn(t){let e=Ur(t.target,t.currentTarget,vn);return e&&globalThis.__home3dQuiet?.(),e}var Hr=new Map;var Wr=new Map;function Br(t){return Array.isArray(t.parts)}function Rn(t){return t.startsWith("pack:")}function et(t){if(!Rn(t))return;let e=Hr.get(t);return Wr.get(t)??(e&&Br(e)?e:void 0)}var jr={type:"none",pitch:35,overhang:.4},cs={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...jr}};var $n=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);function vt(t){return $n.has(t)||!!et(t)?.light}var Gr=new Set([...$n,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);var Kr=["interior","front","front_glass","sidelight","sidelights","glass","sliding","passage"],Yr=["standard","bars","glass_wall"],qr=["sectional","up_and_over","roller"];function Pn(t,e){return t.type==="garage"?t.style&&qr.includes(t.style)?t.style:"sectional":t.type==="door"?t.style&&Kr.includes(t.style)?t.style:e?"front":"interior":t.style&&Yr.includes(t.style)?t.style:"standard"}function Mn(t,e,n,r){if(e!=="sidelight"&&e!=="sidelights")return null;let o=e==="sidelights",i=t-.04,s=Math.min(1.05,Math.max(.6,i-(o?.6:.3))),l=(i-s)/(o?2:1),a=r.sidelight_width??l,u=o?r.sidelight_width2??r.sidelight_width??l:0;a=Math.max(.1,a),u=o?Math.max(.1,u):0;let d=i-.5;if(a+u>d){let h=Math.max(0,d)/(a+u);a*=h,u*=h}return o?{panels:[[.02,.02+a],[t-.02-u,t-.02]],x0:.02+a,x1:t-.02-u}:(n?!!r.sidelight_hinge:!r.sidelight_hinge)?{panels:[[.02,.02+a]],x0:.02+a,x1:t-.02}:{panels:[[t-.02-a,t-.02]],x0:.02,x1:t-.02-a}}function En(t){return t==="front"||t==="front_glass"||t==="sidelight"||t==="sidelights"}function ge(t){let e=0;for(let n=0;n<t.length;n++){let[r,o]=t[n],[i,s]=t[(n+1)%t.length];e+=r*s-i*o}return e/2}function An(t){return Math.abs(ge(t))}function St(t,e){let n=1/0;for(let r=0;r<e.length;r++){let o=e[r],i=e[(r+1)%e.length],s=i[0]-o[0],l=i[1]-o[1],a=s*s+l*l,u=a>0?Math.max(0,Math.min(1,((t[0]-o[0])*s+(t[1]-o[1])*l)/a)):0;n=Math.min(n,Math.hypot(t[0]-o[0]-u*s,t[1]-o[1]-u*l))}return n}function Rt(t){let e=Xr(t);if(t.length<3||oe(e,t)&&St(e,t)>=.6)return e;let n=t.map(f=>f[0]),r=t.map(f=>f[1]),[o,i,s,l]=[Math.min(...n),Math.max(...n),Math.min(...r),Math.max(...r)],a=24,u=e,d=oe(e,t)?St(e,t):-1;for(let f=0;f<=a;f++)for(let h=0;h<=a;h++){let m=[o+(i-o)*f/a,s+(l-s)*h/a];if(!oe(m,t))continue;let _=St(m,t);_>d+1e-9&&([u,d]=[m,_])}return u}function Xr(t){let e=ge(t);if(Math.abs(e)<1e-9){let o=t.length||1;return[t.reduce((i,s)=>i+s[0],0)/o,t.reduce((i,s)=>i+s[1],0)/o]}let n=0,r=0;for(let o=0;o<t.length;o++){let[i,s]=t[o],[l,a]=t[(o+1)%t.length],u=i*a-l*s;n+=(i+l)*u,r+=(s+a)*u}return[n/(6*e),r/(6*e)]}function oe(t,e){let n=!1;for(let r=0,o=e.length-1;r<e.length;o=r++){let[i,s]=e[r],[l,a]=e[o];s>t[1]!=a>t[1]&&t[0]<(l-i)*(t[1]-s)/(a-s)+i&&(n=!n)}return n}var V=(t,e)=>[t[0]-e[0],t[1]-e[1]],ee=(t,e)=>[t[0]+e[0],t[1]+e[1]],Y=(t,e)=>[t[0]*e,t[1]*e],Se=(t,e)=>t[0]*e[0]+t[1]*e[1],be=(t,e)=>t[0]*e[1]-t[1]*e[0],Fe=t=>Math.hypot(t[0],t[1]),X=t=>{let e=Fe(t)||1;return[t[0]/e,t[1]/e]},$t=t=>[-t[1],t[0]],Tn=t=>[t[1],-t[0]];function tt(t,e,n=[]){let r=e.eps??.005,o=[],i=n.filter(c=>Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1])>.05),s=[],l=c=>{for(let p=0;p<s.length;p++)if(Math.abs(s[p][0]-c[0])<=r&&Math.abs(s[p][1]-c[1])<=r)return p;return s.push([c[0],c[1]]),s.length-1},a=[];for(let c of t){let p=c.points;if(p.length<3||Math.abs(ge(p))<1e-6)continue;let g=ge(p)>0,y=p.map(l);for(let S=0;S<p.length;S++){let z=y[S],L=y[(S+1)%p.length];z!==L&&a.push(g?{u:z,v:L,room:c.id,edge:S,forward:!0}:{u:L,v:z,room:c.id,edge:S,forward:!1})}}let u=i.map(c=>[l(c.a),l(c.b)]),d=new Set;for(let c of t){let p=c.points;p.length<3||(c.wall_splits??[]).forEach((g,y)=>{if(!g||y>=p.length)return;let S=p[y],z=V(p[(y+1)%p.length],S),L=Fe(z);for(let G of g)G>r&&G<L-r&&d.add(l(ee(S,Y(z,G/L))))})}let f=[];for(let c of a){let p=s[c.u],g=s[c.v],y=V(g,p),S=Fe(y),z=Y(y,1/S),L=[];for(let I=0;I<s.length;I++){if(I===c.u||I===c.v)continue;let U=V(s[I],p),H=Se(U,z);H<=r||H>=S-r||Math.abs(be(z,U))<=r&&L.push({t:H,id:I})}L.sort((I,U)=>I.t-U.t);let G=[{t:0,id:c.u},...L,{t:S,id:c.v}];for(let I=0;I+1<G.length;I++){let U=G[I],H=G[I+1],xe=c.forward?U.t:S-H.t,ye=c.forward?H.t:S-U.t;f.push({u:U.id,v:H.id,room:c.room,edge:c.edge,t0:xe,t1:ye})}}let h=new Map;for(let c of f){let p=c.u<c.v?`${c.u}-${c.v}`:`${c.v}-${c.u}`,g=h.get(p);g||h.set(p,g=[]),g.push(c)}let m=c=>({room_id:c.room,edge:c.edge,t0:c.t0,t1:c.t1}),_=new Map;for(let c of f){let p=`${c.room}:${c.edge}`;_.set(p,[..._.get(p)??[],c.t0].sort((g,y)=>g-y))}let M=c=>{let p=t.find(y=>y.id===c.room)?.wall_heights?.[c.edge];if(!Array.isArray(p))return p;let g=_.get(`${c.room}:${c.edge}`)??[];return p[g.indexOf(c.t0)]??null},x=c=>{let p=c.map(M).filter(y=>typeof y=="number"&&y>0);if(p.length)return Math.min(...p);let g=c.map(y=>t.find(S=>S.id===y.room)?.ceiling_height);return g.every(y=>typeof y=="number"&&y>0)?Math.max(...g):void 0},A=c=>{let p=c.map(g=>t.find(y=>y.id===g.room)?.wall_thickness?.[g.edge]).filter(g=>typeof g=="number"&&g>0);return p.length?Math.max(...p):void 0},$=c=>{for(let p of c){let g=t.find(L=>L.id===p.room),y=g?.wall_slopes?.[p.edge];if(!g||!y)continue;let S=g.points[p.edge],z=g.points[(p.edge+1)%g.points.length];return{p:[S[0],S[1]],q:[z[0],z[1]],h0:Math.max(.05,y[0]),h1:Math.max(.05,y[1])}}},k=c=>c.some(p=>M(p)===0),C=c=>{let p=$(c);return p?{height:Math.max(p.h0,p.h1),slope:p}:{height:x(c)}},w=[],O=[],b=[];for(let c of h.values()){let p=c[0],g=c.find(y=>y!==p&&y.u===p.v&&y.v===p.u&&y.room!==p.room);for(let y of c)y!==p&&y!==g&&y.room!==p.room&&o.push(`overlap:${p.room}:${y.room}`);if(k(g?[p,g]:[p])){g&&w.push([p.room,g.room]),O.push(g?[m(p),m(g)]:[m(p)]);continue}if(g){let y=A([p,g])??e.interior;b.push({a:p.u,b:p.v,left:y/2,right:y/2,exterior:!1,roomLeft:p.room,roomRight:g.room,sources:[m(p),m(g)],...C([p,g])})}else b.push({a:p.u,b:p.v,left:0,right:A([p])??e.exterior,exterior:!0,roomLeft:p.room,roomRight:null,sources:[m(p)],...C([p])})}let P=c=>X(V(s[c.b],s[c.a])),R=new Set;for(let c of b){if(c.exterior||c.free)continue;let p=new Set;for(let y of[c.a,c.b])for(let S of b)!S.exterior||S.free||S.a!==y&&S.b!==y||Math.abs(be(P(c),P(S)))>1e-6||(S.roomLeft===c.roomLeft?p.add("left"):S.roomLeft===c.roomRight&&p.add("right"));if(p.size!==1)continue;let g=c.left+c.right;p.has("left")?(c.left=0,c.right=g):(c.left=g,c.right=0),R.add(c)}for(let c of[...R]){let p=[c];for(;p.length;){let g=p.pop();for(let y of[g.a,g.b])for(let S of b){if(S===g||S.exterior||S.free||R.has(S)||S.a!==y&&S.b!==y||Math.abs(be(P(g),P(S)))>1e-6)continue;let z=S.left+S.right,L=g.right===0==Se(P(g),P(S))>0;S.left=L?z:0,S.right=L?0:z,R.add(S),p.push(S)}}}i.forEach((c,p)=>{let[g,y]=u[p];if(g===y)return;let S=[(c.a[0]+c.b[0])/2,(c.a[1]+c.b[1])/2],z=t.find(I=>I.points.length>=3&&oe(S,I.points))?.id??null,L=(c.thickness??e.interior)/2,G=typeof c.height=="number"&&c.height>0?c.height:void 0;b.push({free:c.id,a:g,b:y,left:L,right:L,exterior:!1,roomLeft:z,roomRight:z,sources:[],height:G})}),b=Jr(b,s,d);let E=eo(b,s);return{walls:b.map((c,p)=>{let g=s[c.a],y=s[c.b],S=E.get(`${p}:a`),z=E.get(`${p}:b`),L=to([S.right,z.left,y,z.right,S.left,g],1e-6);return{id:Zr(g,y),a:[g[0],g[1]],b:[y[0],y[1]],left:c.left,right:c.right,exterior:c.exterior,roomLeft:c.roomLeft,roomRight:c.roomRight,sources:c.sources,footprint:L,...c.free?{free:c.free}:{},...c.height!==void 0?{height:c.height}:{},...c.slope?{slope:c.slope}:{}}}),warnings:[...new Set(o)],open:w,noWalls:O,parts:_}}function Zr(t,e){let n=i=>Math.round(i*100),[r,o]=t[0]<e[0]||t[0]===e[0]&&t[1]<=e[1]?[t,e]:[e,t];return`w_${n(r[0])}_${n(r[1])}_${n(o[0])}_${n(o[1])}`}function On(t){return{...t,a:t.b,b:t.a,left:t.right,right:t.left,roomLeft:t.roomRight,roomRight:t.roomLeft}}function Jr(t,e,n=new Set){let r=t.slice(),o=!0;for(;o;){o=!1;let i=new Map;r.forEach((s,l)=>{for(let a of[s.a,s.b]){let u=i.get(a);u||i.set(a,u=[]),u.push(l)}});for(let[s,l]of i){if(l.length!==2||n.has(s))continue;let a=r[l[0]],u=r[l[1]];if(a.b!==s&&(a=On(a)),u.a!==s&&(u=On(u)),a.a===u.b)continue;let d=X(V(e[a.b],e[a.a])),f=X(V(e[u.b],e[u.a]));if(Math.abs(be(d,f))>1e-6||Se(d,f)<=0||a.free||u.free||a.height!==u.height||a.slope||u.slope||a.exterior!==u.exterior||a.roomLeft!==u.roomLeft||a.roomRight!==u.roomRight||Math.abs(a.left-u.left)>1e-9||Math.abs(a.right-u.right)>1e-9)continue;let h={...a,b:u.b,sources:Qr(a.sources,u.sources)},m=r.filter((_,M)=>M!==l[0]&&M!==l[1]);m.push(h),r.length=0,r.push(...m),o=!0;break}}return r}function Qr(t,e){let n=t.map(r=>({...r}));for(let r of e){let o=n.find(i=>i.room_id===r.room_id&&i.edge===r.edge&&(Math.abs(i.t1-r.t0)<1e-6||Math.abs(r.t1-i.t0)<1e-6));o?(o.t0=Math.min(o.t0,r.t0),o.t1=Math.max(o.t1,r.t1)):n.push({...r})}return n}function eo(t,e){let n=new Map;t.forEach((o,i)=>{let s=X(V(e[o.b],e[o.a])),l=[[o.a,{key:`${i}:a`,d:s,left:o.left,right:o.right,angle:Math.atan2(s[1],s[0])}],[o.b,{key:`${i}:b`,d:Y(s,-1),left:o.right,right:o.left,angle:Math.atan2(-s[1],-s[0])}]];for(let[a,u]of l){let d=n.get(a);d||n.set(a,d=[]),d.push(u)}});let r=new Map;for(let[o,i]of n){let s=e[o];i.sort((u,d)=>u.angle-d.angle);let l=u=>({left:ee(s,Y($t(u.d),u.left)),right:ee(s,Y(Tn(u.d),u.right))});for(let u of i)r.set(u.key,l(u));if(i.length<2)continue;let a=4*Math.max(...i.map(u=>Math.max(u.left,u.right)))+1e-9;for(let u=0;u<i.length;u++){let d=i[u],f=i[(u+1)%i.length],h=ee(s,Y($t(d.d),d.left)),m=ee(s,Y(Tn(f.d),f.right)),_=be(d.d,f.d);if(Math.abs(_)<1e-4)continue;let M=be(V(m,h),f.d)/_,x=ee(h,Y(d.d,M));Fe(V(x,s))>a||(r.get(d.key).left=x,r.get(f.key).right=x)}}return r}function to(t,e){let n=t.filter((o,i)=>Fe(V(o,t[(i+1)%t.length]))>e),r=!0;for(;r&&n.length>3;){r=!1;for(let o=0;o<n.length;o++){let i=n[(o+n.length-1)%n.length],s=n[o],l=n[(o+1)%n.length],a=V(s,i),u=V(l,s);if(Math.abs(be(X(a),X(u)))<1e-7&&Se(a,u)>0){n=n.filter((d,f)=>f!==o),r=!0;break}}}return n}function le(t,e,n){let r=t.points[e],o=t.points[(e+1)%t.points.length],i=X(V(o,r));return ee(r,Y(i,n))}function no(t,e){let n=V(t.b,t.a),r=$t(X(n)),o=l=>e.some(a=>a.points.length>=3&&oe(l,a.points)),i=0,s=0;for(let l of[.2,.5,.8]){let a=ee(t.a,Y(n,l));o(ee(a,Y(r,t.left+.2)))&&i++,o(V(a,Y(r,t.right+.2)))&&s++}return i>=2&&s===0?!0:s>=2&&i===0?!1:null}function Cn(t,e,n,r){let o=t.wall?n.find(s=>s.id===t.wall):void 0;if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return!1;let i=(o.thickness??r)/2;return no({a:o.a,b:o.b,left:i,right:i},e)===!1}function Ln(t,e,n){if(t.wall){let o=n.find(l=>l.id===t.wall);if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return null;let i=X(V(o.b,o.a));return{room:{id:t.room_id,name:"",area_id:null,points:[o.a,o.b,ee(o.a,[-i[1],i[0]])]},edge:0}}let r=e.find(o=>o.id===t.room_id);return r&&t.edge<r.points.length?{room:r,edge:t.edge}:null}function In(t,e,n){if(!e.wall)return ro(t,n.room,n.edge,e.offset);let r=t.find(i=>i.free===e.wall);if(!r)return null;let o=le(n.room,0,e.offset);return{wall:r,s:Se(V(o,r.a),X(V(r.b,r.a)))}}function ro(t,e,n,r){for(let o of t){if(!o.sources.find(l=>l.room_id===e.id&&l.edge===n&&r>=l.t0-1e-6&&r<=l.t1+1e-6))continue;let s=le(e,n,r);return{wall:o,s:Se(V(s,o.a),X(V(o.b,o.a)))}}return null}var Fn=4;function zn(t,e,n,r,o){let i=o??tt(t.rooms,e,t.walls??[]).walls,s=[];for(let l of t.openings){let a=Ln(l,t.rooms,t.walls??[]);if(!a)continue;let{room:u,edge:d}=a,f=In(i,l,a),h=le(u,d,l.offset-l.width/2),m=le(u,d,l.offset+l.width/2),_=(m[0]-h[0])/(l.width||1),M=(m[1]-h[1])/(l.width||1),x=(ge(u.points)>=0?1:-1)*(Cn(l,t.rooms,t.walls??[],e.interior)?-1:1),A=[-M*x,_*x],$=[.06,.06];f&&($=f.wall.free||f.wall.roomLeft===u.id?[f.wall.left,f.wall.right]:[f.wall.right,f.wall.left]);let k=(E,v)=>[E[0]+A[0]*v,E[1]+A[1]*v],C=Pn(l,f?.wall.exterior??!1),w=($[0]-$[1])/2,O=[],b=[],P=[];if(l.type==="garage"&&C==="roller"){let E=l.blind_side==="inside",v=E?$[0]:-$[1],c=E?.24:-.24,p=.07,g=le(u,d,l.offset-l.width/2-p),y=le(u,d,l.offset+l.width/2+p);O.push([k(h,E?v-.04:v+.04),k(m,E?v-.04:v+.04)],[k(g,v),k(y,v)],[k(g,v+c),k(y,v+c)],[k(g,v),k(g,v+c)],[k(y,v),k(y,v+c)])}else if(l.type==="garage"){let E=k(h,$[0]-.04),v=k(m,$[0]-.04);O.push([E,v]),b.push([E,k(h,$[0]+Math.min(2,l.height))],[v,k(m,$[0]+Math.min(2,l.height))])}else if(l.type==="door"){let E=l.swing==="out",v=E?-$[1]:$[0],c=l.hinge==="left"==x>0,p=l.leaves===2,g=h,y=m,S=Mn(l.width,C,c,l);if(S){let I=U=>U<=.02?h:U>=l.width-.02?m:le(u,d,l.offset-l.width/2+U);g=I(S.x0),y=I(S.x1);for(let[U,H]of S.panels)O.push([k(I(U),w+.035),k(I(H),w+.035)],[k(I(U),w-.035),k(I(H),w-.035)])}let z=[(g[0]+y[0])/2,(g[1]+y[1])/2],L=(p?.5:1)*Math.hypot(y[0]-g[0],y[1]-g[1]),G=(I,U)=>{let H=k(I,v),xe=k(U,v),ye=k(I,v+(E?-L:L)),or=(ye[0]-H[0])*(xe[1]-H[1])-(ye[1]-H[1])*(xe[0]-H[0]);P.push({d:`M${H[0]} ${H[1]}L${ye[0]} ${ye[1]}A${L} ${L} 0 0 ${or>0?1:0} ${xe[0]} ${xe[1]}`,r:L})};C==="passage"?b.push([k(h,w),k(m,w)]):C==="sliding"?O.push([k(g,v),k(y,v)]):p?(G(g,z),G(y,z)):G(c?g:y,c?y:g)}else if(O.push([k(h,w+.035),k(m,w+.035)],[k(h,w-.035),k(m,w-.035)]),l.leaves===2){let E=[(h[0]+m[0])/2,(h[1]+m[1])/2];O.push([k(E,$[0]),k(E,-$[1])])}let R=r.get(l.id);s.push({id:l.id,type:l.type,front:l.type==="door"&&En(C),gap:[k(h,$[0]+.01),k(m,$[0]+.01),k(m,-$[1]-.01),k(h,-$[1]-.01)],lines:O,dashed:b,arcs:P,hit:[k(h,w),k(m,w)],pick:n.get(l.id)??null,open:!!R?.sensed&&(R.open>.05||(R.open2??0)>.05||R.tilt>.05||(R.tilt2??0)>.05||l.type==="garage"&&R.cover!==null&&R.cover<.95),covered:!!R&&l.type!=="garage"&&R.cover!==null&&R.cover>.5})}return s}var so=24;var sa=so*Fn;function Dn(t,e){return String(Number(t.toFixed(e)))}function Pt(t,e=2){let n=t<0?"-":"",r=Math.round(Math.abs(t)/.0254*(e>=2?10:1))/(e>=2?10:1),o=Math.floor(r/12+1e-9),i=r-o*12,s=Dn(i,e>=2?1:0);return o?i<.05?`${n}${o}'`:`${n}${o}' ${s}"`:`${n}${s}"`}function Nn(t,e,n){return e==="imperial"?`${Dn(t/(.3048*.3048),1)} ft\xB2`:`${n(t)} m\xB2`}function te(t,e=!0){let n=t.map(([r,o],i)=>i?["L",r,o]:["M",r,o]);return e&&n.length&&n.push(["Z"]),n}function Z(t,e,n,r){return[["M",t,e],["L",n,r]]}function Mt(t,e,n,r,o){let i=Math.max(1,Math.ceil(Math.abs(o)/(Math.PI/2)-1e-9)),s=o/i,l=4/3*Math.tan(s/4),a=[],u=r;for(let d=0;d<i;d++){let f=u+s,[h,m]=[t+n*Math.cos(u),e+n*Math.sin(u)],[_,M]=[t+n*Math.cos(f),e+n*Math.sin(f)];a.push(["C",h-l*n*Math.sin(u),m+l*n*Math.cos(u),_+l*n*Math.sin(f),M-l*n*Math.cos(f),_,M]),u=f}return a}function Vn(t,e,n){return[["M",t+n,e],...Mt(t,e,n,0,2*Math.PI),["Z"]]}var ao=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],lo=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];function Re(t,e,n=!1){let r=n?lo:ao,o=0;for(let i of t){let s=i.codePointAt(0);o+=s>=32&&s<=126?r[s-32]:556}return o/1e3*e}var ze=[50,100,200,500],F=10,jn=26,Et=110,Un=22,uo=8,co=15,B="#1d1f23",Hn="#2b2d31",po="#7a7f88",Wn="#f6f6f4";function fo(t,e){let[n,r]=t==="a3"?[297,420]:[210,297];return e==="portrait"?{w:n,h:r}:{w:r,h:n}}function Kn(t,e){return{x0:F+4,y0:F+4,x1:t-F-4,y1:e-F-jn-4}}function mo(t,e){let n=[...t.rooms.filter(i=>i.points.length>=3).flatMap(i=>i.points),...e.flatMap(i=>i.footprint)];if(!n.length)return null;let r=n.map(i=>i[0]),o=n.map(i=>i[1]);return{x0:Math.min(...r),z0:Math.min(...o),x1:Math.max(...r),z1:Math.max(...o)}}function Bn(t,e,n){let r=1e3/e,o=Kn(n.w,n.h);return(t.x1-t.x0)*r+2*Un<=o.x1-o.x0&&(t.z1-t.z0)*r+2*Un<=o.y1-o.y0}function ho(t,e,n){if(e!=="auto")return{scale:e,fits:!t||Bn(t,e,n)};if(!t)return{scale:100,fits:!0};for(let r of ze)if(Bn(t,r,n))return{scale:r,fits:!0};return{scale:ze[ze.length-1],fits:!1}}var J=(t,e)=>t[0]*e[0]+t[1]*e[1],se=(t,e)=>[t[0]-e[0],t[1]-e[1]],ie=(t,e,n,r=[0,0],o=0)=>[t[0]+e[0]*n+r[0]*o,t[1]+e[1]*n+r[1]*o];function go(t){let e=[];for(let n of t){if(!n.exterior||n.free)continue;let r=Math.hypot(n.b[0]-n.a[0],n.b[1]-n.a[1]);if(r<.05)continue;let o=[(n.b[0]-n.a[0])/r,(n.b[1]-n.a[1])/r],i=[o[1],-o[0]],s=ie(n.a,o,0,i,n.right),l=n.footprint.filter(u=>Math.abs(J(se(u,n.a),i)-n.right)<.005).map(u=>J(se(u,s),o)),a=l.length>=2?l:[0,r];e.push({o:s,u:o,n:i,s0:Math.min(...a),s1:Math.max(...a),depth:n.left+n.right})}for(let n=!0;n;){n=!1;for(let r=0;r<e.length&&!n;r++)for(let o=r+1;o<e.length&&!n;o++){let i=e[r],s=e[o];if(J(i.u,s.u)<.9999||Math.abs(J(se(s.o,i.o),i.n))>.01)continue;let l=J(se(ie(s.o,s.u,s.s0),i.o),i.u),a=J(se(ie(s.o,s.u,s.s1),i.o),i.u);Math.min(l,a)>i.s1+.02||Math.max(l,a)<i.s0-.02||(e[r]={...i,s0:Math.min(i.s0,l,a),s1:Math.max(i.s1,l,a),depth:Math.max(i.depth,s.depth)},e.splice(o,1),n=!0)}}return e}function bo(t,e){let n=[t.s0,t.s1];for(let r of e){let o=J(se(r.mid,t.o),t.n),i=J(se(r.mid,t.o),t.u);if(!(o>.02||o<-t.depth-.05||i<t.s0-.01||i>t.s1+.01))for(let s of r.ends)n.push(Math.min(t.s1,Math.max(t.s0,J(se(s,t.o),t.u))))}return n.sort((r,o)=>r-o),n.filter((r,o)=>o===0||r-n[o-1]>.005)}function xo(t){if(t.length!==4)return null;let e=t.map((r,o)=>se(t[(o+1)%4],r)),n=e.map(r=>Math.hypot(r[0],r[1]));if(n.some(r=>r<.05))return null;for(let r=0;r<4;r++)if(Math.abs(J(e[r],e[(r+1)%4])/(n[r]*n[(r+1)%4]))>.01)return null;return[n[0],n[1]]}function yo(t){let e=t.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi)?.map(Number)??[];return e.length!==11?null:{h:[e[0],e[1]],leaf:[e[2],e[3]],f:[e[9],e[10]],sweep:e[8]===1}}function Yn(t,e,n){let{w:r,h:o}=fo(n.paper,n.orientation),i={exterior:t.settings.wall_exterior,interior:t.settings.wall_interior},s=tt(e.rooms,i,e.walls??[]).walls,l=mo(e,s),{scale:a,fits:u}=ho(l,n.scale,{w:r,h:o}),d=1e3/a,f=Kn(r,o),h=l?(l.x0+l.x1)/2:0,m=l?(l.z0+l.z1)/2:0,_=(f.x0+f.x1)/2,M=(f.y0+f.y1)/2,x=b=>[_+(b[0]-h)*d,M+(b[1]-m)*d],A=[],$=(b,P)=>A.push({k:"path",d:b,...P}),k=(b,P,R,E,v={})=>A.push({k:"text",x:b,y:P,text:R,size:E,anchor:"middle",color:B,...v}),C=b=>n.unit==="imperial"?Pt(b,1):n.num(b,2);for(let b of e.rooms)b.points.length>=3&&$(te(b.points.map(x)),{fill:Wn});if(n.furniture){let b=e.rooms.filter(P=>P.points.length>=3);for(let P of e.furniture){if(!(P.w>=.1&&P.d>=.1)||P.w*P.d<.03||vt(P.type)||!b.some(p=>oe([P.x,P.z],p.points)))continue;let R=P.rotation*Math.PI/180,[E,v]=[Math.cos(R),Math.sin(R)],c=[[-P.w/2,-P.d/2],[P.w/2,-P.d/2],[P.w/2,P.d/2],[-P.w/2,P.d/2]].map(([p,g])=>[P.x+p*E-g*v,P.z+p*v+g*E]);$(te(c.map(x)),{stroke:po,width:.18})}}for(let b of s)$(te(b.footprint.map(x)),{fill:Hn});let w=zn(e,i,new Map,new Map,s);for(let b of w){let P=b.gap.map(x);$(te(P),{fill:"#ffffff"}),$([...Z(...P[0],...P[3]),...Z(...P[1],...P[2])],{stroke:Hn,width:.25});for(let[R,E]of b.lines)$(Z(...x(R),...x(E)),{stroke:B,width:.2});for(let[R,E]of b.dashed)$(Z(...x(R),...x(E)),{stroke:B,width:.18,dash:[1.2,.8]});for(let R of b.arcs){let E=yo(R.d);if(!E)continue;let[v,c,p]=[x(E.h),x(E.leaf),x(E.f)],g=Math.hypot(c[0]-v[0],c[1]-v[1]),y=Math.atan2(c[1]-v[1],c[0]-v[0]),S=Math.atan2(p[1]-v[1],p[0]-v[0])-y;if(E.sweep)for(;S<=0;)S+=2*Math.PI;else for(;S>=0;)S-=2*Math.PI;$(Z(...v,...c),{stroke:B,width:.25}),$([["M",...c],...Mt(v[0],v[1],g,y,S)],{stroke:B,width:.13})}}for(let b of e.rooms){if(b.points.length<3)continue;let P=b.label_offset?Rt(b.points).map((g,y)=>g+b.label_offset[y]):Rt(b.points),[R,E]=x(P),v=xo(b.points),c=[[b.name,3,!0],[Nn(An(b.points),n.unit,g=>n.num(g,1)),2.4,!1]];v&&c.push([`${C(v[0])} \xD7 ${C(v[1])}`,2.2,!1]);let p=E-(c.length-1)*3.2/2+1;for(let[g,y,S]of c)k(R,p,g,y,{bold:S,halo:Wn}),p+=3.4}let O=w.map(b=>({ends:[b.gap[0],b.gap[1]],mid:[(b.hit[0][0]+b.hit[1][0])/2,(b.hit[0][1]+b.hit[1][1])/2]}));for(let b of go(s)){let P=bo(b,O);(P.length>2?[P,[b.s0,b.s1]]:[P]).forEach((E,v)=>_o(b,E,(v?co:uo)/d,d,x,$,k,C))}return wo(A,r,o,a,n,e.name,t.settings.north??0),{sheet:{w:r,h:o,title:`${n.home} \u2013 ${e.name}`,items:A},scale:a,fits:u}}function _o(t,e,n,r,o,i,s,l){let a=1.5/r,u=1.5/r;i(Z(...o(ie(t.o,t.u,e[0],t.n,n)),...o(ie(t.o,t.u,e[e.length-1],t.n,n))),{stroke:B,width:.15});let d=1.2/r,f=[(t.u[0]+t.n[0])*Math.SQRT1_2,(t.u[1]+t.n[1])*Math.SQRT1_2];for(let A of e){i(Z(...o(ie(t.o,t.u,A,t.n,a)),...o(ie(t.o,t.u,A,t.n,n+u))),{stroke:B,width:.1});let $=ie(t.o,t.u,A,t.n,n);i(Z(...o([$[0]-f[0]*d,$[1]-f[1]*d]),...o([$[0]+f[0]*d,$[1]+f[1]*d])),{stroke:B,width:.35})}let h=Math.atan2(t.u[1],t.u[0])*180/Math.PI;h>90.01?h-=180:h<=-89.99&&(h+=180);let m=h*Math.PI/180,_=[Math.sin(m),-Math.cos(m)],M=2.2,x=J(_,t.n)>0;for(let A=1;A<e.length;A++){let $=e[A]-e[A-1],k=l($),C=Re(k,M)+1>$*r,w=(x?.8:.8+M*.72)+(C?M+.6:0),[O,b]=o(ie(t.o,t.u,(e[A]+e[A-1])/2,t.n,n+w/r));s(O,b,k,M,{angle:h})}}function wo(t,e,n,r,o,i,s){let l=(R,E,v)=>t.push({k:"path",d:R,stroke:B,width:E,...v?{fill:v}:{}}),a=(R,E,v,c,p="start",g=!1)=>t.push({k:"text",x:R,y:E,text:v,size:c,anchor:p,bold:g,color:B});l(te([[F,F],[e-F,F],[e-F,n-F],[F,n-F]]),.5);let u=e-F-Et,d=n-F-jn;l(te([[u,d],[e-F,d],[e-F,n-F],[u,n-F]]),.35,"#ffffff"),l(Z(u,d+10,e-F,d+10),.2),l(Z(u,d+18,e-F,d+18),.2),a(u+3,d+7,Gn(o.home,Et-6,4.2,!0),4.2,"start",!0),a(u+3,d+15.2,Gn(i,Et-6,3.2),3.2);let f=`${o.paper.toUpperCase()}`;a(u+3,d+23.2,o.scaleText(`1:${r}`,f),2.6),a(e-F-3,d+23.2,o.date,2.6,"end"),a(e-F-3,d+15.2,o.unitsText,2.4,"end");let h=1e3/r,m=[20,10,5,4,2,1].find(R=>R*h<=70)??1,_=4,M=F+6,x=n-F-12;for(let R=0;R<_;R++){let E=M+m*h*R/_,v=M+m*h*(R+1)/_;l(te([[E,x],[v,x],[v,x+2],[E,x+2]]),.2,R%2?"#ffffff":B)}let A=o.unit==="imperial"?R=>Pt(R,0):R=>`${o.num(R,R%1?1:0)} m`;a(M,x+6,"0",2.4,"middle"),a(M+m*h/2,x+6,A(m/2),2.4,"middle"),a(M+m*h,x+6,A(m),2.4,"middle");let $=e-F-14,k=F+16,C=7,w=s*Math.PI/180;t.push({k:"path",d:Vn($,k,C),stroke:B,width:.25});let O=(R,E)=>[$+R*Math.cos(w)-E*Math.sin(w),k+R*Math.sin(w)+E*Math.cos(w)];t.push({k:"path",d:te([O(0,-C+.5),O(2.6,C-2),O(0,C-3.6)]),fill:B}),t.push({k:"path",d:te([O(0,-C+.5),O(-2.6,C-2),O(0,C-3.6)]),stroke:B,width:.25,fill:"#ffffff"});let[b,P]=O(0,-C-3.2);a(b,P+1.3,"N",3.6,"middle",!0)}function Gn(t,e,n,r=!1){if(Re(t,n,r)<=e)return t;let o=t;for(;o.length>1&&Re(`${o}\u2026`,n,r)>e;)o=o.slice(0,-1);return`${o}\u2026`}var W=t=>String(Math.round(t*1e3)/1e3),qn=t=>t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");function ko(t){return t.map(e=>e[0]+e.slice(1).map(n=>W(n)).join(" ")).join("")}function vo(t){if(t.k==="path"){let n=[`d="${ko(t.d)}"`,`fill="${t.fill??"none"}"`];return t.stroke&&n.push(`stroke="${t.stroke}"`,`stroke-width="${W(t.width??.25)}"`,'stroke-linejoin="round"'),t.dash&&n.push(`stroke-dasharray="${t.dash.map(W).join(" ")}"`),`<path ${n.join(" ")}/>`}let e=[`x="${W(t.x)}"`,`y="${W(t.y)}"`,`font-size="${W(t.size)}"`,`fill="${t.color??"#000"}"`];return t.anchor!=="start"&&e.push(`text-anchor="${t.anchor}"`),t.bold&&e.push('font-weight="bold"'),t.halo&&e.push(`stroke="${t.halo}" stroke-width="0.8" stroke-linejoin="round" paint-order="stroke"`),t.angle&&e.push(`transform="rotate(${W(t.angle)} ${W(t.x)} ${W(t.y)})"`),`<text ${e.join(" ")}>${qn(t.text)}</text>`}function At(t){let e=Math.max(...t.map(s=>s.w)),n=t.reduce((s,l)=>s+l.h,0)+10*(t.length-1),r=0,o=t.map(s=>{let l=`<g transform="translate(0 ${W(r)})"><rect width="${W(s.w)}" height="${W(s.h)}" fill="#fff"/>${s.items.map(vo).join("")}</g>`;return r+=s.h+10,l}),i=t.length===1?t[0].title:t[0]?.title.split(" \u2013 ")[0]??"";return`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W(e)}mm" height="${W(n)}mm" viewBox="0 0 ${W(e)} ${W(n)}" font-family="Helvetica, Arial, sans-serif"><title>${qn(i)}</title>${o.join("")}</svg>
`}var De=72/25.4,N=t=>{let e=(Math.round(t*1e3)/1e3).toFixed(3).replace(/\.?0+$/,"");return e==="-0"?"0":e};function nt(t){let e=/^#?([0-9a-f]{6})$/i.exec(t??""),n=e?parseInt(e[1],16):0;return[n>>16&255,n>>8&255,n&255].map(r=>r/255)}var So={"\u20AC":128,"\u201A":130,"\u201E":132,"\u2026":133,"\u2018":145,"\u2019":146,"\u201C":147,"\u201D":148,"\u2022":149,"\u2013":150,"\u2014":151,"\u2122":153};function Xn(t){let e="(";for(let n of t){let r=n.codePointAt(0),o=So[n]??(r>=32&&r<=126||r>=160&&r<=255?r:63);o===40||o===41||o===92?e+=`\\${String.fromCharCode(o)}`:o>126?e+=`\\${o.toString(8).padStart(3,"0")}`:e+=String.fromCharCode(o)}return`${e})`}function Ro(t){return t.map(e=>e[0]==="M"?`${N(e[1])} ${N(e[2])} m`:e[0]==="L"?`${N(e[1])} ${N(e[2])} l`:e[0]==="C"?`${e.slice(1).map(n=>N(n)).join(" ")} c`:"h").join(`
`)}function $o(t){let e=[`${N(De)} 0 0 ${N(-De)} 0 ${N(t.h*De)} cm`,"1 J 1 j"];for(let n of t.items)if(n.k==="path"){if(!n.fill&&!n.stroke)continue;let r=[Ro(n.d)];n.fill&&r.unshift(`${nt(n.fill).map(N).join(" ")} rg`),n.stroke&&r.unshift(`${nt(n.stroke).map(N).join(" ")} RG ${N(n.width??.25)} w [${(n.dash??[]).map(N).join(" ")}] 0 d`),r.push(n.fill&&n.stroke?"B":n.fill?"f":"S"),e.push(r.join(`
`))}else{let r=(n.angle??0)*Math.PI/180,[o,i]=[Math.cos(r),Math.sin(r)],s=n.anchor==="start"?0:Re(n.text,n.size,!!n.bold)*(n.anchor==="middle"?.5:1),l=n.x-o*s,a=n.y-i*s,u=`/${n.bold?"F2":"F1"} ${N(n.size)} Tf ${N(o)} ${N(i)} ${N(i)} ${N(-o)} ${N(l)} ${N(a)} Tm ${Xn(n.text)}`;n.halo&&e.push(`BT ${nt(n.halo).map(N).join(" ")} RG 0.8 w [] 0 d 1 Tr ${u} Tj 0 Tr ET`),e.push(`BT ${nt(n.color).map(N).join(" ")} rg ${u} Tj ET`)}return e.join(`
`)}function Zn(t,e=new Date){let n=[],r=x=>n.push(x),o=r(""),i=r(""),s=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),l=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),a=[];for(let x of t){let A=$o(x),$=r(`<< /Length ${A.length} >>
stream
${A}
endstream`);a.push(r(`<< /Type /Page /Parent ${i} 0 R /MediaBox [0 0 ${N(x.w*De)} ${N(x.h*De)}] /Resources << /Font << /F1 ${s} 0 R /F2 ${l} 0 R >> >> /Contents ${$} 0 R >>`))}n[o-1]=`<< /Type /Catalog /Pages ${i} 0 R >>`,n[i-1]=`<< /Type /Pages /Kids [${a.map(x=>`${x} 0 R`).join(" ")}] /Count ${a.length} >>`;let u=x=>String(x).padStart(2,"0"),d=`D:${e.getUTCFullYear()}${u(e.getUTCMonth()+1)}${u(e.getUTCDate())}${u(e.getUTCHours())}${u(e.getUTCMinutes())}${u(e.getUTCSeconds())}Z`,f=r(`<< /Title ${Xn(t[0]?.title??"")} /Producer (Home 3D) /CreationDate (${d}) >>`),h=`%PDF-1.4
%\xE2\xE3\xCF\xD3
`,m=[];n.forEach((x,A)=>{m.push(h.length),h+=`${A+1} 0 obj
${x}
endobj
`});let _=h.length;h+=`xref
0 ${n.length+1}
0000000000 65535 f 
${m.map(x=>`${String(x).padStart(10,"0")} 00000 n 
`).join("")}`,h+=`trailer
<< /Size ${n.length+1} /Root ${o} 0 R /Info ${f} 0 R >>
startxref
${_}
%%EOF
`;let M=new Uint8Array(h.length);for(let x=0;x<h.length;x++)M[x]=h.charCodeAt(x)&255;return M}var Po=["tile","slate","metal","green"],Mo=["brick","render","timber","stone"],Eo=["herringbone","large_tiles","vinyl"];var ya=Object.fromEntries([...Po,...Mo,...Eo].map((t,e)=>[t,e+1]));var Tt=2;var Jn=t=>Math.floor(t/Tt+.25);var Ao=1e-10,ae=class{p=[];c=[];add(e,n,r=()=>!0){let o=e?.attributes.position;if(!e||!o)return;let i=e.attributes.color,s=e.attributes.fold,l=e.index?.array,a=l?e.index.count:o.count,u=o.array,d=f=>l?l[f]:f;for(let f=0;f*3+2<a;f++){if(!r(f))continue;let h=[d(f*3),d(f*3+1),d(f*3+2)];if(s){let b=s.array[h[0]];if(b>=16&&b<32||b>=48&&b<64)continue}let m=h.map(b=>[u[b*3],u[b*3+1]+n,u[b*3+2]]),_=m[1][0]-m[0][0],M=m[1][1]-m[0][1],x=m[1][2]-m[0][2],A=m[2][0]-m[0][0],$=m[2][1]-m[0][1],k=m[2][2]-m[0][2],C=M*k-x*$,w=x*A-_*k,O=_*$-M*A;if(!(C*C+w*w+O*O<Ao)&&!m.some(b=>b.some(P=>!Number.isFinite(P)))){for(let b of m)this.p.push(b[0],b[1],b[2]);for(let b of h){let P=i?Jn(i.array[b*i.itemSize])*Tt:0;for(let R=0;R<3;R++)this.c.push(i?Math.min(1,Math.max(0,i.array[b*i.itemSize+R]-P)):.8)}}}}part(e,n){return this.p.length?{group:e,kind:n,positions:new Float32Array(this.p),colors:new Float32Array(this.c)}:null}};function Qn(t,e){let n=[],r=i=>i&&n.push(i),o=t.floors.filter(i=>!e.floors||e.floors.includes(i.floor.id)).sort((i,s)=>i.floor.elevation-s.floor.elevation);for(let i of o){let s=i.floor.elevation,l=i.floor.name,a=i.geo.furnitureTris??[],u=_=>a.some(M=>_>=M.start&&_<M.end),d=new ae;d.add(i.geo.floor,s),r(d.part(l,"floors"));let f=new ae;f.add(i.geo.walls,s,_=>!u(_)),r(f.part(l,"walls"));let h=new ae;h.add(i.framesMesh?.geometry,s),h.add(i.blindsMesh?.geometry,s),r(h.part(l,"openings"));let m=new ae;if(m.add(i.glassMesh?.geometry,s),r(m.part(l,"glass")),e.furniture&&a.length){let _=new ae;_.add(i.geo.walls,s,u),r(_.part(l,"furniture"))}}if(e.roof){let i=new ae,s=new ae,l=new Set(o.map(a=>a.floor.id));for(let a of t.roofGeos??[]){if(e.floors&&!l.has(a.floor.id))continue;let u=a.floor.elevation+a.base;for(let d of[a.solid,a.cheeks,a.win?.solid,a.winRoof?.solid])d?.count&&i.add(d.geometry(),u);for(let d of[a.glass,a.win?.glass,a.winRoof?.glass])d?.count&&s.add(d.geometry(),u)}r(i.part(e.roofName,"roof")),r(s.part(e.roofName,"glass"))}return n}var er=t=>t.reduce((e,n)=>e+n.positions.length/9,0);var Ot={walls:"Walls",floors:"Floors",openings:"Doors and windows",glass:"Glass",furniture:"Furniture",roof:"Roof"};function To(t){let e=new Float32Array(t.length);for(let n=0;n<t.length;n+=9){let r=t[n+3]-t[n],o=t[n+4]-t[n+1],i=t[n+5]-t[n+2],s=t[n+6]-t[n],l=t[n+7]-t[n+1],a=t[n+8]-t[n+2],u=o*a-i*l,d=i*s-r*a,f=r*l-o*s,h=Math.hypot(u,d,f)||1;u/=h,d/=h,f/=h;for(let m=0;m<3;m++)e.set([u,d,f],n+m*3)}return e}function tr(t,e="Home 3D"){let n=[],r=0,o=[],i=[],s=(w,O,b)=>{n.push(w),o.push({buffer:0,byteOffset:r,byteLength:w.byteLength,target:34962}),r+=w.byteLength;let P={bufferView:o.length-1,componentType:5126,count:w.length/3,type:O};if(b){let R=[1/0,1/0,1/0],E=[-1/0,-1/0,-1/0];for(let v=0;v<w.length;v++)R[v%3]=Math.min(R[v%3],w[v]),E[v%3]=Math.max(E[v%3],w[v]);P.min=R,P.max=E}return i.push(P),i.length-1},l=[...new Set(t.map(w=>w.kind))],a=l.map(w=>({name:Ot[w],pbrMetallicRoughness:{baseColorFactor:[1,1,1,w==="glass"?.35:1],metallicFactor:0,roughnessFactor:w==="glass"?.1:.9},doubleSided:!0,...w==="glass"?{alphaMode:"BLEND"}:{}})),u=[],d=[],f=new Map;for(let w of t){let O=s(w.positions,"VEC3",!0),b=s(To(w.positions),"VEC3",!1),P=s(w.colors,"VEC3",!1);u.push({name:`${w.group} \u2013 ${Ot[w.kind]}`,primitives:[{attributes:{POSITION:O,NORMAL:b,COLOR_0:P},material:l.indexOf(w.kind),mode:4}]}),d.push({name:Ot[w.kind],mesh:u.length-1});let R=f.get(w.group)??[];R.push(d.length-1),f.set(w.group,R)}let h=[];for(let[w,O]of f)d.push({name:w,children:O}),h.push(d.length-1);let m={asset:{version:"2.0",generator:e},scene:0,scenes:[{name:"House",nodes:h}],nodes:d,meshes:u,materials:a,accessors:i,bufferViews:o,buffers:[{byteLength:r}]},_=new TextEncoder().encode(JSON.stringify(m)),M=Math.ceil(_.length/4)*4,x=Math.ceil(r/4)*4,A=20+M+8+x,$=new Uint8Array(A),k=new DataView($.buffer);k.setUint32(0,1179937895,!0),k.setUint32(4,2,!0),k.setUint32(8,A,!0),k.setUint32(12,M,!0),k.setUint32(16,1313821514,!0),$.set(_,20),$.fill(32,20+_.length,20+M),k.setUint32(20+M,x,!0),k.setUint32(24+M,5130562,!0);let C=28+M;for(let w of n)$.set(new Uint8Array(w.buffer,w.byteOffset,w.byteLength),C),C+=w.byteLength;return $}function nr(t,e=100,n="Home 3D"){let r=t.filter(m=>m.kind!=="glass"),o=r.reduce((m,_)=>m+_.positions.length/9,0),i=new Uint8Array(84+o*50),s=new DataView(i.buffer),l=new TextEncoder().encode(`${n} \u2013 binary STL, mm, 1:${e}`.replace(/^solid/i,"model")).subarray(0,80);i.set(l,0),s.setUint32(80,o,!0);let a=1e3/e,u=[1/0,1/0,1/0],d=[-1/0,-1/0,-1/0];for(let m of r)for(let _=0;_<m.positions.length;_+=3){let M=[m.positions[_]*a,-m.positions[_+2]*a,m.positions[_+1]*a];u=u.map((x,A)=>Math.min(x,M[A])),d=d.map((x,A)=>Math.max(x,M[A]))}let f=o?[-(u[0]+d[0])/2,-(u[1]+d[1])/2,-u[2]]:[0,0,0],h=84;for(let m of r){let _=m.positions;for(let M=0;M<_.length;M+=9){let x=[0,3,6].map(w=>[_[M+w]*a+f[0],-_[M+w+2]*a+f[1],_[M+w+1]*a+f[2]]),A=[x[1][0]-x[0][0],x[1][1]-x[0][1],x[1][2]-x[0][2]],$=[x[2][0]-x[0][0],x[2][1]-x[0][1],x[2][2]-x[0][2]],k=[A[1]*$[2]-A[2]*$[1],A[2]*$[0]-A[0]*$[2],A[0]*$[1]-A[1]*$[0]],C=Math.hypot(k[0],k[1],k[2])||1;for(let w of[...k.map(O=>O/C),...x.flat()])s.setFloat32(h,w,!0),h+=4;s.setUint16(h,0,!0),h+=2}}return i}function $e(t){return t.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"home"}function Pe(t,e,n){let r=URL.createObjectURL(new Blob([e],{type:n})),o=document.createElement("a");o.href=r,o.download=t,o.click(),setTimeout(()=>URL.revokeObjectURL(r),2e3)}function Ct(t,e,n,r){let o=Math.max(.1,Math.min(n,r/Math.max(1,t),r/Math.max(1,e)));return{w:Math.max(1,Math.round(t*o)),h:Math.max(1,Math.round(e*o)),ratio:o}}function Oo(t){for(let e=t;e;e=e.parentElement??e.getRootNode?.()?.host??null){let n=getComputedStyle(e).backgroundColor;if(n&&n!=="transparent"&&!/rgba\([^)]*,\s*0\)$/.test(n))return n}return"#ffffff"}function Lt(t){let e=t.renderer.domElement,n=t.renderer.getContext(),r=n.getParameter(n.MAX_VIEWPORT_DIMS),o=Math.min(n.getParameter(n.MAX_RENDERBUFFER_SIZE),r[0],r[1],16384);return{w:e.clientWidth,h:e.clientHeight,max:o}}function rr(t,e,n){let r=t.renderer,o=r.domElement,{w:i,h:s,max:l}=Lt(t),a=Ct(i,s,e,l),u=document.createElement("canvas");u.width=a.w,u.height=a.h;let d=u.getContext("2d"),f=r.getPixelRatio();try{if(!n){d.fillStyle=Oo(o.parentElement),d.fillRect(0,0,a.w,a.h);let h=o.getBoundingClientRect();for(let m of Array.from(o.parentElement?.querySelectorAll("canvas")??[])){if(m===o||m.hidden||!m.width||!m.height)continue;let _=m.getBoundingClientRect();if(!_.width||!_.height)continue;let M=a.w/h.width,x=a.h/h.height;d.drawImage(m,(_.left-h.left)*M,(_.top-h.top)*x,_.width*M,_.height*x)}}r.setPixelRatio(a.ratio),r.render(t.scene,t.camera),d.drawImage(o,0,0,a.w,a.h)}finally{r.setPixelRatio(f),t.invalidate?.()}return new Promise((h,m)=>u.toBlob(_=>_?h(_):m(new Error("png")),"image/png"))}var Co=[1,2,4],Lo=[50,100,200],It=class extends Q{static properties={_floor:{state:!0},_paper:{state:!0},_orient:{state:!0},_scale:{state:!0},_furniture:{state:!0},_factor:{state:!0},_transparent:{state:!0},_modelFloor:{state:!0},_modelFurniture:{state:!0},_roof:{state:!0},_printScale:{state:!0},_msg:{state:!0},_tick:{state:!0}};options;poll;constructor(){super(),this._floor="all",this._paper="a4",this._orient="landscape",this._scale="auto",this._furniture=!0,this._factor=2,this._transparent=!1,this._modelFloor="all",this._modelFurniture=!0,this._roof=!0,this._printScale=100,this._msg=null,this._tick=0}t(e,n){return this.options.t(e,n)}connectedCallback(){super.connectedCallback();let e=this.options.floorId;e&&this.floors.some(r=>r.id===e)&&(this._floor=e);let n=!!this.options.viewer();this.poll=setInterval(()=>{let r=!!this.options.viewer();r!==n&&this._tick++,n=r},700)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.poll)}get floors(){return[...this.options.building.floors].filter(e=>e.rooms.some(n=>n.points.length>=3)).sort((e,n)=>e.elevation-n.elevation)}close=()=>this.remove();onKey=e=>{e.key==="Escape"&&(e.stopPropagation(),this.close())};num=(e,n)=>new Intl.NumberFormat(this.options.lang,{minimumFractionDigits:n,maximumFractionDigits:n}).format(e);get day(){return new Date().toISOString().slice(0,10)}memo=null;sheets(){let e=[this._floor,this._paper,this._orient,this._scale,this._furniture].join("|");return this.memo?.key!==e&&(this.memo={key:e,sheets:this.makeSheets()}),this.memo.sheets}makeSheets(){let e=this.options,n=new Intl.DateTimeFormat(e.dates??e.lang,{dateStyle:"long"}).format(new Date);return(this._floor==="all"?this.floors:this.floors.filter(o=>o.id===this._floor)).map(o=>Yn(e.building,o,{paper:this._paper,orientation:this._orient,scale:this._scale,furniture:this._furniture,home:e.home,date:n,unit:e.unit,num:this.num,scaleText:(i,s)=>this.t("export_sheet_scale",{scale:i,paper:s}),unitsText:this.t(e.unit==="imperial"?"export_sheet_feet":"export_sheet_metres")}))}planName(e){let n=this._floor==="all"?"plans":$e(this.floors.find(r=>r.id===this._floor)?.name??"plan");return`home-3d-${$e(this.options.home)}-${n}-${this.day}.${e}`}savePlan(e){try{let n=this.sheets().map(r=>r.sheet);e==="pdf"?Pe(this.planName("pdf"),Zn(n),"application/pdf"):Pe(this.planName("svg"),At(n),"image/svg+xml")}catch(n){this.fail(n)}}fail(e){this._msg={text:this.t("export_failed",{error:String(e?.message??e)}),ok:!1}}async savePng(){let e=this.options.viewer();if(e)try{let n=await rr(e,this._factor,this._transparent);Pe(`home-3d-${$e(this.options.home)}-view-${this.day}.png`,n,"image/png"),this._msg=null}catch(n){this.fail(n)}}saveModel(e){let n=this.options.viewer();if(n)try{let r=Qn(n,{floors:this._modelFloor==="all"?null:[this._modelFloor],furniture:this._modelFurniture,roof:this._roof,roofName:this.t("export_roof")}),o=er(r.filter(l=>e==="glb"||l.kind!=="glass"));if(!o){this._msg={text:this.t("export_model_empty"),ok:!1};return}let i=this._modelFloor==="all"?"house":$e(this.floors.find(l=>l.id===this._modelFloor)?.name??"floor"),s=`home-3d-${$e(this.options.home)}-${i}-${this.day}`;e==="glb"?Pe(`${s}.glb`,tr(r),"model/gltf-binary"):Pe(`${s}-1-${this._printScale}.stl`,nr(r,this._printScale,this.options.home),"model/stl"),this._msg={text:this.t("export_model_done",{n:new Intl.NumberFormat(this.options.lang).format(o)}),ok:!0}}catch(r){this.fail(r)}}seg(e,n,r,o){return D`<div class="ex-field">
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
    >`}check(e,n,r){return D`<label class="ex-check"><input type="checkbox" .checked=${n} @change=${o=>r(o.target.checked)} /> ${e}</label>`}render(){this._tick;let e=this.floors.length?this.sheets():[],n=e[0],r=this._paper.toUpperCase(),o=n?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(At([n.sheet]))}`:null,i=e.filter(a=>!a.fits),s=this.options.viewer(),l="";if(s)try{let a=Lt(s),u=Ct(a.w,a.h,this._factor,a.max);l=`${u.w} \xD7 ${u.h} px`}catch{l=""}return D`<div class="ex-backdrop" @click=${a=>Sn(a)&&this.close()} @keydown=${this.onKey}>
      <div class="ex" role="dialog" aria-modal="true" aria-label=${this.t("export_title")} ${un()} ${nn("export",this.close)}>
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
              ${this.seg(this.t("export_scale"),this._scale,[["auto",this.t("export_scale_auto")],...ze.slice(0,3).map(a=>[a,`1:${a}`])],a=>this._scale=a)}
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
                      ${this.seg(this.t("export_png_size"),this._factor,Co.map(a=>[a,`${a}\xD7`]),a=>this._factor=a)}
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
                      ${this.seg(this.t("export_stl_scale"),this._printScale,Lo.map(a=>[a,`1:${a}`]),a=>this._printScale=a)}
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
      <div class="fp3d-actions"><button class="fp3d-btn" @click=${()=>e()}>${this.t("export_show_3d")}</button></div>`:D`<p class="fp3d-sub">${this.t("export_needs_editor")}</p>`}static styles=[Je,Qe,j`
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
    `]};Xe("h3d-export-dialog",It);function Io(t){document.querySelector("h3d-export-dialog")?.remove();let e=document.createElement("h3d-export-dialog");e.options=t,kt(e,t.from),document.body.append(e)}export{Io as openExportDialog};
