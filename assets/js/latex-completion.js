
/* ==========================================
   Autocompletado especializado en LaTeX
   ========================================== */

import {
  autocompletion,
  snippetCompletion
} from "https://esm.sh/@codemirror/autocomplete@6";

import {
  latexPackages,
  detectPackages,
  getPackageCommands,
  getPackageEnvironments
} from "./latex-packages.js";

import {
  analyzeLatex
} from "./latex-analysis.js";


/* ==========================================
   Catálogo de comandos LaTeX
   ========================================== */

const commands = [

  // Estructura del documento

  ["documentclass", "Clase del documento"],
  ["usepackage", "Cargar paquete"],
  ["title", "Título del documento"],
  ["author", "Autor"],
  ["date", "Fecha"],
  ["maketitle", "Generar título"],
  ["tableofcontents", "Índice de contenidos"],
  ["section", "Sección"],
  ["subsection", "Subsección"],
  ["subsubsection", "Subsubsección"],
  ["chapter", "Capítulo"],
  ["paragraph", "Párrafo"],

  // Formato de texto

  ["textbf", "Texto en negrita"],
  ["textit", "Texto en cursiva"],
  ["texttt", "Texto monoespaciado"],
  ["textsc", "Versalitas"],
  ["emph", "Énfasis"],
  ["underline", "Subrayado"],
  ["footnote", "Nota al pie"],

  // Matemáticas

  ["frac", "Fracción"],
  ["dfrac", "Fracción en estilo display"],
  ["tfrac", "Fracción en estilo texto"],
  ["sqrt", "Raíz"],
  ["sum", "Sumatoria"],
  ["prod", "Productoria"],
  ["int", "Integral"],
  ["iint", "Integral doble"],
  ["iiint", "Integral triple"],
  ["oint", "Integral de contorno"],
  ["lim", "Límite"],
  ["sup", "Supremo"],
  ["inf", "Ínfimo"],
  ["max", "Máximo"],
  ["min", "Mínimo"],
  ["det", "Determinante"],
  ["ker", "Núcleo"],
  ["dim", "Dimensión"],
  ["log", "Logaritmo"],
  ["ln", "Logaritmo natural"],
  ["sin", "Seno"],
  ["cos", "Coseno"],
  ["tan", "Tangente"],
  ["exp", "Exponencial"],
  ["partial", "Derivada parcial"],
  ["nabla", "Operador nabla"],
  ["infty", "Infinito"],
  ["binom", "Coeficiente binomial"],
  ["operatorname", "Operador matemático"],

  // Alfabetos matemáticos

  ["mathbb", "Negrita de pizarra"],
  ["mathbf", "Negrita matemática"],
  ["mathcal", "Caligrafía matemática"],
  ["mathfrak", "Letra gótica"],
  ["mathrm", "Letra romana"],
  ["mathsf", "Letra sans serif"],

  // Teoría de conjuntos y lógica

  ["in", "Pertenencia"],
  ["notin", "No pertenencia"],
  ["subset", "Subconjunto"],
  ["subseteq", "Subconjunto o igual"],
  ["supseteq", "Superconjunto o igual"],
  ["cup", "Unión"],
  ["cap", "Intersección"],
  ["bigcup", "Unión generalizada"],
  ["bigcap", "Intersección generalizada"],
  ["setminus", "Diferencia de conjuntos"],
  ["emptyset", "Conjunto vacío"],
  ["varnothing", "Conjunto vacío"],
  ["forall", "Cuantificador universal"],
  ["exists", "Cuantificador existencial"],
  ["nexists", "Negación de existencia"],
  ["neg", "Negación"],
  ["land", "Conjunción"],
  ["lor", "Disyunción"],
  ["implies", "Implicación"],
  ["iff", "Equivalencia lógica"],

  // Flechas y relaciones

  ["to", "Flecha"],
  ["mapsto", "Aplicación"],
  ["rightarrow", "Flecha derecha"],
  ["leftarrow", "Flecha izquierda"],
  ["longrightarrow", "Flecha larga"],
  ["leftrightarrow", "Flecha bidireccional"],
  ["Rightarrow", "Flecha doble derecha"],
  ["Leftarrow", "Flecha doble izquierda"],
  ["Leftrightarrow", "Flecha doble bidireccional"],
  ["hookrightarrow", "Inclusión"],
  ["twoheadrightarrow", "Flecha sobreyectiva"],
  ["xrightarrow", "Flecha etiquetada"],
  ["xleftarrow", "Flecha etiquetada"],
  ["cong", "Congruencia o isomorfismo"],
  ["simeq", "Equivalencia"],
  ["approx", "Aproximación"],
  ["equiv", "Equivalencia"],
  ["neq", "Distinto"],
  ["leq", "Menor o igual"],
  ["geq", "Mayor o igual"],

  // Delimitadores y acentos

  ["left", "Delimitador izquierdo"],
  ["right", "Delimitador derecho"],
  ["langle", "Ángulo izquierdo"],
  ["rangle", "Ángulo derecho"],
  ["lVert", "Norma izquierda"],
  ["rVert", "Norma derecha"],
  ["overline", "Barra superior"],
  ["underline", "Barra inferior"],
  ["hat", "Sombrero"],
  ["widehat", "Sombrero ancho"],
  ["tilde", "Tilde"],
  ["widetilde", "Tilde ancha"],
  ["vec", "Vector"],
  ["dot", "Punto superior"],
  ["ddot", "Punto doble"],

  // Referencias

  ["label", "Etiqueta"],
  ["ref", "Referencia"],
  ["eqref", "Referencia a ecuación"],
  ["pageref", "Referencia a página"],
  ["cite", "Cita bibliográfica"],
  ["bibliography", "Bibliografía"],
  ["bibliographystyle", "Estilo bibliográfico"],

  // Definiciones

  ["newcommand", "Definir comando"],
  ["renewcommand", "Redefinir comando"],
  ["providecommand", "Proporcionar comando"],
  ["newenvironment", "Definir entorno"],
  ["newtheorem", "Definir teorema"],
  ["DeclareMathOperator", "Declarar operador"],

  // Gráficos y diagramas

  ["includegraphics", "Insertar imagen"],
  ["caption", "Leyenda"],
  ["centering", "Centrar contenido"],
  ["draw", "Trazar camino TikZ"],
  ["node", "Nodo TikZ"],
  ["path", "Camino TikZ"],
  ["coordinate", "Coordenada TikZ"],
  ["arrow", "Flecha tikz-cd"],
  ["ar", "Flecha tikz-cd"]

];


