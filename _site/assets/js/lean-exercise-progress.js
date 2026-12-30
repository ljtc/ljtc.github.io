(function(){
  "use strict";
  const STORAGE_KEY="lean-exercise-progress:v1";
  const FORMAT="lean-exercise-progress";
  const MAX_BYTES=4*1024*1024, MAX_RECORDS=10000;
  const STATES=Object.freeze({pending:"Pendiente","in-progress":"En progreso",completed:"Completado"});
  const validState=s=>typeof s==="string"&&Object.hasOwn(STATES,s);
  const validId=s=>typeof s==="string"&&s.length>0&&s.length<=200&&s.trim()===s&&!/[\u0000-\u001f\u007f]/.test(s);
  const key=(topic,id)=>JSON.stringify([topic,id]);
  const stateOf=(records,topic,id)=>records.get(key(topic,id))?.state||"pending";
  const normalize=s=>String(s??"").normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("es");
  const bytes=s=>new TextEncoder().encode(s).length;

  function decode(text){
    if(typeof text!=="string"||text.length>MAX_BYTES||bytes(text)>MAX_BYTES)throw Error("El archivo de progreso supera el límite de 4 MB.");
    let obj;
    try{obj=JSON.parse(text);}catch(_){throw Error("El archivo no contiene JSON válido.");}
    if(!obj||typeof obj!=="object"||Array.isArray(obj)||obj.format!==FORMAT||obj.version!==1||!Array.isArray(obj.records))
      throw Error("Formato o versión de progreso incompatible.");
    if(obj.records.length>MAX_RECORDS)throw Error("Demasiados registros de progreso.");
    const result=new Map(),seen=new Set();
    for(const r of obj.records){
      if(!r||typeof r!=="object"||Array.isArray(r)||!validId(r.topic)||!validId(r.id)||!validState(r.state))
        throw Error("El archivo contiene un identificador o estado inválido.");
      const k=key(r.topic,r.id);
      if(seen.has(k))throw Error("El archivo contiene ejercicios duplicados.");
      seen.add(k);
      if(r.state!=="pending")result.set(k,{topic:r.topic,id:r.id,state:r.state});
    }
    return result;
  }
  function encode(records){
    const list=[...records.values()].filter(r=>r.state!=="pending")
      .map(r=>({topic:r.topic,id:r.id,state:r.state}))
      .sort((a,b)=>a.topic.localeCompare(b.topic)||a.id.localeCompare(b.id));
    if(list.length>MAX_RECORDS)throw Error("Demasiados registros de progreso.");
    const text=JSON.stringify({format:FORMAT,version:1,records:list},null,2)+"\n";
    if(bytes(text)>MAX_BYTES)throw Error("El progreso supera el límite de 4 MB.");
    return text;
  }

  // No exercise draft, source code, user identity or audit record is stored here.
  function createStore(storage){
    let records=new Map(),mode="unavailable",dirty=false;
    function refresh(){
      if(dirty)return;
      let raw;
      try{if(!storage)throw Error("storage");raw=storage.getItem(STORAGE_KEY);}
      catch(_){mode="unavailable";return;}
      try{records=raw===null?new Map():decode(raw);mode="ok";}
      catch(_){mode="corrupt";}
    }
    function write(next,{force=false}={}){
      // Validate serialization before changing any in-memory or persistent state.
      const payload=encode(next);
      records=new Map(next);
      if(!force&&mode!=="ok"){dirty=true;return false;}
      try{if(!storage)throw Error("storage");storage.setItem(STORAGE_KEY,payload);mode="ok";dirty=false;return true;}
      catch(_){mode="unavailable";dirty=true;return false;}
    }
    function set(topic,id,state,{onlyPending=false}={}){
      if(!validId(topic)||!validId(id)||!validState(state))throw Error("Estado personal inválido.");
      refresh();
      if((onlyPending&&stateOf(records,topic,id)!=="pending")||stateOf(records,topic,id)===state)return mode==="ok"&&!dirty;
      const next=new Map(records),k=key(topic,id);
      if(state==="pending")next.delete(k);
      else next.set(k,{topic,id,state});
      return write(next);
    }
    function replace(next){
      // Imports and reset are explicit, confirmed replacement operations.
      return write(new Map(next),{force:true});
    }
    refresh();
    return {refresh,set,replace,get records(){return new Map(records);},
      get mode(){return mode;},get dirty(){return dirty;}};
  }
  function unique(items){
    const found=new Map();
    for(const item of items)if(!found.has(key(item.topic,item.id)))found.set(key(item.topic,item.id),item);
    return [...found.values()];
  }
  function summarize(items,records){
    const count={total:0,pending:0,"in-progress":0,completed:0,percent:0};
    for(const item of unique(items)){count.total++;count[stateOf(records,item.topic,item.id)]++;}
    count.percent=count.total?Math.round(100*count.completed/count.total):0;
    return count;
  }
  function grouped(items,getKey){
    const groups=new Map();
    for(const item of unique(items)){
      const k=getKey(item);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(item);
    }
    return groups;
  }
  function matches(item,filters,records){
    const state=stateOf(records,item.topic,item.id);
    if(filters.chapter&&filters.chapter!==item.chapterKey)return false;
    if(filters.topic&&filters.topic!==item.topic)return false;
    if(filters.level&&filters.level!==item.level)return false;
    if(filters.state==="unfinished"&&state==="completed")return false;
    if(filters.state&&filters.state!=="unfinished"&&state!==filters.state)return false;
    const haystack=normalize([item.title,item.prompt,item.topicTitle,item.chapterTitle,item.level,item.topic,item.id].join(" "));
    return normalize(filters.search).trim().split(/\s+/).filter(Boolean).every(term=>haystack.includes(term));
  }
  function nextExercise(items,records){
    const all=unique(items);
    return all.find(i=>stateOf(records,i.topic,i.id)==="in-progress")||
      all.find(i=>stateOf(records,i.topic,i.id)==="pending")||null;
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={
    STORAGE_KEY,FORMAT,MAX_BYTES,STATES,key,stateOf,decode,encode,createStore,summarize,grouped,matches,nextExercise
  };
  if(typeof document==="undefined")return;

  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const button=(cls,text)=>{
    const el=make("button",cls,text);el.type="button";return el;
  };
  let storage=null;
  try{storage=window.localStorage;}catch(_){}
  const store=createStore(storage);
  const cards=[],catalogs=[];
  const info=()=>{
    if(store.mode==="ok")return "Guardado en este navegador. La copia JSON incluye estados, no borradores ni demostraciones.";
    if(store.mode==="corrupt")return "No se pudo leer el progreso guardado. No se sobrescribirá sin importar o restablecer explícitamente; los cambios son temporales.";
    return "El almacenamiento local no está disponible. Los cambios se conservan solo en esta pestaña; exporta el progreso antes de salir.";
  };
  function exportFile(){
    store.refresh();
    const json=encode(store.records);
    const blob=new Blob([json],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=make("a");
    a.href=url;a.download="lean-progreso.json";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function setState(item,state,options){
    try{
      const saved=store.set(item.topic,item.id,state,options);
      renderAll();
      if(!saved)for(const c of catalogs)c.message.textContent="El último cambio se conserva en memoria; exporta antes de abandonar esta página.";
    }catch(err){
      renderAll();
      item.warning.hidden=false;item.warning.textContent=err.message;
      for(const c of catalogs)c.message.textContent=err.message;
    }
  }
  function enhance(root){
    if(root.dataset.lexpReady==="true")return;
    const body=root.querySelector("[data-lex-body]"),actions=root.querySelector("[data-lex-actions]"),head=root.querySelector(".lex-head");
    const {lexTopic:topic,lexId:id}=root.dataset;
    if(!head||!body||!actions||actions.hidden||!validId(topic)||!validId(id))return;
    let config;
    try{config=JSON.parse(root.dataset.lexConfig);}catch(_){return;}
    if(!config||typeof config.title!=="string")return;
    const group=root.closest("[data-lexp-topic-group]");
    const chapter=group?.dataset.chapter||"";
    const box=make("div","lexp-card-state");
    const label=make("label"),select=make("select");
    label.append(make("span",null,"Mi estado"),select);
    select.setAttribute("aria-label","Mi estado: "+config.title);
    for(const [value,name] of Object.entries(STATES)){
      const op=make("option",null,name);op.value=value;select.append(op);
    }
    const warning=make("p","lexp-card-warning");warning.hidden=true;warning.setAttribute("role","status");
    const backup=button("lexp-button lexp-emergency-export","Exportar estados de esta sesión");backup.hidden=true;
    box.append(label,make("p","lexp-state-help","Valoración personal, no verificación de Lean."),warning,backup);
    head.insertAdjacentElement("afterend",box);
    const item={root,body,select,warning,backup,topic,id,group,
      title:config.title,prompt:typeof config.prompt==="string"?config.prompt:"",
      level:typeof config.level==="string"&&config.level.trim()?config.level.trim():"Sin nivel",
      topicTitle:group?.dataset.topicTitle||topic,
      chapterKey:chapter?"chapter:"+chapter:"unassigned",
      chapterTitle:group?.dataset.chapterTitle||"Sin capítulo asignado",
      starter:typeof config.starter==="string"?config.starter.replace(/\r\n?/g,"\n").trimEnd():""};
    select.addEventListener("change",()=>setState(item,select.value));
    // Stage 10 and CodeMirror dispatch the same input event for an edited proof.
    // A restored starter or the initial saved draft is not automatically credited.
    body.addEventListener("input",()=>{
      if(body.value.replace(/\r\n?/g,"\n").trimEnd()===item.starter)return;
      if(stateOf(store.records,topic,id)==="pending")setState(item,"in-progress",{onlyPending:true});
    });
    backup.addEventListener("click",()=>{
      try{exportFile();warning.textContent=info()+" Se solicitó la descarga JSON.";}
      catch(err){warning.textContent=err.message;}
    });
    cards.push(item);
    root.dataset.lexpReady="true";
  }
  function updateCards(records){
    for(const item of cards){
      item.select.value=stateOf(records,item.topic,item.id);
      item.select.dataset.progress=item.select.value;
      item.warning.hidden=store.mode==="ok";
      item.warning.textContent=item.warning.hidden?"":info();
      item.backup.hidden=store.mode==="ok";
    }
  }
  function fillSelect(select,entries,first){
    const chosen=select.value;
    const initial=make("option",null,first);initial.value="";
    select.replaceChildren(initial);
    for(const [value,label] of entries){const op=make("option",null,label);op.value=value;select.append(op);}
    select.value=[...select.options].some(op=>op.value===chosen)?chosen:"";
  }
  function progressLine(count,label){
    const row=make("div","lexp-progress-line");
    const meter=make("progress");meter.max=count.total||1;meter.value=count.completed;
    meter.setAttribute("aria-label",label+": "+count.completed+" de "+count.total+" completados");
    row.append(meter,make("span","lexp-progress-label",count.completed+" de "+count.total+" completados · "+count.percent+" %"));
    return row;
  }
  function metric(value,label){
    const el=make("div","lexp-metric");
    el.append(make("strong",null,String(value)),make("span",null,label));return el;
  }
  function topicOptions(c){
    const candidates=c.chapter.value?c.items.filter(x=>x.chapterKey===c.chapter.value):c.items;
    fillSelect(c.topic,new Map(candidates.map(x=>[x.topic,x.topicTitle])),"Todos");
  }
  function currentFilters(c){
    return {chapter:c.chapter.value,topic:c.topic.value,level:c.level.value,state:c.state.value,search:c.search.value};
  }
  function applyFilters(c,records){
    const filters=currentFilters(c);
    let activeHidden=false;
    const active=document.activeElement;
    const found=[];
    for(const item of c.items){
      const show=matches(item,filters,records);
      if(show)found.push(item);
      else if(active&&item.root.contains(active))activeHidden=true;
      item.root.hidden=!show;
    }
    for(const group of c.groups)group.hidden=!c.items.some(i=>i.group===group&&!i.root.hidden);
    const n=unique(found).length, total=unique(c.items).length;
    c.results.textContent="Se muestran "+n+" de "+total+" ejercicios.";
    c.empty.hidden=n!==0;
    c.empty.textContent=total===0?"Aún no hay ejercicios registrados.":"No hay ejercicios que coincidan con los filtros.";
    if(activeHidden)c.results.focus({preventScroll:true});
  }
  function renderCatalog(c,records){
    const all=summarize(c.items,records);
    const completed=metric(all.completed,"Completados");
    completed.dataset.lexpMetric="completed";
    const ongoing=metric(all["in-progress"],"En progreso");ongoing.dataset.lexpMetric="in-progress";
    const pending=metric(all.pending,"Pendientes");pending.dataset.lexpMetric="pending";
    c.overview.replaceChildren(completed,ongoing,pending,progressLine(all,"Avance total"));
    c.chapters.replaceChildren();
    for(const items of grouped(c.items,x=>x.chapterKey).values()){
      const row=make("div","lexp-chapter-row");
      row.dataset.lexpChapterRow=items[0].chapterKey;
      row.append(make("strong","lexp-chapter-name",items[0].chapterTitle),
        progressLine(summarize(items,records),items[0].chapterTitle));
      c.chapters.append(row);
    }
    for(const group of c.groups){
      const area=group.querySelector("[data-lexp-topic-progress]");
      if(!area)continue;
      const items=c.items.filter(x=>x.group===group);
      area.replaceChildren(progressLine(summarize(items,records),group.dataset.topicTitle||"Tema"));
      area.hidden=false;
    }
    c.memory.textContent=info();
    // Disable "continue" when no unfinished exercise exists, not when filters hide it.
    c.continue.disabled=!nextExercise(c.items,records);
    applyFilters(c,records);
  }
  function renderAll(){
    const records=store.records;
    updateCards(records);
    for(const c of catalogs)renderCatalog(c,records);
  }
  function registerCatalog(root){
    const $=name=>root.querySelector("[data-lexp-"+name+"]");
    const c={root,items:cards.filter(i=>root.contains(i.root)),groups:[...root.querySelectorAll("[data-lexp-topic-group]")],
      dashboard:$("dashboard"),overview:$("overview"),chapters:$("chapters"),filters:$("filters"),
      chapter:$("chapter"),topic:$("topic"),level:$("level"),state:$("state"),search:$("search"),
      results:$("results"),empty:$("empty"),memory:$("memory"),message:$("message"),
      continue:$("continue"),file:$("file")};
    if(Object.entries(c).some(([name,v])=>name!=="items"&&name!=="groups"&&!v))return;
    fillSelect(c.chapter,new Map(c.items.map(i=>[i.chapterKey,i.chapterTitle])),"Todos");
    topicOptions(c);
    fillSelect(c.level,new Map(c.items.map(i=>[i.level,i.level])),"Todas");
    const filter=()=>applyFilters(c,store.records);
    c.chapter.addEventListener("change",()=>{topicOptions(c);filter();});
    for(const control of [c.topic,c.level,c.state])control.addEventListener("change",filter);
    c.search.addEventListener("input",filter);
    function clear(){
      c.chapter.value="";topicOptions(c);c.topic.value="";c.level.value="";c.state.value="";c.search.value="";
    }
    $("clear").addEventListener("click",()=>{clear();filter();});
    c.continue.addEventListener("click",()=>{
      store.refresh();renderAll();
      const item=nextExercise(c.items,store.records);
      if(!item)return;
      clear();c.state.value="unfinished";filter();
      item.root.scrollIntoView({block:"start"});
      item.select.focus({preventScroll:true});
      c.message.textContent="Continúa con: "+item.title;
    });
    $("export").addEventListener("click",()=>{
      try{exportFile();renderAll();c.message.textContent="Se solicitó la descarga de lean-progreso.json.";}
      catch(err){c.message.textContent=err.message;}
    });
    $("import").addEventListener("click",()=>c.file.click());
    c.file.addEventListener("change",async()=>{
      const file=c.file.files?.[0];c.file.value="";
      if(!file)return;
      try{
        if(file.size>MAX_BYTES)throw Error("El archivo supera el límite de 4 MB.");
        const imported=decode(await file.text());
        const known=new Set(c.items.map(i=>key(i.topic,i.id)));
        const other=[...imported.keys()].filter(k=>!known.has(k)).length;
        if(!window.confirm("¿Importar "+imported.size+" estados no pendientes y sustituir TODOS tus estados personales actuales? Los borradores de código se conservan."))return;
        const saved=store.replace(imported);renderAll();
        c.message.textContent="Estados importados: "+imported.size+". "+
          (other?other+" corresponden a ejercicios que no están en este catálogo y se conservarán. ":"")+
          (saved?"Guardado en este navegador.":"Solo en memoria; exporta antes de cerrar.");
      }catch(err){c.message.textContent="No se importó ningún estado: "+err.message;}
    });
    $("reset").addEventListener("click",()=>{
      if(!window.confirm("¿Restablecer todos los estados personales a Pendiente? Los borradores y las formalizaciones no se borrarán."))return;
      try{
        const saved=store.replace(new Map());renderAll();
        c.message.textContent=saved?"Estados restablecidos; los borradores se conservan.":"Estados restablecidos en memoria; no se pudo guardar el cambio.";
      }catch(err){c.message.textContent=err.message;}
    });
    c.dashboard.hidden=false;c.filters.hidden=false;catalogs.push(c);
  }
  document.querySelectorAll("[data-lean-exercise]").forEach(enhance);
  document.querySelectorAll("[data-lexp-catalog]").forEach(registerCatalog);
  renderAll();
  window.addEventListener("storage",event=>{
    if(event.key===STORAGE_KEY||event.key===null){store.refresh();renderAll();}
  });
  window.addEventListener("pageshow",()=>{store.refresh();renderAll();});
})();
