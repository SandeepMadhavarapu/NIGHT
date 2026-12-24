export type SampleProduct = {
  code: string;
  name: string;
  strength: string;
  bottleText: string;
};

const SAMPLE_PRODUCTS: SampleProduct[] = [
  { code: "99999000101", name: "Furosemide", strength: "20 mg", bottleText: "FUROSEMIDE 20 MG" },
  { code: "99999000201", name: "Furosemide", strength: "40 mg", bottleText: "FUROSEMIDE 40 MG" },
  { code: "99999000301", name: "Lisinopril", strength: "10 mg", bottleText: "LISINOPRIL 10 MG" },
  { code: "99999000401", name: "Metformin", strength: "500 mg", bottleText: "METFORMIN 500 MG" },
  { code: "99999000501", name: "Ibuprofen", strength: "200 mg", bottleText: "IBUPROFEN 200 MG" },
  { code: "99999000601", name: "Lasix", strength: "40 mg", bottleText: "LASIX 40 MG" },
];

export function lookupSampleCode(code: string): SampleProduct | null {
  const digits = code.replace(/\D/g, "");
  return SAMPLE_PRODUCTS.find((item) => item.code === digits) ?? null;
}

export function sampleProducts(): SampleProduct[] {
  return SAMPLE_PRODUCTS.map((item) => ({ ...item }));
}
