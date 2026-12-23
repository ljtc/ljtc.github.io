
/* ==========================================
   Diagnósticos estáticos de LaTeX
   ========================================== */

import {

  linter,

  lintGutter

} from "https://esm.sh/@codemirror/lint@6";

import {

  analyzeLatex

} from "./latex-analysis.js";

import {
  parseLatex
} from "./latex-parser.js";


/* ==========================================
   Analizar problemas del documento
   ========================================== */

function latexDiagnostics(view) {

  const analysis = analyzeLatex(view.state);

  const diagnostics = parseLatex(view.state);


  /* ----------------------------------------
     Etiquetas duplicadas
     ---------------------------------------- */

  for (const [name, entries] of analysis.labels) {

    if (entries.length < 2) continue;

    const original = entries[0];

    for (const entry of entries.slice(1)) {

      diagnostics.push({

        from: entry.from,

        to: entry.to,

        severity: "warning",

        source: "LaTeX",

        message:
          `Etiqueta duplicada: ${name}. ` +
          `La primera definición está en la ` +
          `línea ${original.line}.`

      });

    }

  }


  /* ----------------------------------------
     Referencias indefinidas
     ---------------------------------------- */

  for (const reference of analysis.references) {

    if (analysis.labels.has(reference.name)) {

      continue;

    }

    diagnostics.push({

      from: reference.from,

      to: reference.to,

      severity: "warning",

      source: "LaTeX",

      message:
        `Referencia no encontrada en este ` +
        `documento: ${reference.name}.`

    });

  }

  return diagnostics;

}


/* ==========================================
   Exportar extensión
   ========================================== */

export const latexDiagnosticsExtension = [

  linter(latexDiagnostics, {

    delay: 600

  }),

  lintGutter()

];