/* ==========================================
   Letras griegas
   ========================================== */

const greekLetters = [

  "alpha", "beta", "gamma", "delta",
  "epsilon", "varepsilon", "zeta", "eta",
  "theta", "vartheta", "iota", "kappa",
  "lambda", "mu", "nu", "xi",
  "pi", "varpi", "rho", "varrho",
  "sigma", "varsigma", "tau", "upsilon",
  "phi", "varphi", "chi", "psi", "omega",

  "Gamma", "Delta", "Theta", "Lambda",
  "Xi", "Pi", "Sigma", "Upsilon",
  "Phi", "Psi", "Omega"

];

greekLetters.forEach(letter => {

  commands.push([letter, "Letra griega"]);

});


/* ==========================================
   Catálogo de entornos
   ========================================== */

const environments = [

  ["document", "Cuerpo del documento"],
  ["abstract", "Resumen"],

  ["equation", "Ecuación numerada"],
  ["equation*", "Ecuación sin numerar"],
  ["align", "Ecuaciones alineadas"],
  ["align*", "Ecuaciones sin numerar"],
  ["aligned", "Alineación matemática"],
  ["gather", "Ecuaciones centradas"],
  ["gather*", "Ecuaciones sin numerar"],
  ["multline", "Ecuación multilínea"],
  ["split", "Dividir una ecuación"],

  ["matrix", "Matriz"],
  ["pmatrix", "Matriz con paréntesis"],
  ["bmatrix", "Matriz con corchetes"],
  ["Bmatrix", "Matriz con llaves"],
  ["vmatrix", "Determinante"],
  ["Vmatrix", "Matriz con barras dobles"],
  ["cases", "Definición por casos"],
  ["array", "Arreglo matemático"],

  ["itemize", "Lista sin numerar"],
  ["enumerate", "Lista numerada"],
  ["description", "Lista descriptiva"],

  ["theorem", "Teorema"],
  ["lemma", "Lema"],
  ["proposition", "Proposición"],
  ["corollary", "Corolario"],
  ["definition", "Definición"],
  ["proof", "Demostración"],
  ["remark", "Observación"],
  ["example", "Ejemplo"],

  ["figure", "Figura"],
  ["table", "Tabla"],
  ["tabular", "Contenido tabular"],
  ["center", "Contenido centrado"],
  ["minipage", "Minipágina"],
  ["quote", "Cita"],
  ["verbatim", "Texto literal"],

  ["tikzpicture", "Diagrama TikZ"],
  ["tikzcd", "Diagrama conmutativo"],
  ["frame", "Diapositiva Beamer"]

];


