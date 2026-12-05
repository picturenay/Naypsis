// ==UserScript==
// @name         NayPsis Overlay
// @namespace    naypsis.overlay
// @version      1.12.8
// @description  Horario y calendario institucional desde NayPsis Core
// @match        https://snd.napsis.cl/fesantamaria/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      accounts.google.com
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/picturenay/Naypsis/main/overlay.meta.js
// @downloadURL  https://raw.githubusercontent.com/picturenay/Naypsis/main/overlay.user.js
// ==/UserScript==
// NayPsis navigation shell v1.12.8. Uses the actual menu of the current NAPSIS session.
(()=>{'use strict';
if(window!==top||location.hostname!=='snd.napsis.cl')return;
const base='/fesantamaria/',home=base+'home_dashboard/index.phtml';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const route=()=>/^\/fesantamaria\/home_dashboard\/index\.phtml\/?$/.test(location.pathname)?'home':/^\/fesantamaria\/librov\/notas_v2\/index\.phtml\/?$/.test(location.pathname)?'notes':/^\/fesantamaria\/librov\/anot_r\/index\.phtml\/?$/.test(location.pathname)?'ann':'native';
const doc=document,html=doc.documentElement;let rail,shadow,body,burger,modeLabel,originalButton,style,source=null,cell=null,layoutTable=null,frame=null,oldMode=false,collapsed=!!GM_getValue('naypsis.nav.collapsed.v1',false),finger='',tree=[],expanded=new Set(),search='',topY=65,returnButton;
const node=(tag,text,cls)=>{const x=doc.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const attr=(e,k,v)=>{if(e&&e.getAttribute(k)!==v)e.setAttribute(k,v);};
const prop=(e,k,v)=>{if(e.style.getPropertyValue(k)!==v)e.style.setProperty(k,v);};
function clearMarks(){for(const x of [cell,layoutTable,frame])if(x)x.removeAttribute('data-nay-nav-part');cell=layoutTable=frame=null;html.removeAttribute('data-nay-nav');}
function readTree(root){function walk(parent){const out=[];for(const child of parent.children){if(child.matches('.dTreeNode')){const a=[...child.querySelectorAll('a')].find(x=>x.matches('.node,.nodeSel')&&x.textContent.trim())||[...child.querySelectorAll('a')].find(x=>x.textContent.trim());if(!a)continue;const name=a.textContent.replace(/\s+/g,' ').trim();if(!name)continue;const clip=child.nextElementSibling?.matches('.clip')?child.nextElementSibling:child.querySelector('.clip');const kids=clip?walk(clip):[];const h=a.getAttribute('href')||'';out.push({name,a,kids,group:!!clip||!h||/^javascript:|^#$/i.test(h),href:h});}else if(!child.matches('.clip'))out.push(...walk(child));}return out;}return walk(root);}
function sig(items){return JSON.stringify(items.map(x=>[x.name,x.href,x.group,sig(x.kids)]));}
function navHome(k){const h=k==='today'?'':'#naypsis-'+k;if(route()==='home'){if(k==='today'&&!location.hash)window.dispatchEvent(new Event('naypsis-nav-home'));else location.hash=h; }else location.assign(home+h);}
function renderMenu(){if(!body)return;body.replaceChildren();const shortcuts=node('div',undefined,'shortcuts');for(const [key,label] of [['today','Inicio'],['eval','Calendario'],['week','Semana']]){const b=node('button',label,'shortcut');b.type='button';b.onclick=()=>navHome(key);shortcuts.append(b);}body.append(shortcuts);const render=(items,parent,path=[])=>{for(const item of items){const full=[...path,item.name],id=full.join(' > '),q=norm(search);const matches=x=>norm(x.name).includes(q)||x.kids.some(matches);if(q&&!matches(item)&&!norm(path.join(' ')).includes(q))continue;const active=(()=>{try{const u=new URL(item.href,location.href);return /^https?:$/.test(u.protocol)&&u.pathname===location.pathname;}catch{return false;}})();if(item.group){const d=node('details');d.open=!!q||expanded.has(id)||item.kids.some(x=>{try{return new URL(x.href,location.href).pathname===location.pathname;}catch{return false;}});const summary=node('summary',item.name);d.append(summary);d.ontoggle=()=>{if(search)return;if(d.open)expanded.add(id);else expanded.delete(id);};const sub=node('div',undefined,'children');render(item.kids,sub,full);if(!item.kids.length){const b=node('button','Abrir en menú original','leaf');b.onclick=()=>showOriginal(true);sub.append(b);}d.append(sub);parent.append(d);}else{const b=node('button',item.name,'leaf'+(active?' current':''));b.type='button';if(active)b.setAttribute('aria-current','page');b.onclick=()=>{if(!item.a.isConnected){refreshTree(true);return;} // Preserve NAPSIS handlers and targets; do not invent routes or bypass permissions.
item.a.click();};parent.append(b);}}};render(tree,body);if(!tree.length)body.append(node('p','Esperando el menú de esta sesión…'));}
function make(){if(rail?.isConnected)return;rail=node('aside');rail.id='naypsis-nav-shell';rail.style.cssText='position:fixed;left:0;bottom:0;z-index:2147483646;box-sizing:border-box;';shadow=rail.attachShadow({mode:'open'});const css=node('style');css.textContent=`*{box-sizing:border-box} :host{font:14px Arial,sans-serif;color:#e6edf6}.nav{height:100%;display:flex;flex-direction:column;background:#143d5c;border-right:1px solid #285474;overflow:hidden} .bar{display:flex;align-items:center;gap:8px;min-height:48px;padding:5px} button{font:inherit;cursor:pointer} .burger{width:34px;height:36px;flex:0 0 34px;border:1px solid #7191ab;border-radius:6px;background:#1d4e72;color:white;font-size:22px} strong{font-size:17px;white-space:nowrap} .wide{padding:0 9px 9px;display:flex;flex-direction:column;min-height:0;flex:1} .mode{font-size:11px;color:#c9dce9;margin:4px 1px 9px} input{width:100%;padding:9px;border:1px solid #9db5c8;border-radius:6px;font:inherit} .items{overflow:auto;flex:1;margin-top:8px;scrollbar-width:thin} .shortcuts{display:grid;gap:4px;margin-bottom:10px} .shortcut,.leaf,.native{border:0;border-radius:5px;color:#edf5fd;background:transparent;text-align:left;padding:8px;width:100%} .shortcut{background:#245575;font-weight:600} .leaf:hover,.shortcut:hover,summary:hover,.native:hover{background:#32688a} .current{background:#dceeff;color:#143d5c;font-weight:700} summary{cursor:pointer;padding:9px 4px;border-radius:5px;font-weight:600;overflow-wrap:anywhere} .children{padding-left:12px;border-left:1px solid #456d88;margin-left:5px} .leaf{font-size:13px;overflow-wrap:anywhere} .native{border:1px solid #7191ab;margin-top:8px;font-size:12px} [hidden]{display:none!important}`;const nav=node('div',undefined,'nav'),bar=node('div',undefined,'bar');burger=node('button','☰','burger');burger.type='button';burger.title='Mostrar u ocultar menú NayPsis';burger.setAttribute('aria-label',burger.title);burger.onclick=()=>{collapsed=!collapsed;GM_setValue('naypsis.nav.collapsed.v1',collapsed);layout();};const brand=node('strong','NayPsis');bar.append(burger,brand);const wide=node('div',undefined,'wide');modeLabel=node('div',undefined,'mode');const input=node('input');input.type='search';input.placeholder='Buscar en el menú…';input.setAttribute('aria-label','Buscar en el menú');input.oninput=()=>{search=input.value;renderMenu();};body=node('div',undefined,'items');originalButton=node('button','Mostrar NAPSIS original / cambiar año','native');originalButton.onclick=()=>showOriginal(true);wide.append(modeLabel,input,body,originalButton);nav.append(bar,wide);shadow.append(css,nav);doc.body.append(rail);style=node('style');style.id='naypsis-nav-layout';style.textContent=`html[data-nay-nav] [data-nay-nav-part="side"]{box-sizing:border-box!important;width:var(--nay-nav-left)!important;min-width:var(--nay-nav-left)!important;max-width:var(--nay-nav-left)!important;padding:0!important;border:0!important;overflow:hidden!important} html[data-nay-nav] [data-nay-nav-part="side"] #div_smenu{display:none!important} html[data-nay-nav] [data-nay-nav-part="table"]{width:100%!important;table-layout:auto!important} html[data-nay-nav] [data-nay-nav-part="frame"]{position:fixed!important;left:var(--nay-nav-left)!important;top:var(--nay-nav-top)!important;right:auto!important;bottom:auto!important;width:calc(100vw - var(--nay-nav-left))!important;height:calc(100vh - var(--nay-nav-top))!important;max-width:none!important;max-height:none!important;border:0!important;margin:0!important;background:white!important;z-index:999!important}`;doc.head.append(style);returnButton=node('button','☰ Volver a NayPsis');returnButton.id='naypsis-nav-return';returnButton.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#174b73;color:white;border:1px solid white;border-radius:8px;padding:10px;font:14px Arial;cursor:pointer';returnButton.hidden=true;returnButton.onclick=()=>showOriginal(false);doc.body.append(returnButton);}
function showOriginal(show){oldMode=show;layout();}
function refreshTree(force=false){const root=doc.querySelector('#div_smenu .dtree');const next=root?readTree(root):[];if(!root||!next.length)return false;const changedRoot=source!==root;const stale=items=>items.some(x=>!x.a.isConnected||stale(x.kids));const replaced=stale(tree);source=root;const s=sig(next);tree=next;if(force||changedRoot||replaced||s!==finger){finger=s;renderMenu();}return true;}
function layout(){if(!doc.body)return;make();const sidebar=doc.querySelector('#div_smenu'),nextCell=sidebar?.closest('td'),table=nextCell?.closest('table');const row=nextCell?.parentElement;const valid=!!(nextCell&&row?.matches('tr')&&row.cells.length>=2&&row.cells[0]===nextCell&&refreshTree());if(!valid||oldMode){clearMarks();rail.hidden=true;returnButton.hidden=!oldMode;html.removeAttribute('data-nay-nav');window.dispatchEvent(new Event('naypsis-nav-layout'));return;}if(cell!==nextCell||layoutTable!==table){clearMarks();cell=nextCell;layoutTable=table;}const r=cell.getBoundingClientRect();if(r.height>20&&r.top>=0&&r.top<innerHeight-100)topY=Math.round(r.top);const width=collapsed?44:Math.min(270,Math.max(180,Math.floor(innerWidth*.36)));const m=route();attr(html,'data-nay-nav',m);prop(html,'--nay-nav-left',width+'px');prop(html,'--nay-nav-top',topY+'px');attr(cell,'data-nay-nav-part','side');attr(layoutTable,'data-nay-nav-part','table');const newFrame=m==='notes'||m==='ann'?[...doc.querySelectorAll('iframe,frame')].find(x=>{try{const u=new URL(x.getAttribute('src')||'',location.href);return u.hostname==='ncore.napsis.cl'&&(m==='notes'?/^\/libro\/notas\/?$/.test(u.pathname):/^\/libro\/anot/i.test(u.pathname));}catch{return false;}}):null;if(frame!==newFrame){frame?.removeAttribute('data-nay-nav-part');frame=newFrame||null;}if(frame)attr(frame,'data-nay-nav-part','frame');rail.hidden=false;returnButton.hidden=true;rail.style.top=topY+'px';rail.style.width=width+'px';shadow.querySelector('.wide').hidden=collapsed;shadow.querySelector('strong').hidden=collapsed;attr(burger,'aria-expanded',String(!collapsed));const label=m==='native'?'NAPSIS original · navegación NayPsis':m==='home'?'Espacio de trabajo NayPsis':'Módulo NayPsis · '+(m==='notes'?'Notas':'Anotaciones');if(modeLabel.textContent!==label)modeLabel.textContent=label;window.dispatchEvent(new Event('naypsis-nav-layout'));}
window.addEventListener('resize',layout);window.addEventListener('popstate',()=>{finger='';layout();});window.addEventListener('scroll',layout,{passive:true});setInterval(layout,650);layout();
})();

(()=>{'use strict';
const onHome=()=>/^\/fesantamaria\/home_dashboard\/index\.phtml\/?$/.test(location.pathname);
let started=false;
function boot(){if(started||!onHome())return;started=true;
const endpoint='https://script.google.com/macros/s/AKfycbyKDkAo_MNXDntgBQPZIhAzXupGU66Yv4KCgcDWFC56fuDciabeDM-tPFjykan7_kSDew/exec';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const clock=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));const date=`${parts.year}-${parts.month}-${parts.day}`;return {date,day:new Date(date+'T12:00:00Z').getUTCDay(),minute:Number(parts.hour)*60+Number(parts.minute)};};
// Sheets may return numeric fractions, display strings or localized clock strings.
function time(s){
 if(s===null||s===undefined||String(s).trim()==='')return null;
 let v=String(s).trim().replace(/\u00a0|\u202f/g,' ').replace(/\s+/g,' ');
 if(/^(?:0(?:[.,]\d+)?|[.,]\d+)$/.test(v)){const m=Math.round(Number(v.replace(',','.'))*1440);return m>=0&&m<1440?m:null;}
 const m=v.match(/^(\d{1,2})[:.](\d{2})(?::\d{2}(?:[.,]\d+)?)?\s*([ap]\.?\s*m\.?)?$/i);if(!m)return null;
 let h=Number(m[1]),n=Number(m[2]);if(m[3]){if(h<1||h>12)return null;h=h%12+(m[3][0].toLowerCase()==='p'?12:0);}return h<24&&n<60?h*60+n:null;
}
const cleanId=v=>String(v??'').replace(/^[\uFEFF\u200B]+/,'').trim();
const keyName=v=>norm(String(v).replace(/[\uFEFF\u200B]/g,'')).replace(/[\s-]+/g,'_');
function rowClean(r){return Object.fromEntries(Object.entries(r).map(([k,v])=>[keyName(k),typeof v==='string'?v.trim():v]));}
function dayNumber(v){const n=norm(v);if(/^\d+(?:[.,]0+)?$/.test(n))return Number(n.replace(',','.'));const a=['dom','lun','mar','mie','jue','vie','sab'];return days.findIndex((x,i)=>norm(x)===n||a[i]===n.replace(/\.$/,''));}
const fmt=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
function courseLabel(c){const k=String(c.codigo),g=Number(c.grado),l=String(c.letra);return k==='10'?`${g===4?'Prekínder':g===5?'Kínder':g+'° Parvularia'} ${l}`:k==='110'?`${g}° Básico ${l}`:`${['','I','II','III','IV'][g]||g+'°'} Medio ${l}${k==='410'?' · Administración':k==='510'?' · Mecánica':''}`;}
function group(rows,cs,id){let invalid=0;const rejected=[];const map=new Map();for(const r of rows){if(cleanId(r.profesor_id)!==cleanId(id))continue;const c=cs.get(cleanId(r.curso_id));const d=dayNumber(r.dia),a=time(r.inicio),b=time(r.fin),s=String(r.asignatura??'').trim();if(!c||!Number.isInteger(d)||d<1||d>6||a===null||b===null||b<=a||!s){invalid++;if(rejected.length<8)rejected.push({campos:Object.keys(r),curso_id:r.curso_id??null,dia:r.dia??null,inicio:r.inicio??null,fin:r.fin??null,asignatura:r.asignatura??null,motivo:[!c?'curso no encontrado':'',!Number.isInteger(d)||d<1||d>6?'día inválido':'',a===null||b===null?'hora inválida':b<=a?'fin anterior o igual al inicio':'',!s?'asignatura vacía':''].filter(Boolean).join(', ')});continue;}const key=JSON.stringify([d,a,b,norm(s)]);if(!map.has(key))map.set(key,{d,a,b,s,courses:new Map()});const g=map.get(key),cid=cleanId(r.curso_id);if(!g.courses.has(cid))g.courses.set(cid,new Set());g.courses.get(cid).add(String(r.rol||'?'));}const signature=g=>JSON.stringify([norm(g.s),[...g.courses].sort(([a],[b])=>a.localeCompare(b)).map(([c,roles])=>[c,[...roles].sort()])]);const by=new Map();for(const g of [...map.values()].sort((x,y)=>x.d-y.d||x.a-y.a||x.b-y.b)){const k=g.d+'|'+signature(g);const list=by.get(k)||[];const prev=list.at(-1);if(prev&&prev.b===g.a)prev.b=g.b;else list.push(g);by.set(k,list);}const result=[...by.values()].flat().sort((x,y)=>x.d-y.d||x.a-y.a||x.b-y.b);for(const g of result)g.overlap=result.some(h=>h!==g&&h.d===g.d&&h.a<g.b&&g.a<h.b);return {result,invalid,rejected};}
function query(){return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'GET',url:endpoint+'?action=overlay',timeout:25000,anonymous:false,onload(r){try{const x=JSON.parse(r.responseText);if(r.status!==200||!x.ok)throw Error(x.error||'HTTP '+r.status);resolve(x);}catch(e){reject(Error('Core: '+e.message+' · Comprueba acceso a la implementación de Core y sesión Google.'));}},onerror:()=>reject(Error('Error de conexión con Core.')),ontimeout:()=>reject(Error('Core no respondió.'))}));}
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
const host=el('div');host.id='naypsis-overlay';host.style.cssText='position:fixed;left:326px;top:285px;right:0;bottom:0;z-index:1000;background:#f3f5f8;';document.body.append(host);const root=host.attachShadow({mode:'open'});const css=el('style');css.textContent=`*{box-sizing:border-box} .panel{font:14px Arial,sans-serif;background:#fff;color:#18354d;border:1px solid #c4d5e3;border-radius:12px;box-shadow:none;overflow:hidden;height:100%;display:flex;flex-direction:column} header{background:#174b73;color:white;padding:16px;display:flex;align-items:center;gap:6px} header strong{flex:1} button,select{font:inherit;border:1px solid #b9cbd9;background:white;color:#174b73;border-radius:6px;padding:7px;cursor:pointer} button:disabled{opacity:.5;cursor:default} button.active{background:#174b73;color:white} .body{padding:20px;flex:1;min-height:0;overflow:auto} .tabs,.links{display:flex;gap:5px;flex-wrap:wrap;margin:10px 0} .tabs button{flex:1} .status{font-size:12px;color:#486579;margin:6px 0;white-space:pre-wrap} .err{color:#ad3434} select{width:min(100%,520px);margin:6px 0} h3{font-size:14px;margin:12px 0 6px} .week-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}.week-grid>section{min-width:0}.today-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.today-grid h3{grid-column:1/-1}.item{background:#f4f8fc;border:1px solid #d9e4ee;border-left:4px solid #4c8cbd;border-radius:7px;padding:9px;margin:6px 0} .current{border-left-color:#16845a;background:#eaf6ef} .next{border-left-color:#cc9025} .meta{font-size:12px;color:#476377;margin:3px 0} .warn{color:#985a16;font-size:12px} .links a{color:#174b73;border:1px solid #b9cbd9;padding:6px;border-radius:5px;text-decoration:none} [hidden]{display:none!important}`;css.textContent+=` .jefe-panel h2{font-size:19px;margin:12px 0}.jefe-panel .item{background:#fff;border-left-color:#4c8cbd;padding:14px}.jefe-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:10px 0}.jefe-metric{background:#fff;border:1px solid #d9e4ee;border-radius:7px;padding:10px}.jefe-metric strong{font-size:20px}.jefe-table-wrap{overflow-x:auto;margin:8px 0}.jefe-table{border-collapse:collapse;width:100%;font-size:12px;text-align:left}.jefe-table th,.jefe-table td{padding:8px;border-bottom:1px solid #d9e4ee;white-space:normal}.jefe-table th{background:#eaf0f6;color:#174b73}.jefe-student{text-align:left;border:0;padding:4px;color:#174b73;text-decoration:underline;font-weight:bold;background:transparent}.jefe-selected{background:#e2effb}.jefe-low{color:#b91c1c;font-weight:bold}.jefe-demo{background:#fff4cf;border:1px solid #ddbc4d;color:#6f4800;border-radius:6px;padding:10px;margin:10px 0;font-weight:bold}.jefe-annotation{padding:8px;margin:7px 0;border-left:4px solid #7893a8;background:#f4f8fc;border-radius:4px;overflow-wrap:anywhere}.jefe-positive{border-left-color:#15803d}.jefe-negative{border-left-color:#b91c1c}.jefe-follow{border-left-color:#b7791f}.jefe-panel input[type=search]{width:min(100%,360px);padding:8px;border:1px solid #b9cbd9;border-radius:6px}`;css.textContent+=` .jefe-late-heading,.jefe-late-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.jefe-late-heading h3{flex:1;margin:0;font-size:16px}.jefe-late-tools select{width:auto;max-width:100%;margin:0}.jefe-panel progress{width:100%;height:10px;accent-color:#174b73}.jefe-late-count{font-weight:bold;color:#174b73}.jefe-late-zero{color:#166534;font-weight:bold}.jefe-late-missing{color:#64748b}`;css.textContent+=` .jefe-course-fixed{font-size:17px;font-weight:700;background:#eaf0f6;color:#174b73;border-radius:8px;padding:12px;margin:8px 0 12px}.jefe-panel .jefe-late{--jc:#b45309;--jb:#fff4df;--jt:#78350f}.jefe-panel .jefe-att{--jc:#15803d;--jb:#eaf7ed;--jt:#14532d}.jefe-panel .jefe-ann{--jc:#7c3aed;--jb:#f3edff;--jt:#5b21b6}.jefe-panel .jefe-grades{--jc:#2563eb;--jb:#eaf2ff;--jt:#1e40af}.jefe-panel .jefe-cite{--jc:#64748b;--jb:#f1f5f9;--jt:#334155}.jefe-panel .jefe-colored{background:var(--jb);border:1px solid var(--jc);border-left:5px solid var(--jc);border-radius:8px;padding:12px;margin:9px 0}.jefe-panel .jefe-colored>h3{color:var(--jt);margin-top:0}.jefe-panel .jefe-metric.jefe-colored{margin:0}.jefe-panel .jefe-metric.jefe-colored .meta,.jefe-panel .jefe-metric.jefe-colored strong{color:var(--jt)}.jefe-panel .jefe-late progress{accent-color:#b45309}.jefe-panel .jefe-table th.jefe-late{background:#ffead0;color:#78350f}.jefe-panel .jefe-table th.jefe-grades{background:#dbeafe;color:#1e40af}.jefe-panel .jefe-table td.jefe-late{background:#fff4df}.jefe-panel .jefe-table td.jefe-grades{background:#eaf2ff}.jefe-panel .jefe-late-count{color:#92400e}.jefe-panel .jefe-selected td{box-shadow:inset 0 -2px #93b9e9}.jefe-panel .jefe-grades .jefe-table th{background:#dbeafe;color:#1e40af}`;root.append(css);const panel=el('section',null,'panel'),head=el('header'),title=el('strong','NayPsis Overlay · v1.12.8'),refresh=el('button','↻'),toggle=el('button','−');refresh.title='Actualizar desde Core';toggle.title='Mostrar inicio original';head.append(title,refresh);const body=el('div',null,'body'),status=el('div','Conectando a Core…','status'),session=el('div',null,'meta'),select=el('select'),tabs=el('div',null,'tabs'),content=el('div'),links=el('div',null,'links');select.setAttribute('aria-label','Profesor');for(const [n,path] of [['Notas','librov/notas_v2/index.phtml'],['Anotaciones','librov/anot_r/index.phtml'],['Asistencia','librov/asist_r/index.phtml'],['Horarios','horarios/horario_profe_v2/index.phtml']]){const a=el('a',n);a.href='https://snd.napsis.cl/fesantamaria/'+path;links.append(a);}body.append(status,session,select,tabs,content,links);panel.append(head,body);root.append(panel);let testMode='ADMINISTRADOR';const ADMIN_ID='D-c2f1abf31afa';let actor=null,googleActor=null,sessionToken='',authWarning='',month=clock().date.slice(0,7),filterCourse='',writing=false;let data=null,cs=new Map(),people=[],selected='',detected='',manual=false,tab='today',busy=false,warning='';const btns={};for(const [k,n] of [['today','Hoy'],['week','Semana'],['eval','Calendario'],['jefe','Profesor Jefe'],['rep','Reemplazos'],['admin','Administración']]){const b=el('button',n);btns[k]=b;if(k==='jefe'||k==='rep'||k==='admin')b.hidden=true;b.onclick=()=>{if(k==='eval'&&tab!=='eval')citInvalidate();tab=k;adminKey=null;render();if(k==='admin'&&adminAllowed()&&!adminCache&&!adminBusy)adminCall({action:'admin_panel'});};tabs.append(b);}select.onchange=()=>{citInvalidate();manual=true;selected=select.value;filterCourse='';repCourseFilter='';bossPersonal=false;render();};
function match(raw){const t=norm(raw);if(!t)return '';const exact=people.filter(p=>norm(p.nombre)===t);if(exact.length===1)return cleanId(exact[0].profesor_id);const words=t.split(/[^a-z]+/).filter(Boolean);if(words.length<2||words.length>8)return '';const hits=people.filter(p=>{const parts=norm(p.nombre).split(/[^a-z]+/).filter(Boolean);return words.every(w=>parts.includes(w))||parts.every(w=>words.includes(w));});return hits.length===1?cleanId(hits[0].profesor_id):'';}
function detect(){const field=document.querySelector('#chatbot_name_user');if(field?.value?.trim())return match(field.value);const hits=new Set(),walker=document.createTreeWalker(document.body,4);for(let n=walker.nextNode();n;n=walker.nextNode()){const e=n.parentElement;if(!e||e.closest('#naypsis-overlay,script,style,select,textarea,option'))continue;const rect=e.getBoundingClientRect();if(!e.getClientRects().length||rect.top+window.scrollY>350||norm(n.nodeValue).length>120)continue;const id=match(n.nodeValue);if(id)hits.add(id);}return hits.size===1?[...hits][0]:'';}
function card(g,now,next){const active=g.d===now.day&&g.a<=now.minute&&now.minute<g.b;const c=el('div',null,'item'+(active?' current':next===g?' next':''));c.append(el('div',fmt(g.a)+' – '+fmt(g.b)+(active?' · En curso':next===g?' · Próxima clase':''),'meta'),el('strong',g.s));for(const [id,roles] of g.courses)c.append(el('div',courseLabel(cs.get(id))+' · '+[...roles].map(r=>r==='P'?'Principal':r==='S'?'Secundario':'Rol no identificado').join(' / '),'meta'));if(g.overlap)c.append(el('div','Coincide con otra clase: revisar horario.','warn'));return c;}
function render(){Object.entries(btns).forEach(([k,b])=>b.classList.toggle('active',k===tab));content.replaceChildren();if(!data){btns.jefe.hidden=true;btns.rep.hidden=true;btns.admin.hidden=true;return;}const jefeVisible=canSeeJefe(selected);btns.jefe.hidden=!jefeVisible;const repVisible=canSeeRep();btns.rep.hidden=!repVisible;btns.admin.hidden=!adminAllowed();if((tab==='jefe'&&!jefeVisible)||(tab==='rep'&&!repVisible)||(tab==='admin'&&!adminAllowed())){tab='today';Object.entries(btns).forEach(([k,b])=>b.classList.toggle('active',k===tab));}const p=people.find(p=>cleanId(p.profesor_id)===selected);session.textContent='Sesión NAPSIS: '+(people.find(p=>cleanId(p.profesor_id)===detected)?.nombre||'sin identificar')+(selected&&selected!==detected?' · Consultando otro perfil':'')+(p?' · '+profileRoles(selected).join(' / '):'');if(adminTester()){session.textContent+=' · Vista: '+testMode;content.append(adminTestControls());}else if(detected===ADMIN_ID&&selected===detected&&actor===detected&&!profileRoles(detected).includes('ADMINISTRADOR')){content.append(el('div','Administrador: Core aún no confirma el rol. Actualiza la implementación de Core y recarga.','warn'));}if(!p){content.append(el('p','Selecciona un profesor.'));return;}if(bossOwnProfile()&&['today','week'].includes(tab))content.append(el('div','Horario docente personal · Para gestión de tus cursos, utiliza Calendario o Reemplazos.','meta'));const now=clock(),{result,invalid,rejected}=group(data.HORARIOS,cs,selected);if(warning||invalid||String(p.estado)!=='OK')content.append(el('div',[warning,invalid?`${invalid} bloques no interpretados.`:'',String(p.estado)!=='OK'?'Perfil pendiente de validación en el catálogo.':''].filter(Boolean).join(' '),'warn'));if(invalid){const diag=el('details');diag.append(el('summary','Diagnóstico de bloques no interpretados'));const pre=el('pre',JSON.stringify(rejected,null,2));pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px';const copy=el('button','Copiar diagnóstico');copy.onclick=async()=>{const txt=JSON.stringify({columnasHorario:Object.keys(data.HORARIOS[0]||{}),columnasCursos:Object.keys(data.CURSOS[0]||{}),cursosDisponibles:cs.size,ejemplos:rejected},null,2);try{await navigator.clipboard.writeText(txt);copy.textContent='Copiado';}catch(e){pre.textContent=txt;const range=document.createRange();range.selectNodeContents(pre);window.getSelection().removeAllRanges();window.getSelection().addRange(range);copy.textContent='Seleccionado: Ctrl+C';}};diag.append(pre,copy);content.append(diag);}if(tab==='admin'){renderAdmin();return;}if(tab==='eval'){renderCalendar();return;}if(tab==='jefe'){renderJefe();return;}if(tab==='rep'){renderReplacements();return;}const next=result.find(g=>g.d===now.day&&g.a>now.minute);const show=tab==='today'?[now.day]:[1,2,3,4,5,6,0].filter(d=>d>=1&&d<=5||result.some(g=>g.d===d));if(tab==='today')content.append(el('div',now.date.split('-').reverse().join('/')+' · Hora de Chile · Horario habitual, no considera feriados.','meta'));if(!result.length)content.append(el('p','No hay bloques disponibles para este profesor en Core. No implica que no tenga clases.'));else {const grid=el('div',null,tab==='week'?'week-grid':'today-grid');content.append(grid);for(const d of show){const col=tab==='week'?el('section'):grid;if(col!==grid)grid.append(col);col.append(el('h3',days[d]));const blocks=result.filter(g=>g.d===d);if(!blocks.length)col.append(el('div','Sin bloques registrados para este día.','meta'));for(const g of blocks)col.append(card(g,now,next));}}}
async function load(){if(busy||adminBusy)return;citInvalidate();adminCache=null;adminKey=null;busy=true;refresh.disabled=true;status.className='status';status.textContent='Consultando Core…';data=null;content.replaceChildren();try{const x=await query(),t=Object.fromEntries(Object.entries(x.tables||{}).map(([k,v])=>[k,Array.isArray(v)?v.map(rowClean):v]));for(const k of ['CONFIG','PROFESORES','CURSOS','HORARIOS','EVALUACIONES'])if(!Array.isArray(t?.[k]))throw Error('Falta tabla '+k);const year=String(t.CONFIG.find(r=>r.clave==='anio')?.valor||'');const current=String(document.querySelector('#fAnoEscolar')?.value||document.querySelector('#chatbot_periodo')?.value||'');if(!/^\d{4}$/.test(year))throw Error('Año de Core inválido');if(/^\d{4}$/.test(current)&&current!==year)throw Error('Año NAPSIS '+current+' distinto de Core '+year);warning=!/^\d{4}$/.test(current)?'No se pudo comprobar el año de NAPSIS.':'';cs=new Map(t.CURSOS.filter(r=>String(r.anio)===year).map(r=>[cleanId(r.curso_id),r]));people=t.PROFESORES.filter(r=>String(r.anio)===year&&norm(r.estado)!=='desactivado'&&r.profesor_id&&r.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));data=t;googleActor=cleanId(x.actor);actor=googleActor;detected=detect();sessionToken='';authWarning='';if(detected){const saved=GM_getValue('naypsis.session.'+detected,'');if(saved){try{const auth=await postCore({action:'validar_sesion',profesor_id:detected,token:saved});if(cleanId(auth.actor)===detected){actor=detected;sessionToken=saved;}}catch(err){if(err.message==='SESION_NAYPSIS_INVALIDA')GM_deleteValue('naypsis.session.'+detected);authWarning=err.message;}}}if(detected===ADMIN_ID&&!sessionToken&&!GM_getValue('naypsis.admin.auto.paused.v1',false)){try{const r=await postCore({action:'activar_admin_google',profesor_id:detected,token:''});if(detect()!==detected||!onHome())throw Error('El perfil NAPSIS cambió durante la activación.');if(cleanId(r.actor)!==ADMIN_ID||r.via!=='google_verificado'||!(/^[a-f0-9]{64}$/).test(r.token||''))throw Error('Core no confirmó el acceso Google del administrador.');GM_setValue('naypsis.session.'+ADMIN_ID,r.token);sessionToken=r.token;actor=ADMIN_ID;authWarning='';}catch(err){authWarning=err.message;}}t.REEMPLAZOS=[];t.DISPONIBILIDAD_REEMPLAZOS=[];t.repReady=false;t.bossScope=null;t.bossCalendar=null;t.repOccupied=[]; if(sessionToken&&actor===detected){try{const rep=await postCore({action:'consultar_reemplazos',profesor_id:detected,token:sessionToken});t.REEMPLAZOS=(rep.rows||[]).map(rowClean);t.DISPONIBILIDAD_REEMPLAZOS=(rep.availability||[]).map(rowClean);t.bossScope=Array.isArray(rep.boss_scope)?rep.boss_scope.map(cleanId):null;t.bossCalendar=rep.boss_calendar||null;t.repOccupied=Array.isArray(rep.occupied)?rep.occupied.map(rowClean):t.REEMPLAZOS;t.repReady=true;}catch(err){t.repError=err.message;}}if(!manual||!people.some(p=>cleanId(p.profesor_id)===selected))selected=detected;select.replaceChildren(new Option('Seleccionar profesor',''));for(const p of people)select.add(new Option(p.nombre,cleanId(p.profesor_id)));select.value=selected;status.textContent='Core '+x.version+' · Año '+year+' · '+t.HORARIOS.length+' bloques en catálogo';render();}catch(e){status.className='status err';status.textContent=e.message;select.replaceChildren();session.textContent='';}finally{busy=false;refresh.disabled=false;}}

const calendarCss=el('style');calendarCss.textContent=`.calbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0}.calbar strong{flex:1;font-size:20px}.calgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px}.calday{border:1px solid #d6e2ed;border-radius:10px;min-height:105px;padding:7px;background:#f8fafc;cursor:pointer;overflow-wrap:anywhere}.calday:hover{border-color:#4388c7}.cal-overlap{display:grid;gap:5px;align-items:start;min-width:0}.cal-lane{min-width:0}.cal-lane .calchip{padding:4px;gap:2px;min-width:0}.cal-lane .calchip button{flex-shrink:0}.rep-auto-subject{padding:10px;border:1px solid #b9cbd9;border-radius:6px;background:#e8f1f8;font-weight:600;overflow-wrap:anywhere}.calday.today{outline:2px solid #4388c7}.calday.empty{visibility:hidden}.calnum{font-weight:bold;margin-bottom:5px;display:flex;justify-content:space-between}.calchip{border-radius:6px;margin:5px 0;padding:6px;display:flex;align-items:flex-start;gap:4px;font-size:12px;color:#18354d}.calchip span{flex:1;min-width:0}.calchip button{border:0;background:transparent;color:#bd2424;font-weight:bold;padding:0 3px;font-size:16px}.calform{padding:14px;border:1px solid #c4d5e3;border-radius:10px;margin:10px 0;background:#f6f9fc;display:grid;gap:8px}.calform textarea{width:100%;min-height:65px;font:inherit;padding:8px;border:1px solid #b9cbd9;border-radius:6px}.calweekday{text-align:center;font-weight:bold;padding:5px;font-size:12px}.calform select{width:100%}.caltime{font-weight:700;font-size:12px;font-variant-numeric:tabular-nums;margin-bottom:3px;color:#174b73}.caltime.inferred{color:#596b7c}`;calendarCss.textContent+=`.subject-picker{min-width:0;margin:0}.subject-picker>summary{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;border:1px solid #b9cbd9;border-radius:6px;padding:9px;background:white;color:#174b73;min-height:36px}.subject-picker>summary::-webkit-details-marker{display:none}.subject-picker>summary::after{content:'▾';margin-left:auto;color:#174b73}.subject-picker[open]>summary::after{content:'▴'}.subject-picker>summary:focus-visible,.subject-option:focus-visible{outline:2px solid #174b73;outline-offset:-2px}.subject-list{border:1px solid #b9cbd9;border-radius:7px;margin-top:4px;padding:4px;max-height:min(340px,45vh);overflow:auto;background:#fff;display:grid;gap:3px}.subject-section{font-size:12px;font-weight:bold;background:#e7edf4;color:#18354d;padding:7px 8px;border-radius:4px;position:sticky;top:0;z-index:1}.subject-option{display:flex;align-items:center;gap:9px;text-align:left;width:100%;min-width:0;border:0;border-left:4px solid var(--subject-color);border-radius:4px;background:color-mix(in srgb,var(--subject-color) 9%,white);color:#18354d;padding:6px 8px}.subject-option:hover,.subject-option[aria-pressed=true]{background:color-mix(in srgb,var(--subject-color) 19%,white)}.subject-option .subject-label{flex:1;min-width:0;overflow-wrap:anywhere}.subject-option .subject-hours{font-size:11px;color:#476377;flex-shrink:0;text-align:right}.subject-dot{width:9px;height:9px;flex:0 0 9px;background:var(--subject-color);border-radius:50%}.subject-choice{flex:1;overflow-wrap:anywhere}.subject-empty{padding:5px 8px;color:#486579;font-size:12px}`;calendarCss.textContent+=`.event-chip{border:1px solid;box-shadow:0 1px 3px #0002;font-weight:600;overflow-wrap:anywhere}.event-chip.conv{background:#fde047;color:#422006;border-color:#ca8a04;border-left:5px solid #a16207}.event-chip.jefe{background:#bbf7d0;color:#14532d;border-color:#22c55e;border-left:5px solid #15803d}.event-chip .event-tag{font-size:10px;font-weight:800;letter-spacing:.3px}.event-chip .meta,.event-chip .caltime{color:inherit}.event-form input[type=time]{padding:6px;border:1px solid #b9cbd9;border-radius:6px;font:inherit}.event-scope{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:5px;max-height:190px;overflow:auto}.event-scope label{display:flex;align-items:center;gap:5px;padding:5px;border:1px solid #dbe4ee;border-radius:5px}.event-legend{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;align-items:center}.event-legend span{padding:3px 7px;border-radius:4px;color:#263238}.event-actions{display:flex;gap:5px;flex-wrap:wrap}.event-form textarea{width:100%}.admin-test{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 9px;margin:2px 0 8px;background:#edf3fa;border:1px solid #c6d8ea;border-radius:7px}.admin-test strong{font-size:12px}.admin-test button{font-size:12px;padding:5px 9px}.admin-test .meta{flex-basis:100%;margin:0}.admin-test select{width:auto;max-width:100%;margin:0;font-size:12px;padding:5px}`;calendarCss.textContent+=`.rep-chip{border:1px solid #d2dbe4}.rep-chip .caltime{color:#18354d}.rep-list{display:grid;gap:4px;max-height:330px;overflow:auto}.rep-option{text-align:left;width:100%;color:#18354d}.rep-option[aria-pressed=true]{outline:2px solid #174b73;outline-offset:-2px;font-weight:bold}.calform input[type=time]{font:inherit;padding:7px;border:1px solid #b9cbd9;border-radius:6px}.calform label{display:flex;align-items:center;gap:5px}`;calendarCss.textContent+=`.admin-console{display:grid;gap:10px}.admin-console h2,.admin-console h3{margin:4px 0}.admin-toolbar{display:flex;flex-wrap:wrap;gap:6px}.admin-box{border:1px solid #c9d8e5;background:#f5f8fc;border-radius:8px;padding:12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px}.admin-box>strong,.admin-box>h3,.admin-box>.meta,.admin-box>div:not(.admin-role){flex-basis:100%}.admin-console input{font:inherit;padding:8px;border:1px solid #b9cbd9;border-radius:6px;min-width:0;width:min(100%,450px)}.admin-prof-list{display:grid;gap:4px;max-height:270px;overflow:auto}.admin-role{display:grid;gap:5px;flex:1 1 220px;min-width:0}.admin-role select{width:100%;margin:0}.admin-console button{white-space:normal}.admin-console .admin-box>select{flex-basis:100%}`;calendarCss.textContent+=`.rep-dialog{width:min(980px,calc(100vw - 28px));max-height:calc(100vh - 36px);padding:0;border:1px solid #b9cbd9;border-radius:12px;background:#fff;color:#18354d;box-shadow:0 12px 48px #0004;overflow:auto}.rep-dialog::backdrop{background:#132d4770}.rep-dialog>.calform{margin:0;border:0;border-radius:12px}.rep-dialog .rep-list{max-height:32vh;overflow:auto}`;calendarCss.textContent+=`.nay-jornada-picker{display:grid;gap:6px}.nay-jornada-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:5px}.nay-jornada-btn{padding:7px;border:1px solid #b9cbd9;border-radius:6px;background:#e8f1f8;color:#174b73;font:inherit;font-size:12px;text-align:left}.nay-jornada-btn[data-kind=CONTACTO]{background:#e0f2fe}.nay-jornada-btn[data-kind=RECREO],.nay-jornada-btn[data-kind=ALMUERZO],.nay-jornada-btn[data-kind=PAUSA]{background:#fef3c7;color:#78350f}.nay-jornada-btn[aria-pressed=true]{outline:2px solid #174b73;font-weight:bold}`;calendarCss.textContent+=`.nay-jornada-modes{display:flex;gap:6px;flex-wrap:wrap}.nay-jornada-modes button{flex:1}.nay-jornada-modes button[aria-pressed=true]{background:#174b73;color:#fff;font-weight:700}.nay-jornada-grid{grid-template-columns:repeat(auto-fit,minmax(155px,1fr))}.nay-jornada-btn{display:grid;gap:3px;padding:9px;color:#18354d;min-height:50px}.nay-jornada-btn small{font-size:11px}.nay-jornada-btn[data-kind=CONTACTO]{background:#e5e7eb}.nay-jornada-btn[aria-pressed=true]{outline:3px solid #174b73;outline-offset:-3px}.rep-dialog .calform>select{max-width:none}.rep-dialog .rep-hours{display:grid;grid-template-columns:1fr 1fr;gap:6px}.nay-jornada-btn.nay-rep-schedule{position:relative;min-width:0}.nay-rep-schedule>.nay-rep-size{visibility:hidden;pointer-events:none}.nay-rep-face{position:absolute;inset:8px 9px;display:flex;flex-direction:column;gap:3px;min-width:0;overflow:hidden}.nay-rep-head{display:flex;align-items:baseline;justify-content:space-between;gap:3px;flex-wrap:wrap;line-height:1.1;flex-shrink:0}.nay-rep-head>span{font-size:11px;white-space:nowrap}.nay-rep-lessons{min-height:0;min-width:0;flex:1;overflow:auto;overscroll-behavior:contain;font-size:11px;line-height:1.15;font-weight:400;scrollbar-width:thin}.nay-rep-lesson{overflow-wrap:anywhere}.nay-rep-lesson+.nay-rep-lesson{margin-top:2px}.nay-rep-lessons.nay-rep-compact .nay-rep-lesson+.nay-rep-lesson{margin-top:0}.nay-rep-lessons.nay-rep-compact .nay-rep-teacher{display:inline}.nay-rep-lessons.nay-rep-compact .nay-rep-teacher::before{content:" · "}.nay-rep-lesson strong{font-size:inherit;font-weight:600}.nay-rep-teacher{display:block;font-size:inherit;font-weight:400}`;root.append(calendarCss);
function activeEval(r){return !/^(cancelad[ao]|anulad[ao]|eliminad[ao])$/.test(norm(r.estado));}
function myAssignments(){return (data.ASIGNACIONES||[]).filter(r=>cleanId(r.profesor_id)===selected&&cs.has(cleanId(r.curso_id))&&String(r.estado)==='OK');}
function canWrite(){return !!sessionToken&&!!actor&&actor===detected&&actor===selected&&!writing;}
function postCore(q){return new Promise((resolve,reject)=>{
 const reads=['atrasos_consultar','jefatura_nomina_consultar','anotaciones_consultar','notas_consultar','admin_panel','citaciones_listar','citaciones_opciones'],read=reads.includes(q.action),started=Date.now(),limit=String(q.action).startsWith('citaciones_')?120000:read||String(q.action).startsWith('admin_')?90000:30000;
 GM_xmlhttpRequest({method:'POST',url:endpoint,headers:{'Content-Type':'text/plain;charset=UTF-8'},data:JSON.stringify({profesor_id:selected,...(sessionToken?{token:sessionToken}:{}),...q}),anonymous:false,timeout:limit,onload(r){try{if(read&&r.status!==200)throw Error('HTTP '+r.status+' ('+q.action+')');let x;try{x=JSON.parse(r.responseText);}catch(e){throw Error('Respuesta no JSON de Core; revisa la implementación y la sesión Google');}if(!x.ok)throw Error(x.error||'Error Core');resolve(x);}catch(e){reject(e);}},onerror:()=>reject(Error('Error de conexión'+(read?' ('+q.action+')':''))),ontimeout:()=>reject(Error(read?'Tiempo agotado: '+q.action+' ('+Math.round((Date.now()-started)/1000)+' s)':'Tiempo agotado; actualiza antes de reintentar.')),onabort:()=>reject(Error('Consulta cancelada'))});
});}
async function mutate(q,msg){if(!canWrite())return;writing=true;try{await postCore(q);await load();}catch(e){msg.textContent=({MAXIMO_DOS_EVALUACIONES:'No se puede agregar: ya hay 2 evaluaciones para este curso ese día.',HORARIO_NO_DISPONIBLE:'No hay horario registrado. Actualiza Core y revisa el día.',HORARIO_NO_VALIDO:'El horario cambió o no es válido. Actualiza y selecciona un bloque.',HORARIO_REQUERIDO:'Selecciona un bloque de clase.',EVENTO_NO_AUTORIZADO:'No tienes permisos para crear este evento en esos cursos.',DATOS_EVENTO_INVALIDOS:'Revisa fecha, horas y descripción.',NO_AUTORIZADO:'No tienes autorización para eliminar este registro.',REEMPLAZO_NO_AUTORIZADO:'No tienes permisos para este reemplazo.',REEMPLAZO_DUPLICADO:'El profesor o el curso ya tiene un reemplazo en ese horario.',DOCENTE_EN_CLASE:'El profesor tiene una clase simultánea. Revisa antes de confirmar.',REEMPLAZO_CONFIRMAR_TIPO:'La disponibilidad cambió. Actualiza y selecciona nuevamente.',DATOS_REEMPLAZO_INVALIDOS:'Revisa fecha, horario y descripción.',REEMPLAZO_SIN_HORARIO:'Core no encontró asignaturas en esa franja. Agrega una observación para un reemplazo excepcional.'})[e.message]||e.message;}finally{writing=false;renderAfterWrite(q,msg);}}
function renderAfterWrite(q,msg){if(!msg.textContent){render();}else if(msg.isConnected){msg.className='warn';for(const b of content.querySelectorAll('button[data-write]'))b.disabled=!canWrite();}}
const palette=['#2563EB','#9333EA','#059669','#EA580C','#DB2777','#0891B2','#CA8A04','#6366F1','#BE123C','#475569','#0D9488','#7C3AED','#65A30D','#B45309','#0369A1','#A21CAF','#C2410C','#166534','#1D4ED8','#9D174D','#4F46E5','#0F766E','#854D0E','#64748B'];
function validColor(v){return /^#[0-9a-f]{6}$/i.test(String(v||''));}
function professorColor(id){const p=people.find(p=>cleanId(p.profesor_id)===cleanId(id));if(validColor(p?.color))return String(p.color).toUpperCase();let h=0;for(const ch of cleanId(id))h=(h*31+ch.charCodeAt(0))>>>0;return palette[h%palette.length];}
function colorSettings(){
 const box=el('details');box.append(el('summary','Mi color de evaluaciones'));
 const wrap=el('div',null,'calform'), swatches=el('div'), picker=el('input'), preview=el('div','Vista previa · Mi evaluación','calchip'), save=el('button','Guardar mi color'), msg=el('div',null,'meta');
 picker.type='color';picker.value=professorColor(selected);picker.setAttribute('aria-label','Color personalizado');swatches.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
 function update(){preview.style.background=picker.value+'22';preview.style.borderLeft='5px solid '+picker.value;}
 for(const color of palette){const b=el('button');b.type='button';b.title=color;b.setAttribute('aria-label','Elegir '+color);b.style.cssText='background:'+color+';width:28px;height:28px;padding:0';b.onclick=()=>{picker.value=color;update();};swatches.append(b);}
 picker.oninput=update;save.disabled=!canWrite();save.onclick=async()=>{if(!canWrite())return;const value=picker.value;writing=true;save.disabled=true;try{await postCore({action:'guardar_color',color:value});await load();}catch(e){msg.textContent=e.message;msg.className='warn';}finally{writing=false;if(msg.isConnected&&msg.textContent)save.disabled=!canWrite();else render();}};
 wrap.append(swatches,el('div','O elige cualquier color personalizado:','meta'),picker,preview,save,msg);box.append(wrap);update();return box;
}
function activationSettings(){
 const box=el('details');box.append(el('summary',sessionToken?'Mi sesión NayPsis':'Activar edición / vincular Gmail'));
 const wrap=el('div',null,'calform'), msg=el('div',authWarning?'Sesión: '+authWarning:'','warn');
 const p=people.find(x=>cleanId(x.profesor_id)===detected);
 if(sessionToken){
  const end=el('button','Cerrar sesión personal');end.onclick=async()=>{if(!confirm('¿Cerrar la sesión personal en este navegador?'))return;end.disabled=true;try{await postCore({action:'cerrar_sesion',profesor_id:detected,token:sessionToken});GM_deleteValue('naypsis.session.'+detected);if(detected===ADMIN_ID)GM_setValue('naypsis.admin.auto.paused.v1',true);sessionToken='';actor=googleActor;await load();}catch(e){msg.textContent=e.message;end.disabled=false;}};
  wrap.append(el('div',detected===ADMIN_ID?'Administrador · sesión personal recordada y renovable automáticamente.':'Edición activada mediante clave personal.','meta'),end,msg);
 }else if(canWrite()){
  wrap.append(el('div','Tu cuenta Google ya está vinculada y permite editar.','meta'));
 }else{
  box.open=true;const key=el('input'), email=el('input'), save=el('button','Activar edición');
  key.type='password';key.placeholder='Clave personal de activación';key.autocomplete='off';key.maxLength=80;
  email.type='email';email.placeholder='Tu correo Gmail o institucional';email.autocomplete='email';email.maxLength=254;
  for(const i of [key,email])i.style.cssText='font:inherit;padding:8px;border:1px solid #b9cbd9;border-radius:6px;width:100%';
  const linked=p?.correo_vinculado===true||String(p?.correo_vinculado).toLowerCase()==='true';
  if(detected===ADMIN_ID){const auto=el('button','Activar automáticamente con Google');auto.type='button';auto.onclick=()=>{GM_setValue('naypsis.admin.auto.paused.v1',false);load();};wrap.append(el('div','Administrador: acceso automático con tu cuenta Google verificada. Si Core no puede verificarla, utiliza la clave personal de respaldo una sola vez.','meta'),auto);}
  wrap.append(el('div',detected===ADMIN_ID?'Clave personal de respaldo (solo si falla Google).':'Solicita al administrador tu clave personal de un solo uso.','meta'),key);
  if(!linked)wrap.append(el('div','Registra tu correo Google (no reemplaza la clave).','meta'),email);
  else wrap.append(el('div','Tu correo ya está registrado en Core.','meta'));
  save.onclick=async()=>{if(writing||selected!==detected||!detected)return;const id=detected,k=key.value.trim();if(!k||(!linked&&!email.value.trim())){msg.textContent='Completa los campos solicitados.';return;}writing=true;save.disabled=true;try{const r=await postCore({action:'activar_docente',profesor_id:id,clave:k,email:linked?'':email.value.trim(),token:''});if(cleanId(r.actor)!==id||!r.token)throw Error('Respuesta de activación inválida');GM_setValue('naypsis.session.'+id,r.token);if(id===ADMIN_ID)GM_setValue('naypsis.admin.auto.paused.v1',false);key.value='';await load();}catch(e){msg.textContent=e.message;save.disabled=false;}finally{writing=false;if(!msg.isConnected)render();}};
  wrap.append(save,msg);
 }
 box.append(wrap);return box;
}
// Evaluation hours are civil times, matched by date, teacher, course and subject.
function evaluationSlots(rows,r,date){
 const day=new Date(String(date)+'T12:00:00Z').getUTCDay();
 if(!Number.isInteger(day))return [];
 const intervals=rows.filter(h=>cleanId(h.profesor_id)===cleanId(r.profesor_id)&&cleanId(h.curso_id)===cleanId(r.curso_id)&&norm(h.asignatura)===norm(r.asignatura)&&dayNumber(h.dia)===day).map(h=>({a:time(h.inicio),b:time(h.fin)})).filter(h=>h.a!==null&&h.b!==null&&h.b>h.a).sort((x,y)=>x.a-y.a||x.b-y.b);
 const out=[];for(const h of intervals){const last=out.at(-1);if(last&&h.a<=last.b)last.b=Math.max(last.b,h.b);else out.push({...h});}return out;
}
function evaluationTime(rows,r){
 const a=time(r.inicio),b=time(r.fin);if(a!==null&&b!==null&&b>a)return {a,b,source:'stored'};
 const slots=evaluationSlots(rows,r,r.fecha);return slots.length===1?{...slots[0],source:'inferred'}:{a:null,b:null,source:slots.length?'ambiguous':'missing'};
}
function courseOrder(cs,a,b){
 const x=cs.get(cleanId(a))||{},y=cs.get(cleanId(b))||{};
 const stage=c=>String(c.codigo)==='10'?0:String(c.codigo)==='110'?1:['310','410','510'].includes(String(c.codigo))?2:3;
 return stage(x)-stage(y)||(Number(x.grado)||0)-(Number(y.grado)||0)||String(x.letra||'').localeCompare(String(y.letra||''),'es',{numeric:true,sensitivity:'base'})||cleanId(a).localeCompare(cleanId(b),'es');
}
// Subject colors belong exclusively to the picker; calendar cards still use professorColor().
function subjectKey(value){
 const n=norm(value);
 if(/^(lenguaje(?: y comunicacion)?|lengua y literatura)$/.test(n))return 'lenguaje';
 if(/^historia(?:,? geografia(?: y ciencias sociales)?)?$/.test(n))return 'historia';
 if(/^(idioma extranjero:\s*)?ingles$/.test(n))return 'ingles';
 if(/^educacion fisica(?: y salud)?$/.test(n))return 'educacion fisica';
 if(/^consejo (?:de )?curso$/.test(n))return 'consejo de curso';
 return n;
}
function subjectColors(rows){
 const fixed={'lenguaje':'#EA580C','historia':'#15803D','filosofia':'#7C3AED','matematica':'#2563EB','ingles':'#DB2777','ciencias naturales':'#0891B2','orientacion':'#CA8A04','consejo de curso':'#64748B','educacion fisica':'#0F766E','biologia':'#65A30D','fisica':'#0369A1','quimica':'#A21CAF','artes visuales':'#BE123C','musica':'#B45309','religion':'#854D0E','tecnologia':'#4F46E5'};
 const extra=['#9D174D','#0E7490','#166534','#C2410C','#6D28D9','#475569','#4338CA','#A16207','#047857','#B91C1C','#1D4ED8','#9333EA','#C026D3','#4D7C0F','#155E75','#92400E'];
 const out=new Map(Object.entries(fixed)),used=new Set(out.values());
 const keys=[...new Set(rows.map(r=>subjectKey(r.asignatura)))].sort((a,b)=>a.localeCompare(b,'es'));
 for(const k of keys){if(out.has(k))continue;let hash=0;for(const ch of k)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 let color=extra.map((_,i)=>extra[(hash+i)%extra.length]).find(c=>!used.has(c));
 if(!color){let hue=hash%360;do{color=`hsl(${hue} 64% 36%)`;hue=(hue+137)%360;}while(used.has(color));}
 out.set(k,color);used.add(color);
 }return out;
}
function evaluationPickerOptions(assignments,rows,cs,date,filterCourse){
 const unique=new Map();for(const r of assignments){if(filterCourse&&cleanId(r.curso_id)!==filterCourse)continue;const k=JSON.stringify([cleanId(r.curso_id),norm(r.asignatura)]);if(!unique.has(k))unique.set(k,r);}
 return [...unique.values()].map(r=>({r,slots:evaluationSlots(rows,r,date),key:subjectKey(r.asignatura)})).sort((a,b)=>Number(b.slots.length>0)-Number(a.slots.length>0)||a.key.localeCompare(b.key,'es')||courseOrder(cs,a.r.curso_id,b.r.curso_id)||norm(a.r.asignatura).localeCompare(norm(b.r.asignatura),'es'));
}
function evaluationSubjectPicker(options,colors,date,onChange){
 const pick=el('details',null,'subject-picker'),summary=el('summary'),dot=el('span',null,'subject-dot'),choice=el('span',null,'subject-choice'),list=el('div',null,'subject-list');
 summary.setAttribute('aria-label','Elegir curso y asignatura');summary.append(dot,choice);pick.append(summary,list);
 let selectedIndex=options.length?0:-1;const buttons=[];
 const day=days[new Date(date+'T12:00:00Z').getUTCDay()].toLocaleLowerCase('es-CL');
 function sync(){const o=options[selectedIndex];choice.textContent=o?courseLabel(cs.get(cleanId(o.r.curso_id)))+' · '+o.r.asignatura:'Sin asignaciones disponibles';dot.hidden=!o;if(o)dot.style.setProperty('--subject-color',colors.get(o.key));buttons.forEach(([i,b])=>b.setAttribute('aria-pressed',String(i===selectedIndex)));}
 for(const [same,title] of [[true,'Asignaturas del '+day],[false,'Otros días']]){
  list.append(el('div',title,'subject-section'));const entries=options.map((o,i)=>({o,i})).filter(({o})=>Boolean(o.slots.length)===same);
  if(!entries.length)list.append(el('div',same?'Sin asignaturas con horario registrado para este día.':'No hay otras asignaturas.','subject-empty'));
  for(const {o,i} of entries){const b=el('button',null,'subject-option');b.type='button';b.style.setProperty('--subject-color',colors.get(o.key));b.append(el('span',courseLabel(cs.get(cleanId(o.r.curso_id)))+' · '+o.r.asignatura,'subject-label'));if(same)b.append(el('span',o.slots.map(h=>fmt(h.a)+' – '+fmt(h.b)).join(' / '),'subject-hours'));
   b.onclick=()=>{selectedIndex=i;sync();pick.open=false;summary.focus();onChange();};buttons.push([i,b]);list.append(b);
  }
 }
 pick.addEventListener('keydown',e=>{if(e.key==='Escape'&&pick.open){e.preventDefault();pick.open=false;summary.focus();}});
 pick.addEventListener('focusout',e=>{if(e.relatedTarget&&!pick.contains(e.relatedTarget))pick.open=false;});
 sync();return {element:pick,current:()=>options[selectedIndex]||null};
}
function orderEvaluations(rows,cs,records){
 return records.map(r=>({r,h:evaluationTime(rows,r)})).sort((x,y)=>(x.h.a??Infinity)-(y.h.a??Infinity)||courseOrder(cs,x.r.curso_id,y.r.curso_id)||(x.h.b??Infinity)-(y.h.b??Infinity)||norm(x.r.asignatura).localeCompare(norm(y.r.asignatura),'es')||cleanId(x.r.evaluacion_id).localeCompare(cleanId(y.r.evaluacion_id)));
}
function profileRoles(id){const roles=(data?.ROLES_CALENDARIO||[]).filter(r=>cleanId(r.profesor_id)===id).map(r=>String(r.rol));return ['DOCENTE',...new Set(roles)];}
// Vista de prueba exclusivamente para el administrador autenticado.
// Administration tab — all operations are reauthorized by Core.
let adminCache=null,adminBusy=false,adminPage='profesores',adminTarget='',adminSearch='',adminMessage='',adminKey=null;
function adminAllowed(){return adminTester()&&testMode==='ADMINISTRADOR';}
function adminButton(label,fn,disabled=false){const b=el('button',label);b.type='button';b.disabled=disabled||adminBusy;b.onclick=fn;return b;}
async function adminCall(q,question){
 if(!adminAllowed()||adminBusy)return;if(question&&!confirm(question))return;
 adminBusy=true;adminMessage='Consultando Core…';adminKey=null;render();
 try{const r=await postCore(q);if(!adminAllowed())return;
  if(r.clave)adminKey={value:r.clave,expires:r.vence};
  if(q.action==='admin_profesor_crear')adminTarget=r.id;
  if(q.action==='admin_panel')adminCache=r;else{adminMessage='Operación completada.';adminCache=await postCore({action:'admin_panel'});}
  if(q.action==='admin_roles'||q.action==='admin_profesor_estado'||q.action==='admin_profesor_crear'){
   // Update current catalog metadata without reloading jefatura or replacing the active session.
   const x=await query();if(adminAllowed()){const t=x.tables;data.PROFESORES=t.PROFESORES.map(rowClean);data.ROLES_CALENDARIO=t.ROLES_CALENDARIO.map(rowClean);people=data.PROFESORES.filter(p=>String(p.anio)===adminCache.anio&&norm(p.estado)!=='desactivado'&&p.profesor_id&&p.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));select.replaceChildren(new Option('Seleccionar profesor',''));for(const p of people)select.add(new Option(p.nombre,cleanId(p.profesor_id)));select.value=selected;}
  }
  adminMessage=q.action==='admin_panel'?'Datos administrativos actualizados.':'Operación completada.';
 }catch(e){adminMessage='No se pudo confirmar la operación: '+e.message+'. Actualiza el panel antes de reintentar.';}finally{adminBusy=false;if(adminAllowed()&&tab==='admin')render();}
}
function renderAdmin(){
 if(!adminAllowed())return;
 const w=el('div',null,'admin-console'), bar=el('div',null,'admin-toolbar');content.append(w);
 w.append(el('h2','Administración NayPsis'),el('div','Acceso exclusivo de administrador · Los cambios afectan Core, no crean ni eliminan cuentas en NAPSIS.','meta'));
 for(const [id,label] of [['profesores','Profesores y roles'],['activaciones','Activaciones'],['claves','Claves y sesiones'],['sync','Sincronización']]){const b=adminButton(label,()=>{adminPage=id;adminKey=null;render();});if(adminPage===id)b.classList.add('active');bar.append(b);}bar.append(adminButton('↻ Actualizar',()=>adminCall({action:'admin_panel'})));w.append(bar,el('div',adminMessage,'status'));
 if(adminPage==='sync'){
  const b=el('div',null,'admin-box'),on=GM_getValue('naypsis.sync.pilot.enabled.v1',false)===true;
  b.append(el('h3','NayPsis Sync · Piloto administrativo'),el('div','Relee datos oficiales de NAPSIS. No repite Guardar en NAPSIS. Las eliminaciones y la persistencia no confirmada quedan para revisión.','meta'));
  b.append(adminButton(on?'Desactivar piloto':'Activar piloto',()=>{if(!on&&!confirm('¿Autorizas la sincronización de registros escolares en el libro privado de Core desde tu sesión? Solo administrador en esta primera versión.'))return;GM_setValue('naypsis.sync.pilot.enabled.v1',!on);render();}),adminButton('Actualizar estado',()=>render()));
  const link=el('a','Abrir informe de notas para procesar pendientes');link.href='https://snd.napsis.cl/fesantamaria/informes/notas/curso/index.phtml#naypsis-sync';link.target='_blank';link.rel='noopener';b.append(link);w.append(b);
  const q=GM_listValues().filter(k=>k.startsWith('naypsis.sync.pilot.job.v1:')).map(k=>[k,GM_getValue(k,null)]).filter(([k,x])=>x);for(const [k,x] of q){const card=el('div',null,'admin-box');card.append(el('strong',x.module+' · '+x.course),el('div',x.status+' · '+(x.updated||''),'meta'),el('div',x.message||'','meta'));w.append(card);}return;
 }
 if(!adminCache){if(!adminBusy)w.append(adminButton('Cargar administración',()=>adminCall({action:'admin_panel'})));return;}
 const records=adminCache.profesores||[],requests=adminCache.solicitudes||[],year=adminCache.anio;
 if(adminKey){const keybox=el('div',null,'admin-box'), field=el('input');field.readOnly=true;field.value=adminKey.value;field.type='password';field.setAttribute('aria-label','Clave generada');keybox.append(el('strong','Clave privada nueva · visible solo en esta respuesta'),field,el('div','Vence: '+adminKey.expires,'meta'),adminButton('Mostrar / ocultar',()=>{field.type=field.type==='password'?'text':'password';}),adminButton('Copiar clave',async()=>{try{await navigator.clipboard.writeText(field.value);}catch(e){field.type='text';field.select();}}),adminButton('Ocultar definitivamente',()=>{adminKey=null;render();}));w.append(keybox);}
 if(adminPage==='activaciones'){
  w.append(el('h3','Solicitudes de activación'));if(!requests.length)w.append(el('div','No hay solicitudes pendientes.','meta'));
  for(const r of requests){const box=el('div',null,'admin-box');box.append(el('strong',r.nombre),el('div',r.correo+' · '+r.profesor_id,'meta'),el('div',r.aprobada?'Aprobada · el profesor debe volver a pulsar Activar edición':r.vigente?'Pendiente de revisión':'Vencida o no disponible','meta'),el('div','Vence: '+r.vence,'meta'));box.append(adminButton('Aprobar',()=>adminCall({action:'admin_activacion',solicitud_id:r.solicitud_id,decision:'aprobar'},'¿Confirmas la identidad y autorizas el acceso de '+r.nombre+'?'),!r.vigente||r.aprobada||r.profesor_id===ADMIN_ID),adminButton('Rechazar',()=>adminCall({action:'admin_activacion',solicitud_id:r.solicitud_id,decision:'rechazar'},'¿Rechazar esta solicitud?')));w.append(box);}return;
 }
 if(adminPage==='claves'){
  const box=el('div',null,'admin-box');box.append(el('h3','Claves generales'),el('div','Un solo uso, 48 horas, requieren aprobación.','meta'),adminButton('Generar clave general',()=>adminCall({action:'admin_clave',tipo:'general'})));w.append(box);
  for(const [tipo,label] of [['atrasos','Extractor de atrasos y nóminas'],['anotaciones','Importador de anotaciones'],['notas','Importador de notas'],['rie','Piloto RIE Smart']]){const st=adminCache.claves[tipo],b=el('div',null,'admin-box');b.append(el('strong',label),el('div',st?.activa?'Vigente hasta '+st.vence:'Sin clave vigente','meta'),adminButton('Generar clave',()=>adminCall({action:'admin_clave',tipo},'¿Generar clave? Invalida la clave anterior de este módulo.')),adminButton('Revocar clave',()=>adminCall({action:'admin_revocar',tipo},'¿Revocar la clave del módulo?'),!st?.activa));w.append(b);}
  w.append(el('div','Las claves personales y la revocación de sesiones se administran en Profesores y roles.','meta'));return;
 }
 const create=el('div',null,'admin-box'),name=el('input');name.placeholder='Nombre completo tal como aparece en NAPSIS';name.maxLength=160;create.append(el('h3','Agregar profesor'),name,adminButton('Agregar',()=>{if(name.value.trim())adminCall({action:'admin_profesor_crear',nombre:name.value.trim()},'¿Agregar este perfil a Core?');}));w.append(create);
 const search=el('input');search.type='search';search.placeholder='Buscar profesor…';search.value=adminSearch;const list=el('div',null,'admin-prof-list'), detail=el('div');w.append(search,list,detail);
 const showList=()=>{list.replaceChildren();for(const p of records.filter(r=>norm(r.nombre).includes(norm(adminSearch))).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'))){const b=adminButton(p.nombre+' · '+p.estado+(p.sesion?.activa?' · Sesión activa':''),()=>{adminTarget=p.id;adminKey=null;render();});b.style.textAlign='left';if(p.id===adminTarget)b.classList.add('active');list.append(b);}};search.oninput=()=>{adminSearch=search.value;showList();};showList();
 const p=records.find(r=>r.id===adminTarget);if(!p){detail.append(el('div','Selecciona un profesor para administrar sus permisos.','meta'));return;}
 const b=el('div',null,'admin-box');detail.append(b);const locked=p.id===ADMIN_ID, inactive=norm(p.estado)==='desactivado';b.append(el('h3',p.nombre),el('div',p.id+' · '+p.estado+' · '+(p.correo||'Sin correo vinculado'),'meta'),el('div',p.sesion?.activa?'Sesión vigente hasta '+p.sesion.vence:'Sin sesión vigente','meta'),el('div',p.invitacion?.activa?'Clave personal pendiente hasta '+p.invitacion.vence:'Sin clave personal pendiente','meta'));
 b.append(adminButton(inactive?'Reactivar profesor':'Desactivar profesor',()=>adminCall({action:'admin_profesor_estado',objetivo_id:p.id,estado:inactive?'OK':'DESACTIVADO'},inactive?'¿Reactivar este perfil?':'¿Desactivar? Se revocarán sus sesiones y claves pendientes. Sus registros históricos se conservan.'),locked),adminButton('Generar clave personal',()=>adminCall({action:'admin_clave',tipo:'personal',objetivo_id:p.id},'¿Generar clave personal para '+p.nombre+'? Reemplaza la anterior.'),locked||inactive),adminButton('Revocar sesión y claves',()=>adminCall({action:'admin_revocar',tipo:'personal',objetivo_id:p.id},'¿Revocar el acceso de '+p.nombre+'?'),locked));
 b.append(el('h3','Roles y jefatura'),el('div',locked?'DOCENTE · ADMINISTRADOR (protegido)':'DOCENTE (perfil base)','meta'));
 const roles=p.roles||[],jefe=el('select');jefe.add(new Option('Sin jefatura',''));for(const [cid,c] of cs)jefe.add(new Option(courseLabel(c),cid));jefe.value=roles.find(r=>r.rol==='PROFESOR JEFE')?.curso_id||'';if(locked&&year==='2026'){jefe.value='2026-510-4-B';jefe.disabled=true;}b.append(el('div','Profesor Jefe'),jefe);
 const controls=[];
 for(const role of ['BOSS','CONVIVENCIA ESCOLAR']){
  const sec=el('div',null,'admin-role'),mode=el('select'),current=roles.filter(r=>r.rol===role);
  mode.add(new Option('Sin rol','none'));
  if(role!=='BOSS')mode.add(new Option('Todos los cursos','all'));
  mode.add(new Option(role==='BOSS'?'BOSS · asignar cursos':'Cursos específicos','some'));
  mode.value=current.some(r=>r.curso_id==='*')&&role!=='BOSS'?'all':current.length?'some':'none';
  const list=el('div',null,'event-scope'),checks=[],tools=el('div',null,'event-actions'),count=el('div',null,'meta');
  for(const [cid,c] of [...cs].sort(([a],[b])=>courseOrder(cs,a,b))){const lab=el('label'),cb=el('input');cb.type='checkbox';cb.value=cid;cb.checked=current.some(r=>r.curso_id===cid||r.curso_id==='*');cb.onchange=update;checks.push(cb);lab.append(cb,el('span',courseLabel(c)));list.append(lab);}
  const pickAll=el('button','Marcar todos'),clear=el('button','Quitar selección');pickAll.type=clear.type='button';pickAll.onclick=()=>{checks.forEach(c=>c.checked=true);update();};clear.onclick=()=>{checks.forEach(c=>c.checked=false);update();};tools.append(pickAll,clear);
  function update(){const show=mode.value==='some';list.hidden=tools.hidden=count.hidden=!show;count.textContent=checks.filter(c=>c.checked).length+' de '+checks.length+' cursos asignados';}
  mode.onchange=update;sec.append(el('strong',role),mode);if(role==='BOSS')sec.append(el('div','Selecciona los cursos que gestionará. No incluye automáticamente los cursos nuevos.','meta'));if(role==='BOSS'&&current.some(r=>r.curso_id==='*'))sec.append(el('div','Alcance anterior: todos los cursos. Al guardar, se reemplazará por la selección explícita.','warn'));sec.append(tools,count,list);b.append(sec);controls.push({role,mode,checks});update();
 }
 b.append(adminButton('Guardar roles',()=>{const result=[];if(jefe.value)result.push({rol:'PROFESOR JEFE',curso_id:jefe.value});for(const {role,mode,checks} of controls){if(mode.value==='all'&&role!=='BOSS')result.push({rol:role,curso_id:'*'});if(mode.value==='some'){const selectedCourses=checks.filter(c=>c.checked);if(!selectedCourses.length){alert('Selecciona al menos un curso para '+role);return;}for(const o of selectedCourses)result.push({rol:role,curso_id:o.value});}}adminCall({action:'admin_roles',objetivo_id:p.id,roles:result},'¿Guardar los roles de '+p.nombre+'?');},inactive));
}

function adminTester(){return detected===ADMIN_ID&&selected===detected&&actor===detected&&!!sessionToken&&profileRoles(detected).includes('ADMINISTRADOR');}
function simulatedMode(id){return id===selected&&adminTester()?testMode:'ADMINISTRADOR';}
function adminTestControls(){const w=el('div',null,'admin-test');w.append(el('strong','ADMIN · Probar vista:'));for(const [id,label] of [['ADMINISTRADOR','Admin'],['DOCENTE','Docente'],['PROFESOR JEFE','Profesor Jefe'],['BOSS','Boss'],['CONVIVENCIA ESCOLAR','Convivencia']]){const b=el('button',label,testMode===id?'active':'');b.type='button';b.setAttribute('aria-pressed',String(testMode===id));b.disabled=writing;b.onclick=()=>{if(!adminTester()||writing)return;testMode=id;filterCourse='';render();};w.append(b);}if(testMode!=='ADMINISTRADOR')w.append(el('div','Vista de prueba · Tu sesión sigue siendo de administrador. Los registros que guardes son reales.','meta'));return w;}
function jefeCourses(id){
 if(id===selected&&adminTester()&&!['ADMINISTRADOR','PROFESOR JEFE'].includes(testMode))return [];
 return [...new Set((data?.ROLES_CALENDARIO||[]).filter(r=>cleanId(r.profesor_id)===id&&r.rol==='PROFESOR JEFE').map(r=>cleanId(r.curso_id)).filter(c=>cs.has(c)))].sort((a,b)=>courseOrder(cs,a,b));
}
function canSeeJefe(id){return !!sessionToken&&id===detected&&id===actor&&jefeCourses(id).length>0;}
// Panel de jefatura: datos reales y preferencias visuales locales.
const jefeUI={course:'',student:'',search:'',onlyStudent:false,lateSort:'roster',lateFilter:'all'};
function jefeGrade(v){return typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=7?v:null;}
function jefeMean(values){const valid=values.map(jefeGrade).filter(v=>v!==null);return valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:null;}
function jefeFmt(v){return v===null?'—':v.toFixed(1).replace('.',',');}
function jefeMetricClass(label){return 'jefe-metric'+(/atraso|total confirmado|registros con total/i.test(label)?' jefe-colored jefe-late':/asistencia|ausentes/i.test(label)?' jefe-colored jefe-att':/anotaciones/i.test(label)?' jefe-colored jefe-ann':/promedio|calificaciones/i.test(label)?' jefe-colored jefe-grades':'');}
// Solo se guardan preferencias visuales, nunca datos de estudiantes.
css.textContent+=` .jefe-panel .jefe-neutral{--jc:#7893a8;--jb:#f4f8fc;--jt:#174b73}.jefe-panel .jefe-fold{padding:0;overflow:hidden}.jefe-panel .jefe-fold-header{display:flex;align-items:center;gap:8px;padding:0 9px 0 0;background:var(--jb)}.jefe-panel .jefe-fold-toggle{flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;background:transparent;color:var(--jt);border:0;font-weight:700;font-size:14px;padding:11px 12px;border-radius:0}.jefe-panel .jefe-fold-toggle:focus-visible{outline:2px solid var(--jc);outline-offset:-3px}.jefe-panel .jefe-fold-icon{font-size:20px;line-height:1;min-width:18px;text-align:center}.jefe-panel .jefe-fold-body{padding:10px 12px 12px;border-top:1px solid var(--jc)}.jefe-panel .jefe-fold-body[hidden]{display:none!important}.jefe-panel .jefe-fold-body>h3:first-child{margin-top:0}.jefe-panel .jefe-fold-header>button:not(.jefe-fold-toggle){flex:none;font-size:12px;padding:5px 8px}.jefe-panel .jefe-fold-closed{margin:6px 0}.jefe-panel .jefe-fold-closed .jefe-fold-toggle{padding-top:8px;padding-bottom:8px}`;
const jefeFoldKey='naypsis.jefe.fold.v1';
let jefeFoldState={};try{const v=GM_getValue(jefeFoldKey,{});if(v&&typeof v==='object'&&!Array.isArray(v))jefeFoldState=v;}catch(e){}
let jefeFoldSeq=0;
function jefeFold(kind,title,key,defaultOpen=false,description=''){
 const section=el('section',null,'jefe-colored jefe-'+kind+' jefe-fold'),header=el('div',null,'jefe-fold-header'),button=el('button',null,'jefe-fold-toggle'),label=el('span',title),indicator=el('span',null,'jefe-fold-icon'),body=el('div',null,'jefe-fold-body');
 button.type='button';indicator.setAttribute('aria-hidden','true');body.id='naypsis-jefe-fold-'+(++jefeFoldSeq);button.setAttribute('aria-controls',body.id);button.append(label,indicator);header.append(button);section.append(header,body);
 const apply=open=>{body.hidden=!open;button.setAttribute('aria-expanded',String(open));indicator.textContent=open?'−':'+';button.title=(open?'Minimizar ':'Expandir ')+title;section.classList.toggle('jefe-fold-closed',!open);};
 apply(typeof jefeFoldState[key]==='boolean'?jefeFoldState[key]:defaultOpen);
 button.onclick=()=>{const open=body.hidden;jefeFoldState[key]=open;apply(open);try{GM_setValue(jefeFoldKey,jefeFoldState);}catch(e){}};
 if(description)body.append(el('p',description,'meta'));
 return {section,header,button,body};
}
function jefeSection(kind,title,description,key){return jefeFold(kind,title,key||'course-'+kind,false,description).section;}
function jefeTable(headers){const wrap=el('div',null,'jefe-table-wrap'),table=el('table',null,'jefe-table'),thead=el('thead'),tr=el('tr'),tbody=el('tbody');headers.forEach(h=>tr.append(el('th',h,/atrasos/i.test(h)?'jefe-late':/semestre|anual proyectado/i.test(h)?'jefe-grades':'')));thead.append(tr);table.append(thead,tbody);wrap.append(table);return {wrap,tbody};}
function jefeCell(tr,value,cls){const td=el('td',null,cls);if(value instanceof Node)td.append(value);else td.textContent=String(value??'—');tr.append(td);return td;}
function jefeGradeCell(tr,v){jefeCell(tr,jefeFmt(v),v!==null&&v<4?'jefe-low':'');}
// Datos reales: solo mediante sesión autenticada, sin guardar datos privados en GM/localStorage.
function jefeLatePeriodsDetail(target,a,record,error){
 const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;';target.append(grid);
 const periods=new Map((record?.periods||[]).map(r=>[r.id,r]));const count=id=>{const n=periods.get(id)?.total;return Number.isSafeInteger(n)&&n>=0?n:null;};
 function card(label,value,range){const b=el('div',null,'jefe-metric jefe-metric-late');b.style.cssText='background:#fffaf0;border:1px solid #e3bd87;border-radius:8px;padding:10px;min-width:0;overflow-wrap:anywhere;';b.append(el('div',label,'meta'),el('strong',value===null?'—':String(value)));if(range)b.append(el('div',range,'meta'));grid.append(b);return b;}
 const range=id=>{const r=periods.get(id);return r?r.inicio+' – '+r.fin:'';};
 card('Última semana (7 días)',count('week'),range('week'));card('Último mes (30 días)',count('month'),range('month'));
 const s1=count('s1'),s2=count('s2'),annual=s1!==null&&s2!==null?s1+s2:a.late;
 const b=card('Anual',annual,s1!==null&&s2!==null?'Suma de semestres':'Total anual de la extracción anterior');
 for(const [id,label] of [['s1','1.er semestre'],['s2','2.º semestre']]){const row=el('div');row.style.cssText='border-top:1px solid #e3bd87;margin-top:6px;padding-top:5px;';row.append(el('div',label+': '+(count(id)??'—')),el('div',range(id)|| (id==='s1'?'01/03 – 05/07':'06/07 – 17/12'),'meta'));b.append(row);}
 if(record)target.append(el('div','Corte de períodos recientes: '+record.asof+' · Captura: '+record.actualizado,'meta'));
 if(s1!==null&&s2!==null&&a.late!==null&&a.late!==annual)target.append(el('div','Total anual anterior: '+a.late+'. El desglose corresponde a una captura distinta.','meta'));
 if(a.late!==null)target.append(el('div','Total anual original: '+a.late+' · '+a.inicio+' al '+a.fin+' · Actualizado: '+a.updated,'meta'));
 if(error||!record)target.append(el('p',error||'Desglose pendiente de extracción. Se conserva el total anual original.','warn'));
 target.append(el('div','— = sin dato confirmado; no equivale a cero.','meta'));
}
function jefeJoinData(rows,nomina){
 const map=new Map();for(const r of rows){const id=cleanId(r.estudiante_id),v=r.total_anual;if(!id||map.has(id))throw Error('Identificadores de atrasos duplicados o inválidos.');map.set(id,{late:Number.isSafeInteger(v)&&v>=0?v:null,updated:r.actualizado||'',inicio:r.inicio||'',fin:r.fin||''});}
 const used=new Set(),students=[];if(Array.isArray(nomina))for(const r of nomina){const id=cleanId(r.id);if(!id||used.has(id))throw Error('Nómina duplicada o inválida.');used.add(id);students.push({id,name:String(r.name),...(map.get(id)||{late:null}),matched:true});}
 let n=0;for(const [id,r] of map)if(!used.has(id))students.push({id,name:'Registro sin nombre '+(++n),...r,matched:false});
 return students;
}
// El total anual proviene exclusivamente de Core. Nunca estimar ceros ni semestres.
function jefeLateSummary(students,hasRoster){
 const primary=hasRoster?students.filter(r=>r.matched):students;
 const confirmed=primary.filter(r=>r.late!==null);
 return {primary,confirmed:confirmed.length,total:confirmed.length?confirmed.reduce((n,r)=>n+r.late,0):null,positive:confirmed.filter(r=>r.late>0).length,missing:primary.length-confirmed.length,unmatched:hasRoster?students.length-primary.length:0};
}
function jefeLateView(students,search,filter,sort){
 const q=norm(search);const out=students.filter(a=>norm(a.name).includes(q)&&(filter==='positive'?a.late!==null&&a.late>0:filter==='missing'?a.late===null:filter==='zero'?a.late===0:true));
 if(sort==='desc'||sort==='asc')out.sort((a,b)=>a.late===null?(b.late===null?0:1):b.late===null?-1:sort==='desc'?b.late-a.late:a.late-b.late);
 return out;
}
function jefeRealAnnList(target,rows,withName){
 const sorted=[...rows].sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
 if(!sorted.length){target.append(el('p','No hay anotaciones importadas para esta selección. No certifica ausencia de anotaciones.','meta'));return;}
 for(const a of sorted){const typ=a.tipo==='positiva'?'Positiva':a.tipo==='negativa'?'Negativa':'Sin clasificar';const card=el('div',null,'jefe-annotation '+(a.tipo==='positiva'?'jefe-positive':a.tipo==='negativa'?'jefe-negative':'jefe-follow'));card.append(el('strong',typ+(withName?' · '+a.name:'')),el('div',String(a.fecha).split('-').reverse().join('/'),'meta'),el('div',a.texto_original));target.append(card);}
}
// Historial agrupado en el orden original de la nómina, independiente de filtros de atrasos.
css.textContent+=` .jefe-ann-student{background:#fff;border:1px solid #d9c7f7;border-radius:6px;margin:5px 0;overflow:hidden}.jefe-ann-student>summary{display:flex;align-items:center;gap:8px;flex-wrap:wrap;cursor:pointer;padding:8px 10px;color:#5b21b6;font-size:13px;font-weight:700;list-style:none}.jefe-ann-student>summary::-webkit-details-marker{display:none}.jefe-ann-student>summary:focus-visible{outline:2px solid #7c3aed;outline-offset:-2px}.jefe-ann-student>summary::after{content:'+';font-size:18px;line-height:1;margin-left:auto}.jefe-ann-student[open]>summary::after{content:'−'}.jefe-ann-student[open]>summary{border-bottom:1px solid #d9c7f7;background:#faf7ff}.jefe-ann-name{flex:1;min-width:160px;overflow-wrap:anywhere}.jefe-ann-totals{display:flex;gap:5px;flex-wrap:wrap;font-size:11px;font-weight:600}.jefe-ann-totals>span{padding:2px 6px;border-radius:4px;background:#f3edff}.jefe-ann-totals .ann-pos{background:#eaf7ed;color:#166534}.jefe-ann-totals .ann-neg{background:#fee2e2;color:#991b1b}.jefe-ann-totals .ann-other{background:#f1f5f9;color:#475569}.jefe-ann-records{padding:4px 10px}.jefe-ann-group-tools{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0}.jefe-ann-group-tools button{font-size:12px;padding:5px 8px}`;
function jefeAnnGroups(target,students,rows,drawRecords){
 const byId=new Map(students.map(s=>[s.id,[]]));
 for(const r of rows){const group=byId.get(cleanId(r.estudiante_id));if(group)group.push(r);}
 if(!students.length){target.append(el('p','No hay estudiantes en la nómina disponible.','meta'));return;}
 const tools=el('div',null,'jefe-ann-group-tools'),expand=el('button','Expandir todos'),collapse=el('button','Minimizar todos'),list=el('div'),groups=[];
 expand.type=collapse.type='button';tools.append(expand,collapse);target.append(tools,list);
 for(const [index,s] of students.entries()){
  const records=byId.get(s.id),positive=records.filter(a=>a.tipo==='positiva').length,negative=records.filter(a=>a.tipo==='negativa').length,other=records.length-positive-negative;
  const group=el('details',null,'jefe-ann-student'),header=el('summary'),name=el('span',(index+1)+'. '+s.name,'jefe-ann-name'),totals=el('span',null,'jefe-ann-totals'),body=el('div',null,'jefe-ann-records');
  totals.append(el('span',records.length+' importadas'),el('span',positive+' positivas','ann-pos'),el('span',negative+' negativas','ann-neg'),el('span',other+' otras','ann-other'));
  header.append(name,totals);group.append(header,body);list.append(group);groups.push(group);
  // Renderizado diferido: no se expanden cientos de anotaciones al abrir el panel.
  let drawn=false;group.addEventListener('toggle',()=>{if(group.open&&!drawn){drawn=true;drawRecords(body,records);}});
 }
 expand.onclick=()=>{groups.forEach(g=>{g.open=true;});};collapse.onclick=()=>{groups.forEach(g=>{g.open=false;});};
}

// Calificaciones reales: se conservan P y F de NAPSIS; medias generales solo referenciales.
function jefeRealSubjects(record){const map=new Map();for(const c of record?.columnas||[]){const name=c.asignatura||'Otras columnas del informe';if(!map.has(name))map.set(name,{name,columns:[]});map.get(name).columns.push(c);}return [...map.values()].map(s=>{const pick=(kind,sem)=>{const a=s.columns.filter(c=>c.tipo===kind&&(sem===undefined||c.semestre===sem));return a.length===1?jefeGrade(a[0].nota):null;};const s1=pick('promedio_periodo',1),s2=pick('promedio_periodo',2),final=pick('final_asignatura');return {...s,s1,s2,final,annual:final??jefeMean([s1,s2])};});}
function jefeRealGeneral(record){const subs=jefeRealSubjects(record).filter(s=>!/(^|\b)(religion|orientacion|acogida)(\b|$)|otras columnas del informe/.test(String(s.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()));return {s1:jefeMean(subs.map(s=>s.s1)),s2:jefeMean(subs.map(s=>s.s2)),annual:jefeMean(subs.map(s=>s.annual))};}
// Presentación de notas: no cambia los valores, ni la lógica de cálculo ni las consultas a Core.
css.textContent+=` .jefe-panel .jefe-detail[hidden]{display:none!important}.jefe-panel .jefe-detail-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:4px 0 12px}.jefe-panel .jefe-detail-heading h3{margin:0;flex:1;min-width:150px;overflow-wrap:anywhere}.jefe-panel .jefe-close-detail{background:#fff;color:#174b73;border:1px solid #9cb2c7;border-radius:6px;padding:7px 11px;font-weight:700;white-space:nowrap}.jefe-panel .jefe-close-detail:hover{background:#eaf2ff}.jefe-panel .jefe-grade-overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:5px 0 8px}.jefe-panel .jefe-grade-pill{display:flex;flex-direction:column;gap:3px;padding:6px 10px;border-radius:6px;border:1px solid transparent;min-width:76px;font-variant-numeric:tabular-nums;text-align:center;white-space:nowrap}.jefe-panel .jefe-grade-pill small{font-size:10px;font-weight:700;letter-spacing:.02em}.jefe-panel .jefe-grade-pill strong{font-size:17px;line-height:1.15}.jefe-panel .jefe-grade-overview .jefe-grade-pill{padding:10px 6px}.jefe-panel .jefe-grade-overview strong{font-size:24px}.jefe-panel .jefe-grade-s1{background:#eaf2ff;color:#174b73;border-color:#bcd2f5}.jefe-panel .jefe-grade-s2{background:#f2ebff;color:#5b21b6;border-color:#d6c5f7}.jefe-panel .jefe-grade-good{background:#dff4e5;color:#166534;border-color:#a7d8b6}.jefe-panel .jefe-grade-mid{background:#fff0d5;color:#854d0e;border-color:#edcc85}.jefe-panel .jefe-grade-bad{background:#fee2e2;color:#991b1b;border-color:#f3adad}.jefe-panel .jefe-grade-na{background:#f1f5f9;color:#475569;border-color:#d6dfe8}.jefe-panel .jefe-grade-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:12px 0 7px}.jefe-panel .jefe-grade-tools select{width:auto;max-width:100%}.jefe-panel .jefe-grade-card{background:#fff;border:1px solid #d4e0ed;border-left:4px solid #4d8cbd;border-radius:8px;margin:7px 0;overflow:hidden}.jefe-panel .jefe-grade-card[data-tone="bad"]{border-left-color:#b91c1c}.jefe-panel .jefe-grade-card[data-tone="mid"]{border-left-color:#b7791f}.jefe-panel .jefe-grade-card[data-tone="good"]{border-left-color:#15803d}.jefe-panel .jefe-grade-card>summary{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 10px;cursor:pointer;list-style:none}.jefe-panel .jefe-grade-card>summary::-webkit-details-marker{display:none}.jefe-panel .jefe-grade-card>summary::after{content:'+';font-size:20px;font-weight:bold;color:#174b73;margin-left:2px}.jefe-panel .jefe-grade-card[open]>summary::after{content:'−'}.jefe-panel .jefe-grade-card[open]>summary{border-bottom:1px solid #d4e0ed}.jefe-panel .jefe-grade-card>summary:focus-visible,.jefe-panel .jefe-close-detail:focus-visible{outline:2px solid #2563eb;outline-offset:-2px}.jefe-panel .jefe-grade-name{flex:1 1 230px;min-width:0;overflow-wrap:anywhere;font-weight:700;color:#17354d;font-size:14px}.jefe-panel .jefe-grade-chips{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}.jefe-panel .jefe-grade-trend{font-size:11px;color:#475569;font-weight:700;min-width:48px;text-align:center}.jefe-panel .jefe-grade-trend.up{color:#166534}.jefe-panel .jefe-grade-trend.down{color:#991b1b}.jefe-panel .jefe-grade-card-body{padding:8px 10px}.jefe-panel .jefe-grade-caption{font-size:11px;line-height:1.45;color:#475569;margin:4px 0}.jefe-panel .jefe-grade-card-body .jefe-table{min-width:0}.jefe-panel .jefe-grade-card-body td{white-space:normal;overflow-wrap:anywhere}`;
function jefeDetailHeading(target,name,close){const head=el('div',null,'jefe-detail-heading'),title=el('h3',name+' · Ficha individual'),b=el('button','× Cerrar ficha','jefe-close-detail');b.type='button';b.setAttribute('aria-label','Cerrar ficha individual');b.onclick=close;head.append(title,b);target.append(head);}
function jefeGradeTone(v){if(v===null)return 'na';const rounded=Math.round((v+Number.EPSILON)*10)/10;return rounded<4?'bad':rounded<5?'mid':'good';}
function jefeGradePill(label,v,kind){const tone=kind==='s1'||kind==='s2'?kind:jefeGradeTone(v),b=el('span',null,'jefe-grade-pill jefe-grade-'+tone);b.append(el('small',label),el('strong',jefeFmt(v)));return b;}
function jefeRealGradeDetail(target,record,error){
 if(!record){target.append(el('p',error||'Sin calificaciones importadas para este estudiante.','meta'));return;}
 const g=jefeRealGeneral(record),overview=el('div',null,'jefe-grade-overview');overview.append(jefeGradePill('PROMEDIO S1',g.s1,'s1'),jefeGradePill('PROMEDIO S2',g.s2,'s2'),jefeGradePill('ANUAL REFERENCIAL',g.annual));target.append(overview,el('p','P y F provienen de NAPSIS. Si falta F, se proyecta con los P disponibles. No es un cálculo oficial de promoción.','jefe-grade-caption'));
 if(record.capturado){let date=String(record.capturado);try{const d=new Date(date);if(Number.isFinite(d.getTime()))date=new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',dateStyle:'short',timeStyle:'short'}).format(d)+' (Chile)';}catch(e){}target.append(el('p','Captura: '+date,'jefe-grade-caption'));}
 const subjects=jefeRealSubjects(record),tools=el('div',null,'jefe-grade-tools'),sort=el('select'),list=el('div');sort.setAttribute('aria-label','Orden de asignaturas');for(const [v,l] of [['original','Orden de NAPSIS'],['low','Menor nota anual primero']])sort.add(new Option(l,v));const expand=el('button','Expandir asignaturas'),collapse=el('button','Minimizar asignaturas');expand.type=collapse.type='button';tools.append(sort,expand,collapse);target.append(tools,list);const cards=[];
 for(const sub of subjects){const d=el('details',null,'jefe-grade-card'),label=el('summary'),name=el('span',sub.name,'jefe-grade-name'),chips=el('span',null,'jefe-grade-chips'),body=el('div',null,'jefe-grade-card-body');d.dataset.tone=jefeGradeTone(sub.annual);chips.append(jefeGradePill('S1',sub.s1,'s1'),jefeGradePill('S2',sub.s2,'s2'),jefeGradePill(sub.final!==null?'FINAL':sub.annual!==null?'PROY.':'FINAL',sub.annual));if(sub.s1!==null&&sub.s2!==null){const delta=Math.round((sub.s2-sub.s1)*10)/10,trend=el('span',delta>0?'▲ +'+jefeFmt(delta):delta<0?'▼ '+jefeFmt(delta):'= 0,0','jefe-grade-trend '+(delta>0?'up':delta<0?'down':''));trend.title='Variación de S2 respecto de S1';chips.append(trend);}label.append(name,chips);d.append(label,body);let drawn=false;d.addEventListener('toggle',()=>{if(!d.open||drawn)return;drawn=true;const t=jefeTable(['Período','Evaluación / columna','Nota original']);for(const c of sub.columns){const tr=el('tr');jefeCell(tr,c.semestre===null?'—':String(c.semestre));jefeCell(tr,c.etiqueta||c.encabezados?.join(' / ')||'Sin título');jefeCell(tr,c.original||'—',jefeGrade(c.nota)!==null&&c.nota<4?'jefe-low':'');t.tbody.append(tr);}body.append(t.wrap);});cards.push({d,sub});}
 const order=()=>{const ordered=sort.value==='low'?[...cards].sort((a,b)=>(a.sub.annual??Infinity)-(b.sub.annual??Infinity)):cards;for(const c of ordered)list.append(c.d);};sort.onchange=order;expand.onclick=()=>cards.forEach(c=>{c.d.open=true;});collapse.onclick=()=>cards.forEach(c=>{c.d.open=false;});order();
}

// Descomprimir calificaciones sin modificar los valores originales.
function jefeUnpackGrades(result){
 if(!Array.isArray(result.rows))throw Error('Respuesta de notas inválida');
 if(result.formato!=='compacto_v1')return result.rows; // Core anterior
 if(!Array.isArray(result.esquemas))throw Error('Esquemas de notas inválidos');
 return result.rows.map(r=>{const cols=result.esquemas[r.esquema];if(!Array.isArray(cols)||!Array.isArray(r.valores)||r.valores.length!==cols.length||r.valores.some(v=>!Array.isArray(v)||v.length!==2||typeof v[0]!=='string'||(v[1]!==null&&jefeGrade(v[1])===null)))throw Error('Página de notas incompleta');return {estudiante_id:r.estudiante_id,capturado:r.capturado,actualizado:r.actualizado,columnas:cols.map((c,i)=>({...c,original:r.valores[i][0],nota:r.valores[i][1]}))};});
}
async function jefeFetchGrades(request,progress,valid,small=false){
 const fetchPage=(offset,limite,snapshot)=>request({formato:'compacto_v1',offset,limite,...(offset===0?{evolucion:true}:{}),...(snapshot?{snapshot}:{})});
 const transient=e=>/tiempo agotado|error de conexi[oó]n|CORE_OCUPADO/i.test(String(e.message));
 let result;
 progress(small?'Consultando notas por páginas…':'Consultando notas (respuesta compacta)…');result=await fetchPage(0,small?8:200);
 if(!valid())throw Error('Consulta cancelada');
 if(result.formato!=='compacto_v1')return {rows:jefeUnpackGrades(result),actualizado:result.actualizado,evolucion:result.evolucion,evolucionError:result.evolucion_error};
 const total=result.total,snapshot=result.snapshot,actualizado=result.actualizado,evolucion=result.evolucion,evolucionError=result.evolucion_error,rows=[],seen=new Set();
 if(!Number.isSafeInteger(total)||total<0||total>200||typeof snapshot!=='string'||!snapshot)throw Error('Metadatos de notas inválidos');
 while(true){
  if(!valid())throw Error('Consulta cancelada');
  if(result.formato!=='compacto_v1'||result.snapshot!==snapshot||result.total!==total||result.offset!==rows.length)throw Error('Las notas cambiaron durante la consulta; reintenta');
  const batch=jefeUnpackGrades(result);for(const r of batch){const id=cleanId(r.estudiante_id);if(!id||seen.has(id))throw Error('Registro duplicado en respuesta');seen.add(id);rows.push(r);}
  progress('Notas recibidas: '+rows.length+' / '+total);
  if(result.siguiente===null){if(rows.length!==total)throw Error('Consulta incompleta');break;}
  if(result.siguiente!==rows.length||!batch.length||rows.length>=total)throw Error('Paginación inválida');
  result=await fetchPage(rows.length,8,snapshot);
 }
 return {rows,actualizado,evolucion,evolucionError};
}
async function jefeReadBase(request,progress,valid){
 try{return await request('atrasos_consultar');}catch(e){
  if(!valid()||!/tiempo agotado|error de conexi[oó]n|CORE_OCUPADO|HTTP (?:429|5\d\d)/i.test(String(e.message)))throw e;
  progress('Atrasos no disponibles. Intentando cargar solo la nómina…');
  const x=await request('jefatura_nomina_consultar');return {...x,rows:[],atrasos_error:e.message};
 }
}
async function jefeTimedRequest(request,show,valid){
 const start=Date.now();let tick=setInterval(()=>{if(valid())show(Math.floor((Date.now()-start)/1000));},1000);
 try{return await request();}finally{clearInterval(tick);}
}

// Orden visual por profesor: únicamente claves de apartados, nunca datos de alumnos.
const jefeOrderDefault=['cite','late','roster','att','grades','ann'];
function jefeNormalizeOrder(value){
 const order=Array.isArray(value)?[...new Set(value.filter(k=>jefeOrderDefault.includes(k)))]:[];
 return [...order,...jefeOrderDefault.filter(k=>!order.includes(k))];
}
css.textContent+=` .jefe-order-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:7px 0 10px}.jefe-order-toolbar button{font-size:12px;padding:6px 9px}.jefe-order-hint{font-size:12px;color:#486579}.jefe-order-move{display:flex;gap:3px;flex:none}.jefe-panel .jefe-order-move button{font-size:15px;font-weight:700;padding:3px 9px;min-width:30px;color:#174b73;background:#fff}.jefe-order-move button:focus-visible{outline:2px solid #174b73;outline-offset:1px}.jefe-order-block{min-width:0}.jefe-order-toolbar .active{background:#174b73;color:white}`;
function jefeOrderPanel(target,identity,entries){
 const storageKey='naypsis.jefe.order.v1.'+encodeURIComponent(identity);
 let saved;try{saved=GM_getValue(storageKey,[]);}catch(e){}
 let order=jefeNormalizeOrder(saved),editing=false;
 const toolbar=el('div',null,'jefe-order-toolbar'),toggle=el('button','↕ Reordenar apartados'),reset=el('button','Restaurar orden original'),hint=el('span','','jefe-order-hint'),list=el('div',null,'jefe-order-list');
 toggle.type=reset.type='button';hint.setAttribute('aria-live','polite');toolbar.append(toggle,reset,hint);target.append(toolbar,list);
 const blocks=new Map(),buttons=new Map();
 for(const [key,fold,extra] of entries){
  const block=el('div',null,'jefe-order-block');block.dataset.jefeOrder=key;block.append(fold.section);if(extra)block.append(extra);blocks.set(key,block);
  const controls=el('span',null,'jefe-order-move'),up=el('button','↑'),down=el('button','↓');const title=fold.button.firstElementChild.textContent;
  for(const [b,label,delta] of [[up,'Subir',-1],[down,'Bajar',1]]){b.type='button';b.title=label+' '+title;b.setAttribute('aria-label',b.title);b.onclick=()=>move(key,delta,b);controls.append(b);}
  fold.header.append(controls);buttons.set(key,{controls,up,down});
 }
 function apply(){
  order.forEach((key,i)=>{const node=blocks.get(key);if(list.children[i]!==node)list.insertBefore(node,list.children[i]||null);});
  order.forEach((key,i)=>{const {controls,up,down}=buttons.get(key);controls.hidden=!editing;up.disabled=i===0;down.disabled=i===order.length-1;});
  reset.hidden=!editing;toggle.classList.toggle('active',editing);toggle.textContent=editing?'✓ Terminar de reordenar':'↕ Reordenar apartados';toggle.setAttribute('aria-pressed',String(editing));
 }
 function save(){try{GM_setValue(storageKey,order.slice());hint.textContent='Orden guardado en este navegador.';}catch(e){hint.textContent='Orden aplicado; no se pudo guardar la preferencia.';}}
 function move(key,delta,button){if(!editing)return;const i=order.indexOf(key),next=i+delta;if(i<0||next<0||next>=order.length)return;[order[i],order[next]]=[order[next],order[i]];apply();save();const {up,down}=buttons.get(key);(button.disabled?(delta<0?down:up):button).focus({preventScroll:true});}
 toggle.onclick=()=>{editing=!editing;apply();hint.textContent=editing?'Usa ↑ y ↓ para cambiar la posición de cada apartado.':'Orden personalizado aplicado.';};
 reset.onclick=()=>{order=jefeOrderDefault.slice();apply();save();};
 apply();
}

// Reglas de alerta provisionales del colegio. Punto de configuración para Administración futura.
const JEFE_RISK_RULES=Object.freeze({redBelow:4,academic:Object.freeze([Object.freeze({reds:3,below:5.5}),Object.freeze({reds:2,below:5})]),attendanceBelow:85});
function jefeSummarySubjects(record){return jefeRealSubjects(record).filter(s=>!/(^|\b)(religion|orientacion|acogida)(\b|$)|otras columnas del informe/.test(norm(s.name)));}
// Comparar con la precisión de un decimal que muestra el panel.
function jefeSummaryRound(v){return v===null?null:Math.round((v+Number.EPSILON)*10)/10;}
function jefeSummaryStudent(record,attendance=null,rules=JEFE_RISK_RULES){
 const subs=jefeSummarySubjects(record),numeric=subs.filter(s=>s.annual!==null),annual=jefeSummaryRound(jefeRealGeneral(record).annual);
 const reds=numeric.filter(s=>jefeSummaryRound(s.annual)<rules.redBelow),academic=annual===null?null:rules.academic.find(r=>reds.length>=r.reds&&annual<r.below)||null;
 const attendanceKnown=typeof attendance==='number'&&Number.isFinite(attendance)&&attendance>=0&&attendance<=100;
 return {annual,reds:reds.length,redNames:reds.map(s=>s.name),academic,attendance:attendanceKnown?attendance:null,attendanceRisk:attendanceKnown&&attendance<rules.attendanceBelow,projected:numeric.some(s=>s.final===null),numeric:numeric.length,subjects:subs.length};
}
function jefeWeekRange(today){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return {start:d.toISOString().slice(0,10),end:today};}
function jefeWeeklyRows(rows,today){const w=jefeWeekRange(today);return rows.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(String(r.fecha))&&r.fecha>=w.start&&r.fecha<=w.end).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));}
const jefeShortDate=s=>String(s).split('-').reverse().join('/');
css.textContent+=` .jefe-summary{margin:10px 0 14px}.jefe-summary .jefe-summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px}.jefe-summary h3{margin:0 0 8px;font-size:14px}.jefe-summary .jefe-summary-group{padding:12px;border:1px solid #d4e0ed;border-radius:8px;margin:8px 0;background:white}.jefe-summary .jefe-summary-good{background:#eef9f1;border-color:#a8d8b6;color:#166534}.jefe-summary .jefe-summary-risk{background:#fff5f4;border-color:#efb7b3;color:#991b1b}.jefe-summary .jefe-summary-week{background:#faf7ff;border-color:#ddcaf9;color:#5b21b6}.jefe-summary .jefe-summary-cite{background:#f5f7fa;color:#334155}.jefe-summary .jefe-summary-top{display:flex;align-items:center;gap:9px;text-align:left;background:#fff;border:1px solid #b4ddbf;color:#166534;border-radius:8px;padding:10px;width:100%;min-width:0}.jefe-summary .jefe-summary-top:hover{background:#dcfce7}.jefe-summary .jefe-summary-rank{flex:none;font-size:12px;font-weight:700;border-radius:50%;width:27px;height:27px;display:grid;place-items:center;background:#dcfce7}.jefe-summary .jefe-summary-person{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:700;font-size:13px}.jefe-summary .jefe-summary-score{font-size:23px;font-weight:700;font-variant-numeric:tabular-nums}.jefe-summary .jefe-summary-riskrow{background:#fff;border:1px solid #f0d1ce;border-radius:6px;padding:8px 10px;margin:6px 0}.jefe-summary .jefe-summary-riskrow .jefe-student{color:#991b1b}.jefe-summary .jefe-summary-riskrow p{margin:4px 0;font-size:12px;overflow-wrap:anywhere}.jefe-summary .jefe-summary-records{max-height:300px;overflow:auto;color:#18354d}.jefe-summary .jefe-summary-foot{font-size:11px;color:#475569;margin:6px 0 0;line-height:1.45}`;

// Two columns within the available dashboard width, independent of the sidebar.
css.textContent+=` .jefe-summary{container-name:jefe-resumen;container-type:inline-size}.jefe-summary .jefe-summary-layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}.jefe-summary .jefe-summary-layout>.jefe-summary-group{margin:0;min-width:0;overflow-wrap:anywhere}.jefe-summary .jefe-summary-grid{grid-template-columns:minmax(0,1fr);gap:6px}.jefe-summary .jefe-summary-score{flex:none}.jefe-summary .jefe-summary-records{min-width:0;overflow-wrap:anywhere}@container jefe-resumen (max-width:650px){.jefe-summary .jefe-summary-layout{grid-template-columns:minmax(0,1fr)}}`;

css.textContent+=` .jefe-summary .jefe-evol{grid-column:1/-1;background:#f5f9ff;color:#174b73;border-color:#c7d9ef}.jefe-evol .evol-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.jefe-evol .evol-card{background:white;border:1px solid #d4e0ed;border-radius:8px;padding:10px;min-width:0}.jefe-evol .evol-card h4{margin:0 0 5px;font-size:13px}.jefe-evol svg{display:block;width:100%;height:auto;max-height:240px;overflow:visible}.jefe-evol .evol-stats{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.jefe-evol .evol-stats>div{flex:1 1 80px;background:#eaf2ff;border-radius:6px;padding:6px;text-align:center}.jefe-evol .evol-stats strong{display:block;font-size:20px}.jefe-evol .evol-stats small{font-size:10px;color:#475569}@container jefe-resumen (max-width:650px){.jefe-evol .evol-panels{grid-template-columns:minmax(0,1fr)}}`;
function jefeEvolStats(students,grades){const g=students.filter(s=>s.matched).map(s=>jefeRealGeneral(grades.get(s.id)));const stat=k=>({value:jefeMean(g.map(x=>x[k])),n:g.filter(x=>x[k]!==null).length});return {s1:stat('s1'),s2:stat('s2'),annual:stat('annual'),total:g.length};}
function jefeEvolSvg(target,points,dated=false){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 400 190');svg.setAttribute('role','img');svg.setAttribute('aria-label',points.map(p=>p.label+': '+jefeFmt(p.value)).join('; '));const add=(tag,attrs,text)=>{const n=document.createElementNS(svg.namespaceURI,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));if(text!==undefined)n.textContent=text;svg.append(n);return n;};const y=v=>150-(v-1)*21;const vals=points.map(p=>p.value).filter(v=>v!==null);if(!vals.length){target.append(el('p','Sin promedios disponibles.','meta'));return;}
 for(let v=1;v<=7;v++){add('line',{x1:34,x2:386,y1:y(v),y2:y(v),stroke:v===4?'#d99b9b':'#dce6f0','stroke-dasharray':v===4?'4 3':'none'});add('text',{x:26,y:y(v)+4,'text-anchor':'end','font-size':10,fill:'#64748b'},String(v));}
 const times=dated?points.map(p=>Date.parse(p.date+'T12:00:00Z')):points.map((_,i)=>i),lo=times[0],hi=times[times.length-1];const x=i=>lo===hi?210:52+(times[i]-lo)/(hi-lo)*312;let path='',connected=false;points.forEach((p,i)=>{if(p.value===null){connected=false;return;}path+=(connected?' L ':' M ')+x(i)+' '+y(p.value);connected=true;});add('path',{d:path,fill:'none',stroke:'#2563a6','stroke-width':2.5,'stroke-linejoin':'round'});
 points.forEach((p,i)=>{if(p.value!==null){const c=add('circle',{cx:x(i),cy:y(p.value),r:points.length>50?2:4,fill:'#2563a6',stroke:'#fff','stroke-width':1});const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=p.label+' · '+jefeFmt(p.value)+' · '+p.n+'/'+p.total+' alumnos';c.append(title);}const label=points.length<=6||i===0||i===points.length-1||(i%Math.ceil(points.length/5)===0&&i<points.length-1-Math.ceil(points.length/5)/2);if(label){add('text',{x:x(i),y:169,'text-anchor':'middle','font-size':10,fill:'#475569'},p.label);if(p.value!==null)add('text',{x:x(i),y:y(p.value)-8,'text-anchor':'middle','font-size':11,'font-weight':'bold',fill:'#174b73'},jefeFmt(p.value));}});target.append(svg);}
function jefeEvolRender(target,students,grades,history,error){target.append(el('h3','Evolución del promedio general del curso'));if(!grades){target.append(el('p','En espera de las calificaciones de Core.','meta'));return;}const s=jefeEvolStats(students,grades),panels=el('div',null,'evol-panels'),sem=el('div',null,'evol-card'),hist=el('div',null,'evol-card'),stats=el('div',null,'evol-stats');target.append(panels);panels.append(sem,hist);sem.append(el('h4','Comparación semestral'));for(const [k,label] of [['s1','1.er semestre'],['s2','2.º semestre'],['annual','Anual referencial']]){const c=el('div');c.append(el('small',label),el('strong',jefeFmt(s[k].value)),el('small',s[k].n+'/'+s.total+' alumnos'));stats.append(c);}sem.append(stats);jefeEvolSvg(sem,[{label:'Semestre 1',...s.s1,total:s.total},{label:'Semestre 2',...s.s2,total:s.total}]);const delta=s.s1.value!==null&&s.s2.value!==null?s.s2.value-s.s1.value:null;sem.append(el('p',delta===null?'Comparación no disponible.':'Variación S2 − S1: '+(delta>=0?'+':'')+jefeFmt(delta)+' puntos. Las coberturas pueden variar.','jefe-summary-foot'));
 hist.append(el('h4','Historial por fecha · promedio anual referencial'));const points=(Array.isArray(history)?history:[]).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.fecha)&&jefeGrade(r.promedio)!==null&&r.n>0&&r.n<=r.total).sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(r=>({label:r.fecha.slice(8,10)+'/'+r.fecha.slice(5,7),date:r.fecha,value:r.promedio,n:r.n,total:r.total}));if(points.length){jefeEvolSvg(hist,points,true);const last=points.at(-1);hist.append(el('p','Última observación: '+last.label+' · '+jefeFmt(last.value)+' · '+last.n+'/'+last.total+' alumnos. '+(points.length===1?'Primera observación; se necesita otra captura para ver la tendencia.':'Una observación por día, la más reciente disponible.'),'jefe-summary-foot'));}else hist.append(el('p',error?'Historial no disponible; las notas siguen operativas.':Array.isArray(history)?'Aún no existen observaciones.':'Actualiza Core para guardar el historial.','meta'));hist.append(el('p','No hay fechas individuales de notas en el informe importado. No se reconstruyen meses anteriores. El historial se actualiza tras importaciones completas, incluida NayPsis Sync.','jefe-summary-foot'));target.append(el('p','Promedio de los promedios individuales disponibles, con igual peso por estudiante. Excluye Religión, Orientación y Acogida. No es un promedio oficial de promoción.','jefe-summary-foot'));}

function jefeRenderSummary(target,opts={}){
 const {students=[],grades=null,annotations=null,gradeError='',annotationError='',onStudent,baseError='',hasRoster=false,evolution=null,evolutionError=''}=opts;
 target.replaceChildren();target.classList.add('jefe-summary-layout');const top=el('section',null,'jefe-summary-group jefe-summary-good'),risk=el('section',null,'jefe-summary-group jefe-summary-risk'),week=el('section',null,'jefe-summary-group jefe-summary-week'),cite=el('section',null,'jefe-summary-group jefe-summary-cite');
 const evolutionBox=el('section',null,'jefe-summary-group jefe-evol');target.append(top,risk,evolutionBox,week,cite);jefeEvolRender(evolutionBox,students,hasRoster&&!gradeError?grades:null,evolution,evolutionError);
 const roster=students.filter(s=>s.matched),today=clock().date,range=jefeWeekRange(today);
 top.append(el('h3','★ Destacados del curso · 3 mejores promedios'));
 risk.append(el('h3','Alerta de riesgo de repitencia · referencial'));
 const note=(where,s)=>where.append(el('p',s,'jefe-summary-foot'));
 if(!hasRoster||!grades||gradeError){const status=baseError||gradeError||(!hasRoster?'En espera de la nómina.':'En espera de las calificaciones de Core.');note(top,status);note(risk,status);}
 else{
  const scored=roster.map(s=>({...s,...jefeSummaryStudent(grades.get(s.id))}));const available=scored.filter(s=>s.annual!==null);const ranked=[...available].sort((a,b)=>b.annual-a.annual);const grid=el('div',null,'jefe-summary-grid');top.append(grid);
  for(const [i,s] of ranked.slice(0,3).entries()){
   const b=el('button',null,'jefe-summary-top');b.type='button';b.title='Abrir ficha de '+s.name;b.append(el('span',String(i+1)+'°','jefe-summary-rank'),el('span',s.name,'jefe-summary-person'),el('strong',jefeFmt(s.annual),'jefe-summary-score'));if(onStudent)b.onclick=()=>onStudent(s.id);else b.disabled=true;grid.append(b);
  }
  if(!ranked.length)note(top,'No hay promedios numéricos importados.');else note(top,'¡Felicitaciones por su desempeño! Promedio anual referencial · '+available.length+'/'+roster.length+' estudiantes con promedio disponible.'+(ranked.length>3&&ranked[2].annual===ranked[3].annual?' Empate en el tercer lugar: se aplica el orden de nómina.':''));
  const atRisk=scored.filter(s=>s.academic||s.attendanceRisk);
  for(const s of atRisk){const row=el('div',null,'jefe-summary-riskrow'),b=el('button',s.name,'jefe-student');b.type='button';if(onStudent)b.onclick=()=>onStudent(s.id);else b.disabled=true;row.append(b);if(s.academic){row.append(el('p',s.reds+' asignaturas bajo '+jefeFmt(JEFE_RISK_RULES.redBelow)+' · Promedio anual '+jefeFmt(s.annual)+' (umbral '+jefeFmt(s.academic.below)+')'+(s.projected?' · Incluye proyecciones':'')),el('p',s.redNames.join(' · '),'meta'));}if(s.attendanceRisk)row.append(el('p','Asistencia '+s.attendance+' %'));risk.append(row);}
  if(!atRisk.length)note(risk,available.length?'No se detectan alertas académicas con los datos disponibles.':'No evaluable: faltan notas.');
  note(risk,atRisk.length+' alertas académicas · '+available.length+'/'+roster.length+' con promedio disponible. No constituye decisión de promoción; pueden faltar asignaturas o notas finales.');
 }
 note(risk,'Reglas actuales: '+JEFE_RISK_RULES.academic.map(r=>r.reds+' o más asignaturas bajo '+jefeFmt(JEFE_RISK_RULES.redBelow)+' y promedio general bajo '+jefeFmt(r.below)).join('; ')+'. Asistencia inferior a '+JEFE_RISK_RULES.attendanceBelow+'%: pendiente de datos.');
 week.append(el('h3','Últimas anotaciones de la semana'),el('div',jefeShortDate(range.start)+' – '+jefeShortDate(range.end)+' · lunes a hoy','meta'));
 if(!annotations||annotationError)note(week,baseError||annotationError||'En espera de las anotaciones de Core.');else{const records=jefeWeeklyRows(annotations,today);week.append(el('div',records.length+' registros importados esta semana','meta'));const list=el('div',null,'jefe-summary-records');jefeRealAnnList(list,records,true);week.append(list);}
 cite.append(el('h3','Citaciones a apoderados · hoy'),el('div',jefeShortDate(today),'meta'));note(cite,'Módulo pendiente de conexión. Aún no es posible comprobar si hay citaciones programadas para hoy.');
}

async function renderJefeReal(main,course){
 const parent=main;main=el('div');parent.append(main);const identity=selected,token=sessionToken,year=String(data.CONFIG.find(r=>r.clave==='anio')?.valor||'');
 const late=jefeFold('late','Atrasos anuales · '+courseLabel(cs.get(course)),'course-late',true),wrap=late.body,msg=el('p','Consultando atrasos reales en Core…','meta'),reload=el('button','↻ Actualizar datos del curso');
 reload.type='button';late.header.append(reload);wrap.append(msg);
 const roster=jefeFold('neutral','Lista de estudiantes','course-roster',true),rosterBody=roster.body,rosterLoading=el('p','Consultando nómina…','meta');rosterBody.append(rosterLoading);
 const detail=el('section',null,'item jefe-detail'),feed=jefeFold('ann','Anotaciones del curso','course-ann',false),annMsg=el('p','En espera de la nómina del curso.','meta');const annRetry=el('button','↻ Reintentar solo anotaciones');annRetry.type='button';annRetry.hidden=true;const annContent=el('div');feed.body.append(annMsg,annRetry,annContent);const gradesFold=jefeFold('grades','Notas del curso','course-grades',false),gradesMsg=el('p','En espera de la nómina del curso.','meta');const gradesRetry=el('button','↻ Reintentar solo notas');gradesRetry.type='button';gradesRetry.hidden=true;gradesFold.body.append(gradesMsg,gradesRetry);detail.hidden=true;
 const citation=jefeFold('cite','Citaciones a apoderados','course-cite',false);const cite=el('button','+ Citar apoderado');cite.disabled=true;citation.body.append(el('p','Módulo pendiente de desarrollo.','meta'),cite);
 const att=jefeFold('att','Asistencia del curso','course-att',false,'Pendiente de conectar la asistencia real.');
 const dashboard=jefeFold('neutral','Resumen visual del curso','course-dashboard',true);dashboard.section.classList.add('jefe-summary');main.append(dashboard.section);jefeRenderSummary(dashboard.body);
 jefeOrderPanel(main,identity,[['cite',citation],['late',late],['roster',roster,detail],['att',att],['grades',gradesFold],['ann',feed]]);
 let annRows=null,annError='',gradesRows=null,gradesError='',evolution=null,evolutionError='';
 const valid=()=>wrap.isConnected&&tab==='jefe'&&selected===identity&&sessionToken===token&&!!token&&canSeeJefe(identity)&&jefeUI.course===course&&jefeCourses(identity).includes(course);
 reload.disabled=true;reload.onclick=()=>{if(!valid())return;main.remove();renderJefeReal(parent,course);};
 try{
  const x=await jefeReadBase(action=>jefeTimedRequest(()=>postCore({action,anio:year,curso_id:course}),seconds=>{msg.textContent=(action==='atrasos_consultar'?'Consultando nómina y atrasos':'Recuperando solo la nómina')+' · '+seconds+' s';},valid),text=>{msg.textContent=text;},valid);if(!valid())return;
  const lateError=x.atrasos_error||'';
  if(!Array.isArray(x.rows))throw Error('Respuesta de Core inválida.');
  const students=jefeJoinData(x.rows,x.nomina),hasRoster=Array.isArray(x.nomina),summary=jefeLateSummary(students,hasRoster);
  const latePeriods=new Map((Array.isArray(x.periods)?x.periods:[]).map(r=>[cleanId(r.estudiante_id),r]));
  const primary=summary.primary, unmatched=students.filter(r=>!r.matched),latest=x.rows.map(r=>String(r.actualizado||'')).filter(Boolean).sort().at(-1);
  const studentNames=new Map(primary.filter(a=>a.matched).map(a=>[a.id,a.name]));
  async function loadAnn(){if(!valid()||annRetry.disabled)return;annRetry.disabled=true;annRetry.hidden=true;annError='';annMsg.className='meta';annMsg.textContent='Consultando anotaciones de Core…';draw();try{let result;const request=()=>jefeTimedRequest(()=>postCore({action:'anotaciones_consultar',anio:year,curso_id:course}),seconds=>{annMsg.textContent='Consultando anotaciones de Core · '+seconds+' s';},valid);result=await request();if(!valid())return;if(!Array.isArray(result.rows))throw Error('Respuesta inválida');annRows=result.rows.filter(a=>studentNames.has(cleanId(a.estudiante_id))).map(a=>({...a,name:studentNames.get(cleanId(a.estudiante_id))}));annMsg.textContent='Registros importados: '+annRows.length+' · Lectura preliminar'+(result.actualizado?' · Última incorporación: '+result.actualizado:'');const counts=el('div',null,'jefe-metrics');for(const [label,value] of [['Positivas',annRows.filter(a=>a.tipo==='positiva').length],['Negativas',annRows.filter(a=>a.tipo==='negativa').length],['Sin clasificar',annRows.filter(a=>a.tipo==='sin clasificar').length]]){const b=el('div',null,'jefe-metric');b.append(el('div',label,'meta'),el('strong',String(value)));counts.append(b);}annContent.replaceChildren(counts);jefeAnnGroups(annContent,primary.filter(a=>a.matched),annRows,(target,records)=>jefeRealAnnList(target,records,false));draw();}catch(e){if(!valid())return;annError='No se pudieron consultar las anotaciones: '+e.message+'. Comprueba Core y la sesión.';annMsg.textContent=annError;annMsg.className='warn';annRetry.hidden=false;annRetry.disabled=false;draw();}finally{if(valid())annRetry.disabled=false;}}
  async function loadGrades(small=false){if(!valid()||gradesRetry.disabled)return;gradesRetry.disabled=true;gradesRetry.hidden=true;gradesError='';gradesMsg.className='meta';try{const result=await jefeFetchGrades(q=>jefeTimedRequest(()=>postCore({action:'notas_consultar',anio:year,curso_id:course,...q}),seconds=>{gradesMsg.textContent='Consultando notas de Core · '+seconds+' s (página '+(q.offset||0)+')';},valid),text=>{if(valid())gradesMsg.textContent=text;},valid,small);if(!valid())return;if(!Array.isArray(result.rows))throw Error('Respuesta de notas inválida');evolution=result.evolucion;evolutionError=result.evolucionError;gradesRows=new Map(result.rows.filter(r=>studentNames.has(cleanId(r.estudiante_id))&&Array.isArray(r.columnas)).map(r=>[cleanId(r.estudiante_id),r]));gradesMsg.textContent=`${gradesRows.size} de ${studentNames.size} estudiantes con notas importadas.`+(result.actualizado?' · Última carga: '+result.actualizado:'');gradesFold.body.append(el('p','Promedios referenciales de las asignaturas con P/F numéricos disponibles (excluye Religión, Orientación y Acogida). Ponderaciones de promoción no verificadas.','meta'));const gt=jefeTable(['N.º','Estudiante','1.er semestre','2.º semestre','Anual referencial']);for(const a of primary.filter(a=>a.matched)){const tr=el('tr'),b=el('button',a.name,'jefe-student');b.onclick=()=>{if(!valid())return;jefeUI.student=jefeUI.student===a.id?'':a.id;draw();if(jefeUI.student)detail.scrollIntoView({block:'nearest',behavior:'smooth'});};jefeCell(tr,primary.indexOf(a)+1);jefeCell(tr,b);const g=jefeRealGeneral(gradesRows.get(a.id));for(const v of [g.s1,g.s2,g.annual])jefeGradeCell(tr,v);gt.tbody.append(tr);}gradesFold.body.append(gt.wrap);draw();}catch(e){if(!valid())return;gradesError='No se pudieron cargar las notas: '+e.message+'. Comprueba Core y la sesión.';gradesMsg.textContent=gradesError;gradesMsg.className='warn';gradesRetry.hidden=false;draw();}finally{if(valid())gradesRetry.disabled=false;}}
  msg.textContent=lateError?'No se pudieron consultar los atrasos: '+lateError+'. La nómina puede cargarse por separado.':hasRoster?'Datos reales de Core · Nómina vinculada por identificador.':'Datos reales de Core · Nómina todavía no vinculada. Se muestran los totales disponibles sin nombres.';
  const metrics=el('div',null,'jefe-metrics');for(const [label,value] of [['Estudiantes en nómina',hasRoster?primary.length:'—'],['Total de atrasos registrados',lateError?'—':summary.total??'—'],['Alumnos con atrasos',lateError?'—':summary.positive],['Registros con total',lateError?'—':summary.confirmed],['Sin total confirmado',lateError?'—':hasRoster?summary.missing:'—']]){const b=el('div',null,jefeMetricClass(label));b.append(el('div',label,'meta'),el('strong',String(value)));metrics.append(b);}wrap.append(metrics);
  if(!lateError&&hasRoster&&primary.length){const coverage=el('progress');coverage.max=primary.length;coverage.value=summary.confirmed;coverage.setAttribute('aria-label','Cobertura de atrasos en nómina');wrap.append(coverage,el('div',summary.confirmed+' de '+primary.length+' estudiantes tienen total confirmado.','meta'));}
  if(latest)wrap.append(el('div','Última carga registrada: '+latest,'meta'));
  if(!lateError&&!x.rows.length)wrap.append(el('p','Core todavía no devuelve registros de atrasos para este curso y año. Comprueba que la extracción terminó y que se subió el último lote.','warn'));
  if(!hasRoster)wrap.append(el('div','Para mostrar los nombres: Atrasos NayPsis v2.2 → Subir nómina del curso (sin extraer atrasos).','warn'));
  rosterLoading.remove();const search=el('input');search.type='search';search.placeholder='Buscar estudiante';search.setAttribute('aria-label','Buscar estudiante');search.value=jefeUI.search;
  const sort=el('select');sort.setAttribute('aria-label','Orden de estudiantes');for(const [value,label] of [['roster','Orden de nómina'],['desc','Más atrasos primero'],['asc','Menos atrasos primero']])sort.add(new Option(label,value));sort.value=jefeUI.lateSort;
  const filter=el('select');filter.setAttribute('aria-label','Filtrar atrasos');for(const [value,label] of [['all','Todos'],['positive','Con atrasos'],['zero','Cero confirmado'],['missing','Sin datos']])filter.add(new Option(label,value));filter.value=jefeUI.lateFilter;
  const tools=el('div',null,'jefe-late-tools');tools.append(search,sort,filter);rosterBody.append(el('h3',hasRoster?'Nómina y resultados':'Registros de atrasos disponibles'),tools);
  const t=jefeTable(['N.º','Estudiante','Atrasos anuales','1.er semestre','2.º semestre','Anual proyectado']);rosterBody.append(t.wrap,el('div','— = sin datos confirmados. Los atrasos omitidos durante la extracción no equivalen a cero. Promedios referenciales según las asignaturas numéricas disponibles; no son promedios oficiales de promoción.','meta'));
  let orphanTable=null;if(hasRoster&&unmatched.length){const section=el('details');section.append(el('summary',unmatched.length+' registros fuera de la nómina actual'));orphanTable=jefeTable(['Registro','Atrasos anuales']);section.append(el('p','No se atribuyen a otro estudiante ni se incluyen en el resumen del curso.','meta'),orphanTable.wrap);rosterBody.append(section);}
  function draw(){if(!valid())return;jefeRenderSummary(dashboard.body,{students:primary,grades:gradesRows,annotations:annRows,gradeError:gradesError,annotationError:annError,hasRoster,evolution,evolutionError,onStudent:id=>{if(!valid())return;jefeUI.student=id;draw();detail.scrollIntoView({block:'nearest',behavior:'smooth'});}});t.tbody.replaceChildren();detail.replaceChildren();if(orphanTable)orphanTable.tbody.replaceChildren();
   const filtered=jefeLateView(primary,search.value,filter.value,sort.value);
   function studentButton(a){const b=el('button',a.name,'jefe-student');b.setAttribute('aria-expanded',String(a.id===jefeUI.student));b.onclick=()=>{if(!valid())return;jefeUI.student=jefeUI.student===a.id?'':a.id;draw();if(jefeUI.student)detail.scrollIntoView({block:'nearest',behavior:'smooth'});};return b;}
   function lateCell(tr,a){return jefeCell(tr,a.late??'—','jefe-late '+(a.late===null?'jefe-late-missing':a.late>0?'jefe-late-count':'jefe-late-zero'));}
   for(const a of filtered){const tr=el('tr');if(a.id===jefeUI.student)tr.className='jefe-selected';jefeCell(tr,primary.indexOf(a)+1);jefeCell(tr,studentButton(a));lateCell(tr,a);const g=jefeRealGeneral(gradesRows?.get(a.id));for(const v of [g.s1,g.s2,g.annual])jefeCell(tr,jefeFmt(v),'jefe-grades'+(v!==null&&v<4?' jefe-low':''));t.tbody.append(tr);}
   if(!filtered.length){const tr=el('tr');jefeCell(tr,'Sin registros que coincidan.').colSpan=6;t.tbody.append(tr);}
   if(orphanTable)for(const a of unmatched){const tr=el('tr');jefeCell(tr,studentButton(a));lateCell(tr,a);orphanTable.tbody.append(tr);}
   const a=students.find(r=>r.id===jefeUI.student);detail.hidden=!a;if(!a)return;jefeDetailHeading(detail,a.name,()=>{if(!valid())return;jefeUI.student='';jefeUI.onlyStudent=false;draw();roster.button.focus({preventScroll:true});});
   const m=el('div',null,'jefe-metrics');for(const [label,value] of [['Atrasos anuales',a.late??'Sin dato'],['Asistencia','—'],['Anotaciones importadas',annRows?annRows.filter(r=>cleanId(r.estudiante_id)===a.id).length:'—']]){const b=el('div',null,jefeMetricClass(label));b.append(el('div',label,'meta'),el('strong',String(value)));m.append(b);}detail.append(m);const lateDetail=jefeFold('late','Atrasos del estudiante','student-late',true);jefeLatePeriodsDetail(lateDetail.body,a,latePeriods.get(a.id),x.periods_error||lateError);detail.append(lateDetail.section,jefeSection('att','Asistencia','Pendiente de conectar la asistencia real.','student-att'),(()=>{const f=jefeFold('grades','Calificaciones por asignatura','student-grades',false);jefeRealGradeDetail(f.body,gradesRows?.get(a.id),gradesError);return f.section;})(),(()=>{const f=jefeFold('ann','Anotaciones del estudiante','student-ann',false);if(annRows){f.body.append(el('p','Lectura preliminar · registros importados.','meta'));jefeRealAnnList(f.body,annRows.filter(r=>cleanId(r.estudiante_id)===a.id),false);}else {f.body.append(el('p',annError||'Consultando Core…','meta'));if(annError){const retry=el('button','↻ Reintentar solo anotaciones');retry.type='button';retry.disabled=annRetry.disabled;retry.onclick=()=>annRetry.click();f.body.append(retry);}}return f.section;})());}
  search.oninput=()=>{jefeUI.search=search.value;draw();};sort.onchange=()=>{jefeUI.lateSort=sort.value;draw();};filter.onchange=()=>{jefeUI.lateFilter=filter.value;draw();};draw();let queue=Promise.resolve();const enqueue=fn=>{queue=queue.then(()=>valid()?fn():undefined).catch(()=>{});return queue;};
  gradesRetry.onclick=()=>enqueue(()=>loadGrades(true));annRetry.onclick=()=>enqueue(loadAnn);
  if(hasRoster){gradesMsg.textContent='En cola: calificaciones.';annMsg.textContent='En cola: anotaciones (después de notas).';enqueue(()=>loadGrades());enqueue(loadAnn);}else{gradesError=annError='Nómina no disponible; actualiza los datos del curso.';gradesMsg.textContent=gradesError;annMsg.textContent=annError;draw();}

 }catch(e){if(valid()){jefeRenderSummary(dashboard.body,{baseError:'No se pudieron cargar los datos iniciales: '+e.message});msg.className='warn';msg.textContent='No se pudieron cargar los datos iniciales: '+e.message+'. Pulsa Actualizar datos del curso para reintentar.';rosterBody.replaceChildren(el('p','No se pudo cargar la nómina. No se han consultado las notas ni las anotaciones.','warn'));gradesMsg.textContent='No consultadas: falta cargar la nómina.';annMsg.textContent='No consultadas: falta cargar la nómina.';gradesMsg.className=annMsg.className='warn';}}
 finally{if(valid())reload.disabled=false;}
}
function renderJefe(){
 if(!canSeeJefe(selected))return;
 const w=el('section',null,'jefe-panel');w.append(el('h2','Profesor Jefe · Resumen del curso'));
 const ids=jefeCourses(selected);if(!ids.length)return;
 const c=el('select');c.setAttribute('aria-label','Curso de jefatura');for(const id of ids)c.add(new Option(courseLabel(cs.get(id)),id));
 c.value=ids.includes(jefeUI.course)?jefeUI.course:ids[0];
 const main=el('div');if(ids.length===1){w.append(el('div',courseLabel(cs.get(ids[0]))+' · Mi curso de jefatura','jefe-course-fixed'));}else w.append(c);w.append(main);content.append(w);
 const renderData=()=>{
  if(!canSeeJefe(selected))return;main.replaceChildren();
  const course=c.value;if(!jefeCourses(selected).includes(course))return;if(jefeUI.course!==course){jefeUI.course=course;jefeUI.student='';jefeUI.search='';jefeUI.onlyStudent=false;jefeUI.lateFilter='all';jefeUI.lateSort='roster';}
  renderJefeReal(main,course);
 };c.onchange=renderData;renderData();
}
function eventScope(id,type){
 if(!['BOSS','CONVIVENCIA'].includes(type))return new Set();
 const roles=(data?.ROLES_CALENDARIO||[]).filter(r=>cleanId(r.profesor_id)===id);
 if(roles.some(r=>r.rol==='ADMINISTRADOR')){const mode=simulatedMode(id);if(mode==='DOCENTE'||mode==='PROFESOR JEFE')return new Set();if(mode==='BOSS')return new Set(type==='BOSS'?[...cs.keys()]:[]);if(mode==='CONVIVENCIA ESCOLAR')return new Set(type==='CONVIVENCIA'?[...cs.keys()]:[]);return new Set(cs.keys());}
 if(type==='BOSS'&&id===detected&&id!==ADMIN_ID)return new Set(actor===id&&sessionToken&&Array.isArray(data?.bossScope)?data.bossScope.filter(c=>cs.has(c)):[]);
 const role=type==='CONVIVENCIA'?'CONVIVENCIA ESCOLAR':'BOSS';const found=roles.filter(r=>r.rol===role);return new Set(found.some(r=>r.curso_id==='*')?[...cs.keys()]:found.map(r=>cleanId(r.curso_id)).filter(c=>cs.has(c)));
}
function eventCourses(r){return String(r.cursos||'').split(';').map(cleanId).filter(id=>cs.has(id)).sort((a,b)=>courseOrder(cs,a,b));}
function calendarCourses(assignments,id){return new Set([...assignments.map(r=>cleanId(r.curso_id)),...eventScope(id,'CONVIVENCIA'),...eventScope(id,'BOSS'),...jefeCourses(id)]);}
function eventTime(r){const a=time(r.inicio),b=time(r.fin);return {a,b,source:'stored'};}
function calendarItems(evals,events,replacements=[]){return [...orderEvaluations(data.HORARIOS,cs,evals).map(x=>({...x,event:false})),...events.map(r=>({r,h:eventTime(r),event:true})),...replacements.map(r=>({r,h:eventTime(r),replacement:true}))].sort((x,y)=>(x.h.a??Infinity)-(y.h.a??Infinity)||courseOrder(cs,x.event?eventCourses(x.r)[0]:x.r.curso_id,y.event?eventCourses(y.r)[0]:y.r.curso_id)||(x.h.b??Infinity)-(y.h.b??Infinity)||String(x.r.reemplazo_id||x.r.evento_id||x.r.evaluacion_id).localeCompare(String(y.r.reemplazo_id||y.r.evento_id||y.r.evaluacion_id)));}
// Citaciones compartidas: perfil propio o vista administrativa autenticada de solo lectura.
let citCache=null,citPending='',citError='',citShowHidden=false,citShowShared=true,citShowOwn=true,citGeneration=0,citElapsed=0,citStarted=0,citServerInfo=null;
function citAdminPreview(){return !!sessionToken&&actor===detected&&actor===ADMIN_ID&&selected!==actor&&!!selected&&testMode==='ADMINISTRADOR'&&profileRoles(actor).includes('ADMINISTRADOR')&&people.some(p=>cleanId(p.profesor_id)===selected);}
function citSession(){return !bossCalendarMode()&&!!sessionToken&&!!actor&&actor===detected&&(actor===selected||citAdminPreview());}
function citKey(){return citSession()?JSON.stringify([actor,sessionToken,selected,month]):'';}
function citInvalidate(){citGeneration++;citCache=null;citPending='';citError='';citElapsed=0;citStarted=0;citServerInfo=null;}
async function citFetch(force=false){
 const k=citKey();if(!k||month.slice(0,4)!==String(data?.CONFIG.find(r=>r.clave==='anio')?.valor||''))return;
 if(citPending===k||(!force&&citCache?.key===k))return;
 const g=++citGeneration,t=Date.now();citPending=k;citError='';citStarted=t;citUpdateStatus();let timer;
 const target=selected,authenticated=actor,preview=target!==authenticated;
 try{const x=await Promise.race([postCore({action:'citaciones_listar',mes:month,profesor_id:authenticated,perfil_consulta_id:target}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Sin respuesta en 125 s. Comprueba la implementación y reintenta.')),125000);})]);if(g!==citGeneration||citKey()!==k)return;
 if(x.perfil_consultado!==target||x.vista_administrativa!==preview)throw Error('Core no confirma el perfil consultado. Actualiza Citaciones Compartidas a v1.0.2 y publica una nueva versión.');
 if(!Array.isArray(x.rows))throw Error('Respuesta sin lista de citaciones');
 if(x.rows.some(r=>!r||typeof r.fecha!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.fecha)||typeof r.inicio!=='string'||!Array.isArray(r.estudiantes)))throw Error('Formato de citaciones inesperado');
 citCache={key:k,rows:x.rows};citServerInfo=x.diagnostico||null;
 }catch(e){if(g!==citGeneration||citKey()!==k)return;citError=e.message; if(citCache?.key!==k)citCache={key:k,rows:[]};}
 finally{clearTimeout(timer);if(g===citGeneration){citStarted=0;citElapsed=Math.round((Date.now()-t)/1000);citPending='';if(citKey()===k&&tab==='eval'&&data){if(!content.querySelector('[data-cit-form-host] .calform'))render();else citUpdateStatus();}}}
}

setInterval(()=>{if(tab==='eval'&&data&&!busy&&!writing&&!host.hidden&&onHome()&&!content.querySelector('[data-cit-form-host] .calform')&&!citPending&&citSession())citFetch(true);},60000);
function citRows(){const k=citKey();return k&&citCache?.key===k?citCache.rows:[];}
async function citWrite(q,msg){if(!canWrite())return;const k=citKey();writing=true;try{await postCore(q);if(citKey()===k){citInvalidate();}}catch(e){msg.textContent='No se pudo confirmar el cambio: '+e.message+'. Actualiza antes de reintentar.';}finally{writing=false;if(citKey()===k&&tab==='eval'&&data){if(msg.textContent&&msg.isConnected){for(const b of content.querySelectorAll('button[data-cit]'))b.disabled=false;}else render();}}}
function citInput(type,value){const x=el('input');x.type=type;x.value=value;return x;}
function citOpen(form,date,ids,event){if(!canWrite())return;form.replaceChildren();const w=el('div',null,'calform event-form'),msg=el('div',null,'warn'),save=el('button',event?'Actualizar aviso':'Registrar citación confirmada'),cancel=el('button','Cerrar');save.dataset.cit='1';cancel.onclick=()=>{form.replaceChildren();render();};const day=citInput('date',date),a=citInput('time',event?.inicio||'09:00'),b=citInput('time',event?.fin||'09:20'),check=citInput('checkbox',''),checkLabel=el('label');checkLabel.append(check,document.createTextNode(event?' Ya reprogramé la citación en NAPSIS.':' Ya registré y confirmé esta citación en NAPSIS.'));const course=el('select'),student=el('select'),adult=el('select');let list=[],seq=0;const requestId=crypto.randomUUID();w.append(el('strong',event?'Reprogramar citación propia':'Registrar citación de apoderado'),el('div','NayPsis solo comparte el aviso; no crea ni modifica compromisos en NAPSIS.','meta'));
 function update(){save.disabled=!canWrite()||!check.checked||!day.value||!a.value||!b.value||a.value>=b.value||(!event&&(!course.value||!student.value||!adult.value));}
 function selectAdult(){adult.replaceChildren(new Option('Seleccionar adulto',''));const s=list.find(x=>x.id===student.value);for(const p of s?.adultos||[])adult.add(new Option(p.rol+' · '+p.nombre,p.rol));update();}
 async function loadStudents(){const n=++seq,k=citKey();list=[];student.replaceChildren(new Option('Cargando estudiantes…',''));adult.replaceChildren(new Option('Seleccionar adulto',''));msg.textContent='';update();if(!course.value){student.replaceChildren(new Option('Seleccionar estudiante',''));return;}try{const x=await postCore({action:'citaciones_opciones',curso_id:course.value});if(n!==seq||!w.isConnected||citKey()!==k)return;list=x.estudiantes||[];student.replaceChildren(new Option('Seleccionar estudiante',''));for(const s of list)student.add(new Option(s.nombre,s.id));if(!list.length)msg.textContent='No hay estudiantes disponibles en el Registro Escolar.';}catch(e){if(n===seq&&w.isConnected&&citKey()===k){student.replaceChildren(new Option('Sin datos',''));msg.textContent=e.message;}}finally{update();}}
 if(!event){course.add(new Option('Seleccionar curso',''));for(const id of [...ids].sort((a,b)=>courseOrder(cs,a,b)))course.add(new Option(courseLabel(cs.get(id)),id));course.onchange=loadStudents;student.onchange=selectAdult;adult.onchange=update;w.append(el('div','Curso del estudiante','meta'),course,student,adult);}else w.append(el('div',event.estudiantes.map(s=>s.nombre).join(' · ')||'Citación propia','meta'));
 for(const x of [day,a,b,check])x.onchange=update;save.onclick=()=>{update();if(save.disabled||!canWrite())return;if(!confirm(event?'¿Actualizar el aviso en todos los calendarios?':'¿Confirmas que la citación existe en NAPSIS y autorizas avisar a los docentes correspondientes?'))return;save.disabled=true;const q={action:event?'citaciones_reprogramar':'citaciones_crear',citacion_id:event?.id||requestId,fecha:day.value,inicio:a.value,fin:b.value,confirmada_napsis:true};if(!event)Object.assign(q,{curso_id:course.value,estudiante_id:student.value,rol:adult.value});citWrite(q,msg);};w.append(el('div','Fecha','meta'),day,el('div','Inicio / fin','meta'),a,b,checkLabel,save,cancel,msg);form.append(w);update();w.scrollIntoView({block:'nearest'});}
function citChip(r,form,ids,msg){const chip=el('div',null,'calchip event-chip'),txt=el('span');chip.style.cssText='background:'+(r.oculta?'#eef2f7':r.propia?'#dbeafe':'#f3e8ff')+';color:'+(r.oculta?'#64748b':r.propia?'#1e40af':'#6b21a8')+';border-color:'+(r.propia?'#60a5fa':'#c084fc')+';border-left:5px solid '+(r.oculta?'#94a3b8':r.propia?'#2563eb':'#9333ea');txt.append(el('div',r.oculta?'CITACIÓN OCULTA':r.propia?'CITACIÓN PROPIA':'CITACIÓN DE OTRO DOCENTE','event-tag'),el('div',r.inicio+' – '+r.fin,'caltime'),el('strong',r.estudiantes.length?r.estudiantes.map(s=>s.nombre+(s.roles?.length?' ('+s.roles.join('/')+')':'')).join(' · '):'Apoderado'),el('div',[...new Set(r.estudiantes.map(s=>(cs.has(s.curso_id)?courseLabel(cs.get(s.curso_id)):String(s.curso_id))))].join(' · '),'meta'),el('div',r.convocante,'meta'));chip.append(txt);chip.onclick=e=>e.stopPropagation();if(canWrite()){const buttons=el('div',null,'event-actions');const action=(label,title,fn)=>{const b=el('button',label);b.title=title;b.dataset.cit='1';b.onclick=e=>{e.stopPropagation();fn(b);};buttons.append(b);};if(r.propia){action('✎','Reprogramar aviso',()=>citOpen(form,r.fecha,ids,r));action('×','Cancelar aviso para todos',b=>{if(confirm('¿Ya cancelaste la citación en NAPSIS? Esto retirará el aviso de todos los calendarios NayPsis.')){b.disabled=true;citWrite({action:'citaciones_cancelar',citacion_id:r.id,confirmada_napsis:true},msg);}});}else action(r.oculta?'↶':'Ocultar',r.oculta?'Restaurar en mi calendario':'Ocultar solo de mi calendario',b=>{b.disabled=true;citWrite({action:'citaciones_visibilidad',citacion_id:r.id,oculta:!r.oculta},msg);});txt.append(buttons);}return chip;}
function citVisibleRows(){return citRows().filter(r=>(r.oculta?citShowHidden:r.propia?citShowOwn:citShowShared)&&(!filterCourse||r.estudiantes.some(s=>s.curso_id===filterCourse)));}
function citUpdateStatus(){const label=content.querySelector('[data-cit-status]');if(!label)return;const k=citKey(),rows=citRows();label.textContent=citPending===k?'Consultando citaciones en Core… '+Math.max(0,Math.floor((Date.now()-citStarted)/1000))+' s':citError?'Error de consulta: '+citError+' · '+citElapsed+' s':citCache?.key===k?'Core: '+rows.length+' aviso(s) · '+rows.filter(r=>r.propia).length+' propio(s) · '+rows.filter(r=>!r.propia).length+' ajeno(s) · '+rows.filter(r=>r.oculta).length+' oculto(s) · '+citVisibleRows().length+' con filtros actuales · '+citElapsed+' s'+(citServerInfo?.version?' · módulo '+citServerInfo.version:''):'Sin consulta para este mes.';label.className=citError?'warn':'meta';const b=content.querySelector('[data-cit-refresh]');if(b)b.disabled=citPending===k;}
setInterval(()=>{if(tab==='eval'&&citPending&&citPending===citKey())citUpdateStatus();},1000);
function citControls(ids,form){const box=el('div',null,'event-legend');if(!citSession()){box.append(el('span','Citaciones: activa tu propio perfil para consultar avisos privados.','meta'));return box;}const refresh=el('button','↻ Citaciones');refresh.dataset.citRefresh='1';refresh.disabled=citPending===citKey();refresh.onclick=()=>{if(citPending===citKey())return;citInvalidate();render();};box.append(refresh);if(citAdminPreview())box.append(el('strong','Vista administrativa · Solo lectura · '+(people.find(p=>cleanId(p.profesor_id)===selected)?.nombre||'Perfil seleccionado'),'meta'));const flag=(label,on,fn)=>{const l=el('label'),c=citInput('checkbox','');c.checked=on;c.onchange=()=>{fn(c.checked);render();};l.append(c,document.createTextNode(' '+label));box.append(l);};flag('Propias',citShowOwn,v=>citShowOwn=v);flag('De otros docentes',citShowShared,v=>citShowShared=v);flag('Ocultas',citShowHidden,v=>citShowHidden=v);const info=el('span',null,'meta');info.dataset.citStatus='1';box.append(info);if(canWrite()&&ids.size){const add=el('button','+ Registrar citación');add.onclick=()=>citOpen(form,month===clock().date.slice(0,7)?clock().date:month+'-01',ids);box.append(add);}return box;}

function nayCalLanes_(items){
 const valid=items.filter(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)&&x.a<x.b).sort((x,y)=>x.a-y.a||x.b-y.b),groups=[];let g=null;
 for(const item of valid){if(!g||item.a>=g.end){g={end:item.b,lanes:[],ends:[]};groups.push(g);}g.end=Math.max(g.end,item.b);let lane=g.ends.findIndex(end=>end<=item.a);if(lane<0){lane=g.ends.length;g.ends.push(item.b);g.lanes.push([]);}else g.ends[lane]=item.b;g.lanes[lane].push(item);}
 for(const item of items.filter(x=>!Number.isFinite(x.a)||!Number.isFinite(x.b)||x.a>=x.b))groups.push({lanes:[[item]]});return groups;
}
function nayCalAppend_(cell,items){let max=1;for(const g of nayCalLanes_(items)){max=Math.max(max,g.lanes.length);if(g.lanes.length===1){for(const x of g.lanes[0])cell.append(x.node);continue;}const row=el('div',null,'cal-overlap');row.style.gridTemplateColumns='repeat('+g.lanes.length+',minmax(0,1fr))';for(const lane of g.lanes){const col=el('div',null,'cal-lane');for(const x of lane)col.append(x.node);row.append(col);}cell.append(row);}cell.dataset.nayLanes=String(max);}
// Monthly calendars share a local, persistent weekend preference (no changes to event data).
const nayCalWeekendKey_='naypsis.calendar.showWeekends.v1';
let nayCalShowWeekends_=GM_getValue(nayCalWeekendKey_,false)===true;
function nayCalWeekendButton_(){
 const button=el('button',nayCalShowWeekends_?'Ocultar fin de semana':'Mostrar fin de semana');button.type='button';button.setAttribute('aria-pressed',String(nayCalShowWeekends_));button.title=nayCalShowWeekends_?'Mostrar solo lunes a viernes':'Mostrar también sábado y domingo';button.classList.toggle('active',nayCalShowWeekends_);button.onclick=()=>{if(writing)return;nayCalShowWeekends_=!nayCalShowWeekends_;GM_setValue(nayCalWeekendKey_,nayCalShowWeekends_);render();};return button;
}
function nayCalMonthDays_(month,showWeekends){
 const first=new Date(month+'-01T12:00:00Z'),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate(),dates=[];
 for(let d=1;d<=last;d++){const weekday=(new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),d,12)).getUTCDay()+6)%7;if(showWeekends||weekday<5)dates.push({day:d,weekday});}
 return {columns:showWeekends?7:5,offset:dates.length?dates[0].weekday:0,dates};
}
function nayCalInitGrid_(grid,month){
 const plan=nayCalMonthDays_(month,nayCalShowWeekends_);grid.dataset.nayColumns=String(plan.columns);
 for(const d of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].slice(0,plan.columns))grid.append(el('div',d,'calweekday'));
 for(let i=0;i<plan.offset;i++)grid.append(el('div',null,'calday empty'));
 return plan.dates.map(x=>x.day);
}
function nayCalSize_(grid){const cols=Number(grid.dataset.nayColumns)===5?5:7,widths=Array(cols).fill(118);let i=0;for(const cell of grid.querySelectorAll(':scope > .calday')){const count=Number(cell.dataset.nayLanes||1);widths[i%cols]=Math.max(widths[i%cols],count>1?count*118+14:118);i++;}grid.style.gridTemplateColumns=widths.map(n=>'minmax('+n+'px,1fr)').join(' ');grid.style.overflowX='auto';}
let bossPersonal=false;
function bossAdminPreview(){return citAdminPreview()&&eventScope(selected,'BOSS').size>0;}
function bossOwnProfile(){return !!data&&selected!==ADMIN_ID&&profileRoles(selected).includes('BOSS')&&(selected===detected||bossAdminPreview());}
function bossCalendarMode(){return bossOwnProfile()&&!bossPersonal;}
function renderCalendar(){
 const boss=bossCalendarMode(),hasBoss=bossOwnProfile(),admin=adminTester()&&testMode==='ADMINISTRADOR';
 if(hasBoss){const switcher=el('div',null,'tabs');for(const [personal,label] of [[false,'BOSS · Cursos a cargo'],[true,bossAdminPreview()?'Calendario docente del perfil':'Mi calendario docente']]){const btn=el('button',label,bossPersonal===personal?'active':'');btn.type='button';btn.onclick=()=>{bossPersonal=personal;filterCourse='';citInvalidate();render();};switcher.append(btn);}content.append(switcher);}
 const bossIds=eventScope(selected,'BOSS'),preview=bossAdminPreview();
 const bossData=preview?{evaluaciones:data.EVALUACIONES||[],eventos:(data.EVENTOS||[]).map(r=>({...r,cursos:eventCourses(r).filter(id=>bossIds.has(id)).join(';'),boss_editable:false})).filter(r=>r.cursos)}:data.bossCalendar;
 if(preview&&boss)content.append(el('div','Previsualización BOSS · Solo lectura · '+bossIds.size+' cursos asignados.','meta'));
 if(boss&&(!bossData||!bossIds.size)){content.append(el('div','No se pudo confirmar el alcance BOSS con Core. Activa tu sesión o actualiza Core y recarga. No se mostrarán cursos sin autorización.','warn'));if(selected===detected&&!writing)content.append(activationSettings());return;}
 const assignments=boss?[]:myAssignments(),ids=boss?bossIds:hasBoss?new Set([...assignments.map(r=>cleanId(r.curso_id)),...eventScope(selected,'CONVIVENCIA'),...jefeCourses(selected)]):calendarCourses(assignments,selected);
 const eventTypes=(boss?['BOSS']:hasBoss?['CONVIVENCIA']:['CONVIVENCIA','BOSS']).filter(t=>eventScope(selected,t).size);if(!ids.has(filterCourse))filterCourse='';
 const all=(boss?bossData.evaluaciones:data.EVALUACIONES).filter(r=>ids.has(cleanId(r.curso_id))&&activeEval(r));const visible=all.filter(r=>!filterCourse||cleanId(r.curso_id)===filterCourse);const events=(boss?bossData.eventos:(data.EVENTOS||[])).filter(r=>activeEval(r)&&eventCourses(r).some(id=>ids.has(id)&&(!filterCourse||id===filterCourse)));
 const replacementScope=canSeeRep()&&(!hasBoss||boss)?bossIds:new Set(),canAddReplacement=canWrite()&&replacementScope.size>0;
 const replacements=(data.REEMPLAZOS||[]).filter(r=>((actor===selected&&selected===detected)||preview)&&activeEval(r)&&(boss?bossIds.has(cleanId(r.curso_id)):cleanId(r.profesor_id)===selected||replacementScope.has(cleanId(r.curso_id)))&&(!filterCourse||cleanId(r.curso_id)===filterCourse));
 const bar=el('div',null,'calbar'),prev=el('button','‹'),next=el('button','›'),today=el('button','Mes actual'),label=el('strong',new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))),course=el('select');
 course.add(new Option(boss?'Todos mis cursos a cargo':'Todos los cursos de mi perfil',''));for(const id of [...ids].sort((a,b)=>courseOrder(cs,a,b)))course.add(new Option(courseLabel(cs.get(id)),id));course.value=filterCourse;course.onchange=()=>{filterCourse=course.value;render();};
 function move(n){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);month=d.toISOString().slice(0,7);render();}prev.onclick=()=>move(-1);next.onclick=()=>move(1);today.onclick=()=>{month=clock().date.slice(0,7);render();};bar.append(prev,label,next,today,nayCalWeekendButton_(),course);content.append(bar,el('div','Máximo 2 evaluaciones por curso y día. Los eventos no cuentan para ese límite. Orden: hora, nivel y letra.','meta'));
 const legend=el('div',null,'event-legend');for(const [text,color] of [['Evaluación · color del docente','#e2e8f0'],['Convivencia Escolar','#fde047'],['Boss · Dirección','#bbf7d0'],['Reemplazos','#dbeafe'],['Citación propia','#bfdbfe'],['Citación ajena','#f3e8ff']]){const item=el('span',text);item.style.background=color;legend.append(item);}content.append(legend);
 if(canAddReplacement&&!data.repReady)content.append(el('div','Asignar reemplazo está disponible en el + de cada día, pero falta cargar los datos de Core. '+(data.repError||'Pulsa recargar.'),'warn'));
 if(canWrite())content.append(colorSettings());
 if(!canWrite())content.append(el('div','Consulta disponible. Activa tu perfil personal para editar.','warn'));
 if(selected===detected&&detected&&!writing)content.append(activationSettings());
 const form=el('div');form.dataset.citFormHost='1';const citIds=new Set(boss?[]:[...assignments.map(r=>cleanId(r.curso_id)),...jefeCourses(selected)]);if(!boss){citFetch();content.append(citControls(citIds,form));citUpdateStatus();}content.append(form);if(!boss&&citRows().length){const summary=el('details');summary.append(el('summary','Fechas de citaciones recibidas · '+citRows().length));for(const r of [...citRows()].sort((a,b)=>(a.fecha+a.inicio).localeCompare(b.fecha+b.inicio))){summary.append(el('div',r.fecha+' · '+r.inicio+'–'+r.fin+' · '+(r.propia?'Propia':'Ajena')+(r.oculta?' · Oculta':'')+(!citVisibleRows().includes(r)?' · Fuera del filtro':''),'meta'));}content.append(summary);}const grid=el('div',null,'calgrid');content.append(grid);const calendarDays=nayCalInitGrid_(grid,month);
 const message=el('div',null,'warn');content.append(message);
 function openForm(date,anchor){
  if(!canWrite()||(!assignments.length&&!eventTypes.length&&!citIds.size&&!canAddReplacement))return;if(!eventTypes.length&&!citIds.size&&!canAddReplacement){openEvaluation(date);return;}
  form.replaceChildren();const w=el('div',null,'calform'),actions=el('div',null,'event-actions');w.append(el('strong','Nuevo registro · '+date.split('-').reverse().join('/')));
  const add=(label,fn,color)=>{const b=el('button',label);b.type='button';if(color)b.style.background=color;b.onclick=fn;actions.append(b);};
  if(assignments.length)add('Evaluación',()=>openEvaluation(date));if(citIds.size)add('Registrar citación',()=>citOpen(form,date,citIds),'#e9d5ff');if(canAddReplacement)add('Asignar reemplazo',()=>{if(!canWrite()||!canSeeRep())return;if(data.repReady){openReplacementDialog(form,date,message,filterCourse);return;}form.replaceChildren();const box=el('div',null,'calform'),retry=el('button','Recargar datos de reemplazos'),close=el('button','Cerrar');box.append(el('strong','Asignar reemplazo · '+date.split('-').reverse().join('/')),el('div','No se pudo cargar la disponibilidad. '+(data.repError||'Recarga Core y vuelve a usar el + del día.'),'warn'),retry,close);retry.onclick=()=>load();close.onclick=()=>{form.replaceChildren();render();};form.append(box);box.scrollIntoView({block:'nearest'});},'#bbf7d0');for(const t of eventTypes)add(t==='CONVIVENCIA'?'Evento de Convivencia':'Evento / reunión de Boss',()=>openEvent(date,t),t==='CONVIVENCIA'?'#fde047':'#bbf7d0');add('Cancelar',()=>{form.replaceChildren();render();});w.append(actions);form.append(w);if(anchor){const r=anchor.getBoundingClientRect();w.style.cssText='position:fixed;z-index:1100;width:min(270px,calc(100vw - 20px));margin:0;box-shadow:0 6px 24px #0003;max-height:calc(100vh - 20px);overflow:auto';actions.style.cssText='display:grid;gap:6px';const h=w.getBoundingClientRect().height,ww=w.getBoundingClientRect().width;w.style.left=Math.max(10,Math.min(r.right-ww,innerWidth-ww-10))+'px';w.style.top=Math.max(10,Math.min(r.bottom+5,innerHeight-h-10))+'px';}else w.scrollIntoView({block:'nearest'});
 }
 function openEvent(date,type){
  if(!canWrite())return;form.replaceChildren();const w=el('div',null,'calform event-form'),scope=el('div',null,'event-scope'),desc=el('textarea'),a=el('input'),b=el('input'),hint=el('div',null,'meta'),save=el('button','Agregar evento'),cancel=el('button','Cancelar');
  const ids=[...eventScope(selected,type)].sort((a,b)=>courseOrder(cs,a,b));const checks=[];let jornada=null;for(const id of ids){const lab=el('label'),cb=el('input');cb.type='checkbox';cb.value=id;cb.checked=ids.length===1||id===filterCourse;cb.onchange=()=>{jornada?.refresh();check();};checks.push(cb);lab.append(cb,el('span',courseLabel(cs.get(id))));scope.append(lab);}
  const selectAll=el('button','Seleccionar todos'),clear=el('button','Quitar selección');selectAll.onclick=()=>{checks.forEach(c=>c.checked=true);jornada?.refresh();check();};clear.onclick=()=>{checks.forEach(c=>c.checked=false);jornada?.refresh();check();};const actions=el('div',null,'event-actions');actions.append(selectAll,clear);
  a.type=b.type='time';a.value='08:10';b.value='09:40';a.setAttribute('aria-label','Hora de inicio');b.setAttribute('aria-label','Hora de término');desc.placeholder='Descripción del evento (sin datos personales de estudiantes)';desc.maxLength=500;save.dataset.write='1';
  function check(){const chosen=checks.filter(c=>c.checked).length,valid=time(a.value)!==null&&time(b.value)!==null&&time(b.value)>time(a.value);hint.textContent=!chosen?'Selecciona al menos un curso.':!valid?'La hora de término debe ser posterior al inicio.':chosen+' curso(s) · No cuenta como evaluación.';save.disabled=!canWrite()||!chosen||!valid||!desc.value.trim();}
  jornada=nayJornadaPicker_(date,a,b,'event',()=>checks.filter(c=>c.checked).map(c=>c.value),check);a.oninput=b.oninput=()=>{jornada.reset();check();};desc.oninput=check;cancel.onclick=()=>{form.replaceChildren();render();};save.onclick=()=>{if(save.disabled||!canWrite())return;if(adminTester()&&testMode!=='ADMINISTRADOR'&&!confirm('Vista de prueba: se guardará un evento REAL en el calendario institucional. ¿Continuar?'))return;save.disabled=true;mutate({action:'crear_evento',tipo:type,fecha:date,inicio:a.value,fin:b.value,descripcion:desc.value.trim(),cursos:checks.filter(c=>c.checked).map(c=>c.value)},message);};
  w.append(el('strong',(type==='CONVIVENCIA'?'Evento de Convivencia':'Evento / reunión de Boss')+' · '+date.split('-').reverse().join('/')),el('div','Cursos destinatarios','meta'),actions,scope,jornada.node,el('div','Hora de inicio','meta'),a,el('div','Hora de término','meta'),b,desc,hint,save,cancel);form.append(w);check();w.scrollIntoView({block:'nearest'});
 }
 function openEvaluation(date){
  if(!canWrite())return;form.replaceChildren();const wrap=el('div',null,'calform'),slot=el('select'),desc=el('textarea'),hint=el('div',null,'meta'),save=el('button','Agregar evaluación'),cancel=el('button','Cancelar');
  slot.setAttribute('aria-label','Horario de evaluación');save.dataset.write='1';desc.placeholder='Descripción de la evaluación';desc.maxLength=500;
  const options=evaluationPickerOptions(assignments,data.HORARIOS,cs,date,filterCourse),colors=subjectColors(data.ASIGNACIONES||assignments);
  const picker=evaluationSubjectPicker(options,colors,date,setSlots);
  let slots=[];function setSlots(){slots=picker.current()?.slots||[];slot.replaceChildren();if(!slots.length)slot.add(new Option('Sin horario registrado para este día',''));else{if(slots.length>1)slot.add(new Option('Selecciona un bloque de clase',''));for(const [i,h] of slots.entries())slot.add(new Option(fmt(h.a)+' – '+fmt(h.b),String(i)));}slot.disabled=slots.length<=1;check();}
  function chosen(){return slot.value===''?null:slots[Number(slot.value)]||null;}
  function check(){const r=picker.current()?.r;const n=r?all.filter(x=>cleanId(x.curso_id)===cleanId(r.curso_id)&&String(x.fecha)===date).length:0;hint.textContent=!r?'Sin asignaciones disponibles.':n>=2?'No se puede agregar: ya hay 2 evaluaciones para este curso ese día.':!slots.length?'No hay un bloque de clase registrado para esta asignatura y fecha. Selecciona otro día o asignatura.':!chosen()?'Selecciona uno de los bloques disponibles.':n+' de 2 evaluaciones programadas para este curso.';save.disabled=!r||!chosen()||n>=2||!desc.value.trim()||!canWrite();}
  slot.onchange=check;desc.oninput=check;cancel.onclick=()=>{form.replaceChildren();render();};save.onclick=()=>{const r=picker.current()?.r,h=chosen();if(save.disabled||!r||!h||!canWrite())return;if(adminTester()&&testMode!=='ADMINISTRADOR'&&!confirm('Vista de prueba: se guardará una evaluación REAL. ¿Continuar?'))return;save.disabled=true;mutate({action:'crear_evaluacion',curso_id:cleanId(r.curso_id),asignatura:r.asignatura,fecha:date,titulo:desc.value.trim(),inicio:fmt(h.a),fin:fmt(h.b)},message);};
  wrap.append(el('strong','Nueva evaluación · '+date.split('-').reverse().join('/')),picker.element,el('div','Horario de clase','meta'),slot,desc,hint,save,cancel);form.append(wrap);setSlots();wrap.scrollIntoView({block:'nearest'});
 }

 for(const d of calendarDays){const date=month+'-'+String(d).padStart(2,'0'),cell=el('div',null,'calday'+(date===clock().date?' today':'')),num=el('div',null,'calnum');num.append(el('span',String(d)));if(canWrite()&&(assignments.length||eventTypes.length||citIds.size||canAddReplacement)){const add=el('button','+');add.title='Agregar al calendario';add.dataset.write='1';add.onclick=e=>{e.stopPropagation();openForm(date,add);};num.append(add);}cell.append(num);const timed=[];for(const r of (boss?[]:citVisibleRows()).filter(r=>r.fecha===date).sort((a,b)=>a.inicio.localeCompare(b.inicio)))timed.push({...eventTime(r),node:citChip(r,form,citIds,message)});for(const {r,h,event,replacement} of calendarItems(visible.filter(x=>String(x.fecha)===date),events.filter(x=>String(x.fecha)===date),replacements.filter(x=>String(x.fecha)===date))){if(replacement){timed.push({...h,node:repCard(r,replacementScope.has(cleanId(r.curso_id)),message)});continue;}if(event){const conv=r.tipo==='CONVIVENCIA',chip=el('div',null,'calchip event-chip '+(conv?'conv':'jefe')),txt=el('span');const courses=eventCourses(r);txt.append(el('div',conv?'CONVIVENCIA ESCOLAR':r.tipo==='JEFATURA'?'JEFATURA (anterior)':'BOSS · DIRECCIÓN','event-tag'),el('div',h.a!==null&&h.b!==null?fmt(h.a)+' – '+fmt(h.b):'Horario por confirmar','caltime'),el('strong',String(r.descripcion||'')),el('div',courses.length===cs.size?'Todos los cursos':courses.map(id=>courseLabel(cs.get(id))).join(' · '),'meta'));chip.append(txt);chip.onclick=e=>e.stopPropagation();if(canWrite()&&(boss?r.boss_editable===true:cleanId(r.profesor_id)===selected||admin)){const del=el('button','×');del.title='Eliminar evento';del.dataset.write='1';del.onclick=e=>{e.stopPropagation();if(confirm('¿Eliminar este evento del calendario?')){del.disabled=true;mutate({action:'eliminar_evento',evento_id:String(r.evento_id)},message);}};chip.append(del);}timed.push({...h,node:chip});continue;}const mine=cleanId(r.profesor_id)===selected,chip=el('div',null,'calchip');const color=professorColor(r.profesor_id);chip.style.background=color+'22';chip.style.borderLeft=(mine?'5px':'3px')+' solid '+color;const txt=el('span');txt.append(el('div',h.a===null?(h.source==='ambiguous'?'Horario por confirmar':'Sin horario registrado'):fmt(h.a)+' – '+fmt(h.b),'caltime'+(h.source==='stored'?'':' inferred')),el('strong',String(r.asignatura)),el('div',courseLabel(cs.get(cleanId(r.curso_id)))),el('div',String(r.titulo||'')),el('div',people.find(p=>cleanId(p.profesor_id)===cleanId(r.profesor_id))?.nombre||'Docente','meta'));chip.append(txt);chip.onclick=e=>e.stopPropagation();if(!boss&&mine&&canWrite()){const del=el('button','×');del.title='Eliminar evaluación';del.dataset.write='1';del.onclick=e=>{e.stopPropagation();if(confirm('¿Eliminar esta evaluación del calendario?')){del.disabled=true;mutate({action:'eliminar_evaluacion',evaluacion_id:String(r.evaluacion_id)},message);}};chip.append(del);}timed.push({...h,node:chip});}nayCalAppend_(cell,timed);grid.append(cell);}nayCalSize_(grid);
}


