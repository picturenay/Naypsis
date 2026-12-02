// ==UserScript==
// @name         NayPsis Overlay
// @namespace    naypsis.overlay
// @version      1.7.0
// @description  Horario y evaluaciones desde NayPsis Core
// @match        https://snd.napsis.cl/fesantamaria/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      accounts.google.com
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/picturenay/Naypsis/main/overlay.meta.js
// @downloadURL  https://raw.githubusercontent.com/picturenay/Naypsis/main/overlay.user.js
// ==/UserScript==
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
const host=el('div');host.id='naypsis-overlay';host.style.cssText='position:fixed;left:326px;top:285px;right:0;bottom:0;z-index:1000;background:#f3f5f8;';document.body.append(host);const root=host.attachShadow({mode:'open'});const css=el('style');css.textContent=`*{box-sizing:border-box} .panel{font:14px Arial,sans-serif;background:#fff;color:#18354d;border:1px solid #c4d5e3;border-radius:12px;box-shadow:none;overflow:hidden;height:100%;display:flex;flex-direction:column} header{background:#174b73;color:white;padding:16px;display:flex;align-items:center;gap:6px} header strong{flex:1} button,select{font:inherit;border:1px solid #b9cbd9;background:white;color:#174b73;border-radius:6px;padding:7px;cursor:pointer} button:disabled{opacity:.5;cursor:default} button.active{background:#174b73;color:white} .body{padding:20px;flex:1;min-height:0;overflow:auto} .tabs,.links{display:flex;gap:5px;flex-wrap:wrap;margin:10px 0} .tabs button{flex:1} .status{font-size:12px;color:#486579;margin:6px 0;white-space:pre-wrap} .err{color:#ad3434} select{width:min(100%,520px);margin:6px 0} h3{font-size:14px;margin:12px 0 6px} .week-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}.week-grid>section{min-width:0}.today-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.today-grid h3{grid-column:1/-1}.item{background:#f4f8fc;border:1px solid #d9e4ee;border-left:4px solid #4c8cbd;border-radius:7px;padding:9px;margin:6px 0} .current{border-left-color:#16845a;background:#eaf6ef} .next{border-left-color:#cc9025} .meta{font-size:12px;color:#476377;margin:3px 0} .warn{color:#985a16;font-size:12px} .links a{color:#174b73;border:1px solid #b9cbd9;padding:6px;border-radius:5px;text-decoration:none} [hidden]{display:none!important}`;root.append(css);const panel=el('section',null,'panel'),head=el('header'),title=el('strong','NayPsis Overlay · v1.7.0'),refresh=el('button','↻'),toggle=el('button','−');refresh.title='Actualizar desde Core';toggle.title='Mostrar inicio original';head.append(title,refresh);const body=el('div',null,'body'),status=el('div','Conectando a Core…','status'),session=el('div',null,'meta'),select=el('select'),tabs=el('div',null,'tabs'),content=el('div'),links=el('div',null,'links');select.setAttribute('aria-label','Profesor');for(const [n,path] of [['Notas','librov/notas_v2/index.phtml'],['Anotaciones','librov/anot_r/index.phtml'],['Asistencia','librov/asist_r/index.phtml'],['Horarios','horarios/horario_profe_v2/index.phtml']]){const a=el('a',n);a.href='https://snd.napsis.cl/fesantamaria/'+path;links.append(a);}body.append(status,session,select,tabs,content,links);panel.append(head,body);root.append(panel);let actor=null,googleActor=null,sessionToken='',authWarning='',month=clock().date.slice(0,7),filterCourse='',writing=false;let data=null,cs=new Map(),people=[],selected='',detected='',manual=false,tab='today',busy=false,warning='';const btns={};for(const [k,n] of [['today','Hoy'],['week','Semana'],['eval','Evaluaciones']]){const b=el('button',n);btns[k]=b;b.onclick=()=>{tab=k;render();};tabs.append(b);}select.onchange=()=>{manual=true;selected=select.value;filterCourse='';render();};
function match(raw){const t=norm(raw);if(!t)return '';const exact=people.filter(p=>norm(p.nombre)===t);if(exact.length===1)return cleanId(exact[0].profesor_id);const words=t.split(/[^a-z]+/).filter(Boolean);if(words.length<2||words.length>8)return '';const hits=people.filter(p=>{const parts=norm(p.nombre).split(/[^a-z]+/).filter(Boolean);return words.every(w=>parts.includes(w))||parts.every(w=>words.includes(w));});return hits.length===1?cleanId(hits[0].profesor_id):'';}
function detect(){const field=document.querySelector('#chatbot_name_user');if(field?.value?.trim())return match(field.value);const hits=new Set(),walker=document.createTreeWalker(document.body,4);for(let n=walker.nextNode();n;n=walker.nextNode()){const e=n.parentElement;if(!e||e.closest('#naypsis-overlay,script,style,select,textarea,option'))continue;const rect=e.getBoundingClientRect();if(!e.getClientRects().length||rect.top+window.scrollY>350||norm(n.nodeValue).length>120)continue;const id=match(n.nodeValue);if(id)hits.add(id);}return hits.size===1?[...hits][0]:'';}
function card(g,now,next){const active=g.d===now.day&&g.a<=now.minute&&now.minute<g.b;const c=el('div',null,'item'+(active?' current':next===g?' next':''));c.append(el('div',fmt(g.a)+' – '+fmt(g.b)+(active?' · En curso':next===g?' · Próxima clase':''),'meta'),el('strong',g.s));for(const [id,roles] of g.courses)c.append(el('div',courseLabel(cs.get(id))+' · '+[...roles].map(r=>r==='P'?'Principal':r==='S'?'Secundario':'Rol no identificado').join(' / '),'meta'));if(g.overlap)c.append(el('div','Coincide con otra clase: revisar horario.','warn'));return c;}
function render(){Object.entries(btns).forEach(([k,b])=>b.classList.toggle('active',k===tab));content.replaceChildren();if(!data)return;const p=people.find(p=>cleanId(p.profesor_id)===selected);session.textContent='Sesión NAPSIS: '+(people.find(p=>cleanId(p.profesor_id)===detected)?.nombre||'sin identificar')+(selected&&selected!==detected?' · Consultando otro perfil':'');if(!p){content.append(el('p','Selecciona un profesor.'));return;}const now=clock(),{result,invalid,rejected}=group(data.HORARIOS,cs,selected);if(warning||invalid||String(p.estado)!=='OK')content.append(el('div',[warning,invalid?`${invalid} bloques no interpretados.`:'',String(p.estado)!=='OK'?'Perfil pendiente de validación en el catálogo.':''].filter(Boolean).join(' '),'warn'));if(invalid){const diag=el('details');diag.append(el('summary','Diagnóstico de bloques no interpretados'));const pre=el('pre',JSON.stringify(rejected,null,2));pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px';const copy=el('button','Copiar diagnóstico');copy.onclick=async()=>{const txt=JSON.stringify({columnasHorario:Object.keys(data.HORARIOS[0]||{}),columnasCursos:Object.keys(data.CURSOS[0]||{}),cursosDisponibles:cs.size,ejemplos:rejected},null,2);try{await navigator.clipboard.writeText(txt);copy.textContent='Copiado';}catch(e){pre.textContent=txt;const range=document.createRange();range.selectNodeContents(pre);window.getSelection().removeAllRanges();window.getSelection().addRange(range);copy.textContent='Seleccionado: Ctrl+C';}};diag.append(pre,copy);content.append(diag);}if(tab==='eval'){renderCalendar();return;}const next=result.find(g=>g.d===now.day&&g.a>now.minute);const show=tab==='today'?[now.day]:[1,2,3,4,5,6,0].filter(d=>d>=1&&d<=5||result.some(g=>g.d===d));if(tab==='today')content.append(el('div',now.date.split('-').reverse().join('/')+' · Hora de Chile · Horario habitual, no considera feriados.','meta'));if(!result.length)content.append(el('p','No hay bloques disponibles para este profesor en Core. No implica que no tenga clases.'));else {const grid=el('div',null,tab==='week'?'week-grid':'today-grid');content.append(grid);for(const d of show){const col=tab==='week'?el('section'):grid;if(col!==grid)grid.append(col);col.append(el('h3',days[d]));const blocks=result.filter(g=>g.d===d);if(!blocks.length)col.append(el('div','Sin bloques registrados para este día.','meta'));for(const g of blocks)col.append(card(g,now,next));}}}
async function load(){if(busy)return;busy=true;refresh.disabled=true;status.className='status';status.textContent='Consultando Core…';data=null;content.replaceChildren();try{const x=await query(),t=Object.fromEntries(Object.entries(x.tables||{}).map(([k,v])=>[k,Array.isArray(v)?v.map(rowClean):v]));for(const k of ['CONFIG','PROFESORES','CURSOS','HORARIOS','EVALUACIONES'])if(!Array.isArray(t?.[k]))throw Error('Falta tabla '+k);const year=String(t.CONFIG.find(r=>r.clave==='anio')?.valor||'');const current=String(document.querySelector('#fAnoEscolar')?.value||document.querySelector('#chatbot_periodo')?.value||'');if(!/^\d{4}$/.test(year))throw Error('Año de Core inválido');if(/^\d{4}$/.test(current)&&current!==year)throw Error('Año NAPSIS '+current+' distinto de Core '+year);warning=!/^\d{4}$/.test(current)?'No se pudo comprobar el año de NAPSIS.':'';cs=new Map(t.CURSOS.filter(r=>String(r.anio)===year).map(r=>[cleanId(r.curso_id),r]));people=t.PROFESORES.filter(r=>String(r.anio)===year&&r.profesor_id&&r.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));data=t;googleActor=cleanId(x.actor);actor=googleActor;detected=detect();sessionToken='';authWarning='';if(detected){const saved=GM_getValue('naypsis.session.'+detected,'');if(saved){try{const auth=await postCore({action:'validar_sesion',profesor_id:detected,token:saved});if(cleanId(auth.actor)===detected){actor=detected;sessionToken=saved;}}catch(err){if(err.message==='SESION_NAYPSIS_INVALIDA')GM_deleteValue('naypsis.session.'+detected);authWarning=err.message;}}}if(!manual||!people.some(p=>cleanId(p.profesor_id)===selected))selected=detected;select.replaceChildren(new Option('Seleccionar profesor',''));for(const p of people)select.add(new Option(p.nombre,cleanId(p.profesor_id)));select.value=selected;status.textContent='Core '+x.version+' · Año '+year+' · '+t.HORARIOS.length+' bloques en catálogo';render();}catch(e){status.className='status err';status.textContent=e.message;select.replaceChildren();session.textContent='';}finally{busy=false;refresh.disabled=false;}}

const calendarCss=el('style');calendarCss.textContent=`.calbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0}.calbar strong{flex:1;font-size:20px}.calgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px}.calday{border:1px solid #d6e2ed;border-radius:10px;min-height:105px;padding:7px;background:#f8fafc;cursor:pointer;overflow-wrap:anywhere}.calday:hover{border-color:#4388c7}.calday.today{outline:2px solid #4388c7}.calday.empty{visibility:hidden}.calnum{font-weight:bold;margin-bottom:5px;display:flex;justify-content:space-between}.calchip{border-radius:6px;margin:5px 0;padding:6px;display:flex;align-items:flex-start;gap:4px;font-size:12px;color:#18354d}.calchip span{flex:1;min-width:0}.calchip button{border:0;background:transparent;color:#bd2424;font-weight:bold;padding:0 3px;font-size:16px}.calform{padding:14px;border:1px solid #c4d5e3;border-radius:10px;margin:10px 0;background:#f6f9fc;display:grid;gap:8px}.calform textarea{width:100%;min-height:65px;font:inherit;padding:8px;border:1px solid #b9cbd9;border-radius:6px}.calweekday{text-align:center;font-weight:bold;padding:5px;font-size:12px}.calform select{width:100%}.caltime{font-weight:700;font-size:12px;font-variant-numeric:tabular-nums;margin-bottom:3px;color:#174b73}.caltime.inferred{color:#596b7c}`;root.append(calendarCss);
function activeEval(r){return !/^(cancelad[ao]|anulad[ao]|eliminad[ao])$/.test(norm(r.estado));}
function myAssignments(){return (data.ASIGNACIONES||[]).filter(r=>cleanId(r.profesor_id)===selected&&cs.has(cleanId(r.curso_id))&&String(r.estado)==='OK');}
function canWrite(){return !!actor&&actor===detected&&actor===selected&&!writing;}
function postCore(q){return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'POST',url:endpoint,headers:{'Content-Type':'text/plain;charset=UTF-8'},data:JSON.stringify({profesor_id:selected,...(sessionToken?{token:sessionToken}:{}),...q}),anonymous:false,timeout:30000,onload(r){try{const x=JSON.parse(r.responseText);if(!x.ok)throw Error(x.error||'Error Core');resolve(x);}catch(e){reject(e);}},onerror:()=>reject(Error('Error de conexión')),ontimeout:()=>reject(Error('Tiempo agotado; actualiza antes de reintentar.'))}));}
async function mutate(q,msg){if(!canWrite())return;writing=true;try{await postCore(q);await load();}catch(e){msg.textContent=({MAXIMO_DOS_EVALUACIONES:'No se puede agregar: ya hay 2 evaluaciones para este curso ese día.',HORARIO_NO_DISPONIBLE:'No hay horario registrado. Actualiza Core y revisa el día.',HORARIO_NO_VALIDO:'El horario cambió o no es válido. Actualiza y selecciona un bloque.',HORARIO_REQUERIDO:'Selecciona un bloque de clase.'})[e.message]||e.message;}finally{writing=false;renderAfterWrite(q,msg);}}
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
  const end=el('button','Cerrar sesión personal');end.onclick=async()=>{if(!confirm('¿Cerrar la sesión personal en este navegador?'))return;end.disabled=true;try{await postCore({action:'cerrar_sesion',profesor_id:detected,token:sessionToken});GM_deleteValue('naypsis.session.'+detected);sessionToken='';actor=googleActor;await load();}catch(e){msg.textContent=e.message;end.disabled=false;}};
  wrap.append(el('div','Edición activada mediante clave personal.','meta'),end,msg);
 }else if(canWrite()){
  wrap.append(el('div','Tu cuenta Google ya está vinculada y permite editar.','meta'));
 }else{
  box.open=true;const key=el('input'), email=el('input'), save=el('button','Activar edición');
  key.type='password';key.placeholder='Clave personal de activación';key.autocomplete='off';key.maxLength=80;
  email.type='email';email.placeholder='Tu correo Gmail o institucional';email.autocomplete='email';email.maxLength=254;
  for(const i of [key,email])i.style.cssText='font:inherit;padding:8px;border:1px solid #b9cbd9;border-radius:6px;width:100%';
  const linked=p?.correo_vinculado===true||String(p?.correo_vinculado).toLowerCase()==='true';
  wrap.append(el('div','Solicita al administrador tu clave personal de un solo uso.','meta'),key);
  if(!linked)wrap.append(el('div','Registra tu correo Google (no reemplaza la clave).','meta'),email);
  else wrap.append(el('div','Tu correo ya está registrado en Core.','meta'));
  save.onclick=async()=>{if(writing||selected!==detected||!detected)return;const id=detected,k=key.value.trim();if(!k||(!linked&&!email.value.trim())){msg.textContent='Completa los campos solicitados.';return;}writing=true;save.disabled=true;try{const r=await postCore({action:'activar_docente',profesor_id:id,clave:k,email:linked?'':email.value.trim(),token:''});if(cleanId(r.actor)!==id||!r.token)throw Error('Respuesta de activación inválida');GM_setValue('naypsis.session.'+id,r.token);key.value='';await load();}catch(e){msg.textContent=e.message;save.disabled=false;}finally{writing=false;if(!msg.isConnected)render();}};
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
function orderEvaluations(rows,cs,records){
 return records.map(r=>({r,h:evaluationTime(rows,r)})).sort((x,y)=>(x.h.a??Infinity)-(y.h.a??Infinity)||courseOrder(cs,x.r.curso_id,y.r.curso_id)||(x.h.b??Infinity)-(y.h.b??Infinity)||norm(x.r.asignatura).localeCompare(norm(y.r.asignatura),'es')||cleanId(x.r.evaluacion_id).localeCompare(cleanId(y.r.evaluacion_id)));
}
function renderCalendar(){
 const assignments=myAssignments(),ids=new Set(assignments.map(r=>cleanId(r.curso_id)));if(!ids.has(filterCourse))filterCourse='';
 const all=data.EVALUACIONES.filter(r=>ids.has(cleanId(r.curso_id))&&activeEval(r));const visible=all.filter(r=>!filterCourse||cleanId(r.curso_id)===filterCourse);
 const bar=el('div',null,'calbar'),prev=el('button','‹'),next=el('button','›'),today=el('button','Mes actual'),label=el('strong',new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))),course=el('select');
 course.add(new Option('Todos mis cursos',''));for(const id of [...ids].sort((a,b)=>courseOrder(cs,a,b)))course.add(new Option(courseLabel(cs.get(id)),id));course.value=filterCourse;course.onchange=()=>{filterCourse=course.value;render();};
 function move(n){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);month=d.toISOString().slice(0,7);render();}prev.onclick=()=>move(-1);next.onclick=()=>move(1);today.onclick=()=>{month=clock().date.slice(0,7);render();};bar.append(prev,label,next,today,course);content.append(bar,el('div','Color por docente · Borde destacado: tus evaluaciones · Máximo 2 por curso y día · Orden: hora, nivel y letra. Las horas antiguas se infieren solo si hay un bloque único.','meta'));
 if(canWrite())content.append(colorSettings());
 if(!canWrite())content.append(el('div','Consulta disponible. Activa tu perfil personal para editar.','warn'));
 if(selected===detected&&detected&&!writing)content.append(activationSettings());
 const form=el('div');content.append(form);const grid=el('div',null,'calgrid');content.append(grid);for(const d of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])grid.append(el('div',d,'calweekday'));
 const first=new Date(month+'-01T12:00:00Z'),offset=(first.getUTCDay()+6)%7,last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();for(let i=0;i<offset;i++)grid.append(el('div',null,'calday empty'));
 const message=el('div',null,'warn');content.append(message);
 function openForm(date){
  if(!canWrite())return;form.replaceChildren();const wrap=el('div',null,'calform'),pick=el('select'),slot=el('select'),desc=el('textarea'),hint=el('div',null,'meta'),save=el('button','Agregar evaluación'),cancel=el('button','Cancelar');
  pick.setAttribute('aria-label','Curso y asignatura');slot.setAttribute('aria-label','Horario de evaluación');save.dataset.write='1';desc.placeholder='Descripción de la evaluación';desc.maxLength=500;
  const options=assignments.filter(r=>!filterCourse||cleanId(r.curso_id)===filterCourse).filter((r,i,a)=>a.findIndex(x=>cleanId(x.curso_id)===cleanId(r.curso_id)&&norm(x.asignatura)===norm(r.asignatura))===i).sort((a,b)=>courseOrder(cs,a.curso_id,b.curso_id)||norm(a.asignatura).localeCompare(norm(b.asignatura),'es'));
  for(const [i,r] of options.entries())pick.add(new Option(courseLabel(cs.get(cleanId(r.curso_id)))+' · '+r.asignatura,String(i)));
  let slots=[];function setSlots(){const r=options[Number(pick.value)];slots=r?evaluationSlots(data.HORARIOS,r,date):[];slot.replaceChildren();if(!slots.length)slot.add(new Option('Sin horario registrado para este día',''));else{if(slots.length>1)slot.add(new Option('Selecciona un bloque de clase',''));for(const [i,h] of slots.entries())slot.add(new Option(fmt(h.a)+' – '+fmt(h.b),String(i)));}slot.disabled=slots.length<=1;check();}
  function chosen(){return slot.value===''?null:slots[Number(slot.value)]||null;}
  function check(){const r=options[Number(pick.value)];const n=r?all.filter(x=>cleanId(x.curso_id)===cleanId(r.curso_id)&&String(x.fecha)===date).length:0;hint.textContent=!r?'Sin asignaciones disponibles.':n>=2?'No se puede agregar: ya hay 2 evaluaciones para este curso ese día.':!slots.length?'No hay un bloque de clase registrado para esta asignatura y fecha. Selecciona otro día o asignatura.':!chosen()?'Selecciona uno de los bloques disponibles.':n+' de 2 evaluaciones programadas para este curso.';save.disabled=!r||!chosen()||n>=2||!desc.value.trim()||!canWrite();}
  pick.onchange=setSlots;slot.onchange=check;desc.oninput=check;cancel.onclick=()=>form.replaceChildren();save.onclick=()=>{const r=options[Number(pick.value)],h=chosen();if(save.disabled||!r||!h)return;save.disabled=true;mutate({action:'crear_evaluacion',curso_id:cleanId(r.curso_id),asignatura:r.asignatura,fecha:date,titulo:desc.value.trim(),inicio:fmt(h.a),fin:fmt(h.b)},message);};
  wrap.append(el('strong','Nueva evaluación · '+date.split('-').reverse().join('/')),pick,el('div','Horario de clase','meta'),slot,desc,hint,save,cancel);form.append(wrap);setSlots();wrap.scrollIntoView({block:'nearest'});
 }

 for(let d=1;d<=last;d++){const date=month+'-'+String(d).padStart(2,'0'),cell=el('div',null,'calday'+(date===clock().date?' today':'')),num=el('div',null,'calnum');num.append(el('span',String(d)));if(canWrite()){const add=el('button','+');add.title='Agregar evaluación';add.dataset.write='1';add.onclick=e=>{e.stopPropagation();openForm(date);};num.append(add);}cell.append(num);cell.onclick=()=>openForm(date);for(const {r,h} of orderEvaluations(data.HORARIOS,cs,visible.filter(x=>String(x.fecha)===date))){const mine=cleanId(r.profesor_id)===selected,chip=el('div',null,'calchip');const color=professorColor(r.profesor_id);chip.style.background=color+'22';chip.style.borderLeft=(mine?'5px':'3px')+' solid '+color;const txt=el('span');txt.append(el('div',h.a===null?(h.source==='ambiguous'?'Horario por confirmar':'Sin horario registrado'):fmt(h.a)+' – '+fmt(h.b),'caltime'+(h.source==='stored'?'':' inferred')),el('strong',String(r.asignatura)),el('div',courseLabel(cs.get(cleanId(r.curso_id)))),el('div',String(r.titulo||'')),el('div',people.find(p=>cleanId(p.profesor_id)===cleanId(r.profesor_id))?.nombre||'Docente','meta'));chip.append(txt);chip.onclick=e=>e.stopPropagation();if(mine&&canWrite()){const del=el('button','×');del.title='Eliminar evaluación';del.dataset.write='1';del.onclick=e=>{e.stopPropagation();if(confirm('¿Eliminar esta evaluación del calendario?')){del.disabled=true;mutate({action:'eliminar_evaluacion',evaluacion_id:String(r.evaluacion_id)},message);}};chip.append(del);}cell.append(chip);}grid.append(cell);}
}

function heading(label){return [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,div,span,p')].find(e=>!e.closest('#naypsis-overlay')&&e.children.length===0&&norm(e.textContent)===norm(label)&&e.getBoundingClientRect().width>0);}
// Cover the full dashboard content, not just the cards. Keep menu/header accessible.
let obscured=null, previousVisibility='';
function restoreOriginal(){if(obscured){obscured.style.visibility=previousVisibility;obscured=null;}}
function layout(){
 if(!onHome()){restoreOriginal();host.hidden=true;host.style.display='none';return;}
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
window.addEventListener('resize',layout);window.addEventListener('scroll',layout,{passive:true});window.addEventListener('popstate',route);setInterval(route,650);layout();
refresh.onclick=load;load();let tries=0;const retry=setInterval(()=>{if(data&&!detected){detected=detect();if(detected&&!manual){selected=detected;select.value=selected;load();}}if(++tries>=30||detected)clearInterval(retry);},500);setInterval(()=>{if(onHome()&&!body.hidden&&data&&tab!=='eval')render();},60000);
}
boot();setInterval(()=>{if(!started&&onHome())boot();},650);
})();
