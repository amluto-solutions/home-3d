function x(t,a,o,i,h){let{html:r,icon:c,tr:n}=t,s=[];for(let e of o)(s.at(-1)?.[0].section===e.section?s.at(-1):s[s.length]=[]).push(e);let d=0,u=o.length+i.length;return r`<button class="st-back" @click=${t.back}>${c("back",!0)} ${n("st_back")}</button>
    <div class="st-title" role="status"><h2>${u?n("st_results",{n:u,q:a}):n("st_search_none",{q:a})}</h2></div>
    <div id="st-hits">
      ${s.map(e=>{let l=t.section(e[0]);return r`<section class="st-card">
          <h3><button class="st-link" @click=${()=>t.open(l.id)}>${c(l.icon,!0)} ${n(l.title)} ›</button></h3>
          ${e.map((g,m)=>t.row(g,d++,!m||t.whose(g)!==t.whose(e[m-1])))}
        </section>`})}
      ${i.length?t.extensionHits?.(i,{html:r,first:o.length,cursor:h,tr:e=>n(e),icon:c("package",!0),open:t.toExtensions}):null}
    </div>`}export{x as searchResults};