// Reemplazos: se cargan mediante POST autenticado, no desde el catálogo compartido.
let repMonth=clock().date.slice(0,7),repDate=clock().date,repCourseFilter='';
function canSeeRep(){return !!sessionToken&&actor===detected&&(selected===actor||bossAdminPreview())&&eventScope(selected,'BOSS').size>0;}
const repColors={COLABORACION:'#bbf7d0',NO_LECTIVA:'#fde047',EXTRA:'#fecaca'};
const repLabels={COLABORACION:'Colaboración',NO_LECTIVA:'No lectiva',EXTRA:'Extraordinario'};
function repOverlap(r,a,b){const x=time(r.inicio),y=time(r.fin);return x!==null&&y!==null&&x<b&&a<y;}
function repKind(r){const n=norm(r.tipo);if(/^(colaboracion|horas? de colaboracion|horas? colaboracion)$/.test(n))return 'COLABORACION';if(/^(no lectiv[ao]s?|horas? no lectiv[ao]s?|no_lectiva)$/.test(n))return 'NO_LECTIVA';return '';}
function nayRepSubjectKey_(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.,:;()]+/g,' ').replace(/\s+/g,' ').trim();}
function nayRepPlan_(rows,cid,day,a,b,minutes,weekday,normalize,format){
 const slots=rows.filter(r=>String(r.curso_id??'').trim()===cid&&weekday(r.dia)===day&&!/^(cancelad[ao]|anulad[ao]|eliminad[ao]|desactivad[ao])$/.test(normalize(r.estado))).map(r=>({a:minutes(r.inicio),b:minutes(r.fin),s:String(r.asignatura_reemplazo||r.asignatura||'').trim()})).filter(r=>r.a!==null&&r.b!==null&&r.a<r.b&&r.a<b&&a<r.b&&r.s).map(r=>({...r,a:Math.max(a,r.a),b:Math.min(b,r.b)}));
 const points=[...new Set([a,b,...slots.flatMap(r=>[r.a,r.b])])].sort((x,y)=>x-y),segments=[];
 for(let i=0;i<points.length-1;i++){const x=points[i],y=points[i+1],labels=new Map();for(const r of slots){if(r.a<y&&x<r.b&&!labels.has(nayRepSubjectKey_(r.s)))labels.set(nayRepSubjectKey_(r.s),r.s);}const names=[...labels].sort(([x],[y])=>x.localeCompare(y)).map(([k,v])=>v),key=[...labels.keys()].sort().join('|'),prev=segments[segments.length-1];if(prev&&prev.key===key&&prev.b===x)prev.b=y;else segments.push({a:x,b:y,names,key});}
 const has=segments.some(r=>r.names.length),gap=segments.some(r=>!r.names.length),parallel=segments.some(r=>r.names.length>1),text=has?(segments.length===1?segments[0].names.join(' / '):segments.map(r=>format(r.a)+'–'+format(r.b)+' '+(r.names.join(' / ')||'Sin horario registrado')).join(' · ')):'Sin horario registrado';return {has,gap,parallel,text,segments};
}
function repCategory(id,date,a,b){const day=new Date(date+'T12:00:00Z').getUTCDay(),rows=(data.DISPONIBILIDAD_REEMPLAZOS||[]).filter(r=>cleanId(r.profesor_id)===id&&dayNumber(r.dia)===day);const busy=data.HORARIOS.some(r=>cleanId(r.profesor_id)===id&&dayNumber(r.dia)===day&&repOverlap(r,a,b));const assigned=(data.repOccupied||data.REEMPLAZOS||[]).some(r=>cleanId(r.profesor_id)===id&&String(r.fecha)===date&&repOverlap(r,a,b));const covers=rs=>{let end=a;for(const r of rs.map(r=>({a:time(r.inicio),b:time(r.fin)})).filter(r=>r.a!==null&&r.b!==null&&r.b>r.a).sort((x,y)=>x.a-y.a)){if(r.a>end)break;if(r.b>end)end=r.b;if(end>=b)return true;}return false;};const kind=busy?'EXTRA':covers(rows.filter(r=>repKind(r)==='COLABORACION'))?'COLABORACION':covers(rows.filter(r=>repKind(r)))?'NO_LECTIVA':'EXTRA';return {kind,busy,assigned};}
function repCard(r,manage,msg){const c=el('div',null,'calchip rep-chip'),txt=el('span');c.style.background=repColors[r.tipo]||'#dbeafe';c.style.borderLeft='5px solid '+({COLABORACION:'#15803d',NO_LECTIVA:'#a16207',EXTRA:'#b91c1c'}[r.tipo]||'#2563eb');txt.append(el('div','REEMPLAZO · '+(repLabels[r.tipo]||r.tipo),'event-tag'),el('div',String(r.inicio)+' – '+String(r.fin),'caltime'),el('strong',cs.has(cleanId(r.curso_id))?courseLabel(cs.get(cleanId(r.curso_id))):String(r.curso_id)),el('div',String(r.descripcion||'')),el('div',people.find(p=>cleanId(p.profesor_id)===cleanId(r.profesor_id))?.nombre||'Docente','meta'));c.append(txt);c.onclick=e=>e.stopPropagation();if(manage&&canWrite()&&(cleanId(r.autor_id)===actor||actor===ADMIN_ID)){const b=el('button','×');b.title='Cancelar reemplazo';b.onclick=e=>{e.stopPropagation();if(confirm('¿Cancelar este reemplazo? Se quitará del calendario del docente.')){b.disabled=true;mutate({action:'eliminar_reemplazo',reemplazo_id:String(r.reemplazo_id)},msg);}};c.append(b);}return c;}
function renderReplacements(){if(!canSeeRep())return;content.append(el('h3','Calendario de reemplazos · BOSS'));const preview=bossAdminPreview();if(preview)content.append(el('div','Previsualización de '+(people.find(p=>cleanId(p.profesor_id)===selected)?.nombre||'perfil BOSS')+' · Solo lectura','meta'));if(!data.repReady){content.append(el('div','No se pudo cargar Reemplazos. Comprueba la sesión NayPsis y recarga. '+(data.repError||''),'warn'));return;}
 const scope=eventScope(selected,'BOSS');if(!scope.has(repCourseFilter))repCourseFilter='';const rows=(data.REEMPLAZOS||[]).filter(r=>scope.has(cleanId(r.curso_id))&&(!repCourseFilter||cleanId(r.curso_id)===repCourseFilter)),avail=data.DISPONIBILIDAD_REEMPLAZOS||[];
 const bar=el('div',null,'calbar'),prev=el('button','‹'),next=el('button','›'),label=el('strong',new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(repMonth+'-01T12:00:00Z'))),now=el('button','Mes actual');const move=n=>{const d=new Date(repMonth+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);repMonth=d.toISOString().slice(0,7);repDate=repMonth+'-01';render();};prev.onclick=()=>move(-1);next.onclick=()=>move(1);now.onclick=()=>{repDate=clock().date;repMonth=repDate.slice(0,7);render();};const filter=el('select');filter.add(new Option('Todos los cursos a cargo ('+scope.size+')',''));for(const id of [...scope].sort((a,b)=>courseOrder(cs,a,b)))filter.add(new Option(courseLabel(cs.get(id)),id));filter.value=repCourseFilter;filter.onchange=()=>{repCourseFilter=filter.value;render();};bar.append(prev,label,next,now,nayCalWeekendButton_(),filter);content.append(bar);
 const leg=el('div',null,'event-legend');for(const k of Object.keys(repColors)){const x=el('span',repLabels[k]);x.style.background=repColors[k];leg.append(x);}content.append(leg,el('div',preview?'Solo se muestran reemplazos de los cursos asignados al perfil.':'Pulsa + en el día que quieras para asignar un reemplazo.','meta'));if(!preview&&!avail.length)content.append(el('div','No hay bloques de colaboración ni no lectivos registrados. Los huecos del horario no se consideran disponibles; solo podrás asignar extras con confirmación.','warn'));
 const grid=el('div',null,'calgrid'),calendarDays=nayCalInitGrid_(grid,repMonth);const msg=el('div',null,'warn'),form=el('div');
 for(const d of calendarDays){const date=repMonth+'-'+String(d).padStart(2,'0'),c=el('div',null,'calday'+(date===clock().date?' today':'')),num=el('div',null,'calnum');num.append(el('span',String(d)));if(!preview&&canWrite()){const add=el('button','+');add.type='button';add.title='Asignar reemplazo el '+date.split('-').reverse().join('/');add.setAttribute('aria-label',add.title);add.dataset.write='1';add.onclick=e=>{e.stopPropagation();openReplacementDialog(form,date,msg,repCourseFilter);};num.append(add);}const rs=rows.filter(r=>String(r.fecha)===date).sort((x,y)=>String(x.inicio).localeCompare(String(y.inicio))||courseOrder(cs,x.curso_id,y.curso_id));c.append(num);nayCalAppend_(c,rs.map(r=>({...eventTime(r),node:repCard(r,!preview,msg)})));grid.append(c);}nayCalSize_(grid);content.append(form,msg,grid);}

