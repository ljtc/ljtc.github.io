---
layout: default
title: Ejercicios de Lean
description: Practica las demostraciones del curso de Álgebra Superior en Lean.
permalink: /ejercicios-lean/
math: false
---

{% include lean-exercise-assets.html %}

# Ejercicios de Lean

Completa las demostraciones, consulta las pistas si las necesitas y comprueba tu código en Lean Web. El registro de formalizaciones verificadas del curso es independiente de estos ejercicios.

[Consultar el índice de formalizaciones]({{ '/formalizaciones/' | relative_url }})

{% for lex_topic_pair in site.data.lean.exercises %}
{% assign lex_cat_topic = lex_topic_pair[0] %}
{% assign lex_cat_title = lex_cat_topic %}
{% for lex_cat_plan in site.data.lean.plans %}
  {% assign lex_cat_topics = lex_cat_plan[1].topics %}
  {% assign lex_cat_match = lex_cat_topics[lex_cat_topic] %}
  {% if lex_cat_match and lex_cat_match.title %}
    {% assign lex_cat_title = lex_cat_match.title %}
    {% break %}
  {% endif %}
{% endfor %}

## {{ lex_cat_title | escape }}

{% for lex_item in lex_topic_pair[1] %}

{% assign lex_cat_id = lex_item[0] %}
{% include lean-exercise.html topic=lex_cat_topic id=lex_cat_id %}

{% endfor %}
{% endfor %}
