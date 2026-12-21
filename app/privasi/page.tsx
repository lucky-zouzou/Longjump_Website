import Link from 'next/link';
import { siteConfig } from '@/lib/site-content';
import { BrandLogo } from '@/components/brand-logo';
import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata(
  'Privasi & Data Pelanggan | LOONG JUMP',
  'Cara LOONG JUMP menggunakan data permintaan penawaran, pilihan privasi statistik, dan kontak untuk memperbarui atau menghapus data Anda.',
  '/privasi',
);

export default function PrivacyPage() {
  return (
    <main className="privacy-page">
      <Link className="wordmark" href="/" prefetch={false}>
        <BrandLogo />
      </Link>
      <p className="eyebrow">INFORMASI PERMINTAAN PEMBELIAN</p>
      <h1>Privasi kontak Anda.</h1>
      <p>
        Formulir permintaan dikelola oleh {siteConfig.salesCompanyName}, tim
        penjualan LOONG JUMP di Indonesia.
      </p>
      <h2>Data yang Anda berikan</h2>
      <p>
        Kami menyimpan nama, kontak WhatsApp atau email, kota tujuan, pilihan
        produk dan jumlah, serta rincian usaha atau proyek yang Anda isi. Kami
        menggunakan data ini untuk menghubungi Anda, menyiapkan penawaran, dan
        mencatat tindak lanjut permintaan.
      </p>
      <h2>Gambar referensi OEM</h2>
      <p>
        Jika Anda mengunggah foto sampel atau desain, kami menyimpannya bersama
        permintaan Anda. Hanya tim penjualan yang berwenang yang dapat
        melihatnya untuk menyiapkan penawaran dan menindaklanjuti proyek,
        termasuk melalui laporan internal. Gambar tidak ditampilkan di katalog
        atau komunitas. Unggah hanya materi yang boleh Anda bagikan dan hindari
        data pribadi yang tidak diperlukan.
      </p>
      <h2>Masukan komunitas</h2>
      <p>
        Jika Anda mengirim masukan, kami menyimpan nama tampilan, isi masukan,
        topik, pilihan izin publikasi, serta kontak opsional untuk ditinjau dan
        ditindaklanjuti. Kontak tidak ditampilkan di komunitas. Nama tampilan,
        masukan, dan balasan tim hanya dipublikasikan setelah Anda memberikan
        izin dan kiriman ditinjau. Anda dapat meminta penarikan publikasi atau
        penghapusan melalui email kami dengan menyertakan nomor masukan.
      </p>
      <h2>Akses & penyimpanan</h2>
      <p>
        Permintaan disimpan dalam database situs dan tersedia untuk akun
        pengelola yang diizinkan. Pilihan model dan jumlah dapat tersimpan di
        perangkat Anda agar tidak hilang saat menjelajahi koleksi. Nama dan
        kontak tidak disimpan dalam penyimpanan lokal browser oleh formulir ini.
      </p>
      <h2>Perlindungan formulir</h2>
      <p>
        Jika diaktifkan, Cloudflare Turnstile membantu melindungi formulir
        penawaran dan masukan komunitas dari kiriman otomatis. Untuk pemeriksaan
        ini, Cloudflare memproses sinyal teknis seperti alamat IP, identitas
        browser, dan asal situs. Pemeriksaan keamanan ini terpisah dari pilihan
        statistik. Lihat{' '}
        <a
          href="https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/"
          rel="noreferrer"
        >
          ketentuan privasi Cloudflare Turnstile
        </a>
        .
      </p>
      <h2>WhatsApp & layanan lain</h2>
      <p>
        Jika Anda memilih tautan WhatsApp, email, official shop, atau peta,
        layanan tersebut menggunakan ketentuan privasinya sendiri. Pesan
        WhatsApp hanya dikirim ketika Anda mengirimkannya di layanan tersebut.
      </p>
      <h2>Statistik kunjungan</h2>
      <p>
        Dengan persetujuan Anda, kami mencatat halaman yang dikunjungi, sumber
        situs perujuk tanpa parameter URL, jenis perangkat, waktu, dan kode sesi
        acak. Statistik internal ini tidak menyimpan IP mentah atau isi
        formulir. Data kunjungan disimpan hingga 180 hari dan wilayah yang tidak
        tersedia ditandai belum diketahui. Anda dapat mengubah persetujuan
        melalui “Preferensi privasi” di bagian bawah situs. Preferensi Do Not
        Track dan Global Privacy Control menonaktifkan statistik internal,
        Microsoft Clarity, serta pengukuran permintaan dan klik di bawah ini.
      </p>
      <h2>Peta klik & rekaman sesi</h2>
      <p>
        Jika tersedia dan Anda memilih “Izinkan semua”, kami menggunakan{' '}
        <a
          href="https://privacy.microsoft.com/id-id/privacystatement"
          rel="noreferrer"
        >
          Microsoft Clarity
        </a>{' '}
        untuk melihat cara pengunjung menelusuri halaman publik, termasuk klik,
        gulir, dan tahapan permintaan penawaran. Clarity menggunakan cookie
        analitik dan dapat memproses data perangkat serta interaksi. Isian
        formulir, gambar desain, dan isi percakapan disamarkan. Kami tidak
        menyertakan kontak atau nomor permintaan dalam peristiwa analitik.
      </p>
      <p>
        Pilih “Hanya internal” untuk mengizinkan statistik situs tanpa rekaman
        Clarity dan tanpa pengukuran permintaan atau klik melalui Google. Pilih
        “Tolak” untuk menolak ketiganya. Anda tetap dapat mengajukan penawaran.
        Untuk mengubah pilihan, buka “Preferensi privasi” di bagian bawah
        halaman.
      </p>
      <h2>Pengukuran iklan</h2>
      <p>
        Jika Anda memilih “Izinkan semua”, kami mencatat melalui Google Tag
        Manager saat permintaan tersimpan (grosir atau OEM) dan saat tautan
        WhatsApp atau pendaftaran distributor diklik. Kami menggunakan kode yang
        dibuat dari nomor permintaan untuk mencegah penghitungan ganda. Penanda
        ini disimpan selama sesi tab. Peristiwa ini tidak menyertakan nomor
        permintaan asli, kontak, isi pesan, atau gambar Anda.
      </p>
      <p>
        Tag Google lainnya untuk iklan dan kunjungan dikelola terpisah melalui
        Google Tag Manager. Data yang dikirim bergantung pada tag yang
        diaktifkan oleh pengelola. Informasi penggunaan data oleh Google
        tersedia dalam{' '}
        <a href="https://policies.google.com/privacy">
          Kebijakan Privasi Google
        </a>
        .
      </p>
      <h2>Asisten AI opsional</h2>
      <p>
        Jika tersedia dan Anda menyetujuinya, pertanyaan beserta percakapan
        terbaru dikirim ke OpenAI untuk menghasilkan jawaban. Jangan memasukkan
        informasi sensitif. Situs tidak menyimpan transkrip AI di database;
        jawaban bisa keliru dan harga, stok, serta jadwal tetap harus
        dikonfirmasi oleh tim manusia. Penggunaan AI tunduk pula pada kebijakan
        penyedia.
      </p>
      <h2>Perbaikan atau penghapusan data</h2>
      <p>
        Untuk memperbarui atau meminta penghapusan permintaan Anda, hubungi{' '}
        <a href={`mailto:${siteConfig.businessEmail}`}>
          {siteConfig.businessEmail}
        </a>{' '}
        dan sertakan nomor permintaan. Jangan sertakan kata sandi, rincian
        kartu, atau data pembayaran dalam formulir.
      </p>
      <Link className="button button-primary" href="/" prefetch={false}>
        Kembali ke koleksi
      </Link>
    </main>
  );
}
