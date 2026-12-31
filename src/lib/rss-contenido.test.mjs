import test from 'node:test';
import assert from 'node:assert/strict';
import {
  absolutizarUrlsHtml,
  construirContenidoRss,
  envolverCdata,
  generarXmlRss,
  resolverUrlAbsoluta,
} from './rss-contenido.js';

test('resolverUrlAbsoluta convierte rutas internas y respeta URLs externas o anclajes', () => {
  const base = 'https://cuaderno.example.com/';
  assert.equal(resolverUrlAbsoluta('/img/avatar.webp', base), 'https://cuaderno.example.com/img/avatar.webp');
  assert.equal(resolverUrlAbsoluta('/galeria/album/#foto-1', base, '/blog'), 'https://cuaderno.example.com/blog/galeria/album/#foto-1');
  assert.equal(resolverUrlAbsoluta('/blog/img/a.webp', base, '/blog'), 'https://cuaderno.example.com/blog/img/a.webp');
  assert.equal(resolverUrlAbsoluta('https://otra.org/a.jpg', base), 'https://otra.org/a.jpg');
  assert.equal(resolverUrlAbsoluta('#nota-1', base), '#nota-1');
  assert.equal(resolverUrlAbsoluta('mailto:hola@example.com', base), 'mailto:hola@example.com');
});

test('absolutizarUrlsHtml reescribe src y href relativos y limpia scripts', () => {
  const html = `
    <p>Hola <a href="/articulo/otro/">mundo</a> y <a href="https://google.com">Google</a></p>
    <figure><img src="/galeria/album/foto-g.webp" alt="Foto"><figcaption><a href="/galeria/album/">Álbum</a></figcaption></figure>
    <script>alert('xss')</script>
  `;
  const res = absolutizarUrlsHtml(html, 'https://cuaderno.example.com/');
  assert.match(res, /href="https:\/\/cuaderno\.example\.com\/articulo\/otro\/"/);
  assert.match(res, /href="https:\/\/google\.com"/);
  assert.match(res, /src="https:\/\/cuaderno\.example\.com\/galeria\/album\/foto-g\.webp"/);
  assert.match(res, /href="https:\/\/cuaderno\.example\.com\/galeria\/album\/"/);
  assert.doesNotMatch(res, /<script>/i);
});

test('construirContenidoRss incluye portada y cuerpo completo en artículos normales', () => {
  const html = construirContenidoRss({
    portada: '/_astro/portada.webp',
    portadaAlt: 'Mi portada',
    titulo: 'Artículo de prueba',
    cuerpoHtml: '<h2>Subtítulo</h2><p>Párrafo completo con <img src="/img/avatar.webp" alt="Avatar" /></p>',
    baseSite: 'https://cuaderno.example.com/',
  });
  assert.match(html, /^<figure><img src="https:\/\/cuaderno\.example\.com\/_astro\/portada\.webp" alt="Mi portada" \/><\/figure>/);
  assert.match(html, /<h2>Subtítulo<\/h2>/);
  assert.match(html, /src="https:\/\/cuaderno\.example\.com\/img\/avatar\.webp"/);
});

test('construirContenidoRss incluye todas las páginas con nota y cuerpo en webcomics', () => {
  const html = construirContenidoRss({
    titulo: 'Cap 1',
    esComic: true,
    paginas: [
      { imagen: '/comic-demo/p1.svg', alt: 'Página 1', nota: 'Boceto inicial' },
      { imagen: '/comic-demo/p2.svg', alt: '', nota: '' },
    ],
    cuerpoHtml: '<p>Notas del autor debajo del cómic.</p>',
    baseSite: 'https://cuaderno.example.com/',
  });
  assert.match(html, /src="https:\/\/cuaderno\.example\.com\/comic-demo\/p1\.svg"/);
  assert.match(html, /<figcaption>Boceto inicial<\/figcaption>/);
  assert.match(html, /src="https:\/\/cuaderno\.example\.com\/comic-demo\/p2\.svg"/);
  assert.match(html, /alt="Cap 1 — Página 2"/);
  assert.match(html, /Notas del autor debajo del cómic\./);
});

test('envolverCdata escapa secuencias ]]> de forma segura', () => {
  assert.equal(envolverCdata('hola ]]&gt; ]]></script>'), '<![CDATA[hola ]]&gt; ]]]]><![CDATA[></script>]]>');
});

test('generarXmlRss envuelve description y content:encoded en CDATA con media y guid', () => {
  const xml = generarXmlRss({
    title: 'Mi Cuaderno Digital',
    description: 'Notas & ideas',
    siteUrl: 'https://cuaderno.example.com/',
    selfUrl: 'https://cuaderno.example.com/rss.xml',
    language: 'es',
    items: [
      {
        title: '30 días escribiendo',
        description: 'Resumen corto',
        pubDate: '2026-09-14T20:00:00.000Z',
        link: 'https://cuaderno.example.com/articulo/30-dias/',
        author: 'Oliver',
        categories: ['Aprendizaje'],
        imageUrl: 'https://cuaderno.example.com/img/portada.webp',
        content: '<p>Primer párrafo completo.</p><p>Segundo párrafo con ]]> texto.</p>',
      },
    ],
  });

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns:content="http:\/\/purl\.org\/rss\/1\.0\/modules\/content\/"/);
  assert.match(xml, /xmlns:media="http:\/\/search\.yahoo\.com\/mrss\/"/);
  assert.match(xml, /<title>Notas &amp; ideas<\/title>|<description>Notas &amp; ideas<\/description>/);
  assert.match(xml, /<description><!\[CDATA\[Resumen corto\]\]><\/description>/);
  assert.match(xml, /<content:encoded><!\[CDATA\[<p>Primer párrafo completo\.<\/p><p>Segundo párrafo con \]\]\]\]><!\[CDATA\[> texto\.<\/p>\]\]><\/content:encoded>/);
  assert.match(xml, /<media:content url="https:\/\/cuaderno\.example\.com\/img\/portada\.webp" medium="image" \/>/);
  assert.match(xml, /<guid isPermaLink="true">https:\/\/cuaderno\.example\.com\/articulo\/30-dias\/<\/guid>/);
  assert.match(xml, /<dc:creator>Oliver<\/dc:creator>/);
});
