'use client';

import { useState } from 'react';
import { ArrowUpRight, CirclePlay } from 'lucide-react';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { responsiveImage } from '@/lib/images';
import { siteConfig } from '@/lib/site-content';

const films = [
  {
    id: 'stitching-detail',
    number: '01',
    tab: 'Jahitan',
    title: 'Ketelitian dalam setiap jahitan.',
    description:
      'Lihat dari dekat gerakan tangan dan proses penyambungan komponen tas.',
    label: 'DETAIL JAHITAN',
  },
  {
    id: 'production-line',
    number: '02',
    tab: 'Perakitan',
    title: 'Dari komponen menjadi bentuk.',
    description: 'Cuplikan pengerjaan komponen pada meja produksi.',
    label: 'PROSES PENGERJAAN',
  },
  {
    id: 'workshop-overview',
    number: '03',
    tab: 'Ruang produksi',
    title: 'Melihat proses lebih luas.',
    description: 'Sudut pandang menyeluruh pada aktivitas di ruang produksi.',
    label: 'SUASANA PRODUKSI',
  },
];

const processNote =
  'Contoh proses pembuatan tas. Video tanpa suara dan tanpa informasi lokasi.';

export function ProcessVideos({ onInquiry }: { onInquiry: () => void }) {
  const [active, setActive] = useState(0);
  const film = films[active];
  return (
    <Dialog>
      <DialogTrigger>
        <CirclePlay aria-hidden="true" />
        <span>
          <strong>Lihat proses produksi</strong>
          <small>Tonton {films.length} video singkat</small>
        </span>
      </DialogTrigger>
      <DialogContent className="atelier-screening">
        <DialogTitle>Proses pembuatan tas</DialogTitle>
        <video
          key={film.id}
          autoPlay
          controls
          playsInline
          muted
          poster={responsiveImage(`/images/craft/${film.id}.webp`, '100vw').src}
          aria-label={film.title}
          src={`/videos/craft/${film.id}.mp4`}
        >
          Browser Anda tidak mendukung video.
        </video>
        <fieldset className="atelier-scenes" aria-label="Pilih video">
          {films.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={active === index}
              onClick={() => setActive(index)}
            >
              {item.tab}
            </button>
          ))}
        </fieldset>
        <DialogDescription>{processNote}</DialogDescription>
        <DialogClose className="atelier-request" onClick={onInquiry}>
          Minta Penawaran Pabrik <ArrowUpRight size={17} />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function FactoryGallery({ onInquiry }: { onInquiry: () => void }) {
  return (
    <section
      className="factory-section section-wrap"
      id="pabrik"
      aria-labelledby="factory-heading"
    >
      <div className="factory-heading-row">
        <div>
          <p className="eyebrow">PABRIK SENDIRI · SLEMAN, YOGYAKARTA</p>
          <h2 id="factory-heading">
            Dekat pabriknya.
            <br />
            Dekat mitranya.
          </h2>
        </div>
        <div className="factory-intro">
          <p>
            Pabrik LOONG JUMP di {siteConfig.factoryLocation} dikelola oleh{' '}
            {siteConfig.factoryCompanyName}. Untuk grosir dan pengembangan
            koleksi OEM, hubungi tim penjualan {siteConfig.salesCompanyName}.
          </p>
          <button className="text-link" onClick={onInquiry}>
            Minta Penawaran Pabrik <ArrowUpRight size={17} />
          </button>
        </div>
      </div>
      <dl
        className="factory-facts"
        aria-label="Profil pabrik dan pengalaman tim"
      >
        <div>
          <dt>Luas pabrik</dt>
          <dd>
            <span className="factory-fact-value">
              {siteConfig.factoryAreaM2.toLocaleString('id-ID')}
              <small>m²</small>
            </span>
            <p>Pabrik sendiri di {siteConfig.factoryLocation}.</p>
          </dd>
        </div>
        <div>
          <dt>Pengalaman tim</dt>
          <dd>
            <span className="factory-fact-value">
              {siteConfig.teamExperienceYears}
              <small>tahun</small>
            </span>
            <p>Pengalaman tim teknis dalam pembuatan tas mewah.</p>
          </dd>
        </div>
        <div>
          <dt>Toko yang telah dilayani</dt>
          <dd>
            <span className="factory-fact-value">
              {siteConfig.storesServedMoreThan}
              <small>+</small>
            </span>
            <p>Toko retail dan grosir tas di Indonesia.</p>
          </dd>
        </div>
      </dl>
      <div className="craft-editorial">
        <div className="craft-heading">
          <div>
            <p className="eyebrow">
              <span className="indonesia-accent" aria-hidden="true" /> CERITA DI
              BALIK TAS
            </p>
            <h3>
              Setiap detail,
              <br />
              <em>punya cerita.</em>
            </h3>
          </div>
          <p>
            Kenali proses pengerjaan melalui tiga cuplikan video. Diskusikan
            material, detail, dan kebutuhan koleksi Anda bersama tim kami.
          </p>
        </div>
        <p className="craft-source-note">
          REFERENSI PROSES PRODUKSI · {processNote}
        </p>
        <div className="craft-film-grid">
          {films.map((film) => (
            <figure
              className={`craft-film craft-film-${film.number}`}
              key={film.id}
            >
              <div className="craft-film-media">
                <video
                  controls
                  playsInline
                  muted
                  preload="none"
                  poster={
                    responsiveImage(`/images/craft/${film.id}.webp`, '100vw')
                      .src
                  }
                  aria-label={film.title}
                >
                  <source
                    src={`/videos/craft/${film.id}.mp4`}
                    type="video/mp4"
                  />
                  Browser Anda tidak mendukung video.
                </video>
              </div>
              <figcaption>
                <span className="craft-number">{film.number}</span>
                <div>
                  <p className="eyebrow">{film.label}</p>
                  <h4>{film.title}</h4>
                  <p>{film.description}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="craft-endnote">
          <p>Dari ide Anda, menuju koleksi berikutnya.</p>
          <button className="text-link" onClick={onInquiry}>
            Diskusikan kebutuhan Anda <ArrowUpRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
