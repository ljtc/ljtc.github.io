(function(){
  "use strict";
  const REVIEW_KEY="lean-learning-review:v1", EXERCISE_KEY="lean-exercise-progress:v1",
    REVIEW_FORMAT="lean-learning-review", LIMIT=10000, BYTES=4*1024*1024;
  const validId=s=>typeof s==="string"&&s.length>0&&s.length<=200&&s.trim()===s&&!/[\u0000-\u001f\u007f]/.test(s);
  const key=(topic,id)=>JSON.stringify([topic,id]);
  const exerciseStates=new Set(["pending","in-progress","completed"]);
  const exerciseLabel={pending:"Pendiente","in-progress":"En progreso",completed:"Completado"};
  const isObject=x=>x&&typeof x==="object"&&!Array.isArray(x);
  const isText=x=>typeof x==="string"&&x.trim().length>0;
  function idList(x,field){
    if(!Array.isArray(x)||!x.every(validId)||new Set(x).size!==x.length)throw Error("Lista inválida: "+field+".");
    return [...x];
  }
  function parseConfig(raw){
    if(!isObject(raw)||raw.schema!==1||!isObject(raw.concepts)||!isObject(raw.routes))throw Error("Formato de rutas incompatible o ausente.");
    const concepts=new Map(),routes=new Map();
    if(Object.keys(raw.concepts).length>500||Object.keys(raw.routes).length>500)throw Error("La configuración admite hasta 500 conceptos y 500 rutas.");
    for(const [id,c] of Object.entries(raw.concepts)){
      if(!validId(id)||!isObject(c)||!isText(c.title)||!validId(c.topic)||!isText(c.study)||!(c.result==null||validId(c.result)))throw Error("Concepto inválido: "+id+".");
      const requires=idList(c.requires??[],id+".requires"),exercises=idList(c.exercises??[],id+".exercises"),
        optional=idList(c.optional_exercises??[],id+".optional_exercises");
      if(exercises.some(x=>optional.includes(x)))throw Error("Ejercicio obligatorio y opcional duplicado en "+id+".");
      concepts.set(id,{id,title:c.title,topic:c.topic,result:c.result||null,study:c.study,requires,exercises,optional});
    }
    for(const [id,r] of Object.entries(raw.routes)){
      if(!validId(id)||!isObject(r)||!isText(r.title))throw Error("Ruta inválida: "+id+".");
      const targets=idList(r.targets,id+".targets");
      if(!targets.length)throw Error("Ruta sin objetivos: "+id+".");
      routes.set(id,{id,title:r.title,description:typeof r.description==="string"?r.description:"",targets});
    }
    if(!routes.size)throw Error("Aún no hay rutas publicadas.");
    return {concepts,routes};
  }
  function routeOrder(config,routeId){
    const route=config.routes.get(routeId);
    if(!route)throw Error("Ruta desconocida.");
    const seen=new Set(),path=[],active=new Set(),order=[];
    function visit(id){
      if(active.has(id))throw Error("Ciclo de prerrequisitos: "+[...path.slice(path.indexOf(id)),id].join(" → ")+".");
      if(seen.has(id))return;
      const c=config.concepts.get(id);
      if(!c)throw Error("Concepto no encontrado: "+id+".");
      active.add(id);path.push(id);
      for(const pre of c.requires)visit(pre);
      path.pop();active.delete(id);seen.add(id);order.push(c);
    }
    for(const target of route.targets)visit(target);
    return order;
  }
  function parseJSON(raw){
    if(typeof raw!=="string"||raw.length>BYTES||new TextEncoder().encode(raw).length>BYTES)throw Error("El respaldo supera 4 MB.");
    try{return JSON.parse(raw);}catch(_){throw Error("JSON inválido.");}
  }
  function decodeReviews(raw){
    const doc=parseJSON(raw);
    if(!isObject(doc)||doc.format!==REVIEW_FORMAT||doc.version!==1||!Array.isArray(doc.reviewed)||doc.reviewed.length>LIMIT)throw Error("Formato de lecturas incompatible.");
    return new Set(idList(doc.reviewed,"reviewed"));
  }
  function encodeReviews(reviewed){
    if(reviewed.size>LIMIT||![...reviewed].every(validId))throw Error("Demasiados conceptos o identificadores inválidos.");
    const raw=JSON.stringify({format:REVIEW_FORMAT,version:1,reviewed:[...reviewed].sort()},null,2)+"\n";
    if(new TextEncoder().encode(raw).length>BYTES)throw Error("El respaldo supera 4 MB.");
    return raw;
  }
  function createReviewStore(storage){
    let values=new Set(),mode="unavailable",dirty=false;
    function refresh(){
      if(dirty)return;
      let raw;
      try{if(!storage)throw Error();raw=storage.getItem(REVIEW_KEY);}
      catch(_){mode="unavailable";return;}
      try{values=raw===null?new Set():decodeReviews(raw);mode="ok";}
      catch(_){mode="corrupt";}
    }
    function write(next,force=false){
      const payload=encodeReviews(next);
      values=new Set(next);
      if(!force&&mode!=="ok"){dirty=true;return false;}
      try{if(!storage)throw Error();storage.setItem(REVIEW_KEY,payload);mode="ok";dirty=false;return true;}
      catch(_){mode="unavailable";dirty=true;return false;}
    }
    function set(id,checked){
      if(!validId(id)||typeof checked!=="boolean")throw Error("Lectura inválida.");
      refresh();
      const next=new Set(values);
      if(checked)next.add(id);else next.delete(id);
      return write(next);
    }
    refresh();
    return {refresh,set,replace:next=>write(next,true),get values(){return new Set(values);},get mode(){return mode;}};
  }
  function decodeExercises(raw){
    const obj=parseJSON(raw);
    if(!isObject(obj)||obj.format!=="lean-exercise-progress"||obj.version!==1||!Array.isArray(obj.records)||obj.records.length>LIMIT)throw Error("Formato de progreso incompatible.");
    const result=new Map(),seen=new Set();
    for(const r of obj.records){
      if(!isObject(r)||!validId(r.topic)||!validId(r.id)||!exerciseStates.has(r.state))throw Error("Estado personal inválido.");
      const k=key(r.topic,r.id);
      if(seen.has(k))throw Error("Ejercicio duplicado.");
      seen.add(k);if(r.state!=="pending")result.set(k,r.state);
    }
    return result;
  }
  function exerciseProgress(storage){
    let raw;
    try{if(!storage)throw Error();raw=storage.getItem(EXERCISE_KEY);}
    catch(_){return {mode:"unavailable",states:new Map()};}
    try{return {mode:"ok",states:raw===null?new Map():decodeExercises(raw)};}
    catch(_){return {mode:"corrupt",states:new Map()};}
  }
  function practice(c,id,registry,progress){
    const k=key(c.topic,id),record=registry.get(k);
    return {key:k,id,topic:c.topic,record,state:!record?"missing":progress.mode!=="ok"?"unknown":progress.states.get(k)||"pending"};
  }
  function calculate(order,registry,progress,reviewed){
    const steps=new Map(),allPractice=new Map();
    for(const c of order){
      const required=c.exercises.map(id=>practice(c,id,registry,progress));
      const optional=c.optional.map(id=>practice(c,id,registry,progress)).filter(x=>x.record);
      for(const p of required)allPractice.set(p.key,p);
      const read=reviewed.has(c.id),complete=read&&required.every(p=>p.state==="completed");
      const pending=c.requires.filter(id=>!steps.get(id)?.chainComplete);
      const available=pending.length===0;
      const chainComplete=complete&&available;
      const blockedPractice=required.some(p=>p.state==="missing"||p.state==="unknown");
      const status=complete?"complete":!available?"waiting":!read?"ready-study":blockedPractice?"unavailable":"ready-practice";
      steps.set(c.id,{c,read,required,optional,complete,pending,available,chainComplete,status});
    }
    const values=[...steps.values()];
    const next=values.find(s=>s.status==="ready-study"||s.status==="ready-practice")||null;
    const done=values.filter(s=>s.complete).length;
    const practices=[...allPractice.values()];
    return {steps,next,total:values.length,done,percent:values.length?Math.round(done*100/values.length):0,
      exerciseTotal:practices.length,exerciseDone:practices.filter(p=>p.state==="completed").length,
      missing:practices.filter(p=>p.state==="missing").length,exerciseKnown:progress.mode==="ok"};
  }
  const isRefs=xs=>Array.isArray(xs)&&xs.every(x=>typeof x==="string"&&x.length>0);
  function validDeps(record){
    const d=record?.deps;
    return record?.exists===true&&isText(record.name)&&record.status==="verified"&&/^[a-f0-9]{40}$/.test(record.commit)&&
      isObject(d)&&d.schema===1&&d.commit===record.commit&&d.declaration===record.name&&isRefs(d.type_refs)&&(d.body_refs===null||isRefs(d.body_refs));
  }
  function technicalRefs(conceptId,resources,concepts){
    const res=resources.get(conceptId);
    if(!validDeps(res))return {available:false,partial:false,refs:[]};
    const d=res.deps,types=new Set(d.type_refs),body=new Set(d.body_refs||[]),refs=[];
    for(const [id,c] of concepts){
      if(id===conceptId)continue;
      const other=resources.get(id);
      // Only exact canonical names from the registry, never guesses or inferred implications.
      if(!other?.exists||other.status!=="verified"||!other.name||other.name===res.name||other.commit!==res.commit)continue;
      const type=types.has(other.name),value=body.has(other.name);
      if(type||value)refs.push({id,title:c.title,name:other.name,kind:type&&value?"tipo y cuerpo":type?"tipo":"cuerpo"});
    }
    return {available:true,partial:d.body_refs===null,refs};
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={
    REVIEW_KEY,EXERCISE_KEY,REVIEW_FORMAT,key,parseConfig,routeOrder,decodeReviews,encodeReviews,createReviewStore,
    decodeExercises,exerciseProgress,calculate,validDeps,technicalRefs
  };
  if(typeof document==="undefined")return;

  const make=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const button=(text,cls="lroute-button")=>{const el=make("button",text,cls);el.type="button";return el;};
  const link=(text,href,cls)=>{const a=make("a",text,cls);a.href=href;return a;};
  function url(base,params={}){
    const u=new URL(base,location.href);
    for(const [k,v] of Object.entries(params))if(v!==null&&v!==undefined&&v!=="")u.searchParams.set(k,v);
    return u.href;
  }
  function focusStep(el,focus){
    el.scrollIntoView({block:"start"});
    focus?.focus({preventScroll:true});
  }
  const scriptRouteURL=document.currentScript?.dataset.routesUrl;
  function catalogLinks(){
    const cat=document.querySelector("[data-lexp-catalog]");
    if(!cat||!scriptRouteURL)return;
    const head=cat.querySelector(".lexp-dashboard-head");
    if(head&&!head.querySelector(".lroute-catalog-link"))head.append(link("Rutas de aprendizaje ↗",url(scriptRouteURL),"lroute-catalog-link"));
    const params=new URLSearchParams(location.search),topic=params.get("ejercicio_tema"),id=params.get("ejercicio_id"),
      route=params.get("ruta"),concept=params.get("concepto");
    if(!topic&&!id)return;
    const returned=url(scriptRouteURL,validId(route)?{ruta:route,concepto:validId(concept)?concept:undefined}:{});
    const matches=[...cat.querySelectorAll("[data-lean-exercise]")].filter(el=>el.dataset.lexTopic===topic&&el.dataset.lexId===id);
    if(!validId(topic)||!validId(id)||matches.length!==1){
      const note=make("p","No se encontró un ejercicio único para este enlace. ","lroute-link-message");
      note.append(link("Volver a la ruta",returned));cat.prepend(note);return;
    }
    const target=matches[0];
    const row=make("p",undefined,"lroute-exercise-return");
    row.append(link("← Volver a la ruta de aprendizaje",returned));
    target.prepend(row);target.classList.add("lroute-exercise-target");
    // The stage-12 catalogue initializes before this defer script. Clear filters only if
    // they have hidden the requested target, without touching the actual personal states.
    if(target.hidden||target.closest("[data-lexp-topic-group]")?.hidden)cat.querySelector("[data-lexp-clear]")?.click();
    target.tabIndex=-1;requestAnimationFrame(()=>focusStep(target,target));
  }

  function init(root){
    const $=name=>root.querySelector("[data-lroute-"+name+"]");
    const message=$("message"),app=$("app"),pick=$("pick"),notice=$("notice");
    let config;
    try{config=parseConfig(JSON.parse(root.dataset.routeConfig));}
    catch(err){message.textContent=err.message;return;}
    let storage=null;try{storage=window.localStorage;}catch(_){}
    const store=createReviewStore(storage);
    let progress=exerciseProgress(storage),order=[],currentCalc=null,currentRoute="";
    const registry=new Map(),resources=new Map(),ui=new Map();
    for(const el of $("exercises").content.querySelectorAll("span")){
      const d=el.dataset;
      if(validId(d.topic)&&validId(d.id))registry.set(key(d.topic,d.id),{topic:d.topic,id:d.id,title:d.title||d.id,level:d.level});
    }
    for(const el of $("resources").content.querySelectorAll("span")){
      const d=el.dataset;let deps=null;
      try{deps=JSON.parse(d.deps);}catch(_){}
      resources.set(d.concept,{postURL:d.postUrl,exists:d.exists==="true",name:d.name,status:d.status,commit:d.commit,deps});
    }
    for(const [id,r] of config.routes){
      const op=make("option",r.title);op.value=id;pick.append(op);
    }
    const p=new URLSearchParams(location.search);
    pick.value=config.routes.has(p.get("ruta"))?p.get("ruta"):[...config.routes.keys()][0];
    function setLocation(concept){
      try{
        const u=new URL(location.href);u.searchParams.set("ruta",currentRoute);
        if(concept)u.searchParams.set("concepto",concept);else u.searchParams.delete("concepto");
        history.replaceState(null,"",u.href);
      }catch(_){}
    }
    function go(id){
      const step=ui.get(id);
      if(!step)return;
      step.card.open=true;setLocation(id);focusStep(step.card,step.summary);
    }
    function makePractice(c,id,optional){
      const record=registry.get(key(c.topic,id));
      if(optional&&!record)return null;
      const row=make("li"),status=make("span",undefined,"lroute-ex-state");
      if(record){
        const label=record.title+(optional?" (opcional)":"");
        row.append(link(label,url(root.dataset.catalogUrl,{ejercicio_tema:c.topic,ejercicio_id:id,ruta:currentRoute,concepto:c.id})));
      }else row.append(make("span","Ejercicio aún no publicado: "+id));
      row.append(status);
      return {row,status,id,optional};
    }
    function makeTechnical(c){
      const details=make("details",undefined,"lroute-technical");
      details.append(make("summary","Referencias técnicas de Lean"));
      const technical=technicalRefs(c.id,resources,config.concepts),res=resources.get(c.id);
      if(!technical.available){
        details.append(make("p","No hay extracción de dependencias válida para la ficha relacionada. La ruta didáctica no depende de esa extracción."));
        return details;
      }
      details.append(make("p","Referencias directas del tipo o del cuerpo elaborado, limitadas a las declaraciones vinculadas a los conceptos configurados, de la misma revisión."));
      if(technical.refs.length){
        const list=make("ul");
        for(const ref of technical.refs){
          const c2=config.concepts.get(ref.id),li=make("li");
          li.append(link(ref.title,url(root.dataset.docUrl,{tema:c2.topic,id:c2.result})),document.createTextNode(" · "+ref.kind+" · "+ref.name));
          list.append(li);
        }
        details.append(list);
      }else details.append(make("p","No se encontraron referencias directas a otras fichas vinculadas. Puede haber constantes de Mathlib o de otros módulos."));
      if(technical.partial)details.append(make("p","El cuerpo no está disponible; solo se consultó el tipo."));
      details.append(link("Abrir grafo completo de esta declaración ↗",url(root.dataset.graphUrl,{declaracion:res.name})));
      return details;
    }
    function makeStep(c){
      const card=make("details",undefined,"lroute-step"),summary=make("summary"),
        badge=make("span",undefined,"lroute-badge"),title=make("span",c.title,"lroute-step-title");
      card.dataset.lrouteConcept=c.id;summary.append(title,badge);card.append(summary);
      const inner=make("div",undefined,"lroute-step-content");
      inner.append(make("p",c.study,"lroute-study"));
      const resourceRow=make("div",undefined,"lroute-resources"),resource=resources.get(c.id);
      if(resource?.postURL){
        resourceRow.append(link("Leer la nota ↗",url(resource.postURL)));
      }
      if(resource?.exists&&c.result){
        resourceRow.append(link("Ficha formal relacionada ↗",url(root.dataset.docUrl,{tema:c.topic,id:c.result})));
        if(validDeps(resource))resourceRow.append(link("Grafo de Lean ↗",url(root.dataset.graphUrl,{declaracion:resource.name})));
      }else if(c.result)resourceRow.append(make("span","Ficha formal aún no publicada.","lroute-muted"));
      if(resourceRow.childNodes.length)inner.append(resourceRow);
      const requirements=make("div",undefined,"lroute-req"),reqButtons=new Map();
      if(c.requires.length){
        requirements.append(make("span","Revisar antes:","lroute-req-label"));
        for(const id of c.requires){
          const b=button(config.concepts.get(id)?.title||id);b.addEventListener("click",()=>go(id));requirements.append(b);reqButtons.set(id,b);
        }
        inner.append(requirements);
      }
      const review=make("input");review.type="checkbox";review.setAttribute("aria-label","He revisado: "+c.title);
      const label=make("label",undefined,"lroute-review");label.append(review,make("span","He revisado este concepto"));
      review.addEventListener("change",()=>{
        try{
          const saved=store.set(c.id,review.checked);if(!saved)notice.textContent="La lectura se conserva solo en esta pestaña. Exporta antes de salir.";
          refresh();
        }catch(err){notice.textContent=err.message;refresh();}
      });
      inner.append(label);
      const practices=[...c.exercises.map(id=>makePractice(c,id,false)),...c.optional.map(id=>makePractice(c,id,true)).filter(Boolean)];
      if(practices.length){
        inner.append(make("strong","Ejercicios"));
        const list=make("ul",undefined,"lroute-practice");for(const item of practices)list.append(item.row);inner.append(list);
      }else inner.append(make("p","Sin ejercicio obligatorio: marca la lectura tras revisar el concepto.","lroute-muted"));
      if(c.result)inner.append(makeTechnical(c));
      card.append(inner);
      ui.set(c.id,{card,summary,badge,review,reqButtons,practices});
      return card;
    }
    function describe(s){
      if(s.complete)return s.available?"Completado":"Completado · revisar previos";
      if(s.status==="waiting")return "Previos pendientes";
      if(s.status==="ready-study")return "Por revisar";
      if(s.status==="ready-practice")return "Por practicar";
      return "Práctica no disponible";
    }
    function progressMeter(calc){
      const row=make("div",undefined,"lroute-summary-row");
      row.append(make("strong",calc.done+" de "+calc.total+" pasos completados"),make("span",calc.percent+" %"));
      const meter=make("progress");meter.max=calc.total||1;meter.value=calc.done;meter.setAttribute("aria-label",calc.done+" de "+calc.total+" pasos completados");
      const ex=make("p",calc.exerciseKnown?calc.exerciseDone+" de "+calc.exerciseTotal+" ejercicios obligatorios completados.":"No se puede leer el estado de los ejercicios.","lroute-muted");
      if(calc.missing)ex.textContent+=" "+calc.missing+" ejercicio(s) obligatorio(s) aún no publicado(s).";
      $("summary").replaceChildren(row,meter,ex);
    }
    function refresh(){
      store.refresh();progress=exerciseProgress(storage);
      const calc=calculate(order,registry,progress,store.values);currentCalc=calc;
      progressMeter(calc);
      for(const [id,s] of calc.steps){
        const e=ui.get(id);if(!e)continue;
        e.review.checked=s.read;e.badge.textContent=describe(s);e.badge.dataset.state=s.status;
        e.card.classList.toggle("lroute-completed",s.complete);
        e.card.classList.toggle("lroute-recommended",calc.next?.c.id===id);
        for(const [pre,b] of e.reqButtons){
          const ready=calc.steps.get(pre)?.chainComplete;
          b.textContent=(ready?"✓ ":"")+config.concepts.get(pre).title;
          b.title=ready?"Prerrequisito completado":"Prerrequisito por completar";
        }
        for(const item of e.practices){
          const found=(item.optional?s.optional:s.required).find(p=>p.id===item.id);
          if(!found)continue;
          item.status.dataset.state=found.state;
          item.status.textContent=exerciseLabel[found.state]||(found.state==="missing"?"No publicado":"Estado no disponible");
        }
      }
      const next=$("next"),cont=$("continue");
      if(calc.next){
        const s=calc.next;next.replaceChildren(make("strong","Siguiente paso recomendado: "+s.c.title),
          make("p",s.status==="ready-study"?"Revisa el concepto y marca la lectura cuando termines.":"Resuelve los ejercicios obligatorios y marca su estado en el catálogo."));
      }else if(calc.total&&calc.done===calc.total){
        next.replaceChildren(make("strong","Ruta completada según tu registro personal."));
      }else next.replaceChildren(make("p",calc.total?"No hay un siguiente paso disponible: revisa ejercicios faltantes o el estado del almacenamiento.":""));
      cont.disabled=!calc.next;
      const memory=$("memory");
      memory.textContent=(store.mode==="ok"?"Las lecturas se guardan en este navegador.":"No se puede guardar permanentemente el registro de lecturas; exporta antes de salir. ")+
        (store.mode==="corrupt"?"Los datos previos ilegibles se conservan hasta importar o restablecer. ":"")+
        " El progreso de ejercicios se lee del sistema anterior; exporta las lecturas y los estados de ejercicios por separado.";
    }
    function selectRoute(id,target,initial=false){
      currentRoute=id;ui.clear();$("path").replaceChildren();$("description").textContent=config.routes.get(id)?.description||"";
      try{order=routeOrder(config,id);}
      catch(err){order=[];message.textContent="Configuración de la ruta: "+err.message;refresh();setLocation(null);return;}
      message.textContent="";for(const c of order)$("path").append(makeStep(c));
      refresh();
      if(target&&ui.has(target)){go(target);return;}
      const first=currentCalc.next?.c.id||order[0]?.id;
      if(first&&ui.has(first))ui.get(first).card.open=true;
      if(!initial)setLocation(null);
    }
    pick.addEventListener("change",()=>selectRoute(pick.value,null));
    $("continue").addEventListener("click",()=>{refresh();if(currentCalc.next)go(currentCalc.next.c.id);});
    $("export").addEventListener("click",()=>{
      try{
        store.refresh();const blob=new Blob([encodeReviews(store.values)],{type:"application/json;charset=utf-8"});
        const href=URL.createObjectURL(blob),a=link("Lecturas",href);a.download="lean-lecturas.json";
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
        notice.textContent="Se solicitó la descarga de lean-lecturas.json.";
      }catch(err){notice.textContent=err.message;}
    });
    const file=$("file");$("import").addEventListener("click",()=>file.click());
    file.addEventListener("change",async()=>{
      const selected=file.files?.[0];file.value="";
      if(!selected)return;
      try{
        if(selected.size>BYTES)throw Error("El archivo supera 4 MB.");
        const imported=decodeReviews(await selected.text());
        if(!window.confirm("¿Reemplazar todas tus lecturas marcadas por el contenido del respaldo? Los ejercicios y sus borradores no cambian."))return;
        const saved=store.replace(imported);refresh();notice.textContent=saved?"Lecturas importadas.":"Lecturas importadas en memoria; exporta antes de salir.";
      }catch(err){notice.textContent="No se importó ninguna lectura: "+err.message;}
    });
    $("reset").addEventListener("click",()=>{
      if(!window.confirm("¿Restablecer todas las lecturas marcadas? No se modifican los ejercicios, borradores ni formalizaciones."))return;
      try{const saved=store.replace(new Set());refresh();notice.textContent=saved?"Lecturas restablecidas.":"Lecturas restablecidas en memoria; no se pudo guardar.";}
      catch(err){notice.textContent=err.message;}
    });
    window.addEventListener("storage",event=>{if(event.key===REVIEW_KEY||event.key===EXERCISE_KEY||event.key===null)refresh();});
    window.addEventListener("pageshow",refresh);window.addEventListener("focus",refresh);
    app.hidden=false;selectRoute(pick.value,p.get("concepto"),true);
  }
  document.querySelectorAll("[data-lroute]").forEach(init);
  catalogLinks();
})();
