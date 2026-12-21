'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { OemFields } from './oem-fields';
import { useFormGuard } from './form-guard';
import { trackInquiry, trackSavedInquiry } from './clarity-events';
import { OemReferences, useOemReferences } from './oem-references';
import { formatOemBrief, parseOemBrief, type OemBrief } from '@/lib/oem-brief';
import { ArrowUpRight, CheckCircle2, Minus, Plus, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  getWhatsAppUrl,
  products as initialProducts,
  siteConfig,
  type Product,
  type InquiryTopic,
} from '@/lib/site-content';
import {
  getAnalyticsSession,
  type PublicSettings,
} from '@/components/operations-public';
import {
  composeBusinessInquiry,
  normalizeWhatsApp,
  normalizeQuantityInput,
  type InquiryItem,
} from '@/lib/inquiry';
import {
  buyerTypeLabels,
  buyerTypes,
  isValidContact,
} from '@/lib/lead-validation';
import { pendingInquiry, type PendingInquiry } from '@/lib/browser-request';
import { responsiveImage } from '@/lib/images';

const deliveryOptions = ['Ambil di toko', 'Pengiriman lokal cepat'] as const;
export type DeliveryPreference = '' | (typeof deliveryOptions)[number];

type Props = {
  stockCheck?: 'stock' | 'restock';
  delivery?: DeliveryPreference;
  onDeliveryChange?: (next: DeliveryPreference) => void;
  promotionContext?: string;
  promotionsOnly?: boolean;
  products?: Product[];
  settings?: PublicSettings;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topic: InquiryTopic;
  onTopicChange: (topic: InquiryTopic) => void;
  items: InquiryItem[];
  onItemsChange: (items: InquiryItem[]) => void;
};

