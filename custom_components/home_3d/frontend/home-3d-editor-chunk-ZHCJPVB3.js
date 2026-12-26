import{c as l}from"./home-3d-editor-chunk-S2PACXSU.js";import{b as i,c as n}from"./home-3d-editor-chunk-KOZ4ZVCG.js";function f(e){let t=e.bg??(e.base==="neon"?["#0a0f1c","#141c30"]:e.base==="blueprint"?["#0b1b3a","#10285a"]:e.base==="realistic"?["#9cc7ea","#7fa76a"]:["#eef1f5","#d8dde6"]),r=e.natural&&e.dim?1-e.dim*.6:1,a=c=>`#${[1,3,5].map(s=>Math.round(parseInt(c.slice(s,s+2),16)*r).toString(16).padStart(2,"0")).join("")}`;return e.palette?{bg:t,chips:[e.palette.light,e.palette.dark,e.palette.line]}:e.natural?{bg:t,chips:[a("#e9e2d6"),a("#c9a37a"),a("#7d6b5a")]}:{bg:t,chips:e.base==="neon"?["#39e0ff","#1b4f66","#0a2a38"]:e.base==="blueprint"?["#ffffff","#9fb8e8","#1b3a78"]:e.base==="realistic"?["#f3eadb","#c39a6b","#7d5a3c"]:["#ffffff","#c9ced8","#4a4e56"]}}function p(e){let{bg:t,chips:r}=f(e);return n`<span class="sw" style="background:linear-gradient(${t[0]},${t[1]})" aria-hidden="true">${r.map(a=>n`<i style="background:${a}"></i>`)}</span>`}var b=i`
  .sw-house {
    display: grid;
    place-items: center;
    height: 66px;
    overflow: hidden;
    border-radius: 10px;
  }
  .sw-house svg {
    display: block;
    width: 100%;
    height: 88%;
  }
`,h=(e,t)=>p(l(e,t)),u=i`
  .sw {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 40px;
    padding: 4px;
    border-radius: 6px;
  }
  .sw i {
    flex: 1;
    height: 16px;
    border-radius: 3px;
    border: 1px solid rgba(128, 128, 128, 0.4);
  }
`;export{p as a,h as b,u as c};
