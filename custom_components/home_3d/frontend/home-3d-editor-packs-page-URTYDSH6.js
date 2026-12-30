import{a}from"./home-3d-editor-chunk-JGF5OCXP.js";import{a as b}from"./home-3d-editor-chunk-WRRJY3C7.js";import{b as u}from"./home-3d-editor-chunk-ST6I2KKU.js";import{a as m}from"./home-3d-editor-chunk-QSVBB2BX.js";import"./home-3d-editor-chunk-QG24GN6J.js";import"./home-3d-editor-chunk-2JATPXE7.js";import{i as p,j as c}from"./home-3d-editor-chunk-BMZA2PYD.js";import{a as r}from"./home-3d-editor-chunk-TAAEQO2A.js";import"./home-3d-editor-chunk-TX7BMDPN.js";import"./home-3d-editor-chunk-47SWZPB3.js";import{i as h}from"./home-3d-editor-chunk-HE2BFTRS.js";import"./home-3d-editor-chunk-SSQVEAZZ.js";import{b as n,c as d,i as l}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var k=async(s,e)=>(await b()).itemPicture(s,e),o=class extends l{static properties={hass:{attribute:!1},packs:{attribute:!1},ask:{attribute:!1},_inside:{state:!0}};constructor(){super(),this.ask=null,this._inside=!1}close=()=>{this.dispatchEvent(new CustomEvent("packs-close",{bubbles:!0,composed:!0}))};back=()=>{this.renderRoot.querySelector("fp3d-pack-browser")?.goBack()||this.close()};onKey=e=>{e.stopPropagation(),e.key==="Escape"&&(e.preventDefault(),this.back())};render(){let e=i=>h(this.hass,i),t=this.ask??{};return d`<div class="veil" @click=${i=>m(i)&&this.close()} @keydown=${this.onKey}>
      <div class="page ${this._inside?"inside":""}" role="dialog" aria-modal="true" aria-labelledby="packs-title" tabindex="-1" ${u()}>
        <header>
          <button class="round back" aria-label=${e("back")} title=${e("back")} @click=${this.back}>${a("right",24)}</button>
          <h2 id="packs-title">${e("ext_more")}</h2>
          <button class="round x" aria-label=${e("close")} title=${e("close")} @click=${this.close}>${a("x",22)}</button>
        </header>
        <div class="body">
          <fp3d-pack-browser
            paged
            .hass=${this.hass}
            .packs=${this.packs}
            .picture=${k}
            .want=${t.want??null}
            .wantItems=${t.items??null}
            .wantPacks=${t.ids??null}
            .wantKind=${t.kind??null}
            @browse-inside=${i=>this._inside=i.detail}
            @browse-done=${this.close}
          ></fp3d-pack-browser>
        </div>
      </div>
    </div>`}static styles=[p,c,n`
      :host {
        position: absolute;
        inset: 0;
        z-index: 55;
        display: block;
        color: var(--fp3d-text);
      }
      .veil {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 16px;
        box-sizing: border-box;
        background: rgba(2, 6, 14, 0.55);
      }
      .page {
        display: flex;
        flex-direction: column;
        width: min(760px, 100%);
        height: min(860px, 100%);
        min-height: 0;
        box-sizing: border-box;
        overflow: hidden;
        border: 1px solid var(--fp3d-line);
        border-radius: 20px;
        background: var(--fp3d-bg);
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
        outline: none;
      }
      header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 60px;
        padding: 0 8px;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        padding-inline-start: 12px;
        font: 600 1.25rem/1.2 var(--fp3d-title-font, var(--fp3d-font));
        overflow-wrap: anywhere;
      }
      .round {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      .round svg {
        display: block;
      }
      .round:hover {
        background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
      }
      .round:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .back svg {
        scale: -1 1;
      }
      :host(:dir(rtl)) .back svg {
        scale: 1 1;
      }
      /* in a window with room around it ✕ is the way out; Back is for the way from a pack to the list */
      .page:not(.inside) .back {
        display: none;
      }
      .inside h2 {
        padding-inline-start: 4px;
      }
      .page:not(.inside) h2 {
        padding-inline-start: 14px;
      }
      .body {
        flex: 1;
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
        padding: 0 16px 24px;
      }
      @media (max-width: 700px), (max-height: 500px) {
        .veil {
          padding: 0;
        }
        .page {
          width: 100%;
          height: 100%;
          border: 0;
          border-radius: 0;
          box-shadow: none;
        }
        .page:not(.inside) .back {
          display: grid;
        }
        .page:not(.inside) h2 {
          padding-inline-start: 4px;
        }
        .body {
          padding: 0 14px calc(24px + var(--fp3d-safe-b, 0px));
        }
      }
    `]};r("fp3d-packs-page",o);export{o as PacksPage};
