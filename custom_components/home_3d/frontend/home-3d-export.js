var Ue=globalThis,He=Ue.ShadowRoot&&(Ue.ShadyCSS===void 0||Ue.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,it=Symbol(),Dt=new WeakMap,Me=class{constructor(e,n,r){if(this._$cssResult$=!0,r!==it)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=n}get styleSheet(){let e=this.o,n=this.t;if(He&&e===void 0){let r=n!==void 0&&n.length===1;r&&(e=Dt.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&Dt.set(n,e))}return e}toString(){return this.cssText}},de=t=>new Me(typeof t=="string"?t:t+"",void 0,it),j=(t,...e)=>{let n=t.length===1?t[0]:e.reduce((r,o,i)=>r+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(o)+t[i+1],t[0]);return new Me(n,t,it)},Nt=(t,e)=>{if(He)t.adoptedStyleSheets=e.map(n=>n instanceof CSSStyleSheet?n:n.styleSheet);else for(let n of e){let r=document.createElement("style"),o=Ue.litNonce;o!==void 0&&r.setAttribute("nonce",o),r.textContent=n.cssText,t.appendChild(r)}},st=He?t=>t:t=>t instanceof CSSStyleSheet?(e=>{let n="";for(let r of e.cssRules)n+=r.cssText;return de(n)})(t):t;var{is:cr,defineProperty:dr,getOwnPropertyDescriptor:pr,getOwnPropertyNames:fr,getOwnPropertySymbols:mr,getPrototypeOf:hr}=Object,We=globalThis,Vt=We.trustedTypes,gr=Vt?Vt.emptyScript:"",br=We.reactiveElementPolyfillSupport,Ee=(t,e)=>t,at={toAttribute(t,e){switch(e){case Boolean:t=t?gr:null;break;case Object:case Array:t=t==null?t:JSON.stringify(t)}return t},fromAttribute(t,e){let n=t;switch(e){case Boolean:n=t!==null;break;case Number:n=t===null?null:Number(t);break;case Object:case Array:try{n=JSON.parse(t)}catch{n=null}}return n}},Ht=(t,e)=>!cr(t,e),Ut={attribute:!0,type:String,converter:at,reflect:!1,useDefault:!1,hasChanged:Ht};Symbol.metadata??=Symbol("metadata"),We.litPropertyMetadata??=new WeakMap;var oe=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,n=Ut){if(n.state&&(n.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((n=Object.create(n)).wrapped=!0),this.elementProperties.set(e,n),!n.noAccessor){let r=Symbol(),o=this.getPropertyDescriptor(e,r,n);o!==void 0&&dr(this.prototype,e,o)}}static getPropertyDescriptor(e,n,r){let{get:o,set:i}=pr(this.prototype,e)??{get(){return this[n]},set(s){this[n]=s}};return{get:o,set(s){let l=o?.call(this);i?.call(this,s),this.requestUpdate(e,l,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Ut}static _$Ei(){if(this.hasOwnProperty(Ee("elementProperties")))return;let e=hr(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Ee("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Ee("properties"))){let n=this.properties,r=[...fr(n),...mr(n)];for(let o of r)this.createProperty(o,n[o])}let e=this[Symbol.metadata];if(e!==null){let n=litPropertyMetadata.get(e);if(n!==void 0)for(let[r,o]of n)this.elementProperties.set(r,o)}this._$Eh=new Map;for(let[n,r]of this.elementProperties){let o=this._$Eu(n,r);o!==void 0&&this._$Eh.set(o,n)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let n=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let o of r)n.unshift(st(o))}else e!==void 0&&n.push(st(e));return n}static _$Eu(e,n){let r=n.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,n=this.constructor.elementProperties;for(let r of n.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Nt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,n,r){this._$AK(e,r)}_$ET(e,n){let r=this.constructor.elementProperties.get(e),o=this.constructor._$Eu(e,r);if(o!==void 0&&r.reflect===!0){let i=(r.converter?.toAttribute!==void 0?r.converter:at).toAttribute(n,r.type);this._$Em=e,i==null?this.removeAttribute(o):this.setAttribute(o,i),this._$Em=null}}_$AK(e,n){let r=this.constructor,o=r._$Eh.get(e);if(o!==void 0&&this._$Em!==o){let i=r.getPropertyOptions(o),s=typeof i.converter=="function"?{fromAttribute:i.converter}:i.converter?.fromAttribute!==void 0?i.converter:at;this._$Em=o;let l=s.fromAttribute(n,i.type);this[o]=l??this._$Ej?.get(o)??l,this._$Em=null}}requestUpdate(e,n,r,o=!1,i){if(e!==void 0){let s=this.constructor;if(o===!1&&(i=this[e]),r??=s.getPropertyOptions(e),!((r.hasChanged??Ht)(i,n)||r.useDefault&&r.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(s._$Eu(e,r))))return;this.C(e,n,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,n,{useDefault:r,reflect:o,wrapped:i},s){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,s??n??this[e]),i!==!0||s!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(n=void 0),this._$AL.set(e,n)),o===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(n){Promise.reject(n)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[o,i]of this._$Ep)this[o]=i;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[o,i]of r){let{wrapped:s}=i,l=this[o];s!==!0||this._$AL.has(o)||l===void 0||this.C(o,void 0,i,l)}}let e=!1,n=this._$AL;try{e=this.shouldUpdate(n),e?(this.willUpdate(n),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(n)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(n)}willUpdate(e){}_$AE(e){this._$EO?.forEach(n=>n.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(n=>this._$ET(n,this[n])),this._$EM()}updated(e){}firstUpdated(e){}};oe.elementStyles=[],oe.shadowRootOptions={mode:"open"},oe[Ee("elementProperties")]=new Map,oe[Ee("finalized")]=new Map,br?.({ReactiveElement:oe}),(We.reactiveElementVersions??=[]).push("2.1.2");var ut=globalThis,Wt=t=>t,Be=ut.trustedTypes,Bt=Be?Be.createPolicy("lit-html",{createHTML:t=>t}):void 0,ct="$lit$",ie=`lit$${Math.random().toFixed(9).slice(2)}$`,dt="?"+ie,xr=`<${dt}>`,me=document,Te=()=>me.createComment(""),Oe=t=>t===null||typeof t!="object"&&typeof t!="function",pt=Array.isArray,Xt=t=>pt(t)||typeof t?.[Symbol.iterator]=="function",lt=`[ 	
\f\r]`,Ae=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Gt=/-->/g,jt=/>/g,pe=RegExp(`>|${lt}(?:([^\\s"'>=/]+)(${lt}*=${lt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Kt=/'/g,Yt=/"/g,Zt=/^(?:script|style|textarea|title)$/i,ft=t=>(e,...n)=>({_$litType$:t,strings:e,values:n}),z=ft(1),jo=ft(2),Ko=ft(3),K=Symbol.for("lit-noChange"),O=Symbol.for("lit-nothing"),qt=new WeakMap,fe=me.createTreeWalker(me,129);function Jt(t,e){if(!pt(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return Bt!==void 0?Bt.createHTML(e):e}var Qt=(t,e)=>{let n=t.length-1,r=[],o,i=e===2?"<svg>":e===3?"<math>":"",s=Ae;for(let l=0;l<n;l++){let a=t[l],u,p,f=-1,g=0;for(;g<a.length&&(s.lastIndex=g,p=s.exec(a),p!==null);)g=s.lastIndex,s===Ae?p[1]==="!--"?s=Gt:p[1]!==void 0?s=jt:p[2]!==void 0?(Zt.test(p[2])&&(o=RegExp("</"+p[2],"g")),s=pe):p[3]!==void 0&&(s=pe):s===pe?p[0]===">"?(s=o??Ae,f=-1):p[1]===void 0?f=-2:(f=s.lastIndex-p[2].length,u=p[1],s=p[3]===void 0?pe:p[3]==='"'?Yt:Kt):s===Yt||s===Kt?s=pe:s===Gt||s===jt?s=Ae:(s=pe,o=void 0);let m=s===pe&&t[l+1].startsWith("/>")?" ":"";i+=s===Ae?a+xr:f>=0?(r.push(u),a.slice(0,f)+ct+a.slice(f)+ie+m):a+ie+(f===-2?l:m)}return[Jt(t,i+(t[n]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},Ce=class t{constructor({strings:e,_$litType$:n},r){let o;this.parts=[];let i=0,s=0,l=e.length-1,a=this.parts,[u,p]=Qt(e,n);if(this.el=t.createElement(u,r),fe.currentNode=this.el.content,n===2||n===3){let f=this.el.content.firstChild;f.replaceWith(...f.childNodes)}for(;(o=fe.nextNode())!==null&&a.length<l;){if(o.nodeType===1){if(o.hasAttributes())for(let f of o.getAttributeNames())if(f.endsWith(ct)){let g=p[s++],m=o.getAttribute(f).split(ie),y=/([.?@])?(.*)/.exec(g);a.push({type:1,index:i,name:y[2],strings:m,ctor:y[1]==="."?je:y[1]==="?"?Ke:y[1]==="@"?Ye:ge}),o.removeAttribute(f)}else f.startsWith(ie)&&(a.push({type:6,index:i}),o.removeAttribute(f));if(Zt.test(o.tagName)){let f=o.textContent.split(ie),g=f.length-1;if(g>0){o.textContent=Be?Be.emptyScript:"";for(let m=0;m<g;m++)o.append(f[m],Te()),fe.nextNode(),a.push({type:2,index:++i});o.append(f[g],Te())}}}else if(o.nodeType===8)if(o.data===dt)a.push({type:2,index:i});else{let f=-1;for(;(f=o.data.indexOf(ie,f+1))!==-1;)a.push({type:7,index:i}),f+=ie.length-1}i++}}static createElement(e,n){let r=me.createElement("template");return r.innerHTML=e,r}};function he(t,e,n=t,r){if(e===K)return e;let o=r!==void 0?n._$Co?.[r]:n._$Cl,i=Oe(e)?void 0:e._$litDirective$;return o?.constructor!==i&&(o?._$AO?.(!1),i===void 0?o=void 0:(o=new i(t),o._$AT(t,n,r)),r!==void 0?(n._$Co??=[])[r]=o:n._$Cl=o),o!==void 0&&(e=he(t,o._$AS(t,e.values),o,r)),e}var Ge=class{constructor(e,n){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=n}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:n},parts:r}=this._$AD,o=(e?.creationScope??me).importNode(n,!0);fe.currentNode=o;let i=fe.nextNode(),s=0,l=0,a=r[0];for(;a!==void 0;){if(s===a.index){let u;a.type===2?u=new _e(i,i.nextSibling,this,e):a.type===1?u=new a.ctor(i,a.name,a.strings,this,e):a.type===6&&(u=new qe(i,this,e)),this._$AV.push(u),a=r[++l]}s!==a?.index&&(i=fe.nextNode(),s++)}return fe.currentNode=me,o}p(e){let n=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,n),n+=r.strings.length-2):r._$AI(e[n])),n++}},_e=class t{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,n,r,o){this.type=2,this._$AH=O,this._$AN=void 0,this._$AA=e,this._$AB=n,this._$AM=r,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,n=this._$AM;return n!==void 0&&e?.nodeType===11&&(e=n.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,n=this){e=he(this,e,n),Oe(e)?e===O||e==null||e===""?(this._$AH!==O&&this._$AR(),this._$AH=O):e!==this._$AH&&e!==K&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Xt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==O&&Oe(this._$AH)?this._$AA.nextSibling.data=e:this.T(me.createTextNode(e)),this._$AH=e}$(e){let{values:n,_$litType$:r}=e,o=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=Ce.createElement(Jt(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===o)this._$AH.p(n);else{let i=new Ge(o,this),s=i.u(this.options);i.p(n),this.T(s),this._$AH=i}}_$AC(e){let n=qt.get(e.strings);return n===void 0&&qt.set(e.strings,n=new Ce(e)),n}k(e){pt(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,o=0;for(let i of e)o===n.length?n.push(r=new t(this.O(Te()),this.O(Te()),this,this.options)):r=n[o],r._$AI(i),o++;o<n.length&&(this._$AR(r&&r._$AB.nextSibling,o),n.length=o)}_$AR(e=this._$AA.nextSibling,n){for(this._$AP?.(!1,!0,n);e!==this._$AB;){let r=Wt(e).nextSibling;Wt(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},ge=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,n,r,o,i){this.type=1,this._$AH=O,this._$AN=void 0,this.element=e,this.name=n,this._$AM=o,this.options=i,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=O}_$AI(e,n=this,r,o){let i=this.strings,s=!1;if(i===void 0)e=he(this,e,n,0),s=!Oe(e)||e!==this._$AH&&e!==K,s&&(this._$AH=e);else{let l=e,a,u;for(e=i[0],a=0;a<i.length-1;a++)u=he(this,l[r+a],n,a),u===K&&(u=this._$AH[a]),s||=!Oe(u)||u!==this._$AH[a],u===O?e=O:e!==O&&(e+=(u??"")+i[a+1]),this._$AH[a]=u}s&&!o&&this.j(e)}j(e){e===O?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},je=class extends ge{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===O?void 0:e}},Ke=class extends ge{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==O)}},Ye=class extends ge{constructor(e,n,r,o,i){super(e,n,r,o,i),this.type=5}_$AI(e,n=this){if((e=he(this,e,n,0)??O)===K)return;let r=this._$AH,o=e===O&&r!==O||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,i=e!==O&&(r===O||o);o&&this.element.removeEventListener(this.name,this,r),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},qe=class{constructor(e,n,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=n,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){he(this,e)}},en={M:ct,P:ie,A:dt,C:1,L:Qt,R:Ge,D:Xt,V:he,I:_e,H:ge,N:Ke,U:Ye,B:je,F:qe},yr=ut.litHtmlPolyfillSupport;yr?.(Ce,_e),(ut.litHtmlVersions??=[]).push("3.3.3");var tn=(t,e,n)=>{let r=n?.renderBefore??e,o=r._$litPart$;if(o===void 0){let i=n?.renderBefore??null;r._$litPart$=o=new _e(e.insertBefore(Te(),i),i,void 0,n??{})}return o._$AI(t),o};var mt=globalThis,te=class extends oe{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let n=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=tn(n,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return K}};te._$litElement$=!0,te.finalized=!0,mt.litElementHydrateSupport?.({LitElement:te});var _r=mt.litElementPolyfillSupport;_r?.({LitElement:te});(mt.litElementVersions??=[]).push("4.2.2");var{I:ai}=en;var Xe=t=>t.strings===void 0;var wr={},nn=(t,e=wr)=>t._$AH=e;var X={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},be=t=>(...e)=>({_$litDirective$:t,values:e}),we=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,n,r){this._$Ct=e,this._$AM=n,this._$Ci=r}_$AS(e,n){return this.update(e,n)}update(e,n){return this.render(...n)}};var Le=(t,e)=>{let n=t._$AN;if(n===void 0)return!1;for(let r of n)r._$AO?.(e,!1),Le(r,e);return!0},Ze=t=>{let e,n;do{if((e=t._$AM)===void 0)break;n=e._$AN,n.delete(t),t=e}while(n?.size===0)},rn=t=>{for(let e;e=t._$AM;t=e){let n=e._$AN;if(n===void 0)e._$AN=n=new Set;else if(n.has(t))break;n.add(t),Sr(e)}};function kr(t){this._$AN!==void 0?(Ze(this),this._$AM=t,rn(this)):this._$AM=t}function vr(t,e=!1,n=0){let r=this._$AH,o=this._$AN;if(o!==void 0&&o.size!==0)if(e)if(Array.isArray(r))for(let i=n;i<r.length;i++)Le(r[i],!1),Ze(r[i]);else r!=null&&(Le(r,!1),Ze(r));else Le(this,t)}var Sr=t=>{t.type==X.CHILD&&(t._$AP??=vr,t._$AQ??=kr)},ke=class extends we{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,n,r){super._$AT(e,n,r),rn(this),this.isConnected=e._$AU}_$AO(e,n=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),n&&(Le(this,e),Ze(this))}setValue(e){if(Xe(this._$Ct))this._$Ct._$AI(e,this);else{let n=[...this._$Ct._$AH];n[this._$Ci]=e,this._$Ct._$AI(n,this,0)}}disconnected(){}reconnected(){}};var Rr=800,ht=class extends ke{release=null;close=()=>{};name="";since=0;render(e,n){return O}update(e,[n,r]){return this.close=r,this.name=n,this.open(),O}open(){let e=globalThis.__home3dNavOpen;this.release||!e||Date.now()-this.since<Rr||(this.release=e(()=>{this.release=null,this.since=Date.now(),this.close()},`pane:${this.name}`))}disconnected(){let e=this.release;this.release=null,e?.()}reconnected(){this.since=0,this.open()}},on=be(ht);var $r=Symbol.for("home-3d.custom-elements"),sn=Symbol.for("home-3d.build"),Pr=["home-3d-panel","home-3d-card"],gt=typeof __FP3D_BUILD__=="string"?__FP3D_BUILD__:"dev",ve;function bt(){let t=globalThis;return t[$r]??={defined:new Map,watching:!1}}function Mr(){if(ve!==void 0)return ve;if(gt==="dev")return ve=!0;let t=globalThis,e=t[sn];if(e!==void 0)return ve=e===gt;let n=globalThis.customElements;return bt().defined.size>0||Pr.some(o=>n?.get(o)||ln(o,void 0))?ve=!1:(t[sn]=gt,ve=!0)}function an(){let t=globalThis.customElements;if(t){for(let[e,n]of bt().defined)if(n.registry!==t&&(n.registry=t,!t.get(e)))try{t.define(e,n.cls)}catch(r){console.warn(`Home 3D: could not define ${e} in the page's element registry`,r)}}}function ln(t,e){if(typeof document>"u")return;let n;try{n=document.createElement(t)}catch{return}if(Object.getPrototypeOf(n)===HTMLElement.prototype||n instanceof HTMLUnknownElement||!(n instanceof HTMLElement))return;let o=n.constructor;return o===e?void 0:o}function Je(t,e){if(!Mr())return!1;an();let n=globalThis.customElements;if(n.get(t))return!1;let r=bt(),o=ln(t,e);if(o){try{n.define(t,o),r.defined.set(t,{cls:o,registry:n})}catch(i){console.warn(`Home 3D: could not define ${t} in the page's element registry`,i)}return!1}return n.define(t,e),r.defined.set(t,{cls:e,registry:n}),r.watching||(r.watching=!0,n.whenDefined("home-assistant").then(an)),!0}var Er='a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';function Ar(t,e,n,r){if(!t.length)return null;let o=t[0],i=t[t.length-1],s=e===null?-1:t.indexOf(e);return s<0?r?null:n?i:o:n&&s===0?i:!n&&s===t.length-1?o:null}function un(t){return[...t.querySelectorAll(Er)].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length>0&&!e.closest("[inert]"))}function cn(t){return t.getRootNode().activeElement??null}function yt(t,e){if(t.key!=="Tab"||t.altKey||t.ctrlKey||t.metaKey)return;let n=un(e),r=cn(e),o=!!r&&r!==e&&e.contains(r),i=n.length?Ar(n,o?r:null,t.shiftKey,o):e;i&&(t.preventDefault(),i.focus())}function Tr(t=document){let e=t.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}function Or(t){return t.hasAttribute("tabindex")?t:un(t)[0]??null}var xt=class extends ke{box=null;back=null;onKey=e=>{this.box&&yt(e,this.box)};constructor(e){if(super(e),e.type!==X.ELEMENT)throw new Error("modalFocus() goes on the dialog element")}render(){return O}update(e){let n=e.element;return n!==this.box&&(this.release(!1),this.box=n,this.back=Tr(),n.addEventListener("keydown",this.onKey),requestAnimationFrame(()=>{if(this.box!==n||!n.isConnected)return;let r=cn(n);(!r||r===n||!n.contains(r))&&Or(n)?.focus()})),O}release(e){this.box?.removeEventListener("keydown",this.onKey);let n=this.back;this.box=null,this.back=null,e&&n?.isConnected&&n.focus()}disconnected(){this.release(!0)}reconnected(){}},dn=be(xt);var pn=be(class extends we{constructor(t){if(super(t),t.type!==X.PROPERTY&&t.type!==X.ATTRIBUTE&&t.type!==X.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Xe(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===K||e===O)return e;let n=t.element,r=t.name;if(t.type===X.PROPERTY){if(e===n[r])return K}else if(t.type===X.BOOLEAN_ATTRIBUTE){if(!!e===n.hasAttribute(r))return K}else if(t.type===X.ATTRIBUTE&&n.getAttribute(r)===e+"")return K;return nn(t),e}});var Qe=class{waiting=[];onChange=null;get current(){return this.waiting[0]?.req??null}ask(e){return new Promise(n=>{this.waiting.push({req:e,resolve:n}),this.waiting.length===1&&this.onChange?.()})}answer(e,n=""){let r=this.waiting.shift();r&&(r.resolve({ok:e,value:n}),this.onChange?.())}},fn=globalThis;function mn(t){fn.__home3dAskFactory||(fn.__home3dAskFactory=t)}var hn=j`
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
`;var Cr={1:4,2:8,3:12,4:16,5:20,6:24,8:32},Lr={control:6,card:8,pill:999},Ir={section:18,card:15,body:14,hint:12,label:12},Fr=44;function gn(){let t=[];for(let[e,n]of Object.entries(Cr))t.push(`--fp3d-space-${e}: ${n}px;`);for(let[e,n]of Object.entries(Lr))t.push(`--fp3d-radius-${e}: ${n}px;`);for(let[e,n]of Object.entries(Ir))t.push(`--fp3d-type-${e}: ${n}px;`);return t.push(`--fp3d-touch: ${Fr}px;`),t.join(`
`)}var bn=j`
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
`;var _t={natural:!0,signal:!0,shadows:!0,floors:1,cutDark:!0,sun:.45,ao:.45},zr=[{id:"neon",base:"neon",group:"neon",aliases:["neon","standard"]},{id:"blueprint",base:"blueprint",group:"neon",aliases:["blueprint","high contrast","contrast"]},{id:"day",base:"day",group:"neon",aliases:["day","light"]},{id:"realistic",base:"realistic",group:"neon",aliases:["realistic","real","photo"]}],xn=[{id:"focus",ref:"amluto.style-night/focus",base:"neon",group:"used",palette:{line:"#394150",dark:"#07090d",light:"#2c313a",hue:0,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#030407","#0b0e14"],aliases:["focus","night","dark"]},{id:"synthwave",ref:"amluto.style-night/synthwave",base:"neon",group:"used",palette:{line:"#ff3fd2",dark:"#12051f",light:"#3a1460",hue:.2,lift:.05,contrast:2.5},signal:!0,sun:.2,bg:["#08010f","#2a0838"],aliases:["synthwave","synth","retro","party"]},{id:"cozy",ref:"amluto.style-cozy/cozy",base:"day",group:"used",..._t,palette:null,bg:["#f1efeb","#d9d5ce"],aliases:["cozy","cosy","homely"]},{id:"evening",ref:"amluto.style-cozy/evening",base:"neon",group:"used",..._t,sun:.4,dim:.75,bg:["#14161c","#272630"],aliases:["evening","cozy evening","cosy evening","homely evening"]},{id:"winter",ref:"amluto.style-cozy/winter",base:"neon",group:"used",..._t,sun:.4,dim:.8,bg:["#0b1322","#1d2a40"],aliases:["winter","winter evening","christmas"]},{id:"model",ref:"amluto.style-studio/model",base:"day",group:"used",palette:{line:"#8a8f98",dark:"#cfcac2",light:"#fbfaf7",hue:.08,lift:.35,contrast:3.2},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#eeece8","#d6d2cb"],aliases:["model","architectural model","architect","white"]},{id:"pastel",ref:"amluto.style-studio/pastel",base:"day",group:"used",palette:{line:"#3b3f5c",dark:"#b7c4e6",light:"#fff4ea",hue:.55,lift:.3,contrast:3},signal:!0,sun:.25,ao:.2,shadows:!0,bg:["#f4efe8","#e3e7f2"],aliases:["pastel","colourful","colorful","kids"]},{id:"warm",ref:"amluto.style-studio/warm",base:"day",group:"used",palette:{line:"#5a4632",dark:"#b0906c",light:"#f4ead9",hue:.15,lift:.3,contrast:3},signal:!0,sun:.3,ao:.3,shadows:!0,bg:["#f0e7d7","#d9cbb3"],aliases:["warm","wood","paper","wood and paper"]}];var Fi=new Map(zr.map(t=>[t.id,t])),zi=new Map(xn.map(t=>[t.id,t])),Di=new Map(xn.map(t=>[t.ref,t]));var wt={bg:"#070b14",bg2:"#0d1424",chrome:"rgba(15, 23, 42, 0.88)",chromeSolid:"#0f172a",line:"rgba(148, 163, 184, 0.2)",text:"#e2e8f0",muted:"#94a3b8",accent:"#48cdeb",accentText:"#041018",panel:"#1e293b",switchOff:"rgba(255, 255, 255, 0.1)",primary:"#1e6ebc",primaryText:"#ffffff",link:"#5d97cf",soft:"#5b7cff",warm:"#ffb547",danger:"#ff6b8b",warning:"#fbbf24",success:"#4ade80",shadow:"0 8px 30px rgba(0, 0, 0, 0.5)",colorScheme:"dark"},yn={bg:"#eef2f8",bg2:"#e3e9f2",chrome:"rgba(255, 255, 255, 0.9)",chromeSolid:"#ffffff",line:"rgba(15, 23, 42, 0.16)",text:"#1a1a1a",muted:"#58667a",accent:"#1c67b1",accentText:"#ffffff",panel:"#e2e8f0",switchOff:"#75849a",primary:"#1e6ebc",primaryText:"#ffffff",link:"#1c67b1",soft:"#3d5bd9",warm:"#a35f00",danger:"#c4224a",warning:"#92400e",success:"#166534",shadow:"0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 28px -10px rgba(14, 37, 66, 0.14)",colorScheme:"light"},_n={bg:"#000000",bg2:"#050a14",chrome:"rgba(0, 0, 0, 0.94)",chromeSolid:"#000000",line:"rgba(255, 255, 255, 0.7)",text:"#ffffff",muted:"#dbe4f5",accent:"#ffe14d",accentText:"#000000",panel:"#111111",switchOff:"#6b7280",primary:"#ffe14d",primaryText:"#000000",link:"#9db4ff",soft:"#9db4ff",warm:"#ffc247",danger:"#ff8fa8",warning:"#ffc247",success:"#7ee8a6",shadow:"0 0 0 1px rgba(255, 255, 255, 0.5)",colorScheme:"dark"};function kt(t){let e=n=>n.replace(/[A-Z]/g,r=>`-${r.toLowerCase()}`);return Object.entries(t).map(([n,r])=>`--fp3d-s-${e(n)}: ${r};`).join(`
`)}var wn=t=>t.replace(/[A-Z]/g,e=>`-${e.toLowerCase()}`),Dr=Object.keys(wt).filter(t=>t!=="colorScheme").map(t=>`--fp3d-${wn(t)}: var(--fp3d-s-${wn(t)}, ${wt[t]});`).join(`
`),Nr=gn(),et=j`
  ${bn}
  :host {
    ${de(Dr)}
    ${de(Nr)}
    --fp3d-font: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --fp3d-title-font: "Bricolage Grotesque", "Figtree", system-ui, sans-serif;
    color-scheme: var(--fp3d-s-color-scheme, dark);
    font-family: var(--fp3d-font);
    color: var(--fp3d-text);
  }
  :host([light]) {
    ${de(kt(yn))}
  }
  :host([contrast]) {
    ${de(kt(_n))}
  }
`,tt=j`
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
  ${hn}
`;var Vr=/^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i,kn=globalThis,Ur=t=>Vr.test(t)?"rtl":"ltr";function vn(t,e=kn.__home3dShown??"en"){kn.__home3dShown=e;let n=Ur(e);t.getAttribute("lang")!==e&&t.setAttribute("lang",e),t.getAttribute("dir")!==n&&t.setAttribute("dir",n)}var Sn="fp3d-ask-dialog";function Hr(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function Wr(t=typeof document>"u"?null:document.activeElement){let e=null;for(let n=t;n;n=n.shadowRoot?.activeElement??null)n.hasAttribute("contrast")?e="contrast":n.hasAttribute("light")&&(e="light");return e}function Br(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function St(t,e){let n=Br(e)??Wr();t.toggleAttribute("light",n==="light"),t.toggleAttribute("contrast",n==="contrast"),vn(t)}function Gr(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var vt=class extends te{queue=new Qe;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let n=this.queue.current;if(n){if(e&&n.matches&&!n.matches(this.typed)){this.showWrong();return}this.queue.answer(e||n.cancel===void 0,n.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):yt(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=Hr(),St(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,n=globalThis.__home3dNavOpen;if(e&&!this.backRelease&&n)this.backRelease=n(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let o=this.backRelease;this.backRelease=null,o()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let r=this.renderRoot.querySelector("input");r?(r.focus(),r.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?z`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${n=>this.key(n)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?z`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:O}
        ${e.input!==void 0?z`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${pn(this.typed)} @input=${n=>{this.typed=n.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?z`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:O}`:O}
        <div class="buttons">
          ${e.cancel!==void 0?z`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:O}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:O}static styles=[et,tt,j`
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
    `]};Je(Sn,vt);var Ie=null;mn(()=>typeof document>"u"?null:{ask(t){Ie??=document.createElement(Sn);let e=Gr();return Ie.parentNode!==e&&!Ie.queue?.current&&e.appendChild(Ie),Ie.ask(t)}});var Rn=null;typeof document<"u"&&document.addEventListener("pointerdown",t=>Rn=t.composedPath()[0]??null,!0);function jr(t,e,n){return t===e&&(n===null||n===e)}function $n(t){let e=jr(t.target,t.currentTarget,Rn);return e&&globalThis.__home3dQuiet?.(),e}var Kr=new Map;var Yr=new Map;function qr(t){return Array.isArray(t.parts)}function Pn(t){return t.startsWith("pack:")}function nt(t){if(!Pn(t))return;let e=Kr.get(t);return Yr.get(t)??(e&&qr(e)?e:void 0)}var Zr={type:"none",pitch:35,overhang:.4},gs={wall_exterior:.24,wall_interior:.12,grid:.05,north:0,roof:{...Zr}};var Mn=new Set(["lamp_ceiling","lamp_fan","lamp_downlight","lamp_spot","lamp_panel","lamp_pendant","lamp_floor","lamp_uplight","lamp_table","lamp_wall","led_strip","lamp_bollard","lamp_garden"]);function Rt(t){return Mn.has(t)||!!nt(t)?.light}var Xr=new Set([...Mn,"radiator","ac_unit","awning","robot_vacuum","inverter","home_battery","wallbox","meter","pool_pump","pool_heat_pump","pool_dosing","tv_board","tv_wall","neon_sign","desk","fridge","fridge_smart","stove","kitchen_tall","dishwasher","washer","dryer","kitchen","island","sink"]);var Jr=["interior","front","front_glass","sidelight","sidelights","glass","sliding","passage"],Qr=["standard","bars","glass_wall"],eo=["sectional","up_and_over","roller"],to={door:["pocket","barn","fold","stable"],window:["slide","fold","sash","awning","louvre","fixed"],garage:["side_hinged","side_slide"]};function En(t){return!t.action||t.shape||t.style==="glass_wall"||t.style==="passage"?null:to[t.type].includes(t.action)?t.action:null}function An(t){let e=t.leaves===2,n=t.type==="door"?4:e||t.action==="fold"?8:6,r=Math.round(t.leaf_count??(e?4:t.type==="window"&&t.action==="fold"?3:2))||2;return e?Math.min(n,Math.max(4,r+r%2)):Math.min(n,Math.max(2,r))}function Tn(t,e){return t.type==="garage"?t.style&&eo.includes(t.style)?t.style:"sectional":t.type==="door"?t.style&&Jr.includes(t.style)?t.style:e?"front":"interior":t.style&&Qr.includes(t.style)?t.style:"standard"}function On(t,e,n,r){if(e!=="sidelight"&&e!=="sidelights")return null;let o=e==="sidelights",i=t-.04,s=Math.min(1.05,Math.max(.6,i-(o?.6:.3))),l=(i-s)/(o?2:1),a=r.sidelight_width??l,u=o?r.sidelight_width2??r.sidelight_width??l:0;a=Math.max(.1,a),u=o?Math.max(.1,u):0;let p=i-.5;if(a+u>p){let g=Math.max(0,p)/(a+u);a*=g,u*=g}return o?{panels:[[.02,.02+a],[t-.02-u,t-.02]],x0:.02+a,x1:t-.02-u}:(n?!!r.sidelight_hinge:!r.sidelight_hinge)?{panels:[[.02,.02+a]],x0:.02+a,x1:t-.02}:{panels:[[t-.02-a,t-.02]],x0:.02,x1:t-.02-a}}function Cn(t){return t==="front"||t==="front_glass"||t==="sidelight"||t==="sidelights"}function xe(t){let e=0;for(let n=0;n<t.length;n++){let[r,o]=t[n],[i,s]=t[(n+1)%t.length];e+=r*s-i*o}return e/2}function Ln(t){return Math.abs(xe(t))}function $t(t,e){let n=1/0;for(let r=0;r<e.length;r++){let o=e[r],i=e[(r+1)%e.length],s=i[0]-o[0],l=i[1]-o[1],a=s*s+l*l,u=a>0?Math.max(0,Math.min(1,((t[0]-o[0])*s+(t[1]-o[1])*l)/a)):0;n=Math.min(n,Math.hypot(t[0]-o[0]-u*s,t[1]-o[1]-u*l))}return n}function Pt(t){let e=no(t);if(t.length<3||se(e,t)&&$t(e,t)>=.6)return e;let n=t.map(f=>f[0]),r=t.map(f=>f[1]),[o,i,s,l]=[Math.min(...n),Math.max(...n),Math.min(...r),Math.max(...r)],a=24,u=e,p=se(e,t)?$t(e,t):-1;for(let f=0;f<=a;f++)for(let g=0;g<=a;g++){let m=[o+(i-o)*f/a,s+(l-s)*g/a];if(!se(m,t))continue;let y=$t(m,t);y>p+1e-9&&([u,p]=[m,y])}return u}function no(t){let e=xe(t);if(Math.abs(e)<1e-9){let o=t.length||1;return[t.reduce((i,s)=>i+s[0],0)/o,t.reduce((i,s)=>i+s[1],0)/o]}let n=0,r=0;for(let o=0;o<t.length;o++){let[i,s]=t[o],[l,a]=t[(o+1)%t.length],u=i*a-l*s;n+=(i+l)*u,r+=(s+a)*u}return[n/(6*e),r/(6*e)]}function se(t,e){let n=!1;for(let r=0,o=e.length-1;r<e.length;o=r++){let[i,s]=e[r],[l,a]=e[o];s>t[1]!=a>t[1]&&t[0]<(l-i)*(t[1]-s)/(a-s)+i&&(n=!n)}return n}var V=(t,e)=>[t[0]-e[0],t[1]-e[1]],ne=(t,e)=>[t[0]+e[0],t[1]+e[1]],Y=(t,e)=>[t[0]*e,t[1]*e],Se=(t,e)=>t[0]*e[0]+t[1]*e[1],ye=(t,e)=>t[0]*e[1]-t[1]*e[0],Fe=t=>Math.hypot(t[0],t[1]),Z=t=>{let e=Fe(t)||1;return[t[0]/e,t[1]/e]},Mt=t=>[-t[1],t[0]],In=t=>[t[1],-t[0]];function rt(t,e,n=[]){let r=e.eps??.005,o=[],i=n.filter(c=>Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1])>.05),s=[],l=c=>{for(let d=0;d<s.length;d++)if(Math.abs(s[d][0]-c[0])<=r&&Math.abs(s[d][1]-c[1])<=r)return d;return s.push([c[0],c[1]]),s.length-1},a=[];for(let c of t){let d=c.points;if(d.length<3||Math.abs(xe(d))<1e-6)continue;let b=xe(d)>0,v=d.map(l);for(let k=0;k<d.length;k++){let C=v[k],F=v[(k+1)%d.length];C!==F&&a.push(b?{u:C,v:F,room:c.id,edge:k,forward:!0}:{u:F,v:C,room:c.id,edge:k,forward:!1})}}let u=i.map(c=>[l(c.a),l(c.b)]),p=new Set;for(let c of t){let d=c.points;d.length<3||(c.wall_splits??[]).forEach((b,v)=>{if(!b||v>=d.length)return;let k=d[v],C=V(d[(v+1)%d.length],k),F=Fe(C);for(let B of b)B>r&&B<F-r&&p.add(l(ne(k,Y(C,B/F))))})}let f=[];for(let c of a){let d=s[c.u],b=s[c.v],v=V(b,d),k=Fe(v),C=Y(v,1/k),F=[];for(let N=0;N<s.length;N++){if(N===c.u||N===c.v)continue;let G=V(s[N],d),U=Se(G,C);U<=r||U>=k-r||Math.abs(ye(C,G))<=r&&F.push({t:U,id:N})}F.sort((N,G)=>N.t-G.t);let B=[{t:0,id:c.u},...F,{t:k,id:c.v}];for(let N=0;N+1<B.length;N++){let G=B[N],U=B[N+1],ee=c.forward?G.t:k-U.t,q=c.forward?U.t:k-G.t;f.push({u:G.id,v:U.id,room:c.room,edge:c.edge,t0:ee,t1:q})}}let g=new Map;for(let c of f){let d=c.u<c.v?`${c.u}-${c.v}`:`${c.v}-${c.u}`,b=g.get(d);b||g.set(d,b=[]),b.push(c)}let m=c=>({room_id:c.room,edge:c.edge,t0:c.t0,t1:c.t1}),y=new Map;for(let c of f){let d=`${c.room}:${c.edge}`;y.set(d,[...y.get(d)??[],c.t0].sort((b,v)=>b-v))}let $=c=>{let d=t.find(v=>v.id===c.room)?.wall_heights?.[c.edge];if(!Array.isArray(d))return d;let b=y.get(`${c.room}:${c.edge}`)??[];return d[b.indexOf(c.t0)]??null},h=c=>{let d=c.map($).filter(v=>typeof v=="number"&&v>0);if(d.length)return Math.min(...d);let b=c.map(v=>t.find(k=>k.id===v.room)?.ceiling_height);return b.every(v=>typeof v=="number"&&v>0)?Math.max(...b):void 0},R=c=>{let d=c.map(b=>t.find(v=>v.id===b.room)?.wall_thickness?.[b.edge]).filter(b=>typeof b=="number"&&b>0);return d.length?Math.max(...d):void 0},_=c=>{for(let d of c){let b=t.find(F=>F.id===d.room),v=b?.wall_slopes?.[d.edge];if(!b||!v)continue;let k=b.points[d.edge],C=b.points[(d.edge+1)%b.points.length];return{p:[k[0],k[1]],q:[C[0],C[1]],h0:Math.max(.05,v[0]),h1:Math.max(.05,v[1])}}},w=c=>c.some(d=>$(d)===0),T=c=>{let d=_(c);return d?{height:Math.max(d.h0,d.h1),slope:d}:{height:h(c)}},S=[],L=[],x=[];for(let c of g.values()){let d=c[0],b=c.find(v=>v!==d&&v.u===d.v&&v.v===d.u&&v.room!==d.room);for(let v of c)v!==d&&v!==b&&v.room!==d.room&&o.push(`overlap:${d.room}:${v.room}`);if(w(b?[d,b]:[d])){b&&S.push([d.room,b.room]),L.push(b?[m(d),m(b)]:[m(d)]);continue}if(b){let v=R([d,b])??e.interior;x.push({a:d.u,b:d.v,left:v/2,right:v/2,exterior:!1,roomLeft:d.room,roomRight:b.room,sources:[m(d),m(b)],...T([d,b])})}else x.push({a:d.u,b:d.v,left:0,right:R([d])??e.exterior,exterior:!0,roomLeft:d.room,roomRight:null,sources:[m(d)],...T([d])})}let P=c=>Z(V(s[c.b],s[c.a])),M=new Set;for(let c of x){if(c.exterior||c.free)continue;let d=new Set;for(let v of[c.a,c.b])for(let k of x)!k.exterior||k.free||k.a!==v&&k.b!==v||Math.abs(ye(P(c),P(k)))>1e-6||(k.roomLeft===c.roomLeft?d.add("left"):k.roomLeft===c.roomRight&&d.add("right"));if(d.size!==1)continue;let b=c.left+c.right;d.has("left")?(c.left=0,c.right=b):(c.left=b,c.right=0),M.add(c)}for(let c of[...M]){let d=[c];for(;d.length;){let b=d.pop();for(let v of[b.a,b.b])for(let k of x){if(k===b||k.exterior||k.free||M.has(k)||k.a!==v&&k.b!==v||Math.abs(ye(P(b),P(k)))>1e-6)continue;let C=k.left+k.right,F=b.right===0==Se(P(b),P(k))>0;k.left=F?C:0,k.right=F?0:C,M.add(k),d.push(k)}}}i.forEach((c,d)=>{let[b,v]=u[d];if(b===v)return;let k=[(c.a[0]+c.b[0])/2,(c.a[1]+c.b[1])/2],C=t.find(N=>N.points.length>=3&&se(k,N.points))?.id??null,F=(c.thickness??e.interior)/2,B=typeof c.height=="number"&&c.height>0?c.height:void 0;x.push({free:c.id,a:b,b:v,left:F,right:F,exterior:!1,roomLeft:C,roomRight:C,sources:[],height:B})}),x=oo(x,s,p);let A=so(x,s);return{walls:x.map((c,d)=>{let b=s[c.a],v=s[c.b],k=A.get(`${d}:a`),C=A.get(`${d}:b`),F=ao([k.right,C.left,v,C.right,k.left,b],1e-6);return{id:ro(b,v),a:[b[0],b[1]],b:[v[0],v[1]],left:c.left,right:c.right,exterior:c.exterior,roomLeft:c.roomLeft,roomRight:c.roomRight,sources:c.sources,footprint:F,...c.free?{free:c.free}:{},...c.height!==void 0?{height:c.height}:{},...c.slope?{slope:c.slope}:{}}}),warnings:[...new Set(o)],open:S,noWalls:L,parts:y}}function ro(t,e){let n=i=>Math.round(i*100),[r,o]=t[0]<e[0]||t[0]===e[0]&&t[1]<=e[1]?[t,e]:[e,t];return`w_${n(r[0])}_${n(r[1])}_${n(o[0])}_${n(o[1])}`}function Fn(t){return{...t,a:t.b,b:t.a,left:t.right,right:t.left,roomLeft:t.roomRight,roomRight:t.roomLeft}}function oo(t,e,n=new Set){let r=t.slice(),o=!0;for(;o;){o=!1;let i=new Map;r.forEach((s,l)=>{for(let a of[s.a,s.b]){let u=i.get(a);u||i.set(a,u=[]),u.push(l)}});for(let[s,l]of i){if(l.length!==2||n.has(s))continue;let a=r[l[0]],u=r[l[1]];if(a.b!==s&&(a=Fn(a)),u.a!==s&&(u=Fn(u)),a.a===u.b)continue;let p=Z(V(e[a.b],e[a.a])),f=Z(V(e[u.b],e[u.a]));if(Math.abs(ye(p,f))>1e-6||Se(p,f)<=0||a.free||u.free||a.height!==u.height||a.slope||u.slope||a.exterior!==u.exterior||a.roomLeft!==u.roomLeft||a.roomRight!==u.roomRight||Math.abs(a.left-u.left)>1e-9||Math.abs(a.right-u.right)>1e-9)continue;let g={...a,b:u.b,sources:io(a.sources,u.sources)},m=r.filter((y,$)=>$!==l[0]&&$!==l[1]);m.push(g),r.length=0,r.push(...m),o=!0;break}}return r}function io(t,e){let n=t.map(r=>({...r}));for(let r of e){let o=n.find(i=>i.room_id===r.room_id&&i.edge===r.edge&&(Math.abs(i.t1-r.t0)<1e-6||Math.abs(r.t1-i.t0)<1e-6));o?(o.t0=Math.min(o.t0,r.t0),o.t1=Math.max(o.t1,r.t1)):n.push({...r})}return n}function so(t,e){let n=new Map;t.forEach((o,i)=>{let s=Z(V(e[o.b],e[o.a])),l=[[o.a,{key:`${i}:a`,d:s,left:o.left,right:o.right,angle:Math.atan2(s[1],s[0])}],[o.b,{key:`${i}:b`,d:Y(s,-1),left:o.right,right:o.left,angle:Math.atan2(-s[1],-s[0])}]];for(let[a,u]of l){let p=n.get(a);p||n.set(a,p=[]),p.push(u)}});let r=new Map;for(let[o,i]of n){let s=e[o];i.sort((u,p)=>u.angle-p.angle);let l=u=>({left:ne(s,Y(Mt(u.d),u.left)),right:ne(s,Y(In(u.d),u.right))});for(let u of i)r.set(u.key,l(u));if(i.length<2)continue;let a=4*Math.max(...i.map(u=>Math.max(u.left,u.right)))+1e-9;for(let u=0;u<i.length;u++){let p=i[u],f=i[(u+1)%i.length],g=ne(s,Y(Mt(p.d),p.left)),m=ne(s,Y(In(f.d),f.right)),y=ye(p.d,f.d);if(Math.abs(y)<1e-4)continue;let $=ye(V(m,g),f.d)/y,h=ne(g,Y(p.d,$));Fe(V(h,s))>a||(r.get(p.key).left=h,r.get(f.key).right=h)}}return r}function ao(t,e){let n=t.filter((o,i)=>Fe(V(o,t[(i+1)%t.length]))>e),r=!0;for(;r&&n.length>3;){r=!1;for(let o=0;o<n.length;o++){let i=n[(o+n.length-1)%n.length],s=n[o],l=n[(o+1)%n.length],a=V(s,i),u=V(l,s);if(Math.abs(ye(Z(a),Z(u)))<1e-7&&Se(a,u)>0){n=n.filter((p,f)=>f!==o),r=!0;break}}}return n}function ce(t,e,n){let r=t.points[e],o=t.points[(e+1)%t.points.length],i=Z(V(o,r));return ne(r,Y(i,n))}function lo(t,e){let n=V(t.b,t.a),r=Mt(Z(n)),o=l=>e.some(a=>a.points.length>=3&&se(l,a.points)),i=0,s=0;for(let l of[.2,.5,.8]){let a=ne(t.a,Y(n,l));o(ne(a,Y(r,t.left+.2)))&&i++,o(V(a,Y(r,t.right+.2)))&&s++}return i>=2&&s===0?!0:s>=2&&i===0?!1:null}function zn(t,e,n,r){let o=t.wall?n.find(s=>s.id===t.wall):void 0;if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return!1;let i=(o.thickness??r)/2;return lo({a:o.a,b:o.b,left:i,right:i},e)===!1}function Dn(t,e,n){if(t.wall){let o=n.find(l=>l.id===t.wall);if(!o||Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])<.05)return null;let i=Z(V(o.b,o.a));return{room:{id:t.room_id,name:"",area_id:null,points:[o.a,o.b,ne(o.a,[-i[1],i[0]])]},edge:0}}let r=e.find(o=>o.id===t.room_id);return r&&t.edge<r.points.length?{room:r,edge:t.edge}:null}function Nn(t,e,n){if(!e.wall)return uo(t,n.room,n.edge,e.offset);let r=t.find(i=>i.free===e.wall);if(!r)return null;let o=ce(n.room,0,e.offset);return{wall:r,s:Se(V(o,r.a),Z(V(r.b,r.a)))}}function uo(t,e,n,r){for(let o of t){if(!o.sources.find(l=>l.room_id===e.id&&l.edge===n&&r>=l.t0-1e-6&&r<=l.t1+1e-6))continue;let s=ce(e,n,r);return{wall:o,s:Se(V(s,o.a),Z(V(o.b,o.a)))}}return null}function Vn(t,e,n,r,o){let i=En(t);if(!i||["stable","sash","awning","louvre","fixed"].includes(i))return null;let s=[],l=[],a=(n-r)/2,u=t.swing==="out",p=u?-r:n,f=u?-1:1,g=h=>(R,_)=>[h?R:e-R,_],m=i!=="side_hinged"&&t.leaves!==2?[g(o)]:[g(!0),g(!1)],y=e/m.length,$=Math.round(An(t)/m.length);for(let h of m)if(i==="slide"){let R=y/$;for(let _=0;_<$;_++){let w=a+(_-($-1)/2)*.05;s.push([h(Math.max(0,_*R-(_?.05:0)),w),h((_+1)*R,w)])}}else if(i==="fold"){let R=y/$,[_,w]=[Math.cos(.7),Math.sin(.7)];for(let T=0;T<$;T++)s.push([h(T*R*_,a+(T%2?f*R*w:0)),h((T+1)*R*_,a+(T%2?0:f*R*w))])}else if(i==="pocket")s.push([h(0,a),h(y,a)]),l.push([h(-y,a),h(0,a)]);else if(i==="barn"){let R=p+f*.06;s.push([h(-.05,R),h(y+(m.length===1?.05:0),R)]),l.push([h(-y,R),h(-.05,R)])}else i==="side_hinged"?(s.push([h(0,-r),h(y*Math.cos(1.2),-r-y*Math.sin(1.2))]),l.push([h(y*Math.cos(1.2),-r-y*Math.sin(1.2)),h(y,-r)])):i==="side_slide"&&(s.push([h(0,n+.04),h(e,n+.04)]),l.push([h(.02,n+.04),h(.02,n+.04+e)]));return{lines:s,dashed:l}}var Un=4;function Hn(t,e,n,r,o){let i=o??rt(t.rooms,e,t.walls??[]).walls,s=[];for(let l of t.openings){let a=Dn(l,t.rooms,t.walls??[]);if(!a)continue;let{room:u,edge:p}=a,f=Nn(i,l,a),g=ce(u,p,l.offset-l.width/2),m=ce(u,p,l.offset+l.width/2),y=(m[0]-g[0])/(l.width||1),$=(m[1]-g[1])/(l.width||1),h=(xe(u.points)>=0?1:-1)*(zn(l,t.rooms,t.walls??[],e.interior)?-1:1),R=[-$*h,y*h],_=[.06,.06];f&&(_=f.wall.free||f.wall.roomLeft===u.id?[f.wall.left,f.wall.right]:[f.wall.right,f.wall.left]);let w=(c,d)=>[c[0]+R[0]*d,c[1]+R[1]*d],T=Tn(l,f?.wall.exterior??!1),S=(_[0]-_[1])/2,L=[],x=[],P=[],M=l.hinge==="left"==h>0,A=Vn(l,l.width,_[0],_[1],M);if(A){let c=([d,b])=>w([g[0]+y*d,g[1]+$*d],b);for(let[d,b]of A.lines)L.push([c(d),c(b)]);for(let[d,b]of A.dashed)x.push([c(d),c(b)])}else if(l.type==="garage"&&T==="roller"){let c=l.blind_side==="inside",d=c?_[0]:-_[1],b=c?.24:-.24,v=.07,k=ce(u,p,l.offset-l.width/2-v),C=ce(u,p,l.offset+l.width/2+v);L.push([w(g,c?d-.04:d+.04),w(m,c?d-.04:d+.04)],[w(k,d),w(C,d)],[w(k,d+b),w(C,d+b)],[w(k,d),w(k,d+b)],[w(C,d),w(C,d+b)])}else if(l.type==="garage"){let c=w(g,_[0]-.04),d=w(m,_[0]-.04);L.push([c,d]),x.push([c,w(g,_[0]+Math.min(2,l.height))],[d,w(m,_[0]+Math.min(2,l.height))])}else if(l.type==="door"){let c=l.swing==="out",d=c?-_[1]:_[0],b=M,v=l.leaves===2,k=g,C=m,F=On(l.width,T,b,l);if(F){let U=ee=>ee<=.02?g:ee>=l.width-.02?m:ce(u,p,l.offset-l.width/2+ee);k=U(F.x0),C=U(F.x1);for(let[ee,q]of F.panels)L.push([w(U(ee),S+.035),w(U(q),S+.035)],[w(U(ee),S-.035),w(U(q),S-.035)])}let B=[(k[0]+C[0])/2,(k[1]+C[1])/2],N=(v?.5:1)*Math.hypot(C[0]-k[0],C[1]-k[1]),G=(U,ee)=>{let q=w(U,d),Ne=w(ee,d),Ve=w(U,d+(c?-N:N)),ur=(Ve[0]-q[0])*(Ne[1]-q[1])-(Ve[1]-q[1])*(Ne[0]-q[0]);P.push({d:`M${q[0]} ${q[1]}L${Ve[0]} ${Ve[1]}A${N} ${N} 0 0 ${ur>0?1:0} ${Ne[0]} ${Ne[1]}`,r:N})};T==="passage"?x.push([w(g,S),w(m,S)]):T==="sliding"?L.push([w(k,d),w(C,d)]):v?(G(k,B),G(C,B)):G(b?k:C,b?C:k)}else if(L.push([w(g,S+.035),w(m,S+.035)],[w(g,S-.035),w(m,S-.035)]),l.leaves===2){let c=[(g[0]+m[0])/2,(g[1]+m[1])/2];L.push([w(c,_[0]),w(c,-_[1])])}let E=r.get(l.id);s.push({id:l.id,type:l.type,front:l.type==="door"&&Cn(T),gap:[w(g,_[0]+.01),w(m,_[0]+.01),w(m,-_[1]-.01),w(g,-_[1]-.01)],lines:L,dashed:x,arcs:P,hit:[w(g,S),w(m,S)],pick:n.get(l.id)??null,open:!!E?.sensed&&(E.open>.05||(E.open2??0)>.05||E.tilt>.05||(E.tilt2??0)>.05||l.type==="garage"&&E.cover!==null&&E.cover<.95),covered:!!E&&l.type!=="garage"&&E.cover!==null&&E.cover>.5})}return s}var fo=24;var ha=fo*Un;function Wn(t,e){return String(Number(t.toFixed(e)))}function Et(t,e=2){let n=t<0?"-":"",r=Math.round(Math.abs(t)/.0254*(e>=2?10:1))/(e>=2?10:1),o=Math.floor(r/12+1e-9),i=r-o*12,s=Wn(i,e>=2?1:0);return o?i<.05?`${n}${o}'`:`${n}${o}' ${s}"`:`${n}${s}"`}function Bn(t,e,n){return e==="imperial"?`${Wn(t/(.3048*.3048),1)} ft\xB2`:`${n(t)} m\xB2`}function re(t,e=!0){let n=t.map(([r,o],i)=>i?["L",r,o]:["M",r,o]);return e&&n.length&&n.push(["Z"]),n}function J(t,e,n,r){return[["M",t,e],["L",n,r]]}function At(t,e,n,r,o){let i=Math.max(1,Math.ceil(Math.abs(o)/(Math.PI/2)-1e-9)),s=o/i,l=4/3*Math.tan(s/4),a=[],u=r;for(let p=0;p<i;p++){let f=u+s,[g,m]=[t+n*Math.cos(u),e+n*Math.sin(u)],[y,$]=[t+n*Math.cos(f),e+n*Math.sin(f)];a.push(["C",g-l*n*Math.sin(u),m+l*n*Math.cos(u),y+l*n*Math.sin(f),$-l*n*Math.cos(f),y,$]),u=f}return a}function Gn(t,e,n){return[["M",t+n,e],...At(t,e,n,0,2*Math.PI),["Z"]]}var mo=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],ho=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];function Re(t,e,n=!1){let r=n?ho:mo,o=0;for(let i of t){let s=i.codePointAt(0);o+=s>=32&&s<=126?r[s-32]:556}return o/1e3*e}var ze=[50,100,200,500],I=10,Zn=26,Tt=110,jn=22,go=8,bo=15,W="#1d1f23",Kn="#2b2d31",xo="#7a7f88",Yn="#f6f6f4";function yo(t,e){let[n,r]=t==="a3"?[297,420]:[210,297];return e==="portrait"?{w:n,h:r}:{w:r,h:n}}function Jn(t,e){return{x0:I+4,y0:I+4,x1:t-I-4,y1:e-I-Zn-4}}function _o(t,e){let n=[...t.rooms.filter(i=>i.points.length>=3).flatMap(i=>i.points),...e.flatMap(i=>i.footprint)];if(!n.length)return null;let r=n.map(i=>i[0]),o=n.map(i=>i[1]);return{x0:Math.min(...r),z0:Math.min(...o),x1:Math.max(...r),z1:Math.max(...o)}}function qn(t,e,n){let r=1e3/e,o=Jn(n.w,n.h);return(t.x1-t.x0)*r+2*jn<=o.x1-o.x0&&(t.z1-t.z0)*r+2*jn<=o.y1-o.y0}function wo(t,e,n){if(e!=="auto")return{scale:e,fits:!t||qn(t,e,n)};if(!t)return{scale:100,fits:!0};for(let r of ze)if(qn(t,r,n))return{scale:r,fits:!0};return{scale:ze[ze.length-1],fits:!1}}var Q=(t,e)=>t[0]*e[0]+t[1]*e[1],le=(t,e)=>[t[0]-e[0],t[1]-e[1]],ae=(t,e,n,r=[0,0],o=0)=>[t[0]+e[0]*n+r[0]*o,t[1]+e[1]*n+r[1]*o];function ko(t){let e=[];for(let n of t){if(!n.exterior||n.free)continue;let r=Math.hypot(n.b[0]-n.a[0],n.b[1]-n.a[1]);if(r<.05)continue;let o=[(n.b[0]-n.a[0])/r,(n.b[1]-n.a[1])/r],i=[o[1],-o[0]],s=ae(n.a,o,0,i,n.right),l=n.footprint.filter(u=>Math.abs(Q(le(u,n.a),i)-n.right)<.005).map(u=>Q(le(u,s),o)),a=l.length>=2?l:[0,r];e.push({o:s,u:o,n:i,s0:Math.min(...a),s1:Math.max(...a),depth:n.left+n.right})}for(let n=!0;n;){n=!1;for(let r=0;r<e.length&&!n;r++)for(let o=r+1;o<e.length&&!n;o++){let i=e[r],s=e[o];if(Q(i.u,s.u)<.9999||Math.abs(Q(le(s.o,i.o),i.n))>.01)continue;let l=Q(le(ae(s.o,s.u,s.s0),i.o),i.u),a=Q(le(ae(s.o,s.u,s.s1),i.o),i.u);Math.min(l,a)>i.s1+.02||Math.max(l,a)<i.s0-.02||(e[r]={...i,s0:Math.min(i.s0,l,a),s1:Math.max(i.s1,l,a),depth:Math.max(i.depth,s.depth)},e.splice(o,1),n=!0)}}return e}function vo(t,e){let n=[t.s0,t.s1];for(let r of e){let o=Q(le(r.mid,t.o),t.n),i=Q(le(r.mid,t.o),t.u);if(!(o>.02||o<-t.depth-.05||i<t.s0-.01||i>t.s1+.01))for(let s of r.ends)n.push(Math.min(t.s1,Math.max(t.s0,Q(le(s,t.o),t.u))))}return n.sort((r,o)=>r-o),n.filter((r,o)=>o===0||r-n[o-1]>.005)}function So(t){if(t.length!==4)return null;let e=t.map((r,o)=>le(t[(o+1)%4],r)),n=e.map(r=>Math.hypot(r[0],r[1]));if(n.some(r=>r<.05))return null;for(let r=0;r<4;r++)if(Math.abs(Q(e[r],e[(r+1)%4])/(n[r]*n[(r+1)%4]))>.01)return null;return[n[0],n[1]]}function Ro(t){let e=t.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi)?.map(Number)??[];return e.length!==11?null:{h:[e[0],e[1]],leaf:[e[2],e[3]],f:[e[9],e[10]],sweep:e[8]===1}}function Qn(t,e,n){let{w:r,h:o}=yo(n.paper,n.orientation),i={exterior:t.settings.wall_exterior,interior:t.settings.wall_interior},s=rt(e.rooms,i,e.walls??[]).walls,l=_o(e,s),{scale:a,fits:u}=wo(l,n.scale,{w:r,h:o}),p=1e3/a,f=Jn(r,o),g=l?(l.x0+l.x1)/2:0,m=l?(l.z0+l.z1)/2:0,y=(f.x0+f.x1)/2,$=(f.y0+f.y1)/2,h=x=>[y+(x[0]-g)*p,$+(x[1]-m)*p],R=[],_=(x,P)=>R.push({k:"path",d:x,...P}),w=(x,P,M,A,E={})=>R.push({k:"text",x,y:P,text:M,size:A,anchor:"middle",color:W,...E}),T=x=>n.unit==="imperial"?Et(x,1):n.num(x,2);for(let x of e.rooms)x.points.length>=3&&_(re(x.points.map(h)),{fill:Yn});if(n.furniture){let x=e.rooms.filter(P=>P.points.length>=3);for(let P of e.furniture){if(!(P.w>=.1&&P.d>=.1)||P.w*P.d<.03||Rt(P.type)||!x.some(d=>se([P.x,P.z],d.points)))continue;let M=P.rotation*Math.PI/180,[A,E]=[Math.cos(M),Math.sin(M)],c=[[-P.w/2,-P.d/2],[P.w/2,-P.d/2],[P.w/2,P.d/2],[-P.w/2,P.d/2]].map(([d,b])=>[P.x+d*A-b*E,P.z+d*E+b*A]);_(re(c.map(h)),{stroke:xo,width:.18})}}for(let x of s)_(re(x.footprint.map(h)),{fill:Kn});let S=Hn(e,i,new Map,new Map,s);for(let x of S){let P=x.gap.map(h);_(re(P),{fill:"#ffffff"}),_([...J(...P[0],...P[3]),...J(...P[1],...P[2])],{stroke:Kn,width:.25});for(let[M,A]of x.lines)_(J(...h(M),...h(A)),{stroke:W,width:.2});for(let[M,A]of x.dashed)_(J(...h(M),...h(A)),{stroke:W,width:.18,dash:[1.2,.8]});for(let M of x.arcs){let A=Ro(M.d);if(!A)continue;let[E,c,d]=[h(A.h),h(A.leaf),h(A.f)],b=Math.hypot(c[0]-E[0],c[1]-E[1]),v=Math.atan2(c[1]-E[1],c[0]-E[0]),k=Math.atan2(d[1]-E[1],d[0]-E[0])-v;if(A.sweep)for(;k<=0;)k+=2*Math.PI;else for(;k>=0;)k-=2*Math.PI;_(J(...E,...c),{stroke:W,width:.25}),_([["M",...c],...At(E[0],E[1],b,v,k)],{stroke:W,width:.13})}}for(let x of e.rooms){if(x.points.length<3)continue;let P=x.label_offset?Pt(x.points).map((b,v)=>b+x.label_offset[v]):Pt(x.points),[M,A]=h(P),E=So(x.points),c=[[x.name,3,!0],[Bn(Ln(x.points),n.unit,b=>n.num(b,1)),2.4,!1]];E&&c.push([`${T(E[0])} \xD7 ${T(E[1])}`,2.2,!1]);let d=A-(c.length-1)*3.2/2+1;for(let[b,v,k]of c)w(M,d,b,v,{bold:k,halo:Yn}),d+=3.4}let L=S.map(x=>({ends:[x.gap[0],x.gap[1]],mid:[(x.hit[0][0]+x.hit[1][0])/2,(x.hit[0][1]+x.hit[1][1])/2]}));for(let x of ko(s)){let P=vo(x,L);(P.length>2?[P,[x.s0,x.s1]]:[P]).forEach((A,E)=>$o(x,A,(E?bo:go)/p,p,h,_,w,T))}return Po(R,r,o,a,n,e.name,t.settings.north??0),{sheet:{w:r,h:o,title:`${n.home} \u2013 ${e.name}`,items:R},scale:a,fits:u}}function $o(t,e,n,r,o,i,s,l){let a=1.5/r,u=1.5/r;i(J(...o(ae(t.o,t.u,e[0],t.n,n)),...o(ae(t.o,t.u,e[e.length-1],t.n,n))),{stroke:W,width:.15});let p=1.2/r,f=[(t.u[0]+t.n[0])*Math.SQRT1_2,(t.u[1]+t.n[1])*Math.SQRT1_2];for(let R of e){i(J(...o(ae(t.o,t.u,R,t.n,a)),...o(ae(t.o,t.u,R,t.n,n+u))),{stroke:W,width:.1});let _=ae(t.o,t.u,R,t.n,n);i(J(...o([_[0]-f[0]*p,_[1]-f[1]*p]),...o([_[0]+f[0]*p,_[1]+f[1]*p])),{stroke:W,width:.35})}let g=Math.atan2(t.u[1],t.u[0])*180/Math.PI;g>90.01?g-=180:g<=-89.99&&(g+=180);let m=g*Math.PI/180,y=[Math.sin(m),-Math.cos(m)],$=2.2,h=Q(y,t.n)>0;for(let R=1;R<e.length;R++){let _=e[R]-e[R-1],w=l(_),T=Re(w,$)+1>_*r,S=(h?.8:.8+$*.72)+(T?$+.6:0),[L,x]=o(ae(t.o,t.u,(e[R]+e[R-1])/2,t.n,n+S/r));s(L,x,w,$,{angle:g})}}function Po(t,e,n,r,o,i,s){let l=(M,A,E)=>t.push({k:"path",d:M,stroke:W,width:A,...E?{fill:E}:{}}),a=(M,A,E,c,d="start",b=!1)=>t.push({k:"text",x:M,y:A,text:E,size:c,anchor:d,bold:b,color:W});l(re([[I,I],[e-I,I],[e-I,n-I],[I,n-I]]),.5);let u=e-I-Tt,p=n-I-Zn;l(re([[u,p],[e-I,p],[e-I,n-I],[u,n-I]]),.35,"#ffffff"),l(J(u,p+10,e-I,p+10),.2),l(J(u,p+18,e-I,p+18),.2),a(u+3,p+7,Xn(o.home,Tt-6,4.2,!0),4.2,"start",!0),a(u+3,p+15.2,Xn(i,Tt-6,3.2),3.2);let f=`${o.paper.toUpperCase()}`;a(u+3,p+23.2,o.scaleText(`1:${r}`,f),2.6),a(e-I-3,p+23.2,o.date,2.6,"end"),a(e-I-3,p+15.2,o.unitsText,2.4,"end");let g=1e3/r,m=[20,10,5,4,2,1].find(M=>M*g<=70)??1,y=4,$=I+6,h=n-I-12;for(let M=0;M<y;M++){let A=$+m*g*M/y,E=$+m*g*(M+1)/y;l(re([[A,h],[E,h],[E,h+2],[A,h+2]]),.2,M%2?"#ffffff":W)}let R=o.unit==="imperial"?M=>Et(M,0):M=>`${o.num(M,M%1?1:0)} m`;a($,h+6,"0",2.4,"middle"),a($+m*g/2,h+6,R(m/2),2.4,"middle"),a($+m*g,h+6,R(m),2.4,"middle");let _=e-I-14,w=I+16,T=7,S=s*Math.PI/180;t.push({k:"path",d:Gn(_,w,T),stroke:W,width:.25});let L=(M,A)=>[_+M*Math.cos(S)-A*Math.sin(S),w+M*Math.sin(S)+A*Math.cos(S)];t.push({k:"path",d:re([L(0,-T+.5),L(2.6,T-2),L(0,T-3.6)]),fill:W}),t.push({k:"path",d:re([L(0,-T+.5),L(-2.6,T-2),L(0,T-3.6)]),stroke:W,width:.25,fill:"#ffffff"});let[x,P]=L(0,-T-3.2);a(x,P+1.3,"N",3.6,"middle",!0)}function Xn(t,e,n,r=!1){if(Re(t,n,r)<=e)return t;let o=t;for(;o.length>1&&Re(`${o}\u2026`,n,r)>e;)o=o.slice(0,-1);return`${o}\u2026`}var H=t=>String(Math.round(t*1e3)/1e3),er=t=>t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");function Mo(t){return t.map(e=>e[0]+e.slice(1).map(n=>H(n)).join(" ")).join("")}function Eo(t){if(t.k==="path"){let n=[`d="${Mo(t.d)}"`,`fill="${t.fill??"none"}"`];return t.stroke&&n.push(`stroke="${t.stroke}"`,`stroke-width="${H(t.width??.25)}"`,'stroke-linejoin="round"'),t.dash&&n.push(`stroke-dasharray="${t.dash.map(H).join(" ")}"`),`<path ${n.join(" ")}/>`}let e=[`x="${H(t.x)}"`,`y="${H(t.y)}"`,`font-size="${H(t.size)}"`,`fill="${t.color??"#000"}"`];return t.anchor!=="start"&&e.push(`text-anchor="${t.anchor}"`),t.bold&&e.push('font-weight="bold"'),t.halo&&e.push(`stroke="${t.halo}" stroke-width="0.8" stroke-linejoin="round" paint-order="stroke"`),t.angle&&e.push(`transform="rotate(${H(t.angle)} ${H(t.x)} ${H(t.y)})"`),`<text ${e.join(" ")}>${er(t.text)}</text>`}function Ot(t){let e=Math.max(...t.map(s=>s.w)),n=t.reduce((s,l)=>s+l.h,0)+10*(t.length-1),r=0,o=t.map(s=>{let l=`<g transform="translate(0 ${H(r)})"><rect width="${H(s.w)}" height="${H(s.h)}" fill="#fff"/>${s.items.map(Eo).join("")}</g>`;return r+=s.h+10,l}),i=t.length===1?t[0].title:t[0]?.title.split(" \u2013 ")[0]??"";return`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${H(e)}mm" height="${H(n)}mm" viewBox="0 0 ${H(e)} ${H(n)}" font-family="Helvetica, Arial, sans-serif"><title>${er(i)}</title>${o.join("")}</svg>
`}var De=72/25.4,D=t=>{let e=(Math.round(t*1e3)/1e3).toFixed(3).replace(/\.?0+$/,"");return e==="-0"?"0":e};function ot(t){let e=/^#?([0-9a-f]{6})$/i.exec(t??""),n=e?parseInt(e[1],16):0;return[n>>16&255,n>>8&255,n&255].map(r=>r/255)}var Ao={"\u20AC":128,"\u201A":130,"\u201E":132,"\u2026":133,"\u2018":145,"\u2019":146,"\u201C":147,"\u201D":148,"\u2022":149,"\u2013":150,"\u2014":151,"\u2122":153};function tr(t){let e="(";for(let n of t){let r=n.codePointAt(0),o=Ao[n]??(r>=32&&r<=126||r>=160&&r<=255?r:63);o===40||o===41||o===92?e+=`\\${String.fromCharCode(o)}`:o>126?e+=`\\${o.toString(8).padStart(3,"0")}`:e+=String.fromCharCode(o)}return`${e})`}function To(t){return t.map(e=>e[0]==="M"?`${D(e[1])} ${D(e[2])} m`:e[0]==="L"?`${D(e[1])} ${D(e[2])} l`:e[0]==="C"?`${e.slice(1).map(n=>D(n)).join(" ")} c`:"h").join(`
`)}function Oo(t){let e=[`${D(De)} 0 0 ${D(-De)} 0 ${D(t.h*De)} cm`,"1 J 1 j"];for(let n of t.items)if(n.k==="path"){if(!n.fill&&!n.stroke)continue;let r=[To(n.d)];n.fill&&r.unshift(`${ot(n.fill).map(D).join(" ")} rg`),n.stroke&&r.unshift(`${ot(n.stroke).map(D).join(" ")} RG ${D(n.width??.25)} w [${(n.dash??[]).map(D).join(" ")}] 0 d`),r.push(n.fill&&n.stroke?"B":n.fill?"f":"S"),e.push(r.join(`
`))}else{let r=(n.angle??0)*Math.PI/180,[o,i]=[Math.cos(r),Math.sin(r)],s=n.anchor==="start"?0:Re(n.text,n.size,!!n.bold)*(n.anchor==="middle"?.5:1),l=n.x-o*s,a=n.y-i*s,u=`/${n.bold?"F2":"F1"} ${D(n.size)} Tf ${D(o)} ${D(i)} ${D(i)} ${D(-o)} ${D(l)} ${D(a)} Tm ${tr(n.text)}`;n.halo&&e.push(`BT ${ot(n.halo).map(D).join(" ")} RG 0.8 w [] 0 d 1 Tr ${u} Tj 0 Tr ET`),e.push(`BT ${ot(n.color).map(D).join(" ")} rg ${u} Tj ET`)}return e.join(`
`)}function nr(t,e=new Date){let n=[],r=h=>n.push(h),o=r(""),i=r(""),s=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),l=r("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),a=[];for(let h of t){let R=Oo(h),_=r(`<< /Length ${R.length} >>
stream
${R}
endstream`);a.push(r(`<< /Type /Page /Parent ${i} 0 R /MediaBox [0 0 ${D(h.w*De)} ${D(h.h*De)}] /Resources << /Font << /F1 ${s} 0 R /F2 ${l} 0 R >> >> /Contents ${_} 0 R >>`))}n[o-1]=`<< /Type /Catalog /Pages ${i} 0 R >>`,n[i-1]=`<< /Type /Pages /Kids [${a.map(h=>`${h} 0 R`).join(" ")}] /Count ${a.length} >>`;let u=h=>String(h).padStart(2,"0"),p=`D:${e.getUTCFullYear()}${u(e.getUTCMonth()+1)}${u(e.getUTCDate())}${u(e.getUTCHours())}${u(e.getUTCMinutes())}${u(e.getUTCSeconds())}Z`,f=r(`<< /Title ${tr(t[0]?.title??"")} /Producer (Home 3D) /CreationDate (${p}) >>`),g=`%PDF-1.4
%\xE2\xE3\xCF\xD3
`,m=[];n.forEach((h,R)=>{m.push(g.length),g+=`${R+1} 0 obj
${h}
endobj
`});let y=g.length;g+=`xref
0 ${n.length+1}
0000000000 65535 f 
${m.map(h=>`${String(h).padStart(10,"0")} 00000 n 
`).join("")}`,g+=`trailer
<< /Size ${n.length+1} /Root ${o} 0 R /Info ${f} 0 R >>
startxref
${y}
%%EOF
`;let $=new Uint8Array(g.length);for(let h=0;h<g.length;h++)$[h]=g.charCodeAt(h)&255;return $}var Co=["tile","slate","metal","green"],Lo=["brick","render","timber","stone"],Io=["herringbone","large_tiles","vinyl"];var Ma=Object.fromEntries([...Co,...Lo,...Io].map((t,e)=>[t,e+1]));var Ct=2;var rr=t=>Math.floor(t/Ct+.25);var Fo=1e-10,ue=class{p=[];c=[];add(e,n,r=()=>!0){let o=e?.attributes.position;if(!e||!o)return;let i=e.attributes.color,s=e.attributes.fold,l=e.index?.array,a=l?e.index.count:o.count,u=o.array,p=f=>l?l[f]:f;for(let f=0;f*3+2<a;f++){if(!r(f))continue;let g=[p(f*3),p(f*3+1),p(f*3+2)];if(s){let x=s.array[g[0]];if(x>=16&&x<32||x>=48&&x<64)continue}let m=g.map(x=>[u[x*3],u[x*3+1]+n,u[x*3+2]]),y=m[1][0]-m[0][0],$=m[1][1]-m[0][1],h=m[1][2]-m[0][2],R=m[2][0]-m[0][0],_=m[2][1]-m[0][1],w=m[2][2]-m[0][2],T=$*w-h*_,S=h*R-y*w,L=y*_-$*R;if(!(T*T+S*S+L*L<Fo)&&!m.some(x=>x.some(P=>!Number.isFinite(P)))){for(let x of m)this.p.push(x[0],x[1],x[2]);for(let x of g){let P=i?rr(i.array[x*i.itemSize])*Ct:0;for(let M=0;M<3;M++)this.c.push(i?Math.min(1,Math.max(0,i.array[x*i.itemSize+M]-P)):.8)}}}}part(e,n){return this.p.length?{group:e,kind:n,positions:new Float32Array(this.p),colors:new Float32Array(this.c)}:null}};function or(t,e){let n=[],r=i=>i&&n.push(i),o=t.floors.filter(i=>!e.floors||e.floors.includes(i.floor.id)).sort((i,s)=>i.floor.elevation-s.floor.elevation);for(let i of o){let s=i.floor.elevation,l=i.floor.name,a=i.geo.furnitureTris??[],u=y=>a.some($=>y>=$.start&&y<$.end),p=new ue;p.add(i.geo.floor,s),r(p.part(l,"floors"));let f=new ue;f.add(i.geo.walls,s,y=>!u(y)),r(f.part(l,"walls"));let g=new ue;g.add(i.framesMesh?.geometry,s),g.add(i.blindsMesh?.geometry,s),r(g.part(l,"openings"));let m=new ue;if(m.add(i.glassMesh?.geometry,s),r(m.part(l,"glass")),e.furniture&&a.length){let y=new ue;y.add(i.geo.walls,s,u),r(y.part(l,"furniture"))}}if(e.roof){let i=new ue,s=new ue,l=new Set(o.map(a=>a.floor.id));for(let a of t.roofGeos??[]){if(e.floors&&!l.has(a.floor.id))continue;let u=a.floor.elevation+a.base;for(let p of[a.solid,a.cheeks,a.win?.solid,a.winRoof?.solid])p?.count&&i.add(p.geometry(),u);for(let p of[a.glass,a.win?.glass,a.winRoof?.glass])p?.count&&s.add(p.geometry(),u)}r(i.part(e.roofName,"roof")),r(s.part(e.roofName,"glass"))}return n}var ir=t=>t.reduce((e,n)=>e+n.positions.length/9,0);var Lt={walls:"Walls",floors:"Floors",openings:"Doors and windows",glass:"Glass",furniture:"Furniture",roof:"Roof"};function zo(t){let e=new Float32Array(t.length);for(let n=0;n<t.length;n+=9){let r=t[n+3]-t[n],o=t[n+4]-t[n+1],i=t[n+5]-t[n+2],s=t[n+6]-t[n],l=t[n+7]-t[n+1],a=t[n+8]-t[n+2],u=o*a-i*l,p=i*s-r*a,f=r*l-o*s,g=Math.hypot(u,p,f)||1;u/=g,p/=g,f/=g;for(let m=0;m<3;m++)e.set([u,p,f],n+m*3)}return e}function sr(t,e="Home 3D"){let n=[],r=0,o=[],i=[],s=(S,L,x)=>{n.push(S),o.push({buffer:0,byteOffset:r,byteLength:S.byteLength,target:34962}),r+=S.byteLength;let P={bufferView:o.length-1,componentType:5126,count:S.length/3,type:L};if(x){let M=[1/0,1/0,1/0],A=[-1/0,-1/0,-1/0];for(let E=0;E<S.length;E++)M[E%3]=Math.min(M[E%3],S[E]),A[E%3]=Math.max(A[E%3],S[E]);P.min=M,P.max=A}return i.push(P),i.length-1},l=[...new Set(t.map(S=>S.kind))],a=l.map(S=>({name:Lt[S],pbrMetallicRoughness:{baseColorFactor:[1,1,1,S==="glass"?.35:1],metallicFactor:0,roughnessFactor:S==="glass"?.1:.9},doubleSided:!0,...S==="glass"?{alphaMode:"BLEND"}:{}})),u=[],p=[],f=new Map;for(let S of t){let L=s(S.positions,"VEC3",!0),x=s(zo(S.positions),"VEC3",!1),P=s(S.colors,"VEC3",!1);u.push({name:`${S.group} \u2013 ${Lt[S.kind]}`,primitives:[{attributes:{POSITION:L,NORMAL:x,COLOR_0:P},material:l.indexOf(S.kind),mode:4}]}),p.push({name:Lt[S.kind],mesh:u.length-1});let M=f.get(S.group)??[];M.push(p.length-1),f.set(S.group,M)}let g=[];for(let[S,L]of f)p.push({name:S,children:L}),g.push(p.length-1);let m={asset:{version:"2.0",generator:e},scene:0,scenes:[{name:"House",nodes:g}],nodes:p,meshes:u,materials:a,accessors:i,bufferViews:o,buffers:[{byteLength:r}]},y=new TextEncoder().encode(JSON.stringify(m)),$=Math.ceil(y.length/4)*4,h=Math.ceil(r/4)*4,R=20+$+8+h,_=new Uint8Array(R),w=new DataView(_.buffer);w.setUint32(0,1179937895,!0),w.setUint32(4,2,!0),w.setUint32(8,R,!0),w.setUint32(12,$,!0),w.setUint32(16,1313821514,!0),_.set(y,20),_.fill(32,20+y.length,20+$),w.setUint32(20+$,h,!0),w.setUint32(24+$,5130562,!0);let T=28+$;for(let S of n)_.set(new Uint8Array(S.buffer,S.byteOffset,S.byteLength),T),T+=S.byteLength;return _}function ar(t,e=100,n="Home 3D"){let r=t.filter(m=>m.kind!=="glass"),o=r.reduce((m,y)=>m+y.positions.length/9,0),i=new Uint8Array(84+o*50),s=new DataView(i.buffer),l=new TextEncoder().encode(`${n} \u2013 binary STL, mm, 1:${e}`.replace(/^solid/i,"model")).subarray(0,80);i.set(l,0),s.setUint32(80,o,!0);let a=1e3/e,u=[1/0,1/0,1/0],p=[-1/0,-1/0,-1/0];for(let m of r)for(let y=0;y<m.positions.length;y+=3){let $=[m.positions[y]*a,-m.positions[y+2]*a,m.positions[y+1]*a];u=u.map((h,R)=>Math.min(h,$[R])),p=p.map((h,R)=>Math.max(h,$[R]))}let f=o?[-(u[0]+p[0])/2,-(u[1]+p[1])/2,-u[2]]:[0,0,0],g=84;for(let m of r){let y=m.positions;for(let $=0;$<y.length;$+=9){let h=[0,3,6].map(S=>[y[$+S]*a+f[0],-y[$+S+2]*a+f[1],y[$+S+1]*a+f[2]]),R=[h[1][0]-h[0][0],h[1][1]-h[0][1],h[1][2]-h[0][2]],_=[h[2][0]-h[0][0],h[2][1]-h[0][1],h[2][2]-h[0][2]],w=[R[1]*_[2]-R[2]*_[1],R[2]*_[0]-R[0]*_[2],R[0]*_[1]-R[1]*_[0]],T=Math.hypot(w[0],w[1],w[2])||1;for(let S of[...w.map(L=>L/T),...h.flat()])s.setFloat32(g,S,!0),g+=4;s.setUint16(g,0,!0),g+=2}}return i}function $e(t){return t.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"home"}function Pe(t,e,n){let r=URL.createObjectURL(new Blob([e],{type:n})),o=document.createElement("a");o.href=r,o.download=t,o.click(),setTimeout(()=>URL.revokeObjectURL(r),2e3)}function It(t,e,n,r){let o=Math.max(.1,Math.min(n,r/Math.max(1,t),r/Math.max(1,e)));return{w:Math.max(1,Math.round(t*o)),h:Math.max(1,Math.round(e*o)),ratio:o}}function Do(t){for(let e=t;e;e=e.parentElement??e.getRootNode?.()?.host??null){let n=getComputedStyle(e).backgroundColor;if(n&&n!=="transparent"&&!/rgba\([^)]*,\s*0\)$/.test(n))return n}return"#ffffff"}function Ft(t){let e=t.renderer.domElement,n=t.renderer.getContext(),r=n.getParameter(n.MAX_VIEWPORT_DIMS),o=Math.min(n.getParameter(n.MAX_RENDERBUFFER_SIZE),r[0],r[1],16384);return{w:e.clientWidth,h:e.clientHeight,max:o}}function lr(t,e,n){let r=t.renderer,o=r.domElement,{w:i,h:s,max:l}=Ft(t),a=It(i,s,e,l),u=document.createElement("canvas");u.width=a.w,u.height=a.h;let p=u.getContext("2d"),f=r.getPixelRatio();try{if(!n){p.fillStyle=Do(o.parentElement),p.fillRect(0,0,a.w,a.h);let g=o.getBoundingClientRect();for(let m of Array.from(o.parentElement?.querySelectorAll("canvas")??[])){if(m===o||m.hidden||!m.width||!m.height)continue;let y=m.getBoundingClientRect();if(!y.width||!y.height)continue;let $=a.w/g.width,h=a.h/g.height;p.drawImage(m,(y.left-g.left)*$,(y.top-g.top)*h,y.width*$,y.height*h)}}r.setPixelRatio(a.ratio),r.render(t.scene,t.camera),p.drawImage(o,0,0,a.w,a.h)}finally{r.setPixelRatio(f),t.invalidate?.()}return new Promise((g,m)=>u.toBlob(y=>y?g(y):m(new Error("png")),"image/png"))}var No=[1,2,4],Vo=[50,100,200],zt=class extends te{static properties={_floor:{state:!0},_paper:{state:!0},_orient:{state:!0},_scale:{state:!0},_furniture:{state:!0},_factor:{state:!0},_transparent:{state:!0},_modelFloor:{state:!0},_modelFurniture:{state:!0},_roof:{state:!0},_printScale:{state:!0},_msg:{state:!0},_tick:{state:!0}};options;poll;constructor(){super(),this._floor="all",this._paper="a4",this._orient="landscape",this._scale="auto",this._furniture=!0,this._factor=2,this._transparent=!1,this._modelFloor="all",this._modelFurniture=!0,this._roof=!0,this._printScale=100,this._msg=null,this._tick=0}t(e,n){return this.options.t(e,n)}connectedCallback(){super.connectedCallback();let e=this.options.floorId;e&&this.floors.some(r=>r.id===e)&&(this._floor=e);let n=!!this.options.viewer();this.poll=setInterval(()=>{let r=!!this.options.viewer();r!==n&&this._tick++,n=r},700)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.poll)}get floors(){return[...this.options.building.floors].filter(e=>e.rooms.some(n=>n.points.length>=3)).sort((e,n)=>e.elevation-n.elevation)}close=()=>this.remove();onKey=e=>{e.key==="Escape"&&(e.stopPropagation(),this.close())};num=(e,n)=>new Intl.NumberFormat(this.options.lang,{minimumFractionDigits:n,maximumFractionDigits:n}).format(e);get day(){return new Date().toISOString().slice(0,10)}memo=null;sheets(){let e=[this._floor,this._paper,this._orient,this._scale,this._furniture].join("|");return this.memo?.key!==e&&(this.memo={key:e,sheets:this.makeSheets()}),this.memo.sheets}makeSheets(){let e=this.options,n=new Intl.DateTimeFormat(e.dates??e.lang,{dateStyle:"long"}).format(new Date);return(this._floor==="all"?this.floors:this.floors.filter(o=>o.id===this._floor)).map(o=>Qn(e.building,o,{paper:this._paper,orientation:this._orient,scale:this._scale,furniture:this._furniture,home:e.home,date:n,unit:e.unit,num:this.num,scaleText:(i,s)=>this.t("export_sheet_scale",{scale:i,paper:s}),unitsText:this.t(e.unit==="imperial"?"export_sheet_feet":"export_sheet_metres")}))}planName(e){let n=this._floor==="all"?"plans":$e(this.floors.find(r=>r.id===this._floor)?.name??"plan");return`home-3d-${$e(this.options.home)}-${n}-${this.day}.${e}`}savePlan(e){try{let n=this.sheets().map(r=>r.sheet);e==="pdf"?Pe(this.planName("pdf"),nr(n),"application/pdf"):Pe(this.planName("svg"),Ot(n),"image/svg+xml")}catch(n){this.fail(n)}}fail(e){this._msg={text:this.t("export_failed",{error:String(e?.message??e)}),ok:!1}}async savePng(){let e=this.options.viewer();if(e)try{let n=await lr(e,this._factor,this._transparent);Pe(`home-3d-${$e(this.options.home)}-view-${this.day}.png`,n,"image/png"),this._msg=null}catch(n){this.fail(n)}}saveModel(e){let n=this.options.viewer();if(n)try{let r=or(n,{floors:this._modelFloor==="all"?null:[this._modelFloor],furniture:this._modelFurniture,roof:this._roof,roofName:this.t("export_roof")}),o=ir(r.filter(l=>e==="glb"||l.kind!=="glass"));if(!o){this._msg={text:this.t("export_model_empty"),ok:!1};return}let i=this._modelFloor==="all"?"house":$e(this.floors.find(l=>l.id===this._modelFloor)?.name??"floor"),s=`home-3d-${$e(this.options.home)}-${i}-${this.day}`;e==="glb"?Pe(`${s}.glb`,sr(r),"model/gltf-binary"):Pe(`${s}-1-${this._printScale}.stl`,ar(r,this._printScale,this.options.home),"model/stl"),this._msg={text:this.t("export_model_done",{n:new Intl.NumberFormat(this.options.lang).format(o)}),ok:!0}}catch(r){this.fail(r)}}seg(e,n,r,o){return z`<div class="ex-field">
      <span class="ex-label">${e}</span>
      <div class="fp3d-seg" role="group" aria-label=${e}>
        ${r.map(([i,s])=>z`<button type="button" aria-pressed=${String(i===n)} @click=${()=>o(i)}>${s}</button>`)}
      </div>
    </div>`}floorSelect(e,n){return z`<label class="fp3d-field ex-select"
      >${this.t("export_floor")}
      <select @change=${r=>n(r.target.value)}>
        <option value="all" ?selected=${e==="all"}>${this.t("export_all_floors")}</option>
        ${this.floors.map(r=>z`<option value=${r.id} ?selected=${e===r.id}>${r.name}</option>`)}
      </select></label
    >`}check(e,n,r){return z`<label class="ex-check"><input type="checkbox" .checked=${n} @change=${o=>r(o.target.checked)} /> ${e}</label>`}render(){this._tick;let e=this.floors.length?this.sheets():[],n=e[0],r=this._paper.toUpperCase(),o=n?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(Ot([n.sheet]))}`:null,i=e.filter(a=>!a.fits),s=this.options.viewer(),l="";if(s)try{let a=Ft(s),u=It(a.w,a.h,this._factor,a.max);l=`${u.w} \xD7 ${u.h} px`}catch{l=""}return z`<div class="ex-backdrop" @click=${a=>$n(a)&&this.close()} @keydown=${this.onKey}>
      <div class="ex" role="dialog" aria-modal="true" aria-label=${this.t("export_title")} ${dn()} ${on("export",this.close)}>
        <header class="ex-head">
          <h2>${this.t("export_title")}</h2>
          <button class="fp3d-btn ex-close" @click=${this.close}>${this.t("export_close")}</button>
        </header>
        ${this._msg?z`<p class="ex-msg ${this._msg.ok?"ok":"bad"}" role="status">${this._msg.text}</p>`:O}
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
            ${n?z`<p class="fp3d-sub ${i.length?"ex-warn":""}" role="status">
                  ${i.length?this.t("export_too_big",{scale:`1:${i[0].scale}`,paper:r}):this.t("export_fits",{scale:`1:${n.scale}`,paper:r})}
                </p>`:z`<p class="fp3d-sub">${this.t("export_no_rooms")}</p>`}
            ${o?z`<img class="ex-preview ${this._orient}" src=${o} alt=${this.t("export_preview")} />`:O}
            <div class="fp3d-actions">
              <button class="fp3d-btn fp3d-primary" ?disabled=${!n} @click=${()=>this.savePlan("pdf")}>${this.t("export_pdf")}</button>
              <button class="fp3d-btn" ?disabled=${!n} @click=${()=>this.savePlan("svg")}>${this.t("export_svg")}</button>
            </div>
          </section>
          <div class="ex-side">
            <section class="ex-card">
              <h3>${this.t("export_png")}</h3>
              <p class="fp3d-sub">${this.t("export_png_hint")}</p>
              ${s?z`<div class="ex-row">
                      ${this.seg(this.t("export_png_size"),this._factor,No.map(a=>[a,`${a}\xD7`]),a=>this._factor=a)}
                      ${this.check(this.t("export_png_transparent"),this._transparent,a=>this._transparent=a)}
                    </div>
                    ${l?z`<p class="fp3d-sub">${l}</p>`:O}
                    <div class="fp3d-actions"><button class="fp3d-btn fp3d-primary" @click=${()=>this.savePng()}>${this.t("export_png_download")}</button></div>`:this.needs3d()}
            </section>
            <section class="ex-card">
              <h3>${this.t("export_model")}</h3>
              <p class="fp3d-sub">${this.t("export_model_hint")}</p>
              ${s?z`<div class="ex-row">${this.floorSelect(this._modelFloor,a=>this._modelFloor=a)}</div>
                    <div class="ex-row">
                      ${this.check(this.t("export_furniture"),this._modelFurniture,a=>this._modelFurniture=a)}
                      ${this.check(this.t("export_roof"),this._roof,a=>this._roof=a)}
                    </div>
                    <div class="ex-row">
                      ${this.seg(this.t("export_stl_scale"),this._printScale,Vo.map(a=>[a,`1:${a}`]),a=>this._printScale=a)}
                    </div>
                    <div class="fp3d-actions">
                      <button class="fp3d-btn fp3d-primary" @click=${()=>this.saveModel("glb")}>${this.t("export_glb")}</button>
                      <button class="fp3d-btn" @click=${()=>this.saveModel("stl")}>${this.t("export_stl")}</button>
                    </div>`:this.needs3d()}
            </section>
          </div>
        </div>
      </div>
    </div>`}needs3d(){let e=this.options.showViewer;return e?z`<p class="fp3d-sub">${this.t("export_needs_3d")}</p>
      <div class="fp3d-actions"><button class="fp3d-btn" @click=${()=>e()}>${this.t("export_show_3d")}</button></div>`:z`<p class="fp3d-sub">${this.t("export_needs_editor")}</p>`}static styles=[et,tt,j`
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
    `]};Je("h3d-export-dialog",zt);function Uo(t){document.querySelector("h3d-export-dialog")?.remove();let e=document.createElement("h3d-export-dialog");e.options=t,St(e,t.from),document.body.append(e)}export{Uo as openExportDialog};
