import{n as v,p as w,q as _}from"./home-3d-chunk-5QVEYHTB.js";import{d as $,f as O}from"./home-3d-chunk-JTLUJ3TH.js";import{a as H}from"./home-3d-chunk-OMXH3Y3C.js";import"./home-3d-chunk-ZIIWH7N4.js";import{e as I,g as L,h as R,i as S,k as o}from"./home-3d-chunk-PJW7NL4B.js";import"./home-3d-chunk-AHE7W2ZG.js";import{c,f as h}from"./home-3d-chunk-OMYN6QOW.js";import"./home-3d-chunk-TFI2UC6U.js";var y=null;async function T(n,e=!1){if(y&&!e)return y;let t=await n.callWS({type:"home_3d/packs/index",...e?{refresh:e}:{}});if(!Array.isArray(t?.packs))throw new Error("no pack list");return y=t,t}var M=6e3;function F(n,{code:e,message:t}){return e==="no_space"?o(n,"pack_error_no_space"):e==="rate_limited"&&Number(t)?o(n,"pack_error_rate_limited",{time:O(new Date(Number(t)*1e3),$(n))}):null}var q=["offline","fetch_failed"],D=["older_release","same_release","pinned","replaces_bundled","replaces_official","other_author","foreign_commit","looks_like_ours"],a=null,A,b=new Set,ee=()=>a;function K(n){return b.add(n),()=>{b.delete(n)}}function m(n){a=n,clearTimeout(A),a?.state==="added"&&(A=setTimeout(()=>m(null),M));for(let e of[...b])e()}var C=()=>m(null);async function B(n,e,t){let r=e.packs.find(i=>i.id===t);if(!r)return{code:"not_listed"};if(!r.commit)return{code:"foreign_commit"};let[s]=await w(n,[{url:r.url,commit:r.commit,pack_id:t,confirmed:[]}],!0);return s?.ok?null:s?.error??{code:"other"}}async function U(n,e,t){if(a?.state==="adding"||!e.length)return;let r=a?.state==="failed"?a:null,s={state:"adding",n:r?.n??e.length,added:r?.added??0,failed:[],offline:!1,why:null,ask:!1};m(s);let i=new Map;try{let l=await T(n,!!r);await Promise.all(e.map(async d=>{let P=await B(n,l,d.id).catch(x);if(P)return void i.set(d.id,P);s.added++,m({...s})}));let p=e.filter(d=>!i.has(d.id)).map(d=>d.id),k=p.length?await _(n,p).catch(d=>({missing:p,error:x(d)})):{missing:[]};for(let d of k.missing)i.set(d,k.error??{code:"other"});s.added-=k.missing.length}catch(l){for(let p of e)i.set(p.id,x(l))}t&&!i.has(e[0].id)&&t===I(n.language)&&await S(n.language,n,!0).catch(()=>{});let f=e.filter(l=>i.has(l.id));f.length?console.warn("Home 3D: packs not added",JSON.stringify(Object.fromEntries(i))):(R(),await v(n,t).catch(()=>{}));let u=[...i.values()],g=u.find(l=>F(n,l))??null;m({...s,state:f.length?"failed":"added",failed:f,offline:!s.added&&u.length>0&&u.every(l=>q.includes(l.code)),why:g,ask:u.some(l=>D.includes(l.code))})}function x(n){let{code:e,message:t}=n??{};return{code:String(e??"other"),message:String(t??"")}}var E=class{host;seen=null;release=null;constructor(e){this.host=e,this.seen=a?.state??null,this.follow(!0)}follow(e){this.release?.(),this.release=e?K(()=>this.step()):null,e&&(a?.state??null)!==this.seen&&this.step()}step(){let e=a?.state??null,t=this.seen==="adding"&&e!=="adding";this.seen=e,t&&this.host.changed(e!=="failed"),t&&a&&this.host.shows()&&H(this.text(a));let r=!a&&!!this.host.root()?.querySelector(".fp3d-left-run:focus-within"),s=this.host.update();r&&s.then(()=>this.focus("header button, .fp3d-body"))}focus(e){let t=this.host.root()?.querySelector(e);t&&(t.matches("button, [tabindex]")||(t.tabIndex=-1,t.style.outline="none"),t.focus())}add(e,t){let r=this.host.hass();r&&(U(r,e,t),this.host.update().then(()=>this.focus(".fp3d-left-run")))}text(e){let t=this.host.hass();if(e.state==="adding")return o(t,"left_adding");if(e.state==="added")return e.n===1?o(t,"left_added_one"):o(t,"left_added",{n:e.n});if(e.offline)return o(t,"left_offline");let r=e.why&&F(t,e.why);if(r&&!e.added)return r;let s=o(t,"left_failed",{packs:e.failed.map(i=>i.name).join(", ")});return r?`${s} ${r}`:s}notice(){let e=a;if(!e)return null;let t=this.host.hass(),{failed:r,state:s}=e,i=this.text(e),f=()=>(C(),this.host.preview(r.map(g=>g.id))),u=c`<div class="fp3d-notice fp3d-left-run ${s==="failed"?"fp3d-notice-warn":`fp3d-left-${s}`}" tabindex="-1">
      <style>
        .fp3d-left-run:focus:not(:focus-visible) {
          outline: none;
        }
        .fp3d-left-run:focus-visible {
          outline: 2px solid var(--fp3d-primary);
          outline-offset: 2px;
        }
        /* the bar stands beside its words, in the middle of a strip as high as its button */
        .fp3d-notices .fp3d-left-run {
          min-height: 32px;
        }
        @media (pointer: coarse) {
          .fp3d-notices .fp3d-left-run {
            min-height: 44px;
          }
        }
        .fp3d-notices .fp3d-left-adding span {
          flex: 0 1 auto;
          min-width: 0;
        }
        .fp3d-left-run progress {
          flex: 1 1 120px;
          max-width: 260px;
          height: 8px;
          accent-color: var(--fp3d-primary);
        }
        .fp3d-left-tick {
          color: var(--fp3d-success);
        }
      </style>
      <span>${s==="added"?c`<b class="fp3d-left-tick" aria-hidden="true">✓</b> `:h}${i}</span>
      ${s==="adding"?c`<progress max=${e.n} .value=${e.added} aria-label=${i}></progress><small aria-hidden="true">${e.added} / ${e.n}</small>`:h}
      ${s==="failed"?c`${e.ask?c`<button class="fp3d-btn fp3d-primary" @click=${f}>${r.length===1?o(t,"left_add_one"):o(t,"left_add",{n:r.length})}</button>`:c`<button class="fp3d-btn fp3d-primary" @click=${()=>this.add(r,L()?.language)}>${o(t,"load_retry")}</button>`}
            <button class="fp3d-btn" @click=${()=>(this.host.later(),C())}>${o(t,"left_later")}</button>`:h}
    </div>`;return{key:`left:${s}`,body:u}}};export{M as LEFT_DONE_MS,E as LeftView,U as addLeft,C as endLeftRun,ee as leftRun,K as watchLeftRun};
