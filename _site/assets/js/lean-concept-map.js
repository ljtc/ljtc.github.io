(function(){
  "use strict";
  const REVIEW="lean-learning-review:v1", EXERCISE="lean-exercise-progress:v1";
  const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const id=x=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=200&&!/[\u0000-\u001f\u007f]/.test(x);
  const label=x=>typeof x==="string"&&x.trim().length>0;
  const key=(topic,result)=>JSON.stringify([topic,result]);
  const uniq=xs=>[...new Set(xs)];
  const norm=x=>String(x??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
  const validCommit=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
  const verified=r=>r?.status==="verified"&&validCommit(r.commit)&&label(r.name);
  function ids(x,where){
    if(x===undefined)return [];
    if(!Array.isArray(x)||!x.every(id)||new Set(x).size!==x.length)throw Error("Lista inválida: "+where+".");
    return x.slice();
  }
  function makeModel(routes,config,records=[],exercises=[],posts=[],goals=[]){
    if(!obj(routes)||routes.schema!==1||!obj(routes.concepts)||!obj(routes.routes))throw Error("No hay una configuración compatible de rutas (etapa 13).");
    if(!obj(config)||config.schema!==1||!obj(config.concepts)||!obj(config.annotations??{}))throw Error("Configuración del mapa ausente o incompatible.");
    if(Object.keys(routes.concepts).length+Object.keys(config.concepts).length>500)throw Error("El mapa admite hasta 500 conceptos. Divide el curso en mapas más pequeños.");
    const concepts=new Map(),topics=new Map(),warnings=[];
    for(const [t,title] of Object.entries(config.topic_titles??{}))if(id(t)&&label(title))topics.set(t,title);
    function add(cId,c,isRoute){
      if(!id(cId)||!obj(c)||!label(c.title)||!id(c.topic)||!(c.result==null||id(c.result)))throw Error("Concepto inválido: "+cId+".");
      if(concepts.has(cId))throw Error("Identificador de concepto duplicado: "+cId+".");
      const a=isRoute?(Object.hasOwn(config.annotations??{},cId)?config.annotations[cId]:{}):{};
      if(!obj(a))throw Error("Anotación inválida: "+cId+".");
      const req=ids(c.requires,cId+".requires"),ex=ids(c.exercises,cId+".exercises"),opt=ids(c.optional_exercises,cId+".optional_exercises");
      if(ex.some(x=>opt.includes(x)))throw Error("Ejercicio obligatorio y opcional duplicado: "+cId+".");
      const results=uniq([...(c.result?[c.result]:[]),...ids(c.results,cId+".results"),...ids(a.results,cId+".annotations.results")]);
      concepts.set(cId,{id:cId,title:c.title,topic:c.topic,kind:label(a.kind)?a.kind:label(c.kind)?c.kind:"Concepto",
        study:label(c.study)?c.study:"",requires:req,results,exercises:ex,optional:opt,routed:isRoute});
      if(!topics.has(c.topic))topics.set(c.topic,c.topic);
    }
    for(const [cId,c] of Object.entries(routes.concepts))add(cId,c,true);
    for(const [cId,c] of Object.entries(config.concepts))add(cId,c,false);
    for(const cId of Object.keys(config.annotations??{}))if(!concepts.has(cId))warnings.push("Anotación sin concepto: "+cId+".");
    const formal=new Map(),practice=new Map(),notes=new Map(),labels=new Map();
    function collect(items,target){
      for(const r of items){
        if(!id(r.topic)||!id(r.id))continue;
        if(!topics.has(r.topic))topics.set(r.topic,r.topic);
        target.set(key(r.topic,r.id),r);
      }
    }
    collect(records,formal);collect(exercises,practice);collect(goals,labels);
    for(const g of goals)if(label(g.topicTitle)&&topics.get(g.topic)===g.topic)topics.set(g.topic,g.topicTitle);
    for(const p of posts)if(id(p.topic)&&label(p.url)){
      if(!notes.has(p.topic))notes.set(p.topic,[]);
      notes.get(p.topic).push(p);
    }
    const edges=[],relations=[],pairs=new Set();
    for(const c of concepts.values()){
      for(const pre of c.requires){
        if(!concepts.has(pre)){warnings.push("Prerrequisito ausente: "+pre+" → "+c.id+".");continue;}
        edges.push({from:pre,to:c.id,type:"required"});
      }
    }
    if(!Array.isArray(config.connections??[]))throw Error("connections debe ser una lista.");
    for(const r of config.connections??[]){
      if(!obj(r)||!concepts.has(r.from)||!concepts.has(r.to)||r.from===r.to||!label(r.label)){warnings.push("Se omitió una relación conceptual inválida.");continue;}
      const k=JSON.stringify([r.from,r.to].sort());
      if(pairs.has(k)){warnings.push("Relación conceptual duplicada: "+r.from+" — "+r.to+".");continue;}
      pairs.add(k);relations.push({from:r.from,to:r.to,label:r.label,type:"related"});
    }
    const routeFor=new Map();
    for(const [rId,r] of Object.entries(routes.routes)){
      if(!id(rId)||!obj(r)||!Array.isArray(r.targets))continue;
      const seen=new Set(),work=r.targets.slice();
      while(work.length){
        const cId=work.pop(),c=concepts.get(cId);
        if(!c?.routed||seen.has(cId))continue;
        seen.add(cId);if(!routeFor.has(cId))routeFor.set(cId,{id:rId,title:r.title||rId});
        work.push(...c.requires);
      }
    }
    const usedResults=new Set(),usedExercises=new Set();
    for(const c of concepts.values()){
      for(const r of c.results)usedResults.add(key(c.topic,r));
      for(const e of [...c.exercises,...c.optional])usedExercises.add(key(c.topic,e));
    }
    const looseResults=Array.from(new Set([...formal.keys(),...labels.keys()])).filter(k=>!usedResults.has(k)).map(k=>formal.get(k)||labels.get(k));
    const looseExercises=[...practice.entries()].filter(([k])=>!usedExercises.has(k)).map(([,r])=>r);
    return {concepts,topics,formal,practice,notes,labels,edges,relations,routeFor,looseResults,looseExercises,warnings};
  }
  function positions(nodes,edges){
    const incoming=new Map(nodes.map(c=>[c.id,0])),outgoing=new Map(nodes.map(c=>[c.id,[]])),ranks=new Map(nodes.map(c=>[c.id,0]));
    for(const e of edges)if(incoming.has(e.from)&&incoming.has(e.to)){
      incoming.set(e.to,incoming.get(e.to)+1);outgoing.get(e.from).push(e.to);
    }
    const todo=[...incoming.keys()].filter(k=>incoming.get(k)===0);
    for(let i=0;i<todo.length;i++){
      const k=todo[i];
      for(const dest of outgoing.get(k)){
        ranks.set(dest,Math.max(ranks.get(dest),ranks.get(k)+1));
        incoming.set(dest,incoming.get(dest)-1);
        if(!incoming.get(dest))todo.push(dest);
      }
    }
    // For a cycle or a node downstream of one, use a separate final column.
    // No ordering is claimed for that column; the caller warns explicitly.
    const processed=new Set(todo),cycle=todo.length!==nodes.length;
    if(cycle){const r=Math.max(0,...todo.map(k=>ranks.get(k)))+1;for(const c of nodes)if(!processed.has(c.id))ranks.set(c.id,r);}
    const rows=new Map(),pos=new Map(),w=214,h=98,gx=92,gy=22,margin=38;
    for(const c of nodes){
      const col=ranks.get(c.id),row=rows.get(col)||0;rows.set(col,row+1);
      pos.set(c.id,{x:margin+col*(w+gx),y:margin+row*(h+gy),w,h});
    }
    const maxCol=Math.max(0,...ranks.values()),maxRow=Math.max(1,...rows.values());
    return {pos,width:margin*2+w+maxCol*(w+gx),height:margin*2+h+(maxRow-1)*(h+gy),cycle};
  }
  function readStates(storage){
    let reviewed=null,progress=null;
    try{
      const raw=storage.getItem(REVIEW);
      if(raw===null)reviewed=new Set();
      else{
        const d=JSON.parse(raw);
        if(d.format==="lean-learning-review"&&d.version===1&&Array.isArray(d.reviewed)&&d.reviewed.length<=10000&&d.reviewed.every(id)&&new Set(d.reviewed).size===d.reviewed.length)reviewed=new Set(d.reviewed);
      }
    }catch(_){}
    try{
      const raw=storage.getItem(EXERCISE);
      if(raw===null)progress=new Map();
      else{
        const d=JSON.parse(raw),m=new Map();
        if(d.format!=="lean-exercise-progress"||d.version!==1||!Array.isArray(d.records)||d.records.length>10000)throw Error();
        for(const r of d.records){
          if(!obj(r)||!id(r.topic)||!id(r.id)||!["pending","in-progress","completed"].includes(r.state)||m.has(key(r.topic,r.id)))throw Error();
          m.set(key(r.topic,r.id),r.state);
        }
        progress=m;
      }
    }catch(_){}
    return {reviewed,progress};
  }
  function personal(c,model,state){
    if(!c.routed)return {text:"Sin seguimiento de lectura",done:false};
    if(!state.reviewed)return {text:"Lectura no disponible",done:false};
    if(!state.reviewed.has(c.id))return {text:"Por revisar",done:false};
    if(c.exercises.some(e=>!model.practice.has(key(c.topic,e))))return {text:"Práctica no publicada",done:false};
    if(c.exercises.length&&!state.progress)return {text:"Progreso no disponible",done:false};
    if(c.exercises.some(e=>state.progress.get(key(c.topic,e))!=="completed"))return {text:"Por practicar",done:false};
    return {text:"Completado personalmente",done:true};
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={makeModel,positions,readStates,personal,verified,key};
  if(typeof document==="undefined")return;
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const svg=(tag,attrs)=>{const a=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  function init(root){
    const $=n=>root.querySelector("[data-lcmap-"+n+"]");
    const rows=n=>[...$(n).content.querySelectorAll("span")].map(e=>({...e.dataset}));
    let m;
    try{m=makeModel(JSON.parse(root.dataset.routes),JSON.parse(root.dataset.config),rows("results"),rows("exercises"),rows("posts"),rows("goals"));}
    catch(e){$("message").textContent=e.message;return;}
    if(!m.concepts.size){$("message").textContent="Aún no hay conceptos configurados.";return;}
    const topic=$("topic"),search=$("search"),view=$("view"),canvas=$("canvas"),detail=$("detail");
    let selected=new URLSearchParams(location.search).get("concepto");
    if(!m.concepts.has(selected))selected=null;
    let state,shown=[],nodeButtons=new Map();
    for(const [t,title] of [...m.topics].sort((a,b)=>a[1].localeCompare(b[1],"es"))){const opt=el("option",title);opt.value=t;topic.append(opt);}
    if(selected)topic.value=m.concepts.get(selected).topic;
    else if(m.topics.has("as-operaciones-conjuntos"))topic.value="as-operaciones-conjuntos";
    const url=(base,params={})=>{const u=new URL(base,location.href);if(u.origin!==location.origin)throw Error("Enlace fuera del sitio.");for(const [k,v] of Object.entries(params))if(v)u.searchParams.set(k,v);return u.href;};
    function a(title,base,params){
      try{const l=el("a",title);l.href=url(base,params);return l;}catch(_){return el("span",title+" (enlace no disponible)");}
    }
    function section(title){const heading=el("h3",title),list=el("ul");detail.append(heading,list);return list;}
    const item=(list,...content)=>{const li=el("li");li.append(...content);list.append(li);};
    function resultTitle(cTopic,rId){const k=key(cTopic,rId);return m.labels.get(k)?.title||m.formal.get(k)?.name||rId;}
    function resultItem(list,cTopic,rId){
      const r=m.formal.get(key(cTopic,rId)),title=resultTitle(cTopic,rId);
      if(!r){item(list,title+" · Sin registro publicado");return;}
      const status=verified(r)?"Verificada en el registro":"Sin verificación registrada";
      const content=[a(title,root.dataset.docUrl,{tema:cTopic,id:rId})," · "+status];
      if(verified(r)&&r.name)content.push(" · ",a("Grafo Lean",root.dataset.graphUrl,{declaracion:r.name}));
      item(list,...content);
    }
    function exerciseItem(list,cTopic,eId,optional=false,route=null,cId=null){
      const k=key(cTopic,eId),e=m.practice.get(k);
      if(!e){if(!optional)item(list,eId+" · No publicado");return;}
      const s=state.progress?(state.progress.get(k)||"pending"):"unknown";
      const status={pending:"Pendiente","in-progress":"En progreso",completed:"Completado personalmente",unknown:"Estado no disponible"}[s];
      item(list,a(e.title||eId,root.dataset.catalogUrl,{ejercicio_tema:cTopic,ejercicio_id:eId,ruta:route?.id,concepto:route?cId:null})," · "+status+(optional?" · Opcional":""));
    }
    function select(cId,ensureVisible=false){
      if(!m.concepts.has(cId))return;
      selected=cId;
      if(!shown.some(c=>c.id===cId)){
        search.value="";topic.value=m.concepts.get(cId).topic;render();
      }else updateSelection();
      try{const u=new URL(location.href);u.searchParams.set("concepto",cId);history.replaceState(null,"",u);}catch(_){}
      if(ensureVisible)nodeButtons.get(cId)?.scrollIntoView({block:"nearest",inline:"nearest"});
    }
    function relationButton(cId){
      const b=el("button",m.concepts.get(cId).title,"lcmap-rel");b.type="button";b.addEventListener("click",()=>select(cId,true));return b;
    }
    function renderDetail(){
      detail.replaceChildren();
      const c=m.concepts.get(selected);
      if(!c){detail.append(el("h2","Selecciona un concepto"),el("p","Consulta sus prerrequisitos, recursos y estado personal."));return;}
      detail.append(el("p",m.topics.get(c.topic)+" · "+c.kind,"lcmap-muted"),el("h2",c.title),el("p",personal(c,m,state).text,"lcmap-muted"));
      if(c.study)detail.append(el("p",c.study));
      const notes=m.notes.get(c.topic)||[],route=m.routeFor.get(c.id);
      const study=section("Estudiar");
      if(notes.length===1)item(study,a(notes[0].title||"Leer la nota",notes[0].url));
      else if(notes.length>1)item(study,"Hay más de una nota con este topic_id; revisa su identificación.");
      else item(study,"Nota aún no vinculada.");
      if(route)item(study,a("Abrir ruta de aprendizaje",root.dataset.routesUrl,{ruta:route.id,concepto:c.id}));
      const required=m.edges.filter(e=>e.to===c.id),next=m.edges.filter(e=>e.from===c.id),related=m.relations.filter(e=>e.from===c.id||e.to===c.id);
      if(required.length){const l=section("Conceptos previos");for(const e of required)item(l,relationButton(e.from));}
      if(next.length){const l=section("Conceptos posteriores");for(const e of next)item(l,relationButton(e.to));}
      if(related.length){const l=section("Relaciones conceptuales");for(const e of related)item(l,relationButton(e.from===c.id?e.to:e.from)," — "+e.label);}
      if(c.results.length){const l=section("Formalizaciones");for(const r of c.results)resultItem(l,c.topic,r);}
      if(c.exercises.length||c.optional.some(e=>m.practice.has(key(c.topic,e)))){const l=section("Ejercicios");
        for(const e of c.exercises)exerciseItem(l,c.topic,e,false,route,c.id);
        for(const e of c.optional)exerciseItem(l,c.topic,e,true,route,c.id);
      }
    }
    function updateSelection(){
      const linked=new Set();
      for(const e of [...m.edges,...m.relations]){
        if(e.from===selected)linked.add(e.to);if(e.to===selected)linked.add(e.from);
      }
      for(const [k,b] of nodeButtons){b.setAttribute("aria-pressed",String(k===selected));b.classList.toggle("is-linked",linked.has(k));}
      for(const path of canvas.querySelectorAll(".lcmap-edge"))path.classList.toggle("active",path.dataset.from===selected||path.dataset.to===selected);
      renderDetail();
    }
    function node(c){
      const b=el("button",undefined,"lcmap-node");b.type="button";b.dataset.concept=c.id;
      const p=personal(c,m,state),verifiedCount=c.results.filter(r=>verified(m.formal.get(key(c.topic,r)))).length;
      b.append(el("strong",c.title),el("small",c.kind+(c.results.length?" · "+verifiedCount+"/"+c.results.length+" verificadas":"")));
      if(c.routed)b.append(el("small",p.text));
      b.title=c.title+" — "+p.text;b.setAttribute("aria-label",b.title);b.classList.toggle("is-complete",p.done);
      b.addEventListener("click",()=>select(c.id));nodeButtons.set(c.id,b);return b;
    }
    function draw(){
      canvas.replaceChildren();nodeButtons=new Map();
      if(!shown.length){canvas.append(el("p","No se encontraron conceptos.","lcmap-list"));return;}
      // SVG graph is bounded for large courses. Every concept remains reachable in list view.
      if(view.value==="list"||shown.length>150){
        const list=el("div",undefined,"lcmap-list");for(const c of shown)list.append(node(c));canvas.append(list);return;
      }
      const {pos,width,height}=positions(shown,m.edges);
      const plane=el("div",undefined,"lcmap-plane");plane.style.width=width+"px";plane.style.height=height+"px";
      const graph=svg("svg",{class:"lcmap-edges",width,height,viewBox:"0 0 "+width+" "+height,"aria-hidden":"true",preserveAspectRatio:"xMinYMin meet"});
      const marker=svg("marker",{id:"lcmap-arrow",markerWidth:8,markerHeight:8,refX:7,refY:3,orient:"auto",markerUnits:"strokeWidth"});
      marker.append(svg("path",{d:"M0,0 L7,3 L0,6 Z",fill:"#a7b8cc"}));const defs=svg("defs",{});defs.append(marker);graph.append(defs);
      for(const e of [...m.edges,...m.relations]){
        const f=pos.get(e.from),t=pos.get(e.to);if(!f||!t)continue;
        const related=e.type==="related";let d;
        if(t.x>f.x){const x=f.x+f.w,y=f.y+f.h/2,x2=t.x,y2=t.y+t.h/2,mid=(x+x2)/2;d=`M ${x} ${y} C ${mid} ${y}, ${mid} ${y2}, ${x2-3} ${y2}`;}
        else if(t.x<f.x){const x=f.x,y=f.y+f.h/2,x2=t.x+t.w,y2=t.y+t.h/2,mid=(x+x2)/2;d=`M ${x} ${y} C ${mid} ${y}, ${mid} ${y2}, ${x2+3} ${y2}`;}
        else{const x=f.x+f.w,y=f.y+f.h/2,y2=t.y+t.h/2;d=`M ${x} ${y} C ${x+34} ${y}, ${x+34} ${y2}, ${x+3} ${y2}`;}
        const p=svg("path",{d,class:"lcmap-edge"+(related?" related":""),...(related?{}:{"marker-end":"url(#lcmap-arrow)"})});p.dataset.from=e.from;p.dataset.to=e.to;graph.append(p);
      }
      plane.append(graph);
      for(const c of shown){const p=pos.get(c.id),b=node(c);Object.assign(b.style,{left:p.x+"px",top:p.y+"px",width:p.w+"px",height:p.h+"px"});plane.append(b);}
      canvas.append(plane);
    }
    function match(topicId,text){return (!topic.value||topic.value===topicId)&&norm(text).includes(norm(search.value.trim()));}
    function renderLoose(){
      const area=$("unlinked");area.replaceChildren();
      const rr=m.looseResults.filter(r=>match(r.topic,[r.id,r.name,resultTitle(r.topic,r.id),m.topics.get(r.topic)].join(" ")));
      const ee=m.looseExercises.filter(e=>match(e.topic,[e.id,e.title,m.topics.get(e.topic)].join(" ")));
      $("unlinked-title").textContent="Recursos sin concepto asignado ("+(rr.length+ee.length)+")";
      if(rr.length){area.append(el("h3","Formalizaciones"));const l=el("ul");for(const r of rr)resultItem(l,r.topic,r.id);area.append(l);}
      if(ee.length){area.append(el("h3","Ejercicios"));const l=el("ul");for(const e of ee)exerciseItem(l,e.topic,e.id);area.append(l);}
      if(!rr.length&&!ee.length)area.append(el("p","No hay recursos sin asignar para los filtros actuales."));
    }
    function render(){
      let store;try{store=window.localStorage;}catch(_){}
      state=readStates(store);
      shown=[...m.concepts.values()].filter(c=>match(c.topic,[c.title,c.id,c.kind,c.study,m.topics.get(c.topic),...c.results.flatMap(r=>[r,resultTitle(c.topic,r),m.formal.get(key(c.topic,r))?.name]),...c.exercises.flatMap(e=>[e,m.practice.get(key(c.topic,e))?.title])].join(" ")));
      if(!shown.some(c=>c.id===selected))selected=shown[0]?.id||null;
      const warnings=[...m.warnings];
      if(positions([...m.concepts.values()],m.edges).cycle)warnings.push("Hay un ciclo de prerrequisitos o conceptos dependientes de él; la posición de esos nodos no representa un orden de estudio.");
      if(shown.length>150&&view.value==="graph")warnings.push("Hay más de 150 conceptos visibles. Se muestra la lista; filtra por tema o palabra para ver el mapa.");
      $("warning").textContent=warnings.join(" ");$("warning").hidden=!warnings.length;
      const total=shown.filter(c=>c.routed).length,complete=shown.filter(c=>personal(c,m,state).done).length;
      $("summary").textContent=shown.length+" de "+m.concepts.size+" conceptos · "+(state.reviewed?complete+"/"+total+" conceptos con seguimiento completados personalmente":"Lecturas no disponibles");
      $("progress").textContent=(!state.reviewed||!state.progress?"No se pudieron leer todos los estados personales del navegador. ":"")+"Este mapa solo consulta el progreso: para actualizar lecturas o ejercicios, usa las rutas y el catálogo.";
      draw();updateSelection();renderLoose();
    }
    topic.addEventListener("change",render);search.addEventListener("input",render);view.addEventListener("change",render);
    $("clear").addEventListener("click",()=>{topic.value="";search.value="";render();});
    function refresh(){const x=canvas.scrollLeft,y=canvas.scrollTop;const active=document.activeElement?.dataset?.concept;render();canvas.scrollLeft=x;canvas.scrollTop=y;if(active&&nodeButtons.has(active))nodeButtons.get(active).focus({preventScroll:true});}
    window.addEventListener("storage",e=>{if(e.key===null||e.key===EXERCISE||e.key===REVIEW)refresh();});
    window.addEventListener("pageshow",refresh);window.addEventListener("focus",refresh);
    $("message").hidden=true;$("app").hidden=false;render();
  }
  document.querySelectorAll("[data-lcmap]").forEach(init);
})();
