/* Buscador del registro estático de Lean. Sin dependencias ni consultas remotas. */
(function () {
  "use strict";
  const str = value => value == null ? "" : String(value);
  const normalize = value => str(value).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
  const tokens = q => normalize(q).trim().split(/\s+/u).filter(Boolean);
  const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

  function prepare(meta, code, ordinal = 0) {
    const e = {
      id: str(meta.id), topic: str(meta.topic), topicTitle: str(meta.topicTitle || meta.topic),
      name: str(meta.name || meta.declaration || meta.id), declaration: str(meta.declaration),
      label: str(meta.label), file: str(meta.file),
      kind: ["own", "mathlib"].includes(meta.kind) ? meta.kind : "other",
      status: meta.status === "verified" ? "verified" : "unverified", ordinal
    };
    e.search = normalize([e.id, e.topic, e.topicTitle, e.name, e.declaration, e.label, e.file, code].join("\n"));
    return e;
  }

  function matches(entry, state, words = tokens(state.q)) {
    return (!state.topic || state.topic === entry.topic) &&
      (!state.kind || state.kind === entry.kind) &&
      (!state.status || state.status === entry.status) &&
      words.every(word => entry.search.includes(word));
  }
  function compare(a, b, sort) {
    if (sort === "registry") return a.ordinal - b.ordinal;
    if (sort === "topic") {
      const topic = collator.compare(a.topicTitle, b.topicTitle) || collator.compare(a.topic, b.topic);
      if (topic) return topic;
    }
    return collator.compare(a.name, b.name) || collator.compare(a.topic, b.topic) || collator.compare(a.id, b.id) || a.ordinal - b.ordinal;
  }
  function choose(value, options, fallback = "") { return options.includes(value) ? value : fallback; }
  function fromParams(params, topics) {
    return {
      q: params.get("q") || "",
      topic: choose(params.get("tema"), topics),
      kind: choose(params.get("tipo"), ["own", "mathlib", "other"]),
      status: choose(params.get("estado"), ["verified", "unverified"]),
      sort: choose(params.get("orden"), ["name", "topic", "registry"], "name")
    };
  }
  function writeParams(params, state) {
    for (const [key, value] of [
      ["q", str(state.q).trim()], ["tema", state.topic], ["tipo", state.kind],
      ["estado", state.status], ["orden", state.sort !== "name" ? state.sort : ""]
    ]) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    return params;
  }
  function topicOptions(entries) {
    const map = new Map();
    for (const entry of entries) if (entry.topic && !map.has(entry.topic)) map.set(entry.topic, entry.topicTitle || entry.topic);
    return Array.from(map, ([id, title]) => ({id, title})).sort((a,b) => collator.compare(a.title,b.title) || collator.compare(a.id,b.id));
  }
  function countMessage(visible, total) {
    return visible === total ? total + (total === 1 ? " resultado" : " resultados")
      : visible + " de " + total + " resultados";
  }

  async function copyCode(row, button) {
    const code = row.querySelector("[data-li-code]");
    const message = row.querySelector("[data-li-copy-message]");
    if (!code || !message) return;
    const value = code.textContent;
    if (!value) { message.textContent = "No hay código para copiar."; return; }
    button.disabled = true;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Portapapeles no disponible");
      await navigator.clipboard.writeText(value);
      message.textContent = "Código copiado.";
    } catch (_) {
      try {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        message.textContent = "Código seleccionado. Copia manualmente.";
      } catch (_) {
        message.textContent = "No se pudo copiar. Selecciona el código manualmente.";
      }
    } finally {
      button.disabled = false;
    }
  }

  function init(root) {
    if (root.dataset.ready) return;
    const form = root.querySelector("[data-li-form]");
    const query = root.querySelector("[data-li-query]");
    const topic = root.querySelector("[data-li-topic]");
    const kind = root.querySelector("[data-li-kind]");
    const status = root.querySelector("[data-li-status]");
    const sort = root.querySelector("[data-li-sort]");
    const reset = root.querySelector("[data-li-reset]");
    const count = root.querySelector("[data-li-count]");
    const list = root.querySelector("[data-li-list]");
    const empty = root.querySelector("[data-li-empty]");
    if (![form, query, topic, kind, status, sort, reset, count, list, empty].every(Boolean)) return;
    root.dataset.ready = "true";
    const entries = Array.from(list.querySelectorAll("[data-li-entry]"), (row, ordinal) => ({
      ...prepare(row.dataset, row.querySelector("[data-li-code]")?.textContent || "", ordinal), row
    }));
    if (!entries.length) return;

    for (const entry of entries) {
      const copy = entry.row.querySelector("[data-li-copy]");
      if (copy && entry.row.querySelector("[data-li-code]")?.textContent) {
        copy.hidden = false;
        copy.addEventListener("click", () => copyCode(entry.row, copy));
      }
    }

    const options = topicOptions(entries);
    for (const option of options) {
      const item = document.createElement("option");
      item.value = option.id;
      item.textContent = option.title + (options.filter(o => o.title === option.title).length > 1 ? " · " + option.id : "");
      topic.append(item);
    }
    const initial = fromParams(new URLSearchParams(window.location.search), options.map(o=>o.id));
    query.value=initial.q; topic.value=initial.topic; kind.value=initial.kind;
    status.value=initial.status; sort.value=initial.sort;
    let previousSort;
    function refresh(updateURL = true) {
      const state = { q: query.value, topic: topic.value, kind: kind.value, status: status.value, sort: sort.value };
      if (state.sort !== previousSort) {
        const ordered = entries.slice().sort((a,b) => compare(a,b,state.sort));
        for (const e of ordered) list.append(e.row);
        previousSort = state.sort;
      }
      const words = tokens(state.q);
      let visible = 0;
      for (const e of entries) {
        const show = matches(e,state,words);
        e.row.hidden = !show;
        if (show) visible++;
      }
      count.textContent = countMessage(visible,entries.length);
      empty.hidden = visible !== 0;
      reset.disabled = !state.q && !state.topic && !state.kind && !state.status && state.sort === "name";
      if (updateURL) {
        // Se conservan parámetros ajenos y el fragmento. No se crean entradas de historial al escribir.
        try {
          const url = new URL(window.location.href);
          writeParams(url.searchParams,state);
          window.history.replaceState(window.history.state,"",url);
        } catch (_) { /* El filtro sigue funcionando si el navegador no permite modificar la URL. */ }
      }
    }
    form.addEventListener("submit",e=>{ e.preventDefault(); refresh(); });
    query.addEventListener("input",()=>refresh());
    for (const select of [topic,kind,status,sort]) select.addEventListener("change",()=>refresh());
    reset.addEventListener("click",()=>{ query.value="";topic.value="";kind.value="";status.value="";sort.value="name";refresh();query.focus(); });
    form.hidden = false;
    refresh(false);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { normalize,tokens,prepare,matches,compare,fromParams,writeParams,topicOptions,countMessage };
  }
  if (typeof document !== "undefined") {
    const start = () => document.querySelectorAll("[data-lean-index]").forEach(init);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
    else start();
  }
})();
