import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAnimeId,
  cleanDisplayTitle,
  scoreTitleMatch,
  extractSeasonEpisode,
  buildDirectEpisodeUrl,
  formatServerLabel,
  findPreferredServerIndex,
  getDownloadServerStyle,
  parseDesiDubSearchHtml,
  resolveDesiDubEpisodeWatchUrl,
  resolveDesiDubWatchSidebarEpisode,
  parseDesiDubWatchEmbeds,
  detectStreamFormat,
  isDirectStreamUrl,
  getStreamFormatBadge,
} from './mirrorbox-utils.ts';

test('parseAnimeId resolves AniList and MyAnimeList formats accurately', () => {
  assert.deepEqual(parseAnimeId('al-131573'), {source: 'anilist', id: 131573});
  assert.deepEqual(parseAnimeId('anilist:16498'), {
    source: 'anilist',
    id: 16498,
  });
  assert.deepEqual(parseAnimeId('https://anilist.co/anime/21459/My-Hero'), {
    source: 'anilist',
    id: 21459,
  });
  assert.deepEqual(parseAnimeId('mal-38000'), {source: 'mal', id: 38000});
  assert.deepEqual(parseAnimeId('myanimelist:48583'), {
    source: 'mal',
    id: 48583,
  });
  assert.equal(parseAnimeId('1311031'), null);
  assert.equal(parseAnimeId('tt32820897'), null);
});

test('cleanDisplayTitle removes episode suffixes and audio tags', () => {
  assert.equal(
    cleanDisplayTitle('Solo Leveling 1x12 (Multi Audio) [Hindi Dub]'),
    'Solo Leveling'
  );
  assert.equal(
    cleanDisplayTitle('Demon Slayer Season 4 Episode 1 (Sub)'),
    'Demon Slayer'
  );
});

test('scoreTitleMatch scores exact, prefix, and token matches properly', () => {
  assert.equal(
    scoreTitleMatch('Solo Leveling', ['Solo Leveling', 'Ore dake Level Up']),
    100
  );
  assert.ok(
    scoreTitleMatch('Demon Slayer: Kimetsu no Yaiba Infinity Castle', [
      'Demon Slayer: Kimetsu no Yaiba',
    ]) >= 85
  );
  assert.equal(scoreTitleMatch('Unrelated Show', ['Solo Leveling']), 0);
});

test('extractSeasonEpisode parses season/episode tags and link suffixes', () => {
  assert.deepEqual(
    extractSeasonEpisode({
      link: 'https://animesalt.cx/episode/solo-leveling-2x5/',
    }),
    {season: 2, episode: 5}
  );
  assert.deepEqual(
    extractSeasonEpisode({season_tag: 'S3', episode_tag: 'EP 10'}),
    {season: 3, episode: 10}
  );
});

test('buildDirectEpisodeUrl constructs direct episode URLs from series URLs', () => {
  assert.equal(
    buildDirectEpisodeUrl('https://animesalt.cx/series/solo-leveling/', 1, 4),
    'https://animesalt.cx/episode/solo-leveling-1x4/'
  );
  assert.equal(
    buildDirectEpisodeUrl('https://animesalt.cx/movies/demon-slayer/', 1, 1),
    null
  );
});

test('formatServerLabel appends language only when not already included', () => {
  assert.equal(
    formatServerLabel({server: 'HD-1', language: 'Multi'}, 0),
    'HD-1 (Multi)'
  );
  assert.equal(
    formatServerLabel({server: 'VidStream (Sub)', language: 'Sub'}, 1),
    'VidStream (Sub)'
  );
});

test('findPreferredServerIndex finds exact or partial matching server', () => {
  const streams = [
    {server: 'Beta Server'},
    {server: 'Filemoon (Multi)'},
    {server: 'StreamWish'},
  ];
  assert.equal(findPreferredServerIndex(streams, 'Filemoon'), 1);
  assert.equal(findPreferredServerIndex(streams, 'streamwish'), 2);
  assert.equal(findPreferredServerIndex(streams, 'Unknown'), 0);
});

test('getDownloadServerStyle maps server names to expected color themes and icons', () => {
  const filemoon = getDownloadServerStyle('Filemoon 1080p', 0);
  assert.equal(filemoon.iconType, 'play');
  assert.ok(filemoon.bg.includes('#06b6d4'));

  const mega = getDownloadServerStyle('Mega Drive', 1);
  assert.equal(mega.iconType, 'file');
  assert.ok(mega.bg.includes('#10b981'));
});

test('parseDesiDubSearchHtml extracts anime links, English/Romaji titles, and types', () => {
  const sampleHtml = `
    <a href="https://www.desidubanime.me/anime/solo-leveling-season-1/" class="w-full">
      <img src='https://cdn.myanimelist.net/images/anime/1801/142390l.jpg' alt='Ore dake Level Up na Ken' />
      <h3>
        <span class="group-data-[language=jp]/body:hidden">Solo Leveling</span>
        <span class="group-data-[language=en]/body:hidden">Ore dake Level Up na Ken</span>
      </h3>
      <span class="uppercase">TV</span>
    </a>
    <a href="https://www.desidubanime.me/anime/kim-no-yai-mov-mug-jou/" class="w-full">
      <img src='https://cdn.myanimelist.net/images/anime/1900/150000l.jpg' alt='Kimetsu no Yaiba Movie' />
      <h3>
        <span class="group-data-[language=jp]/body:hidden">Demon Slayer: Kimetsu no Yaiba - The Movie: Infinity Castle</span>
      </h3>
      <span class="uppercase">MOVIE</span>
    </a>
  `;
  const parsed = parseDesiDubSearchHtml(sampleHtml);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].title, 'Solo Leveling');
  assert.equal(parsed[0].altTitle, 'Ore dake Level Up na Ken');
  assert.equal(parsed[0].type, 'series');
  assert.equal(parsed[0].source, 'DesiDubAnime');
  assert.equal(parsed[1].type, 'movie');
});