// A single, on-demand editor for both calendars. No form on initial render.
function openReplacementDialog(hostForm,date,msg,preferredCourse=''){
 if(!canWrite()||!canSeeRep()||!data?.repReady)return;
 hostForm.replaceChildren();const dialog=el('dialog');dialog.className='rep-dialog';dialog.setAttribute('aria-label','Asignar reemplazo '+date);hostForm.append(dialog);
 const close=()=>{if(writing)return;if(dialog.open)dialog.close();dialog.remove();};
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>dialog.remove());
 openReplacementForm(dialog,date,msg,preferredCourse,close,false);
 if(!dialog.firstElementChild){dialog.remove();return;}dialog.showModal();
}
// Shared replacement editor for the monthly calendar and the original BOSS tab.
// Selector de jornada compartido: conserva la edición manual y los controles de autorización.
// Agrupa dos horas contiguas, sin cruzar contacto ni descansos. La jornada proviene de Core.
function nayJornadaGroups_(slots){const result=[],hours=[];let active=null,n=0,h=0;for(const s of slots){if(s.tipo!=='CLASE'){active=null;continue;}const contiguous=active&&active.items.length===1&&active.fin===s.inicio&&time(active.items[0].fin)-time(active.items[0].inicio)===time(s.fin)-time(s.inicio)&&time(s.fin)-time(s.inicio)<=60;if(!contiguous){active={tipo:'CLASE',nombre:'Bloque '+(++n),inicio:s.inicio,fin:s.fin,items:[],block:n,origen:s.origen};result.push(active);}active.items.push(s);active.fin=s.fin;hours.push({...s,nombre:'Hora '+(++h),block:active.block});}return {blocks:result,hours};}