// Contact details, project notes and receipt IDs are absent from link attributes.
// Build a prefilled message only when the buyer chooses to open WhatsApp.
function openWhatsApp(event: MouseEvent<HTMLAnchorElement>, text: string) {
  event.preventDefault();
  const url = getWhatsAppUrl(text);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

export function InquiryDialog({
  open,
  onOpenChange,
  topic,
  onTopicChange,
  items,
  onItemsChange,
  products = initialProducts,
  settings,
  promotionContext = '',
  promotionsOnly = false,
  stockCheck,
  delivery = '',
  onDeliveryChange,
}: Props) {
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [country, setCountry] = useState('Indonesia');
  const [modelHint, setModelHint] = useState('');
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [contactType, setContactType] = useState<'WhatsApp' | 'Email'>(
    'WhatsApp',
  );
  const [contacts, setContacts] = useState({ WhatsApp: '', Email: '' });
  const contact = contacts[contactType];
  const [checkContact, setCheckContact] = useState(false);
  const [buyerType, setBuyerType] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [city, setCity] = useState('');
  const [quantities, setQuantities] = useState<
    Partial<Record<InquiryTopic, string>>
  >({});
  const [timelines, setTimelines] = useState<
    Partial<Record<InquiryTopic, string>>
  >({});
  const quantity = quantities[topic] || '';
  const timeline = timelines[topic] || '';
  const setQuantity = (value: string) =>
    setQuantities({ ...quantities, [topic]: value });
  const setTimeline = (value: string) =>
    setTimelines({ ...timelines, [topic]: value });
  const [oem, setOem] = useState<OemBrief>({});
  const references = useOemReferences();
  const isOem = topic === 'OEM & Custom';
  const [notes, setNotes] = useState<Partial<Record<InquiryTopic, string>>>({});
  const note = notes[topic] || '';
  const [status, setStatus] = useState('');
  const [showMessage, setShowMessage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [receipt, setReceipt] = useState<{
    reference: string;
    message: string;
  } | null>(null);
  const guard = useFormGuard('inquiry', open && !receipt);
  useEffect(() => {
    if (open && !receipt) trackInquiry('open', topic);
  }, [open, topic, receipt]);
  const pendingRequest = useRef<PendingInquiry | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const normalizedContact =
    contactType === 'WhatsApp'
      ? normalizeWhatsApp(contact, country)
      : contact.trim();
  const contactInvalid =
    checkContact && !isValidContact(contactType, normalizedContact);
  const deliveryNote =
    topic === 'Grosir' && delivery ? `Pilihan penerimaan: ${delivery}` : '';
  const selectedItems = topic === 'Grosir' ? items : [];
  const inventory =
    topic === 'Grosir' && !promotionsOnly ? stockCheck : undefined;
  const forRestock = inventory === 'restock';
  const stockNote = inventory
    ? [
        forRestock
          ? 'Mohon cek stok untuk pesan ulang.'
          : 'Mohon cek stok warna dan ongkir.',
        modelHint.trim() && `Model / warna: ${modelHint.trim()}`,
      ]
        .filter(Boolean)
        .join(' ')
    : '';
  const purpose = selectedItems.length
    ? 'Mohon harga dan stok model pilihan saya.'
    : 'Mohon katalog dan harga grosir.';
  const context =
    topic === 'Grosir'
      ? [promotionContext || stockNote || purpose, deliveryNote]
          .filter(Boolean)
          .join('\n\n')
      : '';
  const noteLimit = Math.max(0, 1500 - context.length - (context ? 2 : 0));
  const inquiryNote = [context, note].filter(Boolean).join('\n\n');
  const message = [
    name.trim() && `Nama kontak: ${name.trim()}`,
    normalizedContact && `${contactType}: ${normalizedContact}`,
    buyerType && `Jenis usaha: ${buyerTypeLabels[buyerType]}`,
    country && `Negara: ${country}`,
    ...(settings?.extraFields || []).map((f) =>
      customFields[f.id] ? `${f.label}: ${customFields[f.id]}` : '',
    ),
    isOem && formatOemBrief(oem),
    composeBusinessInquiry(
      { topic, items, company, city, quantity, timeline, note: inquiryNote },
      products,
    ),
  ]
    .filter(Boolean)
    .join('\n\n');
  const whatsappUrl = getWhatsAppUrl();
  const channel = contactType === 'Email' ? 'email' : 'WhatsApp';
  const copy = (() => {
    if (receipt)
      return {
        title: 'Permintaan tersimpan.',
        intro: `Tim penjualan akan menindaklanjuti permintaan Anda melalui ${channel}.`,
      };
    if (promotionsOnly)
      return {
        title: 'Cek stok & ongkir promo',
        intro:
          'Isi kontak dan kota tujuan untuk mengecek pilihan dan ongkir sebelum memesan.',
        submit: 'Kirim permintaan promo',
      };
    if (inventory)
      return {
        title: forRestock ? 'Cek stok untuk pesan ulang' : 'Cek stok & ongkir',
        intro:
          'Sebutkan model yang dicari. Tim kami akan mengecek stok warna dan biaya kirim ke kota Anda.',
        submit: 'Minta info stok & ongkir',
      };
    const intro =
      settings?.formIntro &&
      settings.formIntro !== 'Isi kontak dan kebutuhan pembelian Anda.'
        ? settings.formIntro
        : '';
    if (topic === 'OEM & Custom')
      return {
        title: 'Diskusikan proyek OEM',
        intro:
          intro ||
          'Mulai dari ide atau contoh tas. Tim kami akan membahas desain, minimum pesanan, dan biaya sampel.',
        submit: 'Konsultasikan desain saya',
      };
    const title =
      settings?.formTitle && settings.formTitle !== 'Minta penawaran.'
        ? settings.formTitle
        : '';
    if (selectedItems.length)
      return {
        title: title || 'Harga & stok pilihan Anda',
        intro:
          intro ||
          `Cek harga dan warna lewat ${channel}. Jumlah per model bisa Anda ubah di bawah.`,
        submit: 'Minta harga & stok',
      };
    return {
      title: title || 'Katalog & harga grosir',
      intro:
        intro ||
        `Dapatkan katalog dan harga lewat ${channel}. Tidak perlu memilih model dulu.`,
      submit: 'Minta Katalog & Harga',
    };
  })();

  useEffect(() => {
    if (showMessage) {
      messageRef.current?.focus();
      messageRef.current?.select();
    }
  }, [showMessage]);

  function updateQuantity(id: string, value: string) {
    onItemsChange(
      items.map((item) =>
        item.productId === id
          ? { ...item, quantity: normalizeQuantityInput(value) }
          : item,
      ),
    );
  }
  function resetInquiry() {
    setReceipt(null);
    onDeliveryChange?.('');
    setName('');
    setContacts({ WhatsApp: '', Email: '' });
    setCheckContact(false);
    setCompany('');
    setCity('');
    setBuyerType('');
    setQuantities({});
    setTimelines({});
    setOem({});
    references.reset();
    setNotes({});
    setConsent(false);
    setStatus('');
    setShowMessage(false);
    pendingRequest.current = null;
    if (topic === 'Grosir') onItemsChange([]);
    setModelHint('');
    setCustomFields({});
    setCountry('Indonesia');
  }
  async function submitInquiry() {
    if (submittingRef.current || !guard.ready) return;
    if (!isValidContact(contactType, normalizedContact)) {
      setCheckContact(true);
      document.getElementById('lead-contact')?.focus();
      return;
    }
    if (topic === 'OEM & Custom' && note.trim().length < 10) {
      setStatus('Ceritakan kebutuhan OEM Anda (minimal 10 karakter).');
      document.getElementById('lead-note')?.focus();
      return;
    }
    if (note.length > noteLimit) {
      setStatus(
        `Persingkat catatan sebanyak ${note.length - noteLimit} karakter agar pilihan Anda dapat disimpan.`,
      );
      document
        .getElementById('lead-note')
        ?.closest('details')
        ?.setAttribute('open', '');
      document.getElementById('lead-note')?.focus();
      return;
    }
    if (isOem && (references.busy || references.error)) {
      document.getElementById('oem-dismiss')?.focus();
      return;
    }
    let brief: OemBrief | undefined;
    try {
      if (isOem) brief = parseOemBrief(oem);
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : 'Periksa detail proyek Anda.',
      );
      document
        .getElementById('oem-budget')
        ?.closest('details')
        ?.setAttribute('open', '');
      document.getElementById('oem-budget')?.focus();
      return;
    }
    trackInquiry('submit', topic);
    submittingRef.current = true;
    setSubmitting(true);
    setStatus('');
    const details = {
      topic,
      name: name.trim(),
      contactType,
      contact: normalizedContact,
      company,
      buyerType,
      city: city.trim(),
      country,
      customFields,
      analyticsSession: getAnalyticsSession(),
      quantity: selectedItems.length ? '' : quantity,
      timeline,
      note: inquiryNote,
      ...(brief && { oem: brief }),
      ...(isOem &&
        references.images.length > 0 && { oemImages: references.payload }),
      items: selectedItems,
      consent,
      website,
    };
    const abort = new AbortController();
    const timeout = window.setTimeout(() => abort.abort(), 20000);
    try {
      pendingRequest.current = pendingInquiry(pendingRequest.current, details);
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...('oemImages' in details && details.oemImages?.length
            ? { 'X-LJ-References': '1' }
            : {}),
        },
        body: JSON.stringify({
          ...details,
          requestKey: pendingRequest.current.key,
          turnstileToken: guard.token,
        }),
        signal: abort.signal,
      });
      const result = (await response.json()) as {
        reference?: string;
        error?: string;
      };
      if (!response.ok && typeof result?.error === 'string' && result.error) {
        trackInquiry('error', topic);
        setStatus(result.error);
        return;
      }
      if (
        !response.ok ||
        typeof result?.reference !== 'string' ||
        !result.reference.trim()
      )
        throw new Error('Missing receipt');
      setReceipt({ reference: result.reference, message });
      void trackSavedInquiry(result.reference, topic);
      trackInquiry('success', topic);
      setShowMessage(false);
    } catch {
      trackInquiry('error', topic);
      setStatus(
        'Belum mendapat konfirmasi penyimpanan. Periksa koneksi dan coba lagi. Isian Anda tetap tersedia. Anda juga dapat menghubungi kami via WhatsApp.',
      );
    } finally {
      guard.renew();
      window.clearTimeout(timeout);
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const noteField = (
    <label className="inquiry-note" htmlFor="lead-note">
      {isOem ? 'Ceritakan ide tas Anda' : 'Kebutuhan Anda'}{' '}
      <span>{isOem ? '* (minimal 10 karakter)' : '(opsional)'}</span>
      <Textarea
        id="lead-note"
        required={topic === 'OEM & Custom'}
        minLength={topic === 'OEM & Custom' ? 10 : undefined}
        value={note}
        onChange={(e) => setNotes({ ...notes, [topic]: e.target.value })}
        placeholder={
          topic === 'OEM & Custom'
            ? 'Contoh: Tote kanvas warna krem dengan bordir logo toko.'
            : 'Pilihan warna, kebutuhan toko, sampel, atau permintaan rekomendasi…'
        }
        maxLength={noteLimit}
        rows={3}
      />
    </label>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submittingRef.current) return;
        if (!next) setStatus('');
        if (!next && receipt) resetInquiry();
        onOpenChange(next);
      }}
    >
      <DialogContent
        data-clarity-mask="true"
        className="inquiry-dialog wholesale-inquiry"
        initialFocus={false}
      >
        <DialogHeader>
          <p className="eyebrow">LOONG JUMP · TIM PENJUALAN</p>
          <DialogTitle className="inquiry-title">{copy.title}</DialogTitle>
          <DialogDescription className="inquiry-description">
            {copy.intro}
          </DialogDescription>
        </DialogHeader>
        {receipt ? (
          <section className="inquiry-success" aria-live="polite">
            <CheckCircle2 size={36} />
            <p className="eyebrow">NOMOR PERMINTAAN</p>
            <strong className="receipt-number">{receipt.reference}</strong>
            <p>
              Simpan nomor ini untuk tindak lanjut.
              <br />
              Kontak Anda: <strong>{normalizedContact}</strong>
            </p>
            <p>
              {topic === 'OEM & Custom'
                ? 'Tim kami akan membahas desain, minimum pesanan, dan kebutuhan sampel dengan Anda.'
                : 'Tim kami akan mengonfirmasi harga, stok, dan pilihan pengiriman.'}{' '}
              Permintaan ini belum menjadi pesanan.
            </p>
            {isOem && references.images.length > 0 && (
              <p>
                {references.images.length} gambar referensi tersimpan bersama
                permintaan ini.
              </p>
            )}
            <a
              className="button button-primary"
              href={whatsappUrl || undefined}
              onClick={(event) =>
                openWhatsApp(
                  event,
                  `Nomor permintaan: ${receipt.reference}\n\n${receipt.message}`,
                )
              }
              target="_blank"
              rel="noreferrer"
            >
              Lanjut diskusi di WhatsApp <ArrowUpRight size={18} />
            </a>
            <p className="inquiry-privacy">
              Permintaan sudah disimpan. WhatsApp bersifat opsional; pesan baru
              terkirim setelah Anda mengirimnya di WhatsApp.
            </p>
            <button className="text-link" onClick={resetInquiry}>
              Buat permintaan baru <ArrowUpRight size={16} />
            </button>
          </section>
        ) : (
          <form
            className="inquiry-form"
            onChangeCapture={() => setStatus('')}
            onInvalidCapture={(event) => {
              const section = (event.target as HTMLElement).closest('details');
              if (section) section.open = true;
            }}
            onSubmit={(event) => {
              event.preventDefault();
              void submitInquiry();
            }}
          >
            <fieldset className="inquiry-details" disabled={submitting}>
              <legend className="sr-only">
                Kontak dan kebutuhan pengadaan
              </legend>
              {!promotionsOnly && (
                <fieldset className="inquiry-topic">
                  <legend className="sr-only">Jenis konsultasi</legend>
                  {(['Grosir', 'OEM & Custom'] as const).map((value) => (
                    <label
                      key={value}
                      className={topic === value ? 'is-active' : ''}
                    >
                      <input
                        type="radio"
                        name="inquiry-topic"
                        value={value}
                        checked={topic === value}
                        onChange={() => onTopicChange(value)}
                      />
                      <span>{value}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              {inventory && (
                <label className="restock-model" htmlFor="lead-model">
                  Kode model atau warna <span>(opsional)</span>
                  <Input
                    id="lead-model"
                    value={modelHint}
                    onChange={(event) => setModelHint(event.target.value)}
                    maxLength={140}
                    placeholder="Contoh: tas jinjing cokelat, 6 pcs"
                  />
                </label>
              )}
              <div className="inquiry-fields lead-essential-fields">
                <div className="lead-contact-field">
                  <div className="contact-label-row">
                    <label htmlFor="lead-contact">
                      {contactType === 'WhatsApp'
                        ? 'Nomor WhatsApp'
                        : 'Alamat email'}{' '}
                      <span>*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setStatus('');
                        setContactType(
                          contactType === 'WhatsApp' ? 'Email' : 'WhatsApp',
                        );
                        setCheckContact(false);
                      }}
                    >
                      {contactType === 'WhatsApp'
                        ? 'Gunakan email'
                        : 'Gunakan WhatsApp'}
                    </button>
                  </div>
                  <Input
                    id="lead-contact"
                    name={contactType === 'Email' ? 'email' : 'tel'}
                    required
                    type={contactType === 'Email' ? 'email' : 'tel'}
                    value={contact}
                    onChange={(e) =>
                      setContacts({
                        ...contacts,
                        [contactType]: e.target.value,
                      })
                    }
                    onBlur={() => setCheckContact(Boolean(contact))}
                    aria-invalid={contactInvalid}
                    placeholder={
                      contactType === 'Email'
                        ? 'nama@perusahaan.com'
                        : '0812 3456 7890'
                    }
                    autoComplete={contactType === 'Email' ? 'email' : 'tel'}
                    minLength={contactType === 'WhatsApp' ? 8 : undefined}
                    maxLength={160}
                    aria-describedby="lead-contact-help"
                  />
                  <p
                    id="lead-contact-help"
                    aria-live="polite"
                    className={
                      contactInvalid ? 'field-hint inquiry-error' : 'field-hint'
                    }
                  >
                    {contactInvalid
                      ? contactType === 'WhatsApp'
                        ? 'Periksa nomor WhatsApp. Contoh 0812 3456 7890 atau +62 812 3456 7890.'
                        : 'Periksa alamat email. Contoh nama@perusahaan.com.'
                      : contactType === 'WhatsApp'
                        ? country.trim().toLowerCase() === 'indonesia'
                          ? 'Nomor Indonesia: 08…, 628… atau +628…'
                          : 'Sertakan kode negara, contoh +60…'
                        : 'Katalog dan penawaran akan ditindaklanjuti melalui email.'}
                  </p>
                </div>
                <fieldset
                  id="lead-buyer-type"
                  className="lead-options lead-buyer-type"
                >
                  <legend>
                    Jenis usaha <span>(opsional)</span>
                  </legend>
                  <div>
                    {buyerTypes.map((value) => (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={buyerType === value}
                        onClick={() => {
                          setStatus('');
                          setBuyerType(buyerType === value ? '' : value);
                        }}
                      >
                        {buyerTypeLabels[value]}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label htmlFor="lead-name">
                  Nama kontak <span>*</span>
                  <Input
                    id="lead-name"
                    pattern=".*\S.*"
                    title="Masukkan nama kontak Anda."
                    name="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Anda"
                    autoComplete="name"
                    maxLength={100}
                  />
                </label>
                <label htmlFor="lead-city">
                  Kota toko / tujuan <span>*</span>
                  <Input
                    id="lead-city"
                    pattern=".*\S.*"
                    title="Masukkan kota toko atau tujuan pengiriman."
                    name="city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Surabaya"
                    autoComplete="address-level2"
                    maxLength={100}
                  />
                </label>
              </div>
              {topic === 'Grosir' && onDeliveryChange && (
                <fieldset className="lead-options lead-fulfillment">
                  <legend>
                    Penerimaan pesanan <span>(opsional)</span>
                  </legend>
                  <div>
                    {deliveryOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={delivery === option}
                        onClick={() => {
                          setStatus('');
                          onDeliveryChange(delivery === option ? '' : option);
                        }}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  {delivery && (
                    <output className="field-hint">
                      {delivery === 'Ambil di toko'
                        ? 'Tim penjualan akan mengonfirmasi lokasi dan jadwal pengambilan.'
                        : 'Tim penjualan akan mengecek jangkauan, biaya, dan estimasi pengiriman.'}
                    </output>
                  )}
                </fieldset>
              )}
              {settings?.extraFields.length ? (
                <div className="extra-inquiry-fields">
                  {settings.extraFields.map((f) => (
                    <label key={f.id} htmlFor={`lead-extra-${f.id}`}>
                      {f.label}
                      {f.required ? ' *' : ' (opsional)'}
                      <Input
                        id={`lead-extra-${f.id}`}
                        value={customFields[f.id] || ''}
                        onChange={(e) =>
                          setCustomFields((old) => ({
                            ...old,
                            [f.id]: e.target.value,
                          }))
                        }
                        required={f.required}
                        maxLength={500}
                      />
                    </label>
                  ))}
                </div>
              ) : null}
              {selectedItems.length > 0 && (
                <details className="inquiry-disclosure inquiry-selection">
                  <summary>
                    {selectedItems.length} model dipilih · lihat / ubah jumlah
                    <span className="quote-model-summary">
                      {selectedItems
                        .slice(0, 3)
                        .map(
                          (item) =>
                            `${item.productId.toUpperCase()} × ${item.quantity || '…'}`,
                        )
                        .join(' · ')}
                      {selectedItems.length > 3 &&
                        ` +${selectedItems.length - 3}`}
                    </span>
                  </summary>
                  <div className="disclosure-content">
                    <div className="selection-heading">
                      <p>{selectedItems.length} model dipilih</p>
                      <button type="button" onClick={() => onItemsChange([])}>
                        Hapus semua
                      </button>
                    </div>
                    {selectedItems.map((item) => {
                      const product = products.find(
                        (p) => p.id === item.productId,
                      );
                      if (!product) return null;
                      return (
                        <div className="selection-row" key={item.productId}>
                          {product.image && (
                            // oxlint-disable-next-line next/no-img-element -- Uses the pre-encoded WebP srcset, including custom catalog URLs.
                            <img
                              {...responsiveImage(product.image, '62px')}
                              width="62"
                              height="62"
                              alt=""
                            />
                          )}
                          <div className="selection-item-copy">
                            <h3>{product.name}</h3>
                            <div className="quantity-control">
                              <button
                                type="button"
                                aria-label={`Kurangi jumlah ${product.name}`}
                                disabled={Number(item.quantity) <= 1}
                                onClick={() =>
                                  updateQuantity(
                                    item.productId,
                                    String(
                                      Math.max(1, Number(item.quantity) - 1),
                                    ),
                                  )
                                }
                              >
                                <Minus size={14} />
                              </button>
                              <Input
                                aria-label={`Jumlah ${product.name} dalam pcs`}
                                type="number"
                                inputMode="numeric"
                                required
                                min="1"
                                max="1000000"
                                step="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateQuantity(item.productId, e.target.value)
                                }
                              />
                              <button
                                type="button"
                                aria-label={`Tambah jumlah ${product.name}`}
                                disabled={Number(item.quantity) >= 1000000}
                                onClick={() =>
                                  updateQuantity(
                                    item.productId,
                                    String(
                                      Math.min(
                                        1000000,
                                        Number(item.quantity) + 1,
                                      ),
                                    ),
                                  )
                                }
                              >
                                <Plus size={14} />
                              </button>
                              <span>pcs</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="remove-selection"
                            aria-label={`Hapus ${product.name} dari daftar`}
                            onClick={() =>
                              onItemsChange(
                                items.filter(
                                  (row) => row.productId !== item.productId,
                                ),
                              )
                            }
                          >
                            <X size={17} />
                          </button>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      className="text-link continue-selection"
                      onClick={() => {
                        onOpenChange(false);
                        const collection = document.getElementById('koleksi');
                        if (collection) collection.scrollIntoView();
                        else window.location.assign('/#koleksi');
                      }}
                    >
                      Tambah pilihan dari koleksi <ArrowUpRight size={16} />
                    </button>
                  </div>
                </details>
              )}
              {isOem && (
                <>
                  {noteField}
                  <OemReferences draft={references} />
                  <OemFields
                    brief={oem}
                    onChange={setOem}
                    quantity={quantity}
                    onQuantity={setQuantity}
                    timeline={timeline}
                    onTimeline={setTimeline}
                  />
                </>
              )}
              <details className="inquiry-disclosure">
                <summary>
                  {isOem ? 'Detail usaha' : 'Detail usaha & pesanan'}{' '}
                  <span>(opsional)</span>
                </summary>
                <div className="disclosure-content">
                  <div className="inquiry-fields">
                    <label htmlFor="lead-company">
                      {topic === 'Grosir' ? 'Nama toko' : 'Nama perusahaan'}{' '}
                      <span>(opsional)</span>
                      <Input
                        id="lead-company"
                        name="organization"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Nama toko Anda"
                        autoComplete="organization"
                        maxLength={120}
                      />
                    </label>
                    {!isOem && !selectedItems.length && (
                      <label htmlFor="lead-quantity">
                        Perkiraan jumlah <span>(pcs, opsional)</span>
                        <Input
                          id="lead-quantity"
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="1000000"
                          step="1"
                          value={quantity}
                          onChange={(e) =>
                            setQuantity(normalizeQuantityInput(e.target.value))
                          }
                          placeholder="Contoh: 50"
                        />
                      </label>
                    )}
                    {!isOem && (
                      <label htmlFor="lead-timeline">
                        Target waktu <span>(opsional)</span>
                        <Input
                          id="lead-timeline"
                          value={timeline}
                          onChange={(e) => setTimeline(e.target.value)}
                          placeholder="Bulan / rencana kebutuhan"
                          maxLength={100}
                        />
                      </label>
                    )}
                    <label htmlFor="lead-country">
                      Negara / wilayah
                      <Input
                        id="lead-country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        maxLength={80}
                        autoComplete="country-name"
                      />
                    </label>
                  </div>
                  {topic === 'Grosir' && noteField}
                </div>
              </details>
              {topic === 'Grosir' && promotionContext && (
                <p className="inquiry-note">{promotionContext}</p>
              )}
              <label
                className="inquiry-trap"
                aria-hidden="true"
                htmlFor="lead-trap"
              >
                Website
                <Input
                  id="lead-trap"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </label>
            </fieldset>
            <aside className="inquiry-review" aria-label="Ringkasan konsultasi">
              <div className="quote-summary">
                <p className="eyebrow">PERMINTAAN ANDA</p>
                <h3>
                  {topic === 'OEM & Custom'
                    ? 'Pengembangan OEM'
                    : selectedItems.length
                      ? `${selectedItems.length} model · ${selectedItems.reduce((total, item) => total + (Number(item.quantity) || 0), 0).toLocaleString('id-ID')} pcs`
                      : promotionsOnly
                        ? 'Penawaran promo'
                        : inventory
                          ? forRestock
                            ? 'Pesan ulang'
                            : 'Cek stok'
                          : 'Rekomendasi & katalog'}
                </h3>
                <p>
                  {topic === 'Grosir'
                    ? inventory
                      ? 'Konfirmasi stok warna dan ongkir ke kota Anda.'
                      : 'Harga per model, pilihan warna, dan pengiriman ke kota toko Anda.'
                    : 'Penawaran disiapkan sesuai kebutuhan proyek Anda.'}
                </p>
              </div>
              <p className="inquiry-recipient">
                <strong>{siteConfig.salesCompanyName}</strong>
                <span>
                  {siteConfig.salesContactName} · {siteConfig.phoneDisplay}
                </span>
              </p>
              <p className="lead-service-time">
                Jam layanan tim penjualan
                <br />
                {siteConfig.serviceHours}
              </p>
              {guard.field}
              <label className="inquiry-consent">
                <input
                  type="checkbox"
                  required
                  disabled={submitting}
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  Saya setuju LOONG JUMP menyimpan data ini dan menghubungi saya
                  terkait permintaan ini.{' '}
                  <a href="/privasi" target="_blank" rel="noreferrer">
                    Privasi
                  </a>
                </span>
              </label>
              {/* The legacy GTM click selector counted attempts as quotes.
                  Only a saved receipt may report a quote. */}
              <button
                className="button button-primary lead-request-submit"
                type="submit"
                disabled={
                  submitting || !guard.ready || (isOem && references.busy)
                }
              >
                {submitting
                  ? 'Menyimpan permintaan…'
                  : isOem && references.busy
                    ? 'Menyiapkan gambar…'
                    : copy.submit}{' '}
                <ArrowUpRight size={18} />
              </button>
              {status && (
                <p className="copy-status inquiry-error" role="alert">
                  {status}
                </p>
              )}
              <p className="inquiry-privacy">
                Tanpa pembayaran. Nomor permintaan muncul setelah berhasil
                disimpan.
              </p>
              <button
                className="message-preview-toggle"
                type="button"
                aria-expanded={showMessage}
                aria-controls="inquiry-message-preview"
                onClick={() => setShowMessage(!showMessage)}
              >
                {showMessage
                  ? 'Sembunyikan pesan'
                  : 'Tinjau pesan sebelum mengirim'}
              </button>
              {showMessage && (
                <label
                  htmlFor="lead-message"
                  className="manual-copy"
                  id="inquiry-message-preview"
                >
                  Pesan konsultasi
                  <Textarea
                    id="lead-message"
                    ref={messageRef}
                    readOnly
                    value={message}
                    rows={7}
                  />
                </label>
              )}
              {whatsappUrl && (
                <a
                  className="inquiry-direct-chat"
                  href={whatsappUrl}
                  onClick={(event) => openWhatsApp(event, message)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ingin chat langsung? Buka WhatsApp <ArrowUpRight size={14} />
                </a>
              )}
            </aside>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
