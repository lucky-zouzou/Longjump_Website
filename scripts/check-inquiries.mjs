import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import ts from 'typescript';
import { browserRequestId, pendingInquiry } from '../lib/browser-request.ts';

// Exercise the actual TypeScript helpers without a browser or added dependencies.
function moduleUrl(source) {
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return 'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64');
}
const contentUrl = moduleUrl(await readFile(new URL('../lib/site-content.ts', import.meta.url), 'utf8'));
const { products, siteConfig, getWhatsAppUrl, salesMapsUrl, factoryMapsUrl } = await import(contentUrl);
const salesNumber = '62' + '089529186723'.slice(1);
assert.equal(siteConfig.whatsappNumber, salesNumber);
assert.equal(siteConfig.phoneNumber, '+' + salesNumber);
assert.equal(siteConfig.salesCompanyName, 'PT Harvest Makmur Lestari');
assert.equal(siteConfig.factoryCompanyName, 'PT Cipta Bakti Abadi');
assert.notEqual(siteConfig.salesCompanyName, siteConfig.factoryCompanyName);
assert.equal(siteConfig.businessEmail, 'harvestmakmurlestari.pt@gmail.com');
assert.equal(new URL(salesMapsUrl).searchParams.get('query'), siteConfig.salesAddress);
assert.equal(new URL(factoryMapsUrl).searchParams.get('query'), siteConfig.factoryAddress + ', Indonesia');
assert.notEqual(salesMapsUrl, factoryMapsUrl);
const contactMessage = 'Halo Yudha!\nWarna krem & cokelat + harga? 你好';
const contactUrl = new URL(getWhatsAppUrl(contactMessage));
assert.equal(contactUrl.origin, 'https://wa.me');
assert.equal(contactUrl.pathname, '/' + salesNumber);
assert.equal(contactUrl.searchParams.get('text'), contactMessage);
assert.equal(new URL(getWhatsAppUrl()).search, '');
const catalogSource = (await readFile(new URL('../lib/catalog.ts', import.meta.url), 'utf8')).replace("'./site-content'", JSON.stringify(contentUrl));
const { filterCatalog, availableSeries, categoryLabels } = await import(moduleUrl(catalogSource));
assert.equal(products.length, 50);
assert.equal(new Set(products.map(product => product.id)).size, products.length);
assert.equal(availableSeries.length, 4);
assert.equal(availableSeries.reduce((total, series) => total + series.count, 0), products.length);
for (const product of products) {
  assert.ok(product.sourceUrl === `https://loongjump.com/products/${product.id}`);
  assert.ok(categoryLabels[product.category]);
  assert.equal(availableSeries.filter(series => series.productIds.includes(product.id)).length, 1);
  if (product.image) await access(new URL('../public' + product.image, import.meta.url));
}
assert.equal(filterCatalog('Semua', 'mini').length, 3);
assert.equal(filterCatalog('Semua', 'travel').length, 3);
assert.equal(filterCatalog('BACKPACK').length, 3);
assert.deepEqual(filterCatalog('UNKNOWN'), []);
assert.deepEqual(filterCatalog('Semua', 'unknown-series'), []);
const imported = JSON.parse(await readFile(new URL('../docs/owner-catalog-20261026.json', import.meta.url), 'utf8'));
assert.deepEqual(products, imported.products);
const inquirySource = (await readFile(new URL('../lib/inquiry.ts', import.meta.url), 'utf8')).replace("'./site-content'", JSON.stringify(contentUrl));
const { composeBusinessInquiry, restoreSelection, isValidQuantity, normalizeQuantityInput } = await import(moduleUrl(inquirySource));

assert.equal(normalizeQuantityInput('1e3'), '1000');
assert.equal(normalizeQuantityInput('0012'), '12');
assert.equal(normalizeQuantityInput(''), '');
assert.equal(isValidQuantity(normalizeQuantityInput('1.5')), false);

for (const value of ['1', '25', '1000000']) assert.equal(isValidQuantity(value), true);
for (const value of ['', '0', '-1', '1.5', '1e3', 'NaN', 'Infinity', '1000001']) assert.equal(isValidQuantity(value), false);
for (const raw of [null, '', 'not-json', '{}', 'null']) assert.deepEqual(restoreSelection(raw), []);
assert.deepEqual(restoreSelection(JSON.stringify([
  { productId: products[0].id, quantity: '0012', company: 'Private buyer' },
  { productId: products[0].id, quantity: '50' },
  { productId: 'unknown', quantity: '1' },
  { productId: products[1].id, quantity: '-2' },
  null,
])), [{ productId: products[0].id, quantity: '12' }, { productId: products[1].id, quantity: '1' }]);

