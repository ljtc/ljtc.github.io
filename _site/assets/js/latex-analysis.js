
/* ==========================================
   Análisis estático de documentos LaTeX
   ========================================== */


/* ==========================================
   Ocultar comentarios conservando posiciones
   ========================================== */

export function maskLatexComments(source) {

  return source.replace(
    /(?<!\\)(?:\\\\)*%[^\n]*/g,

    match => " ".repeat(match.length)
  );

}


/* ==========================================
   Clasificar etiquetas
   ========================================== */

export function classifyLabel(name) {

  const prefix = name.split(":")[0];

  const types = {

    eq: "Ecuación",
    thm: "Teorema",
    teo: "Teorema",
    lem: "Lema",
    lemma: "Lema",
    prop: "Proposición",
    cor: "Corolario",
    def: "Definición",
    fig: "Figura",
    tab: "Tabla",
    sec: "Sección",
    subsec: "Subsección",
    chap: "Capítulo",
    ex: "Ejemplo",
    rem: "Observación",
    alg: "Algoritmo",
    app: "Apéndice"

  };

  return types[prefix] || "Etiqueta";

}


/* ==========================================
   Detectar etiquetas
   ========================================== */

export function detectLabels(state) {

  const source = maskLatexComments(
    state.doc.toString()
  );

  const labels = new Map();

  const pattern =
    /\\label\s*\{([^{}\n]+)\}/g;

  for (const match of source.matchAll(pattern)) {

    const name = match[1].trim();

    if (!name) continue;

    const from = match.index;

    const to = from + match[0].length;

    const entry = {

      name,
      from,
      to,

      line: state.doc.lineAt(from).number,

      type: classifyLabel(name)

    };

    if (!labels.has(name)) {

      labels.set(name, []);

    }

    labels.get(name).push(entry);

  }

  return labels;

}


/* ==========================================
   Detectar referencias
   ========================================== */

export function detectReferences(state) {

  const source = maskLatexComments(
    state.doc.toString()
  );

  const references = [];

  const pattern =
    /\\(ref|eqref|pageref|autoref|nameref|cref|Cref|vref)\*?\s*\{([^{}\n]+)\}/g;

  for (const match of source.matchAll(pattern)) {

    const command = match[1];

    const names = ["cref", "Cref"].includes(command)

      ? match[2].split(",")

      : [match[2]];

    for (const rawName of names) {

      const name = rawName.trim();

      if (!name) continue;

      references.push({

        command,
        name,

        from: match.index,

        to: match.index + match[0].length,

        line: state.doc.lineAt(
          match.index
        ).number

      });

    }

  }

  return references;

}


/* ==========================================
   Detectar macros y argumentos
   ========================================== */

export function detectMacroSignatures(state) {

  const source = maskLatexComments(
    state.doc.toString()
  );

  const macros = new Map();

  const pattern =
    /\\(newcommand|renewcommand|providecommand|DeclareRobustCommand)\*?\s*(?:\{\s*\\([a-zA-Z@]+)\s*\}|\\([a-zA-Z@]+))\s*(?:\[\s*([0-9])\s*\])?\s*(?:\[([^\]\n]*)\])?/g;

  for (const match of source.matchAll(pattern)) {

    const name = match[2] || match[3];

    const argumentCount = Number(
      match[4] || 0
    );

    const optionalArgument =
      argumentCount > 0 &&
      match[5] !== undefined;

    macros.set(name, {

      name,

      command: match[1],

      argumentCount,

      optionalArgument,

      defaultValue: optionalArgument
        ? match[5]
        : null,

      from: match.index,

      to: match.index + match[0].length,

      line: state.doc.lineAt(
        match.index
      ).number

    });

  }

  return macros;

}


/* ==========================================
   Análisis general del documento
   ========================================== */

const analysisCache = new WeakMap();

export function analyzeLatex(state) {

  const cached = analysisCache.get(state.doc);

  if (cached) return cached;

  const analysis = {

    labels: detectLabels(state),

    references: detectReferences(state),

    macros: detectMacroSignatures(state)

  };

  analysisCache.set(state.doc, analysis);

  return analysis;

}
