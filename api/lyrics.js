/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/
import { getLyrics } from '../lib/ytmusic.js';

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan, gunakan GET' });
  }

  const rawId = Array.isArray(req.query?.videoId) ? req.query.videoId[0] : req.query?.videoId;
  const videoId = typeof rawId === 'string' ? rawId.trim() : '';
  if (!videoId) return res.status(400).json({ success: false, error: 'Masukin ?videoId=...' });
  if (!VIDEO_ID_REGEX.test(videoId)) {
    return res.status(400).json({ success: false, error: 'Format videoId tidak valid' });
  }

  try {
    const data = await getLyrics(videoId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ success: false, error: err?.message || 'Lyrics Error' });
  }
}