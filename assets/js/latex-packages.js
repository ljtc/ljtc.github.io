
/* ==========================================
   Catálogo de paquetes LaTeX
   ========================================== */

export const latexPackages = {

  amsmath: {

    commands: [
      ["dfrac", "Fracción display"],
      ["tfrac", "Fracción en texto"],
      ["binom", "Coeficiente binomial"],
      ["overset", "Símbolo superior"],
      ["underset", "Símbolo inferior"],
      ["operatorname", "Operador matemático"],
      ["DeclareMathOperator", "Declarar operador"],
      ["eqref", "Referencia a ecuación"],
      ["text", "Texto dentro de matemáticas"],
      ["xrightarrow", "Flecha etiquetada"],
      ["xleftarrow", "Flecha etiquetada"],
      ["numberwithin", "Numeración subordinada"],
      ["tag", "Etiqueta de ecuación"],
      ["notag", "Suprimir numeración"],
      ["substack", "Subíndices multilínea"]
    ],

    environments: [
      ["align", "Ecuaciones alineadas"],
      ["align*", "Ecuaciones sin numerar"],
      ["aligned", "Alineación matemática"],
      ["gather", "Ecuaciones centradas"],
      ["gather*", "Ecuaciones sin numerar"],
      ["multline", "Ecuación multilínea"],
      ["multline*", "Ecuación sin numerar"],
      ["split", "División de ecuación"],
      ["matrix", "Matriz"],
      ["pmatrix", "Matriz con paréntesis"],
      ["bmatrix", "Matriz con corchetes"],
      ["Bmatrix", "Matriz con llaves"],
      ["vmatrix", "Determinante"],
      ["Vmatrix", "Matriz con barras dobles"],
      ["cases", "Definición por casos"]
    ]

  },


  amssymb: {

    commands: [
      ["mathbb", "Negrita de pizarra"],
      ["mathfrak", "Letra gótica"],
      ["varnothing", "Conjunto vacío"],
      ["nexists", "Negación de existencia"],
      ["therefore", "Por lo tanto"],
      ["because", "Porque"],
      ["subsetneq", "Subconjunto propio"],
      ["supsetneq", "Superconjunto propio"],
      ["twoheadrightarrow", "Flecha sobreyectiva"],
      ["rightsquigarrow", "Flecha ondulada"],
      ["square", "Cuadrado"],
      ["blacksquare", "Cuadrado negro"]
    ],

    environments: []

  },


  amsthm: {

    commands: [
      ["newtheorem", "Definir teorema"],
      ["theoremstyle", "Estilo de teorema"],
      ["qed", "Fin de demostración"],
      ["qedhere", "Posición del símbolo QED"],
      ["qedsymbol", "Símbolo QED"],
      ["swapnumbers", "Intercambiar numeración"]
    ],

    environments: [
      ["proof", "Demostración"]
    ]

  },


  mathtools: {

    requires: ["amsmath"],

    commands: [
      ["coloneqq", "Igualdad por definición"],
      ["eqqcolon", "Igualdad por definición"],
      ["mathclap", "Superposición centrada"],
      ["mathllap", "Superposición izquierda"],
      ["mathrlap", "Superposición derecha"],
      ["DeclarePairedDelimiter", "Definir delimitadores"],
      ["prescript", "Índices izquierdos"]
    ],

    environments: [
      ["dcases", "Casos en estilo display"],
      ["rcases", "Casos con llave derecha"],
      ["spreadlines", "Separación de ecuaciones"]
    ]

  },


  tikz: {

    commands: [
      ["draw", "Dibujar camino"],
      ["path", "Definir camino"],
      ["node", "Crear nodo"],
      ["coordinate", "Definir coordenada"],
      ["fill", "Rellenar región"],
      ["filldraw", "Rellenar y dibujar"],
      ["shade", "Sombrear región"],
      ["clip", "Recortar región"],
      ["foreach", "Iteración"],
      ["tikzset", "Configurar estilos"],
      ["usetikzlibrary", "Cargar biblioteca TikZ"]
    ],

    environments: [
      ["tikzpicture", "Diagrama TikZ"],
      ["scope", "Ámbito gráfico"]
    ]

  },


  "tikz-cd": {

    requires: ["tikz"],

    commands: [
      ["arrow", "Flecha de diagrama conmutativo"],
      ["ar", "Flecha abreviada"],
      ["tikzcdset", "Configurar diagramas"]
    ],

    environments: [
      ["tikzcd", "Diagrama conmutativo"]
    ]

  },


  graphicx: {

    commands: [
      ["includegraphics", "Insertar imagen"],
      ["graphicspath", "Ruta de imágenes"],
      ["resizebox", "Cambiar tamaño"],
      ["scalebox", "Escalar contenido"],
      ["rotatebox", "Rotar contenido"]
    ],

    environments: []

  },


  hyperref: {

    commands: [
      ["href", "Enlace externo"],
      ["url", "Dirección web"],
      ["hyperref", "Referencia enlazada"],
      ["hypersetup", "Configurar enlaces"],
      ["autoref", "Referencia automática"],
      ["phantomsection", "Ancla invisible"]
    ],

    environments: []

  },


  booktabs: {

    commands: [
      ["toprule", "Línea superior"],
      ["midrule", "Línea intermedia"],
      ["bottomrule", "Línea inferior"],
      ["cmidrule", "Línea parcial"],
      ["addlinespace", "Espacio adicional"]
    ],

    environments: []

  },


  xcolor: {

    commands: [
      ["color", "Cambiar color"],
      ["textcolor", "Texto coloreado"],
      ["colorbox", "Caja coloreada"],
      ["fcolorbox", "Caja con marco coloreado"],
      ["definecolor", "Definir color"],
      ["colorlet", "Asignar color"]
    ],

    environments: []

  },


  biblatex: {

    commands: [
      ["addbibresource", "Añadir bibliografía"],
      ["printbibliography", "Imprimir bibliografía"],
      ["parencite", "Cita entre paréntesis"],
      ["textcite", "Cita textual"],
      ["autocite", "Cita automática"],
      ["footcite", "Cita al pie"],
      ["nocite", "Incluir referencia sin citar"]
    ],

    environments: []

  },


  beamer: {

    commands: [
      ["frametitle", "Título de diapositiva"],
      ["framesubtitle", "Subtítulo"],
      ["pause", "Pausa"],
      ["only", "Contenido condicional"],
      ["uncover", "Revelar contenido"],
      ["visible", "Contenido visible"],
      ["alert", "Resaltar texto"],
      ["usetheme", "Tema de presentación"],
      ["usecolortheme", "Tema de colores"]
    ],

    environments: [
      ["frame", "Diapositiva"],
      ["block", "Bloque"],
      ["alertblock", "Bloque destacado"],
      ["exampleblock", "Bloque de ejemplo"],
      ["columns", "Columnas"],
      ["column", "Columna"]
    ]

  }

};


