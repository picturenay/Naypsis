// ==UserScript==
// @name         Notas NayPsis Usuarios Universal
// @namespace    napsis.notas.usuarios.universal
// @version      1.3.3
// @description  Navegación por curso y creación e importación local de calificaciones
// @match        https://ncore.napsis.cl/libro/notas*
// @match        https://snd.napsis.cl/*
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      accounts.google.com
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/picturenay/Naypsis/main/notas.meta.js
// @downloadURL  https://raw.githubusercontent.com/picturenay/Naypsis/main/notas.user.js
// ==/UserScript==
(async function () {
  'use strict';
  try {
  const parentRoute=location.hostname==='snd.napsis.cl';
  if (!parentRoute && (location.hostname !== 'ncore.napsis.cl' || !/^\/libro\/notas\/?$/.test(location.pathname) || document.getElementById('nn-panel'))) return;
  console.info("[Notas NayPsis] Inicio", location.pathname);
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const pageJQ=()=>typeof unsafeWindow!=='undefined'?unsafeWindow.jQuery:window.jQuery;
  const sleep = ms => new Promise(r => setTimeout(r,ms));
  const visible = e => !!e && e.getClientRects().length > 0 && e.ownerDocument.defaultView.getComputedStyle(e).visibility !== 'hidden';
  const defaultSemester=()=>{const month=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',month:'numeric'}).format(new Date()));return month>=7?'2':'1';};
  const grades=['Primer Año','Segundo Año','Tercer Año','Cuarto Año','Quinto Año','Sexto Año','Séptimo Año','Octavo Año'];
  const courses=[];
  for(const basic of [true,false]) for(let n=1;n<=(basic?8:4);n++) for(const letter of ['A','B']) courses.push({label:`${n}° ${basic?'Básico':'Medio'} ${letter}${!basic&&n>=3?(letter==='A'?' — Administración':' — Mecánica'):''}`,code:basic?'110':n<=2?'310':letter==='A'?'410':'510',grade:grades[n-1],letter,basic,level:n});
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
  // Parent only relays the actual NAPSIS header identity; the child resolves it against Core.
  if(parentRoute){
    function ownsFrame(d,source){for(const f of d.querySelectorAll('iframe,frame')){if(f.contentWindow===source)return true;try{if(f.contentDocument&&ownsFrame(f.contentDocument,source))return true;}catch{}}return false;}
    window.addEventListener('message',e=>{if(e.origin!=='https://ncore.napsis.cl'||e.data?.type!=='nay-notas-profile-request-v1'||!ownsFrame(document,e.source))return;let raw=document.querySelector('#chatbot_name_user')?.value||'';let year=document.querySelector('#fAnoEscolar')?.value||'';try{raw=window.top.document.querySelector('#chatbot_name_user')?.value||raw;year=window.top.document.querySelector('#fAnoEscolar')?.value||year;}catch{}e.source.postMessage({type:'nay-notas-profile-reply-v1',raw,year},e.origin);});return;
  }
  const loading=document.createElement('div');loading.style.cssText='position:fixed;right:12px;top:90px;z-index:2147483647;background:white;color:#174f7c;padding:14px;border:1px solid #174f7c;border-radius:8px';loading.textContent='NayPsis: consultando Core remoto…';document.documentElement.appendChild(loading);
  let remote;try{remote=catalogFromCore(await fetchCore());}finally{loading.remove();}
  const catalog=remote.rows;

  const subjectKey=t=>norm(t).replace(/[^a-z0-9]+/g,' ').trim();
  const aliases=[['Idioma Extranjero: Inglés','Inglés','Idio. Extr. Ingl.','Idioma Extranjero: Inglés (Inglés)'],['Lengua Y Literatura','Leng. Y Lite.'],['Lenguaje Y Comunicación','Leng. Y Comu.'],['Ciencias Naturales','Cien. Natu.'],['Historia, Geografía Y Ciencias Sociales','Hist., Geog. Y Cien. Soci.','Historia y Geografía'],['Integración De Contenidos','Inte. De Cont.'],['Educación Física Y Salud','Educ. Físi. Y Salu.'],['Educación Física','Educ Fisica'],['Educación Parvularia','Educ. Parv.'],['Huerto Escolar Y Familiar','Huer. Esco. Y Fami.'],['Ajuste De Motores','Ajus. De Moto.'],['Mantenimiento De Sistemas Hidráulicos Y Neumáticos','Mant. De Sist. Hidr. Y Neum.'],['Cálculo De Remuneración, Finiquitos Y Obligaciones Laborales','Cálc. De Remu., Fini. Y Obli. Labo.'],['Mantenimiento De Los Sistemas De Dirección Y Suspensión','Mant. De Los Sist. De Dire. Y Susp.'],['Mantenimiento De Motores','Mant. De Moto.'],['Aplicaciones Informáticas Para La Gestión Administrativa','Apli. Info. Para La Gest. Admi.'],['Utilización De Información Contable','Util. De Info. Cont.']];
  const groupFor=n=>aliases.find(g=>g.some(a=>subjectKey(a)===subjectKey(n)))||[n];
  const courseKey=c=>[c.code,c.level,c.letter].join('|');
  for(const n of [4,5])for(const letter of ['A','B'])courses.push({label:`${n===4?'Prekínder':'Kínder'} ${letter}`,code:'10',grade:n===4?'Primer Nivel de Transición':'Segundo Nivel de Transición',letter,basic:false,level:n});
  const gradeMatch=(c,t,o)=>c.code!=='10'?t===norm(c.grade):[norm(c.grade),c.level===4?'prekinder':'kinder',c.level===4?'pre kinder':'kinder',c.level===4?'nt1':'nt2',String(c.level)].includes(t)||String(o?.value)===c.code+c.level;
  const teachers=Object.create(null);
  for(const [name,state,rows] of catalog){const key=norm(name);const assignments=new Map(), subjects=[];for(const [code,n,l,sub,role] of rows){const k=[code,n,l].join('|');if(!courses.some(c=>courseKey(c)===k))continue;const group=groupFor(sub);let i=subjects.findIndex(g=>subjectKey(g[0])===subjectKey(group[0]));if(i<0){i=subjects.length;subjects.push(group);}if(!assignments.has(k))assignments.set(k,new Map());const m=assignments.get(k);if(!m.has(i))m.set(i,new Set());m.get(i).add(role);}teachers[key]={name,state,subjects,assignments,course:c=>assignments.has(courseKey(c))};}
  const subjectIndex=(t,n)=>t?.subjects.findIndex(g=>g.some(a=>subjectKey(a)===subjectKey(n)))??-1;
  const teacherAllows=(t,n,c)=>!!c&&!!t?.assignments.get(courseKey(c))?.has(subjectIndex(t,n));
  const selectedCourse=()=>courses[Number($('course').value)]||null;
  // Same header + cross-origin message architecture as Anotaciones NayPsis.
  function profileFromText(raw,exact=false){
    const clean=v=>norm(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const t=clean(raw);if(!t)return '';
    const keys=Object.keys(teachers), hits=keys.filter(k=>exact?t===clean(k):(' '+t+' ').includes(' '+clean(k)+' '));
    if(hits.length===1)return hits[0];
    if(hits.length>1)return '';
    // Some headers omit middle names. Only accept a unique ordered match.
    const tokens=t.split(' ');if(!exact||tokens.length<2||tokens.length>5)return '';
    const short=keys.filter(k=>{const full=clean(k).split(' ');if(tokens[0]!==full[0])return false;let i=0;for(const w of full)if(w===tokens[i])i++;return i===tokens.length;});
    return short.length===1?short[0]:'';
  }
  function detectInDocument(d){
    const identity=d.querySelector('#chatbot_name_user');const idKey=profileFromText(identity?.value,true);if(idKey)return idKey;
    const candidates=new Set(),selectors='#head_v3,#header,header,.navbar,.user-info,.username,.user-name';
    for(const e of d.querySelectorAll(selectors)){if(e.closest('#nn-panel')||e.querySelector('#nn-panel'))continue;const k=profileFromText(e.textContent);if(k)candidates.add(k);}
    if(candidates.size===1)return [...candidates][0];
    const walker=d.createTreeWalker(d.body||d.documentElement,4);
    for(let n=walker.nextNode();n;n=walker.nextNode()){const e=n.parentElement;if(!e||e.closest('#nn-panel,script,style,select,textarea,option'))continue;const t=norm(n.nodeValue);if(t.length>120||!visible(e))continue;const y=e.getBoundingClientRect().top+(d.defaultView.scrollY||0);if(y<350||e.closest(selectors)){const k=profileFromText(t,true)||profileFromText(t);if(k)candidates.add(k);}}
    return candidates.size===1?[...candidates][0]:'';
  }
  const REQUEST='nay-notas-profile-request-v1', REPLY='nay-notas-profile-reply-v1';
  let detectedKey='', remoteYearMismatch=false;
  window.addEventListener('message',e=>{if((e.source===window.top||e.source===window.parent)&&e.origin==='https://snd.napsis.cl'&&e.data?.type===REPLY){if(/^\d{4}$/.test(e.data.year||'')&&e.data.year!==remote.year)remoteYearMismatch=true;detectedKey=profileFromText(e.data.raw,true)||detectedKey;}});
  async function detectTeacher(){for(let i=0;i<20;i++){try{detectedKey=detectInDocument(window.top.document)||detectedKey;}catch{}if(window===window.top)detectedKey=detectInDocument(document)||detectedKey;else{window.top.postMessage({type:REQUEST},'https://snd.napsis.cl');if(window.parent!==window.top)window.parent.postMessage({type:REQUEST},'https://snd.napsis.cl');}if(detectedKey)return detectedKey;await sleep(500);}return '';}
  const panel=document.createElement('aside'); panel.id='nn-panel';
  panel.innerHTML=`<style>
  #nn-panel{position:fixed;right:12px;top:90px;width:fit-content!important;min-width:0!important;max-width:min(310px,calc(100vw - 24px));height:auto!important;min-height:0!important;bottom:auto!important;max-height:calc(100vh - 110px);overflow:auto;z-index:2147483646;background:#fff;color:#213547;border:1px solid #b5c4d3;border-radius:10px;box-shadow:0 5px 22px #0003;font:13px Arial,sans-serif;padding:13px;box-sizing:border-box}#nn-panel *{box-sizing:border-box}#nn-panel h3{font-size:14px;margin:0}#nn-panel .nn-head{gap:12px}#nn-body{width:260px;max-width:100%;padding-top:4px}#nn-mini{font-size:11px;max-width:190px;overflow-wrap:anywhere;margin-top:4px}#nn-panel.nn-collapsed{padding:7px 10px}#nn-panel .nn-status{max-height:130px;overflow:auto}#nn-panel label{display:block;margin:9px 0 3px;font-weight:bold}#nn-panel input,#nn-panel select,#nn-panel textarea{width:100%;padding:7px;border:1px solid #aab7c4;border-radius:4px;background:white;color:#222;font:13px Arial}#nn-panel button{padding:8px 10px;margin:7px 0 0;border:0;border-radius:4px;background:#075a95;color:white;cursor:pointer;width:100%}#nn-panel button:disabled{opacity:.5;cursor:default}#nn-panel .nn-secondary{background:#526477}#nn-panel .nn-status{white-space:pre-wrap;padding:8px;background:#eef4fa;border-radius:4px;margin-top:10px;overflow-wrap:anywhere}#nn-panel [hidden]{display:none!important}#nn-panel .nn-head{display:flex;justify-content:space-between;align-items:center}#nn-panel .nn-head button{width:auto;margin:0;padding:3px 8px}#nn-panel small{display:block;margin-top:7px;line-height:1.4}
  
  #nn-panel:not(.nn-collapsed){position:absolute;top:0!important;left:0!important;right:0!important;bottom:auto!important;width:100%!important;max-width:none!important;height:auto!important;min-height:100vh!important;max-height:none!important;border:0;border-radius:0;padding:24px 28px;background:#f4f7fb;overflow:visible;box-shadow:none}
  #nn-panel:not(.nn-collapsed) #nn-body{width:100%;max-width:1100px;margin:0 auto;padding:16px 0}#nn-panel .nn-head{background:#174f7c;color:white;padding:14px 20px;border-radius:10px}#nn-panel .nn-head h3{color:white;font-size:20px}#nn-panel #nn-context{background:white;padding:12px;border-radius:8px;color:#234563}#nn-panel #nn-body>section:not(#nn-grid){background:white;border-radius:10px;padding:18px;margin-top:12px}#nn-panel #nn-body>section:not(#nn-grid) input,#nn-panel #nn-body>section:not(#nn-grid) select{max-width:480px}#nn-panel #nn-body>section:not(#nn-grid) button,#nn-panel #nn-back{max-width:480px}#nn-panel #nn-grid{margin-top:16px}#nn-panel .ff-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}#nn-panel .ff-tools button{width:auto;margin:0}#nn-panel .ff-scroll{overflow-x:auto;overflow-y:visible;max-height:none;height:auto;background:white;border:1px solid #d4deea;border-radius:10px}#nn-panel .ff-table{border-collapse:separate;border-spacing:0;width:100%;font-size:13px}#nn-panel .ff-table th{position:sticky;top:0;background:#174f7c;color:white;z-index:2;padding:10px;text-align:left;white-space:nowrap}#nn-panel .ff-table td{border-bottom:1px solid #e2e8f0;padding:3px 6px;white-space:nowrap}#nn-panel .ff-table tr:nth-child(even) td{background:#f8fafc}#nn-panel .ff-table td:first-child,#nn-panel .ff-table th:first-child{position:sticky;left:0;z-index:1;background:#edf3fa;color:#234563}#nn-panel .ff-table th:first-child{z-index:3;background:#174f7c;color:white}#nn-panel .ff-table input{width:70px;text-align:center;padding:6px;margin:0;border:1px solid #d3dce7}#nn-panel .ff-table input:focus{outline:2px solid #287eb5}#nn-panel .ff-table input.ff-invalid{background:#ffe4e4;border-color:#c33}#nn-panel .ff-table input.ff-low{color:#b42318}#nn-panel .ff-table input.ff-draft{background:#e6f3ff}#nn-panel .ff-table input:disabled{background:#edf0f4;color:#536477}#nn-panel .ff-table input.ff-low,#nn-panel .ff-table input.ff-low:disabled{color:#c62828!important;-webkit-text-fill-color:#c62828!important;font-weight:700;opacity:1}#nn-panel .ff-table td.ff-avg.ff-low{color:#c62828!important;font-weight:700}#nn-panel .ff-note{color:#536477;font-size:13px;line-height:1.5}#nn-panel .ff-range{background:#dbeafe!important}
  #nn-panel .dash-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}#nn-panel .dash-card{border:1px solid #d4deea;border-radius:12px;padding:15px;background:#fff}#nn-panel .dash-card h3{font-size:16px;color:#174f7c;margin:0 0 10px}#nn-panel .dash-item{border-top:1px solid #e2e8f0;padding:10px 0}#nn-panel .dash-item button{width:auto!important;max-width:none!important}#nn-panel .dash-bar{height:7px;background:#e2e8f0;border-radius:5px;overflow:hidden;margin:8px 0}#nn-panel .dash-bar span{display:block;height:100%;background:#288367}#nn-panel .dash-info{font-size:12px;color:#526477;line-height:1.5}#nn-panel .dash-top{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px}#nn-panel .dash-top select{width:auto;min-width:170px}
  #nn-panel .dash-card.dash-active{border:2px solid #327db9;background:#f2f8ff}#nn-panel .dash-selected{background:#e1effc;border-radius:7px;padding:10px}#nn-panel .nn-quick .dash-item button{width:100%!important;text-align:left}#nn-panel .nn-quick .dash-item{cursor:default}
  #nn-panel .nn-action-buttons{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}#nn-panel .nn-action-buttons button{width:100%;max-width:none!important;margin:0}#nn-panel .nn-action-buttons button[aria-pressed="true"]{outline:3px solid #7bb6dd;outline-offset:2px}#nn-panel #nn-quick-section .nn-quick{margin-top:0!important;border-top:0!important;padding-top:0!important}#nn-panel #nn-grid{background:white;border-radius:10px;padding:18px}#nn-panel #nn-form,#nn-panel #nn-import-form{border:1px solid #d4deea}
  </style><div class="nn-head"><h3>Notas NayPsis Usuarios Universal v1.3.3</h3><button id="nn-toggle" class="nn-secondary" type="button" title="Mostrar NAPSIS original">−</button></div><div id="nn-mini" hidden aria-live="polite"></div><div id="nn-body">
  <small>Core remoto conectado · año ${remote.year} · ${catalog.length} docentes · solo asignaciones OK. Verifica las asignaturas con NAPSIS.</small><div id="nn-context" hidden style="font-size:12px;line-height:1.4;margin-top:6px"></div><section id="nn-step-teacher"><label>Profesor · puedes cambiar el perfil</label><div id="nn-identity" style="font-size:12px;margin-bottom:6px"></div><select id="nn-teacher" disabled><option value="">Seleccionar profesor</option></select>
  </section><section id="nn-step-course" hidden><label>Curso</label><select id="nn-course" disabled><option value="">Seleccionar curso</option></select>
  <label>Semestre</label><select id="nn-sem"><option value="">Seleccionar semestre</option><option value="1">Primer semestre</option><option value="2">Segundo semestre</option></select>
  <button id="nn-dashboard-course" type="button" class="nn-secondary">Panel general de cursos</button><button id="nn-load" type="button" disabled>Cargar curso y asignaturas</button>
  </section><section id="nn-step-sub" hidden><label>Asignatura</label><select id="nn-sub" disabled><option value="">Primero carga el curso</option></select>
  <button id="nn-search" type="button" disabled>Buscar en NAPSIS</button>
  </section><section id="nn-retry" hidden><button id="nn-retry-search" type="button">Reintentar búsqueda</button></section><section id="nn-actions" hidden><h2 style="margin:0 0 12px;font-size:18px">¿Qué quieres hacer?</h2><div class="nn-action-buttons"><button id="nn-create" type="button">Crear notas</button><button id="nn-grid-open" type="button">Abrir planilla de calificaciones</button><button id="nn-import" type="button" class="nn-secondary">Importar con nombres / Excel</button></div></section>
  <section id="nn-dashboard" hidden><h2 style="font-size:24px;color:#174f7c">Panel general de cursos</h2><div class="dash-top"><label for="nn-dash-sem">Semestre</label><select id="nn-dash-sem"><option value="1">Primer semestre</option><option value="2">Segundo semestre</option></select><button id="nn-dash-current" type="button" class="nn-secondary">Consultar curso actual</button></div><div class="dash-info">Selecciona una asignatura para abrirla y consultar sus notas. Los resultados son de esta sesión y no certifican el guardado en el servidor. No se escribe ninguna nota desde este panel.</div><div id="nn-dash-summary" style="margin:14px 0"></div><div id="nn-dash-cards" class="dash-grid"></div></section><section id="nn-form" hidden><hr><b>Nueva calificación</b>
  <label>Nombre</label><input id="nn-name" placeholder="Nota 1">
  <label>Tipo de calificación</label><select id="nn-type"><option>Sumativa</option><option>Diagnóstica</option><option>Formativa</option><option>Nota parcial</option><option>Examen</option><option>Promedio Período</option><option>Promedio final</option><option>Prueba acumulativa</option><option>Prueba de Nivel</option></select>
  <label>Coeficiente</label><input id="nn-coef" type="number" min="1" step="1" value="1">
  <label>Fecha de evaluación</label><input id="nn-date" type="date">
  <label>Estado</label><select id="nn-state"><option>Vigente</option></select>
  <label>Descripción (opcional)</label><textarea id="nn-desc" rows="2"></textarea>
  <label>Orden (opcional)</label><input id="nn-order" type="number" min="1" step="1">
  <button id="nn-prepare" type="button">Crear y guardar calificación</button><small>Al pulsar este botón se completará el formulario y se presionará Guardar automáticamente. Si NAPSIS solicita autenticación, complétala tú.</small></section>
  <section id="nn-import-form" hidden><hr><b>Importar notas</b>
  <label>Origen</label><select id="nn-source"><option value="sheets">Google Sheets (pestaña abierta)</option><option value="excel">Archivo Excel</option></select>
  <div id="nn-sheets-source"><small>En Google Sheets selecciona el rango con encabezados y alumnos (por ejemplo A1:D28), copia con Ctrl+C, vuelve a NAPSIS y pega aquí con Ctrl+V.</small><textarea id="nn-paste" rows="3" placeholder="Pega las celdas de Google Sheets aquí"></textarea><button id="nn-read-paste" type="button">Leer celdas copiadas</button></div><div id="nn-excel-source" hidden>
  <label>Archivo Excel</label><input id="nn-file" type="file" accept=".xlsx">
  </div><label>Hoja / rango</label><select id="nn-sheet"></select>
  <label>Columna de alumnos</label><select id="nn-student-col"></select>
  <label>Columnas de origen → destino NAPSIS</label><div id="nn-mappings"></div>
  <small>Formato automático: dos dígitos sin coma (62). Las columnas sin destino se omiten.</small>
  <button id="nn-preview" type="button">Detectar coincidencias</button>
  <div id="nn-review" hidden style="max-height:260px;overflow:auto"></div>
  <button id="nn-apply" type="button" hidden>Subir notas</button>
  <section id="nn-progress" hidden><progress id="nn-meter" style="width:100%" value="0" max="1"></progress><small id="nn-progress-text"></small><button id="nn-pause" type="button" class="nn-secondary" disabled>Pausar</button><button id="nn-stop" type="button" style="background:#a52a2a" disabled>Detener</button></section>
  <small>No se sobrescriben notas. Verifica el formato y el resultado antes de guardar en NAPSIS. Los campos pueden guardar al perder el foco.</small></section>
  <section id="nn-grid" hidden><h2 style="font-size:22px;margin:8px 0">Libro de calificaciones</h2><div class="ff-note">Selecciona una celda y pega una o varias columnas con Ctrl+V. Las filas siguen el orden de NAPSIS: verifica que coincida con tu origen. Para listas con otro orden utiliza Importar con nombres.</div><div class="ff-tools"><button id="nn-grid-normalize" type="button" class="nn-secondary">Normalizar</button><button id="nn-grid-clear" type="button" class="nn-secondary">Limpiar borrador</button><button id="nn-grid-undo" type="button" class="nn-secondary">Deshacer</button><button id="nn-grid-submit" type="button">Subir calificaciones</button></div><div id="nn-grid-count" class="ff-note"></div><div id="nn-grid-paste-status" class="ff-note" role="status" style="padding:6px;color:#174f7c"></div><div id="nn-grid-table" class="ff-scroll"></div><div id="nn-grid-progress"></div><small>Gris: nota existente o casilla no editable. Azul: borrador. Texto rojo: nota o promedio inferior a 4,0. No se sobrescriben notas existentes. El guardado final se realiza en NAPSIS.</small></section><section id="nn-quick-section" hidden><div class="nn-quick" style="margin-top:20px;border-top:1px solid #d4deea;padding-top:16px"><h2 style="font-size:21px;color:#174f7c;margin:0 0 8px">Mis cursos</h2><div id="nn-quick-summary" class="dash-info" style="margin-bottom:10px"></div><div id="nn-quick-cards" class="dash-grid"></div><div class="dash-info" style="margin-top:10px">Avance de las casillas consultadas durante esta sesión. No confirma el guardado en el servidor.</div></div></section><button id="nn-back" type="button" class="nn-secondary" hidden>Volver</button><div class="nn-status" id="nn-status">Identificando al profesor conectado…</div></div>`;
  document.documentElement.appendChild(panel);
  const restorePanel=()=>{if(!panel.isConnected)document.documentElement.appendChild(panel);};
  new MutationObserver(restorePanel).observe(document.documentElement,{childList:true});
  console.info("[Notas NayPsis] Panel instalado");
  const $=id=>panel.querySelector('#nn-'+id); const status=s=>{$('status').textContent=s;$('mini').textContent=s.split('\n')[0];};
  const activeTeacher=()=>teachers[$('teacher').value]||null;
  let chosenKey='';
  for(const [key,t] of Object.entries(teachers).sort((a,b)=>a[1].name.localeCompare(b[1].name,'es'))) $('teacher').add(new Option(t.name+(t.assignments.size?'':' · sin asignaciones verificadas'),key));
  let busy=false, loaded=null, searched=null, saveAttempted=false;
  $('toggle').onclick=()=>{ const mini=$('body').hidden=!$('body').hidden; $('mini').hidden=!mini; $('toggle').textContent=mini?'+':'−'; $('toggle').setAttribute('aria-expanded',String(!mini)); panel.classList.toggle('nn-collapsed',mini); }; 
  let stage='teacher';
  function showStage(next){
    stage=next;
    for(const [id,key] of [['step-teacher','teacher'],['step-course','course'],['step-sub','subject'],['retry','retry'],['actions','actions'],['form','form'],['import-form','import'],['grid','grid'],['dashboard','dashboard']]) $(id).hidden=id==='step-teacher'?next==='loading':next!==key;
    const workspace=['actions','form','import','grid'].includes(next);
    $('actions').hidden=!workspace; $('quick-section').hidden=!workspace;
    for(const [id,key] of [['create','form'],['grid-open','grid'],['import','import']]) $(id).setAttribute('aria-pressed',String(next===key));
    $('back').hidden=next==='teacher'||next==='loading';$('back').textContent=next==='actions'?'Volver al panel docente':'Volver';
    if(workspace)renderDashboard(true);
    const c=$('course').value===''?null:courses[Number($('course').value)];
    const parts=[];
    if(next!=='teacher'&&activeTeacher())parts.push(activeTeacher().name);
    if(!['teacher','course','dashboard'].includes(next)&&c)parts.push(c.label+' · Semestre '+$('sem').value);
    if(['actions','form','retry','import','grid'].includes(next)&&$('sub').value)parts.push($('sub').value);
    $('context').textContent=parts.join(' / ');$('context').hidden=!parts.length;
  }
  $('sem').value=defaultSemester();
  let quickSubject=null, dashPreferred=null;
  function allowWorkspaceChange(next){
    if(busy)return false;
    if(stage===next)return false;
    if(stage==='grid'&&ff&&ff.cells.flat().some(c=>!c.input.disabled&&!ffIgnored(c.input.value)))return confirm('Hay notas en borrador. ¿Salir de la planilla sin subirlas?');
    if(stage==='import'&&reviewPlan)return confirm('Hay una importación preparada. ¿Salir sin subirla?');
    return true;
  }
  $('back').onclick=()=>{
    if(busy)return;
    if(stage==='grid'&&ff&&ff.cells.flat().some(c=>!c.input.disabled&&!ffIgnored(c.input.value))&&!confirm('Hay notas en borrador. ¿Salir de la planilla?'))return;
    if(stage==='dashboard'){if(currentMatches())return run(()=>openDefaultGrid());showStage('course');return;}
    if(stage==='form'||stage==='import'||stage==='grid'){showStage('actions');status('Elige una acción.');return;}
    if(stage==='actions'){dashShow();return;}
    if(stage==='retry'){searched=null;if(loaded&&$('sub').options.length>1){showStage('subject');status('Selecciona la asignatura.');}else{invalidate();showStage('course');}return;}
    if(stage==='subject'){invalidate();showStage('course');return;}
    if(stage==='course'){showStage('dashboard');renderDashboard();}
  };
  function invalidate(){ loaded=null;searched=null;$('sub').replaceChildren(new Option('Primero carga el curso',''));$('sub').disabled=true;$('search').disabled=true;$('actions').hidden=true;$('form').hidden=true;$('load').disabled=!activeTeacher()||$('course').value===''||!$('sem').value;status(!activeTeacher()?'Identificando al profesor conectado…':$('course').value===''?'Selecciona un curso y semestre.':'Selecciona Cargar curso y asignaturas.'); }
  $('teacher').onchange=()=>{
    if(!busy&&chosenKey!==$('teacher').value&&['grid','import','form'].includes(stage)&&!confirm('¿Cambiar de profesor? Se descartará el borrador actual.')){$('teacher').value=chosenKey;return;}
    if(chosenKey!==$('teacher').value){rememberContext(null);dashPreferred=null;quickSubject=null;ff=null;}
    chosenKey=$('teacher').value;
    const teacher=activeTeacher();
    $('sem').value=defaultSemester();
    $('course').replaceChildren(new Option('Seleccionar curso',''));
    if(teacher)courses.forEach((c,i)=>{if(teacher.course(c))$('course').add(new Option(c.label,String(i)));});
    $('course').disabled=!teacher;invalidate();
    if(teacher?.assignments.size){$('dash-sem').value=$('sem').value;showStage('dashboard');renderDashboard();status('Perfil seleccionado: '+teacher.name+'. Selecciona un curso y asignatura.');}else{showStage('teacher');status(teacher?'Sin asignaciones verificadas para '+teacher.name+'. Puedes elegir otro perfil.':'Selecciona un profesor.');}
  };
  $('course').onchange=()=>{invalidate();}; $('sem').onchange=$('course').onchange;
  $('sub').onchange=()=>{searched=null;$('actions').hidden=true;$('form').hidden=true;};
  function documents(){
    const found=[], seen=new Set();
    function visit(d){if(!d||seen.has(d))return;seen.add(d);found.push(d);for(const f of d.querySelectorAll('iframe,frame')){try{visit(f.contentDocument);}catch(_){}}}
    visit(document);return found;
  }
  const isYear=e=>e.id==='fAnoEscolar'||e.name==='fAnoEscolar';
  const outside=(root,sel)=>Array.from(root.querySelectorAll(sel)).filter(e=>!panel.contains(e)&&!isYear(e));
  const widgetSelector='.chosen-container,.chzn-container,.select2-container,[role="combobox"],.ui-selectmenu-button';
  const cleanLabel=t=>norm(t).replace(/\s*[:：]\s*$/,'').replace(/\s*\(\s*\*\s*\)\s*$/,'').trim();
  function anchored(d,label){
    const form=d.querySelector('#form_notas_') || d.querySelector('form:has(#tes-nivel)');
    if(cleanLabel(label)==='tipo ensenanza') return d.querySelector('#tes-nivel');
    if(form){for(const l of form.querySelectorAll('label')){if(cleanLabel(l.textContent)!==cleanLabel(label))continue;const group=l.closest('.control-group');const e=group?.querySelector('.controls select, select');if(e)return e;}}
    const target=cleanLabel(label);
    const labels=outside(d,'td,th,label,span,div').filter(e=>visible(e)&&cleanLabel(e.textContent)===target);
    for(const l of labels){
      const cell=l.closest('td,th')||l;
      const right=cell.nextElementSibling;
      if(right){const native=outside(right,'select');if(native.length===1)return native[0];const w=outside(right,widgetSelector).filter(visible);if(w.length)return w[0];}
      const row=cell.closest('tr');if(row){const native=outside(row,'select');if(native.length===1)return native[0];const w=outside(row,widgetSelector).filter(visible);if(w.length)return w[0];}
      const r=l.getBoundingClientRect();
      const candidates=outside(d,'select,'+widgetSelector).filter(visible).filter(e=>{const q=e.getBoundingClientRect();return q.left>=r.right-3&&q.left-r.right<600&&Math.abs((q.top+q.bottom-r.top-r.bottom)/2)<22;}).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
      if(candidates.length)return candidates[0];
    }
    return null;
  }
  function workDoc(){return document.querySelector('#tes-nivel') ? document : null;}
  const nativeSelect=e=>e?.tagName==='SELECT';
  function selectedText(e){return nativeSelect(e)?e.selectedOptions[0]?.textContent:e?.querySelector('.chosen-single span,.chzn-single span,.select2-selection__rendered,.select2-chosen')?.textContent||e?.textContent;}
  function widgetOptions(e){const d=e.ownerDocument;const local=outside(e,'li.active-result,li.select2-results__option,[role="option"],li.select2-result-selectable').filter(visible);return local.length?local:outside(d,'.select2-drop-active .select2-result-selectable,.select2-container--open .select2-results__option,.ui-selectmenu-open [role="option"]').filter(visible);}
  function openWidget(e){(e.querySelector('.chosen-single,.chzn-single,.select2-selection,.select2-choice,[role="combobox"]')||e).click();}
  function closeWidget(e){const w=e.ownerDocument.defaultView;e.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',keyCode:27,which:27,bubbles:true}));if(widgetOptions(e).length)openWidget(e);}
  function diagnostic(){return documents().map((d,i)=>'Documento '+(i+1)+' | '+d.location.pathname+' | '+outside(d,'select').map(e=>(e.id||e.name||'sin id')+' [actual: '+e.value+']: '+Array.from(e.options).slice(0,6).map(o=>o.textContent.trim()).join(' / ')).join(' ; ')+' | marcos: '+d.querySelectorAll('iframe,frame').length).join('\n').slice(0,2400);}

  // Wait for DOM changes, with polling for changes that do not emit mutations.
  const wait=(fn,msg,ms=60000)=>new Promise((resolve,reject)=>{
    let observer,interval,timer,done=false;
    function finish(error,value){if(done)return;done=true;observer?.disconnect();clearInterval(interval);clearTimeout(timer);error?reject(error):resolve(value);}
    function check(){if(done)return;try{const value=fn();if(value)finish(null,value);}catch(e){finish(e);}}
    observer=new MutationObserver(check);observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
    interval=setInterval(check,200);timer=setTimeout(()=>finish(Error(msg)),ms);check();
  });
  const ids=['tes-nivel','tes-nivel1','tes-nivel2','tes-nivel3','id_periodo'];
  const fieldLabels=['Tipo enseñanza','Grados','Cursos','Asignaturas','Periodo'];
  const actualOptions=e=>Array.from(e?.options||[]).filter(o=>!o.disabled&&o.value&&!/^(seleccione|sin datos para mostrar|cargando)(?:[. ]*)$/.test(norm(o.textContent)));
  const ready=e=>e&&!e.disabled&&actualOptions(e).length>0;
  function snapshot(id){const e=document.getElementById(id);return {e,html:e?.innerHTML,value:e?.value};}
  function changed(old,id){const e=document.getElementById(id);return e!==old.e||e?.innerHTML!==old.html||e?.value!==old.value;}
  // A usable, stable target is authoritative. Global AJAX/spinner can stay active.
  async function stable(fn,msg,quiet=900){let since=0,last=null;return wait(()=>{const e=fn();if(!e){since=0;last=null;return null;}const sig=e.nodeType===1?(e.tagName==='SELECT'?JSON.stringify([e.id,e.disabled,e.value,Array.from(e.options).map(o=>[o.value,o.textContent,o.disabled])]):e.tagName+'|'+e.id+'|'+e.textContent):String(e);if(sig!==last){last=sig;since=Date.now();return null;}return Date.now()-since>=quiet?e:null;},msg);}
  const codeMatch=(o,c)=>new RegExp('^'+c+'(?:\\s*[:.\\-–]|\\s|$)').test(norm(o.textContent),o)||String(o.value).trim()===c;
  function rowField(root,label,selector='select'){
    const target=norm(label);
    const clean=t=>norm(t).replace(/\s*[:：]\s*$/,'').replace(/\s*\(\s*\*\s*\)\s*$/,'').trim();
    // Detect the native select behind Chosen/Select2, even when hidden.
    if(root===document && selector==='select'){const ids={'tipo ensenanza':'tes-nivel','grados':'tes-nivel1','cursos':'tes-nivel2','asignaturas':'tes-nivel3','periodo':'id_periodo'};return ids[target]?document.getElementById(ids[target]):anchored(document,label);}
    if(root.nodeType===9 && selector==='select') return anchored(root,label);
    for(const row of outside(root,'tr')){
      const cells=Array.from(row.children).filter(e=>e.matches('td,th'));
      if(cells.length<2) continue;
      if(clean(cells[0].textContent)===target){
        const e=Array.from(row.querySelectorAll(selector)).find(e=>!panel.contains(e));if(e)return e;
      }
    }
    for(const l of outside(root,'label')){
      if(norm(l.textContent).replace(/\s*\(\s*\*\s*\)\s*$/,'')!==target)continue;
      const e=(l.htmlFor?l.ownerDocument.getElementById(l.htmlFor):null)||l.closest('.control-group,.form-group')?.querySelector(selector)||l.parentElement?.querySelector(selector);
      if(e&&e.matches(selector)&&root.contains(e))return e;
    }
    return null;
  }
  function notify(e){const w=e.ownerDocument.defaultView;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));if(pageJQ()){const q=pageJQ()(e);q.trigger('chosen:updated').trigger('liszt:updated');if(q.data('select2'))q.trigger('change.select2');}}
  function setValue(e,v){if(!e)throw Error('Campo no encontrado');const w=e.ownerDocument.defaultView;const proto=e.tagName==='SELECT'?w.HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?w.HTMLTextAreaElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,v);notify(e);}
  // Select2 3.x handles mouseup on results; a plain click is not always enough.
  function mouse(el,type){const w=el.ownerDocument.defaultView;el.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,view:w,button:0,buttons:type==='mousedown'?1:0}));}
  function select2Instance(e){const jq=pageJQ();return jq&&jq.fn.select2&&jq(e).data('select2')?jq(e):null;}
  async function viaMenu(e,option,test){
    const d=e.ownerDocument, q=select2Instance(e), box=d.getElementById('s2id_'+e.id);
    if(!q&&!box)throw Error('No hay menú Select2 visible.');
    try{
      if(q)q.select2('open');else {const a=box.querySelector('.select2-choice,.select2-selection')||box;mouse(a,'mousedown');mouse(a,'mouseup');a.click();}
      const item=await wait(()=>Array.from(d.querySelectorAll('.select2-drop-active li.select2-result-selectable,.select2-container--open li.select2-results__option')).filter(visible).find(x=>!x.classList.contains('select2-disabled')&&test(norm(x.textContent),{textContent:x.textContent,value:''})), 'No apareció la opción en Select2.',4000);
      const target=item.querySelector('.select2-result-label')||item;
      mouse(target,'mousemove');mouse(target,'mousedown');mouse(target,'mouseup');
      // Only click if the menu is still open: mouseup may have already selected it.
      if(visible(item)&&e.value!==option.value)target.click();
      if(e.value!==option.value)throw Error('El menú no confirmó la selección.');
    }finally{if(q){try{q.select2('close');}catch(_){}}}
  }
  async function stableFor(fn,msg,ms,quiet=1000){let last=null,since=0;return wait(()=>{const e=fn();if(!e){last=null;since=0;return null;}const sig=JSON.stringify([e.id,e.value,e.disabled,Array.from(e.options||[]).map(o=>[o.value,o.textContent,o.disabled])]);if(sig!==last){last=sig;since=Date.now();return null;}return Date.now()-since>=quiet?e:null;},msg,ms);}
  async function choose(label,test){
    try {
      const index=fieldLabels.findIndex(l=>norm(l)===norm(label));
      const next=ids[index+1], nextLabel=fieldLabels[index+1];
      const findPair=()=>{const e=rowField(document,label);if(!ready(e))return null;const o=actualOptions(e).find(o=>test(norm(o.textContent),o));return o?{e,o}:null;};
      const initial=await wait(findPair,'No encontré una opción válida en '+label+'.');
      const desired=initial.o.textContent.trim();
      const matches=()=>{const e=rowField(document,label),o=e?.selectedOptions?.[0];return e&&o&&test(norm(o.textContent),o)?e:null;};
      // If the parent is already correct and its child is ready, do not disturb it.
      if(matches()&&(!next||ready(document.getElementById(next)))){
        if(next)await stableFor(()=>matches()&&ready(document.getElementById(next))?document.getElementById(next):null,'Selector dependiente inestable.',6000);
        return desired;
      }
      const methods=['menú Select2','evento change de jQuery','evento nativo change'];
      let lastError='';
      for(let attempt=0;attempt<methods.length;attempt++){
        const pair=await wait(findPair,'El selector '+label+' desapareció.',5000);
        const old=next?snapshot(next):null;
        const already=!!matches();
        let updated=false;
        const obs=new MutationObserver(records=>{if(!next)return;const child=document.getElementById(next);if(changed(old,next)||records.some(r=>child&&(r.target===child||child.contains(r.target))))updated=true;});
        obs.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
        try{
          status(label+': '+desired+'\nIntento '+(attempt+1)+'/3 · '+methods[attempt]);
          const e=pair.e, v=pair.o.value, jq=pageJQ();
          if(attempt===0&&!already){await viaMenu(e,pair.o,test);}
          else if(attempt<2&&jq){
            // Unnamespaced change reaches application listeners as well as Select2.
            e.value=v; jq(e).trigger('change');
          }else{
            e.value=v; e.dispatchEvent(new e.ownerDocument.defaultView.Event('change',{bubbles:true}));
          }
          await stableFor(matches,'NAPSIS no confirmó '+label+'.',4500,350);
          if(next){
            status(label+': '+desired+'\nEsperando '+nextLabel+'… (intento '+(attempt+1)+'/3)');
            await stableFor(()=>{const child=document.getElementById(next);return matches()&&ready(child)&&(updated||changed(old,next)||already)?child:null;},'No se cargó '+nextLabel+'.',attempt===2?24000:12000,1000);
          }
          return desired;
        }catch(err){lastError=err.message;console.warn('[Notas NayPsis] '+label+' intento '+(attempt+1),err);}
        finally{obs.disconnect();}
        // Re-read the live DOM before retrying. Never send another selection
        // while the dependent selector has already finished loading.
        if(next&&matches()&&ready(document.getElementById(next))&&(updated||changed(old,next)||already)){
          try{await stableFor(()=>matches()&&ready(document.getElementById(next))?document.getElementById(next):null,'Datos inestables.',3000);return desired;}catch(_){}
        }
        if(attempt<2){status('Reintentando '+label+'…\n'+lastError);await sleep(800);}
      }
      throw Error('NAPSIS no confirmó '+(next?nextLabel+' después de '+label:label)+' tras 3 intentos. '+lastError);
    }catch(err){throw Error(err.message+'\n'+diagnostic());}
  }
  function findButton(root,label){if(root===document)root=workDoc();if(!root)return null;const n=norm(label);return outside(root,'button,a,input[type=button],input[type=submit]').find(e=>visible(e)&&!e.disabled&&norm(e.value||e.textContent)===n);}
  const getCourse=()=>{if(!activeTeacher())throw Error('Selecciona un profesor.');if($('course').value==='')throw Error('Selecciona un curso.');const c=courses[Number($('course').value)];if(!c||!activeTeacher().course(c))throw Error('Curso no asignado al profesor.');return c;};
  function notifySync(kind){
    if(!searched||!currentMatches())return;
    const c=searched.course, detail={type:'naypsis-sync-signal-v1',module:'notas',kind,course:remote.year+'-'+c.code+'-'+c.level+'-'+c.letter};
    // Message contains only a course reference. No credentials or student data.
    try{if(window===window.top)window.dispatchEvent(new CustomEvent('naypsis-sync-signal-v1',{detail}));else window.top.postMessage(detail,'https://snd.napsis.cl');}catch(_){}
  }
  function currentMatches(){if(!searched)return false;const c=searched.course;return [['Tipo enseñanza',(t,o)=>!!o&&codeMatch(o,c.code)],['Grados',(t,o)=>gradeMatch(c,t,o)],['Cursos',t=>t===norm(c.letter)],['Asignaturas',t=>t===norm(searched.subject)],['Periodo',t=>t===norm(`Nro. ${searched.sem} (Semestre)`) ]].every(([label,test])=>{const e=rowField(document,label);return !!e&&test(norm(selectedText(e)),nativeSelect(e)?e.selectedOptions[0]:{textContent:selectedText(e),value:''});});}
  async function run(fn){if(busy)return;busy=true;saveAttempted=false;const controls=Array.from(panel.querySelectorAll('button,input,select,textarea')).filter(e=>!e.disabled&&e!==$('toggle'));controls.forEach(e=>e.disabled=true);try{await fn();}catch(e){if(stage==='loading')showStage(loaded?($('sub').options.length===1?'retry':'subject'):'course');status('DETENIDO: '+e.message+(saveAttempted?'\nSe pulsó Guardar; resultado no confirmado. Revisa NAPSIS antes de reintentar.':'\nNo se pulsó Guardar desde el script.'));console.warn('[NAPSIS notas]',e);}finally{controls.forEach(e=>e.disabled=false);$('sub').disabled=!loaded||$('sub').options.length===1;$('search').disabled=!loaded;$('load').disabled=!activeTeacher()||$('course').value===''||!$('sem').value;$('course').disabled=!activeTeacher();$('toggle').disabled=false;$('teacher').disabled=false;busy=false;}}
  async function loadCourse(){
    const preferred=quickSubject;quickSubject=null;const c=getCourse();if(!$('sem').value)throw Error('Selecciona un semestre.');loaded=null;searched=null;showStage('loading');$('actions').hidden=true;$('form').hidden=true;$('sub').replaceChildren(new Option('Cargando...',''));
    status('Seleccionando tipo de enseñanza…');await choose('Tipo enseñanza',(t,o)=>!!o&&codeMatch(o,c.code));
    status('Seleccionando grado…');await choose('Grados',(t,o)=>gradeMatch(c,t,o));
    status('Seleccionando curso…');await choose('Cursos',t=>t===norm(c.letter));
    const e=await wait(()=>{const el=rowField(document,'Asignaturas');return el&&!el.disabled&&(!nativeSelect(el)||Array.from(el.options).some(o=>o.value&&!['seleccione','sin datos para mostrar'].includes(norm(o.textContent))))?el:null;},'No se cargaron las asignaturas.');
    let subjects;if(nativeSelect(e)){subjects=Array.from(e.options).filter(o=>o.value&&!o.disabled&& !['seleccione','sin datos para mostrar'].includes(norm(o.textContent))).map(o=>o.textContent.trim());}else{openWidget(e);subjects=(await wait(()=>{const o=widgetOptions(e);return o.length?o:null;},'No se abrió el menú de asignaturas.')).map(o=>o.textContent.trim());closeWidget(e);}
    const teacher=activeTeacher();
    const allowed=[...new Set(subjects.filter(name=>teacherAllows(teacher,name,c)))];
    $('sub').replaceChildren(new Option('Seleccionar asignatura',''));
    if(!allowed.length)throw Error('No se encontraron asignaturas autorizadas por el perfil de '+teacher.name+'. Asignaturas disponibles: '+subjects.join(' / '));
    if(allowed.length===1){$('sub').replaceChildren(new Option(allowed[0],allowed[0]));$('sub').value=allowed[0];}
    else for(const name of allowed)$('sub').add(new Option(name,name));
    loaded={course:c,sem:$('sem').value,teacher:$('teacher').value};if(dashPreferred!==null){const matches=allowed.filter(n=>dashGroup($('teacher').value,n)===dashPreferred);if(matches.length!==1){showStage('dashboard');renderDashboard();status('Asignatura no disponible o ambigua en este curso.');return;}$('sub').value=matches[0];await searchNotes();return;}const same=preferred&&allowed.find(name=>subjectKey(name)===subjectKey(preferred));if(allowed.length===1||same){if(same)$('sub').value=same;await searchNotes();}else{showStage('subject');status('Curso cargado. Selecciona la asignatura y pulsa Buscar.');}
  }
  $('load').onclick=()=>run(loadCourse);
  function noGrades(){const d=workDoc();if(!d)return false;const phrase='no existen calificaciones configuradas para la asignatura en el periodo seleccionado';return outside(d,'div,span,p,td').some(e=>visible(e)&&norm(e.textContent).includes(phrase)&&!Array.from(e.children).some(c=>visible(c)&&norm(c.textContent).includes(phrase)));}
  // The subject can appear selected without the application loading periods.
  async function subjectAndPeriod(subject,periodTest){
    const subjectTest=t=>t===norm(subject);
    const pair=()=>{const e=document.getElementById('tes-nivel3');const o=actualOptions(e).find(o=>subjectTest(norm(o.textContent)));return e&&!e.disabled&&o?{e,o}:null;};
    const correct=()=>{const e=document.getElementById('tes-nivel3');return e&&subjectTest(norm(selectedText(e)));};
    const periodReady=()=>{const e=document.getElementById('id_periodo');return correct()&&ready(e)&&actualOptions(e).some(o=>periodTest(norm(o.textContent)))?e:null;};
    const awaitPeriod=(ms)=>stableFor(periodReady,'El semestre solicitado aún no aparece.',ms,1000);
    if(periodReady()){await awaitPeriod(4000);return;}
    const methods=['Selección real en Select2','API Select2 con evento change','Evento change con datos de asignatura','Evento nativo change'];
    for(let i=0;i<methods.length;i++){
      if(periodReady()){await awaitPeriod(4000);return;}
      status('Asignatura: '+subject+'\n'+methods[i]+' ('+(i+1)+'/4)');
      try{
        const {e,o}=await wait(pair,'No encontré la asignatura solicitada.',10000);
        const jq=pageJQ(),q=select2Instance(e),v=o.value;
        if(i===0){
          // Select2 3.x may suppress selection of the already selected item.
          // Clear only this subject, never grades or the school year.
          if(e.value===v){
            const placeholder=Array.from(e.options).find(x=>!x.disabled&&norm(x.textContent)==='seleccione');
            if(q){q.select2('val',placeholder?placeholder.value:'',false);}
            else if(placeholder){e.value=placeholder.value;}
            await sleep(250);
          }
          const live=await wait(pair,'Asignatura no disponible tras preparar menú.',5000);
          await viaMenu(live.e,live.o,subjectTest);
        }else if(i===1&&q){
          // Select2 3.x: third argument explicitly requests a change event.
          q.select2('val',v,true);
          if(e.value!==v)e.value=v;
          q.trigger('change');
        }else if(i===2&&jq){
          e.value=v;
          const event=jq.Event('change',{val:v,added:{id:v,text:o.textContent.trim()}});
          jq(e).trigger(event);
        }else{
          e.value=v;e.dispatchEvent(new e.ownerDocument.defaultView.Event('change',{bubbles:true}));
        }
        status('Asignatura: '+subject+'\nEsperando opciones reales de semestre ('+(i+1)+'/4)…');
        await awaitPeriod(i===3?18000:10000);return;
      }catch(err){console.warn('[Notas NayPsis] Periodo intento '+(i+1),err);}
    }
    // Manual recovery is possible without restarting or losing the panel state.
    status('NAPSIS no cargó los semestres automáticamente.\nSelecciona manualmente '+subject+' en el selector de Asignaturas de NAPSIS (o abre Periodo).\nEl script continuará cuando aparezca el semestre solicitado.');
    try{await awaitPeriod(60000);}catch(err){throw Error('No se cargó el semestre para '+subject+'. Revisa los selectores o vuelve a intentar.\n'+diagnostic());}
  }
  async function searchNotes(){
    if(!loaded||!$('sub').value||loaded.teacher!==$('teacher').value||!teacherAllows(activeTeacher(),$('sub').value,loaded.course))throw Error('Selecciona una asignatura disponible para el profesor.');searched=null;$('actions').hidden=true;$('form').hidden=true;
    const subject=$('sub').value,sem=$('sem').value;showStage('loading');
    const periodTest=t=>new RegExp('^nro\\.?\\s*'+sem+'\\s*\\(semestre\\)$').test(t);
    await subjectAndPeriod(subject,periodTest);
    await choose('Periodo',periodTest);
    const b=await wait(()=>findButton(document,'Buscar'),'No encontré Buscar.');
    const previousTable=gradeGrid()?.table||null;
    rememberContext({teacher:loaded.teacher,course:loaded.course.label,subject,sem});status('Buscando calificaciones…');b.click();await sleep(700);
    await stable(()=>findButton(document,'Agregar calificación')||findButton(document,'Creación de calificaciones'),'No se detectó el menú de resultados.');
    searched={course:loaded.course,subject,sem};if(!currentMatches())throw Error('La selección actual de NAPSIS no coincide con la solicitada.');
    showStage('actions');await openDefaultGrid(previousTable);
  }
  $('search').onclick=()=>run(searchNotes);
  $('retry-search').onclick=()=>run(searchNotes);
  $('create').onclick=()=>{if(!allowWorkspaceChange('form'))return;if(!currentMatches()){status('La selección de NAPSIS cambió. Busca nuevamente.');return;}showStage('form');$('name').focus();status('Completa los datos de la nueva evaluación.');};
  function dialog(){const d=workDoc();if(!d)return null;return outside(d,'.ui-dialog,[role=dialog],.modal').find(e=>visible(e)&&norm(e.textContent).includes('agregar calificacion')&&rowField(e,'Nombre','input:not([type=hidden])'));}
  function put(root,label,value,selector,optional=false){const e=rowField(root,label,selector);if(!e){if(optional&&!value)return;throw Error('No encontré el campo '+label+' en la ventana de NAPSIS.');}if(e.tagName==='SELECT'){const opt=Array.from(e.options).find(o=>norm(o.textContent)===norm(value));if(!opt)throw Error('Opción no disponible: '+value);setValue(e,opt.value);}else{setValue(e,value);if(e.value!==value)throw Error('El campo '+label+' no aceptó el valor.');}return e;}
  function duplicateCount(name){const d=workDoc();if(!d)throw Error('No se encontró el formulario de notas.');return outside(d,'td,th').filter(e=>visible(e)&&!e.closest('.ui-dialog,[role=dialog],.modal')&&norm(e.textContent)===norm(name)).length;}
  $('prepare').onclick=()=>run(async()=>{
    if(!panel.classList.contains('nn-collapsed'))$('toggle').click();
    if(!currentMatches())throw Error('El curso, asignatura o semestre de NAPSIS cambió. Busca nuevamente.');
    const name=$('name').value.trim(),date=$('date').value,coef=$('coef').value,order=$('order').value;
    if(!name||!date||!Number.isInteger(Number(coef))||Number(coef)<1)throw Error('Completa nombre, fecha y coeficiente entero positivo.');
    if(order&&(!Number.isInteger(Number(order))||Number(order)<1))throw Error('El orden debe ser un entero positivo.');
    const saveKey='nn-save-pending:'+JSON.stringify([searched.course.label,searched.subject,searched.sem,name.toLowerCase()]);
    if(sessionStorage.getItem(saveKey))throw Error('Ya se intentó guardar esta evaluación. Comprueba el listado de NAPSIS antes de repetir. Si no aparece, cierra esta pestaña y vuelve a abrir NAPSIS.');
    let d=dialog();if(!d){let add=findButton(document,'Agregar calificación');if(!add){const tab=findButton(document,'Creación de calificaciones');if(!tab)throw Error('No encontré Creación de calificaciones.');tab.click();add=await wait(()=>findButton(document,'Agregar calificación'),'No encontré Agregar calificación.');}add.click();d=await stable(dialog,'No encontré la ventana Agregar calificación.');}
    put(d,'Nombre',name,'input:not([type=hidden])');put(d,'Tipo de calificación',$('type').value,'select');await sleep(250);
    put(d,'Coeficiente',coef,'input:not([type=hidden])');const dateField=rowField(d,'Fecha evaluación','input:not([type=hidden])');if(!dateField)throw Error('No encontré Fecha evaluación.');
    const [y,m,day]=date.split('-');let formatted=dateField.type==='date'?date:`${day}/${m}/${y}`;
    const w=dateField.ownerDocument.defaultView,jq=pageJQ(),q=jq?jq(dateField):null;
    const chosenDate=new w.Date(Number(y),Number(m)-1,Number(day));
    dateField.focus();
    setValue(dateField,formatted);
    let dateMode='eventos nativos';
    if(q){
      // Bootstrap datepicker and jQuery UI expose different APIs.
      const host=q.data('datepicker')?q:q.closest('.date,.input-append,.input-group').filter(function(){return !!jq(this).data('datepicker');}).first();
      const instance=host.length?host.data('datepicker'):null;
      if(instance&&typeof jq.fn.datepicker==='function'){
        if(q.hasClass('hasDatepicker')||instance.dpDiv){
          q.datepicker('setDate',chosenDate);
          const settings=q.datepicker('option');
          if(typeof settings.onSelect==='function')settings.onSelect.call(dateField,dateField.value,instance);
          dateMode='jQuery UI';
        }else{
          host.datepicker('update',chosenDate);
          host.datepicker('setDate',chosenDate);
          dateMode='Bootstrap datepicker';
        }
      }
      // Legacy NAPSIS validators may listen to changeDate rather than input.
      q.trigger(jq.Event('changeDate',{date:chosenDate,dates:[chosenDate]}));
      q.trigger('change');q.trigger('keyup');q.trigger('focusout');
      const form=q.closest('form');
      const validator=form.length?form.data('validator'):null;
      if(validator&&typeof validator.element==='function'&&validator.element(dateField)===false)throw Error('El validador de NAPSIS rechazó la fecha. Selecciónala desde el calendario antes de guardar.');
    }
    dateField.blur();
    await sleep(500);
    console.info('[Notas NayPsis] Fecha:',dateMode,dateField.value);
    if(!dateField.value)throw Error('NAPSIS no aceptó la fecha.');
    put(d,'Estado',$('state').value,'select');put(d,'Descripción',$('desc').value,'input:not([type=hidden]),textarea',true);put(d,'Orden',order,'input:not([type=hidden])',true);
    if(!currentMatches())throw Error('El contexto cambió antes de guardar.');
    d=dialog();if(!d)throw Error('El formulario se cerró antes de guardar.');
    const checks=[['Nombre',name,'input:not([type=hidden])'],['Tipo de calificación',$('type').value,'select'],['Coeficiente',coef,'input:not([type=hidden])'],['Estado',$('state').value,'select'],['Descripción',$('desc').value,'input:not([type=hidden]),textarea'],['Orden',order,'input:not([type=hidden])']];
    for(const [label,expected,selector] of checks){const e=rowField(d,label,selector);if(!e&&['Descripción','Orden'].includes(label)&&!expected)continue;if(!e||norm(e.tagName==='SELECT'?selectedText(e):e.value)!==norm(expected))throw Error('No se pudo verificar '+label+' antes de guardar.');}
    const actualDate=rowField(d,'Fecha evaluación','input:not([type=hidden])')?.value?.trim();
    if(![date,`${day}/${m}/${y}`,`${day}-${m}-${y}`,`${Number(day)}/${Number(m)}/${y}`].includes(actualDate))throw Error('La fecha no coincide con la solicitada: '+actualDate);
    const finalDateField=rowField(d,'Fecha evaluación','input:not([type=hidden])');
    const dateGroup=finalDateField.closest('.control-group,.form-group,tr');
    const dateError=finalDateField.getAttribute('aria-invalid')==='true'||(dateGroup&&Array.from(dateGroup.querySelectorAll('.help-block,.help-inline,.error,.invalid-feedback,label.error')).some(e=>visible(e)&&/campo requerido|obligatorio|fecha invalida|required/.test(norm(e.textContent))));
    if(dateError)throw Error('NAPSIS todavía marca la fecha como inválida. No se pulsará Guardar. Selecciona la fecha en el calendario y revisa el formulario.');
    const save=await wait(()=>{const modal=dialog();if(!modal)return null;const candidates=outside(modal,'button,a,input[type=button],input[type=submit]').filter(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&norm(e.value||e.textContent)==='guardar');return candidates.length===1?candidates[0]:null;},'No encontré un botón Guardar único dentro del formulario.',10000);
    if(!currentMatches()||!dialog()?.contains(save))throw Error('El contexto o el formulario cambió antes de guardar.');
    const previousCount=duplicateCount(name);
    if(previousCount>0&&!confirm('Ya existe una evaluación llamada '+name+'. ¿Crear otra con el mismo nombre?'))return;
    sessionStorage.setItem(saveKey,'1');saveAttempted=true;
    status('Formulario verificado. Pulsando Guardar…');save.click();
    status('Guardar pulsado. Esperando confirmación de NAPSIS. Si solicita autenticación, complétala manualmente.');
    await wait(()=>!dialog()&&currentMatches()&&duplicateCount(name)>previousCount,'No se pudo confirmar la creación de '+name+'.',60000);
    sessionStorage.removeItem(saveKey);
    notifySync('evaluacion_confirmada');
    showStage('actions');status('Evaluación guardada y encontrada en NAPSIS: '+name+'. Puedes crear otra evaluación.');
    $('name').value='';$('desc').value='';$('order').value='';
    if(panel.classList.contains('nn-collapsed'))$('toggle').click();
    await openDefaultGrid();
  });
  // Local XLSX reader: ZIP central directory + browser-native deflate, no external scripts.
  async function readWorkbook(file){
    if(!file||!file.name.toLowerCase().endsWith('.xlsx'))throw Error('Selecciona un archivo .xlsx.');
    if(file.size>20000000)throw Error('Archivo demasiado grande (máximo 20 MB).');
    const b=await file.arrayBuffer(),v=new DataView(b),u=new Uint8Array(b),dec=new TextDecoder();
    let end=-1;for(let i=b.byteLength-22;i>=Math.max(0,b.byteLength-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===b.byteLength){end=i;break;}
    if(end<0)throw Error('No es un XLSX ZIP válido.');
    const count=v.getUint16(end+10,true),entries=new Map();let pos=v.getUint32(end+16,true);
    for(let i=0;i<count;i++){if(v.getUint32(pos,true)!==0x02014b50)throw Error('ZIP no compatible.');const n=v.getUint16(pos+28,true),x=v.getUint16(pos+30,true),c=v.getUint16(pos+32,true);entries.set(dec.decode(u.slice(pos+46,pos+46+n)),{method:v.getUint16(pos+10,true),size:v.getUint32(pos+20,true),raw:v.getUint32(pos+24,true),offset:v.getUint32(pos+42,true)});pos+=46+n+x+c;}
    async function xml(path,optional=false){const e=entries.get(path);if(!e){if(optional)return null;throw Error('No se encontró '+path);}
      if(e.raw>30000000)throw Error('Contenido XLSX demasiado grande.');const o=e.offset;if(v.getUint32(o,true)!==0x04034b50)throw Error('Entrada ZIP inválida.');const start=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);let bytes=u.slice(start,start+e.size);
      if(e.method===8){if(typeof DecompressionStream==='undefined')throw Error('Chrome no admite descompresión XLSX.');bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());}else if(e.method!==0)throw Error('Compresión XLSX no compatible.');
      if(bytes.length!==e.raw)throw Error('Entrada XLSX incompleta.');const d=new DOMParser().parseFromString(dec.decode(bytes),'application/xml');if(d.querySelector('parsererror'))throw Error('XML inválido en '+path);return d;
    }
    const all=(d,n)=>Array.from(d?.getElementsByTagNameNS('*',n)||[]),text=(e,n)=>all(e,n).map(t=>t.textContent).join('');
    const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels'),ss=await xml('xl/sharedStrings.xml',true),shared=all(ss,'si').map(e=>text(e,'t'));
    const paths=new Map(all(rels,'Relationship').map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));
    const result=[];
    for(const sh of all(wb,'sheet')){const rid=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=paths.get(rid);if(!target)continue;
      const path=new URL(target,'https://local.invalid/xl/workbook.xml').pathname.slice(1);const d=await xml(path);const rows=[];
      for(const row of all(d,'row')){const values=[];for(const cell of all(row,'c')){const letters=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];if(!letters)continue;let col=0;for(const ch of letters)col=col*26+ch.charCodeAt(0)-64;col--;if(col>500)continue;const type=cell.getAttribute('t'),val=text(cell,'v');values[col]=type==='s'?shared[Number(val)]??'':type==='inlineStr'?text(cell,'t'):type==='e'?'':val;}if(values.some(x=>String(x??'').trim()))rows.push(values);}
      result.push({name:sh.getAttribute('name'),rows});
    }if(!result.length)throw Error('No se encontraron hojas.');return result;
  }
  const nameTokens=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
  let paused=false, stopped=false;
  $('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Reanudar':'Pausar';};
  $('stop').onclick=()=>{stopped=true;paused=false;$('pause').disabled=true;$('stop').disabled=true;status('Deteniendo después de verificar la casilla actual…');};
  function gradeGrid(){
    for(const table of outside(document,'table').filter(visible)){
      for(const header of Array.from(table.rows).filter(visible)){
        const cells=Array.from(header.cells);if(cells.some(c=>c.colSpan!==1||c.rowSpan!==1))continue;
        const student=cells.findIndex(c=>/^(alumno|alumnos|estudiante|nombre del alumno)$/.test(norm(c.textContent)));if(student<0)continue;
        const cols=cells.map((c,i)=>{const label=norm(c.textContent);const m=label.match(/^nt\s*(\d+)(?:\s|$)/);return m?{i,name:'NT'+m[1]}:null;}).filter(Boolean);if(!cols.length||new Set(cols.map(c=>c.name)).size!==cols.length)continue;
        const rows=Array.from(table.rows).filter(r=>r!==header&&visible(r)&&r.cells.length===cells.length&&Array.from(r.cells).every(c=>c.colSpan===1&&c.rowSpan===1)&&r.cells[student].textContent.trim()&&cols.some(c=>r.cells[c.i].querySelector('input:not([type=hidden])')));
        if(rows.length)return {table,cols,rows,student};
      }
    }return null;
  }
  function gridDiagnostic(){return outside(document,'table').filter(visible).map(t=>Array.from(t.rows).slice(0,3).map(r=>Array.from(r.cells).filter(c=>c.tagName==='TH').map(c=>norm(c.textContent)).join(' / ')).filter(Boolean).join(' | ')).filter(Boolean).slice(0,6).join('\n')||'No hay encabezados de tablas visibles.';}
  async function ensureGradeGrid(){
    if(!currentMatches())throw Error('El contexto cambió.');
    if(dialog())throw Error('Cierra el formulario de creación primero.');
    let g=gradeGrid();if(g)return g;
    if(noGrades())throw Error('No existen evaluaciones configuradas. Crea una nota primero.');
    for(let attempt=1;attempt<=2;attempt++){
      status('Abriendo pestaña Notas… intento '+attempt+'/2');
      const b=await wait(()=>findButton(document,'Notas'),'No encontré la pestaña Notas.',15000);
      b.click();
      try{const result=await wait(()=>{if(!currentMatches())throw Error('El contexto cambió.');return gradeGrid()||(noGrades()?'empty':null);},'La tabla todavía no está disponible.',attempt===1?15000:45000);if(result==='empty')throw Error('Sin evaluaciones configuradas. Crea una nota primero.');return result;}catch(e){if(!currentMatches()||noGrades())throw e;}
    }
    throw Error('No apareció la tabla de alumnos después de abrir Notas. Minimiza el panel y comprueba si NAPSIS muestra la nómina. Encabezados detectados:\n'+gridDiagnostic());
  }
  function targetInput(row,col){const cell=row.cells[col];if(!cell)return null;const inputs=Array.from(cell.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio])')).filter(e=>visible(e)&&!e.disabled&&!e.readOnly);return inputs.length===1?inputs[0]:null;}
  function parseGrade(v){let t=String(v??'').trim().replace(',','.');if(/^\d{2}$/.test(t))t=String(Number(t)/10);if(!/^\d(?:\.\d+)?$/.test(t))return null;const n=Number(t);return n>=1&&n<=7&&Math.abs(n*10-Math.round(n*10))<1e-7?Math.round(n*10):null;}
  // Read-only dashboard: session-memory snapshots, never stores pupil names or grades.
  const dashCache=new Map();
  const dashKey=(teacher,c,sem,group)=>JSON.stringify([teacher,c.label,sem,group]);
  const dashGroup=(teacher,subject)=>teachers[teacher]?.subjects.findIndex(g=>g.some(a=>subjectKey(a)===subjectKey(subject)))??-1;
  const dashTitle=(teacher,i)=>teachers[teacher].subjects[i][0];
  function renderDashboard(quick=false){
    quick=quick===true;const teacher=$('teacher').value,t=activeTeacher(),sem=$(quick?'sem':'dash-sem').value,root=$(quick?'quick-cards':'dash-cards');root.replaceChildren();if(!t)return;
    let checked=0,total=0,filled=0,slots=0;
    for(const [idx,c] of courses.entries()){if(!t.course(c))continue;const card=document.createElement('article');card.className='dash-card';const active=currentMatches()&&searched.course===c&&searched.sem===sem;if(active)card.classList.add('dash-active');const title=document.createElement('h3');title.textContent=c.label+(active?' · Activo':'');card.append(title);
      t.subjects.forEach((aliases,i)=>{const roles=t.assignments.get(courseKey(c))?.get(i);if(!roles)return;total++;const data=dashCache.get(dashKey(teacher,c,sem,i));const item=document.createElement('div');item.className='dash-item';const selected=active&&dashGroup(teacher,searched.subject)===i;if(selected)item.classList.add('dash-selected');const name=document.createElement('b');name.textContent=dashTitle(teacher,i)+(roles.has('P')?' · Principal':roles.has('S')?' · Secundario':' · Rol no identificado');item.append(name);const info=document.createElement('div');info.className='dash-info';
        if(data){checked++;if(data.slots){filled+=data.filled;slots+=data.slots;const pct=Math.round(data.filled/data.slots*100);info.textContent=`${data.cols} evaluaciones · ${data.rows} alumnos · ${data.filled}/${data.slots} casillas válidas · ${data.slots-data.filled} pendientes (${pct}%)`;const bar=document.createElement('div');bar.className='dash-bar';const fill=document.createElement('span');fill.style.width=pct+'%';bar.append(fill);item.append(info,bar);}else{info.textContent=data.empty?'Sin evaluaciones configuradas':'Sin casillas editables verificables';item.append(info);}const time=document.createElement('div');time.className='dash-info';time.textContent='Consultado: '+new Date(data.at).toLocaleTimeString('es-CL');item.append(time);}else{info.textContent='Sin consultar';item.append(info);}
        const b=document.createElement('button');b.type='button';b.textContent=selected?'Actualizar avance':data?'Abrir':'Consultar y abrir';b.onclick=()=>openDashboardAssignment(idx,i,sem);item.append(b);card.append(item);});root.append(card);}
    $(quick?'quick-summary':'dash-summary').textContent=`${checked} de ${total} asignaturas-curso consultadas`+(slots?` · ${filled}/${slots} casillas válidas en consultas realizadas`:'');if(!quick)$('dash-current').hidden=!currentMatches();
  }
  function dashSnapshot(){if(!currentMatches())return false;const key=$('teacher').value,group=dashGroup(key,searched.subject);if(group<0)return false;const g=gradeGrid();let data;if(g){let slots=0,filled=0;for(const row of g.rows)for(const col of g.cols){const e=targetInput(row,col.i);if(!e)continue;slots++;if(parseGrade(e.value)!==null)filled++;}data={cols:g.cols.length,rows:g.rows.length,slots,filled,at:Date.now()};}else if(noGrades()){data={empty:true,at:Date.now()};}else return false;dashCache.set(dashKey(key,searched.course,searched.sem,group),data);if(['actions','form','import','grid'].includes(stage))renderDashboard(true);return true;}
  function dashShow(){if(busy)return;$('dash-sem').value=$('sem').value;showStage('dashboard');renderDashboard();status('Elige un curso y asignatura para consultar.');}
  $('dashboard-course').onclick=dashShow;$('dash-sem').onchange=renderDashboard;
  async function dashRead(){if(!currentMatches())throw Error('Contexto no confirmado.');if(!gradeGrid()&&!noGrades())await ensureGradeGrid();return dashSnapshot();}
  $('dash-current').onclick=()=>run(async()=>{if(!currentMatches())throw Error('No hay curso activo.');await dashRead();renderDashboard();status('Consulta del curso actual finalizada.');});
  // Dashboard navigation: keep an active draft intact and move to the result after rendering.
  function dashboardTarget(){
    const message=$('status').textContent;
    if(stage==='grid')return $('grid');
    if(stage==='actions'&&noGrades())return $('actions');
    if(/^(DETENIDO:|No se pudo abrir)/.test(message))return $('status');
    if(stage==='actions')return $('actions');
    return $('status');
  }
  function revealDashboardTarget(){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if($('body').hidden)return;
      const target=dashboardTarget();if(!target||target.hidden)return;
      const heading=target.querySelector('h2')||target;
      heading.setAttribute('tabindex','-1');
      heading.focus({preventScroll:true});
      target.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'});
    }));
  }
  async function openDashboardAssignment(idx,group,sem){
    if(busy)return;
    const same=currentMatches()&&searched.course===courses[idx]&&searched.sem===sem&&dashGroup($('teacher').value,searched.subject)===group;
    // Check drafts BEFORE run() temporarily disables the inputs.
    const preserve=!!(same&&stage==='grid'&&ff&&ff.context===JSON.stringify(searched)&&ff.cells.flat().some(c=>!c.input.disabled&&!ffIgnored(c.input.value)));
    if(!preserve&&stage!=='actions'&&!allowWorkspaceChange('actions'))return;
    await run(()=>dashOpen(idx,group,sem,preserve));
    revealDashboardTarget();
  }
  async function dashOpen(idx,group,sem,preserve=false){
    const teacher=$('teacher').value,t=activeTeacher(),c=courses[idx];if(!t?.course(c)||!t.assignments.get(courseKey(c))?.has(group))throw Error('Asignatura fuera del perfil de este curso.');
    if(currentMatches()&&searched.course===c&&searched.sem===sem&&dashGroup(teacher,searched.subject)===group){
      if(preserve&&stage==='grid'&&ff&&ff.context===JSON.stringify(searched)){
        await dashRead();status('Avance actualizado desde NAPSIS. Se conserva el borrador de la planilla.');return;
      }
      await openDefaultGrid();return;
    }
    if(!confirm('Se cambiará la consulta de NAPSIS. Verifica que no tengas notas o promedios sin guardar. ¿Continuar?'))return;
    $('course').value=String(idx);$('sem').value=sem;invalidate();quickSubject=null;
    // Reuse tested navigation, but choose the requested subject from the actual available options.
    dashPreferred=group;try{await loadCourse();}finally{dashPreferred=null;}
    if(!currentMatches()||searched.course!==c||searched.sem!==sem||dashGroup(teacher,searched.subject)!==group){showStage('dashboard');renderDashboard();status('La asignatura solicitada no está disponible o no se confirmó.');return;}
    // searchNotes already opens the verified grid and updates the dashboard.
    renderDashboard(true);
  }
  let workbook=[],reviewPlan=null;
  function clearReview(){$('progress').hidden=true;$('review').hidden=true;$('review').replaceChildren();$('apply').hidden=true;reviewPlan=null;}
  function renderMappings(){
    clearReview();const box=$('mappings');box.replaceChildren();const sheet=workbook[Number($('sheet').value)],g=gradeGrid();if(!sheet||!g||$('student-col').value==='')return;
    const n=Number($('student-col').value);const used=new Set();
    sheet.rows[0].forEach((h,i)=>{if(i===n||!String(h??'').trim())return;
      const label=document.createElement('label');label.textContent=String(h);const sel=document.createElement('select');sel.dataset.source=String(i);sel.add(new Option('No importar',''));
      for(const col of g.cols)sel.add(new Option(col.name,String(col.i)));
      const num=norm(h).match(/^(?:nota|nt)\s*0*(\d+)$/)?.[1];const hit=g.cols.filter(c=>norm(c.name)===norm(h)||(num&&norm(c.name).match(/^nt\s*0*(\d+)$/)?.[1]===num));
      if(hit.length===1&&!used.has(hit[0].i)){sel.value=String(hit[0].i);used.add(hit[0].i);}
      sel.onchange=clearReview;box.append(label,sel);
    });
    const maps=Array.from(box.querySelectorAll('select'));if(maps.length===1&&g.cols.length===1&&!maps[0].value)maps[0].value=String(g.cols[0].i);
  }
  function fillColumns(){clearReview();const sheet=workbook[Number($('sheet').value)];if(!sheet||sheet.rows.length<2)throw Error('La hoja debe contener encabezados y alumnos.');const headers=sheet.rows[0];$('student-col').replaceChildren(new Option('Seleccionar columna',''));headers.forEach((h,i)=>{if(String(h??'').trim())$('student-col').add(new Option(String(h),String(i)));});const n=headers.findIndex(h=>/^(estudiante|alumno|nombre|nombres|nombre completo)$/.test(norm(h)));if(n>=0)$('student-col').value=String(n);renderMappings();}
  $('import').onclick=()=>{if(!allowWorkspaceChange('import'))return;return run(async()=>{ $('import-form').insertBefore($('progress'),$('import-form').lastElementChild);await ensureGradeGrid();$('mappings').replaceChildren();clearReview();showStage('import');status('Elige Google Sheets o Excel y la evaluación de destino.');});};
  function resetSource(){clearReview();workbook=[];for(const id of ['sheet','student-col','mappings'])$(id).replaceChildren();}
  $('source').onchange=()=>{resetSource();$('sheets-source').hidden=$('source').value!=='sheets';$('excel-source').hidden=$('source').value!=='excel';$('file').value='';$('paste').value='';status('Carga las celdas del origen seleccionado.');};
  function parseTSV(raw,preserveRows=false){
    const rows=[];let row=[],cell='',quoted=false;
    raw=String(raw).replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
    for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;}else if(c==='"'&&cell===''){quoted=true;}else if(c==='\t'){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
    if(quoted)throw Error('Texto copiado incompleto. Copia nuevamente el rango.');row.push(cell);rows.push(row);if(preserveRows){if(raw.endsWith('\n')&&rows.at(-1).length===1&&rows.at(-1)[0]==='')rows.pop();return rows;}return rows.filter(r=>r.some(v=>v.trim()));
  }
  $('paste').oninput=()=>resetSource();
  $('paste').addEventListener('paste',e=>{const t=e.clipboardData?.getData('text/plain');if(t){e.preventDefault();$('paste').value=t;resetSource();status('Celdas pegadas. Pulsa Leer celdas copiadas.');}});
  $('read-paste').onclick=()=>run(async()=>{resetSource();const rows=parseTSV($('paste').value);if(rows.length<2||rows[0].length<2)throw Error('Copia al menos dos columnas con encabezados y alumnos desde Google Sheets.');workbook=[{name:'Google Sheets — rango copiado',rows}];$('sheet').add(new Option(workbook[0].name,'0'));fillColumns();status('Rango leído: '+(rows.length-1)+' filas. Revisa columnas y compara alumnos.');});
  $('file').onchange=()=>run(async()=>{resetSource();workbook=await readWorkbook($('file').files[0]);workbook.forEach((s,i)=>$('sheet').add(new Option(s.name,String(i))));fillColumns();status('Excel leído localmente. Revisa las columnas y el formato de notas.');});
  $('sheet').onchange=()=>run(async()=>fillColumns());$('student-col').onchange=renderMappings;
  // Exact normalized tokens first; allow one minor spelling edit only with an independent exact anchor.
  function oneEdit(a,b){
    if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
    if(a.length===b.length){const dif=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])dif.push(i);return dif.length===1||(dif.length===2&&dif[1]===dif[0]+1&&a[dif[0]]===b[dif[1]]&&a[dif[1]]===b[dif[0]]);}
    if(a.length>b.length)[a,b]=[b,a];let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;}else{if(++edits>1)return false;j++;}}return true;
  }
  function matchScore(tokens,other){
    if(tokens.length<2||tokens.some(t=>t.length<2))return 0;
    const left=[...other],missing=[];let anchor=false;
    for(const t of tokens){const i=left.indexOf(t);if(i>=0){left.splice(i,1);if(t.length>=4)anchor=true;}else missing.push(t);}
    if(!missing.length)return 2;
    if(missing.length===1&&anchor&&missing[0].length>=4&&left.some(t=>t.length>=4&&oneEdit(missing[0],t)))return 1;
    return 0;
  }
  $('preview').onclick=()=>run(async()=>{
    clearReview();if(!currentMatches())throw Error('El contexto cambió.');const g=gradeGrid();if(!g)throw Error('No se encontró la tabla de alumnos.');const sheet=workbook[Number($('sheet').value)];if(!sheet||$('student-col').value==='')throw Error('Carga el origen y selecciona la columna de alumnos.');
    const n=Number($('student-col').value);const maps=Array.from($('mappings').querySelectorAll('select')).filter(e=>e.value!=='').map(e=>({source:Number(e.dataset.source),target:Number(e.value),targetName:g.cols.find(c=>c.i===Number(e.value))?.name}));
    if(!maps.length||maps.some(m=>!m.targetName||m.source===n))throw Error('Selecciona al menos un destino válido.');
    if(new Set(maps.map(m=>m.target)).size!==maps.length)throw Error('Hay columnas de destino repetidas.');
    const pupils=g.rows.map((row,i)=>({row,i,name:row.cells[g.student].textContent.trim(),tokens:nameTokens(row.cells[g.student].textContent)}));const entries=[];let skipped=0;
    for(const row of sheet.rows.slice(1)){
      const name=String(row[n]??'').trim();const grades=[];
      for(const m of maps){const grade=parseGrade(row[m.source]);if(!name||grade===null){skipped++;continue;}grades.push({...m,grade});}
      if(!grades.length)continue;
      const ranked=pupils.map(p=>({p,score:matchScore(nameTokens(name),p.tokens)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
      entries.push({name,grades,auto:ranked.length===1?ranked[0].p:null,select:null});
    }
    const counts=new Map();for(const e of entries)if(e.auto)counts.set(e.auto.i,(counts.get(e.auto.i)||0)+1);
    for(const e of entries)if(e.auto&&counts.get(e.auto.i)>1)e.auto=null;
    const reserved=new Set(entries.filter(e=>e.auto).map(e=>e.auto.i));
    const automatic=entries.filter(e=>e.auto).length;const total=entries.reduce((a,e)=>a+e.grades.length,0);
    const summary=document.createElement('div');summary.textContent=automatic+' alumnos reconocidos · '+(entries.length-automatic)+' por resolver · '+total+' notas válidas · '+skipped+' celdas vacías/inválidas. Las notas existentes se omitirán.';$('review').append(summary);
    for(const e of entries.filter(e=>!e.auto)){
      const div=document.createElement('div');div.style.cssText='border-bottom:1px solid #ddd;padding:7px 0';const title=document.createElement('b');title.textContent=e.name+' · '+e.grades.length+' notas';div.append(title);
      const select=document.createElement('select');select.add(new Option('Omitir / elegir alumno',''));
      const ordered=[...pupils].sort((a,b)=>matchScore(nameTokens(e.name),b.tokens)-matchScore(nameTokens(e.name),a.tokens));
      for(const p of ordered){const o=new Option(p.name,String(p.i));o.disabled=reserved.has(p.i);select.add(o);}div.append(select);$('review').append(div);e.select=select;
    }
    if(!entries.length){$('review').hidden=false;status('No hay notas válidas para importar.');return;}
    reviewPlan={entries,pupils,maps,total,context:JSON.stringify(searched)};$('review').hidden=false;$('apply').hidden=false;status('Revisa solo las excepciones y pulsa Subir notas.');
  });
  $('apply').onclick=()=>run(async()=>{
    const plan=reviewPlan;if(!plan||!currentMatches()||JSON.stringify(searched)!==plan.context)throw Error('Vuelve a comparar los alumnos.');
    const g=gradeGrid();if(!g||plan.maps.some(m=>g.cols.find(c=>c.i===m.target)?.name!==m.targetName))throw Error('Las evaluaciones cambiaron.');
    const assigned=plan.entries.map(e=>({...e,pupil:e.auto||(e.select&&e.select.value!==''?plan.pupils[Number(e.select.value)]:null)})).filter(e=>e.pupil);
    if(new Set(assigned.map(e=>e.pupil.i)).size!==assigned.length)throw Error('Hay un alumno seleccionado más de una vez. Corrige las coincidencias.');
    function locate(entry){const grid=gradeGrid();if(!grid||grid.cols.find(c=>c.i===entry.target)?.name!==entry.targetName||!currentMatches())throw Error('La tabla o el contexto cambiaron.');const rows=grid.rows.filter(r=>r.cells[grid.student].textContent.trim()===entry.pupil.name);if(rows.length!==1)throw Error('Alumno no identificable: '+entry.pupil.name);return targetInput(rows[0],entry.target);}
    let occupied=0, unavailable=0;const chosen=[];
    for(const e of assigned)for(const grade of e.grades){const entry={...grade,pupil:e.pupil};const input=locate(entry);if(!input){unavailable++;continue;}if(input.value.trim()){occupied++;continue;}chosen.push(entry);}
    if(!chosen.length){status('No hay casillas nuevas disponibles. '+occupied+' ocupadas · '+unavailable+' no editables.');return;}
    if(!confirm('Ingresar '+chosen.length+' notas en '+plan.maps.map(m=>m.targetName).join(', ')+' de '+searched.course.label+' / '+searched.subject+' / semestre '+searched.sem+'?\nSe omiten '+occupied+' ocupadas y '+unavailable+' no editables. NAPSIS podría guardar al salir de cada campo.'))return;
    notifySync('inicio_guardado');
    let done=0;let last=null;paused=false;stopped=false;
    $('progress').hidden=false;$('meter').max=chosen.length;$('meter').value=0;$('pause').disabled=false;$('stop').disabled=false;$('pause').textContent='Pausar';
    // Compare grades semantically: NAPSIS inserts its own decimal point.
    function gradeMatches(raw,entry){
      const v=String(raw??'').trim().replace(',','.');
      if(/^\d{2}$/.test(v))return Number(v)===entry.grade;
      if(/^\d(?:\.\d)?$/.test(v))return Math.round(Number(v)*10)===entry.grade;
      return false;
    }
    function rejected(){return outside(document,'.sweet-alert,.swal2-popup,[role=alertdialog],.alert-danger').filter(visible).some(e=>/notas no guardadas|no fueron guardadas|no ser validas|nota invalida/.test(norm(e.textContent)));}
    async function typeGrade(input,val,entry){
      const w=input.ownerDocument.defaultView,d=input.ownerDocument;
      for(let i=0;i<val.length;i++){
        const ch=val[i];
        if(locate(entry)!==input||d.activeElement!==input)throw Error('La casilla perdió el foco durante la escritura.');
        const before=input.value;
        // If the mask already supplied a decimal digit, replace only that digit.
        // Otherwise preserve its automatically inserted separator and append.
        try{if(typeof input.setSelectionRange==='function'){
          if(i===1&&/^\d[.,]\d$/.test(before))input.setSelectionRange(2,3);
          else input.setSelectionRange(before.length,before.length);
        }}catch(_){}
        let inserted=false;
        try{inserted=d.execCommand('insertText',false,ch);}catch(_){}
        const n=ch.charCodeAt(0);
        input.dispatchEvent(new w.KeyboardEvent('keyup',{key:ch,code:'Digit'+ch,keyCode:n,which:n,bubbles:true}));
        await sleep(35);
        // Do not compare raw intermediate strings: e.g. 5.0 may already be
        // displayed before the zero is typed, and may remain unchanged.
        if(i===0&&!String(input.value).trim().startsWith(ch))throw Error('NAPSIS no aceptó el primer dígito '+ch+' (insertText='+inserted+', valor='+JSON.stringify(input.value)+').');
      }
      if(!gradeMatches(input.value,entry))throw Error('La máscara no produjo la nota esperada '+(entry.grade/10).toFixed(1)+'. Valor actual: '+JSON.stringify(input.value));
      input.dispatchEvent(new w.Event('change',{bubbles:true}));
      if(d.activeElement===input)input.blur();
    }
    const progress=t=>{$('progress-text').textContent=t;status(t);};
    try{
      for(const entry of chosen){
        while(paused&&!stopped){progress('Pausado · '+done+'/'+chosen.length);await sleep(200);}
        if(stopped)break;
        // Recheck previous grade and live identity before touching any new field.
        if(last&&!gradeMatches(locate(last)?.value,last))throw Error('La nota anterior cambió: '+last.pupil.name);
        const input=locate(entry);if(!input||input.value.trim())throw Error('Campo ocupado o no disponible: '+entry.pupil.name);
        const val=String(entry.grade);
        if(input.maxLength>=0&&val.length>input.maxLength)throw Error('El formato no cabe en el campo de '+entry.pupil.name);
        progress(done+'/'+chosen.length+' · '+entry.targetName+' · Ingresando '+val+' a '+entry.pupil.name);
        input.scrollIntoView({block:'center',inline:'nearest'});input.focus();
        if(locate(entry)!==input||input.value.trim())throw Error('La casilla cambió al enfocarla.');
        if(rejected())throw Error('NAPSIS muestra un rechazo de notas.');
        await typeGrade(input,val,entry);
        await sleep(150);
        const deadline=Date.now()+15000;let stableSince=0;
        while(Date.now()<deadline){
          if(rejected())throw Error('NAPSIS rechazó una nota. Revisa el aviso.');
          const field=locate(entry);const ok=field&&gradeMatches(field.value,entry)&&field.getAttribute('aria-invalid')!=='true'&&!field.matches(':invalid')&&!field.closest('.has-error,.control-group.error');
          const jq=pageJQ();const idle=!jq||!jq.active;
          if(ok&&idle){if(!stableSince)stableSince=Date.now();if(Date.now()-stableSince>=350)break;}else stableSince=0;
          await sleep(75);
        }
        if(!stableSince||Date.now()-stableSince<350||Date.now()>=deadline)throw Error('NAPSIS no confirmó la casilla de '+entry.pupil.name+'. No se reintentará automáticamente.');
        done++;last=entry;$('meter').value=done;progress('Verificadas '+done+' / '+chosen.length+' · '+entry.pupil.name);
      }
      for(const e of chosen.slice(0,done))if(!gradeMatches(locate(e)?.value,e))throw Error('La revisión final detectó un cambio en '+e.pupil.name);
      status((stopped?'Importación detenida. ':'Importación terminada. ')+done+' / '+chosen.length+' casillas verificadas. '+(plan.total-chosen.length)+' notas de origen omitidas. Revisa y guarda en NAPSIS si corresponde. Persistencia en servidor no confirmada.');
    }catch(e){status('DETENIDO: '+e.message+'\n'+done+' casillas verificadas. La última casilla pudo cambiar. Revisa antes de volver a importar.');console.warn('[Notas NayPsis]',e);}
    finally{notifySync('verificar_guardado');reviewPlan=null;$('apply').hidden=true;$('review').hidden=true;$('pause').disabled=true;$('stop').disabled=true;$('progress-text').textContent=done+' / '+chosen.length+' casillas verificadas. Para continuar, vuelve a comparar; las casillas ocupadas se omitirán.';}

  });


  // Full-frame editor: drafts never modify NAPSIS until the existing writer runs.
  let ff=null, ffHistory=[], ffAnchor=null, ffEnd=null, ffDragging=false;
  const ffIgnored=v=>/^(?:\s*|pendiente|ausente|sin nota|n\/a|-)$/i.test(String(v??'').trim());
  function ffRecord(){if(!ff)return;ffHistory.push(ff.cells.map(r=>r.map(c=>c.input.value)));if(ffHistory.length>50)ffHistory.shift();}
  function ffPaint(){if(!ff)return;let valid=0,bad=0;for(const row of ff.cells)for(const c of row){const v=c.input.value,g=parseGrade(v),draft=!c.input.disabled&&!ffIgnored(v);c.input.classList.toggle('ff-draft',draft);c.input.classList.toggle('ff-invalid',draft&&g===null);c.input.classList.toggle('ff-low',g!==null&&g<40);if(draft)g===null?bad++:valid++;} $('grid-count').textContent=`${ff.pupils.length} estudiantes · ${ff.cols.length} evaluaciones · ${valid} notas nuevas · ${bad} inválidas`;}
  function ffSelection(){if(!ff||!ffAnchor||!ffEnd)return null;return [Math.min(ffAnchor[0],ffEnd[0]),Math.max(ffAnchor[0],ffEnd[0]),Math.min(ffAnchor[1],ffEnd[1]),Math.max(ffAnchor[1],ffEnd[1])];}
  function ffMark(){if(!ff)return;const b=ffSelection();ff.cells.forEach((row,i)=>row.forEach((c,j)=>c.input.classList.toggle('ff-range',!!b&&i>=b[0]&&i<=b[1]&&j>=b[2]&&j<=b[3])));}
  document.addEventListener('mouseup',()=>{ffDragging=false;});
  // Capture paste before the host page's bubbling handlers; support Sheets HTML and TSV.
  function ffClipboardRows(data){
    const html=data?.getData('text/html')||'', plain=data?.getData('text/plain')||'';
    if(html){const doc=new DOMParser().parseFromString(html,'text/html');const table=doc.querySelector('table');if(table){const rows=Array.from(table.rows,r=>Array.from(r.cells,c=>c.textContent.trim()));if(rows.length&&rows.some(r=>r.length))return rows;}}
    return plain?parseTSV(plain,true):[];
  }
  function ffPasteMessage(message){status(message);$('grid-paste-status').textContent=message;}
  function ffPasteAt(i,j,rows){
    if(!rows.length){ffPasteMessage('No se detectaron celdas copiadas. Copia el rango nuevamente.');return;}
    if(i+rows.length>ff.cells.length||rows.some(r=>j+r.length>ff.cols.length)){ffPasteMessage('El rango excede la planilla desde esta celda. Selecciona la primera celda correcta. No se modificó nada.');return;}
    const nonempty=rows.flat().filter(v=>!ffIgnored(v));if(nonempty.some(v=>parseGrade(v)===null)){ffPasteMessage('El rango contiene texto o notas inválidas. Copia solo las notas, o usa Importar con nombres. No se modificó nada.');return;}
    ffRecord();let added=0,skipped=0;
    rows.forEach((r,a)=>r.forEach((v,b)=>{const dest=ff.cells[i+a][j+b].input;if(dest.disabled){if(!ffIgnored(v))skipped++;return;}if(ffIgnored(v))return;dest.value=String(v).trim();added++;}));
    ffAnchor=[i,j];ffEnd=[i+rows.length-1,j+Math.max(...rows.map(r=>r.length))-1];ffRefresh();ffMark();
    ffPasteMessage(`${added} notas pegadas como borrador · ${skipped} casillas protegidas omitidas. Verifica el orden de estudiantes antes de subir.`);
  }
  window.addEventListener('paste',e=>{
    if(!ff||$('grid').hidden||!$('grid-table').contains(e.target))return;
    const input=e.target.closest('input[data-ff-row][data-ff-col]');if(!input)return;
    e.preventDefault();e.stopImmediatePropagation();if(busy||input.disabled)return;
    try{ffPasteAt(Number(input.dataset.ffRow),Number(input.dataset.ffCol),ffClipboardRows(e.clipboardData));}catch(err){ffPasteMessage(err.message);}
  },true);
  function ffBuild(g){
    ffHistory=[];ffAnchor=ffEnd=null;$('grid-paste-status').textContent='Ctrl+V: pega desde la primera celda del rango. Si el orden no coincide, usa Importar con nombres.';
    const pupils=g.rows.map((row,i)=>({i,name:row.cells[g.student].textContent.trim()}));
    if(new Set(pupils.map(p=>p.name)).size!==pupils.length)throw Error('La nómina contiene nombres idénticos. Usa la importación con identificación manual.');
    ff={pupils,cols:g.cols.map(c=>({...c})),cells:[],context:JSON.stringify(searched)};
    const table=document.createElement('table');table.className='ff-table';const head=table.createTHead().insertRow();for(const h of ['Estudiante',...ff.cols.map(c=>c.name),'Prom. simple']){const th=document.createElement('th');th.textContent=h;head.append(th);}
    const body=table.createTBody();pupils.forEach((p,i)=>{const row=body.insertRow();row.insertCell().textContent=(i+1)+'. '+p.name;const cells=[];ff.cols.forEach((col,j)=>{const td=row.insertCell(),input=document.createElement('input'),real=targetInput(g.rows[i],col.i);input.type='text';input.dataset.ffRow=String(i);input.dataset.ffCol=String(j);input.inputMode='decimal';input.autocomplete='off';input.setAttribute('aria-label',p.name+' '+col.name);input.value=real?.value||'';input.disabled=!real||!!input.value.trim();input.title=input.disabled?'Nota existente o no editable':'Pega o escribe una nota';td.append(input);const c={input};cells.push(c);
      input.addEventListener('mousedown',e=>{if(e.button!==0)return;ffAnchor=e.shiftKey&&ffAnchor?ffAnchor:[i,j];ffEnd=[i,j];ffDragging=true;ffMark();});input.addEventListener('mouseenter',()=>{if(ffDragging){ffEnd=[i,j];ffMark();}});input.addEventListener('focus',()=>{if(!ffDragging){ffAnchor=ffEnd=[i,j];ffMark();}});
      input.addEventListener('beforeinput',()=>{if(!busy)ffRecord();});input.addEventListener('input',ffRefresh);
      input.addEventListener('copy',e=>{const b=ffSelection();if(!b||b[0]===b[1]&&b[2]===b[3])return;e.preventDefault();e.clipboardData.setData('text/plain',ff.cells.slice(b[0],b[1]+1).map(r=>r.slice(b[2],b[3]+1).map(c=>c.input.value).join('\t')).join('\n'));});
      input.addEventListener('keydown',e=>{if(busy)return; if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();ffUndo();return;}const b=ffSelection();if(e.key==='Delete'&&b&&(b[0]!==b[1]||b[2]!==b[3])){e.preventDefault();ffRecord();for(let a=b[0];a<=b[1];a++)for(let k=b[2];k<=b[3];k++)if(!ff.cells[a][k].input.disabled)ff.cells[a][k].input.value='';ffRefresh();return;}const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Enter:[1,0]}[e.key];if(delta&&!e.ctrlKey&&!e.metaKey){const dest=ff.cells[i+delta[0]]?.[j+delta[1]]?.input;if(dest&&!dest.disabled){e.preventDefault();const anchor=ffAnchor;dest.focus();if(e.shiftKey&&anchor){ffAnchor=anchor;ffEnd=[i+delta[0],j+delta[1]];ffMark();}}}});
    });ff.cells.push(cells);const avg=row.insertCell();avg.className='ff-avg';});$('grid-table').replaceChildren(table);ffRefresh();
  }
  function ffRefresh(){ffPaint();if(!ff)return;const avgs=$('grid-table').querySelectorAll('.ff-avg');ff.cells.forEach((row,i)=>{const values=row.map(c=>parseGrade(c.input.value)).filter(v=>v!==null);avgs[i].textContent=values.length?(values.reduce((a,b)=>a+b,0)/values.length/10).toFixed(1):'—';avgs[i].classList.toggle('ff-low',values.length>0&&Number(avgs[i].textContent)<4);});}
  function ffUndo(){if(!ff||busy||!ffHistory.length)return;const previous=ffHistory.pop();ff.cells.forEach((r,i)=>r.forEach((c,j)=>{if(!c.input.disabled)c.input.value=previous[i][j];}));ffRefresh();}
  $('grid-undo').onclick=ffUndo;
  $('grid-normalize').onclick=()=>{if(!ff||busy)return;ffRecord();ff.cells.flat().forEach(c=>{const g=parseGrade(c.input.value);if(!c.input.disabled&&g!==null)c.input.value=(g/10).toFixed(1).replace('.',',');});ffRefresh();};
  $('grid-clear').onclick=()=>{if(!ff||busy)return;ffRecord();ff.cells.flat().forEach(c=>{if(!c.input.disabled)c.input.value='';});ffRefresh();};
  async function openGrid(g){
    if(!currentMatches())throw Error('El contexto cambió.');
    g=g||await ensureGradeGrid();
    dashSnapshot();clearReview();$('grid-progress').append($('progress'));ffBuild(g);showStage('grid');status('Planilla lista. Pega tus notas en las celdas.');
  }
  async function openDefaultGrid(previousTable=null){
    showStage('actions');
    if(noGrades()){dashSnapshot();status('No existen evaluaciones configuradas. Pulsa Crear notas.');return;}
    try{
      let g=await ensureGradeGrid();
      if(previousTable&&g.table===previousTable){
        g=await wait(()=>{if(!currentMatches())throw Error('El contexto cambió.');const live=gradeGrid();return live&&live.table!==previousTable?live:null;},'La tabla anterior sigue presente. Pulsa Abrir planilla cuando NAPSIS termine de actualizar.',12000);
      }
      await openGrid(g);
    }catch(e){showStage('actions');status('No se pudo abrir automáticamente la planilla: '+e.message);}
  }
  $('grid-open').onclick=()=>{if(!allowWorkspaceChange('grid'))return;return run(()=>openGrid());};
  $('grid-submit').onclick=async()=>{if(busy||!ff)return;try{if(!currentMatches()||JSON.stringify(searched)!==ff.context)throw Error('El contexto cambió. Vuelve a abrir la planilla.');const g=gradeGrid();if(!g||JSON.stringify(g.cols)!==JSON.stringify(ff.cols)||JSON.stringify(g.rows.map(r=>r.cells[g.student].textContent.trim()))!==JSON.stringify(ff.pupils.map(p=>p.name)))throw Error('La nómina o evaluaciones cambiaron. No se enviaron notas.');const entries=[];let bad=0;ff.cells.forEach((row,i)=>{const grades=[];row.forEach((c,j)=>{if(c.input.disabled||ffIgnored(c.input.value))return;const grade=parseGrade(c.input.value);if(grade===null){bad++;return;}const col=ff.cols[j];grades.push({grade,target:col.i,targetName:col.name});});if(grades.length)entries.push({auto:ff.pupils[i],grades});});if(bad)throw Error('Corrige las '+bad+' notas inválidas marcadas en rojo.');if(!entries.length)throw Error('No hay notas nuevas.');if(!confirm('Comprueba que las notas del borrador correspondan a los nombres visibles. Si copiaste sin nombres, el pegado fue por posición. ¿Continuar?'))return;const total=entries.reduce((a,e)=>a+e.grades.length,0);reviewPlan={entries,pupils:ff.pupils,maps:ff.cols.map(c=>({target:c.i,targetName:c.name})),total,context:ff.context};$('grid-progress').append($('progress'));await $('apply').onclick();
    // Preserve unsent drafts; only lock a cell if the underlying value is now present.
    const live=gradeGrid();if(live&&currentMatches()){ff.cells.forEach((row,i)=>row.forEach((c,j)=>{const r=live.rows.find(r=>r.cells[live.student].textContent.trim()===ff.pupils[i].name);const input=r&&targetInput(r,ff.cols[j].i);if(input?.value.trim()){c.input.value=input.value;c.input.disabled=true;}}));ffRefresh();dashSnapshot();}
  }catch(e){status('DETENIDO: '+e.message);}};
  // Restore only from the live NAPSIS context, never from a stale saved selection alone.
  const contextStorage='nn-context-universal-v1';
  function rememberContext(value){try{if(value)sessionStorage.setItem(contextStorage,JSON.stringify(value));else sessionStorage.removeItem(contextStorage);}catch(_) {}}
  function rememberedContext(){try{return JSON.parse(sessionStorage.getItem(contextStorage)||'null');}catch(_){return null;}}
  function liveContext(){
    const fields=ids.map(id=>document.getElementById(id));
    if(fields.some(e=>!e||!actualOptions(e).includes(e.selectedOptions[0])))return null;
    const [type,grade,letter,subject,period]=fields;
    const course=courses.find(c=>codeMatch(type.selectedOptions[0],c.code)&&gradeMatch(c,norm(selectedText(grade)),grade.selectedOptions[0])&&norm(selectedText(letter))===norm(c.letter));
    const sem=norm(selectedText(period)).match(/^nro\.?\s*([12])\s*\(semestre\)$/)?.[1];
    if(!course||!sem)return null;
    return {course,subject:selectedText(subject).trim(),sem};
  }
  function resultScreen(){return !!(gradeGrid()||dialog()||noGrades()||findButton(document,'Agregar calificación')||findButton(document,'Creación de calificaciones'));}
  function restoreResults(ctx){
    const selected=$('teacher').value;const key=selected&&teacherAllows(teachers[selected],ctx.subject,ctx.course)?selected:null;
    if(!key){showStage('teacher');status('El curso o asignatura abierto no figura en el catálogo del profesor conectado. No se habilitará la edición.');return false;}
    $('teacher').value=key;$('teacher').onchange();
    $('course').value=String(courses.indexOf(ctx.course));$('sem').value=ctx.sem;
    const available=actualOptions(document.getElementById('tes-nivel3')).map(o=>o.textContent.trim()).filter(n=>teacherAllows(teachers[key],n,ctx.course));
    $('sub').replaceChildren(...[...new Set(available.concat(ctx.subject))].map(n=>new Option(n,n)));
    $('sub').value=ctx.subject;
    loaded={course:ctx.course,sem:ctx.sem,teacher:key};searched={course:ctx.course,subject:ctx.subject,sem:ctx.sem};
    if(!currentMatches()){searched=null;showStage('course');status('La selección de NAPSIS cambió. Vuelve a cargar el curso.');return false;}
    $('load').disabled=false;$('search').disabled=false;$('sub').disabled=$('sub').options.length===1;
    rememberContext({teacher:key,course:ctx.course.label,subject:ctx.subject,sem:ctx.sem});
    const d=dialog();showStage(d?'form':'actions');
    if(d){for(const [id,label,sel] of [['name','Nombre','input:not([type=hidden])'],['type','Tipo de calificación','select'],['coef','Coeficiente','input:not([type=hidden])'],['state','Estado','select'],['desc','Descripción','input:not([type=hidden]),textarea'],['order','Orden','input:not([type=hidden])']]){const e=rowField(d,label,sel);if(e){const val=e.tagName==='SELECT'?selectedText(e).trim():e.value;if(id==='type'||id==='state'){if(Array.from($(id).options).some(o=>o.value===val))$(id).value=val;}else $(id).value=val;}}const date=rowField(d,'Fecha evaluación','input:not([type=hidden])')?.value||'';const m=date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);$('date').value=m?`${m[3]}-${m[2]}-${m[1]}`:date;}
    status(d?'Formulario de creación abierto. Revisa los datos y pulsa Crear y guardar calificación.': 'Contexto recuperado de NAPSIS. '+(noGrades()?'No existen calificaciones configuradas.':'Revisa las evaluaciones existentes.')+'\nElige una acción.');return true;
  }
  async function resetInitial(){
    rememberContext(null);loaded=null;searched=null;
    $('teacher').value='';$('course').replaceChildren(new Option('Seleccionar curso',''));$('sem').value=defaultSemester();$('course').disabled=true;invalidate();showStage('teacher');
    // Blank only the five navigation selects, never the school year or grade inputs.
    for(const id of ids){if(resultScreen())throw Error('Aparecieron resultados durante el inicio; no se seguirá limpiando.');const e=document.getElementById(id);if(!e||!actualOptions(e).includes(e.selectedOptions[0]))continue;const blank=Array.from(e.options).find(o=>!actualOptions(e).includes(o));if(!blank)throw Error('No hay opción vacía para '+id);e.value=blank.value;const jq=pageJQ();if(jq)jq(e).trigger('change');else notify(e);await sleep(450);}
    $('teacher').value=detectedKey;$('teacher').onchange();
  }
  run(async()=>{
    showStage('loading');status('Reconociendo pantalla de NAPSIS…');
    await wait(()=>ids.every(id=>document.getElementById(id)),'No se encontró el formulario de navegación.');
    const key=await detectTeacher();
    if(remoteYearMismatch){showStage('teacher');status('Año escolar incompatible con Core. Usa NAPSIS original o actualiza el catálogo.');return;}
    $('teacher').disabled=false;
    $('identity').textContent=key?'Sesión NAPSIS: '+teachers[key].name:'No se identificó automáticamente la sesión. Puedes seleccionar un perfil manualmente.';
    if(!key){showStage('teacher');status('Selecciona un profesor del catálogo.');return;}
    const teacher=teachers[key];$('teacher').value=key;chosenKey=key;
    if(!teacher.assignments.size){showStage('teacher');status('Profesor identificado: '+teacher.name+' · Sin asignaciones verificadas en el catálogo preliminar. Usa NAPSIS original o actualiza el catálogo.');return;}
    // Let the iframe render after a reload before classifying the screen.
    await sleep(1800);
    if(!resultScreen()&&liveContext()){try{await wait(resultScreen,'Pantalla inicial',5000);}catch(_) {}}
    if(resultScreen()){
      const ctx=liveContext();if(ctx){if(restoreResults(ctx)&&stage==='actions')await openDefaultGrid();return;}
      showStage('teacher');status('Hay resultados visibles, pero no se pudo comprobar curso, asignatura y semestre. No se limpiarán los selectores.');return;
    }
    await resetInitial();
  });
  } catch(e) { console.error("[Notas NayPsis] Error de inicio",e); const b=document.createElement("div"); b.style.cssText="position:fixed;right:12px;top:90px;z-index:2147483647;background:#fff;color:#b00020;padding:15px;border:2px solid #b00020;max-width:320px"; b.textContent="Notas NayPsis: error de inicio: "+e.message; document.documentElement.appendChild(b); }
})();