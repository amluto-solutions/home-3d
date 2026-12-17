import{a as c}from"./home-3d-editor-chunk-TAAEQO2A.js";import{b as h,c as u,f as p,h as f}from"./home-3d-editor-chunk-GGWVF3HT.js";var r=n=>n?{home_id:n}:{};function g(n,t){return n.callWS({type:"home_3d/agent/get",...r(t)})}function m(n,t,e){return n.callWS({type:"home_3d/agent/clear",revision:t,...r(e)})}function b(n,t,e){return n.connection.subscribeMessage(()=>t(),{type:"home_3d/agent/subscribe",...r(e)})}var o=class extends f{static properties={hass:{attribute:!1},home:{attribute:!1},t:{attribute:!1},ask:{attribute:!1},quiet:{type:Boolean},_state:{state:!0}};watching=null;constructor(){super(),this.hass=void 0,this.home=null,this.t=t=>t,this.ask=async()=>!1,this.quiet=!1,this._state=null}static styles=h`
    div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      padding: 6px 8px 6px 14px;
      border: 1px solid var(--fp3d-line);
      border-radius: 12px;
      background: var(--fp3d-chrome-solid);
      box-shadow: var(--fp3d-shadow);
      font: 14px/1.35 var(--fp3d-font);
      color: var(--fp3d-text);
    }
    span {
      margin-inline-end: 6px;
    }
    @media (max-width: 600px) {
      span {
        flex: 1 0 100%;
      }
    }
    button {
      min-height: 36px;
      padding: 4px 12px;
      border: 1px solid var(--fp3d-line);
      border-radius: 9px;
      background: none;
      color: var(--fp3d-text);
      font: inherit;
      cursor: pointer;
    }
    button:hover {
      background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
    }
    button:focus-visible {
      outline: 2px solid var(--fp3d-accent);
      outline-offset: 2px;
    }
    .review {
      border-color: var(--fp3d-accent);
      font-weight: 600;
    }
  `;connectedCallback(){super.connectedCallback(),this.hasUpdated&&this.watch()}disconnectedCallback(){super.disconnectedCallback(),this.watching?.end()}willUpdate(){this.hass&&(!this.watching||this.watching.home!==this.home)&&this.watch()}tell(t){this._state=t,this.dispatchEvent(new CustomEvent("agent-state",{detail:t}))}watch(){this.watching?.end();let{hass:t,home:e}=this;if(!t)return;let i=!1,s=null;this.watching={home:e,end:()=>{i=!0,this.watching=null,s?.().catch(()=>{})}};let d=0,l=()=>{let a=++d;g(t,e).then(v=>{!i&&a===d&&this.tell(v)},()=>{})};l(),b(t,l,e).then(a=>{i?a().catch(()=>{}):s=a},()=>{})}async dismiss(){await this.ask(this.t("agent_dismiss_confirm"),this.t("agent_dismiss"))&&await this.clear()}async clear(t=this._state?.draft?.revision){let{hass:e,home:i,_state:s}=this;if(!(!e||!s?.draft||t===void 0)){this.tell({...s,draft:null});try{await m(e,t,i)}catch{this.watch()}}}render(){let t=this._state?.draft;return!t||this.quiet?p:u`<div role="status">
      <span>${this.t(t.submitted?"agent_line":"agent_line_working")}</span>
      <button class="review" @click=${()=>this.dispatchEvent(new CustomEvent("agent-review"))}>${this.t("agent_review")}</button>
      <button @click=${()=>{this.dismiss()}}>${this.t("agent_dismiss")}</button>
    </div>`}};c("fp3d-agent-line",o);export{o as AgentLine};
