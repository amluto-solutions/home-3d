import{a as p,b as m,c as x,d as f,e as E}from"./home-3d-editor-chunk-TGCLCCRU.js";import{a as v}from"./home-3d-editor-chunk-JGF5OCXP.js";import{S as P,U as u,V as S,W as h}from"./home-3d-editor-chunk-FLA44D5B.js";import{c as o,f as d}from"./home-3d-editor-chunk-KOZ4ZVCG.js";var w={cat:"\u{1F431}",dog:"\u{1F436}",rabbit:"\u{1F430}"},R=[0,45,90,135,180,225,270,315];function H(a){let{t:i,building:$}=a,g=$.settings.pets??null,b=g?.list??[],_=$.floors.filter(e=>e.rooms.length).sort((e,t)=>e.elevation-t.elevation),c=e=>a.edit(t=>{let n={...t.settings.pets,on:t.settings.pets?.on!==!1,list:[...t.settings.pets?.list??[]]};e(n),t.settings.pets=n}),l=(e,t)=>c(n=>n.list=n.list.map(s=>s.id===e?{...s,...t}:s)),y=e=>i(`pet_kind_${e}`).replace(new RegExp("^\\P{L}+","u"),""),k=(e,t)=>o`<label class="fp3d-field"><span>${i(e)}</span>${t}</label>`,r=(e,t,n)=>k(e,o`<select @change=${s=>n(s.target.value)}>${t.map(s=>o`<option value=${s.value} ?selected=${s.on}>${s.text}</option>`)}</select>`),T=e=>o`<div class="in">
    <div class="fields">
      ${k("pet_name",o`<input type="text" maxlength="30" .value=${e.name} @change=${t=>l(e.id,{name:t.target.value.trim()})} />`)}
      ${r("pet_kind",["cat","dog","rabbit"].map(t=>({value:t,text:i(`pet_kind_${t}`),on:e.kind===t})),t=>{let n=t,s=u[n];l(e.id,{kind:n,fur:s.includes(e.fur)?e.fur:s[0],breed:n==="dog"?e.breed??"labrador":null})})}
      ${e.kind==="dog"?r("pet_breed",h.map(t=>({value:t,text:i(`pet_breed_${t}`),on:(e.breed??"labrador")===t})),t=>l(e.id,{breed:t})):d}
      ${r("pet_fur",u[e.kind].map(t=>({value:t,text:i(`pet_fur_${t}`),on:e.fur===t})),t=>l(e.id,{fur:t}))}
      ${r("pet_eyes",S.map(t=>({value:t,text:i(`pet_eyes_${t}`),on:(e.eyes??"dark")===t})),t=>l(e.id,{eyes:t}))}
      ${_.length>1?r("pet_floor",_.map((t,n)=>({value:n===0?"":t.id,text:t.name,on:(e.floor_id??_[0].id)===t.id})),t=>l(e.id,{floor_id:t||null})):d}
      ${r("pet_mode",[{value:"roaming",text:i("pet_roaming"),on:!p(e)},{value:"static",text:i("pet_static"),on:p(e)}],t=>c(n=>n.list=n.list.map(s=>s.id===e.id?x(s,t==="static",E($,s)):s)))}
      ${p(e)?o`${r("pet_pose",P.map(t=>({value:t,text:i(`pet_pose_${t}`),on:(m(e)[0]?.pose??"sit")===t})),t=>l(e.id,f(e,{pose:t})))}
          ${r("pet_turn",[{value:"",text:i("pet_turn_auto"),on:m(e)[0]?.rotation==null},...R.map(t=>({value:String(t),text:`${t}\xB0`,on:m(e)[0]?.rotation===t}))],t=>l(e.id,f(e,{rotation:t===""?null:Number(t)})))}`:d}
    </div>
    ${p(e)?o`<p class="sub">${i("pet_static_hint")}</p>`:d}
    <div class="acts"><button class="fp3d-btn fp3d-danger" @click=${()=>c(t=>t.list=t.list.filter(n=>n.id!==e.id))}>${i("delete")}</button></div>
  </div>`;return o`<div class="rows">
      ${a.funSwitch(g?.on!==!1,i("pets_show"),e=>c(t=>t.on=e))} ${a.funSwitch(g?.roam!==!1,i("pets_roam"),e=>c(t=>t.roam=e))}
      ${b.map(e=>{let t=`pet:${e.id}`,n=a.open.has(t);return o`<div class="fold ${n?"open":""}">
          <button class="row" aria-expanded=${n} @click=${()=>a.toggle(t)}>
            <span class="pic" aria-hidden="true">${w[e.kind]}</span><span class="name">${e.name||y(e.kind)}</span>${e.name?o`<small>${y(e.kind)}</small>`:d}${v(n?"x":"right",18,"end")}
          </button>
          ${n?T(e):d}
        </div>`})}
      ${b.length<8?o`<button
            class="row"
            @click=${()=>{let e=`pet_${Date.now().toString(36)}`;c(t=>t.list.push({id:e,kind:"cat",name:"",fur:u.cat[t.list.length%u.cat.length]})),a.toggle(`pet:${e}`)}}
          >
            <span class="pic">${v("plus")}</span><span class="name">${i("pet_add")}</span>
          </button>`:d}
    </div>
    ${a.hint("pets_roam_hint")}`}export{H as petsForm};
