import { pageMetadata } from '@/lib/seo';
import { HoboCampaign } from './shop';
import './promo.css';

export const metadata = pageMetadata(
  'Promo Grosir Tas Hobo Geometris – Diskon 62% | LOONG JUMP',
  'Tas bahu dengan pouch senada untuk toko Anda. Harga grosir Rp107.540 per tas dari Rp283.000 untuk 7 warna dan ukuran M/L. Cek stok dan ongkir ke kota Anda. Ongkir belum termasuk.',
  '/promo/hobo-geometris',
  '/images/promo/hobo/palet-1040.webp',
);
export default function Page() {
  return <HoboCampaign />;
}
