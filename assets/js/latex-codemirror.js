
/* ==========================================
   CodeMirror 6 - Editor interactivo de LaTeX
   ========================================== */

import {
  EditorView,
  basicSetup
} from "https://esm.sh/codemirror@6.0.2";

import {
  EditorState,
  Prec
} from "https://esm.sh/@codemirror/state@6";

import {
  keymap
} from "https://esm.sh/@codemirror/view@6";

import {
  StreamLanguage,
  indentUnit
} from "https://esm.sh/@codemirror/language@6";

import {
  stex
} from "https://esm.sh/@codemirror/legacy-modes@6/mode/stex";

import {
  oneDark
} from "https://esm.sh/@codemirror/theme-one-dark@6";

import {
  indentWithTab
} from "https://esm.sh/@codemirror/commands@6";

import {
  latexCompletion
} from "./latex-completion.js";

import {
  latexEnvironmentExtension
} from "./latex-environments.js";

import {
  latexDiagnosticsExtension
} from "./latex-diagnostics.js";

import {
  latexNavigationExtension
} from "./latex-navigation.js";


/* ==========================================
   Lenguaje LaTeX
   ========================================== */

const latexLanguage = StreamLanguage.define(stex);


/* ==========================================
   Tema personalizado
   ========================================== */

const latexTheme = EditorView.theme({

  "&": {
    backgroundColor: "#101114",
    color: "#e6e6e6",
    fontSize: "14px"
  },

  ".cm-content": {
    fontFamily:
      '"JetBrains Mono", "Fira Code", Consolas, monospace',
    lineHeight: "1.65",
    padding: "14px 0",
    caretColor: "#ffffff"
  },

  ".cm-scroller": {
    minHeight: "320px",
    maxHeight: "600px",
    overflow: "auto"
  },

  ".cm-gutters": {
    backgroundColor: "#15161a",
    color: "#737780",
    borderRight: "1px solid #303238"
  },

  ".cm-activeLine": {
    backgroundColor: "#ffffff08"
  },

  ".cm-activeLineGutter": {
    backgroundColor: "#25272d",
    color: "#ffffff"
  },

  ".cm-cursor": {
    borderLeftColor: "#ffffff"
  },

  "&.cm-focused": {
    outline: "none"
  },

  ".cm-panels": {
    backgroundColor: "#191b20",
    color: "#e6e6e6"
  },

  ".cm-tooltip": {
    backgroundColor: "#25272d",
    border: "1px solid #34363d"
  }

}, { dark: true });


/* ==========================================
   Inicializar los editores
   ========================================== */

document.querySelectorAll(
  "[data-latex-editor]"
).forEach(editor => {

  const form = editor.querySelector("form");

  const textarea = editor.querySelector(
    ".latex-editor-source"
  );

  if (!form || !textarea) return;

  if (editor.classList.contains("cm-enhanced")) {
    return;
  }

  const originalSource = textarea.defaultValue;

  const container = document.createElement("div");

  container.className = "latex-codemirror";

  textarea.before(container);


  /* Barra de información */

  const info = document.createElement("div");

  info.className = "latex-codemirror-info";

  const languageInfo = document.createElement("span");

  languageInfo.textContent = "LaTeX · UTF-8";

  const cursorInfo = document.createElement("span");

  cursorInfo.textContent = "Línea 1, columna 1";

  info.append(languageInfo, cursorInfo);

  container.after(info);


  /* Actualizar posición del cursor */

  function updateCursor(state) {

    const position = state.selection.main.head;

    const line = state.doc.lineAt(position);

    const column = position - line.from + 1;

    cursorInfo.textContent =
      `Línea ${line.number}, columna ${column}`;

  }


  /* Crear el editor */

  let view;

  try {

    view = new EditorView({

      doc: textarea.value,

      parent: container,

      extensions: [

        basicSetup,

        latexLanguage,

        latexCompletion,

        latexEnvironmentExtension,

        latexDiagnosticsExtension,

        latexNavigationExtension,

        oneDark,

        latexTheme,

        EditorState.tabSize.of(2),

        indentUnit.of("  "),

        EditorView.contentAttributes.of({
          "aria-label": "Código fuente LaTeX",
          spellcheck: "false"
        }),

        keymap.of([indentWithTab]),

        /* Atajo de compilación */

        Prec.highest(
          keymap.of([
            {
              key: "Ctrl-Enter",
              mac: "Cmd-Enter",

              run: () => {

                form.requestSubmit();

                return true;

              }
            }
          ])
        ),

        /* Sincronizar CodeMirror y textarea */

        EditorView.updateListener.of(update => {

          if (update.docChanged) {

            textarea.value =
              update.state.doc.toString();

          }

          if (
            update.selectionSet ||
            update.docChanged
          ) {

            updateCursor(update.state);

          }

        })

      ]

    });

    editor.addEventListener("latex:resize", () => {

    view.requestMeasure();

});

  } catch (error) {

    container.remove();
    info.remove();

    console.error(
      "No se pudo inicializar CodeMirror:",
      error
    );

    return;

  }


  /* Ocultar el textarea original */

  textarea.hidden = true;

  editor.classList.add("cm-enhanced");

  updateCursor(view.state);


  /* Sincronizar antes de compilar */

  form.addEventListener("submit", () => {

    textarea.value = view.state.doc.toString();

  }, true);


  /* Restaurar el código original */

  form.addEventListener("reset", () => {

    requestAnimationFrame(() => {

      view.dispatch({

        changes: {

          from: 0,

          to: view.state.doc.length,

          insert: originalSource

        },

        selection: {
          anchor: 0
        }

      });

      textarea.value = originalSource;

      view.focus();

    });

  });

});
