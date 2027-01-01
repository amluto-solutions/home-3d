import"./home-3d-chunk-5PZIDTGE.js";var M=["tile","slate","metal","green"],N=["brick","render","timber","stone"],K=["herringbone","large_tiles","vinyl"];var k=Object.fromEntries([...M,...N,...K].map((r,e)=>[r,e+1])),H=100,S=(r,e)=>typeof e=="string"&&r.includes(e)?e:null;function O(r,e){return S(M,e?.material)??S(M,r?.material)}function D(r,e){return S(N,r.facades?.[e])}var x=(r,e=r)=>({polygonOffset:!0,polygonOffsetFactor:r,polygonOffsetUnits:e}),G={floor:x(1),pattern:x(1,-4),shadow:x(1,-5),glow:x(1,-6)};var z=.35;function C(r,e,o="plain"){return r.onBeforeCompile=n=>{n.uniforms.uStanding=e.standing,n.uniforms.uGlass=e.glass,n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute float fold;
uniform int uStanding;
uniform int uGlass;${o==="glass"?`
varying float vFp3dFaint;`:""}`).replace("#include <project_vertex>",`#include <project_vertex>
      {
        bool fp3dShow = ${o==="glass"?"false":"true"};
        // what hangs on a wall goes with it (hangs.ts, geo.ts HUNG), and a small device at the ceiling, which is never drawn,
        // goes seen from above; a small device on a wall and a bigger thing at the ceiling are drawn faint by the glass (#869)
        float fp3dHangs = fract(fold);
        bool fp3dGone = false, fp3dFaint = false;
        if (uGlass < 65536) {
          if (fp3dHangs > 0.09 && fp3dHangs < 0.22) {
            bool fp3dUnder = (modelMatrix * vec4(transformed, 1.0)).y < cameraPosition.y;
            fp3dFaint = fp3dUnder && fp3dHangs < 0.155;
            fp3dGone = fp3dUnder && !fp3dFaint;
          }
          else if (fold > 95.5 && ((uGlass >> int(mod(fold, 16.0))) & 1) == 1) {
            fp3dFaint = fp3dHangs > 0.29 && fp3dHangs < 0.34;
            fp3dGone = !fp3dFaint;
          }
        }
        if (fold > -0.5) {
          int fp3dFold = int(fold + 0.5);
          int fp3dKind = fp3dFold / 16;
          int fp3dBucket = fp3dFold - fp3dKind * 16;
          bool fp3dStanding = ((uStanding >> fp3dBucket) & 1) == 1;
          bool fp3dGlass = ((uGlass >> fp3dBucket) & 1) == 1;
          // kinds: 0 upper part, 1 cut edge, 2 lower part, 3 cap at the cut height, 4 furniture above the cut, 5 a stair above the ceiling,
          // 6 and 7 what hangs on a wall, below and above the cut
          fp3dShow = fp3dKind == 5 ? fp3dStanding && uStanding < 65536 : fp3dKind == 4 ? (uStanding & 1) == 1 || (fp3dBucket > 0 && ((uStanding >> (15 + fp3dBucket)) & 1) == 1) : fp3dKind == 7 ? fp3dStanding || ((uStanding >> (16 + fp3dBucket)) & 1) == 1 : fp3dKind == 0 ? fp3dStanding : fp3dKind == 1 || fp3dKind == 3 ? !fp3dStanding : true;
          bool fp3dWall = fp3dKind == 0 || fp3dKind == 2;
          ${o==="solid"?"if (fp3dGlass && fp3dWall) fp3dShow = false;":""}
          ${o==="glass"?"fp3dShow = fp3dShow && (fp3dFaint || fp3dGlass && fp3dWall);":""}
        }
        ${o==="glass"?`else fp3dShow = fp3dFaint;
        vFp3dFaint = !fp3dFaint ? 0.0 : fp3dHangs < 0.19 ? 0.4 : 1.0;`:"if (fp3dGone || fp3dFaint) fp3dShow = false;"}
        if (!fp3dShow) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`),o==="glass"&&(n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
varying float vFp3dFaint;`).replace("#include <color_fragment>",`#include <color_fragment>
        if (vFp3dFaint < 0.2) {
          diffuseColor.rgb = diffuseColor.rgb * 1.7 + vec3(0.015, 0.05, 0.075);
          diffuseColor.a *= 0.2;
        } else diffuseColor.a *= ${z} * vFp3dFaint; // (a white thing in the air under a ceiling that is not there: fainter still)`))},r.customProgramCacheKey=()=>`fp3d-fold-${o}`,r.userData.fp3dFold={masks:e,role:o},r}var J=`// a joint of width w every P along x, filtered by the pixel footprint fw, faded to its mean when the period gets small
float fp3dJoint(float x, float P, float w, float fw) {
  float d = abs(fract(x / P + 0.5) - 0.5) * P;
  float f = max(fw, 1e-5);
  float line = clamp((0.5 * (w + f) - d) / f, 0.0, 1.0) * min(1.0, w / f);
  return mix(line, min(1.0, w / P), smoothstep(0.25, 0.75, f / P));
}
`;var f={brick:{length:.215,height:.065,joint:.01},tile:{width:.265,course:.165,gap:.004},slate:{width:.3,course:.23,gap:.003},seam:{every:.5,width:.025},board:{height:.12,shadow:.012},stone:{course:.3,length:.5,joint:.012},herringbone:{width:.09,blocks:4,joint:.002},largeTile:{size:.6,grout:.003},vinyl:{width:.18,length:1.22,seam:.0015}};var U=`
float fp3dH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fp3dNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fp3dH(i), fp3dH(i + vec2(1.0, 0.0)), f.x), mix(fp3dH(i + vec2(0.0, 1.0)), fp3dH(i + 1.0), f.x), f.y);
}
${J}// the distance from a joint is known already (inside a cell): the same filtering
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
    float pv = ${f.tile.course.toFixed(4)};
    float pu = ${f.tile.width.toFixed(4)};
    float row = floor(p.y / pv);
    float fy = fract(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    float c = fp3dJoint(p.y, pv, 0.008, fw);
    j = max(c, fp3dJoint(x, pu, ${f.tile.gap.toFixed(4)}, fw) * 0.8);
    float lip = mix(smoothstep(0.62, 1.0, fy) * 0.16, 0.05, smoothstep(0.25, 0.75, fw / pv));
    k = 1.0 - lip - j * 0.22 + fp3dVary(vec2(floor(x / pu), row), 0.05, pu, fw);
  } else if (code < 2.5) {
    // slate: thin courses, each slate a little darker or lighter
    float pv = ${f.slate.course.toFixed(4)};
    float pu = ${f.slate.width.toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, 0.006, fw), fp3dJoint(x, pu, ${f.slate.gap.toFixed(4)}, fw) * 0.7);
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / pu), row), 0.07, pu, fw);
  } else if (code < 3.5) {
    // metal standing seam: a light ridge every 500 mm with its shadow beside it
    float P = ${f.seam.every.toFixed(4)};
    float ridge = fp3dJoint(p.x, P, 0.012, fw);
    float shade = fp3dJoint(p.x - 0.02, P, ${f.seam.width.toFixed(4)}, fw);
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
    float pu = ${(f.brick.length+f.brick.joint).toFixed(4)};
    float pv = ${(f.brick.height+f.brick.joint).toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, ${f.brick.joint.toFixed(4)}, fw), fp3dJoint(x, pu, ${f.brick.joint.toFixed(4)}, fw));
    k = (1.0 + fp3dVary(vec2(floor(x / pu), row), 0.08, pv, fw)) * (1.0 - j) + 1.32 * j;
  } else if (code < 6.5) {
    // render: smooth, a faint trowelled unevenness only
    k = 0.985 + fp3dNoise(p * 3.0) * 0.03;
  } else if (code < 7.5) {
    // timber cladding: boards of 120 mm laid along, each lower edge throws a shadow line; a faint grain
    float P = ${f.board.height.toFixed(4)};
    float fy = fract(p.y / P);
    j = fp3dJoint(p.y, P, 0.006, fw);
    float sh = mix(1.0 - smoothstep(0.0, ${(f.board.shadow/f.board.height).toFixed(4)}, fy), 0.06, smoothstep(0.25, 0.75, fw / P));
    float grain = (fp3dNoise(vec2(p.x * 1.5, p.y * 60.0)) - 0.5) * 0.08 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - sh * 0.22 - j * 0.15 + grain + fp3dVary(vec2(floor(p.y / P), 3.0), 0.05, P, fw);
  } else if (code < 8.5) {
    // stone: courses of 300 mm, blocks of their own lengths, darker joints
    float pv = ${f.stone.course.toFixed(4)};
    float row = floor(p.y / pv);
    float L = ${f.stone.length.toFixed(4)} * (0.8 + 0.5 * fp3dH(vec2(row, 7.0)));
    float x = p.x + fp3dH(vec2(row, 1.0)) * L;
    j = max(fp3dJoint(p.y, pv, ${f.stone.joint.toFixed(4)}, fw), fp3dJoint(x, L, ${f.stone.joint.toFixed(4)}, fw));
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / L), row), 0.09, pv, fw) + (fp3dNoise(p * 9.0) - 0.5) * 0.06 * (1.0 - smoothstep(0.01, 0.04, fw));
  } else if (code < 9.5) {
    // herringbone parquet: blocks of 90 x 360 mm at 45 degrees
    float W = ${f.herringbone.width.toFixed(4)};
    float n = ${f.herringbone.blocks.toFixed(1)};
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
    j = fp3dEdge(e * W, W, ${f.herringbone.joint.toFixed(4)}, fw);
    float grain = (fp3dNoise(vec2(along * 6.0, across * 1.5) + id * 3.1) - 0.5) * 0.07 * (1.0 - smoothstep(0.08, 0.3, fwq));
    k = 1.0 - j * 0.35 + fp3dVary(id, 0.07, W, fw) + grain;
  } else if (code < 10.5) {
    // large tiles 600 x 600 mm, thin grout
    float P = ${f.largeTile.size.toFixed(4)};
    j = max(fp3dJoint(p.x, P, ${f.largeTile.grout.toFixed(4)}, fw), fp3dJoint(p.y, P, ${f.largeTile.grout.toFixed(4)}, fw));
    k = 1.0 - j * 0.2 + fp3dVary(floor(p / P), 0.025, P, fw);
  } else {
    // vinyl planks: 180 x 1220 mm, staggered, barely visible seams and a printed grain
    float W = ${f.vinyl.width.toFixed(4)};
    float L = ${f.vinyl.length.toFixed(4)};
    float row = floor(p.x / W);
    float y = p.y + fp3dH(vec2(row, 5.0)) * L;
    j = max(fp3dJoint(p.x, W, ${f.vinyl.seam.toFixed(4)}, fw), fp3dJoint(y, L, ${f.vinyl.seam.toFixed(4)}, fw));
    float grain = (fp3dNoise(vec2(p.x * 40.0, y * 2.0)) - 0.5) * 0.06 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - j * 0.25 + fp3dVary(vec2(row, floor(y / L)), 0.04, W, fw) + grain;
  }
  return vec2(k, j);
}
`;var _="fp3dSurf";function X(r,e){let o={pos:[],surf:[],fold:[]},n=r.geo,i=n.walls.getAttribute("position"),u=n.walls.getAttribute("fold");if(!i)return o;let t=Math.min(i.count/3,n.wallTris??n.furnitureTris[0]?.start??i.count/3),c=new Map(e.map(s=>[s.id,s])),p=n.walls2d.flatMap(s=>{if(!s.exterior||s.free||!s.sources.length)return[];let a=c.get(s.sources[0].room_id),h=a?D(a,s.sources[0].edge):null;if(!h)return[];let g=s.b[0]-s.a[0],d=s.b[1]-s.a[1],b=Math.hypot(g,d);return b<1e-6?[]:[{w:s,ax:[g/b,d/b],n:[d/b,-g/b],len:b,code:k[h]}]});if(!p.length)return o;let l=r.floor.elevation;for(let s=0;s<t;s++){let a=[0,1,2].map(m=>[i.getX(s*3+m),i.getY(s*3+m),i.getZ(s*3+m)]),h=[a[1][0]-a[0][0],a[1][1]-a[0][1],a[1][2]-a[0][2]],g=[a[2][0]-a[0][0],a[2][1]-a[0][1],a[2][2]-a[0][2]],d=h[2]*g[0]-h[0]*g[2],b=h[1]*g[2]-h[2]*g[1],I=h[0]*g[1]-h[1]*g[0],$=Math.hypot(b,d,I);if($<1e-9||Math.abs(d)/$>.05)continue;let P=[(a[0][0]+a[1][0]+a[2][0])/3,(a[0][2]+a[1][2]+a[2][2])/3],w=p.find(({w:m,ax:j,n:T,len:q})=>{let L=P[0]-m.a[0],E=P[1]-m.a[1],B=L*j[0]+E*j[1];return Math.abs(L*T[0]+E*T[1]-m.right)<.004&&B>-m.right-.01&&B<q+m.right+.01});if(!w)continue;for(let m of a)o.pos.push(m[0],m[1],m[2]),o.surf.push((m[0]-w.w.a[0])*w.ax[0]+(m[2]-w.w.a[1])*w.ax[1],m[1]+l,w.code);let F=u?u.getX(s*3):-1;o.fold.push(F,F,F)}return o}function Z(r){let e={pos:[],surf:[],fold:[]},o=r.geo.floor.getAttribute("position");if(!o)return e;let n=new Map(r.floor.rooms.map(i=>[i.id,i]));for(let i of r.geo.roomTris){let u=k[n.get(i.roomId)?.floor_material??""]??0;if(!(u<9))for(let t=i.start*3;t<i.end*3;t++)e.pos.push(o.getX(t),o.getY(t),o.getZ(t)),e.surf.push(o.getX(t),o.getZ(t),u),e.fold.push(-1)}return e}function Y(r){let e={pos:[],surf:[],fold:[]},o=r.getAttribute("position"),n=r.getAttribute("fold");if(!o||!n)return e;for(let i=0;i<o.count/3;i++){let u=n.getX(i*3)-H;if(u<.5||u>4.5)continue;let t=[0,1,2].map(d=>[o.getX(i*3+d),o.getY(i*3+d),o.getZ(i*3+d)]),c=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],p=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]],l=[c[1]*p[2]-c[2]*p[1],c[2]*p[0]-c[0]*p[2],c[0]*p[1]-c[1]*p[0]],s=Math.hypot(l[0],l[1],l[2]);if(s<1e-9)continue;l=l.map(d=>d/s),l[1]<0&&(l=l.map(d=>-d));let a=[-l[1]*l[0],1-l[1]*l[1],-l[1]*l[2]],h=Math.hypot(a[0],a[1],a[2]);a=h<1e-4?[0,0,1]:a.map(d=>d/h);let g=h<1e-4?[1,0,0]:[a[1]*l[2]-a[2]*l[1],a[2]*l[0]-a[0]*l[2],a[0]*l[1]-a[1]*l[0]];for(let d of t)e.pos.push(d[0],d[1],d[2]),e.surf.push(d[0]*g[0]+d[1]*g[1]+d[2]*g[2],d[0]*a[0]+d[1]*a[1]+d[2]*a[2],u),e.fold.push(-1)}return e}function A(r,e,o){let n=new r.MeshBasicMaterial({transparent:!0,depthWrite:!1,side:r.DoubleSide,forceSinglePass:!0,...o}),i={value:2};e&&C(n,e,"solid");let u=n.onBeforeCompile.bind(n);return n.onBeforeCompile=(t,c)=>{u(t,c),t.uniforms.uSurfMode=i,t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 ${_};
varying vec3 vSurf;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vSurf = ${_};`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
uniform int uSurfMode;
varying vec3 vSurf;
${U}`).replace("#include <opaque_fragment>",`float fw = length(fwidth(vSurf.xy)) * 0.75;
      vec2 pat = fp3dPat(vSurf.xy, vSurf.z, fw);
      if (uSurfMode == 1) gl_FragColor = vec4(vec3(0.22, 0.88, 1.0) * pat.y * 0.09 * diffuseColor.a, 1.0);
      else gl_FragColor = vec4(vec3(step(1.0, pat.x)), clamp(abs(pat.x - 1.0), 0.0, 0.6) * diffuseColor.a);`)},n.customProgramCacheKey=()=>`fp3d-surface${e?"-fold":""}`,n.userData.surfMode=i,n}function R(r,e,o){if(!e.pos.length)return null;let n=new r.BufferGeometry;n.setAttribute("position",new r.Float32BufferAttribute(e.pos,3)),n.setAttribute(_,new r.Float32BufferAttribute(e.surf,3)),n.setAttribute("fold",new r.Float32BufferAttribute(e.fold,1)),n.computeBoundingSphere();let i=new r.Mesh(n,o);return i.userData.fp3dSurface=!0,n.addEventListener("dispose",()=>o.dispose()),i.frustumCulled=!1,i}function V(r,e,o,n){let i=o===1?r.AdditiveBlending:1;e.blending!==i&&(e.blending=i,e.needsUpdate=!0),e.userData.surfMode.value=o,e.opacity=n,e.visible=o!==0&&n>.02}var W=class{done=new WeakMap;lib;constructor(e){this.lib=e}dress(e,o,n,i){let u=[];for(let t of o){let c=this.done.get(t.geo);c||(c=e?this.floorMeshes(t):[],u.push(...c),e&&this.done.set(t.geo,c));let p=t.materials.floor.opacity??1;for(let l of c)V(this.lib,l.material,e?i:0,p)}for(let t of n){let c=t.group.children[0];if(!c?.geometry)continue;let p=this.done.get(c.geometry);if(!p){let s=e&&Q(e)?R(this.lib,Y(c.geometry),A(this.lib,null,x(-2))):null;s&&(s.renderOrder=9,t.group.add(s),u.push(s)),p=s?[s]:[],e&&this.done.set(c.geometry,p)}let l=c.material.opacity??1;for(let s of p)V(this.lib,s.material,e?i:0,l)}for(let t of u)t.visible=!1;return u}floorMeshes(e){let o=[],n=R(this.lib,Z(e),A(this.lib,null,G.pattern));n&&(n.renderOrder=2,o.push(n));let i=e.materials.wall.userData.fp3dFold?.masks??null,u=R(this.lib,X(e,e.floor.rooms),A(this.lib,i,x(-1)));u&&(u.renderOrder=2,o.push(u));for(let t of o)e.group.add(t);return o}};function Q(r){let e=r.settings.roof;return!!O(e)||!!e?.sections?.some(o=>O(null,o))}export{W as SurfaceFx,X as facadeTriangles,Z as floorTriangles,Y as roofTriangles};