/* ==========================================
   Eliminar comentarios sencillos
   ========================================== */

export function stripLatexComments(source) {

  return source.replace(
    /(?<!\\)(?:\\\\)*%[^\n]*/g,
    ""
  );

}


/* ==========================================
   Detectar paquetes y clases
   ========================================== */

export function detectPackages(state) {

  const source = stripLatexComments(
    state.doc.toString()
  );

  const packages = new Set();

  const packagePattern =
    /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\]\s*)?\{([^}]+)\}/g;

  for (const match of source.matchAll(packagePattern)) {

    match[1].split(",").forEach(name => {

      name = name.trim();

      if (name) packages.add(name);

    });

  }

  // Detectar la clase Beamer.

  const classPattern =
    /\\documentclass\s*(?:\[[^\]]*\]\s*)?\{([^}]+)\}/;

  const documentClass = source.match(classPattern);

  if (documentClass?.[1].trim() === "beamer") {

    packages.add("beamer");

  }


  // Resolver dependencias conocidas.

  function addDependencies(name) {

    const dependencies =
      latexPackages[name]?.requires || [];

    for (const dependency of dependencies) {

      if (!packages.has(dependency)) {

        packages.add(dependency);

        addDependencies(dependency);

      }

    }

  }

  for (const name of packages) {

    addDependencies(name);

  }

  return packages;

}


/* ==========================================
   Obtener comandos disponibles
   ========================================== */

export function getPackageCommands(packages) {

  const commands = new Map();

  for (const name of packages) {

    const data = latexPackages[name];

    if (!data) continue;

    for (const [command, description] of data.commands) {

      commands.set(command, {

        label: "\\" + command,

        type: "function",

        detail: name,

        info: description,

        boost: 3

      });

    }

  }

  return commands;

}


/* ==========================================
   Obtener entornos disponibles
   ========================================== */

export function getPackageEnvironments(packages) {

  const environments = new Map();

  for (const name of packages) {

    const data = latexPackages[name];

    if (!data) continue;

    for (
      const [environment, description]
      of data.environments
    ) {

      environments.set(

        environment,

        `${description} · ${name}`

      );

    }

  }

  return environments;

}
