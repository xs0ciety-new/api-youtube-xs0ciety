/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/
import { getHomeFeed } from '../lib/ytmusic.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan, gunakan GET' });
  }

  try {
    const data = await getHomeFeed();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ success: false, error: err?.message || 'Home Feed Error' });
  }
}