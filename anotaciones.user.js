// ==UserScript==
// @name         Anotaciones NayPsis Usuarios Universal
// @namespace    naypsis.anotaciones.universal
// @version      1.3.0
// @description  Selector de cursos para Anotaciones NAPSIS
// @match        https://snd.napsis.cl/*
// @match        https://ncore.napsis.cl/*
// @grant        GM_xmlhttpRequest
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      accounts.google.com
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/picturenay/Naypsis/main/anotaciones.meta.js
// @downloadURL  https://raw.githubusercontent.com/picturenay/Naypsis/main/anotaciones.user.js
// ==/UserScript==
(()=>{'use strict';
const route=/\/fesantamaria\/librov\/anot_r\/index\.phtml/i;
if(!route.test(location.pathname)&&!(location.hostname==='ncore.napsis.cl'&&/\/libro\/anot/i.test(location.pathname)))return;
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const endpoint='https://script.google.com/macros/s/AKfycbyKDkAo_MNXDntgBQPZIhAzXupGU66Yv4KCgcDWFC56fuDciabeDM-tPFjykan7_kSDew/exec';
  function fetchCore(){return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'GET',url:endpoint+'?action=catalogo',timeout:25000,anonymous:false,onload(r){try{const x=JSON.parse(r.responseText);if(r.status!==200||!x.ok||!x.tables)throw Error(x.error||'HTTP '+r.status);resolve(x.tables);}catch(e){reject(Error('Core remoto: respuesta inválida o acceso Google no autorizado ('+e.message+').'));}},onerror:()=>reject(Error('No se pudo conectar a Core remoto.')),ontimeout:()=>reject(Error('Core remoto no respondió.'))}));}
  function catalogFromCore(t){
    for(const k of ['CONFIG','PROFESORES','CURSOS','ASIGNACIONES'])if(!Array.isArray(t[k]))throw Error('Falta tabla '+k);
    const year=String(t.CONFIG.find(r=>r.clave==='anio')?.valor||'');if(!/^\d{4}$/.test(year))throw Error('Año escolar de Core inválido');
    const schoolYear=document.querySelector('#fAnoEscolar')?.value;if(/^\d{4}$/.test(schoolYear||'')&&schoolYear!==year)throw Error('El año de NAPSIS no coincide con Core ('+year+').');
    const cs=new Map(t.CURSOS.filter(r=>String(r.anio)===year).map(r=>[String(r.curso_id),r]));
    const ps=new Map();for(const r of t.PROFESORES.filter(r=>String(r.anio)===year)){if(!r.profesor_id||!r.nombre)throw Error('Profesor sin identificador o nombre');if(ps.has(String(r.profesor_id)))throw Error('Identificador de profesor duplicado');ps.set(String(r.profesor_id),[String(r.nombre),String(r.estado),[]]);}
    if(!ps.size)throw Error('No hay profesores para '+year);
    for(const r of t.ASIGNACIONES){const p=ps.get(String(r.profesor_id)),c=cs.get(String(r.curso_id));if(!p||!c||p[1]!=='OK'||String(r.estado)!=='OK')continue;const code=String(c.codigo),n=Number(c.grado),l=String(c.letra).trim().toUpperCase(),sub=String(r.asignatura||'').trim(),role=String(r.rol||'?');if(!sub||!Number.isInteger(n)||!['P','S','?'].includes(role))throw Error('Asignación inválida');p[2].push([code,n,l,sub,role]);}
    const rows=[...ps.values()];if(new Set(rows.map(r=>norm(r[0]))).size!==rows.length)throw Error('Nombres docentes ambiguos en Core');return {year,rows};
  }
const profiles=Object.create(null), courses=[];
let coreYear='',coreMismatch=false;
const courseKey=c=>[c.code,c.n,c.letter].join('|');
const allowed=(p,c)=>!!profiles[p]?.keys.has(courseKey(c));
function installCatalog(t){
 const data=catalogFromCore(t);coreYear=data.year;
 const seen=new Set();
 for(const r of t.CURSOS.filter(r=>String(r.anio)===coreYear)){
  const code=String(r.codigo),n=Number(r.grado),letter=String(r.letra).trim().toUpperCase();
  if(!['10','110','310','410','510'].includes(code)||!Number.isInteger(n)||!['A','B'].includes(letter))continue;
  const basic=code==='110',level=code==='10'?'Parvularia':basic?'Básico':'Medio';
  const label=code==='10'?`${n===4?'Prekínder':n===5?'Kínder':n+'° Parvularia'} ${letter}`:`${n}° ${level} ${letter}${code==='410'?' — Administración':code==='510'?' — Mecánica':''}`;
  const c={code,n,letter,basic,level,label};if(!seen.has(courseKey(c))){seen.add(courseKey(c));courses.push(c);}
 }
 courses.sort((a,b)=>Number(a.code)-Number(b.code)||a.n-b.n||a.letter.localeCompare(b.letter));
 for(const [name,state,rows] of data.rows)profiles[name]={state,keys:new Set(rows.map(r=>r.slice(0,3).join('|')))};
}
const visible=e=>e&&e.getClientRects().length&&e.ownerDocument.defaultView.getComputedStyle(e).visibility!=='hidden';
const docs=()=>{const out=[];function visit(d){if(!d||out.includes(d))return;out.push(d);for(const f of d.querySelectorAll('iframe,frame'))try{visit(f.contentDocument)}catch{}}visit(document);return out};
const opts=e=>Array.from(e?.options||[]).filter(o=>!o.disabled&&!/^(seleccione(?: .*)?|tipo de ensenanza|sin datos.*|grado|curso|nivel|letra)$/.test(norm(o?.textContent))&&String(o?.value).trim()!==''&&o.value!=='0');
const code=(o,c)=>String(o?.value)===c||new RegExp('^'+c+'\\s*:').test(norm(o?.textContent));
function fields(){
 for(const d of docs()){
  const ss=Array.from(d.querySelectorAll('select')).filter(e=>!e.closest('#nay-anot')&&e.id!=='fAnoEscolar'&&e.name!=='fAnoEscolar'&&visible(e));
  const t=ss.find(e=>['110','310','410','510'].filter(c=>opts(e).some(o=>code(o,c))).length>=2);if(!t)continue;
  const rest=ss.slice(ss.indexOf(t)+1);
  const isGrade=e=>e.size<=1&&Array.from(e.options).some(o=>norm(o.textContent)==='grado'||/^[1-8]$/.test(norm(o.textContent))||/^(pre\s*kinder|kinder)$/.test(norm(o.textContent)));
  const isCourse=e=>e.size<=1&&Array.from(e.options).some(o=>norm(o.textContent)==='curso'||/^[ab]$/.test(norm(o.textContent)));
  const g=rest.find(isGrade);
  const after=g?rest.slice(rest.indexOf(g)+1):[];
  const c=after.find(isCourse);
  return {d,t,g,c};
 }return null;
}
const wait=async(fn,ms=12000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await sleep(150)}return null};
const grade=(o,n)=>{if(!o)return false;const t=norm(o.textContent);if(/^pre\s*kinder$/.test(t))return n===4;if(t==='kinder')return n===5;const m=t.match(/^([1-8])(?:[°º.]|\s|$)/);if(m)return Number(m[1])===n;const names=['primer ano','segundo ano','tercer ano','cuarto ano','quinto ano','sexto ano','septimo ano','octavo ano'];if(names.includes(t))return t===names[n-1];return String(o.value)===String(n);};
const letter=(o,l)=>!!o&&(norm(o.textContent)===norm(l)||norm(o.value)===norm(l));
let panel,busy=false,active=null,teacher='';
// Only identify configured profiles from the original NAPSIS header.
function profileFromText(raw){
 const t=norm(raw);if(!t)return '';
 const names=Object.keys(profiles), exact=names.filter(p=>norm(p)===t);if(exact.length===1)return exact[0];
 const words=t.split(/[^a-z]+/).filter(Boolean);if(words.length<2||words.length>8)return '';
 const hits=names.filter(p=>{const parts=norm(p).split(/[^a-z]+/).filter(Boolean);return words.every(w=>parts.includes(w))||parts.every(w=>words.includes(w));});return hits.length===1?hits[0]:'';
}
function detectInDocument(d){
 const direct=profileFromText(d.querySelector('#chatbot_name_user')?.value);if(direct)return direct;
 const candidates=new Set();
 const selectors='#head_v3,#header,header,.navbar,.user-info,.username,.user-name';
 for(const e of d.querySelectorAll(selectors)){
  if(e.closest('#nay-anot')||e.querySelector('#nay-anot'))continue;
  const p=profileFromText(e.textContent);if(p)candidates.add(p);
 }
 if(candidates.size===1)return [...candidates][0];
 // Header name may be a direct text node alongside icons, rather than a leaf element.
 const walker=d.createTreeWalker(d.body||d.documentElement,4);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  const e=n.parentElement;if(!e||e.closest('#nay-anot,script,style,select,textarea,option'))continue;
  const text=norm(n.nodeValue);if(text.length>120)continue;
  const p=profileFromText(text);if(!p||!visible(e))continue;
  // Prefer the top bar, even when the document is scrolled.
  const r=e.getBoundingClientRect(), y=r.top+(d.defaultView.scrollY||0);
  if(y<350||e.closest(selectors))candidates.add(p);
 }
 return candidates.size===1?[...candidates][0]:'';
}
function detectTeacher(){
 try{const p=detectInDocument(window.top.document);if(p)return p;}catch{}
 return detectInDocument(document);
}
const PROFILE_REQUEST='nay-anot-profile-request-v1', PROFILE_REPLY='nay-anot-profile-reply-v1';
if(location.hostname==='snd.napsis.cl'&&route.test(location.pathname)){
 window.addEventListener('message',e=>{
  if(e.origin!=='https://ncore.napsis.cl'||e.data?.type!==PROFILE_REQUEST)return;
  if(!Array.from(document.querySelectorAll('iframe,frame')).some(f=>f.contentWindow===e.source))return;
  e.source.postMessage({type:PROFILE_REPLY,raw:document.querySelector('#chatbot_name_user')?.value||detectInDocument(document),year:document.querySelector('#fAnoEscolar')?.value||''},e.origin);
 });
}
let manualTeacher=false;
function applyDetected(p){
 if(Object.hasOwn(profiles,p))realTeacher=p;
 if(!panel||manualTeacher||teacher||!Object.hasOwn(profiles,p))return;
 teacher=p;panel.querySelector('#na-prof').value=p;render();status('Profesor detectado: '+p+'. Selecciona un curso.');
}
if(window!==window.top&&location.hostname==='ncore.napsis.cl'){
 window.addEventListener('message',e=>{
  if(e.source===window.top&&e.origin==='https://snd.napsis.cl'&&e.data?.type===PROFILE_REPLY){if(/^\d{4}$/.test(String(e.data.year))&&String(e.data.year)!==coreYear){coreMismatch=true;clearPending();if(panel)status('Año NAPSIS distinto de Core. Usa NAPSIS original.');return;}applyDetected(profileFromText(e.data.raw));};
 });
}
async function retryTeacher(){
 for(let i=0;i<20&&!realTeacher;i++){
  applyDetected(detectTeacher());
  if(window!==window.top&&location.hostname==='ncore.napsis.cl')window.top.postMessage({type:PROFILE_REQUEST},'https://snd.napsis.cl');
  if(realTeacher)return;await sleep(500);
 }
}
const KEY='nay-anot-universal-pending-v1', LOG='nay-anot-universal-log-v1';
function read(k,fallback){try{return JSON.parse(sessionStorage.getItem(k))??fallback}catch{return fallback}}
function write(k,v){try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}}
let logs=read(LOG,[]);
function log(s){logs.push(new Date().toLocaleTimeString('es-CL')+' | '+s);logs=logs.slice(-100);write(LOG,logs);const el=panel?.querySelector('#na-log');if(el){el.textContent=logs.join('\n');el.scrollTop=el.scrollHeight;}console.info('[Anotaciones NayPsis]',s);}
function status(s){panel.querySelector('#na-status').textContent=s;log(s);}
function pending(){const v=read(KEY,null);return v&&Date.now()-v.time<180000?v:null;}
function clearPending(){try{sessionStorage.removeItem(KEY)}catch{}}

