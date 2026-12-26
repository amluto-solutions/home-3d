import"./home-3d-chunk-TFI2UC6U.js";var y=["tile","slate","metal","green"],E=["brick","render","timber","stone"],N=["herringbone","large_tiles","vinyl"];var S=Object.fromEntries([...y,...E,...N].map((a,e)=>[a,e+1])),C=100,v=(a,e)=>typeof e=="string"&&a.includes(e)?e:null;function k(a,e){return v(y,e?.material)??v(y,a?.material)}function D(a,e){return v(E,a.facades?.[e])}function J(a,e,o="plain"){return a.onBeforeCompile=r=>{r.uniforms.uStanding=e.standing,r.uniforms.uGlass=e.glass,r.vertexShader=r.vertexShader.replace("#include <common>",`#include <common>
attribute float fold;
uniform int uStanding;
uniform int uGlass;`).replace("#include <project_vertex>",`#include <project_vertex>
      {
        bool fp3dShow = ${o==="glass"?"false":"true"};
        if (fold > -0.5) {
          int fp3dFold = int(fold + 0.5);
          int fp3dKind = fp3dFold / 16;
          int fp3dBucket = fp3dFold - fp3dKind * 16;
          bool fp3dStanding = ((uStanding >> fp3dBucket) & 1) == 1;
          bool fp3dGlass = ((uGlass >> fp3dBucket) & 1) == 1;
          // kinds: 0 upper part, 1 cut edge, 2 lower part, 3 cap at the cut height, 4 furniture above the cut
          fp3dShow = fp3dKind == 0 || fp3dKind == 4 ? fp3dStanding : fp3dKind == 1 || fp3dKind == 3 ? !fp3dStanding : true;
          bool fp3dWall = fp3dKind == 0 || fp3dKind == 2;
          ${o==="solid"?"if (fp3dGlass && fp3dWall) fp3dShow = false;":""}
          ${o==="glass"?"fp3dShow = fp3dShow && fp3dGlass && fp3dWall;":""}
        }
        if (!fp3dShow) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`),o==="glass"&&(r.fragmentShader=r.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        diffuseColor.rgb = diffuseColor.rgb * 1.7 + vec3(0.015, 0.05, 0.075);
        diffuseColor.a *= 0.2;`))},a.customProgramCacheKey=()=>`fp3d-fold-${o}`,a.userData.fp3dFold={masks:e,role:o},a}var l={brick:{length:.215,height:.065,joint:.01},tile:{width:.265,course:.165,gap:.004},slate:{width:.3,course:.23,gap:.003},seam:{every:.5,width:.025},board:{height:.12,shadow:.012},stone:{course:.3,length:.5,joint:.012},herringbone:{width:.09,blocks:4,joint:.002},largeTile:{size:.6,grout:.003},vinyl:{width:.18,length:1.22,seam:.0015}};var V=`
float fp3dH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fp3dNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fp3dH(i), fp3dH(i + vec2(1.0, 0.0)), f.x), mix(fp3dH(i + vec2(0.0, 1.0)), fp3dH(i + 1.0), f.x), f.y);
}
// a joint of width w every P along x, filtered by the pixel footprint fw, faded to its mean when the period gets small
float fp3dJoint(float x, float P, float w, float fw) {
  float d = abs(fract(x / P + 0.5) - 0.5) * P;
  float f = max(fw, 1e-5);
  float line = clamp((0.5 * (w + f) - d) / f, 0.0, 1.0) * min(1.0, w / f);
  return mix(line, min(1.0, w / P), smoothstep(0.25, 0.75, f / P));
}
// the distance from a joint is known already (inside a cell): the same filtering
float fp3dEdge(float d, float P, float w, float fw) {
  float f = max(fw, 1e-5);
  float line = clamp((0.5 * w + 0.5 * f - d) / f, 0.0, 1.0) * min(1.0, w / f);
  return mix(line, min(1.0, w / P), smoothstep(0.25, 0.75, f / P));
}
// a cell's own shade (+- amp), gone where cells get smaller than a few pixels
float fp3dVary(vec2 id, float amp, float cell, float fw) {
  return (fp3dH(id) - 0.5) * 2.0 * amp * (1.0 - smoothstep(0.15, 0.5, fw / cell));
}
vec2 fp3dPat(vec2 p, float code, float fw) {
  float k = 1.0;
  float j = 0.0;
  if (code < 1.5) {
    // roof tiles: courses up the slope, each half a tile along; the lip above shades the course below it
    float pv = ${l.tile.course.toFixed(4)};
    float pu = ${l.tile.width.toFixed(4)};
    float row = floor(p.y / pv);
    float fy = fract(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    float c = fp3dJoint(p.y, pv, 0.008, fw);
    j = max(c, fp3dJoint(x, pu, ${l.tile.gap.toFixed(4)}, fw) * 0.8);
    float lip = mix(smoothstep(0.62, 1.0, fy) * 0.16, 0.05, smoothstep(0.25, 0.75, fw / pv));
    k = 1.0 - lip - j * 0.22 + fp3dVary(vec2(floor(x / pu), row), 0.05, pu, fw);
  } else if (code < 2.5) {
    // slate: thin courses, each slate a little darker or lighter
    float pv = ${l.slate.course.toFixed(4)};
    float pu = ${l.slate.width.toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, 0.006, fw), fp3dJoint(x, pu, ${l.slate.gap.toFixed(4)}, fw) * 0.7);
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / pu), row), 0.07, pu, fw);
  } else if (code < 3.5) {
    // metal standing seam: a light ridge every 500 mm with its shadow beside it
    float P = ${l.seam.every.toFixed(4)};
    float ridge = fp3dJoint(p.x, P, 0.012, fw);
    float shade = fp3dJoint(p.x - 0.02, P, ${l.seam.width.toFixed(4)}, fw);
    j = ridge;
    k = 1.0 + ridge * 0.22 - shade * 0.14;
  } else if (code < 4.5) {
    // green roof: patches of sedum, coarse and fine (the fine ones fade far away)
    float n1 = fp3dNoise(p * 1.6);
    float n2 = fp3dNoise(p * 7.0) * (1.0 - smoothstep(0.02, 0.07, fw));
    k = 0.86 + n1 * 0.22 + (n2 - 0.5) * 0.14;
    // neon: only a faint outline round the larger patches
    j = (1.0 - smoothstep(0.0, 0.012 + fw * 1.6, abs(n1 - 0.62))) * 0.2;
  } else if (code < 5.5) {
    // brick, stretcher bond: lighter mortar joints, each brick its own shade
    float pu = ${(l.brick.length+l.brick.joint).toFixed(4)};
    float pv = ${(l.brick.height+l.brick.joint).toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, ${l.brick.joint.toFixed(4)}, fw), fp3dJoint(x, pu, ${l.brick.joint.toFixed(4)}, fw));
    k = (1.0 + fp3dVary(vec2(floor(x / pu), row), 0.08, pv, fw)) * (1.0 - j) + 1.32 * j;
  } else if (code < 6.5) {
    // render: smooth, a faint trowelled unevenness only
    k = 0.985 + fp3dNoise(p * 3.0) * 0.03;
  } else if (code < 7.5) {
    // timber cladding: boards of 120 mm laid along, each lower edge throws a shadow line; a faint grain
    float P = ${l.board.height.toFixed(4)};
    float fy = fract(p.y / P);
    j = fp3dJoint(p.y, P, 0.006, fw);
    float sh = mix(1.0 - smoothstep(0.0, ${(l.board.shadow/l.board.height).toFixed(4)}, fy), 0.06, smoothstep(0.25, 0.75, fw / P));
    float grain = (fp3dNoise(vec2(p.x * 1.5, p.y * 60.0)) - 0.5) * 0.08 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - sh * 0.22 - j * 0.15 + grain + fp3dVary(vec2(floor(p.y / P), 3.0), 0.05, P, fw);
  } else if (code < 8.5) {
    // stone: courses of 300 mm, blocks of their own lengths, darker joints
    float pv = ${l.stone.course.toFixed(4)};
    float row = floor(p.y / pv);
    float L = ${l.stone.length.toFixed(4)} * (0.8 + 0.5 * fp3dH(vec2(row, 7.0)));
    float x = p.x + fp3dH(vec2(row, 1.0)) * L;
    j = max(fp3dJoint(p.y, pv, ${l.stone.joint.toFixed(4)}, fw), fp3dJoint(x, L, ${l.stone.joint.toFixed(4)}, fw));
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / L), row), 0.09, pv, fw) + (fp3dNoise(p * 9.0) - 0.5) * 0.06 * (1.0 - smoothstep(0.01, 0.04, fw));
  } else if (code < 9.5) {
    // herringbone parquet: blocks of 90 x 360 mm at 45 degrees
    float W = ${l.herringbone.width.toFixed(4)};
    float n = ${l.herringbone.blocks.toFixed(1)};
    vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.70710678 / W;
    vec2 c = floor(q);
    float d = c.x - c.y;
    float band = floor(d / (2.0 * n));
    float m = d - band * 2.0 * n;
    bool lies = m < n;
    float along = lies ? m + (q.x - c.x) : c.y - (c.x - n - band * 2.0 * n - n + 1.0) + (q.y - c.y);
    float across = lies ? q.y - c.y : q.x - c.x;
    vec2 id = lies ? vec2(band, c.y) : vec2(band + 0.5, c.x);
    float fwq = fw / W;
    float e = min(min(across, 1.0 - across), min(along, n - along) );
    j = fp3dEdge(e * W, W, ${l.herringbone.joint.toFixed(4)}, fw);
    float grain = (fp3dNoise(vec2(along * 6.0, across * 1.5) + id * 3.1) - 0.5) * 0.07 * (1.0 - smoothstep(0.08, 0.3, fwq));
    k = 1.0 - j * 0.35 + fp3dVary(id, 0.07, W, fw) + grain;
  } else if (code < 10.5) {
    // large tiles 600 x 600 mm, thin grout
    float P = ${l.largeTile.size.toFixed(4)};
    j = max(fp3dJoint(p.x, P, ${l.largeTile.grout.toFixed(4)}, fw), fp3dJoint(p.y, P, ${l.largeTile.grout.toFixed(4)}, fw));
    k = 1.0 - j * 0.2 + fp3dVary(floor(p / P), 0.025, P, fw);
  } else {
    // vinyl planks: 180 x 1220 mm, staggered, barely visible seams and a printed grain
    float W = ${l.vinyl.width.toFixed(4)};
    float L = ${l.vinyl.length.toFixed(4)};
    float row = floor(p.x / W);
    float y = p.y + fp3dH(vec2(row, 5.0)) * L;
    j = max(fp3dJoint(p.x, W, ${l.vinyl.seam.toFixed(4)}, fw), fp3dJoint(y, L, ${l.vinyl.seam.toFixed(4)}, fw));
    float grain = (fp3dNoise(vec2(p.x * 40.0, y * 2.0)) - 0.5) * 0.06 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - j * 0.25 + fp3dVary(vec2(row, floor(y / L)), 0.04, W, fw) + grain;
  }
  return vec2(k, j);
}
`;var A="fp3dSurf";function K(a,e){let o={pos:[],surf:[],fold:[]},r=a.geo,s=r.walls.getAttribute("position"),u=r.walls.getAttribute("fold");if(!s)return o;let t=Math.min(s.count/3,r.wallTris??r.furnitureTris[0]?.start??s.count/3),c=new Map(e.map(i=>[i.id,i])),p=r.walls2d.flatMap(i=>{if(!i.exterior||i.free||!i.sources.length)return[];let n=c.get(i.sources[0].room_id),h=n?D(n,i.sources[0].edge):null;if(!h)return[];let g=i.b[0]-i.a[0],d=i.b[1]-i.a[1],b=Math.hypot(g,d);return b<1e-6?[]:[{w:i,ax:[g/b,d/b],n:[d/b,-g/b],len:b,code:S[h]}]});if(!p.length)return o;let f=a.floor.elevation;for(let i=0;i<t;i++){let n=[0,1,2].map(m=>[s.getX(i*3+m),s.getY(i*3+m),s.getZ(i*3+m)]),h=[n[1][0]-n[0][0],n[1][1]-n[0][1],n[1][2]-n[0][2]],g=[n[2][0]-n[0][0],n[2][1]-n[0][1],n[2][2]-n[0][2]],d=h[2]*g[0]-h[0]*g[2],b=h[1]*g[2]-h[2]*g[1],H=h[0]*g[1]-h[1]*g[0],O=Math.hypot(b,d,H);if(O<1e-9||Math.abs(d)/O>.05)continue;let R=[(n[0][0]+n[1][0]+n[2][0])/3,(n[0][2]+n[1][2]+n[2][2])/3],x=p.find(({w:m,ax:T,n:B,len:q})=>{let P=R[0]-m.a[0],_=R[1]-m.a[1],L=P*T[0]+_*T[1];return Math.abs(P*B[0]+_*B[1]-m.right)<.004&&L>-m.right-.01&&L<q+m.right+.01});if(!x)continue;for(let m of n)o.pos.push(m[0],m[1],m[2]),o.surf.push((m[0]-x.w.a[0])*x.ax[0]+(m[2]-x.w.a[1])*x.ax[1],m[1]+f,x.code);let w=u?u.getX(i*3):-1;o.fold.push(w,w,w)}return o}function I(a){let e={pos:[],surf:[],fold:[]},o=a.geo.floor.getAttribute("position");if(!o)return e;let r=new Map(a.floor.rooms.map(s=>[s.id,s]));for(let s of a.geo.roomTris){let u=S[r.get(s.roomId)?.floor_material??""]??0;if(!(u<9))for(let t=s.start*3;t<s.end*3;t++)e.pos.push(o.getX(t),o.getY(t),o.getZ(t)),e.surf.push(o.getX(t),o.getZ(t),u),e.fold.push(-1)}return e}function U(a){let e={pos:[],surf:[],fold:[]},o=a.getAttribute("position"),r=a.getAttribute("fold");if(!o||!r)return e;for(let s=0;s<o.count/3;s++){let u=r.getX(s*3)-C;if(u<.5||u>4.5)continue;let t=[0,1,2].map(d=>[o.getX(s*3+d),o.getY(s*3+d),o.getZ(s*3+d)]),c=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],p=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]],f=[c[1]*p[2]-c[2]*p[1],c[2]*p[0]-c[0]*p[2],c[0]*p[1]-c[1]*p[0]],i=Math.hypot(f[0],f[1],f[2]);if(i<1e-9)continue;f=f.map(d=>d/i),f[1]<0&&(f=f.map(d=>-d));let n=[-f[1]*f[0],1-f[1]*f[1],-f[1]*f[2]],h=Math.hypot(n[0],n[1],n[2]);n=h<1e-4?[0,0,1]:n.map(d=>d/h);let g=h<1e-4?[1,0,0]:[n[1]*f[2]-n[2]*f[1],n[2]*f[0]-n[0]*f[2],n[0]*f[1]-n[1]*f[0]];for(let d of t)e.pos.push(d[0],d[1],d[2]),e.surf.push(d[0]*g[0]+d[1]*g[1]+d[2]*g[2],d[0]*n[0]+d[1]*n[1]+d[2]*n[2],u),e.fold.push(-1)}return e}function j(a,e,o){let r=new a.MeshBasicMaterial({transparent:!0,depthWrite:!1,side:a.DoubleSide,forceSinglePass:!0,polygonOffset:!0,polygonOffsetFactor:o,polygonOffsetUnits:o}),s={value:2};e&&J(r,e,"solid");let u=r.onBeforeCompile.bind(r);return r.onBeforeCompile=(t,c)=>{u(t,c),t.uniforms.uSurfMode=s,t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 ${A};
varying vec3 vSurf;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vSurf = ${A};`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
uniform int uSurfMode;
varying vec3 vSurf;
${V}`).replace("#include <opaque_fragment>",`float fw = length(fwidth(vSurf.xy)) * 0.75;
      vec2 pat = fp3dPat(vSurf.xy, vSurf.z, fw);
      if (uSurfMode == 1) gl_FragColor = vec4(vec3(0.22, 0.88, 1.0) * pat.y * 0.09 * diffuseColor.a, 1.0);
      else gl_FragColor = vec4(vec3(step(1.0, pat.x)), clamp(abs(pat.x - 1.0), 0.0, 0.6) * diffuseColor.a);`)},r.customProgramCacheKey=()=>`fp3d-surface${e?"-fold":""}`,r.userData.surfMode=s,r}function $(a,e,o){if(!e.pos.length)return null;let r=new a.BufferGeometry;r.setAttribute("position",new a.Float32BufferAttribute(e.pos,3)),r.setAttribute(A,new a.Float32BufferAttribute(e.surf,3)),r.setAttribute("fold",new a.Float32BufferAttribute(e.fold,1)),r.computeBoundingSphere();let s=new a.Mesh(r,o);return s.userData.fp3dSurface=!0,r.addEventListener("dispose",()=>o.dispose()),s.frustumCulled=!1,s}function W(a,e,o,r){let s=o===1?a.AdditiveBlending:1;e.blending!==s&&(e.blending=s,e.needsUpdate=!0),e.userData.surfMode.value=o,e.opacity=r,e.visible=o!==0&&r>.02}var G=class{done=new WeakMap;lib;constructor(e){this.lib=e}dress(e,o,r,s){let u=[];for(let t of o){let c=this.done.get(t.geo);c||(c=e?this.floorMeshes(t):[],u.push(...c),e&&this.done.set(t.geo,c));let p=t.materials.floor.opacity??1;for(let f of c)W(this.lib,f.material,e?s:0,p)}for(let t of r){let c=t.group.children[0];if(!c?.geometry)continue;let p=this.done.get(c.geometry);if(!p){let i=e&&z(e)?$(this.lib,U(c.geometry),j(this.lib,null,-2)):null;i&&(i.renderOrder=9,t.group.add(i),u.push(i)),p=i?[i]:[],e&&this.done.set(c.geometry,p)}let f=c.material.opacity??1;for(let i of p)W(this.lib,i.material,e?s:0,f)}for(let t of u)t.visible=!1;return u}floorMeshes(e){let o=[],r=$(this.lib,I(e),j(this.lib,null,-2));r&&(r.renderOrder=2,o.push(r));let s=e.materials.wall.userData.fp3dFold?.masks??null,u=$(this.lib,K(e,e.floor.rooms),j(this.lib,s,-1));u&&(u.renderOrder=2,o.push(u));for(let t of o)e.group.add(t);return o}};function z(a){let e=a.settings.roof;return!!k(e)||!!e?.sections?.some(o=>k(null,o))}export{G as SurfaceFx,K as facadeTriangles,I as floorTriangles,U as roofTriangles};
