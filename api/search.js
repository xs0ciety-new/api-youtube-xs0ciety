/*
Scrape by xs0ciety505/xs0cietyHUB
t.me/xs0cietyHUB
wa.me/9779845668812
*/
import { searchMusic } from '../lib/ytmusic.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan, gunakan GET' });
  }

  const rawQ = Array.isArray(req.query?.q) ? req.query.q[0] : req.query?.q;
  const q = typeof rawQ === 'string' ? rawQ.trim() : '';
  if (!q) return res.status(400).json({ success: false, error: 'Masukin ?q=lagu' });

  try {
    const data = await searchMusic(q);
    return res.status(200).json({ success: true, count: data.length, data });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ success: false, error: err?.message || 'Search Error' });
  }
}