function signature(e){return e?Array.from(e.options).map(o=>o.value+':'+o.textContent).join('|'):'';}
function diagnostic(){const f=fields();return ['t','g','c'].map(k=>{const e=f?.[k];return k+': '+(e?`${e.id||e.name||'sin id'} | actual: ${e.selectedOptions[0]?.textContent||''} | opciones: ${Array.from(e.options).map(o=>o.textContent+' ['+o.value+']').join(' / ')}`:'no encontrado');}).join('\n');}
async function selectStep(key,predicate,nextKey,nextPredicate,label,force=false){
 for(let attempt=1;attempt<=4;attempt++){
  status('Buscando '+label+' · intento '+attempt+'/4');
  const f=await wait(()=>{const x=fields(),e=x?.[key];return e&&!e.disabled&&opts(e).some(predicate)?x:null},12000);
  if(!f){log('Selector u opción aún no disponible. '+diagnostic());continue;}
  const e=f[key],o=opts(e).find(predicate),w=e.ownerDocument.defaultView;
  const selected=()=>{const x=fields()?.[key];return !!x&&predicate(x.selectedOptions[0]);};
  const nextReady=()=>{const x=fields()?.[nextKey];return !!x&&!x.disabled&&opts(x).some(nextPredicate);};
  const wasSelected=selected(), previous=f[nextKey],before=signature(previous);let changed=false;
  const obs=new w.MutationObserver(records=>{if(records.some(r=>r.target===previous||previous?.contains(r.target)||!previous?.isConnected))changed=true;});
  if(nextKey)obs.observe(e.ownerDocument.body,{childList:true,subtree:true,attributes:true,characterData:true});
  try{
   if(force||!wasSelected||(nextKey&&!nextReady())||attempt>1){
    status('Seleccionando '+label+': '+o.textContent+' ['+o.value+']');
    e.focus();e.selectedIndex=o.index;log('Valor aplicado: '+e.value+'; cambio requerido: '+force);
    if(attempt===2&&w.jQuery)w.jQuery(e).val(o.value).trigger('change');
    else if(attempt===3&&typeof e.onchange==='function')e.onchange.call(e,new w.Event('change',{bubbles:true}));
    else if(attempt===4&&w.jQuery)w.jQuery(e).trigger('change');
    else {e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));}
    e.blur();
   }else log(label+' ya seleccionado correctamente.');
   if(!nextKey){await sleep(1500);if(selected()){log(label+' confirmado.');return;}continue;}
   status(label+' seleccionado. Esperando '+(nextKey==='g'?'Grados':'Cursos')+'…');
   let stable='',since=0,last='';
   const result=await wait(()=>{const n=fields()?.[nextKey],sig=signature(n);if(sig!==last){last=sig;log('Opciones recibidas: '+(sig||'(ninguna)'));}if(!selected()||!nextReady()){stable='';since=0;return null;}if(sig!==stable){stable=sig;since=Date.now();return null;}
    // A ready selector may legitimately retain identical options (e.g. A/B).
    return Date.now()-since>=1500&&(wasSelected||changed||n!==previous||sig!==before||Date.now()-since>=2500)?n:null;},10000);
   if(result){log('Siguiente selector confirmado: '+signature(result));return;}
   log('Sin actualización válida; reintentando. '+diagnostic());
  }finally{obs.disconnect();}
 }
 throw Error('NAPSIS no completó la selección de '+label+'.\n'+diagnostic());
}
function render(){
 const wrap=panel.querySelector('#na-courses'),all=panel.querySelector('#na-all');wrap.replaceChildren();all.replaceChildren();
 function tile(c,small=false){const b=document.createElement('button');b.type='button';b.className='na-course'+(small?' na-small':'');b.textContent=small?c.letter:c.label;b.title=c.label;b.disabled=busy;b.setAttribute('aria-label',c.label);if(active===c)b.classList.add('na-active');b.onclick=()=>open(c);return b;}
 for(const c of courses.filter(c=>teacher&&allowed(teacher,c)))wrap.append(tile(c));
 const others=courses.filter(c=>!teacher||!allowed(teacher,c));
 for(const level of ['Parvularia','Básico','Medio']){
  const group=others.filter(c=>c.level===level);if(!group.length)continue;
  const section=document.createElement('section');section.className='na-level-section';
  const heading=document.createElement('h4');heading.textContent=level==='Parvularia'?'Educación parvularia':level==='Básico'?'Enseñanza básica':'Enseñanza media';section.append(heading);
  const grid=document.createElement('div');grid.className='na-level-grid';
  for(const n of [...new Set(group.map(c=>c.n))]){
   const remaining=group.filter(c=>c.n===n);if(!remaining.length)continue;
   const row=document.createElement('div');row.className='na-level';
   const label=document.createElement('span');label.textContent=level==='Parvularia'?(n===4?'Prekínder':n===5?'Kínder':String(n)):`${n}° ${level}`;row.append(label);
   for(const c of remaining){const b=tile(c,true);if(remaining.length===1)b.style.gridColumn='1/-1';row.append(b);}grid.append(row);
  }
  section.append(grid);all.append(section);
 }
}
function matchesCourse(c){const f=fields();return !!c&&code(f?.t?.selectedOptions[0],c.code)&&grade(f?.g?.selectedOptions[0],c.n)&&letter(f?.c?.selectedOptions[0],c.letter);}
function rosterKey(f){return f?Array.from([...f.src.options,...f.dst.options]).map(o=>o.value+':'+o.textContent.trim()).sort().join('|'):'';}
function attachPanel(){if(panel?.isConnected)return;const f=fields();if(!f?.t)return;const d=f.d;const anchor=f.t.closest('table')||f.t;anchor.parentNode.insertBefore(panel,anchor);log('Panel restaurado tras actualización del HTML.');}
async function open(c,resume=false){
 if(busy||formBusy)return;
 if(coreMismatch){status('Año escolar incompatible con Core.');return;}
 const old=pending(), count=resume?(old?.count||0)+1:0;
 if(count>6){clearPending();status('DETENIDO: demasiadas recargas durante la selección.');return;}
 const original=annotationFields(), previous=resume?(old?.previous||''):(!matchesCourse(c)?rosterKey(original):'');
 panel.querySelector('#na-editor').hidden=true;draftCourse=null;active=null;
 if(!resume){logs=[];write(LOG,logs);}
 write(KEY,{course:c.label,time:resume?(old?.time||Date.now()):Date.now(),count,teacher,previous,finalRetried:resume&&!!old?.finalRetried});
 log((resume?'Reanudando después de recarga: ':'Curso solicitado: ')+c.label);busy=true;render();panel.querySelector('#na-prof').disabled=true;
 try{
  // On reload, the selected course and new roster may already be ready.
  // Never replay the final change merely because the previous roster is stored.
  const ready=()=>{if(!matchesCourse(c))return null;const x=annotationFields(),k=rosterKey(x);return x&&k&&x.annot&&x.type&&x.date&&x.context&&x.save&&(!previous||k!==previous)?x:null;};
  let f=null;
  if(matchesCourse(c)){
   log('Los tres selectores ya coinciden. Verificando nómina antes de emitir eventos.');
   f=await wait(ready,3000);
  }
  if(!f&&!matchesCourse(c)){
   await selectStep('t',o=>code(o,c.code),'g',o=>grade(o,c.n),'Tipo de enseñanza');
   await selectStep('g',o=>grade(o,c.n),'c',o=>letter(o,c.letter),'Grado');
   await selectStep('c',o=>letter(o,c.letter),null,null,'Curso');
  }
  if(!matchesCourse(c))throw Error('La selección final no coincide. '+diagnostic());
  const stableRoster=async(ms)=>{let last='',since=0;return wait(()=>{attachPanel();const x=ready();if(!x){last='';since=0;return null;}const k=rosterKey(x);if(k!==last){last=k;since=Date.now();return null;}return Date.now()-since>=1000?x:null;},ms);};
  status('Esperando formulario y nómina de '+c.label+'…');
  f=await stableRoster(5000);
  if(!f){
   const state=pending();
   if(state?.finalRetried)throw Error('La nómina no se confirmó después del único reintento de Curso. No se repetirán las recargas. '+diagnostic());
   write(KEY,{...state,course:c.label,time:state?.time||Date.now(),count,teacher,previous,finalRetried:true});
   log('Nómina no confirmada; reactivando Curso una sola vez.');
   await selectStep('c',o=>letter(o,c.letter),null,null,'Curso',true);
   f=await stableRoster(12000);
  }
  if(!f)throw Error('No se confirmó una nómina nueva para '+c.label+'. '+diagnostic());
  await retryTeacher();
  if(!realTeacher)throw Error('No se pudo verificar el profesor conectado.');
  setAnnotator(f);await sleep(300);
  const fresh=annotationFields();if(!matchesCourse(c)||!fresh||rosterKey(fresh)!==rosterKey(f))throw Error('El formulario cambió durante la selección del anotador.');
  if(!personMatch(fresh.annot?.selectedOptions[0]?.textContent,realTeacher))throw Error('NAPSIS no confirmó el anotador.');
  active=c;renderAnnotation(fresh);status('Curso y anotador confirmados: '+c.label+' · '+realTeacher+' · '+fresh.src.options.length+' alumnos disponibles.');
 }catch(e){status('DETENIDO: '+e.message+'\nNo se ha creado ni guardado ninguna anotación.');}
 finally{clearPending();busy=false;panel.querySelector('#na-prof').disabled=false;render();const current=courses.find(matchesCourse), af=annotationFields();observed=current&&af?current.label+'|'+rosterKey(af):'';manualSince=Infinity;}
}
let realTeacher='', draftCourse=null, formBusy=false;
const kinds=[['Observación positiva',false],['Observación negativa',true],['Anotación por seguimiento +',false],['Anotación por seguimiento',true],['Atrasos',true],['Atrasos durante la jornada',true]];
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(p=>p.type!=='literal').reduce((a,p)=>(a[p.type]=p.value,a),{});
function dateISO(){const p=today();return `${p.year}-${p.month}-${p.day}`;}
function buttonIn(root,name){return Array.from(root.querySelectorAll('button,input[type=button],input[type=submit],a')).find(e=>!e.closest('#nay-anot')&&norm(e.value||e.textContent)===norm(name));}
function annotationFields(){
 const d=fields()?.d;if(!d)return null;const add=buttonIn(d,'Agregar alumno');if(!add)return null;
 let root=add.parentElement;while(root&&root!==d.body){if(root.querySelector('textarea')&&buttonIn(root,'Guardar')&&buttonIn(root,'Quitar alumno'))break;root=root.parentElement;}
 if(!root||!root.querySelector('textarea'))return null;
 const ss=Array.from(root.querySelectorAll('select')).filter(e=>!e.closest('#nay-anot')&&![fields()?.t,fields()?.g,fields()?.c].includes(e));
 const src=ss.find(e=>Array.from(e.options).some(o=>/^\s*\d+\)\s*\S/.test(o.textContent)))||ss.find(e=>e.size>3&&e.options.length>0);
 const dst=ss.find(e=>e!==src&&e.size>3);if(!src||!dst)return null;
 const annot=ss.slice(0,ss.indexOf(src)).find(e=>e.options.length>0);
 const type=ss.find(e=>Array.from(e.options).some(o=>/elegir tipo anotacion|observacion positiva|observacion negativa/.test(norm(o.textContent))));
 const inputs=Array.from(root.querySelectorAll('input:not([type=hidden])')).filter(e=>['text','date',''].includes(e.type)&&!e.closest('#nay-anot'));
 const date=inputs.find(e=>/fecha|date/i.test(e.id+' '+e.name+' '+e.className)||e.type==='date')||inputs[inputs.length-1];
 const context=inputs.find(e=>e!==date&&/context/i.test(e.id+' '+e.name))|| (inputs.filter(e=>e!==date).length===1?inputs.find(e=>e!==date):null);
 return {root,src,dst,annot,type,date,context,text:root.querySelector('textarea'),add,save:buttonIn(root,'Guardar'),remove:buttonIn(root,'Quitar todos')};
}
function personMatch(s,p){const words=norm(s).split(/[^a-z]+/);return norm(p).split(' ').every(w=>words.includes(w));}
function changeField(e,value){if(!e)throw Error('Campo original no encontrado.');const w=e.ownerDocument.defaultView;e.value=value;if(e.value!==value)throw Error('El campo no aceptó el valor solicitado.');e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));}
function setAnnotator(f){const p=realTeacher||detectTeacher();if(!p||!f.annot)throw Error('No se pudo confirmar el profesor conectado como anotador.');const hits=Array.from(f.annot.options).filter(o=>personMatch(o.textContent,p));if(hits.length!==1)throw Error('No se encontró un anotador inequívoco para '+p);if(f.annot.value!==hits[0].value)changeField(f.annot,hits[0].value);log('Anotador confirmado: '+p);}
const napsisTypes=['Observación Positiva (+)','Observación Negativa (-)','Anotación para seguimiento (+)','Anotación para seguimiento( - )','Atrasos','Atrasos durante la jornada'];
function typeKey(s){return norm(s).replace(/\s+/g,'');}
function typeMatch(s,i){return Number.isInteger(i)&&i>=0&&i<napsisTypes.length&&typeKey(s)===typeKey(napsisTypes[i]);}
function renderAnnotation(f){const box=panel.querySelector('#na-editor');box.hidden=false;box.replaceChildren();draftCourse=active;const selected=new Set();const roster=[...f.src.options,...f.dst.options].filter(o=>o.value&&o.value!=='0').map(o=>({id:o.value,name:o.textContent.trim()}));const unique=[...new Map(roster.map(x=>[x.id,x])).values()];
 const h=document.createElement('h3');h.textContent='Agregar anotación · '+active.label;box.append(h);const who=document.createElement('p');who.textContent='Anotador: '+(realTeacher||detectTeacher()||'No identificado');box.append(who);
 const count=document.createElement('p');count.textContent='0 estudiantes seleccionados';box.append(count);const grid=document.createElement('div');grid.className='na-roster';box.append(grid);for(const r of unique){const b=document.createElement('button');b.type='button';b.textContent=r.name;b.className='na-student';b.setAttribute('aria-pressed','false');b.onclick=()=>{if(formBusy)return;selected.has(r.id)?selected.delete(r.id):selected.add(r.id);b.classList.toggle('na-picked',selected.has(r.id));b.setAttribute('aria-pressed',String(selected.has(r.id)));count.textContent=selected.size+' estudiantes seleccionados';};grid.append(b);}
 const form=document.createElement('div');form.className='na-form';form.innerHTML='<label>Contexto de la anotación<input id="na-context" type="text"></label><label>Tipo de anotación</label><div class="na-types"></div><label>Observación<textarea id="na-text" rows="5"></textarea></label><label>Fecha<input id="na-date" type="date"></label><div class="na-savebar"><button type="button" id="na-save">Guardar</button><button type="button" id="na-cancel">Cancelar</button></div>';box.append(form);form.querySelector('#na-date').value=dateISO();let kind=-1;for(const [i,k] of kinds.entries()){const b=document.createElement('button');b.type='button';b.textContent=k[0];b.className='na-kind'+(k[1]?' na-negative':'');b.onclick=()=>{if(formBusy)return;kind=i;for(const x of form.querySelectorAll('.na-kind'))x.classList.toggle('na-picked',x===b);};form.querySelector('.na-types').append(b);}
 form.querySelector('#na-cancel').onclick=()=>{if(!formBusy)renderAnnotation(annotationFields()||f);};
 form.querySelector('#na-save').onclick=async()=>{if(formBusy||coreMismatch)return;const text=form.querySelector('#na-text').value.trim(),context=form.querySelector('#na-context').value.trim(),date=form.querySelector('#na-date').value;if(!selected.size||kind<0||!text||!date){status('Selecciona estudiantes, tipo, observación y fecha.');return;}if(active!==draftCourse||busy)return; if(!confirm(`Guardar ${kinds[kind][0]} para ${selected.size} estudiante(s) de ${active.label}?`))return;formBusy=true;form.querySelector('#na-save').disabled=true;let clicked=false;try{const x=annotationFields();if(!x||!x.type||!x.context||!x.date||!x.save||!x.remove)throw Error('Formulario original incompleto.');const nav=fields();if(!code(nav.t.selectedOptions[0],active.code)||!grade(nav.g.selectedOptions[0],active.n)||!letter(nav.c.selectedOptions[0],active.letter))throw Error('El curso original cambió.');setAnnotator(x);const matches=Array.from(x.type.options).filter(o=>typeMatch(o.textContent,kind));if(matches.length!==1)throw Error('Tipo no identificado de forma única. Opciones NAPSIS: '+Array.from(x.type.options).map(o=>o.textContent).join(' / '));log("Tipo identificado: "+matches[0].textContent.trim());changeField(x.type,matches[0].value);await sleep(400);const y=annotationFields();if(!y)throw Error('Formulario cambió tras seleccionar tipo.');if(y.dst.options.length){y.remove.click();await sleep(300);}for(const id of selected){const z=annotationFields();const o=Array.from(z.src.options).find(o=>o.value===id);if(!o)throw Error('Alumno ya no disponible en la nómina original.');for(const a of z.src.options)a.selected=false;o.selected=true;z.add.click();await sleep(80);}const z=annotationFields();const actual=Array.from(z.dst.options).map(o=>o.value);if(actual.length!==selected.size||actual.some(id=>!selected.has(id)))throw Error('La lista original de destinatarios no coincide.');changeField(z.context,context);changeField(z.text,text);const [yr,mo,dy]=date.split('-');const fmt=z.date.type==='date'?date:`${dy}/${mo}/${yr}`;const jq=z.date.ownerDocument.defaultView.jQuery;if(jq?.fn?.datepicker&&jq(z.date).hasClass('hasDatepicker')){jq(z.date).datepicker('setDate',new Date(+yr,+mo-1,+dy));}else changeField(z.date,fmt);if(!z.date.value)throw Error('Fecha no aceptada.');setAnnotator(z);if(!typeMatch(z.type.selectedOptions[0]?.textContent,kind))throw Error('El tipo cambió antes de guardar.');log('Destinatarios verificados: '+selected.size+'; fecha: '+z.date.value);clicked=true;showOriginal=true;syncOriginal();z.save.click();status('Guardar pulsado en NAPSIS. Revisa su confirmación o cualquier mensaje de validación; no se repetirá automáticamente.');}catch(e){status('DETENIDO: '+e.message+(clicked?' Revisa el resultado en NAPSIS.':' No se pulsó Guardar.'));}finally{formBusy=false;form.querySelector('#na-save').disabled=clicked;}};
}
async function loadEditor(){const box=panel.querySelector('#na-editor');box.hidden=true;const f=await wait(annotationFields,15000);if(!f){log('No se encontró formulario de anotaciones.');return;}renderAnnotation(f);}


