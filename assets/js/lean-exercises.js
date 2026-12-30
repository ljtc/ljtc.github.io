(function(){
  "use strict";
  const BASE="https://live.lean-lang.org/";
  const PROJECT="mathlib-stable";
  const MAX_URL=12000;
  const namePattern=/^[\p{L}_][\p{L}\p{N}_'₀₁₂₃₄₅₆₇₈₉]*(?:\.[\p{L}_][\p{L}\p{N}_'₀₁₂₃₄₅₆₇₈₉]*)*$/u;
  const normalize=s=>String(s).replace(/\r\n?/g,"\n");
  const trimEnd=s=>normalize(s).trimEnd();
  function config(raw){
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Configuración ausente.");
    for(const field of ["title","declaration","header","starter"]){
      if(typeof raw[field]!=="string"||!raw[field].trim())throw Error("Falta "+field+".");
    }
    const declaration=raw.declaration;
    if(!namePattern.test(declaration))throw Error("Nombre Lean inválido.");
    const header=trimEnd(raw.header).trimStart();
    const prefix=header.startsWith("theorem ")? "theorem ":header.startsWith("lemma ")? "lemma ":null;
    if(!prefix||!header.startsWith(prefix+declaration)||!/[\s(:{\[]/.test(header.charAt((prefix+declaration).length))||!/:=\s*by$/.test(header))
      throw Error("La cabecera debe declarar el nombre indicado y finalizar en := by.");
    if(raw.prelude!==undefined&&typeof raw.prelude!=="string")throw Error("Importaciones inválidas.");
    if(raw.solution!==undefined&&typeof raw.solution!=="string")throw Error("Solución inválida.");
    const project=raw.project||PROJECT;
    if(typeof project!=="string"||!/^[A-Za-z0-9_.-]+$/.test(project))throw Error("Proyecto Lean Web inválido.");
    return {title:raw.title,declaration,header,project,prelude:trimEnd(raw.prelude||"import Mathlib"),
      starter:trimEnd(raw.starter),solution:typeof raw.solution==="string"?trimEnd(raw.solution):null};
  }
  function program(c,body){
    const proof=trimEnd(body).split("\n").map(line=>line.trim()?"  "+line:"").join("\n");
    return c.prelude+"\n\nset_option warningAsError true in\n"+c.header+"\n"+proof+"\n\n#print axioms "+c.declaration+"\n";
  }
  function leanURL(project,code){
    if(!/^[A-Za-z0-9_.-]+$/.test(project))throw Error("Proyecto inválido.");
    const empty=BASE+"#project="+encodeURIComponent(project);
    const url=empty+"&code="+encodeURIComponent(code);
    return {href:url.length<=MAX_URL?url:empty,included:url.length<=MAX_URL};
  }
  function storageKey(topic,id){return "lean-exercise:v1:"+JSON.stringify([topic,id]);}
  function version(c){return JSON.stringify([c.prelude,c.header,c.declaration,c.starter]);}
  function readDraft(storage,k,c){
    try{
      const text=storage.getItem(k);
      if(!text)return null;
      const data=JSON.parse(text);
      return data&&data.version===version(c)&&typeof data.body==="string"?data.body:null;
    }catch(_){return null}
  }
  function writeDraft(storage,k,c,body){
    try{
      if(body===c.starter)storage.removeItem(k);
      else storage.setItem(k,JSON.stringify({version:version(c),body}));
      return true;
    }catch(_){return false}
  }
  function filename(topic,id){
    const safe=(topic+"-"+id).replace(/[^A-Za-z0-9._-]/g,"_").replace(/^\.+/,"").slice(0,100);
    return (safe||"ejercicio")+".lean";
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={config,program,leanURL,storageKey,version,readDraft,writeDraft,filename,MAX_URL};
  if(typeof document==="undefined")return;
  let active=null;
  function getStorage(){try{return window.localStorage;}catch(_){return null;}}
  function init(root){
    if(root.dataset.lexReady==="true")return;
    root.dataset.lexReady="true";
    const $=s=>root.querySelector(s);
    const status=$("[data-lex-status]"),body=$("[data-lex-body]");
    const open=$("[data-lex-open]"),embed=$("[data-lex-embed]"),panel=$("[data-lex-frame-panel]"),slot=$("[data-lex-frame-slot]");
    const solution=$("[data-lex-use-solution]");
    const say=text=>{status.textContent=text;};
    let c;
    try{c=config(JSON.parse(root.dataset.lexConfig));}
    catch(e){say("Configuración del ejercicio inválida: "+e.message);return;}
    const topic=root.dataset.lexTopic,id=root.dataset.lexId,k=storageKey(topic,id),store=getStorage();
    const saved=readDraft(store,k,c);
    body.value=saved===null?c.starter:saved;
    body.maxLength=24000;
    const current=()=>program(c,body.value);
    function update(){
      let link;
      try{link=leanURL(c.project,current());}
      catch(_){link={href:BASE+"#project="+encodeURIComponent(c.project),included:false};}
      open.href=link.href;
      open.textContent=link.included?"Comprobar en Lean Web ↗":"Abrir Lean Web para pegar el programa ↗";
      embed.disabled=!link.included;
      if(!link.included)embed.title="El programa supera el límite del enlace; copia o descarga el archivo.";
      else embed.title="";
      return link;
    }
    $("[data-lex-actions]").hidden=false;
    $("[data-lex-privacy]").hidden=false;
    if(solution&&c.solution!==null)solution.hidden=false;
    update();
    say(saved===null?"Borrador inicial. El editor local no compila Lean.":"Borrador recuperado de este navegador; todavía no está verificado.");
    function persist(){
      const stored=writeDraft(store,k,c,body.value);
      const link=update();
      let message=stored?"Borrador guardado en este navegador.":"Borrador en memoria; el almacenamiento local no está disponible.";
      if(active&&active.root===root)message+=" El panel muestra la última copia enviada.";
      if(!link.included)message+=" Programa largo: cópialo o descárgalo para usarlo en Lean Web.";
      say(message);
    }
    body.addEventListener("input",persist);
    open.addEventListener("click",()=>{
      const link=update();
      say(link.included?"Se abre Lean Web con una copia del programa; revisa sus mensajes de Lean.":"Se abre Lean Web sin el código largo. Copia el programa y pégalo allí.");
    });
    $("[data-lex-copy]").addEventListener("click",async()=>{
      try{
        if(!navigator.clipboard||!navigator.clipboard.writeText)throw Error("clipboard");
        await navigator.clipboard.writeText(current());say("Programa completo copiado.");
      }catch(_){say("No se pudo copiar. Usa Descargar .lean y abre el archivo.");}
    });
    $("[data-lex-download]").addEventListener("click",()=>{
      const blob=new Blob([current()],{type:"text/plain;charset=utf-8"});
      const url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download=filename(topic,id);
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      say("Se solicitó la descarga del programa Lean.");
    });
    function replace(value){
      if(body.value!==c.starter&&body.value!==value&&!window.confirm("Se reemplazará tu demostración actual. ¿Continuar?"))return;
      body.value=value;persist();
      // Stage 11: the optional editor mirrors the canonical textarea.
      if(!body.hidden)body.focus();
      body.dispatchEvent(new Event("lean-exercise:replace"));
    }
    $("[data-lex-reset]").addEventListener("click",()=>replace(c.starter));
    if(solution&&c.solution!==null)solution.addEventListener("click",()=>replace(c.solution));
    function closeFrame(notice=true){
      slot.replaceChildren();
      panel.hidden=true;
      if(active&&active.root===root)active=null;
      embed.textContent="Abrir panel en la nota";
      if(notice)say("Panel externo cerrado. El borrador de la nota se conserva.");
    }
    embed.addEventListener("click",()=>{
      const link=update();
      if(!link.included)return;
      if(active&&!window.confirm("Se cerrará o reemplazará la sesión externa abierta. Los cambios hechos allí no se guardan en la nota. ¿Continuar?"))return;
      if(active)active.close(false);
      const iframe=document.createElement("iframe");
      iframe.title="Lean Web — "+c.title;
      iframe.referrerPolicy="no-referrer";
      iframe.src=link.href;
      // A fresh frame is needed; updating only the fragment in an existing editor can retain the previous code.
      slot.replaceChildren(iframe);
      panel.hidden=false;
      active={root,close:closeFrame};
      embed.textContent="Volver a enviar al panel";
      say("Se solicitó cargar Lean Web. La página no puede leer sus diagnósticos; usa el Infoview.");
    });
    $("[data-lex-close-frame]").addEventListener("click",()=>{
      if(window.confirm("¿Cerrar la sesión externa? Los cambios realizados allí no vuelven a la nota."))closeFrame();
    });
  }
  document.querySelectorAll("[data-lean-exercise]").forEach(init);
})();
