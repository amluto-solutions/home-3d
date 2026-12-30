import{a as h,b as f}from"./home-3d-settings-chunk-WL42MEPT.js";import{a as i,b as g,c as b,d as x,e as k,f as v}from"./home-3d-settings-chunk-ZZBDKJ2A.js";import{a as w,b as y}from"./home-3d-settings-chunk-RKD7GZPO.js";import{a as p}from"./home-3d-settings-chunk-2QNTJIMW.js";import{a as m}from"./home-3d-settings-chunk-JVXQV2YJ.js";import{b as d,c as o,e as a,f as n,h as c}from"./home-3d-settings-chunk-4ROFM3IR.js";var T=g(class extends b{constructor(t){if(super(t),t.type!==i.PROPERTY&&t.type!==i.ATTRIBUTE&&t.type!==i.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!x(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===a||e===n)return e;let s=t.element,r=t.name;if(t.type===i.PROPERTY){if(e===s[r])return a}else if(t.type===i.BOOLEAN_ATTRIBUTE){if(!!e===s.hasAttribute(r))return a}else if(t.type===i.ATTRIBUTE&&s.getAttribute(r)===e+"")return a;return k(t),e}});var E="fp3d-ask-dialog";function R(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;return t}function q(t=typeof document>"u"?null:document.activeElement){let e=null;for(let s=t;s;s=s.shadowRoot?.activeElement??null)s.hasAttribute("contrast")?e="contrast":s.hasAttribute("light")&&(e="light");return e}function $(t){for(let e=t??null;e;e=e.parentElement??e.getRootNode?.()?.host??null){if(e.hasAttribute?.("contrast"))return"contrast";if(e.hasAttribute?.("light"))return"light"}return null}function L(t,e){let s=$(e)??q();t.toggleAttribute("light",s==="light"),t.toggleAttribute("contrast",s==="contrast"),p(t)}function H(){let t=document.fullscreenElement;for(;t?.shadowRoot?.fullscreenElement;)t=t.shadowRoot.fullscreenElement;return t??document.body}var u=class extends c{queue=new h;typed="";wrong=!1;wrongTimer;pauseTimer;shown=null;returnFocus=null;constructor(){super(),this.queue.onChange=()=>this.requestUpdate()}ask(e){return this.queue.ask(e)}showWrong(e=!1){this.wrong=!0,clearTimeout(this.wrongTimer),e||(this.wrongTimer=setTimeout(()=>{this.wrong=!1,this.requestUpdate()},5e3)),this.requestUpdate()}answer(e){let s=this.queue.current;if(s){if(e&&s.matches&&!s.matches(this.typed)){this.showWrong();return}this.queue.answer(e||s.cancel===void 0,s.input!==void 0?this.typed:"")}}key(e){e.stopPropagation(),e.key==="Escape"?(e.preventDefault(),this.answer(!1)):e.key==="Enter"&&e.target.tagName==="INPUT"?(e.preventDefault(),this.answer(!0)):v(e,e.currentTarget)}willUpdate(){let e=this.queue.current;e!==this.shown&&(e&&!this.shown&&(this.returnFocus=R(),L(this)),this.typed=e?.input??"",this.wrong=!1,clearTimeout(this.wrongTimer),clearTimeout(this.pauseTimer),this.toggleAttribute("open",!!e))}backRelease=null;updated(){let e=this.queue.current,s=globalThis.__home3dNavOpen;if(e&&!this.backRelease&&s)this.backRelease=s(()=>(this.backRelease=null,this.answer(!1)),"ask:question");else if(!e&&this.backRelease){let A=this.backRelease;this.backRelease=null,A()}if(e===this.shown)return;if(this.shown=e,!e){this.returnFocus?.focus?.(),this.returnFocus=null;return}let r=this.renderRoot.querySelector("input");r?(r.focus(),r.select()):this.renderRoot.querySelector(e.danger&&e.cancel!==void 0?".ask-cancel":".ask-ok")?.focus()}render(){let e=this.queue.current;return e?o`<div class="backdrop" @click=${()=>this.answer(!1)}></div>
      <div class="box ${e.detail!==void 0?"wide":""}" role=${e.cancel===void 0?"dialog":"alertdialog"} aria-modal="true" aria-describedby="ask-text" @keydown=${s=>this.key(s)}>
        <p id="ask-text" class="text">${e.text}</p>
        ${e.detail!==void 0?o`<textarea class="detail" readonly rows="14" spellcheck="false" aria-labelledby="ask-text" .value=${e.detail}></textarea>`:n}
        ${e.input!==void 0?o`<label class="fp3d-field"><input type="text" aria-labelledby="ask-text" .value=${T(this.typed)} @input=${s=>{this.typed=s.target.value,e.matches&&((e.matches(this.typed)||!this.typed.trim())&&(this.wrong=!1),clearTimeout(this.pauseTimer),this.typed.trim()&&!e.matches(this.typed)&&(this.pauseTimer=setTimeout(()=>this.showWrong(!0),900)),this.requestUpdate())}} @blur=${()=>e.matches&&this.typed.trim()&&!e.matches(this.typed)&&this.showWrong()} aria-invalid=${this.wrong?"true":"false"} aria-describedby=${this.wrong?"ask-error":"ask-text"} /></label>
            ${this.wrong&&e.mismatch?o`<p id="ask-error" class="ask-error" role="alert">${e.mismatch}</p>`:n}`:n}
        <div class="buttons">
          ${e.cancel!==void 0?o`<button class="fp3d-btn ask-cancel" @click=${()=>this.answer(!1)}>${e.cancel}</button>`:n}
          <button class="fp3d-btn ask-ok ${e.danger?"ask-danger":"fp3d-primary"}" aria-disabled=${e.matches&&!e.matches(this.typed)?"true":"false"} @click=${()=>this.answer(!0)}>${e.ok}</button>
        </div>
      </div>`:n}static styles=[w,y,d`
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
    `]};m(E,u);var l=null;f(()=>typeof document>"u"?null:{ask(t){l??=document.createElement(E);let e=H();return l.parentNode!==e&&!l.queue?.current&&e.appendChild(l),l.ask(t)}});
