import { t } from './i18n.js';
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
let images = [],
  generation = 0;
export const resetNoteImages = () => {
  images = [];
  generation++;
};
export const noteImagePayload = () =>
  images.map(({ name, base64 }) => ({ name, base64 }));
export function noteImageMarkup() {
  return `<div class="followup-upload"><label for="note-images">${t('图片反馈 · 样品 / 设计稿')}<input id="note-images" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="note-image-help"></label><p id="note-image-help" class="subtitle">${t('最多 6 张，支持 JPG、PNG、WebP。自动压缩，保存后随本次记录一起留存。')}</p><div id="note-image-previews" class="note-images"></div><p id="note-image-status" role="status" class="subtitle"></p></div>`;
}
export function renderNoteImages() {
  const container = document.getElementById('note-image-previews');
  if (!container) return;
  container.innerHTML = images
    .map(
      (image, index) =>
        `<figure><a href="data:${image.mime};base64,${image.base64}" data-preview-src="data:${image.mime};base64,${image.base64}" data-preview-name="${escape(image.name)}" aria-label="${escape(t('查看大图'))}: ${escape(image.name)}"><img src="data:${image.mime};base64,${image.base64}" alt="${escape(image.name)}"></a><figcaption>${escape(image.name)}<span>${Math.ceil(image.size / 1024)} KB</span></figcaption><button type="button" class="btn small" data-action="remove-note-image" data-id="${index}">${t('移除')}</button></figure>`,
    )
    .join('');
  document.getElementById('note-image-status').textContent = images.length
    ? t('已选择 {0} / 6 张，保存记录后生效。', [images.length])
    : '';
}
export function removeNoteImage(index) {
  images.splice(Number(index), 1);
  renderNoteImages();
}

async function compress(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error(t('仅支持 JPG、PNG 或 WebP 图片'));
  if (file.size > 20 * 1024 * 1024) throw Error(t('原始图片不能超过 20 MB'));
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error(t('图片无法读取，请换一张图片'));
  }
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext('2d')
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob;
    for (const quality of [0.86, 0.72, 0.55]) {
      blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/webp', quality),
      );
      if (blob && blob.size <= 2 * 1024 * 1024) break;
    }
    if (!blob || blob.size > 2 * 1024 * 1024)
      throw Error(t('单张图片最大 2 MB，请压缩后重试'));
    const base64 = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result.split(',')[1]);
      r.onerror = () => reject(Error(t('图片无法读取，请换一张图片')));
      r.readAsDataURL(blob);
    });
    return {
      name: file.name.slice(0, 180),
      base64,
      size: blob.size,
      mime: blob.type,
    };
  } finally {
    bitmap.close();
  }
}
export async function chooseNoteImages(files) {
  const batch = [...files],
    current = generation;
  if (images.length + batch.length > 6)
    throw Error(t('每次跟进最多上传 6 张图片'));
  const pending = [];
  for (const file of batch) pending.push(await compress(file));
  if (current !== generation) return;
  if (
    [...images, ...pending].reduce((sum, image) => sum + image.size, 0) >
    8 * 1024 * 1024
  )
    throw Error(t('每次跟进图片合计不能超过 8 MB'));
  images.push(...pending);
  renderNoteImages();
}
