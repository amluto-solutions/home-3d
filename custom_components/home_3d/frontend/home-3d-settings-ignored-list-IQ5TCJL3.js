import{d as o}from"./home-3d-settings-chunk-EU645FAW.js";import"./home-3d-settings-chunk-L7MXQH7L.js";import{a as c}from"./home-3d-settings-chunk-JVXQV2YJ.js";import{c as e,h as p}from"./home-3d-settings-chunk-4ROFM3IR.js";var i=class extends p{static properties={hass:{attribute:!1},list:{attribute:!1},disabled:{attribute:!1},none:{attribute:!1},t:{attribute:!1},put:{attribute:!1}};createRenderRoot(){return this}render(){let{hass:r,list:s,t:n}=this;return s.length?e`<style>
        .st-list {
          display: grid;
          gap: 6px;
        }
        .st-list-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 4px 4px 4px 10px;
          border: 1px solid var(--fp3d-line);
          border-radius: 8px;
          background: var(--fp3d-bg2);
          font-size: 13px;
        }
        .st-list-row span {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      </style>
      <div class="st-list">
      ${s.map(t=>{let l=`alert_short_${t.kind}`,d=n(l);return e`<div class="st-list-row">
          <span title=${t.entity}>${d===l?t.kind:d} · ${r?o(r,t.entity):t.entity}</span>
          <button class="fp3d-btn" ?disabled=${this.disabled} @click=${()=>this.put(s.filter(a=>a.kind!==t.kind||a.entity!==t.entity))}>${n("alert_restore")}</button>
        </div>`})}
    </div>`:e`<p class="st-sub">${this.none}</p>`}};c("fp3d-ignored-list",i);export{i as IgnoredList};