// Read the original classes and their assigned teachers, not the prospective replacement.
// Duplicate/adjacent records for the same normalized subject and teacher are merged.
function nayRepCardLessons_(rows,professors,cid,day,start,end){
 const names=new Map(professors.map(p=>[cleanId(p.profesor_id),String(p.nombre||'').trim()]));
 const pairs=new Map();
 for(const r of rows){
  if(cleanId(r.curso_id)!==cleanId(cid)||dayNumber(r.dia)!==day||/^(cancelad[ao]|anulad[ao]|eliminad[ao]|desactivad[ao]|inactiv[ao])$/.test(norm(r.estado)))continue;
  const a=time(r.inicio),b=time(r.fin),subject=String(r.asignatura_reemplazo||r.asignatura||'').trim();
  if(a===null||b===null||b<=a||a>=end||b<=start||!subject)continue;
  const id=cleanId(r.profesor_id),teacher=names.get(id)||String(r.profesor_nombre||r.nombre_profesor||'').trim()||'Docente no identificado';
  const subjectKey=nayRepSubjectKey_(subject),key=JSON.stringify([subjectKey,id||norm(teacher)]);
  if(!pairs.has(key))pairs.set(key,{subject,subjectKey,teacher,ranges:[]});
  pairs.get(key).ranges.push([Math.max(a,start),Math.min(b,end)]);
 }
 const groups=new Map();
 for(const p of pairs.values()){
  const merged=[];
  for(const [a,b] of p.ranges.sort((x,y)=>x[0]-y[0]||x[1]-y[1])){const last=merged[merged.length-1];if(last&&a<=last[1])last[1]=Math.max(last[1],b);else merged.push([a,b]);}
  for(const [a,b] of merged){const key=JSON.stringify([p.subjectKey,a,b]);if(!groups.has(key))groups.set(key,{subject:p.subject,a,b,teachers:new Set()});groups.get(key).teachers.add(p.teacher);}
 }
 return [...groups.values()].sort((x,y)=>x.a-y.a||x.b-y.b||x.subject.localeCompare(y.subject,'es')).map(g=>({...g,teachers:[...g.teachers].sort((x,y)=>x.localeCompare(y,'es')),partial:g.a!==start||g.b!==end}));
}
function nayRepDecorateScheduleCard_(btn,s,cid,day){
 // Preserve the original layout reference: this overlay cannot grow the buttons.
 for(const child of [...btn.children]){child.classList.add('nay-rep-size');child.setAttribute('aria-hidden','true');}
 btn.classList.add('nay-rep-schedule');
 const face=el('span',null,'nay-rep-face'),head=el('span',null,'nay-rep-head'),details=el('span',null,'nay-rep-lessons');
 head.append(el('strong',s.nombre||s.tipo),el('span',s.inicio+'–'+s.fin));face.append(head,details);btn.append(face);
 const lessons=nayRepCardLessons_(data.HORARIOS||[],data.PROFESORES||[],cid,day,time(s.inicio),time(s.fin));
 const full=[],teacherNodes=[];
 for(const lesson of lessons){const subject=(lesson.partial?fmt(lesson.a)+'–'+fmt(lesson.b)+' · ':'')+lesson.subject,teacher=lesson.teachers.join(' / '),line=el('span',null,'nay-rep-lesson');line.style.display='block';const teacherNode=el('span',teacher,'nay-rep-teacher');line.append(el('strong',subject),teacherNode);details.append(line);full.push(subject+' — '+teacher);teacherNodes.push({node:teacherNode,names:lesson.teachers});}
 if(!full.length){details.append(el('span','Sin horario registrado'));full.push('Sin horario registrado');}
 const label=(s.nombre||s.tipo)+' · '+s.inicio+'–'+s.fin+'\n'+full.join('\n');btn.title=label;btn.setAttribute('aria-label',label);
 // Prefer normal font size; reduce only when names need more room, never change card size.
 requestAnimationFrame(()=>{if(!btn.isConnected||!details.clientHeight)return;const fits=()=>details.scrollHeight<=details.clientHeight+1;for(let px=11;px>=9;px--){details.style.fontSize=px+'px';if(fits())return;}details.classList.add('nay-rep-compact');if(fits())return;for(const t of teacherNodes)t.node.textContent=t.names.map(name=>{const p=name.split(/\s+/);return p.length>=4?[p[0],...p.slice(1,-2).map(x=>x[0]+'.'),...p.slice(-2)].join(' '):name;}).join(' / ');if(fits())return;for(const t of teacherNodes)t.node.textContent=t.names.map(name=>{const p=name.split(/\s+/);return p.length>=4?[p[0],...p.slice(-2)].join(' '):name;}).join(' / ');});
}

