/* No remote data, libraries, or inference from Lean source text. */
(function () {
  "use strict";
  const order = (a, b) => a.localeCompare(b, "en");
  const unique = xs => [...new Set(xs)].sort(order);
  const isRefs = xs => Array.isArray(xs) && xs.every(x => typeof x === "string" && x.length);
  function valid(record) {
    const d = record.deps;
    return record.status === "verified" && /^[a-f0-9]{40}$/.test(record.commit) &&
      d && d.schema === 1 && d.commit === record.commit && d.declaration === record.name &&
      isRefs(d.type_refs) && (d.body_refs === null || isRefs(d.body_refs));
  }
  function graph(records) {
    const nodes = new Map();
    for (const r of records) {
      if (!r.name) continue;
      let node = nodes.get(r.name);
      if (!node) {
        node = { name: r.name, aliases: [], data: null, conflict: false, kind: "mathlib" };
        nodes.set(r.name, node);
      }
      node.aliases.push(r);
      if (r.kind === "own") node.kind = "own";
      if (valid(r)) {
        const d = { type_refs: unique(r.deps.type_refs), body_refs: r.deps.body_refs === null ? null : unique(r.deps.body_refs), commit: r.commit };
        if (node.data && JSON.stringify(node.data) !== JSON.stringify(d)) node.conflict = true;
        else node.data = d;
      }
    }
    for (const n of nodes.values()) if (n.conflict) n.data = null;
    return nodes;
  }
  function relations(node, mode) {
    const refs = new Map();
    if (!node.data) return refs;
    if (mode !== "body") for (const n of node.data.type_refs) refs.set(n, "type");
    if (mode !== "type") for (const n of node.data.body_refs || []) refs.set(n, refs.has(n) ? "both" : "body");
    // Self references are retained in the registry/detail but do not create graph loops.
    return refs;
  }
  function edgesFor(nodes, mode) {
    const edges = [];
    for (const target of nodes.values()) {
      for (const [source, type] of relations(target, mode))
        if (source !== target.name && nodes.has(source)) edges.push({ source, target: target.name, type });
    }
    return edges;
  }
  function walk(edges, focus, direction, deep) {
    const distances = new Map([[focus, 0]]);
    const adj = new Map();
    for (const e of edges) {
      const [a,b] = direction === "needs" ? [e.target,e.source] : [e.source,e.target];
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push(b);
    }
    const queue = [focus];
    for (let i = 0; i < queue.length; i++) {
      const name = queue[i], distance = distances.get(name);
      if (!deep && distance >= 1) continue;
      for (const next of adj.get(name) || []) {
        if (distances.has(next)) continue;
        distances.set(next, distance + 1);
        queue.push(next);
      }
    }
    return distances;
  }
  function selection(nodes, focus, direction, deep, mode, external) {
    const allEdges = edgesFor(nodes, mode);
    const levels = new Map();
    if (!focus) {
      // General view: deterministic columns, one node for each canonical name.
      [...nodes.keys()].sort(order).forEach((name, i) => levels.set(name, i % 3));
    } else {
      levels.set(focus, 0);
      if (direction !== "uses")
        for (const [n, d] of walk(allEdges, focus, "needs", deep)) if (d) levels.set(n, -d);
      if (direction !== "needs")
        for (const [n, d] of walk(allEdges, focus, "uses", deep)) if (d && !levels.has(n)) levels.set(n, d);
    }
    const edges = allEdges.filter(e => levels.has(e.source) && levels.has(e.target));
    let omitted = 0;
    if (external && focus && direction !== "uses") {
      const refs = [...relations(nodes.get(focus), mode)].filter(([n]) => n !== focus && !nodes.has(n)).sort((a,b) => order(a[0],b[0]));
      omitted = Math.max(0, refs.length - 24);
      const level = Math.min(-1, ...levels.values()) - 1;
      for (const [n, type] of refs.slice(0, 24)) {
        levels.set(n, level);
        edges.push({ source:n, target:focus, type });
      }
    }
    return { levels, edges, omitted };
  }

  // Export pure functions for Node tests, with no dependency on a browser.
  if (typeof module !== "undefined" && module.exports) module.exports = { valid, graph, relations, edgesFor, walk, selection };
  if (typeof document === "undefined") return;
  const NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs={}) {
    const el = document.createElementNS(NS, tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }
  function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  const labelType = {type:"tipo",body:"cuerpo",both:"tipo y cuerpo"};
  function init(root, instance) {
    const $ = selector => root.querySelector(selector);
    const records = [...$("[data-ld-records]").content.querySelectorAll("span")].map(el => {
      let deps;
      try { deps = JSON.parse(el.dataset.deps); } catch (_) { deps = null; }
      return { ...el.dataset, deps };
    });
    const nodes = graph(records);
    const count = [...nodes.values()].filter(n => n.data).length;
    const message = $("[data-ld-message]");
    if (!nodes.size) { message.textContent = "Todavía no hay declaraciones registradas."; return; }
    if (!count) {
      message.textContent = "Aún no hay datos de dependencias para esta revisión. Ejecuta el workflow de la etapa 7 y espera la actualización de GitHub Pages.";
      return;
    }
    const focus = $("[data-ld-focus]"), direction = $("[data-ld-direction]"), depth = $("[data-ld-depth]"),
      expr = $("[data-ld-expr]"), external = $("[data-ld-external]"), canvas = $("[data-ld-canvas]"), detail = $("[data-ld-detail]");
    for (const name of [...nodes.keys()].sort(order)) {
      const opt = element("option", name); opt.value = name; focus.append(opt);
    }
    const params = new URLSearchParams(location.search);
    if (nodes.has(params.get("declaracion"))) focus.value = params.get("declaracion");
    $("[data-ld-app]").hidden = false;
    function setFocus(name) {
      focus.value = nodes.has(name) ? name : "";
      const url = new URL(location.href);
      if (focus.value) url.searchParams.set("declaracion", focus.value);
      else url.searchParams.delete("declaracion");
      history.replaceState(null, "", url);
      render();
    }
    function linkIndex(node) {
      const url = new URL(root.dataset.indexUrl, location.href);
      const alias = node.aliases[0];
      url.searchParams.set("q", node.name);
      url.searchParams.set("tema", alias.topic);
      const a = element("a", "Ver código en el índice");
      a.href = url.href;
      return a;
    }
    function list(title, rows) {
      detail.append(element("h3", title));
      if (!rows.length) { detail.append(element("p","Ninguna referencia encontrada en los datos disponibles.", "ld-caption")); return; }
      const ul = element("ul", undefined, "ld-ref-list");
      for (const [name, type] of rows.sort((a,b) => order(a[0],b[0]))) {
        const li = element("li");
        if (nodes.has(name) && name !== focus.value) {
          const button = element("button", name, "ld-ref-button");
          button.type = "button"; button.addEventListener("click", () => setFocus(name)); li.append(button);
        } else li.append(element("code",name));
        if (type) li.append(element("span",labelType[type] || type,"ld-ref-kind"));
        ul.append(li);
      }
      detail.append(ul);
    }
    function showDetails(selected, mode, allEdges) {
      detail.replaceChildren();
      if (!selected) {
        detail.append(element("h2", "Vista general"), element("p", "Selecciona una declaración para ver las referencias directas y el recorrido transitivo dentro del índice."));
        return;
      }
      const node = nodes.get(selected);
      detail.append(element("h2", selected), linkIndex(node));
      if (root.dataset.docUrl) {
        const ficha = element("p");
        const url = new URL(root.dataset.docUrl, location.href);
        url.searchParams.set("declaracion", selected);
        const a = element("a", "Abrir ficha de documentación");
        a.href = url.href;
        ficha.append(a);
        detail.append(ficha);
      }
      detail.append(element("p", node.aliases.map(a=>a.topic + " / " + a.id).join(" · "), "ld-caption"));
      if (!node.data) detail.append(element("p", "No existe una extracción válida para esta declaración. Sus dependencias de salida son desconocidas."));
      else {
        if (node.data.body_refs === null) detail.append(element("p", "El cuerpo de esta declaración no está disponible en el entorno importado. Solo se conocen las referencias del tipo.", "ld-warning"));
        const refs = [...relations(node, mode)];
        list("Referencias directas en el índice", refs.filter(([n])=>nodes.has(n)));
        list("Constantes directas fuera del índice", refs.filter(([n])=>!nodes.has(n)));
      }
      list("Usada directamente por", allEdges.filter(e=>e.source===selected).map(e=>[e.target,e.type]));
      const needs = [...walk(allEdges,selected,"needs",true)].filter(([,d])=>d>1).map(([n,d])=>[n,"distancia "+d]);
      const uses = [...walk(allEdges,selected,"uses",true)].filter(([,d])=>d>1).map(([n,d])=>[n,"distancia "+d]);
      list("Dependencias indirectas en el índice", needs);
      list("Usos indirectos en el índice", uses);
      detail.append(element("p", "Las listas indirectas excluyen las referencias que también tienen un vínculo directo; no garantizan exhaustividad fuera del índice.", "ld-caption"));
    }
    function render() {
      const selected = focus.value, mode = expr.value;
      direction.disabled = depth.disabled = external.disabled = !selected;
      const { levels, edges, omitted } = selection(nodes,selected,direction.value,depth.value==="all",mode,external.checked);
      message.textContent = count + " de " + nodes.size + " declaraciones distintas con extracción válida · " +
        [...nodes.values()].filter(n=>n.data && n.data.body_refs===null).length + " cuerpos no disponibles · " +
        edges.length + " relaciones en la vista" + (omitted ? " · " + omitted + " constantes externas adicionales en el detalle" : "");
      const columns = new Map();
      for (const [name,level] of levels) {
        if (!columns.has(level)) columns.set(level,[]);
        columns.get(level).push(name);
      }
      const sorted = [...columns.keys()].sort((a,b)=>a-b);
      const nodeWidth = 246, nodeHeight = 48, stepY = 72, stepX = 330, pad=42;
      const height = Math.max(150, ...[...columns.values()].map(c=>c.length * stepY + 2*pad));
      const width = Math.max(300, sorted.length * stepX - (stepX-nodeWidth) + 2*pad);
      const positions = new Map();
      sorted.forEach((level,i)=>{
        const col = columns.get(level).sort(order);
        col.forEach((name,j)=>positions.set(name,{x:pad+i*stepX,y:(height-col.length*stepY)/2+j*stepY}));
      });
      const surface=svg("svg",{viewBox:`0 0 ${width} ${height}`,width,height,"aria-label":"Dependencias de Lean"});
      const defs=svg("defs");
      for (const type of ["type","body","both"]) {
        const marker=svg("marker",{id:`ld-${instance}-${type}`,viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});
        marker.append(svg("path",{d:"M 0 0 L 10 5 L 0 10 z",class:`ld-arrow ld-arrow-${type}`}));
        defs.append(marker);
      }
      surface.append(defs);
      for (const e of edges) {
        const a=positions.get(e.source), b=positions.get(e.target);
        let d;
        if (a.x === b.x) {
          const x=a.x+nodeWidth, ax=a.y+nodeHeight/2, by=b.y+nodeHeight/2;
          d=`M ${x} ${ax} C ${x+38} ${ax}, ${x+38} ${by}, ${x} ${by}`;
        } else {
          const right=a.x<b.x;
          const ax=a.x+(right?nodeWidth:0), bx=b.x+(right?0:nodeWidth);
          const ay=a.y+nodeHeight/2, by=b.y+nodeHeight/2, mid=(ax+bx)/2;
          d=`M ${ax} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${bx} ${by}`;
        }
        const path=svg("path",{d,class:`ld-edge ld-edge-${e.type}`,"marker-end":`url(#ld-${instance}-${e.type})`});
        const title=svg("title"); title.textContent=e.source+" → "+e.target+" ("+labelType[e.type]+")"; path.append(title); surface.append(path);
      }
      for (const [name,p] of positions) {
        const node=nodes.get(name);
        const kind=node ? (node.data ? node.kind : "unknown") : "external";
        const g=svg("g",{transform:`translate(${p.x} ${p.y})`,class:`ld-node ld-node-${kind}${selected===name?" ld-selected":""}`});
        const title=svg("title"); title.textContent=name+(node && !node.data?" (sin extracción)":""); g.append(title);
        g.append(svg("rect",{width:nodeWidth,height:nodeHeight,rx:9}));
        const text=svg("text",{x:12,y:22});
        text.textContent=name.length>28?name.slice(0,11)+"…"+name.slice(-15):name; g.append(text);
        const hint=svg("text",{x:12,y:37,class:"ld-node-hint"});
        hint.textContent=kind==="own"?"Lean propio":kind==="mathlib"?"Mathlib":kind==="external"?"Externa":"Sin extracción"; g.append(hint);
        if (node) {
          g.setAttribute("tabindex","0"); g.setAttribute("role","button"); g.setAttribute("aria-label","Seleccionar "+name);
          g.addEventListener("click",()=>setFocus(name));
          g.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setFocus(name);focus.focus();}});
        }
        surface.append(g);
      }
      canvas.replaceChildren(surface);
      showDetails(selected,mode,edgesFor(nodes,mode));
    }
    focus.addEventListener("change",()=>setFocus(focus.value));
    for(const el of [direction,depth,expr,external]) el.addEventListener("change",render);
    render();
  }
  document.querySelectorAll("[data-lean-deps]").forEach((root,i)=>init(root,i));
})();
