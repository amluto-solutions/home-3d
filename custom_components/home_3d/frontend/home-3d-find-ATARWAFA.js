import"./home-3d-chunk-LSOU2RKT.js";import"./home-3d-chunk-6MFD3U27.js";import"./home-3d-chunk-4AFO43OZ.js";import"./home-3d-chunk-U75EMFK7.js";import"./home-3d-chunk-5XHSEXIF.js";import"./home-3d-chunk-GXF2NSFH.js";import"./home-3d-chunk-FIFRZAHJ.js";import"./home-3d-chunk-PZENVYWH.js";import"./home-3d-chunk-3OS2UDCV.js";import"./home-3d-chunk-ROCPO6WH.js";import"./home-3d-chunk-VWSQMTSP.js";import"./home-3d-chunk-A5FOSFER.js";import"./home-3d-chunk-73VKR6H4.js";import"./home-3d-chunk-JTLUJ3TH.js";import"./home-3d-chunk-UIXY2EVT.js";import"./home-3d-chunk-GNAGQRKL.js";import"./home-3d-chunk-DKTX72HU.js";import"./home-3d-chunk-RZWTOUF5.js";import"./home-3d-chunk-MMBM5VTH.js";import"./home-3d-chunk-CON4DS52.js";import"./home-3d-chunk-5MCKOHLW.js";import"./home-3d-chunk-NCZCUJXG.js";import"./home-3d-chunk-2YTMSA43.js";import{k as i}from"./home-3d-chunk-MNVGSQDM.js";import"./home-3d-chunk-ROCIANUE.js";import"./home-3d-chunk-EQGFHXZ3.js";import"./home-3d-chunk-CBX73LVT.js";import"./home-3d-chunk-OA7RWG4W.js";import"./home-3d-chunk-AXNDTCLF.js";import"./home-3d-chunk-WDWP33T4.js";import"./home-3d-chunk-PAIGCGDT.js";import"./home-3d-chunk-SFOBGF6P.js";import{a as p}from"./home-3d-chunk-CABUS5EF.js";import{c as s}from"./home-3d-chunk-IHKNMMTP.js";import{b as n,c as a,f as d,h as l}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-EBOIPNU4.js";var o=class extends l{static properties={hass:{attribute:!1},building:{attribute:!1},plain:{attribute:!1},_q:{state:!0}};constructor(){super(),this.plain=!1,this._q=""}firstUpdated(){this.renderRoot.querySelector("input")?.focus()}close(){this.dispatchEvent(new CustomEvent("find-close",{bubbles:!0,composed:!0}))}pick(t){this.dispatchEvent(new CustomEvent("find-pick",{detail:t,bubbles:!0,composed:!0}))}render(){let t=this.hass,r=this.building;return!t||!r?d:a`<input
        type="search"
        aria-label=${i(t,"find")}
        placeholder=${i(t,"find_placeholder")}
        .value=${this._q}
        @input=${e=>this._q=e.target.value}
        @keydown=${e=>{e.key==="Escape"?this.close():this.renderRoot.querySelector("h3d-results")?.key(e)}}
      />
      <button class="close" aria-label=${i(t,"close")} @click=${()=>this.close()}>✕</button>
      <div class="list" ?hidden=${!this._q.trim()}>
        <h3d-results
          .hass=${t}
          .building=${r}
          .q=${this._q}
          .plain=${this.plain}
          @answer-room=${e=>this.pick({kind:"room",name:"",where:"",floorId:e.detail.floorId,roomId:e.detail.roomId,entity:null,icon:null,x:0,z:0,y:0})}
          @answer-item=${e=>this.pick(e.detail)}
        ></h3d-results>
      </div>`}static styles=n`${p} :host{display:flex;flex-direction:column-reverse;gap:6px;z-index:3;position:absolute;left:12px;bottom:calc(10px + var(--fp3d-bottom-inset,0px));width:min(420px,calc(100% - 24px))}input{box-sizing:border-box;width:100%;height:42px;padding:0 42px 0 14px;border:1px solid var(--fp3d-line);border-radius:14px;background:var(--fp3d-chrome);color:var(--fp3d-text);font:inherit;font-size:15px;box-shadow:var(--fp3d-shadow);backdrop-filter:blur(8px)}input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;display:none}.close{position:absolute;right:6px;bottom:6px;width:30px;height:30px;border:0;border-radius:10px;background:none;color:var(--fp3d-muted);cursor:pointer}.list{max-height:min(60vh,520px);overflow-y:auto;overscroll-behavior:contain;padding:8px;border-radius:20px;background:var(--fp3d-chrome-solid,var(--fp3d-chrome));box-shadow:var(--fp3d-shadow)}.list[hidden]{display:none}@media (pointer:coarse){input{height:44px}.close{width:44px;height:44px;right:0;bottom:0}}`};s("h3d-find",o);export{o as Fp3dFind};
