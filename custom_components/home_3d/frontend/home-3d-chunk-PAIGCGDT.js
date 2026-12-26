import{b as o,c as n,f as r}from"./home-3d-chunk-OMYN6QOW.js";var d="#48cdeb";function l(e,t){return(e??"").trim().toLowerCase()===(t??"").trim().toLowerCase()}function i(e,t){return!!e&&!l(e,t)}function f(e){return i(e.value,e.fallback)?n`<button
    type="button"
    class="fp3d-colour-reset"
    title=${e.label}
    aria-label=${e.label}
    ?disabled=${e.disabled}
    @click=${t=>{t.preventDefault(),t.stopPropagation(),e.onReset()}}
  >
    ↺
  </button>`:r}var p=o`.fp3d-colour-reset{flex:none;border:none;background:none;color:var(--fp3d-muted,#8aa0b8);cursor:pointer;font:inherit;font-size:15px;line-height:1;padding:4px 5px;border-radius:6px}.fp3d-colour-reset:hover:not(:disabled),.fp3d-colour-reset:focus-visible{color:var(--fp3d-accent,#37e0ff)}.fp3d-colour-reset:disabled{opacity:0.4;cursor:default}`;export{d as a,f as b,p as c};
