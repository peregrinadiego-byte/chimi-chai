export interface GeneratorDims {
  largo: number;
  ancho: number;
  alto: number;
  piezas: number;
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Subtotal de una fila de generador según la unidad del concepto. */
export function calculateGeneratorRowSubtotal(unit: string, row: GeneratorDims): number {
  const u = (unit || '').toUpperCase();
  const largo = num(row.largo);
  const ancho = num(row.ancho);
  const alto = num(row.alto);
  const piezas = num(row.piezas);
  let result: number;
  if (u === 'M3') result = largo * ancho * alto * piezas;
  else if (u === 'M2') result = largo * ancho * piezas;
  else if (u === 'M' || u === 'ML') result = largo * piezas;
  else result = piezas * (largo > 0 ? largo : 1);
  return Number(result.toFixed(3));
}

export function getGeneratorTemplateLabel(unit: string): string {
  const u = (unit || '').toUpperCase();
  if (u === 'M3') return 'Volumen (L × A × H × Pzas)';
  if (u === 'M2') return 'Superficie (L × A × Pzas)';
  if (u === 'M' || u === 'ML') return 'Lineal (L × Pzas)';
  return 'Conteo / Factor (Pzas × L)';
}

/** Escapa una celda CSV y neutraliza inyección de fórmulas. */
export function escapeCsvCell(value: string | number | undefined | null): string {
  let s = value === undefined || value === null ? '' : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