const details = { topic: 'Grosir', items: [{ productId: products[0].id, quantity: '12' }, { productId: products[1].id, quantity: '6' }], company: '  Toko Mawar  ', city: '  Jakarta  ', quantity: '999', timeline: 'November', note: 'Warna krem & cokelat' };
const wholesale = composeBusinessInquiry(details);
assert.equal(new URL(getWhatsAppUrl(wholesale)).searchParams.get('text'), wholesale);
assert.ok(wholesale.includes(`${products[0].name} — 12 pcs`));
assert.ok(wholesale.includes(`${products[1].name} — 6 pcs`));
for (const product of products.slice(0, 2)) assert.ok(wholesale.includes(product.sourceUrl));
assert.ok(wholesale.includes('Nama toko/perusahaan: Toko Mawar'));
assert.ok(wholesale.includes('Kota tujuan pengiriman: Jakarta'));
assert.ok(!wholesale.includes('999') && wholesale.includes('Target waktu: November'));
const oem = composeBusinessInquiry({ ...details, topic: 'OEM & Custom' });
assert.ok(!oem.includes(products[0].name) && !oem.includes('Pilihan produk:'));
assert.ok(oem.includes('999 pcs') && oem.includes('Target waktu: November') && oem.includes('minimum pesanan'));
const general = composeBusinessInquiry({ topic: 'Grosir', items: [], company: '', city: '', quantity: '', timeline: '', note: '' });
assert.ok(general.includes('harga grosir') && !general.includes('undefined') && !general.includes('Perkiraan jumlah'));
assert.equal(decodeURIComponent(encodeURIComponent(wholesale)), wholesale);
const expandedInquiry = composeBusinessInquiry({ ...details, items: [{ productId: products[2].id, quantity: '8' }, { productId: products[3].id, quantity: '3' }] });
assert.ok(expandedInquiry.includes(`${products[2].name} — 8 pcs`));
assert.ok(expandedInquiry.includes(`${products[3].name} — 3 pcs`));
assert.ok(expandedInquiry.includes(products[2].sourceUrl));
console.log('Checks passed: sales WhatsApp recipient and encoded messages, phone, separate sales/factory identities and maps, 50 owner-supplied products, 4 series, multi-model quantities, OEM separation, and safe device storage.');

// Fast wholesale requests retain qualification and retry safety without optional details.
const inquiryUrl = moduleUrl(inquirySource);
const oemUrl = moduleUrl(await readFile(new URL('../lib/oem-brief.ts', import.meta.url), 'utf8'));
const validationSource = (await readFile(new URL('../lib/lead-validation.ts', import.meta.url), 'utf8'))
  .replace("'./site-content'", JSON.stringify(contentUrl)).replace("'./inquiry'", JSON.stringify(inquiryUrl)).replace("'./oem-brief'", JSON.stringify(oemUrl));
const { buyerTypeLabels, validateLead, requestKeyPattern, isValidContact } = await import(moduleUrl(validationSource));
const { normalizeWhatsApp } = await import(inquiryUrl);
for (const input of ['0812 3456 7890', '6281234567890', '+62 (812) 3456-7890', '81234567890']) assert.equal(normalizeWhatsApp(input), '+6281234567890');
assert.equal(normalizeWhatsApp('+60 12-345 6789'), '+60123456789');
assert.equal(normalizeWhatsApp('0812345678', 'Malaysia'), '0812345678');
assert.equal(normalizeWhatsApp('0812abc3456'), '0812abc3456');
const quick = { requestKey: '11111111-1111-4111-8111-111111111111', topic: 'Grosir', name: 'LOCAL QA', contactType: 'WhatsApp', contact: '0812 3456 7890', city: 'Surabaya', country: 'Indonesia', company: '', buyerType: '', quantity: '', timeline: '', note: '', items: [], consent: true, website: '' };
const validated = validateLead(quick);
assert.equal(validated.details.contact, '+6281234567890');
assert.equal(validated.details.company, '');
assert.equal(validated.details.buyerType, '');
assert.deepEqual(validateLead({ ...quick, buyerType: undefined }), validated);
assert.equal(buyerTypeLabels['Butik / toko'], 'Toko fisik');
assert.equal(buyerTypeLabels['Reseller / online shop'], 'Reseller online');
for (const buyerType of ['Butik / toko', 'Reseller / online shop', 'Distributor', 'Brand OEM', 'Brand / perusahaan', 'Lainnya']) {
  const details = validateLead({ ...quick, buyerType }).details;
  assert.equal(details.buyerType, buyerType);
  assert.equal(validateLead({ ...quick, buyerType, topic: 'OEM & Custom', note: 'Tas dengan logo toko' }).details.buyerType, buyerType);
}
for (const buyerType of [null, [], 'toString', 'not an option'])
  assert.throws(() => validateLead({ ...quick, buyerType }));
