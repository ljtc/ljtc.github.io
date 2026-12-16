
/* Editor interactivo de LaTeX */

(() => {
  "use strict";

  const editors = document.querySelectorAll(
    "[data-latex-editor]"
  );

  editors.forEach((editor, index) => {

    const form = editor.querySelector("form");
    const source = editor.querySelector("textarea");
    const frame = editor.querySelector("iframe");

    const output = editor.querySelector(
      ".latex-editor-output"
    );

    const status = editor.querySelector(
      ".latex-editor-status"
    );

    const copyButton = editor.querySelector(
      "[data-latex-copy]"
    );

    const clearButton = editor.querySelector(
      "[data-latex-clear]"
    );

    const frameName = `latex-output-${index + 1}`;

    frame.setAttribute("name", frameName);
    frame.setAttribute("id", frameName);
    form.setAttribute("target", frameName);

    let compiling = false;

    // Compilar el documento.

    let compilationTimer;

    form.addEventListener("submit", event => {
    
      if (compiling) {
        event.preventDefault();
        return;
      }
    
      if (!source.value.trim()) {
        event.preventDefault();
        status.textContent = "El código está vacío.";
        return;
      }
    
      form.setAttribute("target", frameName);
    
      output.hidden = false;
      compiling = true;
    
      status.textContent = "Compilando documento…";
    
      clearTimeout(compilationTimer);
    
      compilationTimer = setTimeout(() => {
        compiling = false;
      
        status.textContent =
          "No se pudo confirmar la recepción del PDF.";
      }, 90000);
    
    });


    // Detectar la respuesta del servidor.

    
    frame.addEventListener("load", () => {
    
      if (!compiling) return;
    
      clearTimeout(compilationTimer);
    
      compiling = false;
    
      status.textContent =
        "Respuesta recibida. Consulta el resultado.";
    
    });

    // Copiar el código fuente.

    copyButton.addEventListener("click", async () => {

      try {
        await navigator.clipboard.writeText(
          source.value
        );

        status.textContent = "Código copiado.";

      } catch (error) {

        source.focus();
        source.select();

        status.textContent =
          "Selecciona y copia el código manualmente.";

      }

    });

    // Restaurar el documento original.

    form.addEventListener("reset", () => {

      status.textContent =
        "Código original restaurado.";

    });

    // Ocultar el resultado.

    clearButton.addEventListener("click", () => {

      compiling = false;
      output.hidden = true;
      frame.src = "about:blank";
      status.textContent = "";

    });

  });

})();