/* ==========================================
   Plantillas de comandos
   ========================================== */

const templates = [

  snippetCompletion(
    "\\frac{${numerador}}{${denominador}}",
    {
      label: "\\frac",
      type: "function",
      detail: "Fracción"
    }
  ),

  snippetCompletion(
    "\\sqrt{${expresión}}",
    {
      label: "\\sqrt",
      type: "function",
      detail: "Raíz cuadrada"
    }
  ),

  snippetCompletion(
    "\\sum_{${i=1}}^{${n}} ${a_i}",
    {
      label: "\\sum",
      type: "function",
      detail: "Sumatoria"
    }
  ),

  snippetCompletion(
    "\\int_{${a}}^{${b}} ${f(x)}\\,d${x}",
    {
      label: "\\int",
      type: "function",
      detail: "Integral definida"
    }
  ),

  snippetCompletion(
    "\\lim_{${x}\\to ${a}} ${f(x)}",
    {
      label: "\\lim",
      type: "function",
      detail: "Límite"
    }
  ),

  snippetCompletion(
    "\\mathbb{${R}}",
    {
      label: "\\mathbb",
      type: "function",
      detail: "Negrita de pizarra"
    }
  ),

  snippetCompletion(
    "\\newcommand{\\${nombre}}{${definición}}",
    {
      label: "\\newcommand",
      type: "function",
      detail: "Definir macro"
    }
  ),

  snippetCompletion(
    "\\newtheorem{${entorno}}{${Título}}",
    {
      label: "\\newtheorem",
      type: "function",
      detail: "Definir teorema"
    }
  ),

  snippetCompletion(
    "\\begin{${entorno}}\n\t${contenido}\n\\end{${entorno}}",
    {
      label: "\\begin",
      type: "keyword",
      detail: "Crear entorno"
    }
  )

];


/* ==========================================
   Detectar definiciones del usuario
   ========================================== */

function detectDefinitions(state) {

  const source = state.doc.toString();

  // Ignorar comentarios LaTeX sencillos.
  const text = source.replace(
    /(?<!\\)(?:\\\\)*%[^\n]*/g,
    ""
  );

  const macros = new Map();
  const customEnvironments = new Map();

  const commandPattern =
    /\\(?:newcommand|renewcommand|providecommand|DeclareMathOperator)\*?\s*(?:\{\s*\\([a-zA-Z@]+)\s*\}|\\([a-zA-Z@]+))/g;

  const environmentPattern =
    /\\(?:newenvironment|renewenvironment|newtheorem)\*?\s*\{([^}]+)\}/g;

  for (const match of text.matchAll(commandPattern)) {

    const name = match[1] || match[2];

    macros.set(name, {

      label: "\\" + name,
      type: "variable",
      detail: "Macro del documento",
      boost: 10

    });

  }

  for (const match of text.matchAll(environmentPattern)) {

    customEnvironments.set(
      match[1],
      "Entorno del documento"
    );

  }

  return {
    macros,
    customEnvironments
  };

}


/* ==========================================
   Plantillas de macros personalizadas
   ========================================== */

function createMacroCompletion(macro) {

  const label = "\\" + macro.name;

  const count = macro.argumentCount;

  const detail = count === 1

    ? "1 argumento"

    : `${count} argumentos`;

  const completion = {

    label,

    type: "variable",

    detail: `Macro · ${detail}`,

    info: `Definida en la línea ${macro.line}`,

    boost: 10

  };

  if (count === 0) {

    return completion;

  }

  let template = label;

  const firstRequired = macro.optionalArgument

    ? 2

    : 1;

  for (
    let i = firstRequired;
    i <= count;
    i++
  ) {

    template += "{${arg" + i + "}}";

  }

  if (macro.optionalArgument) {

    completion.detail += " · argumento opcional";

  }

  if (firstRequired > count) {

    return completion;

  }

  return snippetCompletion(
    template,
    completion
  );

}


/* ==========================================
   Autocompletado de referencias
   ========================================== */

