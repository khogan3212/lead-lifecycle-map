/* Pure functions: no DOM, no storage, no dataset. Shared by app.js and the Node tests. */

/* ---- text ---- */
const fmt = n => n==null ? "–" : n.toLocaleString("en-US");
const pct = (x,d=1) => x==null ? "–" : (x*100).toFixed(d)+"%";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const xesc = t => String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); /* for documents: keeps apostrophes readable */
const unxesc = t => String(t).replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
const hum = k => k.replace(/_/g," ").replace(/^./,c=>c.toUpperCase());
const normL = t => String(t||"").toLowerCase().replace(/\s+/g," ").trim();
function clip(t,n){ t=String(t||""); return t.length>n?t.slice(0,n-1)+"…":t; }
/* at most two lines of about n characters */
function wrap2(t,n){ const w=String(t||"").split(/\s+/), L=[""]; for(const x of w){ const c=(L[L.length-1]+" "+x).trim(); if(c.length>n&&L[L.length-1]){ if(L.length===2){ L[1]=clip(L[1]+" "+x,n); break; } L.push(x); } else L[L.length-1]=c; } return L; }

/* ---- connector geometry ---- */
/* where a line leaves box a and enters box b: sides when they sit side by side, top and bottom otherwise */
function anchor(a,b,o={}){
  const dx=b.x-a.x, dy=b.y-a.y;
  if(!o.v && Math.abs(dx) > Math.abs(dy)*1.15){ const s=Math.sign(dx); return [{x:a.x+s*a.w/2,y:a.y,dir:[s,0]},{x:b.x-s*b.w/2,y:b.y,dir:[-s,0]}]; }
  const s=Math.sign(dy)||1; return [{x:a.x+(o.fox||0),y:a.y+s*a.h/2,dir:[0,s]},{x:b.x+(o.tox||0),y:b.y-s*b.h/2,dir:[0,-s]}];
}
/* right-angled route between two anchors */
function route(p,q,o={}){
  if(o.bend){ const sx=p.dir[0]||1, Y=p.y+o.bend, e=22; return [p,{x:p.x+sx*e,y:p.y},{x:p.x+sx*e,y:Y},{x:q.x-sx*e,y:Y},{x:q.x-sx*e,y:q.y},q]; }
  if((p.dir[1]===0 && Math.abs(p.y-q.y)<2) || (p.dir[0]===0 && Math.abs(p.x-q.x)<2)) return [p,q];
  if(p.dir[0]!==0){ const mx=(p.x+q.x)/2; return [p,{x:mx,y:p.y},{x:mx,y:q.y},q]; }
  const my=o.k ? p.y+p.dir[1]*o.k : (p.y+q.y)/2; return [p,{x:p.x,y:my},{x:q.x,y:my},q];
}
/* SVG path with rounded corners */
function roundPath(pts,r){
  let d=`M${pts[0].x},${pts[0].y}`;
  for(let i=1;i<pts.length-1;i++){
    const a=pts[i-1],b=pts[i],c=pts[i+1], l1=Math.hypot(b.x-a.x,b.y-a.y), l2=Math.hypot(c.x-b.x,c.y-b.y);
    if(l1<.5||l2<.5){ d+=` L${b.x},${b.y}`; continue; }
    const rr=Math.min(r,l1/2,l2/2);
    d+=` L${b.x+(a.x-b.x)/l1*rr},${b.y+(a.y-b.y)/l1*rr} Q${b.x},${b.y} ${b.x+(c.x-b.x)/l2*rr},${b.y+(c.y-b.y)/l2*rr}`;
  }
  const z=pts[pts.length-1]; return d+` L${z.x},${z.y}`;
}
function labelAt(pts,o={}){
  const i=pts.length===2?0:Math.floor((pts.length-1)/2), a=pts[i], b=pts[i+1], u=o.lt??.5;
  return {x:a.x+(b.x-a.x)*u, y:a.y+(b.y-a.y)*u};
}
const side = (b,s) => ({L:{x:b.x-b.w/2,y:b.y},R:{x:b.x+b.w/2,y:b.y},T:{x:b.x,y:b.y-b.h/2},B:{x:b.x,y:b.y+b.h/2}}[s]);
/* turn a journey path spec into points: "L|R|T|B" = a side, [x,y] = a corner, a number = a vertical run at that x */
function resolvePath(from,to,spec){
  const one=(s,i)=>typeof s==="string"?side(i===0?from:to,s):Array.isArray(s)?{x:s[0],y:s[1]}:null;
  return spec.flatMap((s,i)=>typeof s==="number"?[{x:s,y:one(spec[i-1],i-1).y},{x:s,y:one(spec[i+1],i+1).y}]:[one(s,i)]);
}
const inFlow = (flows,b) => flows.find(f=>b.y>=f.y&&b.y<f.y+f.h);
/* box sizes: series boxes are wide and flat, everything else is a card */
const sizeBox = b => { const flat=b.k==="nurt"||b.slim; return {...b,w:b.w||(flat?230:184),h:b.h||(flat?40:54)}; };

