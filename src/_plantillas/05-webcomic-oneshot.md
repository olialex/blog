---
titulo: "<% tp.file.title %>"
descripcion: "Historia corta autoconclusiva."
fecha: <% tp.date.now("YYYY-MM-DD") %>
categoria: webcomics
etiquetas: ["oneshot", "comic"]
portada: "/comic/oneshot/portada.webp"
portadaAlt: "Portada de la historia"
destacado: false
borrador: false
noListado: false
tipo: webcomic
comic:
  modo: paginado # paginado = página por página | vertical = lectura continua
  direccion: ltr # ltr = occidental | rtl = manga
  paginas:
    - /comic/oneshot/p01.webp
    - /comic/oneshot/p02.webp
    - /comic/oneshot/p03.webp
---

<% tp.file.cursor() %>Comentario breve al final de la historia (opcional).
