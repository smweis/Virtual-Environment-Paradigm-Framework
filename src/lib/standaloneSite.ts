import type { VepfState } from './vepf.ts';

function escHtml(s: string): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return c;
    }
  });
}

/**
 * Produces a completely self-contained, interactive single-file HTML website
 * matching the rebuilt editorial VEPF aesthetic, preloaded with the given state.
 * Safe to deploy directly to GitHub Pages, Netlify, or share offline.
 */
export function buildStandaloneWebsiteHtml(state: VepfState, repoUrl?: string): string {
  const safeStateJson = JSON.stringify(state).replace(/</g, '\\u003c');
  const safeTitle = escHtml(state.title || 'Virtual Environment Paradigm Framework');
  const safeDesc = escHtml(
    state.subtitle || 'Interactive comparative typology editor for virtual environment paradigms.',
  );
  const safeRepoHref =
    repoUrl && /^https:\/\/github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+\/?$/.test(repoUrl)
      ? repoUrl
      : '';
  const sourceLinkHtml = safeRepoHref
    ? `<a class="btn" href="${escHtml(safeRepoHref)}" target="_blank" rel="noopener noreferrer">Fork on GitHub</a>`
    : `<button class="btn primary" data-view="json">Export JSON</button>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<meta name="description" content="${safeDesc}" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
:root{--ink:#0f172a;--muted:#526074;--paper:#f6f7f9;--card:#fff;--band:#f1f4f8;--soft:#edf2ff;--rule:#e2e6ee;--strong:#c6cedb;--accent:#1d4ed8;--accent-hover:#1e40af;--danger:#b42318;--radius:10px;--font-serif:'Fraunces',Georgia,serif;--font-sans:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;--font-mono:'IBM Plex Mono',ui-monospace,monospace}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--font-sans);line-height:1.5;-webkit-font-smoothing:antialiased}
.topbar{border-bottom:1px solid var(--rule);background:#fff;position:sticky;top:0;z-index:20}
.topbar-inner{max-width:1360px;margin:auto;padding:0 28px;height:64px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.brand{font-family:var(--font-serif);font-size:20px;font-weight:600;letter-spacing:-0.02em;color:var(--ink);white-space:nowrap;text-decoration:none}
.nav{display:flex;align-items:center;gap:4px;overflow-x:auto}
.nav button{border:0;border-bottom:2px solid transparent;background:none;color:var(--muted);padding:20px 12px 18px;font-size:13px;font-weight:500;font-family:inherit;cursor:pointer;white-space:nowrap;transition:color .15s,border-color .15s}
.nav button.active{border-bottom-color:var(--accent);color:var(--accent);font-weight:600}
.nav button:hover{color:var(--ink)}
.wrap{max-width:1360px;margin:auto;padding:32px 28px 64px}
h1,h2,h3{font-family:var(--font-serif);letter-spacing:-0.025em;margin:0}
h2{font-size:28px;font-weight:600;line-height:1.15}
h3{font-size:18px;font-weight:600}
p{margin:0 0 12px}.muted{color:var(--muted);font-size:13.5px}.small{font-size:12px}
.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}
.status{color:var(--muted);font-size:12px;margin-top:16px;min-height:18px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;font-family:inherit;color:var(--ink);font-weight:600;font-size:13px;padding:8px 14px;background:#fff;border:1px solid var(--strong);border-radius:6px;text-decoration:none;white-space:nowrap;transition:background .15s,border-color .15s}
.btn:hover{background:var(--band);border-color:var(--ink)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.primary:hover{background:var(--accent-hover)}
.btn.danger{color:var(--danger);border-color:#e2bab6}.btn.danger:hover{background:#fbeeed}
.btn.small{font-size:12px;padding:5px 10px}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible,a:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.viewhead{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin:0 0 22px;padding-bottom:18px;border-bottom:1px solid var(--rule)}
.viewhead p{margin:6px 0 0;max-width:68ch}
.panel{background:#fff;border:1px solid var(--rule);border-radius:var(--radius);padding:20px 24px;margin-bottom:18px}
.chart-shell{background:#fff;border:1px solid var(--rule);border-radius:var(--radius);padding:18px;margin-bottom:18px;overflow-x:auto}
.chart-shell svg{display:block;width:100%;height:auto;min-width:860px;touch-action:pan-y}
svg [data-def]{cursor:pointer}svg [data-def]:hover .cellbg,svg [data-def]:focus .cellbg{fill:#e4edf7}
svg .dot,svg [data-drag]{cursor:grab;touch-action:none}svg .dot:active,svg [data-drag]:active{cursor:grabbing}
svg [data-drag="min"],svg [data-drag="max"]{cursor:ew-resize}
svg [data-axis="y"][data-drag="min"],svg [data-axis="y"][data-drag="max"]{cursor:ns-resize}
svg.remove-mode [data-drag]{cursor:crosshair}svg.remove-mode [data-drag]:hover{stroke:#a63429;stroke-width:2.5}
svg [data-place]{cursor:crosshair;touch-action:none}svg [data-place]:hover .placehit{fill:#eaf0f7;fill-opacity:.65}
.placementbar{display:flex;align-items:center;gap:16px;flex-wrap:wrap;border:1px solid var(--rule);border-radius:var(--radius);background:#fff;padding:12px 16px;margin:0 0 14px}
.placementbar label{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--muted);font-weight:600}
.placementbar select{max-width:240px;font-size:13px;padding:6px 10px}
.def-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.meta-line{font-size:12.5px;color:var(--muted);margin-bottom:4px}
.anchor-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:14px}
.anchor-card{padding:11px 13px;border:1px solid var(--rule);border-radius:6px;background:var(--paper);font-size:12.5px}
.anchor-card strong{display:block;margin-bottom:3px;color:var(--ink)}.anchor-card p{margin:0;color:var(--muted)}
.note{background:var(--band);padding:12px 16px;border-radius:6px;font-size:13px;color:#414d5e;margin:12px 0 16px}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.row+.row{margin-top:10px}.grow{flex:1;min-width:190px}
input,select,textarea{font:inherit;color:var(--ink);background:#fff;border:1px solid var(--rule-strong,#b8c2d0);padding:8px 10px;border-radius:6px;min-width:0}
input[type=color]{height:36px;width:48px;padding:3px}input[type=checkbox]{accent-color:var(--accent);margin:0}
textarea{resize:vertical;min-height:68px;width:100%}
label.field{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--muted);font-weight:500;min-width:0}
.field input,.field select,.field textarea{font-size:13px;color:var(--ink);font-weight:400;width:100%}
.group-editor{margin:16px 0;border:1px solid var(--rule);border-radius:var(--radius);overflow:hidden;background:#fff}
.group-bar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;background:var(--band);padding:12px 16px;border-bottom:1px solid var(--rule)}
.group-bar input{flex:1;min-width:180px;font-weight:600}
.dimension-editor{padding:16px;border-top:1px solid var(--rule)}.dimension-editor:first-of-type{border-top:0}
.dimension-editor .fields{display:grid;grid-template-columns:minmax(180px,1fr) minmax(160px,1fr) minmax(240px,1.4fr);gap:12px;align-items:start}
.dimension-editor .desc-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.dimension-editor .desc-fields label:only-child{grid-column:span 2}
.table-scroll{overflow-x:auto;border:1px solid var(--rule);border-radius:6px}
.data-table{width:100%;border-collapse:collapse;font-size:13px}
.data-table th,.data-table td{border-bottom:1px solid var(--rule);border-right:1px solid var(--rule);padding:11px 13px;vertical-align:top;text-align:left}
.data-table tr:last-child td{border-bottom:0}.data-table th:last-child,.data-table td:last-child{border-right:0}
.data-table th{background:var(--band);min-width:165px;font-weight:600}.data-table th:first-child{min-width:210px}
.data-table .grouprow td{background:#eaf0f7;font-weight:600;color:var(--accent);padding:9px 13px;font-size:12.5px}
.data-table input[type=text],.data-table select{width:100%;max-width:260px}
.data-table .multi{display:grid;gap:6px}.data-table .multi label{display:flex;align-items:center;gap:7px;cursor:pointer}
.swatch{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px}
.evidence{background:#fff;border:1px solid var(--rule);border-radius:var(--radius);margin:12px 0;overflow:hidden}
.evidence>summary{cursor:pointer;background:var(--band);padding:13px 18px;font-size:14px;font-weight:600;list-style-position:inside}
.evidence-inner{padding:16px 18px}
.evidence-paradigm{border:1px solid var(--rule);border-radius:6px;margin:10px 0;padding:14px}.evidence-paradigm:last-child{margin-bottom:0}
.evidence-title{display:flex;justify-content:space-between;align-items:center;gap:10px}
.record{border-top:1px solid var(--rule);padding:13px 0;margin:11px 0 0}
.record-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.record-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
.jsonbox{font-family:var(--font-mono);font-size:12px;min-height:280px;white-space:pre;line-height:1.5}
.empty{padding:24px;color:var(--muted);border:1px dashed var(--strong);border-radius:6px;text-align:center}
footer{border-top:1px solid var(--rule);margin-top:48px;padding-top:18px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:12.5px;color:var(--muted)}
@media(max-width:780px){.topbar-inner{padding:0 14px;gap:12px;height:auto;flex-wrap:wrap;padding-top:10px}.nav button{padding:10px 9px}.wrap{padding:20px 14px 48px}.viewhead{display:block}.viewhead .actions{margin-top:12px}.dimension-editor .fields,.dimension-editor .desc-fields{grid-template-columns:1fr}.dimension-editor .desc-fields label:only-child{grid-column:auto}}
@media print{.topbar,.viewhead,.placementbar,.note,.evidence,footer,.status{display:none!important}.wrap{padding:0;max-width:none}.chart-shell{border:0;padding:0;overflow:visible}.chart-shell svg{min-width:0}}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="#overview" onclick="return false">VEPF</a>
    <nav class="nav" aria-label="Editor views">
      <button data-view="overview" class="active">Overview</button>
      <button data-view="compare">Compare</button>
      <button data-view="data">Data</button>
      <button data-view="dimensions">Dimensions</button>
      <button data-view="paradigms">Paradigms</button>
      <button data-view="json">Import / Export</button>
    </nav>
    ${sourceLinkHtml}
  </div>
</header>
<main class="wrap">
  <section id="view"></section>
  <div class="status" id="status" aria-live="polite"></div>
  <footer>
    <span>${safeTitle}</span>
    <span>Self-contained interactive typology · Edits persist in your browser</span>
  </footer>
</main>
<script>
'use strict';
const INITIAL_STATE = ${safeStateJson};
const COLORS={ink:'#0f172a',muted:'#526074',paper:'#f6f7f9',card:'#ffffff',band:'#f1f4f8',rule:'#e2e6ee',strong:'#c6cedb',accent:'#1d4ed8',soft:'#edf2ff'};
const TYPE_NAMES={continuum:'Continuum · 1–7',ordinal:'Ordered categories',category:'Single category',multi:'Multiple categories',evidence:'Structured evidence'};
const PALETTE=['#D95B2B','#2563EB','#0D9488','#7C3AED','#DB2777','#CA8A04','#0891B2','#4F46E5'];
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
const deep=o=>JSON.parse(JSON.stringify(o));
const has=v=>v!==undefined&&v!==null&&v!==''&&(!Array.isArray(v)||v.length>0);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isRange=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Number.isInteger(v.min)&&Number.isInteger(v.max);
const normRange=v=>({min:clamp(Math.min(v.min,v.max),1,7),max:clamp(Math.max(v.min,v.max),1,7)});
const isHex=s=>/^#[0-9a-f]{6}$/i.test(s);
const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]+$/.test(s);
const sections={purpose:'Purpose',core:'Core properties',secondary:'Secondary properties'};
const storageKey='vepf-site-'+encodeURIComponent(INITIAL_STATE.title||'default').slice(0,48);
let state=deep(INITIAL_STATE),activeView='overview',selectedDim=null,lastGraphic='overview',expanded=new Set(),drag=null,activeParadigm=null,placementMode='dot',comparisonLayout='framework';
try{const saved=localStorage.getItem(storageKey);if(saved){state=validateV4(JSON.parse(saved));setStatus('Restored local edits from this browser.')}}catch(_){}
const sectionGroups=k=>state.groups.filter(g=>g.section===k);
const dimsFor=g=>state.dimensions.filter(d=>d.groupId===g.id);
const findD=id=>state.dimensions.find(d=>d.id===id);
const findG=id=>state.groups.find(g=>g.id===id);
const findP=id=>state.paradigms.find(p=>p.id===id);
const val=(p,d)=>state.values[p]?.[d];
function setVal(p,d,v){state.values[p]??={};if(has(v))state.values[p][d]=v;else delete state.values[p][d]}
const evRecords=(p,d)=>state.evidence[p]?.[d]??[];
function setRecords(p,d,rs){state.evidence[p]??={};state.evidence[p][d]=rs}
function setStatus(s){const el=$('#status');if(el)el.textContent=s}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(state));setStatus('Saved locally in this browser.')}catch(_){setStatus('Export JSON to preserve changes.')}}
function wrapText(s,max){const parts=String(s??'').replace(/\\//g,'/\\u200b').split(/\\s+|\\u200b/).filter(Boolean),out=[];let cur='';for(const p of parts){const sep=cur&&cur.endsWith('/')?'':' ';const next=cur?cur+sep+p:p;if(next.length>max&&cur){out.push(cur);cur=p}else cur=next}if(cur)out.push(cur);return out.length?out:['']}
function tx(x,y,s,cls='',anchor='middle',max=0,line=16){const lines=max?wrapText(s,max):String(s).split('\\n'),start=y-(lines.length-1)*line/2;return '<text x="'+x+'" y="'+start+'" class="'+cls+'" text-anchor="'+anchor+'" dominant-baseline="middle">'+lines.map((v,i)=>'<tspan x="'+x+'" y="'+(start+i*line)+'">'+esc(v)+'</tspan>').join('')+'</text>'}
function rect(x,y,w,h,fill=COLORS.card,stroke=COLORS.rule,rx=6,cls=''){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'" stroke="'+stroke+'" class="'+cls+'"/>'}
function line(x1,y1,x2,y2,stroke=COLORS.rule,w=1){return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round"/>'}
function circ(x,y,r,fill,stroke='white',sw=1.6,attrs=''){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" '+attrs+'/>'}
function svgWrap(body,w,h,label){return '<svg id="graphic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="'+esc(label)+'"><style>text{font-family:"Plus Jakarta Sans",Arial,sans-serif;fill:#141923}.title{font-family:"Fraunces",Georgia,serif;font-size:30px;font-weight:600;letter-spacing:-.5px}.section{font-size:15px;font-weight:700;fill:#1f4a7d;letter-spacing:.02em}.group{font-size:17.5px;font-weight:600}.label{font-size:17px;font-weight:500}.small-svg{font-size:13.5px;fill:#556070}.rowlabel{font-size:14.5px;font-weight:600}.rowtype{font-size:11px;fill:#556070}.anchor{font-size:11.5px;fill:#485364}.mini-title{font-size:15.5px;font-weight:600}.mini-anchor{font-size:12px;fill:#485364}.legend{font-size:14px;font-weight:600}.dot{cursor:grab}.cellbg{transition:fill .12s}</style><rect width="'+w+'" height="'+h+'" fill="white"/>'+body+'</svg>'}
function defGroup(d,body,interactive=true){return interactive?'<g role="button" tabindex="0" aria-label="View definition: '+esc(d.label)+'" data-def="'+esc(d.id)+'"><title>'+esc(d.label)+' — '+esc(d.definition)+'</title>'+body+'</g>':body}
function buildOverview(interactive=true){
  const W=1240,M=24,RW=W-M*2,LW=285;
  const titleLines=wrapText(state.title,64).length;
  let y=74+(titleLines-1)*36,body=tx(W/2,36+(titleLines-1)*18,state.title,'title','middle',64,36);
  for(const section of ['purpose','core','secondary']){
    const gs=sectionGroups(section).filter(g=>dimsFor(g).length);
    if(!gs.length)continue;
    if(section!=='purpose'){body+=tx(M,y+10,sections[section],'section','start');y+=28}
    if(section==='secondary'){
      const ds=gs.flatMap(dimsFor),cw=(RW-(ds.length-1)*12)/Math.max(1,ds.length),h=Math.max(66,Math.ceil(45/Math.max(1,cw/10))*18+24);
      ds.forEach((d,i)=>{const x=M+i*(cw+12);body+=defGroup(d,rect(x,y,cw,h,COLORS.band,COLORS.rule,6,'cellbg')+tx(x+cw/2,y+h/2,d.label,'group','middle',Math.max(10,Math.floor(cw/9.5)),20),interactive)});
      y+=h+14;continue
    }
    for(const g of gs){
      const ds=dimsFor(g),cw=(RW-LW)/ds.length;
      const widest=Math.max(1,...ds.map(d=>wrapText(d.label,Math.max(10,Math.floor((cw-24)/9.6))).length));
      const h=section==='purpose'&&ds.length===1?78:Math.max(92,widest*21+32);
      body+=rect(M,y,RW,h,COLORS.card,COLORS.rule,6);
      body+=rect(M,y,LW,h,section==='purpose'?COLORS.soft:COLORS.band,'none',6);
      body+=rect(M+LW-7,y,7,h,section==='purpose'?COLORS.soft:COLORS.band,'none',0);
      body+=line(M+LW,y,M+LW,y+h,COLORS.strong,1);
      body+=tx(M+20,y+h/2,g.name,'group','start',24,20);
      ds.forEach((d,i)=>{
        const x=M+LW+cw*i;
        let cell=rect(x+2,y+2,cw-4,h-4,'white','none',3,'cellbg');
        if(section==='purpose'&&ds.length===1&&d.type==='continuum'&&d.anchors.length===2){
          const cx=x+cw/2,trackL=cx-112,trackR=cx+112,cy=y+h/2;
          cell+=tx(x+cw*.2,cy,d.anchors[0],'label','middle',27,19)+line(trackL,cy,trackR,cy,COLORS.accent,2)+circ(trackL,cy,5,'white',COLORS.accent,1.7)+circ(trackR,cy,5,'white',COLORS.accent,1.7)+tx(x+cw*.8,cy,d.anchors[1],'label','middle',27,19)
        }else if(section==='purpose'&&ds.length===1&&(d.type==='multi'||d.type==='category')){
          const catW=cw/d.anchors.length;
          d.anchors.forEach((category,ci)=>{const cx=x+catW*ci;cell+=tx(cx+catW/2,y+h/2,category,'label','middle',Math.max(12,Math.floor((catW-24)/9.8)),19);if(ci)cell+=line(cx,y+10,cx,y+h-10,COLORS.rule,1)})
        }else{cell+=tx(x+cw/2,y+h/2,d.label,'label','middle',Math.max(10,Math.floor((cw-24)/9.6)),21)}
        body+=defGroup(d,cell,interactive);
        if(i>0)body+=line(x,y+12,x,y+h-12,COLORS.rule,1)
      });
      y+=h+10
    }
    y+=12
  }
  return svgWrap(body,W,y+8,'Overview of '+state.title)
}
function categorySet(v){return Array.isArray(v)?[...new Set(v)]:typeof v==='number'?[v]:[]}
function frac(d,v){return d.type==='continuum'?(v-1)/6:d.type==='ordinal'?(d.anchors.length<=1?.5:v/(d.anchors.length-1)):(v+.5)/Math.max(1,d.anchors.length)}
function nearest(d,f){return d.type==='continuum'?clamp(Math.round(f*6)+1,1,7):d.type==='ordinal'?clamp(Math.round(f*(d.anchors.length-1)),0,d.anchors.length-1):clamp(Math.floor(f*d.anchors.length),0,d.anchors.length-1)}
function valueText(d,v){return d.type==='continuum'?isRange(v)?v.min+'–'+v.max+' / 7':v+' / 7':d.anchors[v]??String(v)}
function activeP(){if(!findP(activeParadigm))activeParadigm=state.paradigms[0]?.id??null;return findP(activeParadigm)}
function axisAttrs(axis){return 'data-axis="'+axis.orient+'" data-start="'+axis.start+'" data-end="'+axis.end+'" data-cross="'+axis.cross+'"'}
function dragAttrs(mode,d,p,axis,cat=null){return 'data-drag="'+mode+'" data-d="'+d.id+'" data-p="'+p.id+'" '+axisAttrs(axis)+(cat===null?'':' data-category="'+cat+'"')}
function rangeMarkup(a,b,py,color,did='',pid='',interactive=false,axis=null){
  const at=m=>interactive?'data-drag="'+m+'" data-p="'+pid+'" data-d="'+did+'" data-py="'+py+'" '+(axis?axisAttrs(axis):''):'';
  return '<g class="range-mark" data-mark="1"><title>Drag ends to resize; drag middle to move</title>'+line(a,py,b,py,color,3.2)+line(a,py-5,a,py+5,color,2)+line(b,py-5,b,py+5,color,2)+circ((a+b)/2,py,4.5,color,'white',1,at('move'))+(interactive?rect(Math.min(a,b)-5,py-6,Math.max(10,b-a+10),12,'transparent','none',0,'')+circ(a,py,5,'white',color,1.7,at('min'))+circ(b,py,5,'white',color,1.7,at('max'))+circ(a,py,8,'transparent','none',0,at('min'))+circ(b,py,8,'transparent','none',0,at('max')):'')+'</g>'
}
function vRangeMarkup(a,b,px,color,did='',pid='',interactive=false,axis=null){
  const at=m=>interactive?'data-drag="'+m+'" data-p="'+pid+'" data-d="'+did+'" '+axisAttrs(axis):'';
  return '<g class="range-mark" data-mark="1"><title>Drag ends to resize; drag middle to move</title>'+line(px,a,px,b,color,3.2)+line(px-5,a,px+5,a,color,2)+line(px-5,b,px+5,b,color,2)+circ(px,(a+b)/2,4.5,color,'white',1,at('move'))+(interactive?circ(px,a,5,'white',color,1.7,at('min'))+circ(px,b,5,'white',color,1.7,at('max'))+circ(px,a,8,'transparent','none',0,at('min'))+circ(px,b,8,'transparent','none',0,at('max')):'')+'</g>'
}
function buildComparison(interactive=true){
  const W=1240,M=24,RW=W-2*M,X0=275,X1=1195,TW=X1-X0;
  const titleLines=wrapText(state.comparisonTitle,68).length;
  let body=tx(M,36+(titleLines-1)*16,state.comparisonTitle,'title','start',68,34),y=72+(titleLines-1)*34;
  for(const s of [state.subtitle,state.note,'Connected tracks denote continua; separate cells indicate discrete levels or categories.'].filter(Boolean)){
    const lines=wrapText(s,145);body+=tx(M,y+(lines.length-1)*8,s,'small-svg','start',145,17);y+=lines.length*17+7
  }
  let lx=M,ly=y+12;
  for(const p of state.paradigms){const w=Math.max(115,p.name.length*8.2+45);if(lx+w>W-M&&lx>M){lx=M;ly+=25}body+=circ(lx+7,ly,6,p.color,'white',1)+tx(lx+19,ly,p.name,'legend','start');lx+=w}
  y=ly+30;
  for(const section of ['purpose','core']){
    if(section==='core'){body+=tx(M,y+6,'Core properties','section','start');y+=26}
    for(const g of sectionGroups(section)){
      const ds=dimsFor(g).filter(d=>d.type!=='evidence');if(!ds.length)continue;
      body+=tx(M,y+12,g.name,'section','start',65,20);y+=30;
      for(const d of ds){
        const n=d.anchors.length,ordered=d.type==='ordinal'||d.type==='continuum',num=state.paradigms.length;
        const dotRegion=Math.max(24,num*14+8),labelMax=d.type==='continuum'?30:Math.max(8,Math.floor(TW/Math.max(n,1)/6.7));
        const labelLines=Math.max(1,...d.anchors.map(a=>wrapText(a,labelMax).length)),labelY=y+dotRegion+20;
        const h=Math.max(76,dotRegion+labelLines*14+30,wrapText(d.label,26).length*17+38);
        let row=rect(M,y,RW,h,'white',COLORS.rule,5);
        row+=rect(M,y,234,h,COLORS.band,'none',5,'cellbg')+rect(M+227,y,7,h,COLORS.band,'none',0)+line(M+234,y,M+234,y+h,COLORS.rule);
        const label=tx(M+14,y+h/2-8,d.label,'rowlabel','start',26,16)+tx(M+14,y+h/2+Math.max(13,wrapText(d.label,26).length*8),TYPE_NAMES[d.type],'rowtype','start',28,13);
        row+=interactive?'<g role="button" tabindex="0" data-def="'+d.id+'">'+label+'</g>':label;
        const cy=y+dotRegion/2+6,active=activeP();
        const canPlace=interactive&&placementMode!=='remove'&&active&&(d.type==='multi'||!has(val(active.id,d.id)));
        const apy=active?cy+(state.paradigms.findIndex(p=>p.id===active.id)-(num-1)/2)*14:cy;
        if(canPlace)row+='<g data-place="1" data-d="'+d.id+'" data-p="'+active.id+'" data-py="'+apy+'" data-start="'+X0+'" data-end="'+X1+'" data-cross="'+apy+'"><rect class="placehit" x="'+(X0-12)+'" y="'+(y+2)+'" width="'+(TW+24)+'" height="'+(h-4)+'" rx="3" fill="transparent"/></g>';
        row+='<g pointer-events="none">';
        if(d.type==='continuum'){row+=line(X0,cy,X1,cy,COLORS.strong,1.5);for(let i=1;i<=7;i++){const xx=X0+frac(d,i)*TW;row+=line(xx,cy-4,xx,cy+4,COLORS.strong,.9)}}
        else{for(let i=1;i<n;i++){const x=X0+(d.type==='ordinal'?(i-.5)/(n-1):i/n)*TW;row+=line(x,y+7,x,y+h-7,COLORS.rule,.8)}}
        d.anchors.forEach((a,i)=>{const f=d.type==='continuum'?i/(n-1):frac(d,i),xx=X0+f*TW;const align=ordered&&i===0?'start':ordered&&i===n-1?'end':'middle';row+=tx(xx,labelY+(labelLines-1)*7,a,'anchor',align,labelMax,14)});
        row+='</g>';
        state.paradigms.forEach((p,pi)=>{
          const v=val(p.id,d.id);if(!has(v))return;
          const py=cy+(pi-(num-1)/2)*14,axis={orient:'x',start:X0,end:X1,cross:py};
          if(d.type==='continuum'&&isRange(v)){const r=normRange(v);row+=rangeMarkup(X0+frac(d,r.min)*TW,X0+frac(d,r.max)*TW,py,p.color,d.id,p.id,interactive,axis)}
          else if(d.type==='multi'){for(const i of categorySet(v))if(i>=0&&i<n)row+='<g data-mark="1"><title>'+esc(p.name+': '+d.anchors[i])+'</title>'+circ(X0+frac(d,i)*TW,py,5.6,p.color,'white',1.3,interactive?dragAttrs('multi',d,p,axis,i):'')+'</g>'}
          else if(typeof v==='number')row+='<g data-mark="1"><title>'+esc(p.name+': '+valueText(d,v))+'</title>'+circ(X0+frac(d,v)*TW,py,6,p.color,'white',1.5,interactive?dragAttrs('point',d,p,axis):'')+'</g>'
        });
        body+=row;y+=h+6
      }
      y+=18
    }
  }
  return svgWrap(body,W,y+8,'Comparison of VEP properties').replace('<svg id="graphic"',interactive&&placementMode==='remove'?'<svg class="remove-mode" id="graphic"':'<svg id="graphic"')
}
function frameworkPlot(d,x,y,cw,h,interactive){
  const headerH=64,top=y+headerH+15,bottom=y+h-16,n=state.paradigms.length,mid=x+cw*.76;
  const spacing=Math.min(13,Math.max(3,(cw*.33-15)/Math.max(n-1,1)));
  const lane=i=>mid+(i-(n-1)/2)*spacing,anchorX=x+12,anchorWidth=Math.max(50,mid-x-n*spacing/2-20),anchorMax=Math.max(8,Math.floor(anchorWidth/6.9));
  const axisFor=i=>({orient:'y',start:top,end:bottom,cross:lane(i)}),yy=v=>top+frac(d,v)*(bottom-top);
  let body='';
  const titleMax=Math.max(10,Math.floor((cw-20)/9.2));
  body+=defGroup(d,rect(x+2,y+2,cw-4,headerH-4,'white','none',3,'cellbg')+tx(x+cw/2,y+headerH/2,d.label,'mini-title','middle',titleMax,19),interactive)+line(x+10,y+headerH,x+cw-10,y+headerH,COLORS.rule,.8);
  const ap=activeP();
  if(interactive&&placementMode!=='remove'&&ap&&(d.type==='multi'||!has(val(ap.id,d.id)))){
    body+='<g data-place="1" data-d="'+d.id+'" data-p="'+ap.id+'" '+axisAttrs(axisFor(state.paradigms.findIndex(p=>p.id===ap.id)))+'><rect class="placehit" x="'+(x+3)+'" y="'+(y+headerH+2)+'" width="'+(cw-6)+'" height="'+(h-headerH-4)+'" rx="3" fill="transparent"/></g>'
  }
  body+='<g pointer-events="none">';
  if(d.type==='continuum'){body+=line(mid,top,mid,bottom,COLORS.strong,1.2);for(let v=1;v<=7;v++){const cy=yy(v);body+=line(mid-8,cy,mid+8,cy,COLORS.strong,.85)}}
  else{for(let i=1;i<d.anchors.length;i++){const cy=top+(d.type==='ordinal'?(i-.5)/(d.anchors.length-1):i/d.anchors.length)*(bottom-top);body+=line(x+10,cy,x+cw-10,cy,COLORS.rule,.75)}}
  d.anchors.forEach((a,i)=>{const pt=d.type==='continuum'?i===0?1:7:i;body+=tx(anchorX,yy(pt),a,'mini-anchor','start',anchorMax,13.5)});
  body+='</g>';
  state.paradigms.forEach((p,i)=>{
    const v=val(p.id,d.id);if(!has(v))return;
    const axis=axisFor(i),px=axis.cross;
    if(d.type==='continuum'&&isRange(v)){const r=normRange(v);body+=vRangeMarkup(yy(r.min),yy(r.max),px,p.color,d.id,p.id,interactive,axis)}
    else if(d.type==='multi'){for(const cat of categorySet(v))if(cat>=0&&cat<d.anchors.length)body+='<g data-mark="1"><title>'+esc(p.name+': '+d.anchors[cat])+'</title>'+circ(px,yy(cat),5.6,p.color,'white',1.3,interactive?dragAttrs('multi',d,p,axis,cat):'')+'</g>'}
    else if(typeof v==='number')body+='<g data-mark="1"><title>'+esc(p.name+': '+valueText(d,v))+'</title>'+circ(px,yy(v),6,p.color,'white',1.4,interactive?dragAttrs('point',d,p,axis):'')+'</g>'
  });
  return body
}
function buildFrameworkComparison(interactive=true){
  const W=1440,M=24,RW=W-2*M,LW=330,CW=RW-LW;let y=74;
  const titleLines=wrapText(state.comparisonTitle,76).length;
  let body=tx(W/2,36+(titleLines-1)*16,state.comparisonTitle,'title','middle',76,34);y+=(titleLines-1)*34;
  for(const s of [state.subtitle,state.note,'Connected tracks denote continua; separate cells indicate discrete levels or categories.'].filter(Boolean)){
    const lines=wrapText(s,162);body+=tx(M,y+(lines.length-1)*8,s,'small-svg','start',162,17);y+=lines.length*17+6
  }
  let lx=M,ly=y+13;
  for(const p of state.paradigms){const w=Math.max(115,p.name.length*8.2+45);if(lx+w>W-M&&lx>M){lx=M;ly+=25}body+=circ(lx+7,ly,6,p.color,'white',1)+tx(lx+19,ly,p.name,'legend','start');lx+=w}
  y=ly+32;
  for(const section of ['purpose','core','secondary']){
    const gs=sectionGroups(section).filter(g=>dimsFor(g).length);if(!gs.length)continue;
    if(section!=='purpose'){body+=tx(M,y+10,sections[section],'section','start');y+=30}
    if(section==='secondary'){
      const ds=gs.flatMap(dimsFor),cw=(RW-(ds.length-1)*12)/Math.max(1,ds.length),h=70;
      ds.forEach((d,i)=>{const x=M+i*(cw+12);body+=defGroup(d,rect(x,y,cw,h,COLORS.band,COLORS.rule,6,'cellbg')+tx(x+cw/2,y+h/2,d.label,'group','middle',Math.max(10,Math.floor(cw/10)),20),interactive)});
      y+=h+12;continue
    }
    for(const g of gs){
      const ds=dimsFor(g).filter(d=>d.type!=='evidence');if(!ds.length)continue;
      const special=section==='purpose'&&ds.length===1&&['continuum','multi','category'].includes(ds[0].type);
      const cw=CW/ds.length,maxLevels=Math.max(5,...ds.map(d=>d.type==='continuum'?7:d.anchors.length));
      const h=special?Math.max(98,state.paradigms.length*14+56):Math.max(236,64+maxLevels*32+18);
      body+=rect(M,y,RW,h,COLORS.card,COLORS.rule,6)+rect(M,y,LW,h,section==='purpose'?COLORS.soft:COLORS.band,'none',6)+rect(M+LW-7,y,7,h,section==='purpose'?COLORS.soft:COLORS.band,'none',0)+line(M+LW,y,M+LW,y+h,COLORS.strong,1);
      body+=special?defGroup(ds[0],tx(M+20,y+h/2,g.name,'group','start',28,21),interactive):tx(M+20,y+h/2,g.name,'group','start',28,21);
      ds.forEach((d,i)=>{
        const x=M+LW+cw*i;
        if(special){
          const num=d.anchors.length,cellW=cw/num,cy=y+(h+36)/2,sp=Math.min(13,(cellW-20)/Math.max(1,state.paradigms.length)),xx=v=>x+frac(d,v)*cw;
          const ap=activeP();
          if(d.type==='multi'||d.type==='category'){
            if(interactive&&placementMode!=='remove'&&ap)body+='<g data-place="1" data-d="'+d.id+'" data-p="'+ap.id+'" '+axisAttrs({orient:'x',start:x,end:x+cw,cross:cy})+'><rect class="placehit" x="'+(x+3)+'" y="'+(y+3)+'" width="'+(cw-6)+'" height="'+(h-6)+'" rx="3" fill="transparent"/></g>';
            body+='<g pointer-events="none">';d.anchors.forEach((a,ci)=>{if(ci)body+=line(x+cellW*ci,y+10,x+cellW*ci,y+h-10,COLORS.rule,1);body+=tx(xx(ci),y+26,a,'mini-title','middle',Math.max(12,Math.floor((cellW-20)/9.2)),18)});body+='</g>';
            state.paradigms.forEach((p,pi)=>{const v=val(p.id,d.id);if(!has(v))return;const py=cy+(pi-(state.paradigms.length-1)/2)*sp,ax={orient:'x',start:x,end:x+cw,cross:py};categorySet(v).forEach(cat=>{if(cat>=0&&cat<num)body+='<g data-mark="1"><title>'+esc(p.name+': '+d.anchors[cat])+'</title>'+circ(xx(cat),py,6,p.color,'white',1.4,interactive?dragAttrs(d.type==='multi'?'multi':'point',d,p,ax,d.type==='multi'?cat:null):'')+'</g>'})})
          }else{
            const s=x+cw*.3,e=x+cw*.7,midY=y+h/2,lx2=v=>s+frac(d,v)*(e-s);
            if(interactive&&placementMode!=='remove'&&ap&&!has(val(ap.id,d.id)))body+='<g data-place="1" data-d="'+d.id+'" data-p="'+ap.id+'" '+axisAttrs({orient:'x',start:s,end:e,cross:midY})+'><rect class="placehit" x="'+(x+3)+'" y="'+(y+3)+'" width="'+(cw-6)+'" height="'+(h-6)+'" rx="3" fill="transparent"/></g>';
            body+='<g pointer-events="none">'+line(s,midY,e,midY,COLORS.strong,1.3)+tx(x+cw*.14,midY,d.anchors[0],'label','middle',22,18)+tx(x+cw*.86,midY,d.anchors[1],'label','middle',22,18)+'</g>';
            state.paradigms.forEach((p,pi)=>{const v=val(p.id,d.id);if(!has(v))return;const py=midY+(pi-(state.paradigms.length-1)/2)*13,ax={orient:'x',start:s,end:e,cross:py};if(isRange(v)){const r=normRange(v);body+=rangeMarkup(lx2(r.min),lx2(r.max),py,p.color,d.id,p.id,interactive,ax)}else if(typeof v==='number')body+='<g data-mark="1">'+circ(lx2(v),py,6,p.color,'white',1.5,interactive?dragAttrs('point',d,p,ax):'')+'</g>'})
          }
        }else{body+=frameworkPlot(d,x,y,cw,h,interactive)}
        if(i>0)body+=line(x,y+12,x,y+h-12,COLORS.rule,1)
      });
      y+=h+10
    }
    y+=10
  }
  return svgWrap(body,W,y+6,'Framework-aligned comparison').replace('<svg id="graphic"',interactive&&placementMode==='remove'?'<svg class="remove-mode" id="graphic"':'<svg id="graphic"')
}
function buildChartComparison(interactive=true){return comparisonLayout==='framework'?buildFrameworkComparison(interactive):buildComparison(interactive)}
function opts(items,cur){return items.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(cur)===String(v)?'selected':'')+'>'+esc(l)+'</option>').join('')}
function viewHead(title,desc='',actions=''){return '<div class="viewhead"><div><h2>'+esc(title)+'</h2>'+(desc?'<p class="muted">'+esc(desc)+'</p>':'')+'</div><div class="actions">'+actions+'</div></div>'}
const exportActions=()=>'<button class="btn" data-action="export-svg">Download SVG</button><button class="btn" data-action="export-png">Download PNG</button>';
function definitionHtml(){
  const d=findD(selectedDim);if(!d)return '<h3>Dimension definitions</h3><p class="muted" style="margin:6px 0 0">Select any dimension in the diagram to inspect its definition and classification criteria.</p>';
  const g=findG(d.groupId);
  return '<div class="def-top"><div><p class="meta-line">'+esc(g?.name||'')+' · '+esc(TYPE_NAMES[d.type])+'</p><h3>'+esc(d.label)+'</h3></div><button class="btn small" data-action="edit-selected" data-id="'+d.id+'">Edit definition</button></div><p style="margin:8px 0 0;max-width:78ch">'+esc(d.definition||'No definition recorded.')+'</p>'+(d.type==='evidence'?'<p class="muted" style="margin:8px 0 0">Record evidence for each paradigm in the Secondary properties section below.</p>':'<div class="anchor-grid">'+d.anchors.map((a,i)=>'<div class="anchor-card"><strong>'+(d.type==='ordinal'?(i+1)+'. ':'')+esc(a)+'</strong>'+(d.anchorNotes[i]?'<p>'+esc(d.anchorNotes[i])+'</p>':'')+'</div>').join('')+'</div>')
}
function evidenceHtml(){
  const ds=sectionGroups('secondary').flatMap(dimsFor);if(!ds.length)return '';
  return '<section style="margin-top:28px"><h2 style="font-size:22px;margin-bottom:4px">Secondary properties</h2><p class="muted" style="margin-bottom:14px">Document qualitative evidence and deployment considerations without collapsing them into a numeric score.</p>'+ds.map(d=>{
    const count=state.paradigms.reduce((n,p)=>n+evRecords(p.id,d.id).length,0);
    return '<details class="evidence" data-evidence-id="'+d.id+'" '+(expanded.has(d.id)?'open':'')+'><summary>'+esc(d.label)+' <span class="muted">· '+count+' record'+(count===1?'':'s')+'</span></summary><div class="evidence-inner"><p class="muted">'+esc(d.definition)+'</p>'+state.paradigms.map(p=>{
      const rs=evRecords(p.id,d.id);
      return '<div class="evidence-paradigm"><div class="evidence-title"><strong><span class="swatch" style="background:'+p.color+'"></span>'+esc(p.name)+'</strong><button class="btn small" data-action="add-record" data-pid="'+p.id+'" data-did="'+d.id+'">+ Add record</button></div>'+(rs.length?rs.map((rec,i)=>'<div class="record"><div class="record-title"><span class="muted small">Record '+(i+1)+'</span><button class="btn small danger" data-action="delete-record" data-pid="'+p.id+'" data-did="'+d.id+'" data-index="'+i+'">Remove</button></div><div class="record-fields">'+d.fields.map(f=>'<label class="field">'+esc(f.label)+'<textarea data-set="evidence" data-pid="'+p.id+'" data-did="'+d.id+'" data-index="'+i+'" data-field="'+f.id+'" placeholder="Not recorded">'+esc(rec[f.id]||'')+'</textarea></label>').join('')+'</div></div>').join(''):'<p class="muted small" style="margin:8px 0 0">No evidence recorded.</p>')+'</div>'
    }).join('')+'</div></details>'
  }).join('')+'</section>'
}
function renderOverview(){return viewHead('Framework overview','Select any dimension in the plate below to inspect its definition and anchors.',exportActions())+'<div class="chart-shell" id="graphic-shell">'+buildOverview()+'</div><section class="panel" id="definition-panel" aria-live="polite">'+definitionHtml()+'</section>'}
function toolHelp(){return placementMode==='remove'?'Click any dot, category marker, or range to remove it.':placementMode==='range'?'Drag on a continuum row to draw a range. Drag endpoints to resize.':'Click or drag to place markers, toggle categories, or reposition ranges.'}
function renderCompare(){
  const active=activeP();
  const bar='<div class="placementbar"><label>Layout <select data-set="comparison-layout">'+opts([['framework','Framework-aligned'],['detailed','Detailed dot strips']],comparisonLayout)+'</select></label><label>Active paradigm <select data-set="active-paradigm">'+(state.paradigms.length?opts(state.paradigms.map(p=>[p.id,p.name]),active?.id):'<option value="">None</option>')+'</select></label><label>Tool <select data-set="placement-mode">'+opts([['dot','Dot / move'],['range','Range'],['remove','Remove']],placementMode)+'</select></label><span id="tool-help" class="muted small">'+esc(toolHelp())+'</span></div>';
  return viewHead('Compare paradigms','Interact directly with markers on the comparative plate.',exportActions()+'<button class="btn primary" data-view="data">Edit data table</button>')+bar+(state.migrationNote?'<div class="note">'+esc(state.migrationNote)+'</div>':'')+'<div class="chart-shell" id="graphic-shell">'+buildChartComparison()+'</div><section class="panel" id="definition-panel">'+definitionHtml()+'</section>'+evidenceHtml()
}
function rangeStr(v){return isRange(v)?v.min===v.max?String(v.min):v.min+'-'+v.max:has(v)?String(v):''}
function parseRange(s){s=s.trim();if(!s)return null;const m=s.match(/^([1-7])\\s*(?:[-–—:]\\s*([1-7]))?$/);if(!m)return undefined;const a=+m[1];return m[2]?normRange({min:a,max:+m[2]}):a}
function renderData(){
  let html=viewHead('Data table','Leave cells blank when unclassified. Continuum ranges use formats such as 2-6.','<button class="btn" data-view="compare">View comparison</button>');
  html+='<div class="panel" style="padding:0;overflow:hidden"><div class="table-scroll" style="border:0"><table class="data-table"><thead><tr><th>Dimension</th>'+state.paradigms.map(p=>'<th><span class="swatch" style="background:'+p.color+'"></span>'+esc(p.name)+'</th>').join('')+'</tr></thead><tbody>';
  for(const g of [...sectionGroups('purpose'),...sectionGroups('core')]){
    const ds=dimsFor(g).filter(d=>d.type!=='evidence');if(!ds.length)continue;
    html+='<tr class="grouprow"><td colspan="'+(state.paradigms.length+1)+'">'+esc(g.name)+'</td></tr>';
    for(const d of ds){
      html+='<tr><td><strong>'+esc(d.label)+'</strong><br><span class="muted small">'+esc(TYPE_NAMES[d.type])+'</span></td>'+state.paradigms.map(p=>{
        const v=val(p.id,d.id),at='data-pid="'+p.id+'" data-did="'+d.id+'"';
        if(d.type==='continuum')return '<td><input class="mono" type="text" data-set="scale-cell" '+at+' value="'+esc(rangeStr(v))+'" placeholder="1–7 or 2–6"></td>';
        if(d.type==='multi')return '<td><div class="multi">'+d.anchors.map((a,i)=>'<label><input type="checkbox" data-set="multi-cell" '+at+' value="'+i+'" '+(categorySet(v).includes(i)?'checked':'')+'> '+esc(a)+'</label>').join('')+'</div></td>';
        return '<td><select data-set="category-cell" '+at+'><option value="">Not classified</option>'+opts(d.anchors.map((a,i)=>[i,(d.type==='ordinal'?(i+1)+'. ':'')+a]),has(v)?v:'')+'</select></td>'
      }).join('')+'</tr>'
    }
  }
  return html+'</tbody></table></div></div>'+evidenceHtml()
}
function renderDimensions(){
  let html=viewHead('Edit dimensions','Shared schema across the overview, comparison plates, and data table.','<button class="btn primary" data-action="add-group">+ Add group</button>');
  html+='<section class="panel"><div class="row"><label class="field grow">Framework title<input type="text" data-set="title" value="'+esc(state.title)+'"></label><label class="field grow">Comparison title<input type="text" data-set="comparisonTitle" value="'+esc(state.comparisonTitle)+'"></label></div><div class="row"><label class="field grow">Comparison subtitle<textarea data-set="subtitle">'+esc(state.subtitle)+'</textarea></label><label class="field grow">Optional note<textarea data-set="note">'+esc(state.note)+'</textarea></label></div></section>';
  for(const g of state.groups){
    const ds=dimsFor(g),types=g.section==='secondary'?['evidence']:['continuum','ordinal','category','multi'];
    html+='<section class="group-editor"><div class="group-bar"><input type="text" data-set="gname" data-gid="'+g.id+'" value="'+esc(g.name)+'"><select data-set="gsection" data-gid="'+g.id+'">'+opts(Object.entries(sections),g.section)+'</select><button class="btn small" data-action="add-dim" data-gid="'+g.id+'">+ Dimension</button><button class="btn small danger" data-action="delete-group" data-gid="'+g.id+'">Delete group</button></div>';
    for(const d of ds){
      html+='<div class="dimension-editor" id="edit-'+d.id+'"><div class="fields"><label class="field">Dimension name<input data-set="dlabel" data-did="'+d.id+'" value="'+esc(d.label)+'"></label><label class="field">Classification type<select data-set="dtype" data-did="'+d.id+'">'+opts(types.map(t=>[t,TYPE_NAMES[t]]),d.type)+'</select></label>'+(d.type==='evidence'?'<label class="field">Evidence fields (one per line)<textarea data-set="dfields" data-did="'+d.id+'">'+esc(d.fields.map(f=>f.label).join('\\n'))+'</textarea></label>':'<label class="field">Anchors / categories (one per line)<textarea data-set="danchors" data-did="'+d.id+'">'+esc(d.anchors.join('\\n'))+'</textarea></label>')+'</div><div class="desc-fields"><label class="field">Definition<textarea data-set="ddefinition" data-did="'+d.id+'">'+esc(d.definition)+'</textarea></label>'+(d.type==='evidence'?'':'<label class="field">Anchor descriptions (one per line)<textarea data-set="dnotes" data-did="'+d.id+'">'+esc(d.anchors.map((_,i)=>d.anchorNotes[i]||'').join('\\n'))+'</textarea></label>')+'</div><div class="actions" style="margin-top:10px"><button class="btn small danger" data-action="delete-dim" data-did="'+d.id+'">Remove dimension</button></div></div>'
    }
    html+='</section>'
  }
  return html
}
function renderParadigms(){return viewHead('Edit paradigms','Each paradigm represents one colored series across the framework.','<button class="btn primary" data-action="add-paradigm">+ Add paradigm</button>')+'<section class="panel">'+(state.paradigms.length?state.paradigms.map(p=>'<div class="row"><input type="color" data-set="pcolor" data-pid="'+p.id+'" value="'+p.color+'"><input type="text" class="grow" data-set="pname" data-pid="'+p.id+'" value="'+esc(p.name)+'"><button class="btn small danger" data-action="delete-paradigm" data-pid="'+p.id+'">Remove</button></div>').join(''):'<div class="empty">No paradigms configured.</div>')+'</section>'}
function renderJson(){return viewHead('Import / Export','Download or import the portable JSON schema, or reset to the published baseline.')+'<section class="panel"><div class="actions" style="margin-bottom:16px"><button class="btn primary" data-action="export-json">Download JSON</button><label class="btn" for="load-json">Import JSON</label><input type="file" id="load-json" accept=".json,application/json" hidden><button class="btn danger" data-action="reset">Reset to published baseline</button></div><label class="field">Current configuration<textarea class="jsonbox" readonly>'+esc(JSON.stringify(state,null,2))+'</textarea></label></section>'}
function validateV4(raw){if(!raw||raw.schemaVersion!==4||!Array.isArray(raw.groups)||!Array.isArray(raw.dimensions)||!Array.isArray(raw.paradigms))throw Error('Expected a valid v4 VEPF configuration.');return raw}
function render(keep=true){const y=window.scrollY;document.querySelectorAll('details[data-evidence-id]').forEach(el=>{if(el.open)expanded.add(el.dataset.evidenceId);else expanded.delete(el.dataset.evidenceId)});document.querySelectorAll('.nav button[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===activeView));if(activeView==='overview'||activeView==='compare')lastGraphic=activeView;$('#view').innerHTML=({overview:renderOverview,compare:renderCompare,data:renderData,dimensions:renderDimensions,paradigms:renderParadigms,json:renderJson}[activeView])();window.scrollTo(0,keep?y:0);if(activeView==='json')$('#load-json')?.addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{const next=validateV4(JSON.parse(await f.text()));state=next;selectedDim=null;persist();activeView='overview';render(false)}catch(err){setStatus('Import failed: '+err.message)}finally{e.target.value=''}})}
function refreshGraphic(){const sh=$('#graphic-shell');if(activeView==='compare'&&sh){const sx=sh.scrollLeft;sh.innerHTML=buildChartComparison();sh.scrollLeft=sx}}
function dl(name,blob){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function exportGraphic(type){const m=lastGraphic==='overview'?buildOverview(false):buildChartComparison(false),n=lastGraphic==='overview'?'vepf-overview':'vepf-comparison';if(type==='svg'){dl(n+'.svg',new Blob(['<?xml version="1.0" encoding="UTF-8"?>\\n',m],{type:'image/svg+xml;charset=utf-8'}));return}const u=URL.createObjectURL(new Blob([m],{type:'image/svg+xml;charset=utf-8'})),im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width*3;c.height=im.height*3;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>{if(b)dl(n+'.png',b);URL.revokeObjectURL(u)},'image/png')};im.src=u}
function clearDim(id){for(const p of state.paradigms){delete state.values[p.id]?.[id];delete state.evidence[p.id]?.[id]}}
document.addEventListener('click',e=>{
  const nav=e.target.closest('[data-view]');if(nav){activeView=nav.dataset.view;render(false);return}
  const def=e.target.closest('[data-def]');if(def){selectedDim=def.dataset.def;const el=$('#definition-panel');if(el){el.innerHTML=definitionHtml();el.scrollIntoView({behavior:'smooth',block:'nearest'})}return}
  const b=e.target.closest('button[data-action]');if(!b)return;
  const a=b.dataset.action,{gid,did,pid,index,id}=b.dataset;
  if(a==='export-svg'||a==='export-png'){exportGraphic(a.slice(7));return}
  if(a==='export-json'){dl('vepf-config.json',new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));return}
  if(a==='edit-selected'){activeView='dimensions';render(false);document.getElementById('edit-'+id)?.scrollIntoView({behavior:'smooth',block:'center'});return}
  if(a==='reset'){localStorage.removeItem(storageKey);state=deep(INITIAL_STATE);selectedDim=null;activeView='overview';render(false);setStatus('Restored published baseline.');return}
  if(a==='add-group')state.groups.push({id:uid('g'),name:'New group',section:'core'});
  else if(a==='delete-group'){state.dimensions.filter(d=>d.groupId===gid).forEach(d=>clearDim(d.id));state.dimensions=state.dimensions.filter(d=>d.groupId!==gid);state.groups=state.groups.filter(g=>g.id!==gid)}
  else if(a==='add-dim'){const g=findG(gid);if(!g)return;state.dimensions.push(g.section==='secondary'?{id:uid('d'),groupId:gid,label:'New property',type:'evidence',anchors:[],definition:'',anchorNotes:[],fields:[{id:'notes',label:'Notes / evidence'}]}:{id:uid('d'),groupId:gid,label:'New dimension',type:'continuum',anchors:['Low','High'],definition:'',anchorNotes:[],fields:[]})}
  else if(a==='delete-dim'){clearDim(did);state.dimensions=state.dimensions.filter(d=>d.id!==did)}
  else if(a==='add-paradigm'){const p={id:uid('p'),name:'New paradigm',color:PALETTE[state.paradigms.length%PALETTE.length]};state.paradigms.push(p);state.values[p.id]={}}
  else if(a==='delete-paradigm'){state.paradigms=state.paradigms.filter(p=>p.id!==pid);delete state.values[pid];delete state.evidence[pid]}
  else if(a==='add-record'){const d=findD(did);if(!d)return;expanded.add(did);setRecords(pid,did,[...evRecords(pid,did),Object.fromEntries(d.fields.map(f=>[f.id,'']))])}
  else if(a==='delete-record'){setRecords(pid,did,evRecords(pid,did).filter((_,i)=>i!==+index))}
  else return;
  persist();render()
});
document.addEventListener('change',e=>{
  const el=e.target,a=el.dataset.set;if(!a)return;
  if(a==='comparison-layout'){comparisonLayout=el.value;refreshGraphic();return}
  if(a==='active-paradigm'){activeParadigm=el.value;refreshGraphic();return}
  if(a==='placement-mode'){placementMode=el.value;const h=$('#tool-help');if(h)h.textContent=toolHelp();refreshGraphic();return}
  const {gid,did,pid,index,field}=el.dataset,d=findD(did),g=findG(gid),p=findP(pid);let rerender=false;
  if(['title','comparisonTitle','subtitle','note'].includes(a))state[a]=el.value;
  else if(a==='gname'&&g)g.name=el.value.trim()||'Unnamed group';
  else if(a==='gsection'&&g){g.section=el.value;for(const x of dimsFor(g)){clearDim(x.id);if(g.section==='secondary'){x.type='evidence';x.anchors=[];x.fields=[{id:'notes',label:'Notes / evidence'}]}else if(x.type==='evidence'){x.type='continuum';x.anchors=['Low','High'];x.fields=[]}}rerender=true}
  else if(a==='dlabel'&&d)d.label=el.value.trim()||'Unnamed dimension';
  else if(a==='ddefinition'&&d)d.definition=el.value;
  else if(a==='dnotes'&&d)d.anchorNotes=el.value.split('\\n').slice(0,d.anchors.length);
  else if(a==='dtype'&&d){clearDim(d.id);d.type=el.value;if(d.type==='continuum')d.anchors=[d.anchors[0]||'Low',d.anchors[d.anchors.length-1]||'High'];else if(d.anchors.length<2)d.anchors=['Category 1','Category 2'];rerender=true}
  else if(a==='danchors'&&d){const an=el.value.split('\\n').map(s=>s.trim()).filter(Boolean);if((d.type==='continuum'&&an.length===2)||(d.type!=='continuum'&&an.length>=2)){clearDim(d.id);d.anchors=an;rerender=true}}
  else if(a==='dfields'&&d){const ls=el.value.split('\\n').map(s=>s.trim()).filter(Boolean);if(ls.length){d.fields=ls.map(l=>d.fields.find(f=>f.label===l)||{id:uid('field'),label:l});rerender=true}}
  else if(a==='pname'&&p)p.name=el.value.trim()||'Unnamed paradigm';
  else if(a==='pcolor'&&p&&isHex(el.value))p.color=el.value;
  else if(a==='scale-cell'&&d){const v=parseRange(el.value);if(v===undefined){setStatus('Enter an integer 1–7 or a range such as 2-6.');el.value=rangeStr(val(pid,did));return}setVal(pid,did,v);el.value=rangeStr(v)}
  else if(a==='category-cell'&&d)setVal(pid,did,el.value===''?null:+el.value);
  else if(a==='multi-cell'&&d){const arr=categorySet(val(pid,did));setVal(pid,did,el.checked?[...new Set([...arr,+el.value])].sort((x,y)=>x-y):arr.filter(n=>n!==+el.value))}
  else if(a==='evidence'&&d){const rs=evRecords(pid,did);if(rs[+index])rs[+index][field]=el.value}
  else return;
  persist();if(rerender)render()
});
function axisFromHit(hit){return{orient:hit.dataset.axis||'x',start:+hit.dataset.start,end:+hit.dataset.end,cross:+hit.dataset.cross}}
function pointerValue(svg,d,e,axis){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(svg.getScreenCTM().inverse());return nearest(d,clamp(((axis.orient==='y'?q.y:q.x)-axis.start)/(axis.end-axis.start),0,1))}
function computeDragValue(mode,initial,start,now){if(mode==='new-range')return normRange({min:start,max:now});if(mode==='min')return{min:Math.min(now,initial.max),max:initial.max};if(mode==='max')return{min:initial.min,max:Math.max(now,initial.min)};if(mode==='move'){const dl2=clamp(now-start,1-initial.min,7-initial.max);return{min:initial.min+dl2,max:initial.max+dl2}}return now}
document.addEventListener('pointerdown',e=>{
  if(activeView!=='compare'||drag||e.button!==0)return;
  const hit=e.target.closest?.('[data-drag],[data-place]');if(!hit)return;
  const {d:did,p:pid}=hit.dataset,d=findD(did),svg=hit.closest('svg');if(!d||!svg||!findP(pid))return;
  const isNew=hit.hasAttribute('data-place');
  if(placementMode==='remove'){if(!isNew){e.preventDefault();const init=val(pid,did);if(d.type==='multi'&&hit.dataset.category!==undefined)setVal(pid,did,categorySet(init).filter(i=>i!==+hit.dataset.category));else setVal(pid,did,null);persist();refreshGraphic()}return}
  const axis=axisFromHit(hit),start=pointerValue(svg,d,e,axis),initial=val(pid,did);
  if(isNew&&d.type==='multi'){const arr=categorySet(initial);setVal(pid,did,arr.includes(start)?arr.filter(i=>i!==start):[...arr,start].sort((a,b)=>a-b));e.preventDefault();persist();refreshGraphic();return}
  if(isNew&&has(initial))return;
  let mode=hit.dataset.drag||'point';
  if(d.type==='continuum'&&(placementMode==='range'||e.shiftKey)&&mode==='point')mode='new-range';
  const origin=mode==='new-range'&&!isNew&&typeof initial==='number'?initial:start;
  const preview=document.createElementNS('http://www.w3.org/2000/svg','g');preview.setAttribute('pointer-events','none');svg.appendChild(preview);
  const mark=hit.closest('[data-mark]');if(mark)mark.setAttribute('opacity','.22');
  e.preventDefault();try{svg.setPointerCapture(e.pointerId)}catch(_){}
  drag={svg,d,pid,axis,initial,start:origin,mode,preview,mark,pointer:e.pointerId,cat:hit.dataset.category===undefined?null:+hit.dataset.category,moved:false};
});
document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const now=pointerValue(drag.svg,drag.d,e,drag.axis);if(now!==drag.start)drag.moved=true;
  const v=computeDragValue(drag.mode,drag.initial,drag.start,now),color=findP(drag.pid)?.color||COLORS.accent;
  const pos=i=>drag.axis.start+frac(drag.d,i)*(drag.axis.end-drag.axis.start);
  drag.preview.innerHTML=drag.axis.orient==='y'?(isRange(v)?vRangeMarkup(pos(v.min),pos(v.max),drag.axis.cross,color):circ(drag.axis.cross,pos(v),6.5,color,'white',1.8)):(isRange(v)?rangeMarkup(pos(v.min),pos(v.max),drag.axis.cross,color):circ(pos(v),drag.axis.cross,6.5,color,'white',1.8));
});
document.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const {d,pid,initial,mode,start,cat,moved}=drag,now=pointerValue(drag.svg,d,e,drag.axis);
  let v=computeDragValue(mode,initial,start,now);
  if(mode==='multi'){const arr=categorySet(initial).filter(i=>i!==cat);v=moved||now!==start?[...new Set([...arr,now])].sort((a,b)=>a-b):arr}
  if(isRange(v)&&v.min===v.max)v=v.min;
  drag=null;setVal(pid,d.id,v);persist();refreshGraphic()
});
document.addEventListener('pointercancel',e=>{if(drag&&drag.pointer===e.pointerId){drag=null;refreshGraphic()}});
render(false);
</script>
</body>
</html>`;
}
