---
titulo: "<% tp.file.title %>"
descripcion: "Resumen atractivo para portada, tarjetas destacadas y OpenGraph."
fecha: <% tp.date.now("YYYY-MM-DD") %>
actualizado: <% tp.date.now("YYYY-MM-DD") %>
categoria: proyectos # ideas | aprendizaje | proyectos | vida | galeria
etiquetas: ["proceso", "ilustracion"]
portada: "/img/mi-portada.webp"
portadaAlt: "Descripción accesible de la imagen de portada"
destacado: true
borrador: false
noListado: false
tipo: articulo
---

Cuenta aquí la historia detrás de este proyecto o dibujo.

![Descripción de la imagen](/img/ejemplo.webp)

## Proceso y decisiones

<% tp.file.cursor() %>

## Enlaces a la galería (opcional)

Si quieres mostrar una tarjeta de álbum o una foto específica de **Mis Dibujos**, pon el enlace en su propia línea:

[album](/galeria/nombre-del-album/)

[foto](/galeria/nombre-del-album/#id-de-la-foto)
