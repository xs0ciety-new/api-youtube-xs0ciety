/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/
const REQUEST_TIMEOUT_MS = 10000;
const LANG_REGEX = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,4})?$/;

function getSingleParam(value) {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0].trim() : '';
  return typeof value === 'string' ? value.trim() : '';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan, gunakan GET' });
  }

  const text = getSingleParam(req.query?.text);
  const source = getSingleParam(req.query?.source) || 'en';
  const target = getSingleParam(req.query?.target) || 'id';

  if (!text) return res.status(400).json({ success: false, error: 'Masukin ?text=...' });
  if (!LANG_REGEX.test(source) || !LANG_REGEX.test(target)) {
    return res.status(400).json({ success: false, error: 'Format kode bahasa tidak valid (contoh: en, id)' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // Pake MyMemory API (Gratis, tanpa API Key)
    const langpair = encodeURIComponent(`${source}|${target}`);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langpair}`;
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`Translation HTTP Error: ${response.status}`);
    }

    const data = await response.json();
    const translatedText = data?.responseData?.translatedText;

    if (Number(data?.responseStatus) === 200 && typeof translatedText === 'string') {
      return res.status(200).json({
        success: true,
        translatedText
      });
    }

    throw new Error(data?.responseDetails || 'Translation failed');
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    const message = err?.name === 'AbortError'
      ? `Timeout terjemahan setelah ${REQUEST_TIMEOUT_MS}ms`
      : (err?.message || 'Translation failed');
    return res.status(502).json({ success: false, error: message });
  } finally {
    clearTimeout(timer);
  }
}