'use client';

import { ArrowUpRight } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

const questions = [
  ['Apakah saya harus membayar di website?', 'Tidak perlu membayar di situs ini. Pilih tas atau ceritakan kebutuhan Anda, lalu kami akan menghubungi Anda untuk membahas harga dan stok. Pembayaran dilakukan setelah rincian pesanan disepakati.'],
  ['Belum tahu harus pilih yang mana?', 'Klik “Minta katalog & harga grosir” di bagian koleksi dan isi nama, kontak, serta kota Anda. Anda boleh mengirim permintaan tanpa memilih tas. Kami akan membantu memilih model dan jumlah yang sesuai.'],
  ['Apakah 1 pcs sudah mendapat harga grosir?', 'Ya. Untuk pilihan koleksi LOONG JUMP, Anda dapat memulai dari 1 pcs dengan harga grosir. Harga, warna, dan stok model yang dipilih dikonfirmasi oleh tim saat konsultasi.'],
  ['Bagaimana cara meminta penawaran beberapa model?', 'Ketuk ikon penanda di samping “Minta harga” pada setiap model. Buka “Penawaran” di bagian atas halaman, lalu atur jumlah dan isi nama, kontak, serta kota Anda. Setelah dikirim, Anda akan mendapat nomor permintaan dan bisa melanjutkan percakapan melalui WhatsApp.'],
  ['Berapa minimum pesanan untuk OEM?', 'Minimum pesanan OEM dibahas sesuai desain, material, dan opsi kustomisasi. Ketentuan grosir mulai 1 pcs berlaku untuk koleksi LOONG JUMP; minimum OEM disepakati untuk setiap proyek.'],
  ['Bagaimana dengan sampel dan waktu produksi?', 'Sampaikan kebutuhan sampel serta target waktu Anda. Biaya sampel, tahapan persetujuan, dan jadwal produksi dikonfirmasi bersama tim sebelum proyek dimulai.'],
  ['Bisakah saya mengambil pesanan di toko?', 'Bisa. Pilih “Ambil di toko” di formulir grosir. Tunggu konfirmasi lokasi, ketersediaan produk, dan jadwal dari tim penjualan sebelum berangkat.'],
  ['Dari mana produk dikirim?', 'Produk dikirim dari Indonesia. Pabrik kami berada di Sleman, Yogyakarta. Berikan kota tujuan agar tim dapat mengonfirmasi pilihan pengiriman, biaya, dan estimasi sesuai pesanan Anda.'],
  ['Bagaimana memastikan material, ukuran, dan warna?', 'Mintalah spesifikasi serta pilihan warna terbaru untuk model yang Anda minati melalui chat. Detail produk dan ketersediaan perlu dikonfirmasi sebelum menyepakati pemesanan.'],
];

export function WholesaleFaq({ onInquiry }: { onInquiry: () => void }) {
  return <section className="faq section-wrap" id="faq" aria-labelledby="faq-heading"><div className="faq-intro"><p className="eyebrow">INFORMASI KEMITRAAN</p><h2 id="faq-heading">Sebelum kita<br/><em>mulai bersama.</em></h2><p>Hal yang perlu diketahui untuk grosir dan pengembangan koleksi Anda.</p><button className="text-link" onClick={onInquiry}>Bicara dengan Tim Kami <ArrowUpRight size={17}/></button></div><Accordion className="faq-list">{questions.map(([question, answer], index) => <AccordionItem value={String(index)} key={question}><AccordionTrigger>{question}</AccordionTrigger><AccordionContent><p>{answer}</p></AccordionContent></AccordionItem>)}</Accordion></section>;
}
