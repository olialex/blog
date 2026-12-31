import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarBusqueda,
  filtrarYOrdenarArticulos,
  serializarConsultaArticulos,
} from './articulos-consulta.js';

const MUESTRA = [
  { id: '1', categoria: 'ideas', etiquetas: ['escritura', 'hábitos'], fechaMs: 1000, minutos: 5, texto: 'Por que empece un blog ideas escritura habitos' },
  { id: '2', categoria: 'proyectos', etiquetas: ['web'], fechaMs: 3000, minutos: 2, texto: 'Mi primer proyecto web proyectos web' },
  { id: '3', categoria: 'ideas', etiquetas: ['notas'], fechaMs: 2000, minutos: 9, texto: 'Como tomo notas ideas notas' },
];

test('normalizarBusqueda quita tildes y mayúsculas', () => {
  assert.equal(normalizarBusqueda('  Hábitos y DISEÑO  '), 'habitos y diseno');
});

test('filtrarYOrdenarArticulos filtra por tema, etiqueta, texto y ordena correctamente', () => {
  const recientes = filtrarYOrdenarArticulos(MUESTRA, {});
  assert.deepEqual(recientes.map((x) => x.id), ['2', '3', '1']);

  const antiguos = filtrarYOrdenarArticulos(MUESTRA, { orden: 'antiguos' });
  assert.deepEqual(antiguos.map((x) => x.id), ['1', '3', '2']);

  const corta = filtrarYOrdenarArticulos(MUESTRA, { orden: 'corta' });
  assert.deepEqual(corta.map((x) => x.id), ['2', '1', '3']);

  const soloIdeas = filtrarYOrdenarArticulos(MUESTRA, { tema: 'ideas', q: 'notas' });
  assert.deepEqual(soloIdeas.map((x) => x.id), ['3']);

  const porEtiqueta = filtrarYOrdenarArticulos(MUESTRA, { etiqueta: 'habitos' });
  assert.deepEqual(porEtiqueta.map((x) => x.id), ['1']);
});

test('serializarConsultaArticulos omite orden por defecto y conserva filtros activos', () => {
  assert.equal(serializarConsultaArticulos({}), '');
  assert.equal(
    serializarConsultaArticulos({ q: 'dibujo', tema: 'ideas', orden: 'antiguos' }),
    '?q=dibujo&tema=ideas&orden=antiguos',
  );
  assert.equal(serializarConsultaArticulos({ orden: 'recientes' }), '');
});
