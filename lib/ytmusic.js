/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/

const API_URL = "https://music.youtube.com/youtubei/v1";
const CLIENT_NAME = "WEB_REMIX";
const CLIENT_VERSION = "1.20261117.06.00";
const REQUEST_TIMEOUT_MS = 10000;

const BASE_HEADERS = {
  'content-type': 'application/json',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'x-youtube-client-name': '67',
  'x-youtube-client-version': CLIENT_VERSION
};

let globalVisitorData = null;

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Request timeout setelah ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Helper untuk dapet VisitorData (dengan opsi forceRefresh jika expired/ditolak)
async function getVisitorData(forceRefresh = false) {
  if (globalVisitorData && !forceRefresh) return globalVisitorData;
  try {
    const res = await fetchWithTimeout(`${API_URL}/browse?prettyPrint=false`, {
      method: 'POST',
      headers: BASE_HEADERS,
      body: JSON.stringify({
        context: {
          client: {
            clientName: CLIENT_NAME,
            clientVersion: CLIENT_VERSION,
            gl: "ID",
            hl: "id"
          }
        },
        browseId: "FEmusic_home"
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    const visitorData = data?.responseContext?.visitorData || null;
    if (visitorData) globalVisitorData = visitorData;
    return visitorData;
  } catch {
    return null;
  }
}

// Helper request YouTube Music dengan timeout + refresh visitorData otomatis pada 400/403
async function ytRequest(endpoint, bodyExtra, label) {
  let visitorData = await getVisitorData(false);

  for (let attempt = 0; attempt < 2; attempt++) {
    const client = {
      hl: "id",
      gl: "ID",
      clientName: CLIENT_NAME,
      clientVersion: CLIENT_VERSION
    };
    if (visitorData) client.visitorData = visitorData;

    const res = await fetchWithTimeout(`${API_URL}/${endpoint}?prettyPrint=false`, {
      method: 'POST',
      headers: BASE_HEADERS,
      body: JSON.stringify({
        context: { client },
        ...bodyExtra
      })
    });

    if (res.ok) {
      return await res.json();
    }

    // Jika visitorData lama ditolak (400/403), coba refresh sekali
    if (attempt === 0 && (res.status === 400 || res.status === 403)) {
      globalVisitorData = null;
      visitorData = await getVisitorData(true);
      continue;
    }

    throw new Error(`${label} Error: ${res.status}`);
  }

  throw new Error(`${label} Error: gagal setelah retry`);
}

// Parser JSON YouTube yang lebih cepat dan aman (tanpa risiko stack overflow / prototype key)
function findKey(root, target) {
  const result = [];
  const stack = [root];
  const visited = new WeakSet();

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (visited.has(node)) continue;
    visited.add(node);

    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        if (node[i] && typeof node[i] === 'object') stack.push(node[i]);
      }
      continue;
    }

    if (Object.prototype.hasOwnProperty.call(node, target) && node[target] !== undefined) {
      result.push(node[target]);
    }

    const keys = Object.keys(node);
    for (let i = keys.length - 1; i >= 0; i--) {
      const val = node[keys[i]];
      if (val && typeof val === 'object') stack.push(val);
    }
  }

  return result;
}

// ==========================================
// 1. SEARCH MUSIC
// ==========================================
export async function searchMusic(query) {
  const cleanQuery = typeof query === 'string' ? query.trim() : '';
  if (!cleanQuery) throw new Error('Query pencarian kosong');

  const data = await ytRequest('search', { query: cleanQuery }, 'Search');
  const renderers = findKey(data, 'musicResponsiveListItemRenderer');

  const results = [];
  for (const r of renderers) {
    try {
      const videoId =
        r.playlistItemData?.videoId ||
        r.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
      const title =
        r.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text ||
        "Unknown";
      if (videoId) {
        results.push({ videoId, title });
        if (results.length >= 10) break;
      }
    } catch {
      continue;
    }
  }
  return results;
}

// ==========================================
// 2. HOME FEED
// ==========================================
export async function getHomeFeed() {
  const data = await ytRequest('browse', { browseId: "FEmusic_home" }, 'Home Feed');

  const sections = [];
  const carousels = findKey(data, 'musicCarouselShelfRenderer');

  for (const carousel of carousels) {
    const title = carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.[0]?.text || "Rekomendasi";
    const items = [];
    const renderers = findKey(carousel, 'musicTwoRowItemRenderer');

    for (const r of renderers) {
      const videoId = r.navigationEndpoint?.watchEndpoint?.videoId;
      const browseId = r.navigationEndpoint?.browseEndpoint?.browseId;
      const itemTitle = r.title?.runs?.[0]?.text || "Unknown";
      const thumbnail = r.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)?.[0]?.url;

      if (videoId) items.push({ type: 'song', videoId, title: itemTitle, thumbnail });
      else if (browseId) items.push({ type: 'playlist', browseId, title: itemTitle, thumbnail });
    }
    if (items.length > 0) sections.push({ title, items });
  }
  return { sections };
}

// ==========================================
// 3. GET LYRICS
// ==========================================
export async function getLyrics(videoId) {
  const cleanId = typeof videoId === 'string' ? videoId.trim() : '';
  if (!cleanId) throw new Error('videoId kosong');

  const data = await ytRequest('next', { videoId: cleanId }, 'Lyrics');

  // Cari browseId lirik (biasanya berawalan MPLYt)
  const allBrowseIds = findKey(data, 'browseId');
  const lyricsBrowseId = allBrowseIds.find((id) => typeof id === 'string' && id.startsWith('MPLYt'));

  if (!lyricsBrowseId) {
    return { available: false, message: "Lirik tidak tersedia untuk lagu ini." };
  }

  const lyricsData = await ytRequest('browse', { browseId: lyricsBrowseId }, 'Lyrics Browse');

  // Ekstrak teks lirik dari description yang benar-benar memiliki runs
  const descriptions = findKey(lyricsData, 'description');
  const descWithRuns = descriptions.find((d) => Array.isArray(d?.runs) && d.runs.length > 0);
  const rawLyricsCandidates = findKey(lyricsData, 'lyrics');
  const stringLyrics = rawLyricsCandidates.find((l) => typeof l === 'string' && l.trim().length > 0);

  const lyricsText = descWithRuns
    ? descWithRuns.runs.map((r) => r?.text || '').join('').trim()
    : (stringLyrics ? stringLyrics.trim() : null);

  if (!lyricsText) {
    return { available: false, message: "Gagal mengekstrak teks lirik." };
  }

  return { available: true, lyrics: lyricsText };
}