// Presentation layer only: retain the original DOM and its event handlers.
let showOriginal=false;
const masked=new Set();
function originalTargets(){
 const nav=fields();if(!nav)return [];
 const d=nav.d, f=annotationFields(), targets=[];
 const add=e=>{if(e&&e.nodeType===1&&e!==d.body&&e!==d.documentElement&&!e.contains(panel)&&!panel?.contains(e)&&!e.matches('iframe,frame,html,body,script,style'))targets.push(e);};
 // Selectors themselves are safe to conceal even before the course loads.
 for(const e of [nav.t,nav.g,nav.c])add(e);
 if(f){
  // Only conceal the form container if it does not include unrelated controls.
  add(f.root);
  const tables=[...d.querySelectorAll('table')].filter(t=>!t.closest('#nay-anot')&&!t.contains(f.src)&&Boolean(t.compareDocumentPosition(f.src)&2));
  const candidates=tables.filter(t=>[...t.rows].some(r=>{const h=[...r.cells].map(c=>norm(c.textContent));return h.includes('alumno')&&h.includes('opciones');}));
  for(const t of candidates.filter(t=>!candidates.some(x=>x!==t&&x.contains(t))))add(t);
 }
 // Recognize the announcement by its own title and action, not by position.
 for(const e of d.querySelectorAll('div,section,aside')){
  if(e.contains(panel)||panel?.contains(e)||e.querySelector('select,textarea,iframe'))continue;
  const text=norm(e.textContent);
  if(!text.includes('nueva version de anotaciones disponible')||text.length>700)continue;
  if([...e.querySelectorAll('a,button')].some(b=>norm(b.textContent)==='aqui'))add(e);
 }
 return [...new Set(targets)].filter(e=>!targets.some(x=>x!==e&&x.contains(e)));
}
function restoreOriginal(){for(const e of masked)e.classList.remove('nay-original-mask');masked.clear();}
function syncOriginal(){
 if(!panel?.isConnected)return;
 const minimized=panel.querySelector('#na-body')?.hidden;
 const reveal=showOriginal||minimized;
 const b=panel.querySelector('#na-original');if(b){b.textContent=reveal?'Ocultar NAPSIS original':'Mostrar NAPSIS original';b.setAttribute('aria-pressed',String(reveal));}
 if(reveal){restoreOriginal();return;}
 const targets=new Set(originalTargets());
 for(const e of masked)if(!targets.has(e)){e.classList.remove('nay-original-mask');masked.delete(e);}
 for(const e of targets){
  const d=e.ownerDocument;
  if(!d.getElementById('nay-original-mask-style')){const style=d.createElement('style');style.id='nay-original-mask-style';style.textContent='.nay-original-mask{position:absolute!important;clip-path:inset(100%)!important;pointer-events:none!important;opacity:0!important;margin:0!important;}';(d.head||d.documentElement).append(style);}
  if(!masked.has(e)){e.classList.add('nay-original-mask');masked.add(e);}
 }
}

