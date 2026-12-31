import{d as k}from"./home-3d-editor-chunk-F2OEA74P.js";import{b as E}from"./home-3d-editor-chunk-E2OWXYZL.js";import{a as w}from"./home-3d-editor-chunk-TAAEQO2A.js";import{a as _}from"./home-3d-editor-chunk-FZLN5OB2.js";import{lb as $}from"./home-3d-editor-chunk-RXP4RK4V.js";import{b as M,c as d,d as s,f as c,i as v}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var b=new WeakMap,x=10,u=4,B=60,H=78;function L(t,e,n,a=0,i=0){if(t.x1<0||t.y1<0||t.x0>e.w||t.y0>e.h)return null;let l=Math.max(u,Math.min((t.x0+t.x1)/2-n.w/2,e.w-i-n.w-u)),r=t.y0-x-n.h,o=r<u||r<a&&t.y1+x+n.h<=e.h-u,p=o?Math.min(Math.max(t.y1+x,a),e.h-n.h-u):r;return{x:Math.round(l),y:Math.round(Math.max(u,p)),below:o}}function z(t,e){let n=e?44:32;return{w:t*n+(t+1)*2+10+10,h:n+10}}function F(t,e,n){return n?t==="ArrowRight"?(e+1)%n:t==="ArrowLeft"?(e-1+n)%n:t==="Home"?0:t==="End"?n-1:-1:-1}var A={rotate_left:s`<path d="M4 9a8 8 0 1 1 1.5 7"/><path d="M4 4v5h5"/>`,rotate:s`<path d="M20 9a8 8 0 1 0-1.5 7"/><path d="M20 4v5h-5"/>`,duplicate:s`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>`,lock:s`<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,unlock:s`<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>`,delete:s`<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>`,move:s`<path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>`,replace:s`<path d="M4 8h15M15 4l4 4-4 4"/><path d="M20 16H5M9 12l-4 4 4 4"/>`,colour:s`<rect x="4" y="3" width="13" height="6" rx="1.5"/><path d="M17 6h3v5h-8v3"/><rect x="10" y="14" width="4" height="7" rx="1"/>`,more:s`<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>`},S=t=>s`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${A[t]}</svg>`;function I(t){return[...t?[]:["rotate_left"],"rotate","duplicate","lock","delete"]}function P(t){let e=t.furnitureItem;if(!e)return null;let n=t._view.scale,a=e.rotation*Math.PI/180,i=e.d/2+Math.max(.3,26/n)+16/n,l=e.d/2+26/n,r=[...$(e),[e.x-Math.sin(a)*i,e.z+Math.cos(a)*i],[e.x+Math.sin(a)*l,e.z-Math.cos(a)*l]].map(o=>t.toScreen([o[0],o[1]]));return{x0:Math.min(...r.map(o=>o[0])),y0:Math.min(...r.map(o=>o[1])),x1:Math.max(...r.map(o=>o[0])),y1:Math.max(...r.map(o=>o[1]))}}function K(t){if(t.planHidden())return c;let e=t.furnitureItem,n=t.narrow||t._phone,a=E(),i=I(n),l=t.itemActions("furniture",e.id),r=i.map(h=>l.find(f=>f.key===h)).filter(h=>!!h),o=z(r.length+1,a),p=P(t),R=t._sheeted&&!t._phone&&t._sheet!=="closed"?{w:t._size.w,h:t._size.h-H}:t._size,m=p?L(p,R,o,a?t._sheeted?146:72:0,B):null;if(!m)return c;let T=h=>{let f=h.currentTarget.getBoundingClientRect(),y=t.renderRoot.querySelector("svg.fp3d-plan")?.getBoundingClientRect();b.set(t,r.length),t._ctx={x:f.left-(y?.left??0),y:f.bottom-(y?.top??0)+4,kind:"furniture",id:e.id,bar:!0},t.updateComplete.then(()=>t.renderRoot.querySelector(".fp3d-ctx button:not(:disabled)")?.focus())};return V(t,r,{label:t.t("bar_label",{name:e.name||_(t.hass,e.type)}),touch:a,more:T,below:m.below,style:`transform:translate(${m.x}px,${m.y}px)`})}function V(t,e,n){let a=e.length+(n.more?1:0),i=Math.min(b.get(t)??0,a-1),l=d`<span class="fp3d-itembar-sep" aria-hidden="true"></span>`;return d`<div
    class="fp3d-itembar ${n.touch?"fp3d-itembar-touch":""} ${n.below?"fp3d-itembar-below":""}"
    role="toolbar"
    aria-label=${n.label}
    style=${n.style??c}
    @pointerdown=${r=>r.stopPropagation()}
    @contextmenu=${r=>r.preventDefault()}
    @keydown=${r=>C(t,r,n.escape)}
  >
    ${e.map((r,o)=>d`${r.key==="duplicate"&&o?l:c}<button
          class="fp3d-itembar-btn ${r.danger?"fp3d-itembar-danger":""} ${r.wide?"fp3d-itembar-wide":""}"
          data-act=${r.key}
          tabindex=${o===i?0:-1}
          aria-label=${r.label}
          title=${r.title??r.label}
          aria-pressed=${r.pressed??c}
          ?disabled=${r.disabled}
          @focus=${()=>b.set(t,o)}
          @click=${()=>r.run()}
        >
          ${S(r.key==="lock"&&r.pressed?"lock":r.key==="lock"?"unlock":r.key)}${r.wide?r.label:c}
        </button>`)}${n.more?d`${l}<button
          class="fp3d-itembar-btn"
          tabindex=${i===e.length?0:-1}
          aria-label=${t.t("bar_more")}
          title=${t.t("bar_more")}
          aria-haspopup="menu"
          @focus=${()=>b.set(t,e.length)}
          @click=${n.more}
        >
          ${S("more")}
        </button>`:c}
  </div>`}function C(t,e,n){let a=e.currentTarget,i=[...a.querySelectorAll("button")],l=i.indexOf(a.getRootNode().activeElement),r=F(e.key,l,i.length);if(r>=0){e.preventDefault(),e.stopPropagation(),b.set(t,r),i[r]?.focus();return}if(e.key==="Escape"||e.key==="Tab"){if(e.preventDefault(),e.stopPropagation(),e.key==="Escape"&&n?.())return;let o=t.renderRoot.activeElement;o instanceof HTMLElement&&o.blur();let p=e.key==="Tab"&&!e.shiftKey?k(t.tabItems(),t._furnitureId,1):null;p&&t.selectFromList(p)}}var O=M`
  .fp3d-itembar {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border: 1px solid var(--fp3d-line);
    border-radius: 12px;
    background: var(--fp3d-panel, #111a2e);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    pointer-events: none;
    will-change: transform;
  }
  .fp3d-itembar-btn {
    pointer-events: auto;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--fp3d-text);
    cursor: pointer;
    touch-action: manipulation;
  }
  .fp3d-itembar-touch .fp3d-itembar-btn {
    width: 44px;
    height: 44px;
  }
  .fp3d-itembar .fp3d-itembar-wide {
    display: flex;
    align-items: center;
    gap: 8px;
    width: auto;
    padding: 0 12px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }
  .fp3d-itembar-btn:hover:not(:disabled) {
    background: color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
  }
  .fp3d-itembar-btn:focus-visible {
    outline: 2px solid var(--fp3d-accent);
    outline-offset: 1px;
  }
  .fp3d-itembar-btn[aria-pressed="true"] {
    color: var(--fp3d-accent);
  }
  .fp3d-itembar-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .fp3d-itembar-danger {
    color: var(--fp3d-danger, #ff6b7a);
  }
  .fp3d-itembar-sep {
    width: 1px;
    height: 20px;
    margin: 0 2px;
    background: var(--fp3d-line);
  }
`,g=class extends v{static properties={host:{attribute:!1},stamp:{attribute:!1}};createRenderRoot(){return this}render(){return this.host?d`<style>${O}</style>${K(this.host)}`:c}};w("h3d-item-bar",g);export{L as a,z as b,F as c,S as d,I as e,V as f,O as g,g as h};
