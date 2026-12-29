/* Panel del plan de Lean. Sin bibliotecas ni peticiones externas. */
(function () {
  "use strict";
  const kinds = new Set(["own", "mathlib"]);
  const text = v => typeof v === "string" ? v.trim() : "";
  const obj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const arr = v => Array.isArray(v) ? v : [];
  const blank = () => ({ total: 0, own: 0, mathlib: 0, unverified: 0, pending: 0, extra: 0 });
  const verified = c => c.own + c.mathlib;
  const percent = c => c.total ? Math.floor(100 * verified(c) / c.total) : null;
  const add = (dest, src) => {
    for (const key of Object.keys(dest)) dest[key] += src[key];
  };

  function compute(plan, modules, records, posts) {
    const planned = obj(plan) && obj(plan.topics) ? new Map(Object.entries(plan.topics)) : new Map();
    const warnings = [];
    if (!obj(plan) || !obj(plan.topics)) warnings.push("No se encontró el plan de formalización. Revisa el identificador del plan.");
    const registry = new Map();
    for (const r of arr(records)) {
      if (!obj(r) || !text(r.topic) || !text(r.id)) continue;
      if (!registry.has(r.topic)) registry.set(r.topic, new Map());
      registry.get(r.topic).set(r.id, r);
    }
    const postMap = new Map();
    for (const p of arr(posts)) {
      if (!obj(p) || !text(p.topic)) continue;
      if (!postMap.has(p.topic)) postMap.set(p.topic, []);
      postMap.get(p.topic).push(p);
    }

    const seen = new Set(), groups = [];
    const totals = blank();
    function topic(id, suggestedTitle) {
      id = text(id);
      if (!id) return null;
      if (seen.has(id)) {
        warnings.push("Tema repetido en el índice: " + id + ". Se contó una sola vez.");
        return null;
      }
      seen.add(id);
      const p = planned.get(id);
      const rMap = registry.get(id) || new Map();
      const matching = postMap.get(id) || [];
      const post = matching.length === 1 ? matching[0] : null;
      if (matching.length > 1) warnings.push("Hay varias publicaciones con topic_id " + id + "; se omitió el enlace.");
      const title = text(post?.title) || text(p?.title) || text(suggestedTitle) || id;
      const counts = blank(), goals = [], goalIds = new Set();
      if (p && !Array.isArray(p.goals)) warnings.push("El tema " + id + " no tiene una lista goals válida.");
      for (const g of arr(p?.goals)) {
        const gid = text(g?.id), kind = text(g?.kind);
        if (!gid || !kinds.has(kind)) {
          warnings.push("Objetivo sin id o tipo válido en " + id + ". No se contabilizó.");
          continue;
        }
        if (goalIds.has(gid)) {
          warnings.push("Objetivo repetido: " + id + "/" + gid + ". Se contó una sola vez.");
          continue;
        }
        goalIds.add(gid);
        counts.total++;
        const record = rMap.get(gid);
        let status, reason;
        if (!record) {
          status = "pending";
          reason = "Sin registro publicado";
        } else if (record.kind !== kind) {
          status = "unverified";
          reason = "El tipo no coincide con el plan";
        } else if (record.status === "verified" && /^[a-f0-9]{40}$/i.test(text(record.commit)) && text(record.toolchain)) {
          status = kind;
          reason = kind === "own" ? "Verificado en Lean" : "Mathlib comprobada";
        } else {
          status = "unverified";
          reason = "Sin verificación registrada";
        }
        counts[status]++;
        goals.push({ id: gid, label: text(g.label) || gid, kind, status, reason, record: record || null });
      }
      counts.extra = [...rMap.keys()].filter(k => !goalIds.has(k)).length;
      return { id, title, post, goals, counts };
    }
    function group(title, specs) {
      const topics = specs.map(s => topic(s.id, s.title)).filter(Boolean);
      const counts = blank();
      for (const t of topics) add(counts, t.counts);
      add(totals, counts);
      groups.push({ title: text(title) || "Temas", topics, counts });
    }

    // Compatible con el índice de proyectos: capítulos topic_id o topics[].id.
    if (arr(modules).length) {
      for (const m of modules) {
        if (!obj(m)) continue;
        const specs = [];
        if (text(m.topic_id)) specs.push({ id: m.topic_id, title: m.title });
        for (const t of arr(m.topics)) {
          if (obj(t) && text(t.id)) specs.push({ id: t.id, title: t.title });
          else warnings.push("Hay un tema del índice sin identificador.");
        }
        group(m.title, specs);
      }
      const outside = [...planned.keys()].filter(id => !seen.has(id));
      if (outside.length) {
        group("Objetivos fuera del índice", outside.map(id => ({ id, title: planned.get(id)?.title })));
        warnings.push("Hay objetivos del plan que todavía no aparecen en el índice del proyecto.");
      }
    } else if (planned.size) {
      group("Temas del plan", [...planned.keys()].map(id => ({ id, title: planned.get(id)?.title })));
    }
    return { groups, totals, warnings, percent: percent(totals) };
  }

  function parseJSON(v) {
    if (!v) return null;
    try { return JSON.parse(v); } catch (_) { return null; }
  }
  function nodes(root, selector) {
    const template = root.querySelector(selector);
    return template ? Array.from(template.content.querySelectorAll("span"), e => ({ ...e.dataset })) : [];
  }
  function el(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function safeLink(url, external) {
    try {
      if (external && !/^https:\/\//i.test(url || "")) return null;
      if (!external && !/^\/(?!\/)/.test(url || "")) return null;
      const resolved = new URL(url, document.baseURI);
      if (external ? resolved.protocol !== "https:" : resolved.origin !== location.origin) return null;
      return url;
    } catch (_) { return null; }
  }
  function link(url, label, external) {
    const href = safeLink(url, external);
    if (!href) return null;
    const a = el("a", "ld-link", label);
    a.href = href;
    if (external) a.rel = "noopener noreferrer";
    return a;
  }
  function bar(counts, label) {
    const node = el("progress", "ld-progress");
    node.max = counts.total;
    node.value = verified(counts);
    node.setAttribute("aria-label", label);
    node.textContent = percent(counts) + "%";
    return node;
  }
  function ratio(counts) {
    return counts.total ? verified(counts) + " de " + counts.total + " · " + percent(counts) + "%" : "Sin objetivos definidos";
  }
  function metric(value, label, variant) {
    const d = el("div", "ld-stat ld-stat-" + variant);
    d.append(el("strong", "", String(value)), el("span", "", label));
    return d;
  }
  function goalRow(goal) {
    const li = el("li", "ld-goal");
    const left = el("div", "ld-goal-text");
    left.append(el("strong", "", goal.label), el("code", "ld-id", goal.id));
    if (goal.record?.declaration && goal.record.declaration !== goal.id) {
      left.append(el("code", "ld-id", goal.record.declaration));
    }
    const right = el("div", "ld-goal-state");
    const state = el("span", "ld-badge ld-badge-" + goal.status, goal.reason);
    right.append(state);
    const source = link(goal.record?.source, "Código fuente ↗", true);
    if (source) right.append(source);
    li.append(left, right);
    return li;
  }
  function topicRow(topic) {
    const block = el("div", "ld-topic");
    const header = el("div", "ld-topic-header");
    header.append(el("h4", "", topic.title), el("span", "ld-topic-ratio", ratio(topic.counts)));
    block.append(header);
    const note = link(topic.post?.url, "Ver publicación ↗", false);
    if (note) block.append(note);
    if (topic.counts.total) {
      const details = el("details", "ld-goal-details");
      details.append(el("summary", "", "Consultar los " + topic.counts.total + " objetivos"));
      const list = el("ul", "ld-goals");
      for (const goal of topic.goals) list.append(goalRow(goal));
      details.append(list);
      block.append(details);
    }
    if (topic.counts.extra) block.append(el("p", "ld-muted ld-small", topic.counts.extra + " registro(s) fuera del plan; no cuentan en el progreso."));
    return block;
  }
  function groupRow(group) {
    const section = el("details", "ld-chapter");
    section.open = group.counts.total > 0;
    const summary = el("summary", "ld-chapter-summary");
    const top = el("span", "ld-chapter-line");
    top.append(el("strong", "", group.title), el("span", "ld-muted", ratio(group.counts)));
    summary.append(top);
    if (group.counts.total) summary.append(bar(group.counts, "Progreso verificado de " + group.title));
    section.append(summary);
    const body = el("div", "ld-chapter-body");
    for (const topic of group.topics) body.append(topicRow(topic));
    if (!group.topics.length) body.append(el("p", "ld-muted ld-small", "Todavía no se han definido los temas de este capítulo."));
    section.append(body);
    return section;
  }
  function render(root, model) {
    const host = root.querySelector("[data-lean-content]");
    if (!host) return;
    const c = model.totals;
    const summary = el("div", "ld-overview");
    const top = el("div", "ld-overview-line");
    const title = el("div", "");
    title.append(el("strong", "ld-pct", model.percent === null ? "—" : model.percent + "%"),
                 el("span", "ld-muted", "verificación del plan"));
    top.append(title, el("span", "ld-ratio", c.total ? verified(c) + " / " + c.total + " objetivos comprobados" : "Sin objetivos definidos"));
    summary.append(top);
    if (c.total) summary.append(bar(c, "Progreso de verificación de los objetivos del plan"));
    const stats = el("div", "ld-stats");
    stats.append(metric(c.own, "Lean propio", "own"), metric(c.mathlib, "Mathlib", "mathlib"),
                 metric(c.unverified, "Sin verificar", "unverified"), metric(c.pending, "Pendientes", "pending"));
    summary.append(stats);
    summary.append(el("p", "ld-muted ld-small", "Lean propio y Mathlib comprobada cuentan como objetivos verificados. El porcentaje solo abarca el plan registrado, no el curso completo."));
    if (c.extra) summary.append(el("p", "ld-muted ld-small", c.extra + " registro(s) fuera del plan en los temas mostrados."));
    const chapterList = el("div", "ld-chapters");
    for (const group of model.groups) chapterList.append(groupRow(group));
    const fragments = [summary, chapterList];
    if (model.warnings.length) {
      const warnings = el("details", "ld-warnings");
      warnings.append(el("summary", "", "Revisar configuración del plan (" + model.warnings.length + ")"));
      const list = el("ul", "");
      for (const w of model.warnings) list.append(el("li", "", w));
      warnings.append(list);
      fragments.push(warnings);
    }
    host.replaceChildren(...fragments);
    // El contenido ya no está cargando; no anunciar cada plegado como una actualización viva.
    host.removeAttribute("aria-live");
  }
  function init() {
    document.querySelectorAll("[data-lean-dashboard]").forEach(root => {
      if (root.dataset.ready) return;
      root.dataset.ready = "true";
      try {
        const model = compute(parseJSON(root.dataset.plan), parseJSON(root.dataset.modules),
          nodes(root, "[data-lean-records]"), nodes(root, "[data-lean-posts]"));
        render(root, model);
      } catch (error) {
        const host = root.querySelector("[data-lean-content]");
        if (host) host.textContent = "No se pudo mostrar el progreso de Lean. Revisa el plan y la consola del navegador.";
        console.error("Lean progreso:", error);
      }
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { compute, verified, percent };
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
    else init();
  }
})();