/* ---- email names: "NW KIT: Kitchen Guide - EM2 Day 5 - Track (Event)" ---- */
const EMAIL_PREFIX=/^NW(\s+[A-Z]+)?\s*:\s*/;
const FIRST_RX=/\b(?:EM|Email) ?0?1\b/i;
const STEP_RX=/\b(?:EM|Email)\s*0?\d+[A-Z]?\b/i;
function stepKey(n){ for(const x of [/\b(?:EM|Email) ?0?(\d+)\s*([A-Z])?\b/i,/\bDay (\d+)\b/i]){ const m=String(n||"").match(x); if(m) return [+m[1],(m[2]||"").toUpperCase()]; } return null; }
function emailParts(n){
  const s0=String(n||"").replace(EMAIL_PREFIX,""), m=s0.match(STEP_RX);
  let base=m?s0.slice(0,m.index):s0; const tail=m?s0.slice(m.index+m[0].length):"";
  const evM=(tail+" "+base).match(/\(([^)]+)\)/), event=evM?evM[1].trim():"";
  base=base.replace(/\([^)]*\)/g,"").replace(/[\s.\-–]+$/,"").trim();
  const track=tail.replace(/\([^)]*\)/g,"").replace(/\bDay\s*\d+/i,"").replace(/^[\s.\-–:]+|[\s.\-–]+$/g,"").trim();
  return {base:base||s0,event,track};
}