function completeReferences(context, analysis) {

  const match = context.matchBefore(
    /\\(?:ref|eqref|pageref|autoref|nameref|cref|Cref|vref)\*?\s*\{[^{}\n]*/
  );

  if (!match) return null;

  const command = match.text.match(
    /^\\([a-zA-Z]+)/
  )[1];

  const separator = ["cref", "Cref"].includes(command)

    ? Math.max(
        match.text.lastIndexOf("{"),
        match.text.lastIndexOf(",")
      )

    : match.text.lastIndexOf("{");

  const partial = match.text.slice(
    separator + 1
  );

  const spaces = partial.match(/^\s*/)[0].length;

  const options = [];

  for (const [name, entries] of analysis.labels) {

    const entry = entries[0];

    options.push({

      label: name,

      type: "constant",

      detail: entry.type,

      info: `Etiqueta definida en la línea ${entry.line}`,

      boost:

        command === "eqref" &&
        entry.type === "Ecuación"

          ? 5

          : 0

    });

  }

  return {

    from: match.from + separator + 1 + spaces,

    options,

    validFor: /^[^{}\s,]*$/

  };

}


/* ==========================================
   Fuente de autocompletado
   ========================================== */


function latexCompletionSource(context) {

  const analysis = analyzeLatex(context.state);

  const referenceCompletion =
    completeReferences(context, analysis);

  if (referenceCompletion) {

    return referenceCompletion;

  }

  const definitions = detectDefinitions(context.state);

  const packages = detectPackages(context.state);

  const packageCommands =
    getPackageCommands(packages);

  const packageEnvironments =
    getPackageEnvironments(packages);


  /* ----------------------------------------
     Autocompletar nombres de paquetes
     ---------------------------------------- */

  const packageMatch = context.matchBefore(
    /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\]\s*)?\{[^}\n]*/
  );

  if (packageMatch) {

    const separator = Math.max(

      packageMatch.text.lastIndexOf("{"),

      packageMatch.text.lastIndexOf(",")

    );

    const partial =
      packageMatch.text.slice(separator + 1);

    const leadingSpaces =
      partial.match(/^\s*/)[0].length;

    return {

      from:
        packageMatch.from +
        separator + 1 +
        leadingSpaces,

      options: Object.keys(latexPackages)
        .filter(name => name !== "beamer")
        .map(name => ({

          label: name,

          type: "namespace",

          detail: "Paquete LaTeX"

        })),

      validFor: /^[a-zA-Z0-9_-]*$/

    };

  }


  /* ----------------------------------------
     Autocompletar entornos
     ---------------------------------------- */

  const environmentMatch = context.matchBefore(
    /\\(?:begin|end)\{[a-zA-Z0-9*@_-]*/
  );

  if (environmentMatch) {

    const from =
      environmentMatch.from +
      environmentMatch.text.indexOf("{") + 1;

    const availableEnvironments = new Map(
      environments
    );

    for (
      const [name, description]
      of packageEnvironments
    ) {

      availableEnvironments.set(
        name,
        description
      );

    }

    for (
      const [name, description]
      of definitions.customEnvironments
    ) {

      availableEnvironments.set(
        name,
        description
      );

    }

    return {

      from,

      options: Array.from(
        availableEnvironments,
        ([name, description]) => ({

          label: name,

          type: "class",

          detail: description,

          boost:
            packageEnvironments.has(name) ||
            definitions.customEnvironments.has(name)
              ? 3 : 0

        })
      ),

      validFor: /^[a-zA-Z0-9*@_-]*$/

    };

  }


  /* ----------------------------------------
     Autocompletar comandos
     ---------------------------------------- */

  const commandMatch = context.matchBefore(
    /\\[a-zA-Z@]*/
  );

  if (!commandMatch) return null;

  const options = new Map();


  // Catálogo general.

  commands.forEach(([name, description]) => {

    const label = "\\" + name;

    options.set(label, {

      label,

      type: "function",

      detail: description

    });

  });


  // Comandos de los paquetes cargados.

  packageCommands.forEach(command => {

    options.set(command.label, command);

  });


  // Conservar las plantillas existentes.

  templates.forEach(template => {

    const previous = options.get(template.label);

    options.set(template.label, {

      ...template,

      boost: previous?.boost || 0

    });

  });


  // Las macros del usuario tienen prioridad.

  definitions.macros.forEach(macro => {

    options.set(macro.label, macro);

  });

  analysis.macros.forEach(macro => {

  const completion = createMacroCompletion(macro);

  options.set(completion.label, completion);

  });


  return {

    from: commandMatch.from,

    options: Array.from(options.values()),

    validFor: /^\\[a-zA-Z@]*$/

  };

}


/* ==========================================
   Exportar la extensión
   ========================================== */

export const latexCompletion = autocompletion({

  override: [latexCompletionSource],

  activateOnTyping: true,

  maxRenderedOptions: 12,

  defaultKeymap: true

});
