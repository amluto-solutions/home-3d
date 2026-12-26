function f(e,m,r,a,x,l=!1){let{html:u,icon:g,tr:s}=e,o=[];for(let t of r)(o.at(-1)?.[0].section===t.section?o.at(-1):o[o.length]=[]).push(t);let n=[];for(let t of a)(n.at(-1)?.[0].at===t.at&&n.length?n.at(-1):n[n.length]=[]).push(t);let y=l?a.length:0,d=l?0:r.length,h=r.length+a.length,p=n.map(t=>{let i=d;return d+=t.length,e.extensionHits?.(t,{html:u,first:i,cursor:x,tr:c=>s(c),icon:g(t[0].at==="editor"?"sliders":t[0].at?"cube":"package",!0),open:e.toPlace})});return u`<button class="st-back" @click=${e.back}>${g("back",!0)} ${s("st_back")}</button>
    <div class="st-title" role="status"><h2>${h?s(h===1?"st_results_one":"st_results",{n:h,q:m}):s("st_search_none",{q:m})}</h2></div>
    <div id="st-hits">
      ${l?p:null}
      ${o.map(t=>{let i=e.section(t[0]);return u`<section class="st-card">
          <h3><button class="st-link" @click=${()=>e.open(i.id)}>${g(i.icon,!0)} ${s(i.title)} ›</button></h3>
          ${t.map((c,b)=>e.row(c,y++,!b||e.whose(c)!==e.whose(t[b-1])))}
        </section>`})}
      ${l?null:p}
    </div>`}export{f as searchResults};
