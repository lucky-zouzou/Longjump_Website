import sharp from 'sharp';

// Decode only static JPEGs produced by the form. Normalize untrusted uploads
// even if a caller skips the browser compressor. No EXIF or original filenames.
export async function normalizeOemJpeg(encoded) {
  const bytes = Buffer.from(encoded, 'base64');
  if (
    bytes.length > 180 * 1024 ||
    bytes.toString('base64') !== encoded ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw Error('Invalid JPEG');
  const source = sharp(bytes, {
    limitInputPixels: 1600 * 1600,
    failOn: 'warning',
  });
  const meta = await source.metadata();
  if (
    meta.format !== 'jpeg' ||
    meta.width > 1600 ||
    meta.height > 1600 ||
    (meta.pages ?? 1) !== 1
  )
    throw Error('Invalid dimensions');
  for (const [edge, quality] of [
    [1600, 91],
    [1250, 80],
    [800, 70],
    [480, 60],
  ]) {
    const data = await source
      .clone()
      .rotate()
      .resize({
        width: edge,
        height: edge,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality })
      .toBuffer();
    if (data.length <= 180 * 1024) return new Uint8Array(data);
  }
  throw Error('Too large');
}
