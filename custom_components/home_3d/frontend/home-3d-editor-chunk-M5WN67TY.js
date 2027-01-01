import{b as t}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var r=["furniture","style","language"],i="packs.home3d.amluto.com",n=e=>`https://packs.home3d.amluto.com/${e==="style"?"styles":e==="language"?"languages":"packs"}`,a=(e,o)=>`https://packs.home3d.amluto.com/items/${encodeURIComponent(e)}/${encodeURIComponent(o)}`,p=e=>`https://packs.home3d.amluto.com/items?q=${encodeURIComponent(e)}`,s="https://github.com/amluto-solutions/home-3d/discussions/new?category=ideas";var d=e=>e.kind??"furniture";var f=t`
  :host {
    display: block;
    font-size: 1rem;
    line-height: 1.35;
    --soft: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
    --hover: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
  }
  button {
    font: inherit;
    color: inherit;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  svg {
    flex: none;
    display: block;
  }
  h3 {
    margin: 0 0 8px 6px;
    font: 600 0.9375rem var(--fp3d-font);
    color: var(--fp3d-muted);
  }
  h3:focus:not(:focus-visible) {
    outline: none;
  }
  p {
    margin: 0;
  }
  .list {
    display: grid;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--fp3d-line);
    border-radius: 20px;
    background: var(--fp3d-chrome-solid);
    container-type: inline-size;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 56px;
    padding: 6px 12px;
    box-sizing: border-box;
    border: 0;
    border-radius: 16px;
    background: none;
    font-size: 1.0625rem;
    font-weight: 500;
    line-height: 1.25;
    text-align: start;
  }
  button.row,
  .split > .row {
    cursor: pointer;
  }
  .row > .name {
    flex: 1 1 0;
    min-width: 40%;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .row small {
    display: block;
    font-size: 0.9375rem;
    font-weight: 400;
    color: var(--fp3d-muted);
  }
  .row > small {
    flex: 0 1 auto;
    max-width: 60%;
    text-align: end;
  }
  .row > small.go {
    color: var(--fp3d-accent);
    font-weight: 600;
  }
  .row > small.bad {
    color: var(--fp3d-danger);
  }
  .row > .end {
    color: var(--fp3d-muted);
  }
  /* very large text: the state goes below the name, so that neither is cut into single letters */
  @container (max-width: 15rem) {
    .row {
      flex-wrap: wrap;
      row-gap: 0;
    }
    .row > small {
      order: 1;
      flex: 1 0 100%;
      max-width: none;
      box-sizing: border-box;
      padding-inline-start: 48px;
      text-align: start;
    }
    .waits .split {
      flex-wrap: wrap;
    }
    .waits .split > * {
      flex: 1 0 100%;
    }
  }
  :host(:dir(rtl)) .row > .end {
    scale: -1 1;
  }
  /* the picture at the start of a row: a line icon, the colours of a style, the code of a language, an item of the pack */
  .pic {
    flex: none;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    color: var(--fp3d-accent);
    font-size: min(1.375rem, 32px);
  }
  .pic img {
    width: 40px;
    height: 40px;
    margin: -2px;
    object-fit: contain;
  }
  .pic .sw {
    width: 36px;
    height: 36px;
    box-sizing: border-box;
    border-radius: 10px;
  }
  .pic.code {
    border-radius: 10px;
    background: var(--soft);
    font-size: 0.8125rem;
    font-weight: 700;
    text-transform: uppercase;
  }
  .fold.open {
    /* round without a scroller of its own: the heading still sticks to the page */
    overflow: clip;
    border-radius: 16px;
    background: var(--soft);
  }
  /* the name of an open part stays in sight with its ✕, however long the part is */
  .fold.open > .row,
  .fold.open > .split {
    position: sticky;
    top: 0;
    z-index: 1;
    background: color-mix(in srgb, var(--fp3d-text) 8%, var(--fp3d-chrome-solid));
    /* full width, so what goes under it is gone at once, and a line says that there is more (#827) */
    border-radius: 0;
    box-shadow: 0 1px 0 var(--fp3d-line);
  }
  .fold.open > .row > .end,
  .fold.open > .split > .row > .end {
    box-sizing: content-box;
    margin: -10px -8px;
    padding: 9px;
    border-radius: 50%;
    background: var(--hover);
    color: var(--fp3d-text);
  }
  .in {
    display: grid;
    gap: 12px;
    padding: 6px 12px 14px;
  }
  .in > .rows {
    display: grid;
    margin: 0 -12px;
  }
  .in > .row {
    margin: 0 -12px;
    width: auto;
  }
  .in h4 {
    margin: 4px 0 -4px;
    font: 600 0.9375rem var(--fp3d-font);
    color: var(--fp3d-muted);
  }
  /* a search hit in an open part lands below that part's name */
  .fold .fold {
    scroll-margin-top: 4.5rem;
  }
  .fold .fold.open > .row,
  .fold .fold.open > .split {
    position: static;
    background: none;
    box-shadow: none;
  }
  .split {
    display: flex;
    align-items: center;
    border-radius: 16px;
  }
  .split > .row {
    flex: 1;
    min-width: 0;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .fp3d-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 48px;
    padding: 6px 18px;
    box-sizing: border-box;
    border: 0;
    border-radius: 15px;
    background: var(--soft);
    font-weight: 600;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  :host([contrast]) .fp3d-btn:not(.fp3d-primary) {
    box-shadow: inset 0 0 0 1px var(--fp3d-line);
  }
  .fp3d-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .sub,
  .fp3d-sub {
    font-size: 0.9375rem;
    color: var(--fp3d-muted);
    overflow-wrap: anywhere;
  }
  .in a {
    color: var(--fp3d-accent);
  }
  .facts {
    display: grid;
    gap: 4px;
    padding-inline-start: 2px;
  }
  .notice {
    color: var(--fp3d-accent);
  }
  .error {
    color: var(--fp3d-danger);
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
    gap: 10px;
    font-size: 0.9375rem;
  }
  .swatches > span {
    display: grid;
    align-content: start;
    gap: 4px;
  }
  .swatches .sw {
    height: 52px;
    margin-bottom: 4px;
    border-radius: 12px;
  }
  .knob {
    position: relative;
    flex: none;
    width: 46px;
    height: 28px;
    border-radius: 14px;
    background: var(--fp3d-switch-off);
    box-shadow: inset 0 0 0 1px var(--fp3d-line);
    transition: background 0.15s;
  }
  .knob::after {
    content: "";
    position: absolute;
    top: 4px;
    inset-inline-start: 4px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #fff;
    transition: inset-inline-start 0.15s;
  }
  [aria-checked="true"] > .knob {
    background: var(--fp3d-primary);
  }
  [aria-checked="true"] > .knob::after {
    inset-inline-start: 22px;
    background: var(--fp3d-primary-text);
  }
  .switch {
    flex: none;
    display: grid;
    place-items: center;
    width: 70px;
    min-height: 56px;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: none;
    cursor: pointer;
  }
  [role="switch"]:disabled {
    opacity: 0.45;
    cursor: default;
  }
  /* what a pet is: its words at the left, the field at the right, all of them alike (#827) */
  .fields {
    display: grid;
    gap: 6px;
    container-type: inline-size;
  }
  .fields > .fp3d-field {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 12px;
    font-size: 1rem;
    color: var(--fp3d-text);
  }
  .fields > .fp3d-field > span {
    flex: 1 1 6.5rem;
  }
  .fields > .fp3d-field > :is(input, select) {
    flex: 1.7 1 11rem;
    width: 0;
    text-overflow: ellipsis;
  }
  .fp3d-field {
    font-size: 0.875rem;
  }
  .fp3d-field :is(input, select),
  select,
  input[type="url"] {
    width: 100%;
    min-width: 0;
    min-height: 48px;
    padding: 6px 12px;
    box-sizing: border-box;
    border: 1px solid var(--fp3d-line);
    border-radius: 14px;
    background: var(--fp3d-chrome-solid);
    color: var(--fp3d-text);
    font: inherit;
    font-size: 1rem;
  }
  .pick {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  .pick > span {
    flex: 1 1 8rem;
  }
  .pick > select {
    flex: 1 1 12rem;
    width: auto;
  }
  @media (hover: hover) {
    button.row:hover,
    .switch:hover,
    .fp3d-btn:not(.fp3d-primary):hover {
      background: var(--hover);
    }
    .fold.open > .row:hover {
      background: color-mix(in srgb, var(--fp3d-text) 12%, var(--fp3d-chrome-solid));
    }
  }
  .row:focus-visible,
  .switch:focus-visible {
    outline: 2px solid var(--fp3d-accent);
    outline-offset: -2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .knob,
    .knob::after {
      transition: none;
    }
  }
`;export{r as a,i as b,n as c,a as d,p as e,s as f,d as g,f as h};