function nayJornadaPicker_(date,a,b,mode,courses,onChange){
 const wrap=el('div',null,'nay-jornada-picker'),head=el('div','Bloques de la jornada','meta'),switcher=el('div',null,'nay-jornada-modes'),grid=el('div',null,'nay-jornada-grid'),hint=el('div',null,'meta');let slots=[],shown=[],anchor=null,initialized=false,view='block';const byBlock=el('button','Por bloque'),byHour=el('button','Por hora pedagógica');for(const btn of [byBlock,byHour])btn.type='button';switcher.append(byBlock,byHour);wrap.append(head);if(mode==='rep')wrap.append(switcher);wrap.append(grid,hint);
 const colors=['#dbeafe','#dcfce7','#fef3c7','#ede9fe','#fee2e2','#cffafe','#fce7f3'];
 function refresh(){const day=new Date(date+'T12:00:00Z').getUTCDay(),ids=courses(),all=(data.JORNADA_ESCOLAR||[]).filter(r=>Number(r.dia)===day),target=ids.length===1?all.filter(r=>r.curso_id===ids[0]):all.filter(r=>r.curso_id==='*');slots=[...new Map(target.map(r=>[[r.inicio,r.fin,r.tipo].join('|'),r])).values()].filter(r=>time(r.inicio)!==null&&time(r.fin)!==null&&time(r.fin)>time(r.inicio)).sort((x,y)=>time(x.inicio)-time(y.inicio)||time(x.fin)-time(y.fin));anchor=null;const g=nayJornadaGroups_(slots);if(!initialized||mode==='rep'){initialized=true;const first=g.blocks[0]||slots.find(r=>r.tipo==='CONTACTO');a.value=first?.inicio||'';b.value=first?.fin||'';}draw();}
 function draw(){grid.replaceChildren();const g=nayJornadaGroups_(slots),extras=slots.filter(r=>r.tipo!=='CLASE').map(s=>({...s,nombre:s.tipo==='CONTACTO'?'Toma de Contacto':s.nombre}));shown=(mode==='rep'?[...(view==='block'?g.blocks:g.hours),...extras.filter(s=>s.tipo==='CONTACTO')]:[...g.hours,...extras]).sort((x,y)=>time(x.inicio)-time(y.inicio)||time(x.fin)-time(y.fin));byBlock.setAttribute('aria-pressed',String(view==='block'));byHour.setAttribute('aria-pressed',String(view==='hour'));for(const s of shown){const btn=el('button',null,'nay-jornada-btn');btn.type='button';btn.dataset.kind=s.tipo;btn.append(el('strong',s.nombre||s.tipo),el('span',s.inicio+'–'+s.fin));if(mode==='rep'&&view==='block'&&s.tipo==='CLASE'){const count=s.items.length;btn.append(el('small',count===1?(time(s.fin)-time(s.inicio)<=60?'1 hora pedagógica':'1 franja lectiva'):count+' horas pedagógicas'));}if(s.block)btn.style.background=colors[(s.block-1)%colors.length];btn.title=s.origen==='CONFIRMADO'?'Jornada confirmada':s.origen==='SIN_CONFIRMAR'?'Intervalo sin confirmar':s.origen==='DEDUCIDO'?'Deducido del horario':'Horario registrado';if(mode==='rep')nayRepDecorateScheduleCard_(btn,s,courses()[0],new Date(date+'T12:00:00Z').getUTCDay());btn.onclick=()=>{const pair=mode==='rep'&&view==='hour'&&anchor&&anchor.tipo==='CLASE'&&s.tipo==='CLASE'&&anchor.block===s.block&&(anchor.fin===s.inicio||s.fin===anchor.inicio);if(pair){a.value=time(anchor.inicio)<time(s.inicio)?anchor.inicio:s.inicio;b.value=time(anchor.fin)>time(s.fin)?anchor.fin:s.fin;anchor=null;}else{a.value=s.inicio;b.value=s.fin;anchor=s;}paint();onChange();};s.button=btn;grid.append(btn);}paint();}
 function paint(){for(const s of shown)s.button.setAttribute('aria-pressed',String(time(a.value)!==null&&time(b.value)!==null&&time(s.inicio)>=time(a.value)&&time(s.fin)<=time(b.value)));hint.textContent=!shown.length?'No hay franjas detectadas para esta selección. Puedes introducir las horas manualmente.':mode==='rep'?(view==='block'?'Selecciona un bloque completo. No se muestran recreos ni almuerzo.':'Selecciona una hora o las dos del mismo bloque. No se muestran recreos ni almuerzo.'):'Incluye clases, contacto y descansos. Las pausas deducidas no equivalen a recreos confirmados.';}
 byBlock.onclick=()=>{view='block';anchor=null;draw();};byHour.onclick=()=>{view='hour';anchor=null;draw();};function reset(){anchor=null;paint();}refresh();return {node:wrap,refresh,reset};
}

