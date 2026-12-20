import { createHash } from 'node:crypto';
import { indonesian } from './admin/translations.js';
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const script = `document.getElementById('print').addEventListener('click',async()=>{await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})));window.print()});document.getElementById('download').addEventListener('click',()=>{const u=URL.createObjectURL(new Blob(['<!doctype html>'+document.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='LOONGJUMP-followup-'+document.documentElement.dataset.day+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)});`;
const policy = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; base-uri 'none'; form-action 'none'`;
export const reportHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
  'Content-Security-Policy': policy + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function renderLeadReport(
  leads,
  { language = 'zh-CN', author = '', filters = null } = {},
) {
  const t = (key) => (language === 'id' ? indonesian[key] || key : key);
  const date = (value) =>
    value
      ? new Intl.DateTimeFormat(language === 'id' ? 'id-ID' : 'zh-CN', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Jakarta',
        }).format(new Date(value)) + ' WIB'
      : '—';
  const labels = {
    Grosir: t('批发'),
    'OEM & Custom': t('OEM 定制'),
    new: t('待跟进'),
    contacted: t('已联系'),
    quoted: t('已报价'),
    closed: t('已完成'),
    internal: t('内部备注'),
    email: t('邮件'),
    whatsapp: 'WhatsApp',
    phone: t('电话'),
    website: t('网站表单'),
    direct: t('直接访问'),
    exhibition: t('展会'),
    other: t('其他'),
    unknown: t('未获取'),
    desktop: t('电脑'),
    mobile: t('手机'),
    tablet: t('平板'),
  };
  const field = (label, value) =>
    `<div><dt>${escape(t(label))}</dt><dd>${escape(value || '—')}</dd></div>`;
  const paragraph = (label, value) =>
    `<section class="text-section"><h3>${escape(t(label))}</h3><p>${escape(value || '—')}</p></section>`;
  const gallery = (images) =>
    `<div class="images">${images
      .map(
        (image, index) =>
          `<figure><img src="${escape(image.src)}" alt="${escape(image.name)}"><figcaption>${index + 1}. ${escape(image.name)}</figcaption></figure>`,
      )
      .join('')}</div>`;
  const generatedAt = new Date().toISOString();
  const totalNotes = leads.reduce((n, l) => n + l.notes.length, 0),
    totalImages = leads.reduce(
      (sum, l) =>
        sum +
        (l.oemImages?.length || 0) +
        l.notes.reduce((n, r) => n + r.images.length, 0),
      0,
    );
  const filterText = filters
    ? `${t('搜索询盘')}: ${filters.q || t('全部询盘')} · ${t('需求类型')}: ${labels[filters.topic] || t('全部需求')} · ${t('询盘状态')}: ${labels[filters.status] || t('全部状态')} · ${t('归属')}: ${filters.scope === 'mine' ? t('我负责的') : filters.scope === 'pool' ? t('公共池') : t('当前账号可见询盘')}`
    : t('本客户全部跟进记录');
  return `<!doctype html><html lang="${language}" data-day="${generatedAt.slice(0, 10)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="${escape(policy)}"><title>LOONG JUMP · ${t('客户跟进复盘报告')}</title><style>
