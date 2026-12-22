---
title: Un poco de LaTeX
description: Algunos consejos al usar LaTeX
featured: true
tags: [LaTeX]
# repository: https://github.com/USUARIO/REPOSITORIO
---

## Algunos paquetes
Para extender las capacidades de LaTeX es necesario usar paquetes. Así, para
escribir un documento es recomendable cargar ciertos paquetes. Se recomienda
cargar la menor cantidad de paquetes posible para evitar conflictos o tener
errores que sean difíciles de interpretar.

Un paquete que suele ser usado en todos los documentos es `amsmath`. Sin
embargo, aquí no recomendaremos usar ese paquete, ya que como muchas otras cosas
de la AMS tiene errores que son conocidos desde hace muchos años y por alguna
razón no corrigen. Como ejemplo de uno de los errores del paquete veamos el
siguiente ejemplo.

{% capture ejemplo %} \documentclass{article} \usepackage{amsmath}

\begin{document} \[ \begin{gathered} [c] = a\\
    [d] = b.
  \end{gathered} \] \end{document} {% endcapture %}

{% include latex-editor.html id="latex-referencias" content=ejemplo
   engine="pdflatex" %}