async function init(){if(document.getElementById('nay-anot'))return;const f=await wait(fields,15000);if(!f){if(window!==window.top)return;console.warn('[Anotaciones NayPsis] Formulario no encontrado. Revisar iframe.');return;}panel=document.createElement('section');panel.id='nay-anot';panel.innerHTML=`<style>#nay-anot{width:calc(100% - 16px);font:14px Arial,sans-serif;background:#f1f5fa;color:#18354d;border:1px solid #d3dfeb;border-radius:12px;padding:16px;margin:12px 8px;box-sizing:border-box}#nay-anot *{box-sizing:border-box}#nay-anot header{display:flex;align-items:center;justify-content:space-between;background:#174b73;color:white;padding:14px 18px;border-radius:8px;font-size:21px}#nay-anot select{padding:9px;border:1px solid #aabccc;border-radius:6px;margin:8px 0;width:min(100%,330px)}#nay-anot button{cursor:pointer;font:inherit}#nay-anot .na-course{background:white;color:#174b73;border:1px solid #c8d8e8;border-radius:9px;padding:18px;text-align:left;font-weight:bold;min-height:65px}#nay-anot .na-active{border:2px solid #2478ba;background:#dcecfb}#nay-anot .na-course:disabled{opacity:.55}#na-courses{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}#nay-anot h3{font-size:18px;margin:16px 0 8px}#nay-anot h4{font-size:14px;margin:12px 0 5px}#na-all{display:grid;gap:12px;max-width:none;width:100%}#nay-anot .na-level-section{min-width:0}#nay-anot .na-level-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr));gap:8px}#nay-anot .na-level{display:grid;grid-template-columns:1fr 1fr;gap:5px;align-items:center;background:#e6eef7;border:1px solid #d3dfeb;border-radius:8px;padding:8px;margin:0}#nay-anot .na-level>span{grid-column:1/-1;font-weight:600;font-size:13px;white-space:nowrap}#nay-anot .na-small{min-height:30px;padding:5px;text-align:center;font-size:13px;width:100%}#na-status{white-space:pre-wrap;background:#e6eef7;padding:10px;border-radius:6px;margin-top:12px}#nay-anot [hidden]{display:none!important}#nay-anot .na-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#na-original,#na-toggle{background:#526477;color:white;border:0;border-radius:5px;padding:5px 12px}#na-editor{background:white;border:1px solid #d3dfeb;border-radius:9px;padding:15px;margin:12px 0}#na-editor .na-roster{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:5px}#na-editor .na-student,#na-editor .na-kind{border:1px solid #c8d8e8;background:#f7faff;color:#174b73;border-radius:6px;padding:9px;text-align:left}#na-editor .na-negative{color:#a4262c;background:#fff3f3;border-color:#e5b9b9}#na-editor .na-picked{outline:2px solid #2478ba;background:#dcecfb;font-weight:bold}#na-editor .na-negative.na-picked{outline-color:#b72b34;background:#ffe1e1}#na-editor .na-form{display:grid;gap:10px;margin-top:15px}#na-editor label{display:grid;gap:5px;font-weight:bold}#na-editor input,#na-editor textarea{width:100%;border:1px solid #aabccc;border-radius:5px;padding:9px;font:inherit}#na-editor input[type=date]{max-width:220px}#na-editor .na-types{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}#na-editor .na-savebar{display:flex;gap:8px}#na-editor .na-savebar button{background:#174b73;color:white;border:0;border-radius:6px;padding:10px 24px}#na-editor #na-cancel{background:#526477}#na-history{background:white;border:1px solid #d3dfeb;border-radius:9px;padding:15px;margin:12px 0}#na-history .nah-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#na-history input:not([type=checkbox]),#na-history select,#na-history button{padding:8px;border:1px solid #aabccc;border-radius:6px;width:auto;margin:0;background:white}#nah-summary{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}#nah-summary span,#nah-list summary span:not(:first-child){padding:6px 10px;border-radius:5px}#na-history .nah-pos{color:#185a96;background:#e8f2fc}#na-history .nah-neg{color:#a4262c;background:#fceaea}#na-history .nah-other{color:#526477;background:#eef1f5}#nah-list details{border-bottom:1px solid #d3dfeb;padding:8px 0}#nah-list summary{cursor:pointer;display:flex;gap:8px;align-items:center}#nah-list summary span:first-child{flex:1}#nah-list .nah-entry{white-space:pre-wrap;padding:12px;margin:6px 0;border-radius:6px}#na-history .nah-entry{display:flex;align-items:flex-start;gap:10px}#na-history .nah-entry-text{flex:1;min-width:0;overflow-wrap:anywhere}#na-history button.nah-entry-action{flex:0 0 28px;width:28px;height:28px;padding:0;margin:0;display:grid;place-items:center;line-height:1;font-size:21px;color:#526477;background:transparent;border:1px solid transparent;border-radius:5px}#na-history button.nah-delete{color:#b4232b;font-weight:bold}#na-history button.nah-delete:hover{background:#ffe1e1;border-color:#d6a3a3}#na-history button.nah-entry-action:focus-visible{outline:2px solid #327db9;outline-offset:2px}#nah-warning{color:#526477;font-size:13px}#na-history button.nah-rie{color:#174b73}#na-history button.nah-rie:hover{background:#dcecfb;border-color:#aac5de}#na-history .nah-rie-panel{background:#fff;border:1px solid #d3dfeb;border-radius:6px;margin:0 0 8px;padding:10px;font-size:13px;overflow-wrap:anywhere;line-height:1.4}#na-history .nah-rie-panel p{margin:5px 0}#na-history .nah-rie-panel .rie-query{width:100%;min-height:48px;resize:vertical;border:1px solid #aabccc;border-radius:5px;padding:5px;font:inherit}#na-history .nah-rie-panel .rie-result{border-left:3px solid #526477;padding:6px 8px;margin:6px 0;background:#f4f7fa}#na-history .nah-rie-panel .rie-result strong{display:block}#na-history .nah-rie-panel details{padding:5px 0}#na-history .nah-rie-panel .rie-actions{display:flex;gap:6px;flex-wrap:wrap;margin:5px 0}</style><header><span>Anotaciones NayPsis Universal · v1.2.0</span><div class="na-head-actions"><button type="button" id="na-original">Mostrar NAPSIS original</button><button type="button" id="na-toggle">−</button></div></header><div id="na-body"><label for="na-prof">Profesor</label><br><select id="na-prof"><option value="">Seleccionar profesor</option></select><h3>Mis cursos</h3><div id="na-courses"></div><div id="na-status">Selecciona un curso.</div><section id="na-editor" hidden></section><section id="na-history" hidden></section><h3>Otros cursos</h3><div id="na-all"></div><details open id="na-diagnostics"><summary>Registro del proceso</summary><button type="button" id="na-copy">Copiar diagnóstico</button><pre id="na-log" style="white-space:pre-wrap;overflow:auto;max-height:240px;background:#fff;padding:10px;border:1px solid #c8d8e8;font-size:12px"></pre></details></div>`;
 const target=f.t;let anchor=target;while(anchor.parentElement&&anchor.parentElement.tagName!=='BODY'&&anchor.parentElement.querySelectorAll('select').length<=3&&anchor.parentElement.getBoundingClientRect().height<220)anchor=anchor.parentElement;anchor.parentNode.insertBefore(panel,anchor);const select=panel.querySelector('#na-prof');for(const p of Object.keys(profiles).sort((a,b)=>a.localeCompare(b,'es'))){const o=document.createElement('option');o.value=p;o.textContent=p;select.append(o);}realTeacher=detectTeacher();teacher=realTeacher||(Object.hasOwn(profiles,pending()?.teacher)?pending().teacher:'');panel.querySelector('#na-prof').value=teacher;status(teacher?'Profesor detectado: '+teacher+'. Selecciona un curso.':'No se identificó un profesor configurado. Selecciónalo manualmente.');panel.querySelector('#na-prof').onchange=e=>{manualTeacher=true;teacher=e.target.value;render();status(teacher?('Perfil: '+teacher+' · '+(profiles[teacher].state==='OK'?'Cursos desde Core.':'Catálogo pendiente de revisión; sin cursos propios confirmados.')+' · Anotador: '+(realTeacher||'sin identificar')):'Selecciona un profesor.');};panel.querySelector('#na-toggle').onclick=e=>{const b=panel.querySelector('#na-body');b.hidden=!b.hidden;e.target.textContent=b.hidden?'+':'−';syncOriginal();};panel.querySelector('#na-original').onclick=()=>{if(panel.querySelector('#na-body').hidden){panel.querySelector('#na-body').hidden=false;panel.querySelector('#na-toggle').textContent='−';showOriginal=false;}else showOriginal=!showOriginal;syncOriginal();};render();syncOriginal();panel.querySelector('#na-copy').onclick=async()=>{const text=logs.join('\n')+'\n'+diagnostic();try{await navigator.clipboard.writeText(text);log('Diagnóstico copiado.')}catch{const r=document.createRange();r.selectNodeContents(panel.querySelector('#na-log'));window.getSelection().removeAllRanges();window.getSelection().addRange(r);log('Permiso de portapapeles no disponible; usa Ctrl+C.');}};log('Inicialización: '+diagnostic());retryTeacher().then(()=>{if(!teacher)log('Cabecera no reconocida; selecciona profesor manualmente.');}).catch(console.warn);const saved=pending();if(saved){const c=courses.find(x=>x.label===saved.course);if(c)open(c,true);else clearPending();}}
