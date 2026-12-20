// The same choices are used by the public form and the API. Missing answers
// stay missing: an unspecified budget or sample request must not become zero/no.
export const oemChoices = {
  bagType: {
    label: 'Jenis tas',
    options: [
      'Tote bag',
      'Tas bahu',
      'Tas selempang',
      'Tas jinjing',
      'Ransel',
      'Tas travel',
      'Pouch',
      'Lainnya',
    ],
  },
  projectStage: {
    label: 'Tahap desain',
    options: [
      'Baru ada ide',
      'Modifikasi model',
      'Desain sendiri',
      'Sudah ada sampel',
    ],
  },
  sample: {
    label: 'Sampel',
    options: ['Ingin sampel', 'Bahas dulu', 'Tanpa sampel'],
  },
};

export type OemBrief = Partial<
  Record<keyof typeof oemChoices | 'budgetIdr', string>
>;

export const budgetPattern = String.raw`(?:[1-9][0-9]{0,8}|[1-9][0-9]{0,2}(?:\.[0-9]{3}){1,2})`;

export function parseOemBrief(raw: unknown): OemBrief | undefined {
  if (raw === undefined) return;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Detail proyek OEM tidak valid.');
  const source = raw as Record<string, unknown>;
  const keys = Object.keys(oemChoices) as (keyof typeof oemChoices)[];
  if (Object.keys(source).some((key) => ![...keys, 'budgetIdr'].includes(key)))
    throw new Error('Periksa kembali detail proyek OEM.');
  const brief: OemBrief = {};
  for (const key of keys) {
    const value = source[key];
    if (value === undefined || value === '') continue;
    const { label, options } = oemChoices[key];
    if (typeof value !== 'string' || !options.includes(value))
      throw new Error(`Pilih opsi yang tersedia untuk ${label.toLowerCase()}.`);
    brief[key] = value;
  }
  const amount = source.budgetIdr;
  if (amount !== undefined && amount !== '') {
    if (
      typeof amount !== 'string' ||
      !new RegExp('^' + budgetPattern + '$').test(amount)
    )
      throw new Error('Isi anggaran per tas dalam rupiah, misalnya 150.000.');
    brief.budgetIdr = amount.replaceAll('.', '');
  }
  return Object.keys(brief).length ? brief : undefined;
}

export function formatOemBrief(brief?: OemBrief): string {
  if (!brief) return '';
  const budget = brief.budgetIdr;
  return [
    brief.bagType && `Jenis tas: ${brief.bagType}`,
    brief.projectStage && `Tahap desain: ${brief.projectStage}`,
    brief.sample && `Sampel: ${brief.sample}`,
    budget &&
      new RegExp('^' + budgetPattern + '$').test(budget) &&
      `Anggaran per tas: Rp${Number(budget.replaceAll('.', '')).toLocaleString('id-ID')}`,
  ]
    .filter(Boolean)
    .join('\n');
}
