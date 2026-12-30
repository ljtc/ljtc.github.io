(function(){
  "use strict";
  const STATES=new Set(["own","mathlib","unverified","pending"]);
  const labels={own:"Lean verificado",mathlib:"Mathlib comprobada",unverified:"Sin verificar",pending:"Pendiente"};
  const compact={own:"Lean ✓",mathlib:"Mathlib ✓",unverified:"Lean sin verificar",pending:"Lean pendiente"};
  const key=(topic,id)=>JSON.stringify([topic,id]);
  function groupRecords(records){
    const groups=new Map();
    for(const r of records){
      if(typeof r.topic!=="string"||!r.topic.trim()||typeof r.id!=="string"||!r.id.trim())continue;
      const k=key(r.topic,r.id), state=STATES.has(r.state)?r.state:"unverified";
      if(!groups.has(k))groups.set(k,{key:k,topic:r.topic,id:r.id,name:r.name||r.id,
        label:r.label||"",state,ficha:r.ficha||"",occurrences:[]});
      const g=groups.get(k);
      if(g.state!==state)g.state="unverified"; // A conflicting duplicate cannot count as verified.
      if(!g.ficha&&r.ficha)g.ficha=r.ficha;
      if(!g.label&&r.label)g.label=r.label;
      g.occurrences.push(r);
    }
    return groups;
  }
  function counts(groups){
    const out={total:groups.size,own:0,mathlib:0,unverified:0,pending:0,blocks:0};
    for(const g of groups.values()){out[g.state]++;out.blocks+=g.occurrences.length;}
    return out;
  }
  function requested(params,groups){
    const topic=params.get("lean_tema"),id=params.get("lean_id");
    if(topic===null&&id===null)return {state:"none"};
    if(topic===null||id===null||!topic||!id)return {state:"incomplete"};
    const group=groups.get(key(topic,id));
    return group?{state:"found",group}:{state:"missing",topic,id};
  }
  function noteURL(href,group){
    const url=new URL(href);
    url.searchParams.set("lean_tema",group.topic);
    url.searchParams.set("lean_id",group.id);
    url.hash="";
    return url.href;
  }
  function safeLocal(value,href){
    if(!value)return null;
    try{
      const base=new URL(href),url=new URL(value,base);
      return url.origin===base.origin&&["http:","https:"].includes(url.protocol)&&!url.username&&!url.password?url.href:null;
    }catch(_){return null;}
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={key,groupRecords,counts,requested,noteURL,safeLocal};
  if(typeof document==="undefined")return;

  function elem(tag,text,cls){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  }
  function init(nav){
    if(nav.dataset.lxReady==="true")return;
    nav.dataset.lxReady="true";
    const scope=nav.closest("article")||document;
    const blocks=[...scope.querySelectorAll("[data-lx-block]")];
    const records=blocks.map(el=>({el,topic:el.dataset.lxTopic,id:el.dataset.lxId,
      name:el.dataset.lxName,label:el.dataset.lxLabel,state:el.dataset.lxState,ficha:el.dataset.lxFicha}));
    const groups=groupRecords(records);
    const details=blocks.filter(el=>el.tagName==="DETAILS");
    const $=s=>nav.querySelector(s);
    const count=$("[data-lx-count]"),list=$("[data-lx-list]"),listWrap=$("[data-lx-list-wrap]"),
      tools=$("[data-lx-tools]"),message=$("[data-lx-message]"),expand=$("[data-lx-expand]"),collapse=$("[data-lx-collapse]");
    const stat=counts(groups), statements=new Map();
    let serial=0,highlighted=[];
    // Do not build heading links for external topics or repeated statement IDs.
    const candidates=new Map();
    for(const statement of scope.querySelectorAll(".math-statement[id]")){
      if(!candidates.has(statement.id))candidates.set(statement.id,[]);
      candidates.get(statement.id).push(statement);
    }
    function clearHighlight(){
      for(const el of highlighted)el.classList.remove("lx-highlight");
      highlighted=[];
    }
    function say(text){message.textContent=text;message.hidden=!text;}
    function controls(){
      expand.disabled=!details.some(el=>!el.open);
      collapse.disabled=!details.some(el=>el.open);
    }
    function reveal(g,scroll,focus){
      clearHighlight();
      const block=g.occurrences[0].el;
      if(block.tagName==="DETAILS")block.open=true;
      highlighted=[block];
      const statement=statements.get(g.key);
      if(statement)highlighted.push(statement);
      for(const el of highlighted)el.classList.add("lx-highlight");
      if(g.occurrences.length>1)say("Hay "+g.occurrences.length+" apariciones de "+g.name+" en esta nota. Se muestra la primera.");
      else say("");
      controls();
      if(scroll){
        block.scrollIntoView({block:"start",behavior:"auto"});
        if(focus){
          const target=block.querySelector("summary")||block;
          if(target===block)target.setAttribute("tabindex","-1");
          target.focus({preventScroll:true});
        }
      }
      return block;
    }
    function activate(g){
      serial++;
      const url=noteURL(location.href,g);
      if(url!==location.href)history.pushState(null,"",url);
      reveal(g,true,true);
    }
    function jumpLink(g,text,cls){
      const a=elem("a",text,cls);a.href=noteURL(location.href,g);
      a.addEventListener("click",e=>{
        // Normal browser behavior for open-in-new-tab or modified clicks.
        if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        e.preventDefault();activate(g);
      });
      return a;
    }
    if(stat.total){
      nav.hidden=false;listWrap.hidden=false;
      const parts=[];
      if(stat.own)parts.push(stat.own+" propias verificadas");
      if(stat.mathlib)parts.push(stat.mathlib+" Mathlib comprobadas");
      if(stat.unverified)parts.push(stat.unverified+" sin verificar");
      if(stat.pending)parts.push(stat.pending+" pendientes");
      count.textContent=stat.total+" resultados · "+parts.join(" · ");
      for(const g of groups.values()){
        const li=elem("li");
        const a=jumpLink(g,g.label||g.name);
        a.title=g.name+" · "+g.topic+" / "+g.id;
        li.append(a);
        if(g.occurrences.length>1)li.append(elem("span",g.occurrences.length+" apariciones","lx-count"));
        const tag=elem("span",labels[g.state],"lx-state lx-state-"+g.state);
        li.append(tag);list.append(li);
        if(!nav.dataset.lxNoteTopic||g.topic!==nav.dataset.lxNoteTopic)continue;
        const matches=candidates.get(g.id)||[];
        if(matches.length!==1)continue;
        const statement=matches[0],heading=statement.querySelector(".statement-heading");
        if(!heading)continue;
        statements.set(g.key,statement);
        // Existing statement numbers, ids, labels and contents remain untouched.
        if(heading.querySelector("[data-lx-heading-link]"))continue;
        const ficha=g.state==="pending"?null:safeLocal(g.ficha,location.href);
        const link=ficha?elem("a",compact[g.state],"lx-statement-link lx-statement-"+g.state):
          jumpLink(g,compact[g.state],"lx-statement-link lx-statement-"+g.state);
        if(ficha)link.href=ficha;
        link.setAttribute("data-lx-heading-link","");
        link.setAttribute("aria-label",(ficha?"Abrir ficha: ":"Ir al bloque: ")+g.name+" · "+labels[g.state]);
        link.title=labels[g.state]+" · "+g.name;
        heading.append(link);
      }
      tools.hidden=details.length===0;
      expand.addEventListener("click",()=>{serial++;for(const el of details)el.open=true;controls();});
      collapse.addEventListener("click",()=>{serial++;for(const el of details)el.open=false;controls();});
      for(const el of details)el.addEventListener("toggle",controls);
      controls();
    }else{
      listWrap.hidden=true;tools.hidden=true;count.textContent="Sin bloques vinculados";
    }
    function processRequest(initial=false){
      const token=++serial;
      const req=requested(new URLSearchParams(location.search),groups);
      if(req.state==="none"){
        clearHighlight();say("");nav.hidden=stat.total===0;return;
      }
      nav.hidden=false;
      if(req.state==="incomplete"){
        clearHighlight();say("El enlace necesita lean_tema y lean_id.");return;
      }
      if(req.state==="missing"){
        clearHighlight();
        say("El resultado "+req.id+" ("+req.topic+") aún no tiene un bloque Lean vinculado en esta nota. Puedes seguir leyendo el texto.");
        return;
      }
      if(!initial){reveal(req.group,true,false);return;}
      reveal(req.group,false,false);
      // MathJax can shift content; jump once after load and, if available, its startup.
      function afterLoad(){
        const startup=window.MathJax&&window.MathJax.startup&&window.MathJax.startup.promise;
        const ready=startup&&typeof startup.then==="function"
          ? new Promise(resolve=>{
              const timer=setTimeout(resolve,2500);
              Promise.resolve(startup).then(()=>{clearTimeout(timer);resolve();},()=>{clearTimeout(timer);resolve();});
            })
          : Promise.resolve();
        ready.then(()=>{
          if(serial!==token)return;
          const jump=()=>{if(serial===token)reveal(req.group,true,false);};
          if(typeof requestAnimationFrame==="function")requestAnimationFrame(jump);else jump();
        });
      }
      if(document.readyState==="complete")afterLoad();
      else window.addEventListener("load",afterLoad,{once:true});
    }
    window.addEventListener("popstate",()=>processRequest(false));
    processRequest(true);
  }
  document.querySelectorAll("[data-lean-note-nav]").forEach(init);
})();