assert.deepEqual(validated.details.items, []);
assert.deepEqual(validateLead({ ...quick, contact: '+6281234567890' }), validated);
for (const field of ['name', 'contact', 'city']) assert.throws(() => validateLead({ ...quick, [field]: '' }));
for (const contact of ['not-a-number', '123', '0812abc3456', '+1234567890123456']) assert.throws(() => validateLead({ ...quick, contact }));
assert.throws(() => validateLead({ ...quick, consent: false }));
assert.throws(() => validateLead({ ...quick, topic: 'OEM & Custom' }));
assert.equal(validateLead({ ...quick, topic: 'OEM & Custom', note: 'Tas dengan logo toko', items: [{ productId: products[0].id, quantity: '10' }] }).details.items.length, 0);
assert.equal(validateLead({ ...quick, company: 'Toko Lokal', buyerType: 'Butik / toko', items: [{ productId: products[0].id, quantity: '24' }] }).details.items[0].quantity, '24');
assert.throws(() => validateLead(quick, products, [{ id: 'material', label: 'Material', required: true }]));
console.log('Checks passed: quick catalog leads, normalized Indonesian WhatsApp, foreign contacts, required fields/consent, configurable required fields, store qualification and OEM separation.');

// Old WebViews without randomUUID must still produce valid request keys.
const legacy = { getRandomValues: crypto.getRandomValues.bind(crypto) };
const legacyKeys = new Set(Array.from({ length: 100 }, () => browserRequestId(legacy)));
assert.equal(legacyKeys.size, 100);
for (const key of legacyKeys) assert.match(key, requestKeyPattern);
const pending = pendingInquiry(null, { ...quick, analyticsSession: 'expired' });
assert.match(pending.key, requestKeyPattern);
assert.equal(pendingInquiry(pending, { ...quick, analyticsSession: '' }).key, pending.key);
assert.equal(pendingInquiry(pending, { ...quick, analyticsSession: 'new' }).key, pending.key);
assert.notEqual(pendingInquiry(pending, { ...quick, city: 'Semarang' }).key, pending.key);
assert.notEqual(pendingInquiry(pending, { ...quick, buyerType: 'Butik / toko' }).key, pending.key);
assert.notEqual(pendingInquiry(null, quick).key, pending.key);
assert.equal(isValidContact('WhatsApp', normalizeWhatsApp('0812-3456-7890')), true);
assert.equal(isValidContact('WhatsApp', '1-2--(3)'), false);
assert.equal(isValidContact('Email', 'nama@toko'), false);
assert.equal(isValidContact('Email', 'nama@toko.id'), true);
console.log('Checks passed: WebView fallback, session-independent retries, edited requests and contact format.');

// OEM v2 accepts the previous text-only form and canonicalizes optional fields.
const { formatOemBrief, oemChoices } = await import(oemUrl);
const project = { ...quick, topic: 'OEM & Custom', note: 'Tote kanvas dengan logo bordir', quantity: '100', timeline: 'Mei' };
const brief = { bagType: 'Tote bag', projectStage: 'Desain sendiri', sample: 'Ingin sampel', budgetIdr: '150.000' };
const projectDetails = (oem) => validateLead({ ...project, oem }, products).details;
assert.deepEqual(projectDetails({}), projectDetails(undefined));
assert.deepEqual(projectDetails({ sample: '', budgetIdr: '' }), projectDetails(undefined));
assert.equal(formatOemBrief(projectDetails(undefined).oem), '');
assert.equal(projectDetails(brief).oem.budgetIdr, '150000');
assert.deepEqual(projectDetails({ ...brief, budgetIdr: '150000' }), projectDetails(brief));
assert.equal(projectDetails(brief).note, project.note);
assert.match(formatOemBrief(projectDetails(brief).oem), /Anggaran per tas: Rp150\.000/);
for (const [field, { options }] of Object.entries(oemChoices)) {
  for (const option of options) {
    const result = projectDetails({ [field]: option }).oem;
    assert.deepEqual(result, { [field]: option });
    assert.ok(formatOemBrief(result).includes(option));
  }
}
for (const budgetIdr of [false, null, 1, '0', '0.00', '00123', '150,000', '12.34', '1.0000', '9999999999', '-1', '1e5'])
  assert.throws(() => projectDetails({ budgetIdr }));
for (const bad of [null, [], '', { anything: 'ignored' }, { bagType: 5 }, { sample: 'approved' }, { projectStage: [] }])
  assert.throws(() => projectDetails(bad));
assert.throws(() => validateLead({ ...quick, oem: brief }));
assert.throws(() => validateLead({ ...quick, oemImages: [] }));
assert.throws(() => validateLead({ ...project, oem: brief, note: 'short' }));
const withImage = { ...project, oem: brief, oemImages: [{ name: 'referensi-1.jpg', base64: 'AAAA' }] };
assert.ok(!('oemImages' in validateLead(withImage).details));
const uploadKey = pendingInquiry(null, withImage);
assert.equal(pendingInquiry(uploadKey, withImage).key, uploadKey.key);
assert.notEqual(pendingInquiry(uploadKey, { ...withImage, oemImages: [] }).key, uploadKey.key);
console.log('Checks passed: structured OEM details, budget formatting, existing text-only submissions, topic separation and image retry keys.');
