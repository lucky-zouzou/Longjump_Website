'use client';

import { Input } from '@/components/ui/input';
import { budgetPattern, oemChoices, type OemBrief } from '@/lib/oem-brief';
import { normalizeQuantityInput } from '@/lib/inquiry';
import './oem-fields.css';

type Props = {
  brief: OemBrief;
  onChange: (value: OemBrief) => void;
  quantity: string;
  onQuantity: (value: string) => void;
  timeline: string;
  onTimeline: (value: string) => void;
};

export function OemFields({
  brief,
  onChange,
  quantity,
  onQuantity,
  timeline,
  onTimeline,
}: Props) {
  return (
    <details className="inquiry-disclosure oem-disclosure">
      <summary>
        Jenis tas, jumlah, sampel & anggaran <span>(opsional)</span>
      </summary>
      <div className="disclosure-content">
        <div className="inquiry-fields oem-fields">
          {(['bagType', 'projectStage', 'sample'] as const).map((key) => (
            <label htmlFor={'oem-' + key} key={key}>
              {oemChoices[key].label}
              <select
                id={'oem-' + key}
                value={brief[key] || ''}
                onChange={(event) =>
                  onChange({ ...brief, [key]: event.target.value })
                }
              >
                <option value="">Belum pasti</option>
                {oemChoices[key].options.map((choice) => (
                  <option key={choice}>{choice}</option>
                ))}
              </select>
            </label>
          ))}
          <label htmlFor="lead-quantity">
            Perkiraan jumlah (pcs)
            <Input
              id="lead-quantity"
              type="number"
              inputMode="numeric"
              min="1"
              max="1000000"
              step="1"
              value={quantity}
              onChange={(e) =>
                onQuantity(normalizeQuantityInput(e.target.value))
              }
              placeholder="Contoh 100"
            />
          </label>
          <label htmlFor="oem-budget">
            Anggaran per tas (Rp)
            <Input
              id="oem-budget"
              inputMode="numeric"
              maxLength={11}
              pattern={budgetPattern}
              title="Isi anggaran per tas dalam rupiah, misalnya 150.000."
              value={brief.budgetIdr || ''}
              onChange={(e) =>
                onChange({ ...brief, budgetIdr: e.target.value })
              }
              placeholder="Contoh 150.000"
            />
          </label>
          <label htmlFor="lead-timeline">
            Target waktu
            <Input
              id="lead-timeline"
              value={timeline}
              onChange={(e) => onTimeline(e.target.value)}
              placeholder="Bulan atau tanggal"
              maxLength={100}
            />
          </label>
        </div>
        <p className="field-hint">
          Tim kami akan mengonfirmasi minimum pesanan, biaya sampel, dan jadwal
          produksi sesuai desain Anda.
        </p>
      </div>
    </details>
  );
}
