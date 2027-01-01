import{a as m,b as d}from"./home-3d-chunk-33D4MKTT.js";import{a as s,b as p}from"./home-3d-chunk-FSZRLWIN.js";import{a as l,b as r,c as t,f as n}from"./home-3d-chunk-OMYN6QOW.js";var x={bulb:"bulb",door:"door",heat:"heat",moon:"moon",covers:"covers",plug:"plug",play:"play",house:"house",scene:"scene"},y=(i,e)=>{let a=e.label??i.button?.label??"";return["tile",i.lit&&"lit",(i.pressed||i.here)&&"is-on",i.warn&&"warn",e.picture&&"picture",e.button&&"two",e.button&&h(i.title,a)&&"crowd",e.button&&o(i.title)+a.length>16&&"bare",i.says&&"says",e.button&&(i.open?.what==="lights"||o(i.title)<=9)&&"beside",e.again&&"armed",e.place?.full?"full":e.place&&!e.place.col&&"start",e.place?.row&&"under"].filter(Boolean).join(" ")},$=(i,e)=>t`${i.mdi?t`<ha-icon .icon=${`mdi:${i.mdi}`}></ha-icon>`:m(d[i.sign??x[i.icon]],24)}${i.place&&!e?t`<i class="place">${i.place}</i>`:n}<b>${i.title}</b>${e||i.detail?t`<small aria-live=${e?"polite":n}>${e??i.detail.split(" \xB7 ").map(a=>t`<span>${a}</span>`)}</small>`:n}`,k=(i,e)=>t`<img src=${i} alt="" draggable="false" ?data-tall=${s(i)} @load=${a=>a.currentTarget.toggleAttribute("data-tall",p(i,a.currentTarget)<1)} @error=${e} />`,o=i=>Math.max(...i.split(/[\s-]+/).map(e=>e.length)),h=(i,e)=>o(i)+e.length>11||i.length+1.5*e.length>21,c=(i,e)=>{let a=`${e}.two:not(.says, .armed, .full) .main`;return l(`@media (max-width: ${i}px) {
    ${a} {
      grid-template-columns: minmax(0, 1fr);
      padding-inline: 10px 2px;
    }
    ${a} > :is(svg, ha-icon) {
      grid-area: 1 / 1;
      align-self: start;
      width: 19px;
      height: 19px;
      --mdc-icon-size: 19px;
    }
    ${a} > b {
      grid-area: 1 / 1;
      font-size: 0.9375rem;
      -webkit-line-clamp: 3;
      overflow-wrap: break-word;
      hyphens: auto;
    }
    ${a} > b::before {
      content: "";
      display: inline-block;
      width: 25px;
    }
    ${e}.two .act {
      padding-inline: 6px;
      margin-inline-end: 5px;
      font-size: 0.875rem;
    }
  }`)},g=(i,e)=>{let a=`${e}.two:not(.says, .armed, .full) .main > b`;return l(`@media (max-width: ${i}px) {
    ${a} {
      padding-inline-start: 25px;
      hyphens: manual;
    }
    ${a}::before {
      content: none;
    }
  }`)},z=r`:host{--line:color-mix(in srgb,var(--fp3d-text) 11%,transparent);--tint:color-mix(in srgb,var(--fp3d-accent) 20%,var(--fp3d-chrome-solid))}@media (max-height:700px){:host{--tile-h:60px}}.tile{position:relative;display:grid;grid-template-columns:minmax(0,1fr);min-height:var(--tile-h,72px);overflow:hidden}.tile.full{grid-column:1 / -1}.tile.start{border-inline-end:1px solid var(--line)}.tile.under{border-top:1px solid var(--line)}.tile.is-on{background:var(--tint)}.is-on small{color:color-mix(in srgb,var(--fp3d-text) 85%,transparent)}.tile:has(button.main:active){background:color-mix(in srgb,var(--fp3d-text) 8%,transparent)}.main{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:12px;grid-template-rows:auto auto;align-content:center;align-items:center;justify-items:start;width:100%;min-width:0;box-sizing:border-box;padding:8px 12px 8px 14px;text-align:start;-webkit-touch-callout:none;user-select:none}.main > :is(svg,ha-icon){grid-row:1 / 3}.main > :is(b,small,.place){grid-column:2}.main > b:last-child{grid-row:1 / 3}.place{grid-row:2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-style:normal;font-size:min(0.8125rem,18px);line-height:1.3;color:var(--fp3d-muted)}.main:has(.place) small{display:none}.main .place ~ b{grid-row:1}.tile.two{grid-template-columns:minmax(0,1fr) auto}.two .main{column-gap:9px;padding-inline:12px 2px}.two:not(.says,.armed,.full) .main small{display:none}.two:not(.says,.armed,.full) .main b{grid-row:1 / 3}.main svg{color:var(--fp3d-muted)}.main ha-icon{--mdc-icon-size:24px;height:24px;color:var(--fp3d-muted)}.lit .main :is(svg,ha-icon){color:var(--fp3d-accent)}.armed{box-shadow:inset 0 0 0 2px var(--fp3d-accent)}.armed small{color:var(--fp3d-text);font-weight:650}.warn .main :is(svg,ha-icon,small){color:var(--fp3d-warm,#ffb547)}b,small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;unicode-bidi:plaintext}b{font-size:min(1rem,24px);line-height:1.3;font-weight:700}.main b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;line-height:1.2;overflow-wrap:anywhere}.main small{display:flex;flex-wrap:wrap;height:1.3em}.main small span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:pre}.main small span + span::before{content:" · "}small{font-size:min(0.8125rem,18px);line-height:1.3;color:var(--fp3d-muted)}.act{align-self:center;min-width:46px;max-width:110px;margin-inline-end:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;height:44px;padding:0 9px;border-radius:14px;font-size:0.9375rem;font-weight:700;background:var(--tint)}.act svg{display:none;margin:auto}.act:is(.on,.undo){box-shadow:inset 0 0 0 1.5px var(--fp3d-accent)}.act:focus-visible{outline-color:var(--fp3d-text)}.tile.picture{grid-template-columns:minmax(0,1fr) auto}.picture .main{grid-area:1 / 1 / 2 / 3;grid-template-columns:minmax(0,1fr);padding-inline-end:72px}.picture .main > :is(svg,ha-icon){display:none}.picture .main > :is(b,small){grid-column:1}img{grid-area:1 / 2;align-self:center;z-index:1;width:54px;height:48px;margin-inline-end:10px;border-radius:10px;object-fit:cover;pointer-events:none}img[data-tall]{object-position:50% 20%}@media (max-width:380px){.main{column-gap:8px;padding-inline:10px 6px}.two .main{column-gap:7px;padding-inline:8px 0}.act{margin-inline-end:6px}}@media (max-height:700px) and (max-width:500px){.act{min-width:48px;padding:0 12px}.act svg{display:block}.act span{display:none}}@container (max-width:18rem){.act{min-width:48px}.act svg{display:block}.act span{display:none}}@container (max-width:15rem){.two .main{grid-template-columns:minmax(0,1fr)}.two .main > :is(svg,ha-icon){display:none}.two .main > b{grid-column:1}.main b{font-size:20px}.main small,.place{font-size:16px}}${c(374,".tile")} ${c(430,".crowd")} ${g(374,".beside")} ${g(430,".beside.crowd")} @media (max-width:430px){.bare .act{min-width:48px}.bare .act svg{display:block}.bare .act span{display:none}}.main small:has(> span:only-child){height:auto}.main small > span:only-child{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal}`;export{y as a,$ as b,k as c,z as d};
