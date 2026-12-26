var s=new WeakMap;function i(e){return r(e)[0]}function r(e){if(!e)return[0,void 0];let t=s.get(e);if(!t){let n=Object.keys(e);s.set(e,t=[n.length,n[n.length-1]])}return t}export{i as a};
