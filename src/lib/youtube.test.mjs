import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combinarPlaylistsCanal,
  combinarVideosCanal,
  extraerCanalId,
  extraerCategoriasVideos,
  extraerPlaylistId,
  extraerVideosDesdeYtInitialData,
  extraerYoutubeId,
  obtenerVideosFeedYoutube,
  parsearFeedYoutubeXml,
  resolverCanalIdDesdeUrl,
  urlEmbedYoutube,
  urlMiniaturaYoutube,
} from './youtube.js';

test('extraerYoutubeId reconoce todos los formatos de URL de YouTube e IDs directos', () => {
  assert.equal(extraerYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extraerYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ');
  assert.equal(extraerYoutubeId('https://www.youtube.com/shorts/abcdefghijk?feature=share'), 'abcdefghijk');
  assert.equal(extraerYoutubeId('https://www.youtube.com/embed/1234567890A'), '1234567890A');
  assert.equal(extraerYoutubeId('https://www.youtube.com/live/Z1Y2X3W4V5U?si=abc'), 'Z1Y2X3W4V5U');
  assert.equal(extraerYoutubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extraerYoutubeId('https://example.com/video'), null);
  assert.equal(extraerYoutubeId('corto'), null);
  assert.equal(extraerYoutubeId(''), null);
});

test('extraerCanalId detecta IDs UC... directos y URLs /channel/UC...', () => {
  const id = 'UC_x5XG1OV2P6uZZ5FSM9Ttw';
  assert.equal(extraerCanalId(id), id);
  assert.equal(extraerCanalId(`https://www.youtube.com/channel/${id}/videos`), id);
  assert.equal(extraerCanalId('https://www.youtube.com/@oliver'), '');
  assert.equal(extraerCanalId(''), '');
});

test('urlMiniaturaYoutube y urlEmbedYoutube generan URLs seguras youtube-nocookie', () => {
  assert.equal(urlMiniaturaYoutube('dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  assert.equal(
    urlEmbedYoutube('dQw4w9WgXcQ', true),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&autoplay=1',
  );
  assert.equal(urlEmbedYoutube('invalido'), '');
});

test('parsearFeedYoutubeXml extrae entradas válidas del feed Atom de YouTube', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
    <title>Canal de Oliver</title>
    <entry>
      <yt:videoId>AbCdEf12345</yt:videoId>
      <title>Cómo dibujo &amp; entinto páginas</title>
      <link rel="alternate" href="https://www.youtube.com/watch?v=AbCdEf12345"/>
      <published>2026-11-10T15:00:00+00:00</published>
      <media:group>
        <media:thumbnail url="https://i4.ytimg.com/vi/AbCdEf12345/hqdefault.jpg"/>
        <media:description>Proceso paso a paso en el cuaderno.</media:description>
        <media:community>
          <media:statistics views="1280"/>
        </media:community>
      </media:group>
    </entry>
  </feed>`;

  const res = parsearFeedYoutubeXml(xml);
  assert.equal(res.length, 1);
  assert.deepEqual(res[0], {
    id: 'AbCdEf12345',
    titulo: 'Cómo dibujo & entinto páginas',
    url: 'https://www.youtube.com/watch?v=AbCdEf12345',
    fecha: '2026-11-10',
    duracion: '',
    categoria: '',
    descripcion: 'Proceso paso a paso en el cuaderno.',
    miniatura: 'https://i4.ytimg.com/vi/AbCdEf12345/hqdefault.jpg',
    vistas: 1280,
    destacado: false,
    origen: 'youtube-rss',
    esShort: false,
  });
});

test('obtenerVideosFeedYoutube tolera errores de red u offline sin romper el build', async () => {
  const vacioSinId = await obtenerVideosFeedYoutube('', async () => {
    throw new Error('no debe llamarse');
  });
  assert.deepEqual(vacioSinId, []);

  const vacioError = await obtenerVideosFeedYoutube('UC_x5XG1OV2P6uZZ5FSM9Ttw', async () => {
    throw new Error('sin internet');
  });
  assert.deepEqual(vacioError, []);
});

test('resolverCanalIdDesdeUrl resuelve handles @usuario a UC... y tolera errores', async () => {
  const resuelto = await resolverCanalIdDesdeUrl('https://www.youtube.com/@oliverart', async () => ({
    ok: true,
    text: async () => '<meta itemprop="channelId" content="UC_x5XG1OV2P6uZZ5FSM9Ttw">',
  }));
  assert.equal(resuelto, 'UC_x5XG1OV2P6uZZ5FSM9Ttw');

  const fallo = await resolverCanalIdDesdeUrl('https://www.youtube.com/@oliverart', async () => {
    throw new Error('offline');
  });
  assert.equal(fallo, '');
});

test('combinarVideosCanal deduplica, aplica overrides manuales y ordena por fecha descendente', () => {
  const feed = [
    {
      id: 'AbCdEf12345',
      titulo: 'Título original YT',
      fecha: '2026-10-01',
      descripcion: 'Desc YT',
      vistas: 500,
    },
    {
      id: 'ZyXwVu98765',
      titulo: 'Devlog 2',
      fecha: '2026-11-02',
      descripcion: 'Desc 2',
    },
  ];
  const manuales = [
    {
      url: 'https://youtu.be/AbCdEf12345',
      titulo: 'Título editado en el blog',
      categoria: 'Dibujo',
      duracion: '12:40',
      destacado: true,
    },
    {
      url: 'https://youtube.com/watch?v=Manual12345',
      titulo: 'Video extra manual',
      fecha: '2026-11-15',
      categoria: 'Devlog',
    },
    {
      url: 'https://no-es-youtube.com',
      titulo: 'Inválido que se ignora',
    },
  ];

  const combinados = combinarVideosCanal({ manuales, feed, canalTitulo: 'Mi Canal' });
  assert.equal(combinados.length, 3);
  assert.equal(combinados[0].id, 'Manual12345');
  assert.equal(combinados[1].id, 'ZyXwVu98765');
  assert.equal(combinados[2].id, 'AbCdEf12345');
  assert.equal(combinados[2].titulo, 'Título editado en el blog');
  assert.equal(combinados[2].categoria, 'Dibujo');
  assert.equal(combinados[2].duracion, '12:40');
  assert.equal(combinados[2].vistas, 500);
  assert.equal(combinados[2].origen, 'combinado');

  const cats = extraerCategoriasVideos(combinados);
  assert.deepEqual(cats, [
    { nombre: 'Devlog', total: 1 },
    { nombre: 'Dibujo', total: 1 },
  ]);
});

test('extraerPlaylistId detecta IDs y URLs de playlists de YouTube', () => {
  assert.equal(extraerPlaylistId('PL1234567890abcdef'), 'PL1234567890abcdef');
  assert.equal(extraerPlaylistId('UU_x5XG1OV2P6uZZ5FSM9Ttw'), 'UU_x5XG1OV2P6uZZ5FSM9Ttw');
  assert.equal(
    extraerPlaylistId('https://www.youtube.com/playlist?list=PLabcdef1234567890&si=xyz'),
    'PLabcdef1234567890',
  );
  assert.equal(
    extraerPlaylistId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLwatch1234567890'),
    'PLwatch1234567890',
  );
  assert.equal(extraerPlaylistId('https://example.com/list'), '');
});

test('extraerVideosDesdeYtInitialData parsea más de 15 videos con duración y vistas', () => {
  const items = Array.from({ length: 22 }, (_, i) => ({
    videoRenderer: {
      videoId: `Vid${String(i).padStart(8, '0')}`,
      title: { runs: [{ text: `Episodio ${i + 1}` }] },
      lengthText: { simpleText: `${i + 1}:30` },
      viewCountText: { simpleText: `${(i + 1) * 100} vistas` },
    },
  }));
  const html = `<script>var ytInitialData = ${JSON.stringify({
    metadata: { playlistMetadataRenderer: { title: 'Serie Completa' } },
    contents: items,
  })};</script>`;
  const res = extraerVideosDesdeYtInitialData(html);
  assert.equal(res.titulo, 'Serie Completa');
  assert.equal(res.videos.length, 22);
  assert.equal(res.videos[0].id, 'Vid00000000');
  assert.equal(res.videos[0].duracion, '1:30');
  assert.equal(res.videos[0].vistas, 100);
  assert.equal(res.videos[21].id, 'Vid00000021');
});

test('combinarPlaylistsCanal soporta playlists de YouTube y curadas desde el panel', () => {
  const todosVideos = [
    { id: 'AbCdEf12345', titulo: 'Uno', miniatura: 'https://i.ytimg.com/vi/AbCdEf12345/hqdefault.jpg' },
    { id: 'ZyXwVu98765', titulo: 'Dos', miniatura: 'https://i.ytimg.com/vi/ZyXwVu98765/hqdefault.jpg' },
  ];
  const feedPorPlaylist = new Map([
    [
      'PLdemo1234567890',
      {
        titulo: 'Playlist Remota',
        videos: [
          { id: 'ZyXwVu98765', titulo: 'Dos' },
          { id: 'Remoto12345', titulo: 'Tres remoto', miniatura: 'https://i.ytimg.com/vi/Remoto12345/hqdefault.jpg' },
        ],
      },
    ],
  ]);
  const { playlists, videosExtra } = combinarPlaylistsCanal({
    playlistsConfig: [
      { titulo: 'Favoritos', descripcion: 'Mis mejores', videos: ['AbCdEf12345', 'https://youtu.be/ZyXwVu98765'] },
      { titulo: '', url: 'https://www.youtube.com/playlist?list=PLdemo1234567890' },
    ],
    feedPorPlaylist,
    todosVideos,
  });

  assert.equal(playlists.length, 2);
  assert.equal(playlists[0].origen, 'curada');
  assert.deepEqual(playlists[0].videoIds, ['AbCdEf12345', 'ZyXwVu98765']);
  assert.equal(playlists[1].origen, 'youtube');
  assert.equal(playlists[1].titulo, 'Playlist Remota');
  assert.deepEqual(playlists[1].videoIds, ['ZyXwVu98765', 'Remoto12345']);
  assert.equal(videosExtra.length, 3);
});
