// Test only: turns a list of YouTube video IDs into YouTube's temporary playlist link
// (watch?v=...&list=TL...) by following the watch_videos redirect, so the result can be
// opened in YMusic.
export default async function handler(req, res) {
  const raw = String(req.query.ids || '');
  const ids = raw.split(',').map(s => s.trim()).filter(s => /^[A-Za-z0-9_-]{11}$/.test(s)).slice(0, 50);
  if (ids.length === 0) {
    return res.status(400).json({ error: 'Pass ids=VIDEOID,VIDEOID,...' });
  }

  const source = `https://www.youtube.com/watch_videos?video_ids=${ids.join(',')}`;
  try {
    const r = await fetch(source, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
        'Accept-Language': 'en-GB,en;q=0.9',
        // Skip the EU/UK cookie-consent interstitial.
        'Cookie': 'CONSENT=YES+cb; SOCS=CAI',
      },
    });
    const location = r.headers.get('location') || '';
    const target = location ? new URL(location, 'https://www.youtube.com') : null;
    const list = target ? target.searchParams.get('list') : null;
    const first = target ? target.searchParams.get('v') : null;

    return res.status(200).json({
      ok: Boolean(list),
      status: r.status,
      source,
      redirect: target ? target.toString() : null,
      list,
      firstVideo: first,
      ymusicLink: list ? `ymusic://app/watch?v=${first || ids[0]}&list=${list}` : null,
    });
  } catch (e) {
    return res.status(502).json({ ok: false, error: String(e && e.message || e), source });
  }
}