*{box-sizing:border-box}body{font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif;color:#203d33;margin:0;background:#eef1ec;font-size:15px;line-height:1.65}.report{max-width:1000px;margin:30px auto;background:white;padding:40px}.tools{display:flex;gap:12px;flex-wrap:wrap;padding:16px;background:white;border-bottom:1px solid #ddd;position:sticky;top:0}button{font:inherit;border:1px solid #143f34;border-radius:5px;background:#143f34;color:white;padding:10px 18px;cursor:pointer}.brand{letter-spacing:.18em;font-weight:700}h1{font-size:28px;line-height:1.3}h2{font-size:23px;margin:0 0 12px}h3{font-size:16px;margin:14px 0 5px}.meta,dt{color:#607267;font-size:13px}.summary{padding:12px 0;border-block:1px solid #ccd5ca}.lead{padding-top:30px;margin-top:30px;border-top:2px solid #143f34}.lead-id{font-size:13px;overflow-wrap:anywhere}dl{display:grid;grid-template-columns:1fr 1fr;gap:12px 26px}dt,dd{margin:0}dd,p,figcaption{overflow-wrap:anywhere;white-space:pre-wrap}.text-section p{margin:5px 0 16px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;border-bottom:1px solid #ddd;padding:8px;overflow-wrap:anywhere}.note{border-top:1px solid #ccd5ca;padding-top:10px;margin-top:18px}.note-message{margin:8px 0 14px}.images{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0;min-width:0}img{display:block;width:100%;height:auto;max-height:380px;object-fit:contain;background:#fafafa}figcaption{font-size:12px;color:#607267;margin:5px 0 12px}footer{font-size:12px;margin-top:30px;color:#607267} @media(max-width:600px){.report{margin:0;padding:20px}dl{grid-template-columns:1fr}.images{gap:10px}h1{font-size:23px}img{max-height:260px}}
@page{size:A4;margin:15mm} @media print{body{background:white;font-size:10pt;color:#111}.tools{display:none}.report{max-width:none;margin:0;padding:0}.lead{break-before:page;border-top:0;padding-top:0;margin-top:0}.lead:first-of-type{break-before:auto;margin-top:18px;padding-top:18px;border-top:1px solid #ccc}h2,h3,.note-meta{break-after:avoid}dl>div,figure,tr{break-inside:avoid}.images{display:block}figure{display:inline-block;vertical-align:top;width:47%;margin-right:2%}img{max-height:80mm;width:100%}p{orphans:3;widows:3}h1{font-size:22pt}h2{font-size:17pt}h3{font-size:12pt}.meta,dt,figcaption,footer{font-size:9pt}}
</style></head><body><div class="tools"><button id="print">${t('打印 / 存为 PDF')}</button><button id="download">${t('下载完整报告')}</button><span>${t('图片已包含在报告内，下载后可离线查看。')}</span></div><main class="report"><div class="brand">LOONG JUMP</div><h1>${t('客户跟进复盘报告')}</h1><p class="meta">${t('导出时间')}：${escape(date(generatedAt))}<br>${t('导出人')}：${escape(author)}<br>${escape(filterText)}</p><p class="summary">${t('询盘')} ${leads.length} · ${t('沟通记录')} ${totalNotes} · ${t('图片')} ${totalImages}</p>${leads
    .map((l) => {
      const d = l.details;
      return `<article class="lead"><h2>${escape(d.name)}${d.company ? ' · ' + escape(d.company) : ''}</h2><p class="lead-id">${escape(l.id)}</p><dl>${field('状态', labels[l.status])}${field('负责人', l.owner || t('公共池'))}${field('联系方式', `${d.contactType || ''} ${d.contact || ''}`)}${field('城市 / 国家', `${d.city || '—'} / ${l.country || d.country || '—'}`)}${field('采购需求', labels[l.topic] || l.topic)}${field('客户类型', d.buyerType)}${field('计划数量', d.quantity)}${field('采购时间', d.timeline)}${field('来源 / 设备', `${labels[l.source] || l.source} / ${labels[l.device] || l.device}`)}${field('收到时间', date(l.created_at))}${field('最后更新', date(l.updated_at))}${Object.entries(
        d.customFields || {},
      )
        .map(([key, value]) => field(key, value))
        .join(
          '',
        )}</dl>${paragraph('客户原始需求', d.note)}${l.oemImages?.length ? `<h3>${t('客户提供的 OEM 参考图')} (${l.oemImages.length})</h3>${gallery(l.oemImages)}` : ''}${paragraph('内部摘要', l.sales_note)}${(d.items || []).length ? `<h3>${t('意向产品')}</h3><table><thead><tr><th>${t('产品')}</th><th>${t('数量')}</th></tr></thead><tbody>${d.items.map((i) => `<tr><td>${escape(i.name || i.productId)}${i.name && i.productId ? ' · ' + escape(i.productId) : ''}</td><td>${escape(i.quantity)}</td></tr>`).join('')}</tbody></table>` : ''}<h3>${t('沟通记录')} (${l.notes.length})</h3>${l.notes.length ? l.notes.map((n) => `<section class="note"><div class="note-meta meta">${escape(date(n.created_at))} · ${escape(n.name || n.actor)} · ${escape(labels[n.channel] || n.channel)}</div><p class="note-message">${escape(n.message || t('图片反馈'))}</p>${gallery(n.images)}</section>`).join('') : `<p>${t('暂无沟通记录')}</p>`}</article>`;
    })
    .join(
      '',
    )}<footer>${t('内部汇报资料 · 请妥善保管客户信息')}</footer></main><script>${script}</script></body></html>`;
}
