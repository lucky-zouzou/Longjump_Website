import { siteConfig } from './site-content';

export const servicePages = [
  {
    slug: 'grosir-tas',
    navLabel: 'Grosir',
    title: 'Grosir Tas Wanita Langsung dari Pabrik | LOONG JUMP',
    description:
      'Cari supplier tas wanita untuk toko, butik, atau reseller? Minta katalog dan harga grosir mulai 1 pcs dari pabrik LOONG JUMP di Sleman, Yogyakarta.',
    label: 'Untuk toko, butik & reseller',
    heading: 'Grosir tas wanita',
    emphasis: 'langsung dari pabrik.',
    intro:
      'Coba model baru di etalase toko Anda dengan harga grosir mulai 1 pcs. Pilih tas bahu, tas selempang, atau tote dari pabrik kami di Sleman, Yogyakarta.',
    image: '/images/hero.jpg',
    alt: 'Detail logo LOONG JUMP pada tas warna krem',
    action: 'Minta Katalog & Harga Grosir',
    hint: 'Terima katalog lewat WhatsApp atau email. Tidak perlu memilih model dulu.',
    secondary: { label: 'Lihat koleksi tas wanita', href: '/#koleksi' },
    guide: 'Dari stok pertama hingga pesan ulang.',
    sections: [
      {
        heading: 'Pilih model untuk dicoba',
        text: 'Simpan beberapa model di katalog lalu tanyakan harga, ukuran, bahan, dan pilihan warna sekaligus.',
      },
      {
        heading: 'Hitung biaya sampai ke toko',
        text: 'Cantumkan jumlah dan kota tujuan, misalnya “6 tas selempang hitam untuk toko di Surabaya”. Tim kami akan mengecek stok dan memperkirakan ongkir.',
      },
      {
        heading: 'Pesan ulang model yang laku',
        text: 'Catat kode model dan warna yang disukai pelanggan. Saat stok menipis, kirimkan kode, warna, dan jumlah yang dibutuhkan untuk mengecek ketersediaan.',
      },
    ],
    note: 'Harga grosir mulai 1 pcs berlaku untuk koleksi LOONG JUMP. Untuk tas dengan merek sendiri, minimum pesanan mengikuti kebutuhan produksi.',
    message:
      'Halo tim LOONG JUMP, saya ingin menambah stok tas wanita untuk toko saya. Boleh minta katalog, harga grosir mulai 1 pcs, dan pilihan warna yang tersedia?',
    chat: 'Tanya tim grosir di WhatsApp',
  },
  {
    slug: 'tas-custom-oem',
    navLabel: 'OEM',
    title: 'Produksi Tas Custom & OEM di Yogyakarta | LOONG JUMP',
    description:
      'Buat tas dengan merek sendiri di pabrik LOONG JUMP, Sleman, Yogyakarta. Konsultasikan desain, biaya sampel, minimum pesanan, dan jadwal produksi OEM.',
    label: 'Produksi OEM · Sleman, Yogyakarta',
    heading: 'Tas custom',
    emphasis: 'untuk merek Anda.',
    intro:
      'Mulai dari ide, foto, atau sketsa tas. Beri tahu kami perkiraan jumlahnya agar tim bisa membahas pilihan bahan, biaya sampel, dan harga produksi.',
    image: '/images/craft/stitching-detail.webp',
    alt: 'Contoh pengerjaan jahitan komponen tas dengan mesin jahit',
    action: 'Konsultasikan Desain & Sampel',
    hint: 'Minimum pesanan mengikuti desain dan bahan. Foto atau sketsa bisa dilampirkan di formulir.',
    secondary: { label: 'Lihat pilihan kustomisasi', href: '/#oem' },
    guide: 'Dari desain hingga produksi.',
    sections: [
      {
        heading: 'Jelaskan desain tas',
        text: 'Sebutkan jenis tas, ukuran, warna, dan letak logo. Belum ada sketsa? Ceritakan siapa yang akan memakai tas dan apa yang perlu dibawa.',
      },
      {
        heading: 'Tanyakan biaya sampel',
        text: 'Bahas waktu pembuatan dan ketentuan revisi. Gunakan sampel untuk memeriksa ukuran, jahitan, dan fungsi setiap saku sebelum menyetujui desain.',
      },
      {
        heading: 'Minta penawaran produksi',
        text: 'Cantumkan jumlah per model, anggaran per tas, dan target tanggal selesai. Konfirmasikan minimum pesanan, harga satuan, dan jadwal bersama tim.',
      },
    ],
    note: `Tim teknis kami memiliki ${siteConfig.teamExperienceYears} tahun pengalaman dalam pembuatan tas dan produk kulit. Untuk merek Anda, minimum produksi dibahas per desain. Harga grosir mulai 1 pcs hanya berlaku untuk koleksi LOONG JUMP.`,
    message:
      'Halo tim LOONG JUMP, saya ingin membuat tas dengan merek sendiri. Boleh kita bahas desain, biaya sampel, minimum pesanan, dan jadwal produksi?',
    chat: 'Bahas proyek OEM di WhatsApp',
  },
  {
    slug: 'pabrik-tas-yogyakarta',
    navLabel: 'Pabrik',
    title: 'Pabrik Tas di Sleman, Yogyakarta | LOONG JUMP',
    description:
      'LOONG JUMP, produsen tas wanita di Sleman, Yogyakarta. Cek lokasi pabrik, atur kunjungan, atau tanyakan harga grosir dan produksi tas dengan merek Anda.',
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
