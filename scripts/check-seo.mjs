import assert from 'node:assert/strict';
const origin = process.env.SEO_CHECK_ORIGIN || 'http://localhost:3188';
const canonicalOrigin = 'https://loongjump.com';
async function html(path) {
  const response = await fetch(new URL(path, origin));
  assert.equal(response.status, 200, `${path} status`);
  return response.text();
}
function validatePage(body, path) {
  assert.match(body, /<html[^>]*lang="id"/);
  assert.match(body, /<title>[^<]+<\/title>/);
  assert.match(body, /<meta[^>]*name="description"[^>]*content="[^"]+"/);
  const canonicals = [...body.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)];
  assert.equal(canonicals.length, 1, `${path} one canonical`);
  assert.equal(new URL(canonicals[0][0].match(/href="([^"]+)"/)[1]).href, new URL(path, canonicalOrigin).href, `${path} canonical`);
  assert.match(body, /property="og:title"/);
  const schemas = [...body.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  assert.ok(schemas.length, `${path} structured data`);
  assert.equal((body.match(/<h1(?:\s|>)/g) || []).length, 1, `${path} one H1`);
  return body.match(/<title>([^<]+)<\/title>/)[1];
}
const home = await html('/');
validatePage(home, '/');
const content = home.replace(/<!--.*?-->/gs, '');
for (const benefit of ['Toko Pabrik', 'Pemesanan tas OEM', 'Ambil di toko', 'Pengiriman lokal cepat', 'Ahli pembuatan tas di dekat Anda', 'Pengalaman tim teknis dalam pembuatan tas mewah']) {
  assert.ok(content.includes(benefit), `Showroom benefit in server HTML: ${benefit}`);
}
const factoryHero = content.slice(content.indexOf('id="home"'), content.indexOf('id="koleksi"'));
const heroText = factoryHero.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
for (const fact of ['Tas grosir mulai 1 pcs.', 'Toko Pabrik', 'Via WhatsApp atau email', 'Tidak wajib beli', 'Sleman, Yogyakarta', '1.000 m² Pabrik sendiri', '35 tahun Pengalaman tim teknis', '300+ Toko yang dilayani', 'Lihat proses produksi', 'Ilustrasi AI']) {
  assert.ok(heroText.includes(fact), `Factory hero: ${fact}`);
}
assert.doesNotMatch(factoryHero, /<video\b/, 'Load the film only when a visitor opens the player');
const films = [...home.matchAll(/<video\b[^>]*\sdata-poster="([^"]+)"[^>]*>/g)];
assert.equal(films.length, 3, 'Three workshop posters are deferred until their cards approach the viewport');
for (const [video] of films) {
  assert.doesNotMatch(video, /\sposter="/, 'Do not download offscreen posters in initial HTML');
  assert.match(video, /preload="none"/);
}
const collection = home.indexOf('id="koleksi"');
assert.ok(collection > 0 && collection < home.indexOf('id="promo"') && collection < home.indexOf('id="komunitas"'));
assert.match(home, /Minta Katalog &amp; Harga/);
assert.doesNotMatch(home, /Hermès|Hermes|40\+ tahun/i);
const productPaths = [...new Set([...home.matchAll(/href="(\/products\/[^"?#]+)"/g)].map(m=>m[1]))];
assert.ok(productPaths.length > 0, 'Crawlable product links must exist in server HTML');
const sitemap = await html('/sitemap.xml');
for (const path of productPaths) assert.ok(sitemap.includes(`${canonicalOrigin}${path}</loc>`), `${path} in sitemap`);
const siteProducts = [...sitemap.matchAll(/<loc>https:\/\/loongjump\.com(\/products\/[^<]+)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual([...productPaths].sort(),siteProducts.sort(), 'Every published product must have a crawlable link even before expanding the grid');
const servicePaths = ['/layanan/grosir-tas','/layanan/tas-custom-oem','/layanan/pabrik-tas-yogyakarta'];
const titles = [];
for (const path of servicePaths) {
  assert.ok(home.includes(`href="${path}"`));
  assert.ok(sitemap.includes(`${canonicalOrigin}${path}</loc>`));
  titles.push(validatePage(await html(path), path));
}
assert.equal(new Set(titles).size, 3);
for (const path of productPaths) validatePage(await html(path), path);
const robots = await html('/robots.txt');
assert.ok(robots.includes(`Sitemap: ${canonicalOrigin}/sitemap.xml`));
assert.ok(robots.includes('Disallow: /manage'));
assert.equal((await fetch(new URL('/products/seo-check-missing-product',origin))).status,404);
assert.equal((await fetch(new URL('/layanan/seo-check-missing-service',origin))).status,404);
console.log(`SEO checks passed: factory services, lead CTA, ${servicePaths.length} service pages, ${productPaths.length} crawlable product pages, structured data, canonical URLs, sitemap, robots and missing-page status.`);
