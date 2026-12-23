
/* ==========================================
   Navegación a definiciones LaTeX
   ========================================== */

import {
  EditorView,
  Decoration,
  ViewPlugin,
  keymap
} from "https://esm.sh/@codemirror/view@6";

import {
  analyzeLatex,
  maskLatexComments
} from "./latex-analysis.js";


/* ==========================================
   Detectar elementos navegables
   ========================================== */

const navigationCache = new WeakMap();

function getNavigationTargets(state) {

  const cached = navigationCache.get(state.doc);

  if (cached) return cached;

  const analysis = analyzeLatex(state);

  const source = maskLatexComments(
    state.doc.toString()
  );

  const targets = [];


  /* ----------------------------------------
     Referencias a etiquetas
     ---------------------------------------- */

  const referencePattern =
    /\\(ref|eqref|pageref|autoref|nameref|cref|Cref|vref)\*?\s*\{([^{}\n]+)\}/g;

  for (const match of source.matchAll(
    referencePattern
  )) {

    const content = match[2];

    const start =
      match.index +
      match[0].indexOf("{") + 1;

    const multiple =
      ["cref", "Cref"].includes(match[1]);

    const parts = multiple
      ? content.split(",")
      : [content];

    let offset = 0;

    for (const part of parts) {

      const name = part.trim();

      const entries = analysis.labels.get(name);

      if (entries?.length) {

        const spaces =
          part.match(/^\s*/)[0].length;

        const from = start + offset + spaces;

        targets.push({

          from,

          to: from + name.length,

          target: entries[0].from,

          targetTo: entries[0].to,

          type: "label",

          name

        });

      }

      offset += part.length + 1;

    }

  }


  /* ----------------------------------------
     Referencias a macros personalizadas
     ---------------------------------------- */

  const macroPattern =
    /\\(?:[a-zA-Z@]+|[^\n])/g;

  for (const match of source.matchAll(
    macroPattern
  )) {

    const name = match[0].slice(1);

    const macro = analysis.macros.get(name);

    if (!macro) continue;

    const from = match.index;

    const to = from + match[0].length;


    // No crear enlaces sobre la propia
    // declaración de la macro.

    if (
      from >= macro.from &&
      from < macro.to
    ) {

      continue;

    }

    targets.push({

      from,

      to,

      target: macro.from,

      targetTo: macro.to,

      type: "macro",

      name

    });

  }


  /* Ordenar por posición */

  targets.sort(
    (a, b) => a.from - b.from || a.to - b.to
  );

  navigationCache.set(state.doc, targets);

  return targets;

}


/* ==========================================
   Obtener el destino en una posición
   ========================================== */

function findTarget(state, position) {

  const targets = getNavigationTargets(state);

  return targets.find(target =>

    position >= target.from &&
    position < target.to

  ) || null;

}


/* ==========================================
   Desplazarse hasta una definición
   ========================================== */

function jumpToDefinition(view, position) {

  const target = findTarget(
    view.state,
    position
  );

  if (!target) return false;

  view.dispatch({

    selection: {

      anchor: target.target,

      head: target.targetTo

    },

    effects: EditorView.scrollIntoView(
      target.target,
      { y: "center" }
    )

  });

  view.focus();

  return true;

}


/* ==========================================
   Decoraciones de elementos navegables
   ========================================== */

const navigationMark = Decoration.mark({

  class: "cm-latex-navigable"

});

function buildDecorations(state) {

  const targets = getNavigationTargets(state);

  return Decoration.set(

    targets.map(target =>

      navigationMark.range(
        target.from,
        target.to
      )

    ),

    true

  );

}


/* ==========================================
   Plugin de navegación
   ========================================== */

const navigationPlugin = ViewPlugin.fromClass(

  class {

    constructor(view) {

      this.decorations =
        buildDecorations(view.state);

    }

    update(update) {

      if (update.docChanged) {

        this.decorations =
          buildDecorations(update.state);

      }

    }

  },

  {

    decorations: plugin => plugin.decorations,

    eventHandlers: {

      mousedown(event, view) {

        if (
          event.button !== 0 ||
          (!event.ctrlKey && !event.metaKey)
        ) {

          return false;

        }

        const position = view.posAtCoords({

          x: event.clientX,

          y: event.clientY

        });

        if (position === null) return false;

        const success = jumpToDefinition(
          view,
          position
        );

        if (success) {

          event.preventDefault();

        }

        return success;

      }

    }

  }

);


/* ==========================================
   Atajos de teclado
   ========================================== */

const navigationKeymap = keymap.of([

  {

    key: "F12",

    run(view) {

      const position =
        view.state.selection.main.head;

      return jumpToDefinition(view, position) ||
             (
               position > 0 &&
               jumpToDefinition(view, position - 1)
             );

    }

  }

]);


/* ==========================================
   Exportar extensión
   ========================================== */

export const latexNavigationExtension = [

  navigationPlugin,

  navigationKeymap

];
