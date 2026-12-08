---
titulo: "<% tp.file.title %>"
descripcion: "Breve sinopsis del capítulo."
fecha: <% tp.date.now("YYYY-MM-DD") %>
categoria: webcomics
etiquetas: ["webcomic"]
portada: "/comic/serie/cap-01-portada.webp"
portadaAlt: "Portada del capítulo"
destacado: false
borrador: false
noListado: false
tipo: webcomic
comic:
  serie: "Nombre de tu Serie"
  capitulo: 1
  modo: vertical # vertical = webtoon | paginado = una página a la vez
  direccion: ltr # ltr = occidental | rtl = manga
  paginas:
    - /comic/serie/cap-01-p01.webp
    - imagen: /comic/serie/cap-01-p02.webp
      alt: "Descripción de la escena para lectores de pantalla"
      nota: "Nota opcional debajo de esta página"
---

<% tp.file.cursor() %>Notas del autor (opcional: si dejas esto vacío, solo se mostrará el lector de cómic).