function openReplacementForm(form,date,msg,preferredCourse='',onCancel=()=>render(),scroll=true){
 if(!canWrite()||!canSeeRep()||!data?.repReady)return;const scope=eventScope(selected,'BOSS');if(!scope.size)return;form.replaceChildren();
 const w=el('div',null,'calform'),course=el('select'),a=el('input'),b=el('input'),list=el('div',null,'rep-list'),hint=el('div',null,'meta'),save=el('button','Asignar reemplazo'),cancel=el('button','Cancelar');let chosenId='',chosen=null;for(const id of [...scope].sort((x,y)=>courseOrder(cs,x,y)))course.add(new Option(courseLabel(cs.get(id)),id));if(scope.has(preferredCourse))course.value=preferredCourse;a.type=b.type='time';a.value='08:10';b.value='09:40';const auto=el('div',null,'rep-auto-subject');auto.setAttribute('aria-live','polite');const extra=el('input');extra.type='checkbox';const extraLabel=el('label');extraLabel.append(extra,el('span',' Mostrar todos los profesores · reemplazo extraordinario'));const jornada=nayJornadaPicker_(date,a,b,'rep',()=>[course.value],()=>update()),hours=el('div',null,'rep-hours');hours.append(a,b);w.append(el('strong','Asignar reemplazo · '+date.split('-').reverse().join('/')),el('div','Curso a reemplazar','meta'),course,jornada.node,el('div','Inicio y término (editable)','meta'),hours,el('div','Asignatura a reemplazar · según Core','meta'),auto,extraLabel,list,hint,save,cancel);const localMsg=el('div',null,'warn');w.append(localMsg);form.append(w);cancel.onclick=()=>{if(!writing)onCancel();};
 function planNow(){const start=time(a.value),end=time(b.value);return start!==null&&end!==null&&end>start&&course.value?nayRepPlan_(data.HORARIOS,course.value,new Date(date+'T12:00:00Z').getUTCDay(),start,end,time,dayNumber,norm,fmt):null;}
 function check(){const plan=planNow(),total=plan?plan.text:'';auto.textContent=plan?plan.text+(!plan.has?' · Requiere confirmación de reemplazo sin horario.':plan.parallel?' · Hay asignaturas paralelas registradas.':plan.gap?' · Hay intervalos sin información en Core.':''):'Selecciona un curso y una franja válida.';auto.classList.toggle('warn',!!plan&&(plan.gap||plan.parallel));save.disabled=!canWrite()||!canSeeRep()||!data.repReady||!chosen||chosen.assigned||!plan||total.length>500;hint.textContent=total.length>500?'La descripción automática supera 500 caracteres.':chosen?repLabels[chosen.kind]+(chosen.busy?' · Clase simultánea: requiere reorganización y confirmación.':''): 'Selecciona un profesor.';}
 function update(){chosenId='';chosen=null;list.replaceChildren();const start=time(a.value),end=time(b.value);if(start===null||end===null||end<=start){check();return;}const candidates=people.map(p=>({p,...repCategory(cleanId(p.profesor_id),date,start,end)})).filter(x=>!x.assigned&&(extra.checked||x.kind!=='EXTRA'));for(const k of ['COLABORACION','NO_LECTIVA','EXTRA']){if(k==='EXTRA'&&!extra.checked)continue;const rs=candidates.filter(x=>x.kind===k);if(k==='EXTRA')rs.sort((x,y)=>Number(x.busy)-Number(y.busy)||String(x.p.nombre||'').localeCompare(String(y.p.nombre||''),'es',{sensitivity:'base'}));const h=el('div',repLabels[k]+' · '+rs.length,'subject-section');h.style.background=repColors[k];list.append(h);if(!rs.length)list.append(el('div','Sin profesores confirmados para toda la franja.','meta'));for(const x of rs){const opt=el('button',x.p.nombre+(x.busy?' · Clase simultánea':k==='EXTRA'?' · Sin disponibilidad confirmada':''),'rep-option');opt.style.background=repColors[k];opt.setAttribute('aria-pressed','false');opt.onclick=()=>{chosenId=cleanId(x.p.profesor_id);chosen=x;for(const n of list.querySelectorAll('button'))n.setAttribute('aria-pressed',String(n===opt));check();};list.append(opt);}}check();}
 a.oninput=b.oninput=()=>{jornada.reset();update();};extra.onchange=update;course.onchange=()=>{jornada.refresh();update();};save.onclick=()=>{if(save.disabled||!chosen||!canWrite()||!canSeeRep()||!data.repReady)return;const plan=planNow();if(!plan)return;if(!plan.has&&!confirm('No hay asignatura registrada para esta franja. ¿Asignar el reemplazo igualmente? Se registrará como Sin horario registrado.'))return;if(chosen.kind==='EXTRA'&&!confirm(chosen.busy?'El docente tiene una clase registrada en este horario. Confirma que se reorganizará su clase antes de asignar este reemplazo extraordinario.':'Disponibilidad no confirmada. ¿Asignar reemplazo extraordinario?'))return;if(adminTester()&&testMode!=='ADMINISTRADOR'&&!confirm('Este reemplazo se guardará realmente. ¿Continuar?'))return;save.disabled=true;cancel.disabled=true;localMsg.textContent='';mutate({action:'crear_reemplazo',fecha:date,curso_id:course.value,reemplazante_id:chosenId,inicio:a.value,fin:b.value,tipo:chosen.kind,confirmar_extra:chosen.kind==='EXTRA',confirmar_conflicto:chosen.busy,auto_asignatura:true,confirmar_sin_horario:!plan.has,descripcion:plan.text},localMsg).finally(()=>{if(w.isConnected){cancel.disabled=false;check();}});};update();if(scroll)w.scrollIntoView({block:'nearest'});}

