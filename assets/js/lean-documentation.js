(function(){
  "use strict";
  const ALLOWED = new Set(["propext", "Classical.choice", "Quot.sound"]);
  const order = (a,b) => a.localeCompare(b,"en");
  const string = x => typeof x === "string" && x.trim().length > 0;
  const refs = x => Array.isArray(x) && x.every(string);
  const parse = x => { try { return JSON.parse(x); } catch (_) { return null; } };
  const key = r => JSON.stringify([r.topic,r.id]);
  const valid = r => {
    const v = r.verification;
    return Boolean(v && v.status === "verified" && /^[a-f0-9]{40}$/.test(v.commit) &&
      string(v.toolchain) && v.resolved_declaration === r.name &&
      Array.isArray(v.axioms) && v.axioms.every(a => ALLOWED.has(a)) &&
      (r.kind === "own" || r.kind === "mathlib"));
  };
  const validDoc = r => {
    const d = r.documentation;
    return Boolean(valid(r) && d && d.schema === 1 && d.commit === r.verification.commit &&
      d.declaration === r.name && string(d.signature));
  };
  const validDeps = r => {
    const d = r.dependencies;
    return Boolean(valid(r) && d && d.schema === 1 && d.commit === r.verification.commit &&
      d.declaration === r.name && refs(d.type_refs) && (d.body_refs === null || refs(d.body_refs)));
  };
  function model(records){
    const byKey = new Map(), byName = new Map();
    for (const r of records) {
      if (!string(r.topic) || !string(r.id) || !string(r.name)) continue;
      if (byKey.has(key(r))) continue; // Registry identity is the pair (topic, id).
      byKey.set(key(r),r);
      if (!byName.has(r.name)) byName.set(r.name,[]);
      byName.get(r.name).push(r);
    }
    return {byKey,byName,records:[...byKey.values()]};
  }
  function selectRecord(m,params){
    const t=params.get("tema"), id=params.get("id"), n=params.get("declaracion");
    if (t !== null || id !== null) {
      if (t === null || id === null) return {state:"missing",message:"El enlace necesita tanto tema como id."};
      const record=m.byKey.get(JSON.stringify([t,id]));
      return record ? {state:"found",record} : {state:"missing",message:"No se encontró esa ficha en el registro publicado."};
    }
    if(n !== null){
      const matches=m.byName.get(n)||[];
      if(matches.length===1) return {state:"found",record:matches[0]};
      if(matches.length>1) return {state:"multiple",matches,message:"Esta declaración aparece en varios temas. Elige la ficha correspondiente."};
      return {state:"missing",message:"No se encontró esa declaración en el índice."};
    }
    return {state:"empty",message:m.records.length?"Selecciona una declaración para abrir su documentación.":"Todavía no hay formalizaciones registradas."};
  }
  function relations(r){
    const out = new Map();
    if(!validDeps(r)) return out;
    for (const n of r.dependencies.type_refs) out.set(n,"type");
    for (const n of r.dependencies.body_refs || []) out.set(n,out.has(n)?"both":"body");
    return out;
  }
  function reverseUses(m,r){
    if(!valid(r)) return [];
    const commit=r.verification.commit, used=[];
    for(const candidate of m.records){
      if(candidate.name===r.name || !validDeps(candidate) || candidate.verification.commit!==commit) continue;
      const type=relations(candidate).get(r.name);
      if(type) used.push({record:candidate,type});
    }
    return used.sort((a,b)=>order(a.record.name,b.record.name) || order(a.record.topic,b.record.topic) || order(a.record.id,b.record.id));
  }
  function namesForCommit(m,name,r){
    const list=m.byName.get(name)||[];
    return valid(r) ? list.filter(x=>valid(x)&&x.verification.commit===r.verification.commit) : [];
  }
  const labelType={type:"Tipo",body:"Cuerpo",both:"Tipo y cuerpo"};
  function detailURL(base,r){
    const url=new URL(base);
    url.searchParams.set("tema",r.topic);
    url.searchParams.set("id",r.id);
    url.searchParams.delete("declaracion");
    return url;
  }
  function canonicalURL(base,name){
    const url=new URL(base);
    url.searchParams.set("declaracion",name);
    url.searchParams.delete("tema"); url.searchParams.delete("id");
    return url;
  }
  function safeLink(value,current,local=false){
    if(!string(value)) return null;
    try{
      const base=new URL(current), url=new URL(value,base);
      if(local) return url.origin===base.origin && ["http:","https:"].includes(url.protocol)?url.href:null;
      return url.protocol==="https:" && !url.username && !url.password ? url.href:null;
    }catch(_){return null}
  }
  if(typeof module!=="undefined"&&module.exports) module.exports={key,valid,validDoc,validDeps,model,selectRecord,relations,reverseUses,namesForCommit,detailURL,canonicalURL,safeLink};
  if(typeof document==="undefined") return;
  function elem(tag,text,cls){
    const e=document.createElement(tag);
    if(text!==undefined)e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }
  function anchor(text,href,cls){
    const a=elem("a",text,cls); a.href=href; return a;
  }
  function block(title,body){
    const section=elem("section",undefined,"lwd-section");
    section.append(elem("h2",title)); body(section); return section;
  }
  function codePanel(section,text,label){
    const tools=elem("div",undefined,"lwd-code-tools");
    const button=elem("button","Copiar "+label,"lwd-button");
    button.type="button";
    const status=elem("span","","lwd-caption"); status.setAttribute("role","status");
    const pre=elem("pre",undefined,"lwd-code");
    pre.append(elem("code",text));
    button.addEventListener("click",async()=>{
      try{
        if(!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("clipboard");
        await navigator.clipboard.writeText(text);status.textContent="Copiado.";
      }catch(_){status.textContent="Selecciona el texto para copiarlo manualmente.";}
    });
    tools.append(button,status);
    section.append(tools,pre);
  }
  function init(root){
    const $=s=>root.querySelector(s);
    const base=new URL(root.dataset.selfUrl,location.href);
    const index=new URL(root.dataset.indexUrl,location.href);
    const graph=new URL(root.dataset.graphUrl,location.href);
    const records=[...$("[data-lwd-records]").content.querySelectorAll("[data-lwd-record]")].map(el=>{
      const d=el.dataset;
      return {...d,code:parse(d.code),verification:parse(d.verification),
        dependencies:parse(d.dependencies),documentation:parse(d.documentation)};
    });
    const m=model(records), picker=$("[data-lwd-select]"), content=$("[data-lwd-content]");
    const heading=$("[data-lwd-heading]"), message=$("[data-lwd-message]");
    const initialTitle=document.title;
    function entryLink(r,text=r.name){return anchor(text,detailURL(base,r).href);}
    function chooseList(container,records){
      const list=elem("ul",undefined,"lwd-list");
      for(const record of records){
        const li=elem("li");
        li.append(entryLink(record,record.name),elem("span",record.topicTitle+" · "+record.id,"lwd-caption"));
        list.append(li);
      }
      container.append(list);
    }
    for(const r of [...m.records].sort((a,b)=>order(a.name,b.name)||order(a.topic,b.topic)||order(a.id,b.id))){
      const option=elem("option",r.name+" — "+r.topicTitle+" / "+r.id);
      option.value=key(r);picker.append(option);
    }
    $("[data-lwd-selector]").hidden=!m.records.length;
    picker.addEventListener("change",()=>{
      const selected=m.byKey.get(picker.value);
      // Real address navigation makes the permalink bookmarkable and preserves browser back.
      location.assign(selected?detailURL(base,selected).href:base.href);
    });
    const state=selectRecord(m,new URLSearchParams(location.search));
    if(state.state!=="found"){
      message.textContent=state.message;
      if(state.state==="multiple")chooseList(content,state.matches);
      return;
    }
    const r=state.record, v=r.verification || {};
    picker.value=key(r);
    heading.textContent=r.name;
    document.title=r.name+" · "+initialTitle;
    message.hidden=true;
    if(r.label)content.append(elem("p",r.label,"lwd-description"));
    const meta=elem("div",undefined,"lwd-meta");
    meta.append(elem("span",r.kind==="own"?"Lean propio":r.kind==="mathlib"?"Mathlib":"Otro tipo","lwd-badge"),
                elem("span",valid(r)?"Verificado":"Sin verificación válida",valid(r)?"lwd-badge lwd-ok":"lwd-badge lwd-warn"));
    content.append(meta);
    const topic=elem("p",r.topicTitle+" · "+r.id,"lwd-caption");content.append(topic);
    const actions=elem("div",undefined,"lwd-actions");
    const post=safeLink(r.postUrl,location.href,true);
    const source=safeLink(r.sourceUrl,location.href);
    if(post){
      const note=new URL(post);
      note.searchParams.set("lean_tema",r.topic);
      note.searchParams.set("lean_id",r.id);
      note.hash="";
      actions.append(anchor("Ver formalización en la nota",note.href));
    }
    if(source)actions.append(anchor(r.kind==="mathlib"?"Ver referencia registrada en AS1Lean":"Ver código fuente",source));
    const g=new URL(graph);g.searchParams.set("declaracion",r.name);
    actions.append(anchor("Ver en el grafo",g.href));
    const i=new URL(index);i.searchParams.set("q",r.name);i.searchParams.set("tema",r.topic);
    actions.append(anchor("Buscar en el índice",i.href));
    content.append(actions);

    content.append(block("Enunciado formal",section=>{
      if(validDoc(r)){
        section.append(elem("p","Firma emitida por Lean mediante #check en la revisión verificada.","lwd-caption"));
        codePanel(section,r.documentation.signature,"enunciado");
      }else{
        section.append(elem("p","Firma todavía no disponible para esta revisión. Ejecuta el workflow de documentación de la etapa 8.","lwd-warning"));
      }
    }));
    content.append(block(r.kind==="mathlib"?"Referencia Lean":"Código y demostración",section=>{
      if(r.kind==="mathlib")section.append(elem("p","El bloque referencia un resultado existente de Mathlib. No contiene una demostración propia ni reproduce el código interno de Mathlib.","lwd-caption"));
      else section.append(elem("p","Bloque original de la declaración, incluida su demostración o implementación si está presente.","lwd-caption"));
      if(string(r.code))codePanel(section,r.code,"código");
      else section.append(elem("p","No hay código registrado.","lwd-caption"));
    }));
    const deps=relations(r);
    function referenceList(section,items,internal){
      if(!items.length){
        section.append(elem("p","Ninguna en los datos disponibles.","lwd-caption"));
        return;
      }
      const list=elem("ul",undefined,"lwd-list");
      for(const [name,type,targets] of items){
        const li=elem("li");
        if(internal){
          const link=targets.length===1?entryLink(targets[0],name):anchor(name,canonicalURL(base,name).href);
          if(name===r.name)li.append(elem("code",name),elem("span","Autorreferencia","lwd-caption"));
          else li.append(link);
        } else {
          li.append(elem("code",name));
          if(m.byName.has(name))li.append(elem("span","Existe en otra revisión o sin verificar","lwd-caption"));
        }
        li.append(elem("span",labelType[type],"lwd-relation"));
        list.append(li);
      }
      section.append(list);
    }
    content.append(block("Dependencias directas",section=>{
      if(!validDeps(r)){
        section.append(elem("p","No existe una extracción válida para esta revisión; no se puede determinar la lista.","lwd-warning"));return;
      }
      if(r.dependencies.body_refs===null)section.append(elem("p","El cuerpo no está disponible en el entorno importado. La lista solo contiene referencias del tipo.","lwd-warning"));
      const all=[...deps].sort((a,b)=>order(a[0],b[0])).map(([n,t])=>[n,t,namesForCommit(m,n,r)]);
      section.append(elem("h3","En el índice (misma revisión)"));
      referenceList(section,all.filter(x=>x[2].length),true);
      section.append(elem("h3","Otras constantes"));
      const ext=elem("details",undefined,"lwd-external");
      ext.append(elem("summary","Mostrar "+all.filter(x=>!x[2].length).length+" referencias externas o sin correspondencia verificada"));
      referenceList(ext,all.filter(x=>!x[2].length),false);
      section.append(ext);
    }));
    content.append(block("Resultados que la utilizan",section=>{
      if(!valid(r)){
        section.append(elem("p","Sin una revisión auditada no es posible establecer usos compatibles.","lwd-warning"));return;
      }
      const uses=reverseUses(m,r);
      if(!uses.length)section.append(elem("p","No se registraron usos directos en las declaraciones auditadas de esta revisión. No implica que no existan otros usos.","lwd-caption"));
      else{
        const list=elem("ul",undefined,"lwd-list");
        for(const {record,type} of uses){
          const li=elem("li");li.append(entryLink(record),elem("span",record.topicTitle+" · "+record.id,"lwd-caption"),
                                        elem("span",labelType[type],"lwd-relation"));list.append(li);
        }
        section.append(list);
      }
      const same=m.records.filter(x=>x.name!==r.name&&valid(x)&&x.verification.commit===v.commit);
      const unavailable=same.filter(x=>!validDeps(x) || x.dependencies.body_refs===null).length;
      section.append(elem("p","Usos directos según el índice publicado en la misma revisión."+ (unavailable?" Hay "+unavailable+" entradas con extracción ausente o cuerpo no disponible.":""),"lwd-caption"));
    }));
    const aliases=(m.byName.get(r.name)||[]).filter(x=>key(x)!==key(r));
    if(aliases.length)content.append(block("Otras fichas con el mismo nombre",section=>chooseList(section,aliases)));
    content.append(block("Verificación y procedencia",section=>{
      const dl=elem("dl",undefined,"lwd-provenance");
      function item(k,value,mono=false){
        const dt=elem("dt",k), dd=elem("dd");
        if(mono)dd.append(elem("code",value));else dd.textContent=value;
        dl.append(dt,dd);
      }
      item("Tema",r.topic,true);item("ID",r.id,true);item("Archivo",r.file||"No registrado",true);
      if(valid(r)){
        item("Toolchain",v.toolchain,true);item("Revisión auditada",v.commit,true);
        if(string(v.lean_version))item("Versión de Lean",v.lean_version,true);
        item("Axiomas registrados",v.axioms.length?v.axioms.join(", "):"Ninguno",true);
      }else item("Estado","Sin metadatos válidos de auditoría");
      section.append(dl);
    }));
  }
  document.querySelectorAll("[data-lean-doc]").forEach(init);
})();
