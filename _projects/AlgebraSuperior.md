---
title: Álgebra Superior
description: Notas sobre los cursos de álgebra superior de la facultad de ciencias
featured: true
tags: [Math, Algebra, Clases]
# repository: https://github.com/USUARIO/REPOSITORIO
modules:
- title: Lógica
  topics:
  - id: as-proposiciones
    title: Proposiciones
  - id: as-primer-orden
    title: Primer orden
- title: Conjuntos
  topics:
  - id: as-operaciones-conjuntos
    title: Operaciones básicas
  - id: as-union-interseccion
    title: Unión e intersección arbitraria
- title: Relaciones
  topics:
  - id: as-relaciones
    title: Definición y tipos de relaciones
  - id: as-equivalencia
    title: Relaciones de equivalencia
  - id: as-ordenes
    title: Órdenes
- title: Funciones
  topics:
  - id: as-funciones
    title: Definición y tipos de funciones
  - id: as-imagen-directa-inversa
    title: Imagen directa e inversa
- title: Naturales
  topics:
  - id: as-recursion
    title: Recursión
  - id: as-induccion
    title: Inducción
- title: Combinatoria
  topic_id: as-combinatoria
---

{% include lean-progress.html plan="algebra-superior" %}

<a href="{{ '/formalizaciones/' | relative_url }}">
  Consultar el índice de formalizaciones ↗
</a>

<a href="{{ '/dependencias/' | relative_url }}">
  Explorar dependencias de Lean
</a>

[Mapa conceptual de Álgebra Superior]({{ '/mapa-lean/' | relative_url }})

## Descripción

Este proyecto consiste en dar un resumen sobre los temas de los cursos de
álgebra superior de la Facultad de Ciencias de la UNAM. Además, la intención de
estas notas incluye dar una formalización en Lean de los resultados de estos
cursos, con esto intentamos garantizar que los resultados expuestos son
correctos.
