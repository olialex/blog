---
titulo: "<% tp.file.title %>"
descripcion: "Borrador o nota compartible solo mediante enlace directo."
fecha: <% tp.date.now("YYYY-MM-DD") %>
categoria: ideas
etiquetas: []
portada: ""
portadaAlt: ""
destacado: false
borrador: true # true = solo visible en modo desarrollo local (pnpm dev), oculto al compilar
noListado: false # cambia a true y borrador a false si quieres publicarlo sin que aparezca en listas, RSS ni sitemap
tipo: articulo
---

<% tp.file.cursor() %>Escribe libremente aquí. Cuando esté listo para publicar:
1. Cambia `borrador: false`
2. Verifica `titulo`, `descripcion`, `categoria` y `fecha`
3. Haz `git add`, `git commit` y `git push`