test('resolveDesiDubEpisodeWatchUrl finds exact episode or infers episode pattern', () => {
  const sampleAnimeHtml = `
    <a href="https://www.desidubanime.me/watch/ore-dake-level-up-na-ken-episode-12/">Ep 12</a>
    <a href="https://www.desidubanime.me/watch/ore-dake-level-up-na-ken-episode-11/">Ep 11</a>
  `;
  assert.equal(
    resolveDesiDubEpisodeWatchUrl(sampleAnimeHtml, 11),
    'https://www.desidubanime.me/watch/ore-dake-level-up-na-ken-episode-11/'
  );
  assert.equal(
    resolveDesiDubEpisodeWatchUrl(sampleAnimeHtml, 1),
    'https://www.desidubanime.me/watch/ore-dake-level-up-na-ken-episode-1/'
  );
});

test('resolveDesiDubWatchSidebarEpisode maps relative season episode to cumulative episode URL', () => {
  const sampleWatchHtml = `
    <a href="https://www.desidubanime.me/watch/re-zero-4th-season-episode-67/" data-episode-search-query="1">Ep 67</a>
    <a href="https://www.desidubanime.me/watch/re-zero-4th-season-episode-68/" data-episode-search-query="2">Ep 68</a>
  `;
  assert.equal(
    resolveDesiDubWatchSidebarEpisode(sampleWatchHtml, 1),
    'https://www.desidubanime.me/watch/re-zero-4th-season-episode-67/'
  );
  assert.equal(
    resolveDesiDubWatchSidebarEpisode(sampleWatchHtml, 68),
    'https://www.desidubanime.me/watch/re-zero-4th-season-episode-68/'
  );
});

test('parseDesiDubWatchEmbeds decodes Base64 server names and iframe/direct URLs', () => {
  const watchHtml = `
    <span data-embed-id="TWlycm9yZHVi:aHR0cHM6Ly9maWxlc2ZvcmV2ZXIubGluay9lbWJlZC93MGYzMmF5">Mirror</span>
    <span data-embed-id="Vk1vbHlkdWI=:PGlmcmFtZSBzcmM9Jy8vdmlkbW9seS5uZXQvZW1iZWQtbHJlNmZoZWNiejh3Lmh0bWwnPjwvaWZyYW1lPg==">VMoly</span>
  `;
  const {streams, downloads} = parseDesiDubWatchEmbeds(watchHtml);
  assert.equal(streams.length, 2);
  assert.equal(streams[0].server, 'Mirror');
  assert.equal(streams[0].language, 'Dub');
  assert.equal(streams[0].link, 'https://filesforever.link/embed/w0f32ay');
  assert.equal(streams[0].source, 'DesiDubAnime');
  assert.equal(streams[1].server, 'VMoly');
  assert.equal(
    streams[1].link,
    'https://vidmoly.net/embed-lre6fhecbz8w.html'
  );
  assert.equal(downloads.length, 2);
});

test('detectStreamFormat identifies HLS, DASH, MP4, MKV, WebM, and embed URLs', () => {
  assert.equal(
    detectStreamFormat('https://cdn.example.com/hls/master.m3u8?token=abc'),
    'hls'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/stream/manifest.mpd'),
    'dash'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/files/movie_1080p.mp4'),
    'mp4'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/files/movie.mkv'),
    'mkv'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/files/clip.webm'),
    'webm'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/video?format=m3u8'),
    'hls'
  );
  assert.equal(
    detectStreamFormat(
      'https://icy-feather-221c.jakcminasi.workers.dev/?id=abc&name=%5BToonhub4u%5D+Suzume+2022+1080p.mkv'
    ),
    'mkv'
  );
  assert.equal(
    detectStreamFormat('/api/hls-master/inline?d=I0VYVE0zVQ&format=hls'),
    'hls'
  );
  assert.equal(
    detectStreamFormat('https://cdn.example.com/video/123', 'application/dash+xml'),
    'dash'
  );
  assert.equal(
    detectStreamFormat('https://ravok.buzz/e/abc123'),
    'embed'
  );
});

test('isDirectStreamUrl and getStreamFormatBadge distinguish direct streams from embeds', () => {
  assert.equal(
    isDirectStreamUrl('https://cdn.example.com/master.m3u8'),
    true
  );
  assert.equal(isDirectStreamUrl('https://ravok.buzz/e/xyz'), false);

  assert.deepEqual(
    getStreamFormatBadge('https://cdn.example.com/master.m3u8'),
    {format: 'hls', label: 'M3U8', isDirect: true}
  );
  assert.deepEqual(
    getStreamFormatBadge('https://cdn.example.com/manifest.mpd'),
    {format: 'dash', label: 'DASH', isDirect: true}
  );
  assert.deepEqual(getStreamFormatBadge('https://ravok.buzz/e/xyz'), {
    format: 'embed',
    label: 'EMBED',
    isDirect: false,
  });
});

test('findPreferredServerIndex prioritizes direct stream URLs when no saved match exists', () => {
  const mixed = [
    {server: 'Embed 1', link: 'https://ravok.buzz/e/111'},
    {server: 'Direct HLS', link: 'https://cdn.example.com/stream.m3u8'},
    {server: 'Embed 2', link: 'https://filesforever.link/embed/222'},
  ];
  assert.equal(findPreferredServerIndex(mixed, null), 1);
  assert.equal(findPreferredServerIndex(mixed, 'NonExistent'), 1);
  assert.equal(findPreferredServerIndex(mixed, 'Embed 2'), 2);
});


