
/* ==========================================
   Analizador sintáctico de LaTeX
   ========================================== */

const literalEnvironments = new Set([
  "verbatim",
  "verbatim*",
  "Verbatim",
  "lstlisting",
  "minted",
  "comment"
]);

const mathPairs = new Map([
  ["$", "$"],
  ["$$", "$$"],
  ["\\(", "\\)"],
  ["\\[", "\\]"]
]);


/* ==========================================
   Analizar el documento
   ========================================== */

export function parseLatex(state) {

  const source = state.doc.toString();

  const braces = [];
  const environments = [];
  const diagnostics = [];

  let math = null;
  let i = 0;


  /* Registrar un diagnóstico */

  function report(from, to, message,
                  severity = "error") {

    diagnostics.push({
      from,
      to,
      severity,
      source: "LaTeX",
      message
    });

  }


  /* Procesar delimitadores matemáticos */

  function processMath(token, from, to) {

    if (math) {

      if (token === math.expected) {

        math = null;
        return;

      }

      report(
        from,
        to,
        `Delimitador matemático incorrecto. ` +
        `Se esperaba ${math.expected}, ` +
        `pero se encontró ${token}.`,
        "warning"
      );

      // Recuperación para evitar errores en cascada.
      math = null;

      return;

    }

    if (mathPairs.has(token)) {

      math = {
        token,
        from,
        to,
        expected: mathPairs.get(token)
      };

      return;

    }

    report(
      from,
      to,
      `Delimitador matemático sin apertura: ${token}.`
    );

  }


  /* ========================================
     Recorrido secuencial
     ======================================== */

  while (i < source.length) {

    const character = source[i];


    /* Ignorar comentarios */

    if (character === "%") {

      while (
        i < source.length &&
        source[i] !== "\n"
      ) {

        i++;

      }

      continue;

    }


    /* Procesar comandos */

    if (character === "\\") {

      const rest = source.slice(i);


      /* ------------------------------------
         Ignorar contenido de \verb
         ------------------------------------ */

      const verbMatch = rest.match(
        /^\\verb(?![a-zA-Z@])\*?([^\s])/
      );

      if (verbMatch) {

        const delimiter = verbMatch[1];

        let end = i + verbMatch[0].length;

        while (
          end < source.length &&
          source[end] !== delimiter &&
          source[end] !== "\n"
        ) {

          end++;

        }

        if (source[end] === delimiter) {

          i = end + 1;

        } else {

          report(
            i,
            end,
            "Comando \\verb sin delimitador de cierre."
          );

          i = end;

        }

        continue;

      }


      /* ------------------------------------
         Apertura y cierre de entornos
         ------------------------------------ */

      const environmentMatch = rest.match(
        /^\\(begin|end)\s*\{([^{}\n]+)\}/
      );

      if (environmentMatch) {

        const action = environmentMatch[1];

        const name = environmentMatch[2].trim();

        const from = i;

        const to = i + environmentMatch[0].length;


        if (action === "begin") {

          /* Entornos de contenido literal */

          if (literalEnvironments.has(name)) {

            const closing = "\\end{" + name + "}";

            const end = source.indexOf(
              closing,
              to
            );

            if (end === -1) {

              report(
                from,
                to,
                `Entorno ${name} sin cerrar.`
              );

              i = source.length;

            } else {

              i = end + closing.length;

            }

            continue;

          }


          /* Entornos normales */

          environments.push({
            name,
            from,
            to
          });

        } else {

          const current =
            environments[environments.length - 1];

          if (!current) {

            report(
              from,
              to,
              `Cierre sin apertura: \\end{${name}}.`
            );

          } else if (current.name === name) {

            environments.pop();

          } else {

            report(
              from,
              to,
              `Se esperaba \\end{${current.name}}, ` +
              `pero se encontró \\end{${name}}.`
            );

            // Buscar una apertura compatible.
            let matching = environments.length - 1;

            while (
              matching >= 0 &&
              environments[matching].name !== name
            ) {

              matching--;

            }

            if (matching >= 0) {

              // Recuperar la estructura de la pila.
              environments.length = matching;

            } else {

              // Interpretar el cierre como un posible
              // nombre de entorno mal escrito.
              environments.pop();

            }

          }

        }

        i = to;

        continue;

      }


      /* ------------------------------------
         Delimitadores matemáticos
         ------------------------------------ */

      const token = source.slice(i, i + 2);

      if (
        ["\\(", "\\)", "\\[", "\\]"].includes(token)
      ) {

        processMath(token, i, i + 2);

        i += 2;

        continue;

      }


      /* ------------------------------------
         Consumir comandos normales
         ------------------------------------ */

      const command = rest.match(
        /^\\[a-zA-Z@]+/
      );

      if (command) {

        i += command[0].length;

      } else {

        // Símbolos escapados:
        // \{, \}, \%, \$, \\, etc.

        i += Math.min(2, source.length - i);

      }

      continue;

    }


    /* --------------------------------------
       Apertura de llaves
       -------------------------------------- */

    if (character === "{") {

      braces.push({
        from: i,
        to: i + 1
      });

      i++;

      continue;

    }


    /* --------------------------------------
       Cierre de llaves
       -------------------------------------- */

    if (character === "}") {

      if (braces.length === 0) {

        report(
          i,
          i + 1,
          "Llave de cierre sin apertura."
        );

      } else {

        braces.pop();

      }

      i++;

      continue;

    }


    /* --------------------------------------
       Delimitadores $ y $$
       -------------------------------------- */

    if (character === "$") {

      // Dentro de matemáticas inline, el primer
      // dólar cierra la expresión actual.

      const token =
        math?.expected !== "$" &&
        source[i + 1] === "$"
          ? "$$"
          : "$";

      processMath(
        token,
        i,
        i + token.length
      );

      i += token.length;

      continue;

    }

    i++;

  }


  /* ========================================
     Elementos que permanecen abiertos
     ======================================== */

  for (const brace of braces) {

    report(
      brace.from,
      brace.to,
      "Llave de apertura sin cerrar."
    );

  }

  for (const environment of environments) {

    report(
      environment.from,
      environment.to,
      `Entorno ${environment.name} sin cerrar.`
    );

  }

  if (math) {

    report(
      math.from,
      math.to,
      `Expresión matemática sin cerrar. ` +
      `Se esperaba ${math.expected}.`,
      "warning"
    );

  }


  /* Ordenar los diagnósticos */

  diagnostics.sort(
    (a, b) => a.from - b.from
  );

  return diagnostics;

}
