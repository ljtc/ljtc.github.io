
/* ==========================================
   Pantalla completa del editor LaTeX
   ========================================== */

(() => {

  "use strict";

  let activeEditor = null;


  function initializeFullscreen(editor) {

    const toggle = editor.querySelector(
      "[data-latex-fullscreen]"
    );

    const controls = editor.querySelector(
      ".latex-view-controls"
    );

    const workspace = editor.querySelector(
      ".latex-workspace"
    );

    const divider = editor.querySelector(
      ".latex-workspace-divider"
    );

    const viewButtons = editor.querySelectorAll(
      "[data-latex-view]"
    );

    const requiredElements = {
      toggle,
      controls,
      workspace,
      divider
    };

    const missingElements = Object.entries(requiredElements)
      .filter(([name, element]) => !element)
      .map(([name]) => name);

    if (missingElements.length > 0) {
    
      console.error(
        "[LaTeX Fullscreen] Faltan elementos HTML:",
        missingElements,
        editor
      );
    
      return;

    }


    let expanded = false;

    let ratio = 50;

    let viewMode = "split";

    let previousFocus = null;

    let previousOverflow = "";

    let transitioning = false;


    /* ======================================
       Actualizar dimensiones de CodeMirror
       ====================================== */

    function requestMeasure() {

      requestAnimationFrame(() => {

        editor.dispatchEvent(

          new CustomEvent("latex:resize")

        );

      });

    }


    /* ======================================
       Modo de visualización
       ====================================== */

    function setViewMode(mode) {

      if (!["code", "split", "pdf"].includes(mode)) {

        return;

      }

      viewMode = mode;

      editor.dataset.latexView = mode;

      for (const button of viewButtons) {

        button.setAttribute(

          "aria-pressed",

          String(button.dataset.latexView === mode)

        );

      }

      requestMeasure();

    }


    for (const button of viewButtons) {

      button.addEventListener("click", () => {

        setViewMode(button.dataset.latexView);

      });

    }


    /* ======================================
       Proporción de los paneles
       ====================================== */

    function setRatio(value) {

      ratio = Math.min(75, Math.max(25, value));

      workspace.style.setProperty(

        "--latex-code-width",

        `${ratio}%`

      );

      divider.setAttribute(

        "aria-valuenow",

        String(Math.round(ratio))

      );

      requestMeasure();

    }


    /* ======================================
       Separador redimensionable
       ====================================== */

    let dragging = false;


    divider.addEventListener("pointerdown", event => {

      if (!expanded || viewMode !== "split") {

        return;

      }

      if (event.button !== 0) return;

      event.preventDefault();

      dragging = true;

      divider.setPointerCapture(event.pointerId);

      editor.classList.add("is-resizing");

    });


    divider.addEventListener("pointermove", event => {

      if (!dragging) return;

      const bounds = workspace.getBoundingClientRect();

      const vertical = window.matchMedia(

        "(max-width: 760px)"

      ).matches;

      const value = vertical

        ? 100 * (event.clientY - bounds.top) /
          bounds.height

        : 100 * (event.clientX - bounds.left) /
          bounds.width;

      setRatio(value);

    });


    function stopDragging() {

      dragging = false;

      editor.classList.remove("is-resizing");

    }


    divider.addEventListener("pointerup", stopDragging);

    divider.addEventListener("pointercancel", stopDragging);

    divider.addEventListener(
      "lostpointercapture",
      stopDragging
    );


    /* Redimensionamiento mediante teclado */

    divider.addEventListener("keydown", event => {

      const directions = {

        ArrowLeft: -5,

        ArrowUp: -5,

        ArrowRight: 5,

        ArrowDown: 5

      };

      if (!(event.key in directions)) return;

      event.preventDefault();

      setRatio(ratio + directions[event.key]);

    });


    divider.addEventListener("dblclick", () => {

      setRatio(50);

    });


    /* ======================================
       Actualizar interfaz
       ====================================== */

    function updateInterface() {

      editor.classList.toggle(

        "is-expanded",

        expanded

      );

      controls.hidden = !expanded;

      toggle.setAttribute(

        "aria-pressed",

        String(expanded)

      );

      const label = expanded

        ? "Salir de pantalla completa"

        : "Ampliar editor";

      toggle.setAttribute("aria-label", label);

      toggle.title = label;

      requestMeasure();

    }


    /* ======================================
       Entrar en pantalla completa
       ====================================== */

    async function enterFullscreen() {

      if (expanded || transitioning) return;

      if (activeEditor && activeEditor !== editor) {

        return;

      }

      transitioning = true;

      previousFocus = document.activeElement;

      previousOverflow = document.body.style.overflow;

      activeEditor = editor;

      expanded = true;

      document.body.style.overflow = "hidden";

      setViewMode("split");

      updateInterface();


      try {

        if (

          document.fullscreenEnabled &&

          editor.requestFullscreen

        ) {

          await editor.requestFullscreen();

        }

      } catch (error) {

        /*
          Si el navegador rechaza la petición,
          se conserva el modo inmersivo CSS.
        */

        console.info(

          "Pantalla completa nativa no disponible.",

          error

        );

      } finally {

        transitioning = false;

        requestMeasure();

      }

    }


    /* ======================================
       Restaurar el editor
       ====================================== */

    function restoreEditor() {

      if (!expanded) return;

      expanded = false;

      activeEditor = null;

      stopDragging();

      document.body.style.overflow = previousOverflow;

      updateInterface();

      if (previousFocus?.isConnected) {

        previousFocus.focus({

          preventScroll: true

        });

      }

    }


    /* ======================================
       Salir de pantalla completa
       ====================================== */

    async function exitFullscreen() {

      if (!expanded || transitioning) return;

      transitioning = true;

      try {

        if (document.fullscreenElement === editor) {

          await document.exitFullscreen();

        }

        restoreEditor();

      } catch (error) {

        console.warn(

          "No se pudo salir de pantalla completa.",

          error

        );

        if (document.fullscreenElement !== editor) {

          restoreEditor();

        }

      } finally {

        transitioning = false;

      }

    }


    /* ======================================
       Eventos
       ====================================== */

    toggle.addEventListener("click", () => {

      if (expanded) {

        exitFullscreen();

      } else {

        enterFullscreen();

      }

    });


    document.addEventListener("fullscreenchange", () => {

      if (

        expanded &&

        document.fullscreenElement !== editor &&

        !transitioning

      ) {

        restoreEditor();

      }

      requestMeasure();

    });


    document.addEventListener("keydown", event => {

      if (!expanded) return;

      if (event.key === "Escape") {

        event.preventDefault();

        exitFullscreen();

      }

    });


    /* ======================================
       Adaptación al tamaño de pantalla
       ====================================== */

    const mobileLayout = window.matchMedia(

      "(max-width: 760px)"

    );


    function updateOrientation() {

      divider.setAttribute(

        "aria-orientation",

        mobileLayout.matches

          ? "horizontal"

          : "vertical"

      );

      requestMeasure();

    }


    mobileLayout.addEventListener(

      "change",

      updateOrientation

    );


    /* ======================================
       Inicialización
       ====================================== */

    setRatio(50);

    setViewMode("split");

    updateOrientation();

  }


  document.querySelectorAll(

    "[data-latex-editor]"

  ).forEach(initializeFullscreen);

})();
