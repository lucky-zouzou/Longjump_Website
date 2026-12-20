'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';

const maxImages = 3;
const maxImageBytes = 180 * 1024;
const maxSourceBytes = 12 * 1024 * 1024;
type Reference = { blob: Blob; base64: string };

async function prepareImage(file: File): Promise<Reference> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Pilih foto JPG, PNG, atau WebP.');
  if (!file.size || file.size > maxSourceBytes)
    throw new Error(
      'Pilih gambar yang tidak kosong, maksimal 12 MB per gambar.',
    );
  const img = new Image();
  const source = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    img.src = source;
    await img.decode();
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h || w * h > 50000000) throw new Error();
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    // Re-encode to strip EXIF and keep the three-image request under 850 KiB.
    for (const [size, quality] of [
      [1600, 0.89],
      [1440, 0.79],
      [1200, 0.73],
      [960, 0.69],
      [768, 0.64],
      [600, 0.6],
    ]) {
      const ratio = Math.min(1, size / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * ratio));
      canvas.height = Math.max(1, Math.round(h * ratio));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, 'image/jpeg', quality),
      );
      if (!blob || !blob.size || blob.type !== 'image/jpeg') throw new Error();
      if (blob.size > maxImageBytes) continue;
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string')
            resolve(reader.result.split(',')[1]);
          else reject(new Error());
        };
        reader.onerror = reader.onabort = () => reject(new Error());
        reader.readAsDataURL(blob);
      });
      if (!base64) throw new Error();
      return { blob, base64 };
    }
    throw new Error();
  } catch {
    throw new Error(
      'Gambar tidak dapat diproses. Coba foto lain atau perkecil ukurannya.',
    );
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = canvas.height = 0;
  }
}

export function useOemReferences() {
  const [images, setImages] = useState<Reference[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const batch = useRef(0);
  function reset() {
    batch.current++;
    setImages([]);
    setBusy(false);
    setError('');
  }
  async function add(files: File[]) {
    if (busy || !files.length) return;
    if (images.length + files.length > maxImages) {
      setError(
        `Maksimal 3 gambar. Pilih hingga ${maxImages - images.length} gambar lagi.`,
      );
      return;
    }
    setError('');
    setBusy(true);
    const current = ++batch.current;
    const next = [...images];
    // One large phone photo at a time to bound memory. Preserve files that
    // succeeded and ask before continuing without any rejected attachment.
    let issue = '';
    for (const file of files) {
      try {
        const image = await prepareImage(file);
        if (!next.some((i) => i.base64 === image.base64)) next.push(image);
      } catch (reason) {
        issue =
          reason instanceof Error
            ? reason.message
            : 'Gambar tidak dapat diproses.';
      }
      if (batch.current !== current) return;
    }
    setImages(next);
    setError(issue);
    setBusy(false);
  }
  return {
    images,
    busy,
    error,
    reset,
    add,
    dismiss: () => setError(''),
    remove: (index: number) => setImages(images.filter((_, i) => i !== index)),
    payload: images.map(({ base64 }, i) => ({
      name: `referensi-${i + 1}.jpg`,
      base64,
    })),
  };
}

function Thumbnail({ blob, position }: { blob: Blob; position: number }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    // oxlint-disable-next-line next/no-img-element -- Preview from a temporary blob URL.
    <img ref={image} width={92} height={88} alt={`Referensi ${position}`} />
  );
}

export function OemReferences({
  draft,
}: {
  draft: ReturnType<typeof useOemReferences>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, images, error } = draft;
  return (
    <div className="oem-references" data-clarity-mask="true">
      <input
        ref={input}
        type="file"
        id="oem-files"
        aria-label="Pilih gambar referensi"
        accept="image/jpeg,image/png,image/webp"
        hidden
        disabled={busy || images.length >= maxImages}
        multiple
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files || []);
          event.currentTarget.value = '';
          void draft.add(files);
        }}
      />
      <button
        className="oem-add"
        type="button"
        id="oem-add"
        disabled={busy || images.length >= maxImages}
        onClick={() => input.current?.click()}
        aria-describedby="oem-file-help"
      >
        <ImagePlus size={18} aria-hidden />
        {busy ? 'Menyiapkan gambar…' : 'Lampirkan foto atau sketsa'}
        <span aria-live="polite">
          {images.length}/{maxImages}
        </span>
      </button>
      {images.length > 0 && (
        <ol className="oem-previews" aria-label="Gambar terpilih">
          {images.map(({ blob }, index) => (
            <li key={index}>
              <Thumbnail blob={blob} position={index + 1} />
              <button
                type="button"
                disabled={busy}
                aria-label={`Hapus gambar ${index + 1}`}
                onClick={() => draft.remove(index)}
              >
                <X size={17} aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}
      <p id="oem-file-help" className="field-hint">
        Opsional · JPG, PNG, WebP hingga 12 MB per gambar. Gambar diperkecil dan
        disimpan bersama permintaan, terpisah dari WhatsApp.
      </p>
      {error && (
        <div role="alert" className="inquiry-error">
          {error}
          <button type="button" id="oem-dismiss" onClick={draft.dismiss}>
            Lanjut tanpa gambar yang gagal
          </button>
        </div>
      )}
    </div>
  );
}
