// Builds the portfolio PDF from the built site: cover, every case study, then experience and contact.
// Run after a build:  npm run build && npm run pdf
// Writes public/Tosin_Lasisi_Portfolio.pdf (so the next build serves it) and a copy in dist/.
// Needs Playwright's Chromium, `pdfunite` (poppler-utils) to join the pages, and Python with
// pikepdf + Pillow (pip install pikepdf pillow) for scripts/shrink-pdf.py, which keeps the file small enough to email.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const serve = require('./serve.cjs');
const sharp = require('sharp'); // comes with Astro

const LIVE = 'https://tosin-design-portfolio.vercel.app';
const NAME = 'Tosin_Lasisi_Portfolio.pdf';
const PAGE = { width: '1200px', height: '1697px' }; // A4 proportions at a desktop layout width

(async () => {
  const root = path.join(__dirname, '..');
  if (!fs.existsSync(path.join(root, 'dist', 'print', 'cover', 'index.html'))) throw new Error('Build the site first: npm run build');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-pdf-'));
  const s = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1577 }, reducedMotion: 'reduce', colorScheme: 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('introSeen', '1'); localStorage.setItem('theme', 'light'); } catch {} });
  // Chromium stores WebP/PNG images uncompressed in a PDF, so opaque ones are sent to it as JPEG
  // (capped at 1300px wide). Images with transparency stay lossless but are capped at 1200px.
  await ctx.route(/\.(webp|png|avif)(\?|$)/, async route => {
    const res = await route.fetch();
    const buf = await res.body();
    try {
      const img = sharp(buf);
      const meta = await img.metadata();
      if (meta.hasAlpha && !(await img.stats()).isOpaque) {
        const png = await sharp(buf).resize({ width: 1200, withoutEnlargement: true }).png({ compressionLevel: 9, palette: false }).toBuffer();
        return route.fulfill({ response: res, body: png, headers: { ...res.headers(), 'content-type': 'image/png' } });
      }
      const jpg = await img.resize({ width: 1300, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 76, mozjpeg: true }).toBuffer();
      return route.fulfill({ response: res, body: jpg, headers: { ...res.headers(), 'content-type': 'image/jpeg' } });
    } catch { return route.fulfill({ response: res, body: buf }); }
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.warn('  page error:', e.message));

  const render = async (route, file) => {
    await page.goto(s.url + route, { waitUntil: 'networkidle' });
    await page.evaluate(async origin => {
      document.querySelectorAll('img[loading=lazy]').forEach(i => (i.loading = 'eager'));
      await document.fonts.ready;
      await Promise.all([...document.images].map(i => (i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
      // Links in the PDF go to the live site, not the local server
      document.querySelectorAll('a[href]').forEach(a => { if (a.href.startsWith(location.origin)) a.href = origin + a.pathname + a.hash; });
    }, LIVE);
    await page.pdf({ path: file, ...PAGE, printBackground: true });
    console.log('  ' + route);
    return file;
  };

  const parts = [await render('/print/cover/', path.join(tmp, '00-cover.pdf'))];
  const slugs = await page.$$eval('li[data-slug]', els => els.map(e => e.dataset.slug));
  for (const [i, slug] of slugs.entries()) parts.push(await render(`/work/${slug}/`, path.join(tmp, `${String(i + 1).padStart(2, '0')}-${slug}.pdf`)));
  parts.push(await render('/print/back/', path.join(tmp, '99-back.pdf')));
  await browser.close(); s.close();

  const out = path.join(root, 'public', NAME);
  execFileSync('pdfunite', [...parts, out]);
  execFileSync('python3', [path.join(__dirname, 'shrink-pdf.py'), out], { stdio: 'inherit' });
  fs.copyFileSync(out, path.join(root, 'dist', NAME));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Wrote public/${NAME} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
})().catch(e => { console.error(e.message); process.exit(1); });