// Observe manual navigation too. Do not rebuild an active draft on unrelated mutations.
let observed='', manualSince=0;
setInterval(()=>{
 if(!panel||busy||formBusy)return;
 attachPanel();
 const c=courses.find(matchesCourse), f=annotationFields();
 const key=c&&f?c.label+'|'+rosterKey(f):'';
 if(active&&(!c||c!==active)){panel.querySelector('#na-editor').hidden=true;draftCourse=null;}
 if(key!==observed){observed=key;manualSince=Date.now();return;}
 if(!key||Date.now()-manualSince<1800||c===active&&!panel.querySelector('#na-editor').hidden)return;
 // Use the same verified workflow for a manually selected or restored course.
 if(!pending()&&c&&f&&realTeacher){manualSince=Infinity;open(c);}
},750);
// Read-only history. Never infer a student from row position alone.
let historyStamp='',historyCourse=null,historyCollapsed=false,historyDeleting=false;
const historyActions=new WeakMap();
function historyDeleteControl(row){
 if(row.querySelector('tr'))return null;
 const controls=[...row.querySelectorAll('a,button,input[type=button],input[type=submit],img[onclick]')].filter(e=>{
  if(e.disabled||e.getAttribute('aria-disabled')==='true'||e.closest('#nay-anot'))return false;
  const labels=[e.textContent,e.value,e.title,e.getAttribute('aria-label'),e.getAttribute('alt'),...Array.from(e.querySelectorAll('img')).flatMap(i=>[i.title,i.alt])].map(norm);
  return labels.some(x=>/^(eliminar|borrar|quitar|suprimir)( (esta |la )?anotacion)?$/.test(x));
 });
 return controls.length===1?controls[0]:null;
}
async function deleteHistoryEntry(student,entry,course){
 if(historyDeleting||busy||formBusy||active!==course||!matchesCourse(course))return;
 const f=annotationFields();if(!f)return;
 const fresh=readHistory(f), matches=fresh.roster.filter(s=>s.id===student.id).flatMap(s=>s.entries).filter(e=>e.text===entry.text&&e.date===entry.date);
 const control=matches.length===1?historyActions.get(matches[0]):null;
 if(!control?.isConnected){status('No se identificó un botón original único para esta anotación. Usa Mostrar NAPSIS original.');return;}
 if(!confirm(`¿Eliminar esta anotación?\n${student.name}\n${entry.date}\n\n${entry.text}\n\nEsta acción puede ser irreversible.`))return;
 historyDeleting=true;
 try{if(active!==course||!matchesCourse(course)||!control.isConnected)throw Error('El curso o registro cambió.');
 showOriginal=true;syncOriginal();log('Eliminación solicitada desde el historial; esperando respuesta de NAPSIS.');control.click();
 await sleep(700);if(panel?.isConnected&&active===course){updateHistory(true);status('Solicitud enviada al control original. Revisa la confirmación de NAPSIS; el historial se actualizará al cambiar los registros.');}
 }catch(e){status('DETENIDO: '+e.message);}finally{historyDeleting=false;}
}
const histName=s=>norm(s).replace(/^\s*\d+\s*[).:-]?\s*/,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
function readHistory(f){
 const d=f.src.ownerDocument, roster=[...new Map([...f.src.options,...f.dst.options].filter(o=>o.value&&o.value!=='0').map(o=>[o.value,{id:o.value,name:o.textContent.trim(),entries:[],found:false}])).values()];
 const byName=new Map();for(const s of roster){const k=histName(s.name);byName.set(k,byName.has(k)?null:s);}
 const tables=Array.from(d.querySelectorAll('table')).filter(t=>!t.closest('#nay-anot')&&!t.contains(f.src)&&Boolean(t.compareDocumentPosition(f.src)&2));
 const candidates=tables.filter(t=>Array.from(t.rows).some(r=>{const h=Array.from(r.cells).map(c=>norm(c.textContent));return h.includes('alumno')&&h.includes('opciones');}));
 // Prefer innermost tables to avoid counting nested markup twice.
 const roots=candidates.filter(t=>!candidates.some(x=>x!==t&&t.contains(x)));
 let unresolved=0;const dateRe=/\b(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{4}|\d{4}-\d{2}-\d{2})\b/;
 function polarity(el,text){const t=norm(text);if(/observacion negativa|seguimiento\s*\(\s*-\s*\)|falta (?:leve|grave|gravisima|moderada)|\batrasos\b/.test(t))return 'neg';if(/observacion positiva|seguimiento\s*\(\s*\+\s*\)|merito\s*\(/.test(t))return 'pos';const colors=new Set();for(const n of [el,...el.querySelectorAll('[color],[style],font,td,span')]){if(n.closest('a,button'))continue;const c=n.ownerDocument.defaultView.getComputedStyle(n).color;const m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);if(m){const [,r,g,b]=m.map(Number);if(r>g+45&&r>b+45)colors.add('neg');if(b>r+45&&b>g+25)colors.add('pos');}}return colors.size===1?[...colors][0]:'other';}
 function add(s,el){const text=(el.innerText||el.textContent||'').trim();if(!text||!dateRe.test(text))return false;const dates=text.match(new RegExp(dateRe.source,'g'))||[];if(dates.length!==1)return false;const date=dates[0];const control=historyDeleteControl(el);const entry={text,date,kind:polarity(el,text),canDelete:!!control};if(control)historyActions.set(entry,control);s.entries.push(entry);return true;}
 for(const t of roots){let current=null;for(const row of Array.from(t.rows)){const cells=Array.from(row.cells);const hit=[...new Set(cells.map(c=>byName.get(histName(c.textContent))).filter(Boolean))];if(hit.length>1){current=null;unresolved++;continue;}if(hit.length===1){current=hit[0];current.found=true;}if(!current)continue;const content=cells.filter(c=>!byName.get(histName(c.textContent))&&!/^\d+$/.test(c.textContent.trim()));let recognized=false;for(const c of content){const nested=Array.from(c.querySelectorAll('tr')).filter(r=>!r.querySelector('tr'));if(nested.length){for(const r of nested)if(dateRe.test(r.textContent)){if(add(current,r))recognized=true;else unresolved++;}}else if(dateRe.test(c.textContent)){// Keep full row when date and description occupy separate cells.
 if(add(current,row))recognized=true;else unresolved++;break;}}
 if(!recognized&&dateRe.test(row.textContent)&&!content.some(c=>dateRe.test(c.textContent)))unresolved++;
 }}
 return {roster,roots:roots.length,unresolved};
}
// RIE Smart: búsqueda local y piloto Groq con consulta abstracta ingresada manualmente.
let rieCache=null,rieLoading=null,riePilotKey='';
function fetchRieAI(consulta,clave){return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'POST',url:endpoint,headers:{'Content-Type':'text/plain;charset=UTF-8'},data:JSON.stringify({action:'rie_ai',consulta,clave_piloto:clave,confirmacion:true}),anonymous:false,timeout:60000,onload(r){try{const x=JSON.parse(r.responseText);if(!x.ok||!Array.isArray(x.rows))throw Error(x.error||'Respuesta inválida');resolve(x);}catch(e){reject(e);}},onerror:()=>reject(Error('Sin conexión a Core')),ontimeout:()=>reject(Error('Groq no respondió; no reintentes inmediatamente'))}));}
function fetchRie(force=false){
 if(force)rieCache=null;
 if(rieCache)return Promise.resolve(rieCache);if(rieLoading)return rieLoading;
 rieLoading=new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'GET',url:endpoint+'?action=rie',timeout:25000,anonymous:false,onload(r){try{const x=JSON.parse(r.responseText);if(r.status!==200||!x.ok||!Array.isArray(x.rows)||!x.rows.length)throw Error(x.error||'Respuesta inválida');rieCache=x.rows;resolve(rieCache);}catch(e){reject(e);}},onerror:()=>reject(Error('Sin conexión a Core')),ontimeout:()=>reject(Error('Core no respondió'))})).finally(()=>{rieLoading=null;});return rieLoading;
}
const rieStop=new Set('el la los las un una unos unas de del al a en con por para que se su sus y o u e es son fue ha han durante dentro fuera como quien quienes este esta estos estas otro otros otra otras estudiante estudiantes alumno alumnos colegio establecimiento comunidad escolar educativa profesor docente clase clases personal miembro miembros cualquier todo toda todos todas observacion negativa positiva seguimiento falta leve grave muy gravisima anotacion fecha contexto etc'.split(' '));
const rieNorm=s=>norm(s).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const rieStem=s=>s.length>5?s.replace(/(?:aciones|acion|imientos|imiento|ando|iendo|ados|adas|ado|ada|aron|ieron|ar|er|ir|es|os|as|s)$/,''):s;
function rieTokens(s){return new Set(rieNorm(s).split(' ').filter(t=>t.length>2&&!rieStop.has(t)&&!/^\d+$/.test(t)).map(rieStem));}
function rankRie(query,rows,course){
 const q=rieNorm(query),qt=rieTokens(query);if(!q||!qt.size)return [];
 const code=String(course?.code||''),n=Number(course?.n);
 const eligible=rows.filter(r=>!(r.id==='100.f.1'&&(code==='310'||code==='410'||code==='510'||(code==='110'&&n>6)))&&!(r.id==='100.f.2'&&code==='110'&&n<=6));
 const index=eligible.map(r=>({r,t:rieTokens(r.conducta)}));const df=new Map();for(const {t} of index)for(const w of t)df.set(w,(df.get(w)||0)+1);
 const phrase=(s)=>(' '+q+' ').includes(' '+rieNorm(s)+' ');
 return index.map(({r,t})=>{let score=0,hits=0;for(const w of qt)if(t.has(w)){hits++;score+=Math.log(1+eligible.length/(df.get(w)||1));}const alias=String(r.alias||'').split('|').filter(a=>a.trim()&&phrase(a));const exact=phrase(r.conducta);return {r,score:(alias.length?20+Math.min(alias.length,3):0)+(exact?25:0)+(hits>=2?score/Math.sqrt(Math.max(1,t.size)):0),hits,alias};}).filter(x=>x.score>=1.6).sort((a,b)=>b.score-a.score||a.r.id.localeCompare(b.r.id));
}
function makeRieControl(entry,course){
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=make('button',null,'nah-entry-action nah-rie');button.type='button';button.title='Consultar RIE';button.setAttribute('aria-label',button.title);button.setAttribute('aria-expanded','false');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({width:'16',height:'16',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);const c=document.createElementNS(svg.namespaceURI,'circle');c.setAttribute('cx','10.5');c.setAttribute('cy','10.5');c.setAttribute('r','6.5');const l=document.createElementNS(svg.namespaceURI,'path');l.setAttribute('d','m16 16 5 5');svg.append(c,l);button.append(svg);
 const box=make('section',null,'nah-rie-panel');box.hidden=true;box.setAttribute('aria-label','Consulta normativa RIE');let loaded=false;
 const close=()=>{box.hidden=true;button.setAttribute('aria-expanded','false');};box._rieClose=close;
 function build(rows){
  box.replaceChildren();box.append(make('strong','RIE Smart · consulta de conductas'));
  const note=make('p','Coincidencias orientativas, no hechos acreditados ni sanciones decididas. Revisa negaciones, contexto, edad, atenuantes y agravantes (arts. 120–122, pp. 173–175).');box.append(note);
  if(String(course?.code)==='10'){box.append(make('p','Educación parvularia: no corresponde aplicar medidas disciplinarias sancionatorias. Consultar medidas formativas y resolución colaborativa (arts. 184–185, pp. 221–222).'));return;}
  if(entry.kind==='pos'){box.append(make('p','Registro identificado como positivo. No se realiza búsqueda de faltas.'));return;}
  const input=make('textarea',null,'rie-query');input.setAttribute('aria-label','Texto de consulta, editable localmente');input.value=String(entry.text||'').replace(/\b(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{4}|\d{4}-\d{2}-\d{2})\b/g,'').trim();box.append(make('p','Búsqueda local: puedes ajustar la descripción. Este campo nunca se envía a Core.'),input);
  const actions=make('div',null,'rie-actions'),search=make('button','Buscar'),all=make('button','Ver catálogo'),refresh=make('button','Actualizar RIE');for(const b of [search,all,refresh])b.type='button';actions.append(search,all,refresh);box.append(actions);
  const ai=make('details');ai.append(make('summary','✨ Consultar normativa con IA · Groq (piloto)'));
  ai.append(make('p','Solo consultas ficticias o abstractas. No copies anotaciones reales, nombres, cursos, fechas, diagnósticos ni detalles identificables. El texto de este campo se enviará a Groq.'));
  const abstract=make('textarea',null,'rie-query');abstract.placeholder='Ej.: ¿Qué disposiciones regulan cambiarse de asiento sin permiso?';abstract.maxLength=700;abstract.setAttribute('aria-label','Consulta normativa abstracta para Groq');ai.append(abstract);
  const k=make('input');k.type='password';k.autocomplete='off';k.placeholder='Clave privada del piloto RIE';k.setAttribute('aria-label','Clave privada del piloto RIE');k.value=riePilotKey;ai.append(k);
  const consent=make('label'), check=make('input');check.type='checkbox';consent.append(check,document.createTextNode(' Confirmo que es una consulta ficticia o abstracta sin datos personales.'));ai.append(consent);
  const ask=make('button','Consultar con Groq');ask.type='button';ai.append(ask);const aiResults=make('div');ai.append(aiResults);box.append(ai);
  const results=make('div');box.append(results);
  ask.onclick=async()=>{
   const query=abstract.value.trim(),key=k.value.trim();
   if(!check.checked||query.length<10||!key){aiResults.textContent='Completa la consulta, clave y confirmación.';return;}
   if(/@|https?:|\b\d{3,}\b|\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/i.test(query)){aiResults.textContent='Quita identificadores, correos, fechas y enlaces antes de consultar.';return;}
   ask.disabled=true;aiResults.textContent='Consultando normativa…';
   try{const response=await fetchRieAI(query,key);riePilotKey=key;k.value=key;aiResults.replaceChildren(make('p','Disposiciones recuperadas por IA. No constituyen clasificación individual ni recomendación de sanción.'));
    if(!response.rows.length)aiResults.append(make('p','No se identificaron disposiciones pertinentes. Consulta el catálogo.'));
    for(const r of response.rows){const item=make('div',null,'rie-result');item.append(make('strong',r.nivel+' · Art. '+r.articulo+' '+r.inciso+' · p. '+r.pagina),make('p',r.conducta));const d=make('details');d.append(make('summary','Medidas y procedimiento contemplados en el RIE'),make('p','Art. '+r.art_medidas+' · pp. '+r.pag_medidas),make('p','Formativas: '+r.formativas),make('p','Sancionatorias contempladas (no prescritas): '+r.sancionatorias),make('p','Responsables: '+r.responsable),make('p','Procedimiento: '+r.procedimiento));item.append(d);aiResults.append(item);}
   }catch(e){const errors={RIE_AI_CLAVE_INVALIDA:'Clave del piloto inválida o vencida.',RIE_AI_INTERVALO:'Espera al menos 65 segundos entre consultas.',RIE_AI_LIMITE_DIARIO:'Se alcanzó el límite diario del piloto (20 consultas).',GROQ_NO_CONFIGURADO:'Core aún no tiene configurada la clave Groq.',GROQ_HTTP_429:'Groq alcanzó su cuota gratuita.',RIE_AI_CONSULTA_INVALIDA:'Consulta inválida: usa una situación abstracta sin identificadores.'};aiResults.textContent=(errors[e.message]||'IA no disponible: '+e.message)+' La búsqueda local sigue disponible.';}
   finally{ask.disabled=false;check.checked=false;}
  };
  function render(catalog=false){
   results.replaceChildren();const ranked=catalog?rows.map(r=>({r})):rankRie(input.value,rows,course);if(!ranked.length){results.append(make('p','Sin coincidencia suficiente. No se puede sugerir una categoría; revisa el catálogo o reformula la conducta.'));return;}
   const candidates=catalog?ranked:ranked.filter(x=>x.score>=Math.max(1.6,ranked[0].score*0.25));const shown=catalog?candidates:candidates.slice(0,8);const levels=[...new Set(candidates.map(x=>x.r.nivel))];results.append(make('p',catalog?'Catálogo completo · '+shown.length+' disposiciones':(levels.length>1?'Coincidencias de distintas categorías: revisar todas las pertinentes.':'Posibles coincidencias: '+levels.join(', '))+' · '+shown.length+' de '+candidates.length+' resultados.'));
   const add=(r)=>{const item=make('div',null,'rie-result');item.style.borderLeftColor=({'Leve':'#a16207','Grave':'#c2410c','Muy grave':'#b4232b'})[r.nivel]||'#526477';item.append(make('strong',r.nivel+' · Art. '+r.articulo+' '+r.inciso+' · p. '+r.pagina),make('p',r.conducta));const d=make('details');d.append(make('summary','Medidas, responsable y procedimiento'),make('p','Art. '+r.art_medidas+' · pp. '+r.pag_medidas+' · RIE '+r.version_rie),make('p','Medidas formativas (selección): '+r.formativas),make('p','Medidas sancionatorias contempladas para la categoría (no prescritas): '+r.sancionatorias),make('p','Responsables: '+r.responsable),make('p','Procedimiento: '+r.procedimiento));item.append(d);results.append(item);};for(const {r} of shown)add(r);
   if(!catalog&&candidates.length>shown.length){const more=make('button','Ver las demás coincidencias');more.type='button';more.onclick=()=>{more.remove();for(const {r} of candidates.slice(shown.length))add(r);};results.append(more);}
   if(!catalog)results.append(make('p','Para posibles vulneraciones de derechos o situaciones de riesgo, consultar los protocolos específicos del RIE. La búsqueda no sustituye la investigación ni el debido proceso.'));
  }
  search.onclick=()=>render();all.onclick=()=>render(true);refresh.onclick=async()=>{refresh.disabled=true;try{const data=await fetchRie(true);if(box.isConnected)build(data);}catch(e){results.textContent='No se pudo actualizar RIE: '+e.message;refresh.disabled=false;}};render();
 }
 button.onclick=async()=>{if(!box.hidden){close();return;}for(const other of document.querySelectorAll('#na-history .nah-rie-panel:not([hidden])'))if(other!==box)other._rieClose?.();box.hidden=false;button.setAttribute('aria-expanded','true');if(loaded)return;box.textContent='Consultando catálogo RIE…';try{if(String(course?.code)==='10'||entry.kind==='pos'){build([]);loaded=true;return;}const rows=await fetchRie();if(!box.isConnected)return;build(rows);loaded=true;}catch(e){box.textContent='RIE no disponible: '+e.message+'. Cierra y vuelve a abrir la lupa para reintentar. El historial original sigue disponible.';}};
 return {button,panel:box};
}

function updateHistory(force=false){const host=panel?.querySelector('#na-history');if(!host)return;if(busy||!active||!matchesCourse(active)||panel.querySelector('#na-editor').hidden){host.hidden=true;historyStamp='';return;}const f=annotationFields();if(!f)return;const data=readHistory(f);const stamp=active.label+JSON.stringify(data);if(!force&&stamp===historyStamp)return;historyStamp=stamp;const same=historyCourse===active;historyCourse=active;const old=same?{q:host.querySelector('#nah-q')?.value||'',kind:host.querySelector('#nah-kind')?.value||'all',order:host.querySelector('#nah-order')?.value||'list',from:host.querySelector('#nah-from')?.value||'',to:host.querySelector('#nah-to')?.value||'',mine:host.querySelector('#nah-mine')?.checked||false,open:new Set([...host.querySelectorAll('details[open][data-id]')].map(e=>e.dataset.id))}:{};
 host.hidden=false;host.innerHTML='<div class="nah-head" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h3>Historial de anotaciones del curso</h3><button type="button" id="nah-toggle" aria-controls="nah-body">Minimizar −</button></div><div id="nah-summary"></div><div id="nah-body"><div class="nah-controls"><input id="nah-q" placeholder="Buscar estudiante"><select id="nah-kind"><option value="all">Todas</option><option value="pos">Positivas</option><option value="neg">Negativas</option><option value="other">Sin clasificar</option></select><select id="nah-order"><option value="list">Orden de lista</option><option value="neg">Más negativas</option><option value="pos">Más positivas</option></select><label>Desde <input type="date" id="nah-from"></label><label>Hasta <input type="date" id="nah-to"></label><label><input type="checkbox" id="nah-mine"> Solo mis anotaciones (nombre explícito)</label><button type="button" id="nah-refresh">Actualizar historial</button></div><p id="nah-warning"></p><div id="nah-list"></div></div>';
 const $=s=>host.querySelector('#nah-'+s);for(const k of ['q','kind','order','from','to'])if(old[k])$(k).value=old[k];$('mine').checked=!!old.mine;
 const collapse=()=>{$('body').hidden=historyCollapsed;$('toggle').textContent=historyCollapsed?'Expandir +':'Minimizar −';$('toggle').setAttribute('aria-expanded',String(!historyCollapsed));};$('toggle').onclick=()=>{historyCollapsed=!historyCollapsed;collapse();};collapse();const displayedCourse=active;
 const iso=s=>{const m=s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;};
 const el=(tag,txt,cls)=>{const x=document.createElement(tag);x.textContent=txt;if(cls)x.className=cls;return x;};
 function paint(){const opened=new Set([...host.querySelectorAll('details[open][data-id]')].map(e=>e.dataset.id));for(const id of old.open||[])opened.add(id);old.open=null;const list=$('list');list.replaceChildren();const count=(s,k)=>s.entries.filter(e=>e.kind===k).length;const all=data.roster.flatMap(s=>s.entries);$('summary').replaceChildren(...['pos','neg','other'].map((k,i)=>el('span',['Positivas: ','Negativas: ','Sin clasificar: '][i]+all.filter(e=>e.kind===k).length,'nah-'+k)));$('warning').textContent=!data.roots?'No se reconoció la tabla original de historial. No se puede confirmar el número de anotaciones.':`Lectura preliminar: ${data.roster.filter(s=>s.found).length}/${data.roster.length} alumnos identificados en el historial; ${all.length} registros con fecha reconocidos${data.unresolved?'; '+data.unresolved+' bloques sin interpretar':''}. Los contadores incluyen solo registros reconocidos; consulta el original si faltan datos.`;
 let students=data.roster.filter(s=>histName(s.name).includes(histName($('q').value)));if($('order').value!=='list')students.sort((a,b)=>count(b,$('order').value)-count(a,$('order').value));for(const s of students){const entries=s.entries.filter(e=>($('kind').value==='all'||e.kind===$('kind').value)&&(!$('from').value||iso(e.date)>=$('from').value)&&(!$('to').value||iso(e.date)<=$('to').value)&&(!$('mine').checked||(realTeacher&&personMatch(e.text,realTeacher))));if(($('kind').value!=='all'||$('mine').checked||$('from').value||$('to').value)&&!entries.length)continue;const detail=document.createElement('details');detail.dataset.id=s.id;detail.open=opened.has(s.id);const sum=el('summary','');sum.append(el('span',s.name),el('span','+'+count(s,'pos'),'nah-pos'),el('span','−'+count(s,'neg'),'nah-neg'));if(count(s,'other'))sum.append(el('span','? '+count(s,'other'),'nah-other'));detail.append(sum);if(!entries.length)detail.append(el('p',s.found?'Sin registros con fecha reconocidos.':'Historial no identificado para este alumno.'));for(const e of entries.sort((a,b)=>iso(b.date).localeCompare(iso(a.date)))){const card=el('article','','nah-entry nah-'+e.kind);card.append(el('div',e.text,'nah-entry-text'));const b=el('button',e.canDelete?'×':'↗');b.type='button';b.className='nah-entry-action'+(e.canDelete?' nah-delete':'');b.title=e.canDelete?'Eliminar anotación':'Ver opciones en NAPSIS';b.setAttribute('aria-label',b.title);b.onclick=()=>{if(e.canDelete)deleteHistoryEntry(s,e,displayedCourse);else{showOriginal=true;syncOriginal();const control=historyActions.get(e);if(control)control.scrollIntoView({block:'center'});else{const f=annotationFields();if(f){const roots=originalTargets();const t=roots.find(x=>x.tagName==='TABLE'&&!x.contains(f.src));if(t)t.scrollIntoView({block:'start'});}}status('No se reconoció un control de eliminación único. Revisa las opciones del registro original.');}};const rie=makeRieControl(e,displayedCourse);card.append(rie.button,b);detail.append(card,rie.panel);}list.append(detail);}}
 for(const k of ['q','kind','order','from','to','mine'])$(k).addEventListener('input',paint);$('refresh').onclick=()=>{updateHistory(true);log('Historial releído desde la página original.');};paint();if(force)log('Historial: '+data.roots+' tablas reconocidas; '+data.roster.filter(s=>s.found).length+' alumnos identificados.');
}

setInterval(()=>{try{syncOriginal();updateHistory()}catch(e){const h=panel?.querySelector("#na-history");if(h&&!h.hidden){const w=h.querySelector("#nah-warning");if(w)w.textContent="No se pudo interpretar el historial original.";}}},1500);
(async()=>{try{installCatalog(await fetchCore());await init();}catch(e){console.error('[Anotaciones NayPsis Universal]',e);const b=document.createElement('div');b.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483647;background:white;color:#a4262c;padding:12px;border:1px solid #a4262c';b.textContent='NayPsis Core: '+e.message+' · NAPSIS original disponible.';document.body.append(b);}})();
})();
