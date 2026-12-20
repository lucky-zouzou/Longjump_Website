import { siteConfig } from './site-content';

export const servicePages = [
  {
    slug: 'grosir-tas',
    navLabel: 'Grosir',
    title: 'Grosir Tas Mulai 1 Pcs untuk Toko & Reseller | LOONG JUMP',
    description:
      'Belanja tas grosir langsung dari pabrik di Sleman, Yogyakarta. Coba koleksi LOONG JUMP mulai 1 pcs, lalu cek harga, stok warna, dan ongkir untuk toko Anda.',
    label: 'Untuk toko, butik & reseller',
    heading: 'Grosir tas',
    emphasis: 'mulai 1 pcs.',
    intro:
      'Coba satu model di etalase toko Anda. Kalau pelanggan suka, gunakan kode modelnya untuk cek stok dan pesan lagi langsung dari pabrik kami di Sleman, Yogyakarta.',
    image: '/images/hero.jpg',
    alt: 'Detail logo LOONG JUMP pada tas warna krem',
    action: 'Minta katalog & harga grosir',
    hint: 'Tim kami akan mengecek harga, stok warna, dan ongkir ke kota Anda.',
    secondary: { label: 'Pilih model di katalog', href: '/#koleksi' },
    guide: 'Dari etalase ke pesanan berikutnya.',
    sections: [
      {
        heading: 'Pilih beberapa model',
        text: 'Bandingkan tas bahu, tote, tas selempang, dan ransel. Simpan pilihan Anda di katalog untuk menanyakan beberapa model sekaligus.',
      },
      {
        heading: 'Cek biaya sampai ke toko',
        text: 'Cantumkan jumlah per model dan kota tujuan. Tanyakan bahan, ukuran, harga grosir, serta perkiraan ongkir dan waktu pengiriman dari Indonesia.',
      },
      {
        heading: 'Pesan ulang',
        text: 'Catat kode dan warna yang disukai pelanggan. Saat ingin memesan lagi, kirimkan kode tersebut dan jumlah yang dibutuhkan agar kami bisa mengecek ketersediaannya.',
      },
    ],
    note: 'Harga grosir mulai 1 pcs berlaku untuk koleksi LOONG JUMP. Untuk tas dengan merek sendiri, minimum pesanan mengikuti kebutuhan produksi.',
    message:
      'Halo tim LOONG JUMP, saya ingin melihat katalog tas untuk toko saya. Boleh minta informasi harga grosir, stok warna, dan ongkir?',
    chat: 'Tanya tim grosir di WhatsApp',
  },
  {
    slug: 'tas-custom-oem',
    navLabel: 'OEM',
    title: 'Tas Custom & OEM untuk Brand Anda | LOONG JUMP',
    description:
      'Kembangkan tas custom dengan logo dan merek Anda bersama LOONG JUMP. Diskusikan bahan, desain, sampel, minimum pesanan, dan jadwal produksi.',
    label: 'Pengembangan koleksi · OEM',
    heading: 'Tas custom untuk',
    emphasis: 'merek Anda.',
    intro:
      'Ceritakan siapa yang akan memakai tas Anda dan apa yang perlu dibawa. Dari situ kita bisa membahas bentuk, bahan, hingga letak logo.',
    image: '/images/craft/stitching-detail.webp',
    alt: 'Contoh pengerjaan jahitan komponen tas dengan mesin jahit',
    action: 'Diskusikan desain & sampel',
    hint: 'Minimum pesanan dan jadwal produksi ditentukan sesuai desain, bahan, dan jumlah.',
    secondary: { label: 'Lihat layanan OEM', href: '/#oem' },
    guide: 'Sebelum tas masuk produksi.',
    sections: [
      {
        heading: 'Ceritakan kebutuhan Anda',
        text: 'Tuliskan jenis tas, perkiraan jumlah, dan rencana peluncuran. Belum punya sketsa? Jelaskan model yang Anda bayangkan, termasuk warna dan kemasannya.',
      },
      {
        heading: 'Bahas sampel',
        text: 'Bila perlu sampel untuk menilai ukuran, jahitan, dan fungsi tas, tanyakan biaya, waktu pengerjaan, dan proses revisinya terlebih dahulu.',
      },
      {
        heading: 'Sepakati rincian produksi',
        text: 'Tinjau penawaran, spesifikasi, dan jadwal bersama tim. Ketentuan mulai 1 pcs khusus untuk koleksi LOONG JUMP. Minimum pesanan OEM dibahas per desain.',
      },
    ],
    note: `Tim teknis kami memiliki ${siteConfig.teamExperienceYears} tahun pengalaman dalam pembuatan tas dan produk kulit. Jika sudah ada gambar referensi atau logo, Anda bisa membagikannya saat berdiskusi dengan tim.`,
    message:
      'Halo tim LOONG JUMP, saya ingin membuat tas untuk merek sendiri. Boleh kita bahas pilihan bahan, pembuatan sampel, dan minimum pesanan?',
    chat: 'Bahas proyek OEM di WhatsApp',
  },
  {
    slug: 'pabrik-tas-yogyakarta',
    navLabel: 'Pabrik',
    title: 'Pabrik Tas di Sleman, Yogyakarta | LOONG JUMP',
    description:
      'Kenali pabrik tas LOONG JUMP di Sleman, Yogyakarta. Informasi lokasi, pengalaman tim, layanan grosir dan OEM, serta cara mengatur kunjungan.',
    label: 'LOONG JUMP · Indonesia',
    heading: 'Pabrik tas di',
    emphasis: 'Sleman, Yogyakarta.',
    intro: `Kami telah melayani lebih dari ${siteConfig.storesServedMoreThan} toko ritel dan grosir di Indonesia. Pilih tas untuk etalase, tanyakan stok untuk pesanan ulang, atau bahas produksi dengan merek Anda.`,
    image: '/images/craft/workshop-overview.webp',
    alt: 'Contoh ruang produksi dengan deretan meja kerja dan mesin jahit',
    action: 'Minta penawaran grosir',
    hint: 'Koleksi LOONG JUMP mulai 1 pcs. Minimum pesanan OEM dibahas terpisah.',
    secondary: { label: 'Lihat proses pembuatan tas', href: '/#pabrik' },
    guide: 'Kenali tim di balik koleksi.',
    sections: [
      {
        heading: 'Produksi di Sleman',
        text: `${siteConfig.factoryCompanyName} mengelola pabrik seluas ${siteConfig.factoryAreaM2.toLocaleString('id-ID')} m² di ${siteConfig.factoryLocation}. Di sini kami menangani produksi, pemeriksaan kualitas, dan pengemasan.`,
      },
      {
        heading: 'Pengembangan produk',
        text: `Tim teknis kami memiliki ${siteConfig.teamExperienceYears} tahun pengalaman dalam pembuatan tas dan produk kulit. Bahas bahan, detail jahitan, dan kebutuhan sampel untuk koleksi Anda.`,
      },
      {
        heading: 'Kunjungan dengan janji',
        text: 'Sampaikan tujuan kunjungan, tanggal, dan jumlah tamu. Konfirmasikan waktu dan lokasi dengan tim kami sebelum berangkat. Kantor penjualan berada di Jakarta Barat.',
      },
    ],
    note: `Pabrik kami berlokasi di ${siteConfig.factoryAddress}, Indonesia.`,
    message:
      'Halo tim LOONG JUMP, saya ingin mengatur kunjungan ke pabrik di Sleman. Boleh saya cek jadwal dan lokasi pertemuan?',
    chat: 'Atur kunjungan lewat WhatsApp',
  },
];
