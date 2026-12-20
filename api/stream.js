/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/
import { SociolodClient } from 'sociolod';

const client = new SociolodClient();
const STREAM_TIMEOUT_MS = 15000;
const MAX_RETRIES = 1;
const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function getSingleQueryParam(value) {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0].trim() : '';
  return typeof value === 'string' ? value.trim() : '';
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout mengambil stream setelah ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function parseExpiresAtMs(audioUrl) {
  const fallback = Date.now() + (60 * 60 * 1000);
  try {
    const urlObj = new URL(audioUrl);
    const expParam = urlObj.searchParams.get('exp') || urlObj.searchParams.get('expire');
    if (!expParam) return fallback;

    const parsed = Number(expParam);
    if (!Number.isFinite(parsed) || parsed <= 0) return fallback;

    // Unix timestamp dalam detik (10 digit) -> konversi ke milidetik (13 digit)
    const expMs = parsed < 1e12 ? parsed * 1000 : parsed;
    return expMs > Date.now() ? expMs : fallback;
  } catch {
    return fallback;
  }
}

async function resolveAudioUrl(youtubeUrl) {
  let lastError;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await withTimeout(
        client.youtube.download.url(youtubeUrl, { format: 'mp3' }),
        STREAM_TIMEOUT_MS
      );

      const audioUrl = typeof result === 'string' ? result : result?.url;
      if (typeof audioUrl !== 'string' || !/^https?:\/\//i.test(audioUrl)) {
        throw new Error('Upstream tidak mengembalikan URL audio yang valid');
      }
      return audioUrl;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }
  throw lastError || new Error('Gagal mengambil URL audio');
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan, gunakan GET' });
  }

  const videoId = getSingleQueryParam(req.query?.videoId);
  if (!videoId) {
    return res.status(400).json({ success: false, error: 'Masukin ?videoId=...' });
  }
  if (!VIDEO_ID_REGEX.test(videoId)) {
    return res.status(400).json({ success: false, error: 'Format videoId tidak valid (harus 11 karakter YouTube ID)' });
  }

  try {
    const youtubeUrl = `https://youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    const url = await resolveAudioUrl(youtubeUrl);
    const expiresAt = parseExpiresAtMs(url);

    return res.status(200).json({
      success: true,
      data: {
        videoId,
        audioUrl: url,
        format: 'mp3',
        expiresAt,
        source: 'LiteType API'
      }
    });
  } catch (err) {
    return res.status(502).json({ success: false, error: err?.message || 'Stream Error' });
  }
}