function heading(label){return [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,div,span,p')].find(e=>!e.closest('#naypsis-overlay')&&e.children.length===0&&norm(e.textContent)===norm(label)&&e.getBoundingClientRect().width>0);}
// Cover the full dashboard content, not just the cards. Keep menu/header accessible.
let obscured=null, previousVisibility='';
function restoreOriginal(){if(obscured){obscured.style.visibility=previousVisibility;obscured=null;}}
function layout(){
 if(!onHome()){restoreOriginal();host.hidden=true;host.style.display='none';return;}
 if(document.documentElement.hasAttribute('data-nay-nav')){restoreOriginal();if(!host.isConnected)document.body.append(host);host.hidden=false;host.style.display='block';const st=document.documentElement.style;Object.assign(host.style,{left:st.getPropertyValue('--nay-nav-left'),top:st.getPropertyValue('--nay-nav-top'),right:'0',bottom:'0',background:'#f3f5f8',zIndex:'1000'});return;}
 if(document.getElementById('naypsis-nav-return')?.hidden===false){restoreOriginal();host.hidden=true;host.style.display='none';return;}
 if(!host.isConnected)document.body.append(host);
 host.hidden=false;host.style.display='block';
 const a=heading('Conoce nuestras actualizaciones'),b=heading('Resumen de gestión');
 const side=document.querySelector('#hd-menu-search-input'),sr=side?.getBoundingClientRect();
 let left=sr&&sr.width>50?sr.right+13:(innerWidth>800?Math.min(326,innerWidth*.24):0),top=186;
 if(a&&b){let common=a;while(common&&!common.contains(b))common=common.parentElement;const r=common?.getBoundingClientRect();if(r&&r.width>200&&r.left>=0&&r.width<innerWidth-40&&!common.contains(host)&&!common.contains(side)){
 left=r.left;top=Math.min(r.top,186);
 if(obscured!==common){restoreOriginal();obscured=common;previousVisibility=common.style.visibility;common.style.visibility='hidden';}
 }}
 left=Math.max(0,Math.min(left,innerWidth-180));top=Math.max(65,Math.min(top,innerHeight-110));
 Object.assign(host.style,{left:left+'px',top:top+'px',right:'0',bottom:'0',background:'#f3f5f8',zIndex:'1000'});
}
let wasHome=true;
function route(){const here=onHome();if(here!==wasHome){wasHome=here;if(here){load();}}layout();}
window.addEventListener('naypsis-nav-layout',layout);window.addEventListener('resize',layout);window.addEventListener('scroll',layout,{passive:true});window.addEventListener('popstate',route);setInterval(route,650);layout();
const navTab=()=>{const k=({'#naypsis-eval':'eval','#naypsis-week':'week','#naypsis-today':'today'})[location.hash]||'today';if(!onHome())return;if(data)btns[k]?.click();else tab=k;};window.addEventListener('hashchange',navTab);window.addEventListener('naypsis-nav-home',navTab);if(location.hash.startsWith('#naypsis-'))navTab();refresh.onclick=load;load();let tries=0;const retry=setInterval(()=>{if(data&&!detected){detected=detect();if(detected&&!manual){selected=detected;select.value=selected;load();}}if(++tries>=30||detected)clearInterval(retry);},500);setInterval(()=>{if(onHome()&&!body.hidden&&data&&tab!=='eval'&&tab!=='rep'&&tab!=='jefe')render();},60000);
}
boot();setInterval(()=>{if(!started&&onHome())boot();},650);
})();


// NayPsis Sync pilot. No student data in the local queue. All writes go to the existing private tables.
(()=>{'use strict';
if(window!==top||location.hostname!=='snd.napsis.cl')return;
const ID='D-c2f1abf31afa', QUEUE='naypsis.sync.pilot.job.v1:', ENABLE='naypsis.sync.pilot.enabled.v1';
const API='https://script.google.com/macros/s/AKfycbyKDkAo_MNXDntgBQPZIhAzXupGU66Yv4KCgcDWFC56fuDciabeDM-tPFjykan7_kSDew/exec';
const REPORT='https://snd.napsis.cl/fesantamaria/informes/notas/curso/index.phtml';
const ANN='https://snd.napsis.cl/fesantamaria/librov/anot_r/index.phtml';
const isNotes=()=>/^\/fesantamaria\/librov\/notas_v2\//.test(location.pathname);
const isAnn=()=>/^\/fesantamaria\/librov\/anot_r\//.test(location.pathname);
const isReport=()=>/^\/fesantamaria\/informes\/notas\/curso\/index\.phtml\/?$/.test(location.pathname);
const onHome=()=>/^\/fesantamaria\/home_dashboard\//.test(location.pathname);
const validCourse=v=>/^\d{4}-(?:10-[45]-[AB]|110-[1-8]-[AB]|310-[12]-[AB]|410-[34]-A|510-[34]-B)$/.test(v||'');
const nameKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z ]/g,' ').trim().split(/\s+/).sort().join(' ');
function allowed(){const n=document.querySelector('#chatbot_name_user')?.value||'';return nameKey(n)===nameKey('Ignacio Rios Farias')&&!!GM_getValue('naypsis.session.'+ID,'');}
const enabled=()=>GM_getValue(ENABLE,false)===true;
const queue=()=>Object.fromEntries(GM_listValues().filter(k=>k.startsWith(QUEUE)).map(k=>[k.slice(QUEUE.length),GM_getValue(k,null)]).filter(([k,v])=>v&&typeof v==='object'));
const keyOf=(m,c)=>m+':'+c;
function update(k,fn){const old=GM_getValue(QUEUE+k,null),next=fn(old);if(next)GM_setValue(QUEUE+k,next);else GM_deleteValue(QUEUE+k);return next;}
function setStatus(k,stamp,status,message){return update(k,x=>x&&x.stamp===stamp?{...x,status,message,updated:new Date().toISOString()}:x);}
function post(payload){return new Promise((resolve,reject)=>{const token=GM_getValue('naypsis.session.'+ID,'');if(!enabled()||!allowed()||!token){reject(Error('Activa el piloto e inicia tu sesión administrativa en Overlay.'));return;}GM_xmlhttpRequest({method:'POST',url:API,headers:{'Content-Type':'text/plain;charset=UTF-8'},data:JSON.stringify({...payload,profesor_id:ID,token}),timeout:90000,anonymous:false,onload:r=>{try{const x=JSON.parse(r.responseText);if(r.status!==200||!x.ok)throw Error(x.error||'HTTP '+r.status);resolve(x);}catch(e){reject(e);}},onerror:()=>reject(Error('Sin conexión a Core')),ontimeout:()=>reject(Error('Tiempo agotado; comprueba antes de repetir la escritura')),onabort:()=>reject(Error('Consulta cancelada'))});});}
// Only the established report reader may supply grades to Core; a signal is never a write.
function gradeReader(reportStatus){
const VERSION='1.6.0', KEY='nay-notas-informe-v10', PANEL='nay-notas-extractor';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const txt=e=>String(e?.textContent??'').replace(/\s+/g,' ').trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const visible=e=>{try{return !!e&&e.getClientRects().length>0&&e.ownerDocument.defaultView.getComputedStyle(e).visibility!=='hidden'&&e.ownerDocument.defaultView.getComputedStyle(e).display!=='none';}catch{return false;}};
// Discover the actual document (src may not equal the loaded location) and open shadow roots.
function roots(){const out=[],seen=new Set();function visit(r){if(!r||seen.has(r))return;seen.add(r);out.push(r);for(const e of r.querySelectorAll('*')){if(e.id===PANEL||e.closest('#'+PANEL))continue;if(e.shadowRoot)visit(e.shadowRoot);if(e.matches('iframe,frame'))try{visit(e.contentDocument);}catch{}}}visit(document);return out;}
const all=(sel,root=null)=>[...new Set((root?[root]:roots()).flatMap(r=>[...r.querySelectorAll(sel)]))].filter(e=>!e.closest('#'+PANEL));
const btn=label=>all('button,a,input[type=button],input[type=submit],[role=button]').find(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&[e.value,txt(e),e.getAttribute('aria-label')].some(v=>norm(v)===norm(label)));
const catalog=[];for(const [code,grades,letters] of [['10',[4,5],['A','B']],['110',[1,2,3,4,5,6,7,8],['A','B']],['310',[1,2],['A','B']],['410',[3,4],['A']],['510',[3,4],['B']]])for(const grade of grades)for(const letter of letters)catalog.push({code,grade,letter,label:code==='10'?`${grade===4?'Prekínder':'Kínder'} ${letter}`:`${grade}° ${code==='110'?'Básico':'Medio'} ${letter}${code==='410'?' Administración':code==='510'?' Mecánica':''}`});
function courseMatch(label,c){const n=norm(label), code=new RegExp(`(?:^|[^0-9])${c.code}(?:[^0-9]|$)`);if(!code.test(n))return false;if(c.code==='10'&&c.grade===5&&/pre[ -]?kinder|transicion\s*(?:1(?:er|[°º])?|primer)/.test(n))return false;
 const words=['','primer(?:o)?','segund[oa]','tercer(?:o)?','cuart[oa]','quint[oa]','sext[oa]','septim[oa]','octav[oa]'];
 const g=c.code==='10'?(c.grade===4?'pre[ -]?kinder|transicion\\s*(?:1(?:er|[°º])?|primer)|nt\\s*1':'(?:^|[^a-z])kinder|transicion\\s*(?:2(?:do|[°º])?|segund[oa])|nt\\s*2'):`(?:^|[^0-9])${c.grade}(?:[°º.]|\\s)|\\b${words[c.grade]}\\b|\\b${['','i','ii','iii','iv'][c.grade]||'xix'}\\s+medio`;
 const letter=new RegExp(`(?:^|[^a-z0-9])${c.letter.toLowerCase()}(?:[^a-z0-9]|$)`);
 // Require the letter adjacent to the grade/level descriptor, or trailing course name, not T/P etc.
 const after=n.replace(/\(\d+\)/g,'').trim();
 return new RegExp(g).test(n)&&letter.test(n)&&(new RegExp(`(?:\\s|[-/])${c.letter.toLowerCase()}\\s*$`).test(after)||new RegExp(`(?:ano|basico|medio|kinder|nivel|[°º])\\s*${c.letter.toLowerCase()}\\b`).test(n)||new RegExp(`(?:^|[^0-9])${c.grade}\\s+${c.letter.toLowerCase()}\\b`).test(n));
}
const CONTROL='select,[role=combobox],button,[aria-haspopup=listbox],[aria-expanded],.select2-selection,.select2-choice,.dropdown-toggle,.custom-select,.chosen-single,.vs__dropdown-toggle,.multiselect__select,[class*="select-trigger"],[class*="select-button"],[class*="dropdown-trigger"]';
const cleanLabel=s=>norm(s).replace(/\s*[:：]\s*$/,'').replace(/\s*obligatorio\s*\(\*\)\s*$/,'').replace(/\s*\(\*\)\s*$/,'').trim();
function labelsFor(label){const key=cleanLabel(label);return all('label,span,div,strong,p,legend,td').filter(e=>visible(e)&&!e.closest('table')&&txt(e).length<90&&cleanLabel(txt(e))===key);}
function viable(e){return !e.disabled&&e.getAttribute('aria-disabled')!=='true'&&(visible(e)||e.tagName==='SELECT')&&e.id!=='fAnoEscolar'&&!e.closest('option')&&!/actualizar|exportar|ayuda/.test(norm(txt(e)));}
function candidates(p){const cs=all(CONTROL,p).filter(viable);const shown=cs.filter(visible);const pool=shown.length?shown:cs;return pool.filter(e=>!pool.some(x=>x!==e&&x.contains(e)));}
const nativeIds={"Tipo de enseñanza":"fTipoEns","Grado":"fGrado","Curso":"fCurso","Asignatura":"fAsignatura","Periodo":"fperiodos","Nivel de Detalle":"fNivel"};
// NAPSIS uses a hidden zona.phtml iframe to generate replacement selectors.
// Its temporary copies are not the live controls of the main report.
function isZone(d){try{return /\/zona\.phtml$/i.test(d.location.pathname);}catch{return false;}}
function nativeField(label){const id=nativeIds[label];if(!id)return null;const hits=all('select#'+id);
 const main=hits.filter(e=>e.ownerDocument===document);if(main.length===1)return main[0];if(main.length>1){const visibleMain=main.filter(visible);return visibleMain.length===1?visibleMain[0]:null;}
 const live=hits.filter(e=>!isZone(e.ownerDocument));return live.length===1?live[0]:null;
}
function field(label){const exact=nativeField(label);if(exact)return exact;const key=cleanLabel(label);for(const e of all(CONTROL).filter(viable)){if([e.getAttribute('aria-label'),e.getAttribute('title')].some(x=>x&&cleanLabel(x)===key))return e;}
 for(const l of labelsFor(label)){const root=l.getRootNode(), linked=l.htmlFor&&(root.getElementById?.(l.htmlFor)||l.ownerDocument.getElementById(l.htmlFor));if(linked?.matches?.(CONTROL)&&viable(linked))return linked;
  for(const p of [l,l.nextElementSibling,l.parentElement,l.parentElement?.nextElementSibling]){if(!p)continue;const cs=p.matches(CONTROL)&&viable(p)?[p]:candidates(p);if(cs.length===1)return cs[0];}
  for(let p=l.parentElement?.parentElement,i=0;p&&i<4;p=p.parentElement,i++){const cs=candidates(p);if(cs.length===1)return cs[0];if(cs.length>1)break;}
  // Some custom components use plain clickable divs, with no ARIA roles. Only use a unique visible sibling in a local field wrapper.
  for(const p of [l.nextElementSibling,l.parentElement?.nextElementSibling]){if(p&&visible(p)&&!p.matches('label')&&txt(p).length>0&&txt(p).length<160&&!p.querySelector('table,form,input[type=checkbox]')&&(/select|dropdown|trigger|cursor-pointer/.test(String(p.className))||p.hasAttribute('tabindex')))return p;}
 }
 // Exact ID/name only, never guess between multiple controls.
 const aliases={curso:['curso','id_curso','curso_id','course'],asignatura:['asignatura','id_asignatura','asignatura_id','subject'],periodo:['periodo','id_periodo','period'], 'nivel de detalle':['nivel_detalle','nivel_de_detalle','detalle','detail']};const hits=all(CONTROL).filter(viable).filter(e=>(aliases[key]||[]).some(x=>[e.id,e.name].some(v=>norm(v)===x)));return hits.length===1?hits[0]:null;}
function selected(e){return e?.tagName==='SELECT'?txt(e.selectedOptions[0]):txt(e);}
function options(e){return e?.tagName==='SELECT'?[...e.options].filter(o=>!o.disabled):[];}
function setSelect(e,o){e.selectedIndex=o.index;const E=e.ownerDocument.defaultView.Event;e.dispatchEvent(new E('input',{bubbles:true}));if(e.isConnected)e.dispatchEvent(new E('change',{bubbles:true}));}
function menuOptions(){const a=all('[role=option], [role=menuitem], .dropdown-menu li, .dropdown-menu a, .dropdown-menu button, .select2-results__option, .vs__dropdown-option, .multiselect__option, [role=listbox] li, [role=menu] li, [class*=dropdown] [data-value], [class*=dropdown] li, [class*=option][data-value], [class*=dropdown-option], [class*=select-option], [data-radix-collection-item]').filter(e=>visible(e)&&!e.closest('table')&&txt(e).length>0&&txt(e).length<300);return a.filter(e=>!a.some(x=>x!==e&&e.contains(x)&&txt(x)===txt(e)));}
let running=false,paused=false,job=null,storageOK=true,stage='Listo',lastOptions=[];
function check(){if(paused)throw Error('Pausado.');}
async function wait(fn,label,ms=45000){const end=Date.now()+ms;while(Date.now()<end){check();const x=fn();if(x)return x;await sleep(200);}throw Error('Tiempo agotado: '+label);}
async function choose(label,pred){const e=await wait(()=>field(label),'selector '+label,12000);if(pred(selected(e)))return;
 if(e.tagName==='SELECT'){lastOptions=options(e).map(txt);const matches=options(e).filter(o=>pred(txt(o)));if(matches.length!==1)throw Error(`Selector ${label}: ${matches.length} opciones coincidentes. Consulta diagnóstico.`);setSelect(e,matches[0]);}
 else {e.click();await sleep(500);let list=menuOptions();lastOptions=list.map(txt).slice(0,100);let hits=list.filter(o=>pred(txt(o)));hits=hits.filter(o=>!hits.some(x=>x!==o&&o.contains(x)));if(hits.length!==1)throw Error(`Menú ${label}: ${hits.length} opciones coincidentes. Consulta diagnóstico.`);hits[0].click();}
 if(label!=='Curso')await wait(()=>pred(selected(field(label))),label+' confirmado',15000);
 await sleep(600);
}
function realOption(o){return !!o&&!o.disabled&&String(o.value).trim()!==''&&String(o.value)!=='0'&&!/^(todos|todas|seleccione.*|no seleccionado.*|grado|curso|tipo de ensenanza|nivel)$/.test(norm(txt(o)));}
function typeOption(o,c){return realOption(o)&&(String(o.value)===c.code||new RegExp('^'+c.code+'\\s*:').test(norm(txt(o))));}
function gradeOption(o,c){if(!realOption(o))return false;const v=String(o.value).trim(),n=norm(txt(o));if(v===String(c.grade)||v===c.code+String(c.grade))return true;if(c.code==='10'){return c.grade===4?/^(pre[ -]?kinder|nt\s*1|transicion\s*(?:1(?:er|[°º])?|primer))/.test(n):/^(kinder|nt\s*2|transicion\s*(?:2(?:do|[°º])?|segund[oa]))/.test(n);}const words=['','primer(?:o)?','segund[oa]','tercer(?:o)?','cuart[oa]','quint[oa]','sext[oa]','septim[oa]','octav[oa]'];return new RegExp('^(?:'+c.grade+'(?:[°º.]|\\s|$)|'+words[c.grade]+'\\b)').test(n);}
function letterOption(o,c){return realOption(o)&&(norm(txt(o))===norm(c.letter)||norm(o.value)===norm(c.letter));}
function optionSig(e){return JSON.stringify([...(e?.options||[])].map(o=>[o.value,txt(o),o.disabled]));}
function nativeMatches(c){return [['Tipo de enseñanza',typeOption],['Grado',gradeOption],['Curso',letterOption]].every(([k,p])=>p(nativeField(k)?.selectedOptions[0],c));}
async function nativeStep(label,pred,child=null,childPred=null){
 log('Seleccionando '+label);const e=await wait(()=>{const x=nativeField(label);return x&&!x.disabled&&options(x).filter(pred).length===1?x:null;},label+' (opción exacta)',30000);lastOptions=options(e).map(o=>({valor:o.value,texto:txt(o)}));const option=options(e).find(pred);const oldChild=child?nativeField(child):null,before=optionSig(oldChild);let mutated=false;
 const observer=new e.ownerDocument.defaultView.MutationObserver(rs=>{if(oldChild&&rs.some(r=>r.target===oldChild||oldChild.contains(r.target)||!oldChild.isConnected))mutated=true;});
 if(child)observer.observe(e.ownerDocument.body,{subtree:true,childList:true,attributes:true,characterData:true});const changed=!pred(e.selectedOptions[0]);
 try{if(changed)setSelect(e,option);let sig='',since=0;await wait(()=>{const x=nativeField(label),n=child?nativeField(child):null;if(!x||!pred(x.selectedOptions[0])||(child&&(!n||n.disabled||options(n).filter(childPred).length!==1))){since=0;return null;}const v=child?optionSig(n):x.value;if(v!==sig||!since){sig=v;since=Date.now();return null;}const elapsed=Date.now()-since;return elapsed>=800&&(!child||!changed||mutated||n!==oldChild||v!==before||elapsed>=2500)?true:null;},label+(child?' → '+child:' confirmado'),45000);}finally{observer.disconnect();}
}
async function chooseCourse(c){if(nativeField('Tipo de enseñanza')){await nativeStep('Tipo de enseñanza',o=>typeOption(o,c),'Grado',o=>gradeOption(o,c));await nativeStep('Grado',o=>gradeOption(o,c),'Curso',o=>letterOption(o,c));await nativeStep('Curso',o=>letterOption(o,c),'Asignatura',o=>/^todas?$|^todos?$/.test(norm(txt(o))));if(!nativeMatches(c))throw Error('Los selectores nativos no confirman el curso solicitado.');}else await choose('Curso',s=>courseMatch(s,c));}
// Report badges can be in table cells, nested spans, or compact legacy HTML.
// Read only metadata preceding the actual grade table in its own document/root.
function reportMeta(t,allowHidden=false){
 const empty={course:'',period:'',year:null,conflictos:[]};if(!t)return empty;
 const root=t.getRootNode(), W=t.ownerDocument.defaultView;
 const found={course:new Set(),period:new Set(),year:new Set()};
 function scan(v){if(!v)return;
   for(const m of v.matchAll(/\bcurso\s*:\s*([^:()]{1,100}?\(\s*(?:10|110|310|362|410|510)\s*\))/g)){
    const label=m[1].replace(/\(\s*(\d+)\s*\)/,'($1)').trim();const hits=catalog.filter(c=>courseMatch(label,c));if(hits.length===1)found.course.add(hits[0].code+'-'+hits[0].grade+'-'+hits[0].letter);
   }
   for(const m of v.matchAll(/\bperiodo\s*:\s*(todos|todas|[12]\s*(?:er|do|[º°.]?)\s*semestre|[12])\b/g))found.period.add(/^tod/.test(m[1])?'todos':m[1][0]);
   for(const m of v.matchAll(/\bano\s+escolar\s*:?\s*(20\d{2})\b/g))found.year.add(m[1]);
 }
 const selector='td,th,tr,table,span,div,p,strong,small,b,label,header,h1,h2,h3,h4,h5,h6,section';
 for(const e of root.querySelectorAll(selector)){
  if(e===t||t.contains(e)||e.contains(t)||e.closest('#'+PANEL)||e.closest('select,option,button,textarea,script,style')||(!allowHidden&&!visible(e)))continue;
  if(!(e.compareDocumentPosition(t)&W.Node.DOCUMENT_POSITION_FOLLOWING))continue;
  const raw=e.textContent||'';if(raw.length>1400)continue;
  const variants=new Set([norm(raw),norm(e.innerText||'')]);
  // Joining text nodes handles markup such as <span>Curso:</span><strong>Primer Año A (110)</strong>.
  if(e.childElementCount){const walker=t.ownerDocument.createTreeWalker(e,W.NodeFilter.SHOW_TEXT);let n,parts=[];while(n=walker.nextNode())parts.push(n.nodeValue);variants.add(norm(parts.join(' ')));}
  for(const v of variants)if(v.length<=900)scan(v);
 }
 // Include direct text nodes of wrappers that also contain the matrix.
 // Only inspect text BEFORE the first grade cell; never inspect student rows.
 const walker=t.ownerDocument.createTreeWalker(root,W.NodeFilter.SHOW_TEXT);
 let n,parts=[];while(n=walker.nextNode()){
  if(t.contains(n)||!(n.compareDocumentPosition(t)&W.Node.DOCUMENT_POSITION_FOLLOWING))break;
  const e=n.parentElement;if(!e||e.closest('#'+PANEL+',select,option,button,textarea,script,style')||(!allowHidden&&!visible(e)))continue;
  const v=norm(n.nodeValue);if(v)parts.push(v);
 }
 scan(parts.join(' ').slice(-5000));

 const conflicts=Object.keys(found).filter(k=>found[k].size>1);
 const key=found.course.size===1?[...found.course][0]:null;
 // A canonical course label still includes the education code required by courseMatch.
 const c=key?catalog.find(c=>`${c.code}-${c.grade}-${c.letter}`===key):null;
 const course=c?`${c.grade} ${c.letter} (${c.code})`:'';
 const period=found.period.size===1?[...found.period][0]:'';
 return {course,period:period==='todos'?'Periodo: Todos':period?'Periodo: '+period:'',year:found.year.size===1?[...found.year][0]:null,conflictos:conflicts,curso_id_detectado:key};
}
function meta(t=matrix()){return reportMeta(t);}
function matrix(){const t=all('table').filter(e=>!isZone(e.ownerDocument)&&visible(e)&&[...e.rows].slice(0,8).some(r=>[...r.cells].some(c=>/apellidos y nombres|nombres y apellidos/.test(norm(txt(c))))));return t.sort((a,b)=>Number(b.ownerDocument===document)-Number(a.ownerDocument===document)||b.rows.length-a.rows.length)[0]||null;}
// Expand merged HTML headers using actual colspan/rowspan, not viewport position.
function expand(rows){const grid=[];for(let i=0;i<rows.length;i++){grid[i]??=[];let j=0;for(const cell of rows[i].cells){while(grid[i][j]!==undefined)j++;const rs=cell.rowSpan===0?rows.length-i:Math.max(1,cell.rowSpan||1),cs=Math.max(1,cell.colSpan||1);if(rs>500||cs>1000)throw Error('Span de tabla fuera de rango');for(let r=i;r<Math.min(i+rs,rows.length);r++){grid[r]??=[];for(let c=j;c<j+cs;c++){if(grid[r][c]!==undefined)throw Error('Encabezados/celdas solapados');grid[r][c]=cell;}}j+=cs;}}return grid;}
function gradeValue(raw){const s=raw.replace(',','.');if(!/^\d(?:\.\d{1,2})?$/.test(s))return null;const v=Number(s);return v>=1&&v<=7?v:null;}
function readMatrix(t){const rows=[...t.rows];let h=t.tHead?.rows.length||0;if(!h){h=rows.findIndex(r=>{const c=[...r.cells];return /^\d+$/.test(txt(c[0]))&&txt(c[1]).length>2;});}if(h<1||h>=rows.length)throw Error('No se reconocieron encabezados y filas de estudiantes.');
 const heads=expand(rows.slice(0,h)), width=Math.max(...heads.map(r=>r.length));const cols=Array.from({length:width},(_,j)=>{const path=[...new Set(heads.map(r=>r[j]).filter(Boolean))].map(txt).filter(Boolean);const last=path.at(-1)||'';const semester=path.slice(1,-1).find(x=>/^[12]$/.test(x));return {indice:j,encabezados:path,asignatura:path.length>=2?path[0]:null,semestre:semester?Number(semester):null,tipo:norm(last)==='p'?'promedio_periodo':norm(last)==='f'?'final_asignatura':/^nt\s*\d+/i.test(last)?'parcial':/examen/.test(norm(last))?'examen':'otro',etiqueta:last};});
 const name=cols.findIndex(c=>c.encabezados.some(x=>/apellidos y nombres|nombres y apellidos/.test(norm(x)))),ord=cols.findIndex(c=>c.encabezados.some(x=>/^ord\.?$|^n[°º]$|^numero$/.test(norm(x))));if(name<0||ord<0||width<3)throw Error('Matriz sin columnas de identificación o notas.');
 const students=[],seen=new Set();for(const row of rows.slice(h)){const cells=[...row.cells];if(!cells.length)continue;const n=txt(cells[ord]);if(!/^\d+$/.test(n))continue;if(cells.some(c=>c.colSpan!==1||c.rowSpan!==1)||cells.length!==width)throw Error(`Fila ${n} incompleta: ${cells.length}/${width} columnas. No se exporta como completa.`);
 const nombre=txt(cells[name]);if(!nombre||seen.has(n))throw Error('Fila sin nombre o número duplicado.');seen.add(n);
 const values=cols.filter(c=>c.indice!==name&&c.indice!==ord&&!/^(run|rut)( alumno)?$/.test(norm(c.etiqueta))).map(c=>{const original=txt(cells[c.indice]);return {columna:c.indice,original,nota:gradeValue(original)};});students.push({orden:Number(n),nombre,calificaciones:values});}
 if(!students.length)throw Error('No se reconocieron estudiantes.');const indices=students.map(s=>s.orden);if(indices.some((v,i)=>v!==i+1))throw Error('Números de lista no consecutivos: posible paginación o matriz parcial.');
 const declared=Number(t.getAttribute('aria-colcount')||0);if(declared>width)throw Error('Hay columnas virtualizadas no montadas en el DOM.');const rowcount=Number(t.getAttribute('aria-rowcount')||0);if(rowcount>rows.length)throw Error('Hay filas virtualizadas no montadas en el DOM.');
 const safeCols=cols.filter(c=>c.indice!==name&&c.indice!==ord&&!/^(run|rut)( alumno)?$/.test(norm(c.etiqueta)));return {columnas:safeCols,estudiantes:students,diagnostico:{columnas_dom:width,filas_estudiantes:students.length,encabezados:h,asignaturas:[...new Set(safeCols.map(c=>c.asignatura).filter(Boolean))].length,parciales:safeCols.filter(c=>c.tipo==='parcial').length,promedios:safeCols.filter(c=>c.tipo==='promedio_periodo').length,finales:safeCols.filter(c=>c.tipo==='final_asignatura').length}};}
function scrollParents(t){const out=[];for(let e=t.parentElement;e;e=e.parentElement)if(e.scrollWidth>e.clientWidth+30||e.scrollHeight>e.clientHeight+30)out.push(e);return out.slice(0,5);}
async function readFull(t){const base=readMatrix(t),sig=JSON.stringify(base);for(const el of scrollParents(t)){const x=el.scrollLeft,y=el.scrollTop;try{if(el.scrollWidth>el.clientWidth+30){el.scrollLeft=el.scrollWidth;await sleep(450);if(JSON.stringify(readMatrix(matrix()))!==sig)throw Error('La matriz cambia al desplazar horizontalmente. Necesitamos el exportador Excel para asegurar todas las columnas.');}if(el.scrollHeight>el.clientHeight+30&&el!==el.ownerDocument.documentElement&&el!==el.ownerDocument.body){el.scrollTop=el.scrollHeight;await sleep(450);if(JSON.stringify(readMatrix(matrix()))!==sig)throw Error('La matriz cambia al desplazar verticalmente: posible virtualización.');}}finally{el.scrollLeft=x;el.scrollTop=y;}}
 const next=all('button,a').find(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&!e.closest('[class*=disabled]')&&/^(siguiente|next)$/.test(norm(txt(e)||e.getAttribute('aria-label')))&&e.closest('[class*=pagin],nav'));if(next)throw Error('Hay paginación activa; no se certifica la nómina completa.');return base;}
function year(){return document.querySelector('#fAnoEscolar')?.value||all('#fAnoEscolar')[0]?.value||meta().year||null;}
function current(){const byNative=catalog.filter(nativeMatches);if(byNative.length===1)return byNative[0];const m=meta();return catalog.find(c=>`${c.code}-${c.grade}-${c.letter}`===m.curso_id_detectado)||null;}
function log(s){stage=s;reportStatus(s);}
// A course without configured periods is not a successfully read grade matrix.
function explicitNoPeriods(){
 return all('span,div,p,small,td,label').some(e=>!isZone(e.ownerDocument)&&visible(e)&&norm(txt(e))==='no hay periodos definidos');
}
function periodState(c){
 const e=field('Periodo');
 if(e&&(!e.disabled)&&options(e).some(o=>/^todos$|^todas$/.test(norm(txt(o)))))return 'ready';
 if(c.code==='10'&&nativeMatches(c)&&!nativeField('Periodo')&&explicitNoPeriods()&&nativeField('Nivel de Detalle')&&btn('Actualizar Matriz'))return 'no_periods';
 return null;
}
async function awaitPeriodState(c){
 let absentSince=null;
 return await wait(()=>{
  const state=periodState(c);
  if(state==='ready')return state;
  if(state!=='no_periods'){absentSince=null;return null;}
  if(absentSince===null)absentSince=Date.now();
  return Date.now()-absentSince>=3500?'no_periods':null;
 },'períodos de '+c.label+' (si no hay períodos fuera de Parvularia, revisar manualmente)',30000);
}
// A fresh zona.phtml response is independent evidence when the rendered report
// does not expose its header. Never certify an old visible table from filters alone.
let proof=null, verification={metodo:null, respuestaNueva:false, fuenteCoincide:false, filtrosCorrectos:false, motivo:''};
function keyOf(c){return `${c.code}-${c.grade}-${c.letter}`;}
function filterOK(c,y){return String(year())===String(y)&&nativeMatches(c)&&/^todas$|^todos$/.test(norm(selected(field('Asignatura'))))&&/^todas$|^todos$/.test(norm(selected(field('Periodo'))))&&norm(selected(field('Nivel de Detalle')))==='notas parciales';}
function metaConflict(m,c,y){return !!(m.conflictos?.length||m.curso_id_detectado&&m.curso_id_detectado!==keyOf(c)||m.year&&String(m.year)!==String(y)||m.period&&m.period!=='Periodo: Todos');}
function strictMeta(m,c,y){return !metaConflict(m,c,y)&&m.curso_id_detectado===keyOf(c)&&String(m.year)===String(y)&&m.period==='Periodo: Todos';}
function verificationMethod(m,c,y,mainNew,matching){if(metaConflict(m,c,y))return null;return strictMeta(m,c,y)&&(mainNew||matching)?'encabezado':matching?'respuesta_zona_verificada':null;}
function signature(t){return JSON.stringify([...t.rows].map(r=>[...r.cells].map(x=>[x.rowSpan,x.colSpan,txt(x)])));}
function zoneMatrices(){return roots().filter(r=>r.nodeType===9&&isZone(r)).flatMap(d=>[...d.querySelectorAll('table')].filter(t=>[...t.rows].slice(0,8).some(r=>[...r.cells].some(c=>/apellidos y nombres|nombres y apellidos/.test(norm(txt(c)))))).map(t=>({doc:d,table:t,sig:signature(t)})));}
function confirmed(c,y,t=matrix()){
 if(!t||!filterOK(c,y))return false;const m=meta(t);if(metaConflict(m,c,y))return false;
 if(strictMeta(m,c,y))return true;
 return !!proof&&proof.key===keyOf(c)&&proof.year===String(y)&&proof.sig===signature(t);
}
async function capture(c,y,refresh=true){
 proof=null;verification={metodo:null,respuestaNueva:false,fuenteCoincide:false,filtrosCorrectos:false,motivo:''};
 // Always request a fresh report, including the single-course test.
 log('Seleccionando '+c.label);await chooseCourse(c);
 await choose('Asignatura',s=>/^todas$|^todos$/.test(norm(s)));log('Comprobando períodos de '+c.label);
 if(await awaitPeriodState(c)==='no_periods'){const error=new Error('NAPSIS indica: No hay períodos definidos. No se certifica ausencia de notas.');error.code='NO_PERIODS';throw error;}
 await choose('Periodo',s=>/^todos$|^todas$/.test(norm(s)));await choose('Nivel de Detalle',s=>norm(s)==='notas parciales');
 const update=await wait(()=>btn('Actualizar Matriz'),'Actualizar Matriz');
 if(!filterOK(c,y))throw Error('Los filtros no corresponden al curso, año y período solicitados.');
 const pre=matrix(),preSig=pre?signature(pre):null, prior=zoneMatrices();
 let last='',since=0;
 log('Actualizando matriz de '+c.label);update.click();
 const t=await wait(()=>{
  const now=matrix();verification.filtrosCorrectos=filterOK(c,y);
  if(!now||!verification.filtrosCorrectos){since=0;verification.motivo='Esperando matriz y filtros correctos';return null;}
  const m=meta(now),sig=signature(now);
  if(metaConflict(m,c,y)){since=0;verification.motivo='Encabezado incompatible';return null;}
  // New iframe document, table replacement, or changed data after the click.
  const sources=zoneMatrices();
  const fresh=sources.filter(z=>!prior.some(p=>p.doc===z.doc&&p.table===z.table&&p.sig===z.sig));
  const matching=fresh.filter(z=>z.sig===sig&&!metaConflict(reportMeta(z.table,true),c,y));
  const mainNew=now!==pre||sig!==preSig;
  verification.respuestaNueva=mainNew||fresh.length>0;
  verification.fuenteCoincide=matching.length>0;verification.fuentesZona=sources.length;verification.fuentesNuevas=fresh.length;
  const method=verificationMethod(m,c,y,mainNew,matching.length>0);
  if(!method){since=0;verification.motivo='Sin encabezado completo ni respuesta nueva de zona coincidente';return null;}
  const stamp=method+'|'+sig;
  if(stamp!==last||!since){last=stamp;since=Date.now();return null;}
  if(Date.now()-since<1500)return null;
  proof={key:keyOf(c),year:String(y),sig,method};verification.metodo=method;verification.motivo='Matriz estable y verificada';return now;
 },'matriz nueva confirmada de '+c.label+' (revisar confirmacionMatriz en diagnóstico)',90000);
 const data=await readFull(t);if(!confirmed(c,y)||signature(matrix())!==proof.sig)throw Error('El curso o la matriz cambió durante la lectura.');
 return {curso_id:`${y}-${c.code}-${c.grade}-${c.letter}`,curso:c.label,capturado:new Date().toISOString(),...data,confirmacion:{metodo:proof.method}};
}

return {capture,catalog,year,current};
}
function annotationReader(){
const VERSION='1.4.0';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const visible=e=>e&&e.getClientRects().length&&e.ownerDocument.defaultView.getComputedStyle(e).visibility!=='hidden';
const docs=()=>{const out=[];function visit(d){if(!d||out.includes(d))return;out.push(d);for(const f of d.querySelectorAll('iframe,frame'))try{visit(f.contentDocument)}catch{}}visit(document);return out};
const opts=e=>Array.from(e?.options||[]).filter(o=>!o.disabled&&!/^(todos|todas|no seleccionado.*|seleccione(?: .*)?|tipo de ensenanza|sin datos.*|grado|curso|nivel|letra)$/.test(norm(o?.textContent))&&String(o?.value).trim()!==''&&o.value!=='0');
const code=(o,c)=>String(o?.value)===c||new RegExp('^'+c+'\\s*:').test(norm(o?.textContent));
function fields(){
 let partial=null;
 for(const d of docs()){
  const ss=Array.from(d.querySelectorAll('select')).filter(e=>!e.closest('#nay-anot,#nay-anot-shell,#nay-anot-extractor')&&e.id!=='fAnoEscolar'&&e.name!=='fAnoEscolar'&&visible(e));
  const t=ss.find(e=>e.id==='fTipoEns'||e.name==='fTipoEns')||ss.find(e=>['10','110','310','410','510'].filter(c=>opts(e).some(o=>code(o,c))).length>=2)||ss.find(e=>/tipo.?ensenanza|tipo.?enseñanza/i.test(e.id+' '+e.name)&&['10','110','310','410','510'].some(c=>opts(e).some(o=>code(o,c))));if(!t)continue;
  const rest=ss.slice(ss.indexOf(t)+1);
  const isGrade=e=>e.size<=1&&(/grado/i.test(e.id+' '+e.name)||Array.from(e.options).some(o=>norm(o.textContent)==='grado'||Array.from({length:8},(_,i)=>i+1).some(n=>grade(o,n))));
  const isCourse=e=>e.size<=1&&(/curso/i.test(e.id+' '+e.name)||Array.from(e.options).some(o=>norm(o.textContent)==='curso'||/^[ab]$/.test(norm(o.textContent))));
  const g=rest.find(e=>e.size<=1&&/grado|nivel/i.test(e.id+' '+e.name))||rest.find(isGrade);
  const after=g?rest.slice(rest.indexOf(g)+1):[];
  const c=after.find(e=>e.size<=1&&/curso/i.test(e.id+' '+e.name))||after.find(isCourse);
  if(g&&c)return {d,t,g,c};
  partial=partial||{d,t,g,c};
 }return partial;
}
const wait=async(fn,ms=12000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await sleep(150)}return null};
const grade=(o,n)=>{if(!o)return false;const t=norm(o.textContent);if(/^pre\s*kinder$/.test(t))return n===4;if(t==='kinder')return n===5;const m=t.match(/^([1-8])(?:[°º.]|\s|$)/);if(m)return Number(m[1])===n;const names=['primer ano','segundo ano','tercer ano','cuarto ano','quinto ano','sexto ano','septimo ano','octavo ano'];if(names.includes(t))return t===names[n-1];return String(o.value)===String(n);};
const letter=(o,l)=>!!o&&(norm(o.textContent)===norm(l)||norm(o.value)===norm(l));
function buttonIn(root,name){return Array.from(root.querySelectorAll('button,input[type=button],input[type=submit],a')).find(e=>!e.closest('#nay-anot,#nay-anot-shell,#nay-anot-extractor')&&norm(e.value||e.textContent)===norm(name));}
function annotationFields(){
 const d=fields()?.d;if(!d)return null;const add=buttonIn(d,'Agregar alumno');if(!add)return null;
 let root=add.parentElement;while(root&&root!==d.body){if(root.querySelector('textarea')&&buttonIn(root,'Guardar')&&buttonIn(root,'Quitar alumno'))break;root=root.parentElement;}
 if(!root||!root.querySelector('textarea'))return null;
 const ss=Array.from(root.querySelectorAll('select')).filter(e=>!e.closest('#nay-anot,#nay-anot-shell,#nay-anot-extractor')&&![fields()?.t,fields()?.g,fields()?.c].includes(e));
 const src=ss.find(e=>Array.from(e.options).some(o=>/^\s*\d+\)\s*\S/.test(o.textContent)))||ss.find(e=>e.size>3&&e.options.length>0);
 const dst=ss.find(e=>e!==src&&e.size>3);if(!src||!dst)return null;
 const annot=ss.slice(0,ss.indexOf(src)).find(e=>e.options.length>0);
 const type=ss.find(e=>Array.from(e.options).some(o=>/elegir tipo anotacion|observacion positiva|observacion negativa/.test(norm(o.textContent))));
 const inputs=Array.from(root.querySelectorAll('input:not([type=hidden])')).filter(e=>['text','date',''].includes(e.type)&&!e.closest('#nay-anot,#nay-anot-shell,#nay-anot-extractor'));
 const date=inputs.find(e=>/fecha|date/i.test(e.id+' '+e.name+' '+e.className)||e.type==='date')||inputs[inputs.length-1];
 const context=inputs.find(e=>e!==date&&/context/i.test(e.id+' '+e.name))|| (inputs.filter(e=>e!==date).length===1?inputs.find(e=>e!==date):null);
 return {root,src,dst,annot,type,date,context,text:root.querySelector('textarea'),add,save:buttonIn(root,'Guardar'),remove:buttonIn(root,'Quitar todos')};
}

