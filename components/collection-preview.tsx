import { ArrowUpRight } from 'lucide-react';

export function CollectionPreview({ onInquiry }: { onInquiry: () => void }) {
  return (
    <section
      className="coming-soon section-wrap"
      id="koleksi-baru"
      aria-labelledby="coming-soon-heading"
    >
      <div className="coming-soon-inner">
        <div>
          <p className="eyebrow">PILIHAN UNTUK TOKO ANDA</p>
          <h2 id="coming-soon-heading">
            Apa yang dicari
            <br />
            <em>pelanggan Anda?</em>
          </h2>
        </div>
        <div className="coming-soon-copy">
          <p>
            Sering ditanya soal tas kerja warna netral atau tas kecil untuk
            akhir pekan? Ceritakan kebutuhan pelanggan Anda. Tim kami akan
            membantu memilih model dari katalog.
          </p>
          <button
            className="text-link"
            onClick={onInquiry}
            aria-haspopup="dialog"
          >
            Minta rekomendasi model <ArrowUpRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
