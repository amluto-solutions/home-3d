import{c as v,d as b}from"./home-3d-chunk-Y7BGCJCC.js";import"./home-3d-chunk-PAIGCGDT.js";import"./home-3d-chunk-KEZ5JD6Y.js";import"./home-3d-chunk-CABUS5EF.js";import{c as g}from"./home-3d-chunk-IOMEUOWI.js";import{b as m,c as a,f as d,h as y}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-TFI2UC6U.js";function c(i,e,n){let t=[...i];if(e<0||e>=t.length)return t;let[r]=t.splice(e,1);return t.splice(Math.max(0,Math.min(n,t.length)),0,r),t}function p(i){let e={};return i.pinned?.length&&(e.pinned=i.pinned.slice(0,100)),i.order?.length&&(e.order=i.order.slice(0,2e3)),i.groups?.length&&(e.groups=i.groups),Object.keys(e).length?e:null}function x(i,e,n,t){let r=e.groups.flatMap(l=>l.group===n?t:l.ids),o=new Set(r),s=[...r,...(i?.order??[]).filter(l=>!o.has(l)&&!e.pinned.includes(l))];return p({...i,order:s})}function _(i,e,n){let t=n.filter(r=>!e.includes(r));return p({...i,groups:[...e,...t]})}function w(i,e){let n=(i?.pinned??[]).filter(t=>!e.includes(t));return p({...i,pinned:[...e,...n]})}function P(i,e){let n=i?.pinned??[];return p({...i,pinned:n.includes(e)?n.filter(t=>t!==e):[...n,e]})}function $(i,e){let n=i??[];return n.includes(e)?n.filter(t=>t!==e):[...n,e]}function L(i,e){return n=>{for(let t of n.floors){let r=t.rooms.find(o=>o.id===i)??t.outdoor?.find(o=>o.id===i);if(r){e.hidden&&(r.hidden=e.hidden),e.layout!==void 0&&(e.layout?r.panel_layout=e.layout:delete r.panel_layout);return}}}}var O={lights:"panel_lights",covers:"panel_covers",climate:"panel_climate",media:"panel_media",switches:"panel_switches",cameras:"panel_cameras",sensors:"panel_sensors",scenes:"panel_scenes"},u=i=>a`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${i} /></svg>`,f={grip:"M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",eye:"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",eyeOff:"M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.1M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.6 9.6 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2",pin:"M12 17v5M8 3h8l-1 6 3 4H6l3-4z"},h=class extends y{static properties={hass:{attribute:!1},roomId:{attribute:!1},arranged:{attribute:!1},hiddenIds:{attribute:!1},layout:{attribute:!1},allGroups:{attribute:!1},nameOf:{attribute:!1},iconOf:{attribute:!1},t:{attribute:!1},_drag:{state:!0}};constructor(){super(),this.hiddenIds=[],this.layout=null,this._drag=null}store(e){this.dispatchEvent(new CustomEvent("plan-change",{detail:{change:L(this.roomId,e)},bubbles:!0,composed:!0,cancelable:!0}))}entries(e){let n=this.arranged;return e==="pinned"?n.pinned:e==="groups"?n.groups.map(t=>t.group):n.groups.find(t=>t.group===e)?.ids??[]}move(e,n,t){let r=this.entries(e);if(n===t||t<0||t>=r.length)return;let o=c(r,n,t);e==="pinned"?this.store({layout:w(this.layout,o)}):e==="groups"?this.store({layout:_(this.layout,o,this.allGroups)}):this.store({layout:x(this.layout,this.arranged,e,o)})}dragStart(e,n,t){if(e.button!==0)return;e.preventDefault(),e.currentTarget.setPointerCapture?.(e.pointerId);let r=[...this.renderRoot.querySelectorAll(`[data-list="${n}"]`)].map(o=>{let s=o.getBoundingClientRect();return s.top+s.height/2});this._drag={list:n,from:t,to:t,mids:r}}dragMove(e){let n=this._drag;if(!n)return;let t=n.mids.filter((r,o)=>o!==n.from&&r<e.clientY).length;t!==n.to&&(this._drag={...n,to:t})}dragEnd(){let e=this._drag;this._drag=null,e&&this.move(e.list,e.from,e.to)}key(e,n,t){let r=e.key==="ArrowUp"?t-1:e.key==="ArrowDown"?t+1:-1;e.key!=="ArrowUp"&&e.key!=="ArrowDown"||(e.preventDefault(),!(r<0||r>=this.entries(n).length)&&(this.move(n,t,r),this.renderRoot.querySelectorAll(`[data-list="${n}"]`)[r]?.querySelector(".fp3d-le-grip")?.focus()))}shown(e,n){let t=this._drag;return t&&t.list===e?c(n,t.from,t.to):n}grip(e,n,t){return a`<button
      class="fp3d-le-grip"
      title=${this.t("panel_drag")}
      aria-label="${this.t("panel_drag")}: ${t}"
      @pointerdown=${r=>this.dragStart(r,e,n)}
      @pointermove=${r=>this.dragMove(r)}
      @pointerup=${()=>this.dragEnd()}
      @pointercancel=${()=>this._drag=null}
      @keydown=${r=>this.key(r,e,n)}
    >
      ${u(f.grip)}
    </button>`}row(e,n){let t=this.nameOf(n),r=this.hiddenIds.includes(n),o=this.arranged.pinned.includes(n),s=this.iconOf(n),l=this.entries(e).indexOf(n),M=this._drag?.list===e&&this._drag.from===l;return a`<li class="fp3d-le-row ${r?"fp3d-le-hidden":""} ${M?"fp3d-le-dragged":""}" data-list=${e}>
      ${this.grip(e,l,t)}
      <span class="fp3d-le-icon">${s?u(s):d}</span>
      <span class="fp3d-le-name">${t}</span>
      <span class="fp3d-le-tools">
        <button
          class="fp3d-le-btn"
          aria-pressed=${r?"false":"true"}
          title=${this.t(r?"panel_unhide":"panel_hide")}
          aria-label="${this.t(r?"panel_unhide":"panel_hide")}: ${t}"
          @click=${()=>this.store({hidden:$(this.hiddenIds,n)})}
        >
          ${u(r?f.eyeOff:f.eye)}
        </button>
        <button
          class="fp3d-le-btn ${o?"fp3d-le-on":""}"
          aria-pressed=${o?"true":"false"}
          title=${this.t(o?"panel_unpin_top":"panel_pin_top")}
          aria-label="${this.t(o?"panel_unpin_top":"panel_pin_top")}: ${t}"
          @click=${()=>this.store({layout:P(this.layout,n)})}
        >
          ${u(f.pin)}
        </button>
      </span>
    </li>`}rows(e,n){return a`<ul class="fp3d-le-list">
      ${this.shown(e,n).map(t=>this.row(e,t))}
    </ul>`}render(){let e=this.arranged;if(!e)return d;let n=this.shown("groups",e.groups.map(t=>t.group));return a`<p class="fp3d-le-note">${this.t("panel_edit_note")}</p>
      ${e.pinned.length?a`<section class="fp3d-le-sec fp3d-le-pinned">
            <h3>${this.t("panel_pinned")}</h3>
            ${this.rows("pinned",e.pinned)}
          </section>`:d}
      ${n.map(t=>{let r=e.groups.findIndex(s=>s.group===t),o=this.t(O[t]);return a`<section class="fp3d-le-sec ${this._drag?.list==="groups"&&this._drag.from===r?"fp3d-le-dragged":""}" data-list="groups">
          <div class="fp3d-le-head">
            ${this.grip("groups",r,o)}
            <h3>${o}</h3>
          </div>
          ${this.rows(t,e.groups[r].ids)}
        </section>`})}`}static styles=[v,b,m`:host{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.fp3d-le-note{margin:4px 0 0;color:var(--fp3d-muted);font-size:0.9rem}.fp3d-le-sec{border:1px solid var(--fp3d-line);border-radius:12px;padding:4px 6px;background:var(--fp3d-chrome-solid)}.fp3d-le-pinned{border-color:color-mix(in srgb,var(--fp3d-accent,#37e0ff) 50%,var(--fp3d-line))}.fp3d-le-pinned h3{padding:6px 4px}.fp3d-le-head,.fp3d-le-row{display:flex;align-items:center;gap:6px;min-height:40px}h3{flex:1;margin:0;font-size:0.8rem;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:var(--fp3d-muted)}.fp3d-le-list{list-style:none;margin:0;padding:0}.fp3d-le-row{border-top:1px solid var(--fp3d-line)}.fp3d-le-icon{display:grid;place-items:center;width:26px;color:var(--fp3d-muted)}.fp3d-le-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp3d-le-hidden .fp3d-le-name,.fp3d-le-hidden .fp3d-le-icon{opacity:0.45;text-decoration:line-through}.fp3d-le-dragged{outline:2px dashed var(--fp3d-accent,#37e0ff);outline-offset:-2px;border-radius:8px}.fp3d-le-tools{display:inline-flex;gap:2px}.fp3d-le-btn,.fp3d-le-grip{display:grid;place-items:center;width:34px;height:34px;padding:0;border:none;border-radius:8px;background:none;color:var(--fp3d-text);cursor:pointer}.fp3d-le-btn:hover:not(:disabled),.fp3d-le-grip:hover{background:rgba(255,255,255,0.08)}.fp3d-le-btn:disabled{opacity:0.3;cursor:default}.fp3d-le-on{color:var(--fp3d-accent,#37e0ff)}.fp3d-le-grip{touch-action:none;cursor:grab;color:var(--fp3d-muted)}button:focus-visible{outline:2px solid var(--fp3d-accent);outline-offset:2px}@media (pointer:coarse){.fp3d-le-btn,.fp3d-le-grip{width:44px;height:44px}}`]};g("fp3d-room-list-edit",h);export{h as Fp3dRoomListEdit};
