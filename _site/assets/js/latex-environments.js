
/* ==========================================
   Cierre automático de entornos LaTeX
   ========================================== */

import {
  keymap
} from "https://esm.sh/@codemirror/view@6";

import {
  Prec
} from "https://esm.sh/@codemirror/state@6";

import {
  getIndentUnit
} from "https://esm.sh/@codemirror/language@6";

import {
  completionStatus,
  hasNextSnippetField
} from "https://esm.sh/@codemirror/autocomplete@6";


/* ==========================================
   Detectar comentarios
   ========================================== */

function isComment(text) {

  for (let i = 0; i < text.length; i++) {

    if (text[i] !== "%") continue;

    let backslashes = 0;

    for (
      let j = i - 1;
      j >= 0 && text[j] === "\\";
      j--
    ) {

      backslashes++;

    }

    if (backslashes % 2 === 0) {

      return true;

    }

  }

  return false;

}


/* ==========================================
   Eliminar comentarios de un fragmento
   ========================================== */

function removeComments(source) {

  return source.replace(
    /(?<!\\)(?:\\\\)*%[^\n]*/g,
    ""
  );

}


/* ==========================================
   Comprobar si el entorno ya tiene cierre
   ========================================== */

function hasMatchingEnd(state, position, environment) {

  const remaining = removeComments(

    state.doc.sliceString(position)

  );

  const pattern =
    /\\(begin|end)\s*\{([^}]+)\}/g;

  const stack = [environment];

  for (const match of remaining.matchAll(pattern)) {

    const action = match[1];

    const name = match[2];

    if (action === "begin") {

      stack.push(name);

    } else {

      const current = stack[stack.length - 1];

      if (current !== name) {

        return false;

      }

      stack.pop();

      if (stack.length === 0) {

        return true;

      }

    }

  }

  return false;

}


/* ==========================================
   Insertar el cierre de un entorno
   ========================================== */

function closeEnvironment(view) {

  const state = view.state;

  // No interferir con el autocompletado.

  if (completionStatus(state) !== null) {

    return false;

  }

  // No interferir con las plantillas activas.

  if (hasNextSnippetField(state)) {

    return false;

  }

  // Por ahora, trabajar con un solo cursor.

  if (state.selection.ranges.length !== 1) {

    return false;

  }

  const selection = state.selection.main;

  if (!selection.empty) return false;

  const position = selection.head;

  const line = state.doc.lineAt(position);

  const before = state.doc.sliceString(
    line.from,
    position
  );

  const after = state.doc.sliceString(
    position,
    line.to
  );

  // El cursor debe estar al final de la línea.

  if (after.trim()) return false;

  // Ignorar comentarios.

  if (isComment(before)) return false;


  // Reconocer la apertura del entorno.

  const match = before.match(
    /^([ \t]*)\\begin\s*\{([^}]+)\}(?:\s*\[[^\]]*\])?\s*$/
  );

  if (!match) return false;

  const indentation = match[1];

  const environment = match[2];

  const innerIndentation =
    indentation +
    " ".repeat(getIndentUnit(state));


  // Evitar duplicar un cierre existente.

  const alreadyClosed = hasMatchingEnd(

    state,

    position,

    environment

  );


  const insertion = alreadyClosed

    ? "\n" + innerIndentation

    : "\n" +
      innerIndentation +
      "\n" +
      indentation +
      "\\end{" + environment + "}";


  view.dispatch({

    changes: {

      from: position,

      to: line.to,

      insert: insertion

    },

    selection: {

      anchor:
        position +
        1 +
        innerIndentation.length

    },

    scrollIntoView: true,

    userEvent: "input"

  });

  return true;

}


/* ==========================================
   Exportar la extensión
   ========================================== */

export const latexEnvironmentExtension =

  Prec.high(

    keymap.of([

      {

        key: "Enter",

        run: closeEnvironment

      }

    ])

  );
