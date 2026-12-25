// Tayo Pa Rin daily counter. Used only when built with: python build.py --count
// build.py copies this file to dist/_worker.js, and dist/_routes.json sends only /api/count here.
// Every other file is served as before, without this code running.
// It keeps one number per day and word. It never keeps an IP address, a cookie, a browser name or any part of a letter.
const WORDS = new Set(['maker', 'made', 'read']);
const nothing = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/count') return env.ASSETS.fetch(request);
    // No database bound (the D1 binding COUNTS): count nothing.
    if (request.method !== 'POST' || !env.COUNTS) return nothing();
    // Only the site's own pages count. Old browsers do not send this header, so it may be missing.
    const site = request.headers.get('Sec-Fetch-Site');
    if (site && site !== 'same-origin') return nothing();
    if (Number(request.headers.get('Content-Length')) > 16) return nothing();
    const word = (await request.text()).trim();
    if (!WORDS.has(word)) return nothing();
    const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); // the date in Manila
    try {
      await env.COUNTS.prepare(
        'INSERT INTO daily (day, word, n) VALUES (?1, ?2, 1) ON CONFLICT (day, word) DO UPDATE SET n = n + 1'
      ).bind(day, word).run();
    } catch (e) {
      // Missing table or the free daily limit reached: lose this one count, never break the page.
    }
    return nothing();
  },
};