const histName=s=>norm(s).replace(/^\s*\d+\s*[).:-]?\s*/,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
const dateRe=/\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{2}-\d{2})\b/g;
function isoDate(s){let parts=s.split(/[/-]/).map(Number), y,m,d;if(parts[0]>999)[y,m,d]=parts;else [d,m,y]=parts;const dt=new Date(Date.UTC(y,m-1,d));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:null;}
// El historial agrupa las filas de fecha debajo de un encabezado de alumno.
// La fecha del registro se lee exclusivamente desde una celda de fecha.
function safeText(el, direct=false){const c=el.cloneNode(true);c.querySelectorAll('script,style,button,input,select,textarea,img'+(direct?',table':'')).forEach(x=>x.remove());c.querySelectorAll('a').forEach(a=>{if(!a.textContent.trim())a.remove();});return c.textContent.trim().replace(/\s+/g,' ');}
const exactDate=/^(?:\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{2}-\d{2})$/;
function kindFromDescription(cells){const colors=new Set();for(const cell of cells){for(const el of [cell,...cell.querySelectorAll('font,span,[color],[style],b,strong')]){if(el.closest('a,button')||!safeText(el))continue;const m=el.ownerDocument.defaultView.getComputedStyle(el).color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);if(!m)continue;const [r,g,b]=m.slice(1).map(Number);if(r>g+45&&r>b+45)colors.add('negativa');if(b>r+45&&b>g+25)colors.add('positiva');}}return colors.size===1?[...colors][0]:'sin clasificar';}
function historyRoots(f){const tables=[...f.src.ownerDocument.querySelectorAll('table')].filter(t=>!t.closest('#nay-anot,#nay-anot-shell,#nay-anot-extractor')&&!t.contains(f.src)&&Boolean(f.src.compareDocumentPosition(t)&4));const candidates=tables.filter(t=>[...t.rows].some(r=>{const h=[...r.cells].map(c=>norm(safeText(c,true)));return h.includes('alumno')&&h.includes('opciones');}));return candidates.filter(t=>!candidates.some(x=>x!==t&&t.contains(x)));}
function parseHistory(roots,roster){
 const byName=new Map();for(const s of roster){const k=histName(s.nombre);byName.set(k,byName.has(k)?null:s);}
 let unresolved=0,datedRows=0,entries=0,unknownHeaders=0;const shapes=[],types={positiva:0,negativa:0,'sin clasificar':0},reasons={sin_alumno:0,fecha:0,descripcion:0};
 function reject(reason){unresolved++;reasons[reason]++;}
 for(const t of roots){let owner=null;const visited=new Set();shapes.push({filas:t.rows.length,columnas:[...new Set([...t.rows].map(r=>r.cells.length))]});
  function scan(table){if(visited.has(table))return;visited.add(table);for(const row of table.rows){const cells=[...row.cells], texts=cells.map(c=>safeText(c,true));const dateIndexes=texts.map((v,i)=>exactDate.test(v)?i:-1).filter(i=>i>=0);
   const nested=cells.flatMap(c=>[...c.querySelectorAll('table')].filter(x=>x.parentElement.closest('table')===table));
   if(dateIndexes.length){datedRows++;if(!owner){reject('sin_alumno');continue;}if(dateIndexes.length!==1||!isoDate(texts[dateIndexes[0]])){reject('fecha');continue;}
    const i=dateIndexes[0];const following=cells.slice(i+1).map(c=>({c,txt:safeText(c)})).filter(x=>x.txt&&!/^(ver|editar|eliminar|opciones|detalle|imprimir)$/i.test(x.txt));
    // Preserve both original fields; the description is the final substantive column.
    if(!following.length){reject('descripcion');continue;}
    const desc=following[following.length-1],context=following.slice(0,-1).map(x=>x.txt).join(' | '),tipo=kindFromDescription([desc.c]);
    const original=context?context+' | '+desc.txt:desc.txt;
    owner.anotaciones.push({fecha:isoDate(texts[i]),tipo,texto_original:original});entries++;types[tipo]++;continue;
   }
   // Student headers can be split into number/name cells, or use a colspan.
   const hits=[...new Set(texts.map(v=>byName.get(histName(v))).filter(Boolean))];
   const combined=texts.filter(Boolean).join(' '),combinedHit=byName.get(histName(combined));if(combinedHit&&!hits.includes(combinedHit))hits.push(combinedHit);
   const numbered=texts.some(v=>/^\d+\s*[).:-]?\s*$/.test(v))||/^\d+\s*[).:-]?\s+[\p{L}]/u.test(combined)||/^\d+[).:-]\s*[\p{L}]/u.test(combined);
   const nameLike=v=>/^[\p{L}][\p{L}\s,.'’-]+$/u.test(v)&&v.trim().split(/\s+/).length>=2;
   const marked=cells.some((c,i)=>nameLike(texts[i])&&(c.matches('th')||c.querySelector('b,strong')||Number(c.colSpan)>1)&&texts[i].includes(','));
   const isHeader=hits.length>0||(numbered&&texts.some(v=>nameLike(v)||nameLike(v.replace(/^\d+\s*[).:-]?\s*/,''))))||marked;
   if(isHeader){owner=null;if(hits.length===1){owner=hits[0];owner.identificado=true;}else unknownHeaders++;}
   // Recurse in visual order, without re-reading rows from parent tables.
   for(const sub of nested)scan(sub);
   if(!nested.length&&!isHeader&&texts.some(v=>(v.match(dateRe)||[]).length)){datedRows++;reject(owner?'fecha':'sin_alumno');}
  }}scan(t);
 }
 return {tablas:roots.length,estructuras:shapes,estudiantes:roster.length,identificados:roster.filter(s=>s.identificado).length,filas_con_fecha:datedRows,anotaciones:entries,sin_atribucion_o_fecha_ambigua:unresolved,encabezados_no_reconocidos:unknownHeaders,por_tipo:types,motivos_ambiguos:reasons};
}
function readCourse(){const nav=fields(), f=annotationFields();if(!nav?.t||!nav.g||!nav.c||!f)throw Error('Selecciona un curso y espera que aparezca la nómina y el historial original.');if([nav.t,nav.g,nav.c].some(e=>!opts(e).includes(e.selectedOptions[0])))throw Error('Selecciona tipo, grado y curso específicos.');
 const d=f.src.ownerDocument, current=[nav.t,nav.g,nav.c].map(e=>({valor:e.value,texto:e.selectedOptions[0].textContent.trim()}));
 const roster=[...new Map([...f.src.options,...f.dst.options].filter(o=>o.value&&!['0','-1'].includes(o.value)&&! /^(todos|seleccione|no seleccionado|sin alumnos)/.test(norm(o.textContent))).map(o=>[o.value,{id:String(o.value),nombre:o.textContent.trim().replace(/^\s*\d+\)\s*/,''),anotaciones:[],identificado:false}])).values()];
 if(!roster.length)throw Error('Nómina vacía o no reconocida.');const roots=historyRoots(f),diagnostico=parseHistory(roots,roster);
 return {version:'1.3.0',version_extractor:VERSION,capturado:new Date().toISOString(),anio_napsis:d.querySelector('#fAnoEscolar')?.value||document.querySelector('#fAnoEscolar')?.value||null,curso:current,estudiantes:roster,diagnostico};
}

return {readCourse,fields};
}
let ar=null;function annData(){return (ar||(ar=annotationReader())).readCourse();}
function annotationCourse(data){const [t,g,c]=data.curso||[];const m=String(g?.valor||'').match(/([1-8])$/);const l=String(c?.texto||'').trim().toUpperCase();const y=String(data.anio_napsis||document.querySelector('#fAnoEscolar')?.value||'');const cid=y+'-'+String(t?.valor||'')+'-'+(m?.[1]||'')+'-'+l;return validCourse(cid)?cid:null;}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16)+':'+s.length;}
function annSig(data){return hash(JSON.stringify(data.estudiantes.map(s=>[s.id,s.anotaciones]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))));}
function goodAnn(d){const x=d.diagnostico||{};return x.tablas>0&&x.identificados>0&&x.sin_atribucion_o_fecha_ambigua===0&&x.encabezados_no_reconocidos===0&&x.filas_con_fecha===x.anotaciones;}
function queueSignal(d){
 if(!enabled()||!allowed()||!d||!validCourse(d.course)||d.course.slice(0,4)!==String(document.querySelector('#fAnoEscolar')?.value||''))return;
 if(d.module==='notas'&&isNotes()&&['evaluacion_confirmada','inicio_guardado','verificar_guardado'].includes(d.kind)){
  const k=keyOf('notas',d.course);update(k,x=>({module:'notas',course:d.course,stamp:crypto.randomUUID(),status:d.kind==='inicio_guardado'?'esperando_guardado':'pendiente',kind:d.kind!=='evaluacion_confirmada'||x?.kind==='verificar_guardado'?'verificar_guardado':'evaluacion_confirmada',message:d.kind==='inicio_guardado'?'Ingreso en NAPSIS en curso; no se actualizará todavía.':'Pendiente de leer una matriz nueva de NAPSIS.',updated:new Date().toISOString()}));
  // Do not open a report in the middle of editing; the report worker can remain open separately.
  showStatus();
 }else if(d.module==='anotaciones'&&isAnn()&&['alta_solicitada','eliminacion_solicitada'].includes(d.kind)){
  let before=null;try{const x=annData();if(annotationCourse(x)===d.course&&goodAnn(x))before=annSig(x);}catch(_){}
  const k=keyOf('anotaciones',d.course);update(k,x=>({module:'anotaciones',course:d.course,stamp:crypto.randomUUID(),status:d.kind==='eliminacion_solicitada'||x?.status==='revision_eliminacion'?'revision_eliminacion':'pendiente',kind:d.kind,baseline:x?.status==='pendiente'&&x.baseline?x.baseline:before,message:d.kind==='eliminacion_solicitada'?'Eliminación pendiente de conciliación manual; no se borran registros en Core.':'Esperando historial original actualizado.',updated:new Date().toISOString()}));showStatus();
 }
}
function ownsFrame(doc,source){for(const f of doc.querySelectorAll('iframe,frame')){if(f.contentWindow===source)return true;try{if(f.contentDocument&&ownsFrame(f.contentDocument,source))return true;}catch(_){}}return false;}
window.addEventListener('naypsis-sync-signal-v1',e=>{if(e.detail?.type==='naypsis-sync-signal-v1')queueSignal(e.detail);});
window.addEventListener('message',e=>{if(e.origin==='https://ncore.napsis.cl'&&e.data?.type==='naypsis-sync-signal-v1'&&ownsFrame(document,e.source))queueSignal(e.data);});
let box=null, message=null, count=null, locked=false;
function showStatus(){if(!box?.isConnected)return;const rows=Object.values(queue());count.textContent='Pendientes: '+rows.filter(x=>x.status!=='sincronizado').length+' · Actualizados: '+rows.filter(x=>x.status==='sincronizado').length;}
function mount(){if(box?.isConnected||!allowed()||!enabled()||!document.body||!(isNotes()||isAnn()||isReport()))return;
 box=document.createElement('aside');box.id='nay-sync-panel';box.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#fff;border:1px solid #8caac4;border-radius:8px;color:#174b73;padding:9px;max-width:330px;font:12px Arial;box-shadow:0 2px 12px #0002';
 const title=document.createElement('strong');title.textContent='NayPsis Sync · Piloto';box.append(title);count=document.createElement('div');message=document.createElement('div');message.style.cssText='padding:5px 0;white-space:pre-wrap;overflow-wrap:anywhere';box.append(count,message);
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='display:block;margin:4px 0;padding:5px;color:#174b73;background:#edf3fa;border:1px solid #b9cbd9;border-radius:4px';b.onclick=fn;box.append(b);};
 if(isNotes())button('Abrir informe de sincronización',()=>window.open(REPORT+'#naypsis-sync','naypsis-sync-notas'));
 if(isReport()){button('Procesar pendientes de notas',()=>runNotes(true));button('Actualizar curso visible (tras guardar en NAPSIS)',()=>manualNotes());}
 if(isAnn())button('Releer anotaciones del curso actual',()=>manualAnn());
 button('Minimizar / expandir',()=>{message.hidden=!message.hidden;count.hidden=message.hidden;});document.body.append(box);showStatus();
 message.textContent=isReport()?'Informe listo. Procesará los cursos pendientes; no escribe en NAPSIS.':isNotes()?'Después de guardar, revisa el informe oficial.':'Detecta nuevas anotaciones mediante el historial original.';
}
function reportStatus(s){if(message?.isConnected)message.textContent=s;}
function isCurrent(k,stamp){return queue()[k]?.stamp===stamp&&enabled()&&allowed();}
let gr=null;
async function uploadGrade(k,x,c){
 if(!isCurrent(k,x.stamp))throw Error('La tarea o sesión cambió.');
 const y=x.course.slice(0,4),r=gr||(gr=gradeReader(reportStatus));
 if(String(r.year())!==y)throw Error('Año NAPSIS distinto de la tarea.');
 const data=await r.capture(c,y,true);
 if(!isCurrent(k,x.stamp)||data.curso_id!==x.course)throw Error('La tarea cambió durante la lectura.');
 const payload={anio:y,curso_id:x.course,capturado:data.capturado,columnas:data.columnas,estudiantes:data.estudiantes,conciliar_nombre:true};
 reportStatus('Comprobando nómina de '+x.course+'…');const prev=await post({...payload,action:'sync_notas_prever'});
 if(!prev.vinculados)throw Error('Ningún estudiante vinculado.');
 if(!isCurrent(k,x.stamp))throw Error('Hay una tarea más reciente.');
 reportStatus('Actualizando Core · '+x.course+'…');const out=await post({...payload,action:'sync_notas_importar',huella_previa:prev.huella_previa});
 const partial=out.sin_nombre+out.ambiguos+out.antiguos;
 const state=partial?'revision':x.kind==='verificar_guardado'?'verificar_guardado':'sincronizado';
 setStatus(k,x.stamp,state,`${out.guardados} guardados · ${out.iguales} iguales · ${partial} por revisar.`+(state==='verificar_guardado'?' Captura oficial actualizada; confirma el guardado de las notas en NAPSIS y usa Actualizar curso visible.':''));
 reportStatus(queue()[k]?.message||'Actualización recibida.');
}
async function runNotes(force=false){if(locked||!isReport()||!enabled()||!allowed())return;locked=true;try{const r=gr||(gr=gradeReader(reportStatus));for(const [k,x] of Object.entries(queue())){
 if(x.module!=='notas'||!(x.status==='pendiente'||force&&x.status==='error'))continue;
 const c=r.catalog.find(c=>x.course===x.course.slice(0,4)+'-'+c.code+'-'+c.grade+'-'+c.letter);if(!c)continue;
 try{await uploadGrade(k,x,c);}catch(e){setStatus(k,x.stamp,'error',e.message);reportStatus('Pendiente: '+e.message);}
 }}finally{locked=false;showStatus();}}
async function manualNotes(){if(locked||!allowed()||!enabled())return;const r=gr||(gr=gradeReader(reportStatus)),c=r.current(),y=r.year();if(!c||!/^\d{4}$/.test(y||'')){reportStatus('Selecciona primero un curso.');return;}if(!confirm('¿Confirmas que terminaste de guardar en NAPSIS? Se volverá a leer el informe oficial y se actualizará Core.'))return;const course=y+'-'+c.code+'-'+c.grade+'-'+c.letter,k=keyOf('notas',course);update(k,()=>({module:'notas',course,stamp:crypto.randomUUID(),status:'pendiente',kind:'confirmacion_manual',message:'Pendiente',updated:new Date().toISOString()}));await runNotes();}
let annSeen='',annSince=0;
async function syncAnn(manual=false){if(locked||!isAnn()||!enabled()||!allowed())return;let d;try{d=annData();}catch(_){return;}const course=annotationCourse(d);if(!course||!goodAnn(d)){if(manual)reportStatus('Historial incompleto o curso no confirmado. No se subió nada.');return;}
 const k=keyOf('anotaciones',course),sig=annSig(d);let x=queue()[k];
 if(manual){if(!confirm('¿Releer el historial original y añadir a Core las anotaciones nuevas? No elimina ni modifica registros anteriores.'))return;if(x?.status==='revision_eliminacion'){reportStatus('Hay una eliminación pendiente. No se puede conciliar automáticamente con seguridad.');return;}x=update(k,()=>({module:'anotaciones',course,stamp:crypto.randomUUID(),status:'pendiente',kind:'manual',baseline:null,message:'Relectura manual',updated:new Date().toISOString()}));}
 if(!x||x.status!=='pendiente'||x.kind==='eliminacion_solicitada')return;
 if(!manual&&(!x.baseline||x.baseline===sig))return;
 const stamp=x.stamp+'|'+sig;if(!manual){if(stamp!==annSeen){annSeen=stamp;annSince=Date.now();return;}if(Date.now()-annSince<3500)return;}
 locked=true;try{if(!isCurrent(k,x.stamp))throw Error('La tarea cambió.');const out=await post({action:'sync_anotaciones_importar',anio:course.slice(0,4),curso_id:course,estudiantes:d.estudiantes,conciliar_nombre:true});const partial=out.anotaciones_sin_coincidencia+out.invalidas;setStatus(k,x.stamp,partial||(!manual&&!out.guardadas)?'revision':'sincronizado',`${out.guardadas} nuevas · ${out.existentes} existentes · ${partial} sin vínculo/inválidas. Historial releído.`+(!manual&&!out.guardadas?' No se confirmó un alta nueva.':''));reportStatus(queue()[k]?.message||'Historial actualizado.');}catch(e){setStatus(k,x.stamp,'error',e.message);reportStatus('Pendiente: '+e.message);}finally{locked=false;showStatus();}}
// No persistent pupil data in browser storage; queues carry course identifiers and statuses only.
setInterval(()=>{if(!enabled()||!allowed()){box?.remove();box=null;return;}mount();showStatus();if(isReport()&&location.hash==='#naypsis-sync')runNotes();if(isAnn())syncAnn();},3000);
})();
