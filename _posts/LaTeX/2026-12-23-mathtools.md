---
layout: post
title: "Algunos paquetes de LaTeX"
topic_id: l-mathtools
math: true
latex_editor: true
---

## mathtools

Un paquete que suele ser usado en todos los documentos es `amsmath`. Sin
embargo, aquí no recomendaremos usar ese paquete, ya que como muchas otras cosas
de la AMS tiene errores que son conocidos desde hace muchos años y por alguna
razón no corrigen. Como ejemplo de uno de los errores del paquete veamos el
siguiente ejemplo:

{% capture ejemplo %}
\documentclass{article}
\usepackage{amsmath}

\begin{document}
\begin{equation}
  \begin{gathered}
    [c] = a\\
    [d] = b
  \end{gathered}
\end{equation}
\end{document}
{% endcapture %}

{% include latex-editor.html
   id="ams-bug"
   content=ejemplo
   engine="lualatex" %}

El paquete que recomendamos usar aquí es `mathtools`. Este paquete carga
`amsmath`, corrige los errores conocidos y agrega nuevas funciones. Si en el
cuadro de LaTeX de arriba se sustituye `\usepackage{amsmath}` por
`\usepackage{mathtools}`, se podrá ver que el pdf de salida tiene el resultado
esperado.

Una de las principales funciones de este paquete es que nos permite usar
ambientes para ecuaciones aisladas.

* equation, equation*
* align, align*
* gather, gather*
* alignat, alignat*
* multline, multline*
* flalign, flalign*
* split

Aquí una demostración de cómo se usa cada uno de ellos y el resultado que
produce. Las versiones con estrella sirven para que no haya enumeración en las
ecuaciones.

{% capture ejemplo %}
\documentclass{article}
\usepackage{mathtools}

\begin{document}
Una línea de texto para hacer evidente la separación de los ambientes,
\begin{equation}
  x = y.
\end{equation}

Una línea de texto para hacer evidente la separación de los ambientes,
\begin{align}
  a & = b && \text{justificación}\\
  & = c && \text{justificación}
\end{align}

Una línea de texto para hacer evidente la separación de los ambientes,
\begin{gather}
  x = y\\
  z = w.
\end{gather}


Una línea de texto para hacer evidente la separación de los ambientes,
\begin{alignat}{2}
 x &= y &\qquad a &= b\\
 z &= w & c &= d.
\end{alignat}


Una línea de texto para hacer evidente la separación de los ambientes,
\begin{multline}
a+b+c+d+e+f\\
+i+j+k+l+m+n.
\end{multline}


Una línea de texto para hacer evidente la separación de los ambientes,
\begin{flalign}
a_{11} + b_{11}& = c_{11}&
a_{12}& =b_{12}\\
b_{21}& = c_{21}&
a_{22}& =b_{22}+c_{22}.
\end{flalign}


Una línea de texto para hacer evidente la separación de los ambientes,
\begin{equation}
\begin{split}
a& =b+c-d\\
& \quad +e-f\\
& =i.
\end{split}
\end{equation}

\end{document}
{% endcapture %}

{% include latex-editor.html
   id="ams-env"
   content=ejemplo
   engine="lualatex" %}