/* ---- copy and personalization ---- */
const TOKENS={"Customer.io":["{{customer.first_name}}","{{customer.company_name}}"],HubSpot:["{{ contact.firstname }}","{{ contact.company }}"]};
const tokenize=(t,sys)=>{ const k=TOKENS[sys]||TOKENS.HubSpot; return String(t||"").replace(/\{\s*first[ _]?name\s*\}/gi,k[0]).replace(/\{\s*company[ _]?name\s*\}/gi,k[1]); };
const paras=t=>String(t||"").split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
const bodyHTML=(t,sys)=>paras(tokenize(t,sys)).map(p=>`<p>${xesc(p).replace(/\n/g,"<br>")}</p>`).join("");
/* long text split into sentences so a brief cell is easy to scan */
function bulletize(t){ t=String(t||"").trim(); if(t.length<140) return null; const parts=t.split(/(?<=[.;])\s+(?=[A-Z(])/).map(x=>x.trim()).filter(Boolean); return parts.length>1?parts:null; }

/* ---- audience filters ---- */
const fMatch=x=>/^ex/i.test(x.match||"")?"exclude":"include";
const fFilled=x=>typeof x!=="object"||!!(x&&(x.property||x.value));
const fWhy=x=>String(x.why||"").trim();
const filterLine=x=>typeof x==="object"?`${fMatch(x)==="exclude"?"Exclude":"Include"}: ${[x.property,x.operator,x.value].filter(Boolean).join(" ")}${x.system?` [${x.system}]`:""}${fWhy(x)?` (${fWhy(x)})`:""}`:String(x);
const specOf=q=>q.spec||q.recos||{};
/* the tool a program is built in, read from its audience filters */
const sendSystem=q=>{ const f=(specOf(q).brief||{}).audience_filters, L=Array.isArray(f)?f:[]; return L.some(x=>/customer\.io/i.test(x.system||""))&&!L.some(x=>/hubspot/i.test(x.system||""))?"Customer.io":"HubSpot"; };

/* ---- project pipeline ---- */
const PHASES=[["brief","Brief","Edit and approve the brief"],["copy","Copy","Draft the emails and pages"],["review","Review","Reviewers read the copy"],["build","Build","Build, test and launch"],["live","Live","Published"]];
const PROG=[["not started","Not started"],["in progress","In progress"],["waiting","Waiting"],["deferred","Deferred"],["done","Done"]];
const PHASE_STATUS={brief:"not started",copy:"in progress",review:"in progress",build:"in progress",live:"done"};
const normStat=st=>({queued:"not started",complete:"done"}[st]||(PROG.some(x=>x[0]===st)?st:"not started"));
const isDone=q=>normStat(q.status)==="done";
const progLabel=st=>PROG.find(x=>x[0]===normStat(st))[1];
const qPhase=q=>q.phase||(isDone(q)?"live":"brief");
const phaseIdx=p=>PHASES.findIndex(x=>x[0]===p);
const phaseLabel=p=>(PHASES[phaseIdx(p)]||PHASES[0])[1];
/* build steps from the brief and copy */
function buildChecklist(q){
  const sp=specOf(q), b=sp.brief||{}, f=Array.isArray(b.audience_filters)?b.audience_filters:[], sys=sendSystem(q), when=Array.isArray(b.launch)?b.launch[0]:b.launch;
  const L=[`Build the audience in ${sys}: ${f.length?`${f.length} filter${f.length===1?"":"s"} from the brief`:"from the Audience row"}`];
  (sp.destinations||[]).forEach(d=>L.push(`Build ${d.type||"page"}: ${d.name||""}`.trim()));
  ((q.copy||{}).emails||[]).forEach(e=>L.push(`Build email ${e.step??""} in ${sys} (subjects, preview, body, link)`));
  L.push(`Set up the ${sys==="HubSpot"?"workflow":"campaign"}: trigger, timing and exclusions`,"Add tracking to every link","Send tests to reviewers and check them on a phone","Get final sign-off",`Launch${when?` (${String(when).replace(/^Launch:\s*/,"")})`:""}`);
  return L.map(t=>({t,done:false}));
}

/* ---- connector responses ---- */
function findGid(x){ const m=JSON.stringify(x||"").match(/"gid"\s*:\s*"(\d{6,})"|\b(\d{13,19})\b/); return m?(m[1]||m[2]):null; }
/* unwrap a tool result: {payload}, {content:[{type:"text"}]} or a JSON string */
function toolData(r){ let d=r&&(r.payload!==undefined?r.payload:r); if(d&&Array.isArray(d.content)){ const t=d.content.find(x=>x.type==="text"); if(t) d=t.text; } if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(e){ return null; } } return d&&d.data?d.data:d; }
const docId=u=>(String(u||"").match(/\/d\/([A-Za-z0-9_-]{10,})/)||[])[1]||null;
/* only web links are ever put in an href */
const safeUrl=u=>/^https:\/\//i.test(String(u||""))?String(u):"";

if(typeof module!=="undefined") module.exports={fmt,pct,esc,xesc,unxesc,hum,normL,clip,wrap2,anchor,route,roundPath,labelAt,side,resolvePath,inFlow,sizeBox,FIRST_RX,stepKey,emailParts,tokenize,paras,bodyHTML,bulletize,fMatch,fFilled,specOf,filterLine,sendSystem,PHASES,PROG,PHASE_STATUS,normStat,isDone,progLabel,qPhase,phaseIdx,phaseLabel,buildChecklist,findGid,toolData,docId,safeUrl};
