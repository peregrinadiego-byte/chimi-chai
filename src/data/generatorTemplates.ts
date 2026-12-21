import { Discipline, GeneratorRow, MatrixConcept } from '../types/apu';
import { evaluateFormula } from '../utils/formulaParser';
import { calculateGeneratorRowSubtotal } from '../utils/generatorCalculations';

export interface GeneratorColumn {
  key: string;
  label: string;
  type: 'text' | 'number';
  unit?: string;
  defaultValue?: number | string;
}

export interface GeneratorTemplate {
  id: string;
  name: string;
  shortDesc: string;
  unit: string;
  disciplines: Discipline[];
  keywords: string[];
  columns: GeneratorColumn[];
  rowFormula: string;
  supportsDeductions?: boolean;
  exampleValues: Record<string, number | string>;
}

export const GENERATOR_TEMPLATES: GeneratorTemplate[] = [
  {
    id: 'muro-m2',
    name: 'Muro de block / tabique',
    shortDesc: 'Superficie de muro (L × H × Pzas) con soporte para descuento de vanos.',
    unit: 'M2',
    disciplines: ['arquitectura', 'interiores'],
    keywords: ['muro', 'block', 'tabique', 'mamposteria', 'tablaroca', 'durock', 'cancel'],
    columns: [
      { key: 'eje', label: 'Eje / Tramo', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'alto', label: 'Alto', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'largo * alto * piezas',
    supportsDeductions: true,
    exampleValues: { eje: 'Eje A (1-3)', largo: 6.5, alto: 2.7, piezas: 1 },
  },
  {
    id: 'losa-maciza-m2',
    name: 'Losa / Firme (Superficie)',
    shortDesc: 'Área horizontal (L × A × Pzas) con descuento de huecos o ductos.',
    unit: 'M2',
    disciplines: ['arquitectura', 'urbano'],
    keywords: ['losa', 'firme', 'entrepiso', 'azotea', 'impermeabiliz', 'cimbra'],
    columns: [
      { key: 'eje', label: 'Eje / Zona', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'largo * ancho * piezas',
    supportsDeductions: true,
    exampleValues: { eje: 'Tablero A-B / 1-2', largo: 5.0, ancho: 4.0, piezas: 1 },
  },
  {
    id: 'losa-maciza-m3',
    name: 'Losa / Concreto (Volumen)',
    shortDesc: 'Volumen de concreto (L × A × Espesor × Pzas) con descuento de huecos.',
    unit: 'M3',
    disciplines: ['arquitectura', 'urbano'],
    keywords: ['concreto', 'losa', 'firme', 'colado', 'trabe', 'cadena', 'columna'],
    columns: [
      { key: 'eje', label: 'Eje / Elemento', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'espesor', label: 'Espesor', type: 'number', unit: 'm', defaultValue: 0.12 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'largo * ancho * espesor * piezas',
    supportsDeductions: true,
    exampleValues: { eje: 'Losa azotea', largo: 8.0, ancho: 5.0, espesor: 0.12, piezas: 1 },
  },
  {
    id: 'excavacion-zanja-m3',
    name: 'Excavación de zanja con talud',
    shortDesc: 'Sección trapecial con profundidad inicial/final y talud lateral.',
    unit: 'M3',
    disciplines: ['arquitectura', 'urbano'],
    keywords: ['zanja', 'drenaje', 'tuberia', 'hidraulica', 'sanitaria', 'acometida', 'trinchera'],
    columns: [
      { key: 'tramo', label: 'Tramo', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho_fondo', label: 'Ancho fondo', type: 'number', unit: 'm', defaultValue: 0.6 },
      { key: 'prof_ini', label: 'Prof. ini', type: 'number', unit: 'm', defaultValue: 1.0 },
      { key: 'prof_fin', label: 'Prof. fin', type: 'number', unit: 'm', defaultValue: 1.2 },
      { key: 'talud', label: 'Talud (H:V)', type: 'number', defaultValue: 0 },
    ],
    rowFormula: 'largo * (ancho_fondo + talud * (prof_ini + prof_fin) / 2) * ((prof_ini + prof_fin) / 2)',
    supportsDeductions: false,
    exampleValues: { tramo: 'Pozo 1 - Pozo 2', largo: 25, ancho_fondo: 0.8, prof_ini: 1.2, prof_fin: 1.6, talud: 0.25 },
  },
  {
    id: 'excavacion-cepa-m3',
    name: 'Excavación en cepa / zapata',
    shortDesc: 'Volumen prismático de excavación por zapata o cepa.',
    unit: 'M3',
    disciplines: ['arquitectura'],
    keywords: ['excavacion', 'cepa', 'zapata', 'cimentacion', 'relleno', 'plantilla'],
    columns: [
      { key: 'eje', label: 'Eje / Zapata', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'prof', label: 'Profundidad', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'largo * ancho * prof * piezas',
    supportsDeductions: true,
    exampleValues: { eje: 'Z-1 (Eje A-1)', largo: 1.5, ancho: 1.5, prof: 1.2, piezas: 4 },
  },
  {
    id: 'acabado-muros-m2',
    name: 'Acabado en muros por local',
    shortDesc: 'Perímetro del local por altura: 2×(L+A)×H con descuento de puertas/ventanas.',
    unit: 'M2',
    disciplines: ['interiores', 'arquitectura'],
    keywords: ['aplanado', 'pintura', 'yeso', 'pasta', 'recubrimiento', 'azulejo', 'lambrin', 'papel tapiz'],
    columns: [
      { key: 'local', label: 'Local / Espacio', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'alto', label: 'Alto', type: 'number', unit: 'm', defaultValue: 2.7 },
      { key: 'piezas', label: 'Locales', type: 'number', defaultValue: 1 },
    ],
    rowFormula: '2 * (largo + ancho) * alto * piezas',
    supportsDeductions: true,
    exampleValues: { local: 'Recámara Principal', largo: 4.2, ancho: 3.8, alto: 2.7, piezas: 1 },
  },
  {
    id: 'piso-plafon-m2',
    name: 'Piso / Plafón por local',
    shortDesc: 'Superficie interior de piso o plafón por local (L × A × Pzas).',
    unit: 'M2',
    disciplines: ['interiores', 'arquitectura'],
    keywords: ['piso', 'porcelanato', 'loseta', 'duela', 'alfombra', 'plafon', 'falso plafon'],
    columns: [
      { key: 'local', label: 'Local / Espacio', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'largo * ancho * piezas',
    supportsDeductions: true,
    exampleValues: { local: 'Sala - Comedor', largo: 6.0, ancho: 4.5, piezas: 1 },
  },
  {
    id: 'zoclo-ml',
    name: 'Zoclo / Rodapié perimetral',
    shortDesc: 'Perímetro del local menos ancho de puertas: max(0, 2×(L+A) - puertas).',
    unit: 'ML',
    disciplines: ['interiores', 'arquitectura'],
    keywords: ['zoclo', 'rodapie', 'moldura', 'cajillo', 'cenefa'],
    columns: [
      { key: 'local', label: 'Local / Espacio', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'descuento_puertas', label: 'Desc. puertas', type: 'number', unit: 'm', defaultValue: 0.9 },
    ],
    rowFormula: 'max(0, 2 * (largo + ancho) - descuento_puertas)',
    supportsDeductions: false,
    exampleValues: { local: 'Estudio', largo: 4.0, ancho: 3.5, descuento_puertas: 0.9 },
  },
  {
    id: 'mobiliario-pza',
    name: 'Mobiliario / Equipos por pieza',
    shortDesc: 'Conteo directo de muebles, luminarias interiores, puertas o accesorios.',
    unit: 'PZA',
    disciplines: ['interiores', 'arquitectura', 'urbano'],
    keywords: ['mueble', 'mobiliario', 'puerta', 'ventana', 'wc', 'lavabo', 'banca', 'bote', 'equipo', 'salida'],
    columns: [
      { key: 'espacio', label: 'Espacio / Zona', type: 'text', defaultValue: '' },
      { key: 'tipo', label: 'Tipo / Clave', type: 'text', defaultValue: '' },
      { key: 'cantidad', label: 'Cantidad', type: 'number', defaultValue: 1 },
    ],
    rowFormula: 'cantidad',
    supportsDeductions: false,
    exampleValues: { espacio: 'Cocina', tipo: 'Alacena superior 90cm', cantidad: 3 },
  },
  {
    id: 'pavimento-estacion-m2',
    name: 'Pavimento por cadenamiento',
    shortDesc: 'Área vial por estaciones: (Est. fin - Est. ini) × Ancho de calzada.',
    unit: 'M2',
    disciplines: ['urbano'],
    keywords: ['pavimento', 'asfalto', 'carpeta', 'concreto hidraulico', 'adoquin', 'vialidad', 'calzada', 'banqueta'],
    columns: [
      { key: 'tramo', label: 'Vialidad / Tramo', type: 'text', defaultValue: '' },
      { key: 'est_ini', label: 'Est. inicial', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'est_fin', label: 'Est. final', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho_calzada', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 7.0 },
    ],
    rowFormula: 'max(0, est_fin - est_ini) * ancho_calzada',
    supportsDeductions: true,
    exampleValues: { tramo: 'Av. Central 0+000 a 0+120', est_ini: 0, est_fin: 120, ancho_calzada: 7.5 },
  },
  {
    id: 'guarnicion-ml',
    name: 'Guarnición / Cordón lineal',
    shortDesc: 'Longitud lineal de guarniciones o cordones por número de lados.',
    unit: 'ML',
    disciplines: ['urbano'],
    keywords: ['guarnicion', 'cordon', 'machuelo', 'cuneta', 'ciclovia', 'senalizacion'],
    columns: [
      { key: 'tramo', label: 'Tramo', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Longitud', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'lados', label: 'Lados', type: 'number', defaultValue: 2 },
    ],
    rowFormula: 'largo * lados',
    supportsDeductions: true,
    exampleValues: { tramo: 'Calle Norte (0+000 - 0+080)', largo: 80, lados: 2 },
  },
  {
    id: 'luminarias-urbanas-pza',
    name: 'Luminarias urbanas por separación',
    shortDesc: 'Cálculo por espaciamiento: (ceil(L / separación) + 1) × lados.',
    unit: 'PZA',
    disciplines: ['urbano'],
    keywords: ['luminaria', 'alumbrado', 'poste', 'farola', 'arbol', 'arbolado'],
    columns: [
      { key: 'tramo', label: 'Tramo', type: 'text', defaultValue: '' },
      { key: 'largo_tramo', label: 'Largo tramo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'separacion', label: 'Separación', type: 'number', unit: 'm', defaultValue: 25 },
      { key: 'lados', label: 'Lados', type: 'number', defaultValue: 1 },
    ],
    rowFormula: '(ceil(largo_tramo / separacion) + 1) * lados',
    supportsDeductions: false,
    exampleValues: { tramo: 'Boulevard Poniente', largo_tramo: 200, separacion: 25, lados: 2 },
  },
  {
    id: 'generica-legacy',
    name: 'Genérica (L × A × H × Pzas)',
    shortDesc: 'Formato clásico compatible con hojas guardadas anteriormente.',
    unit: 'GENERAL',
    disciplines: ['arquitectura', 'urbano', 'interiores'],
    keywords: [],
    columns: [
      { key: 'eje', label: 'Eje', type: 'text', defaultValue: '' },
      { key: 'largo', label: 'Largo', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'ancho', label: 'Ancho', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'alto', label: 'Alto', type: 'number', unit: 'm', defaultValue: 0 },
      { key: 'piezas', label: 'Pzas', type: 'number', defaultValue: 1 },
    ],
    rowFormula: '',
    supportsDeductions: true,
    exampleValues: { eje: 'A-B', largo: 5, ancho: 3, alto: 1, piezas: 1 },
  },
];

export function getGeneratorTemplateById(id?: string): GeneratorTemplate | undefined {
  if (!id) return undefined;
  return GENERATOR_TEMPLATES.find((t) => t.id === id);
}

/** Extrae variables numéricas de una fila (values + fallback a campos legacy). */
export function extractRowVars(template: GeneratorTemplate, row: GeneratorRow): Record<string, number> {
  const vars: Record<string, number> = {
    largo: Number(row.largo) || 0,
    ancho: Number(row.ancho) || 0,
    alto: Number(row.alto) || 0,
    piezas: Number(row.piezas) || 0,
  };
  for (const col of template.columns) {
    if (col.type === 'number') {
      const raw = row.values?.[col.key] ?? (row as any)[col.key] ?? col.defaultValue ?? 0;
      const n = Number(raw);
      vars[col.key] = Number.isFinite(n) ? n : 0;
    }
  }
  return vars;
}

/** Calcula el subtotal absoluto (sin signo) de una fila según la plantilla o fórmula libre. */
export function computeTemplateRowSubtotal(
  template: GeneratorTemplate,
  row: GeneratorRow,
  unit: string
): { value: number; error?: string } {
  const vars = extractRowVars(template, row);
  const formula = (row.customFormula || '').trim() || template.rowFormula;

  if (!formula) {
    return {
      value: calculateGeneratorRowSubtotal(unit, {
        largo: vars.largo,
        ancho: vars.ancho,
        alto: vars.alto,
        piezas: vars.piezas,
      }),
    };
  }

  const res = evaluateFormula(formula, vars);
  if (!res.ok) return { value: 0, error: res.error };
  return { value: res.value };
}

/** Sugiere la plantilla funcional más adecuada para un concepto y especialidad. */
export function suggestTemplateForConcept(
  concept?: Pick<MatrixConcept, 'description' | 'unit'>,
  discipline: Discipline = 'arquitectura'
): GeneratorTemplate {
  if (!concept) return GENERATOR_TEMPLATES[0];
  const desc = (concept.description || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const unit = (concept.unit || '').toUpperCase();

  let best: GeneratorTemplate | null = null;
  let bestScore = -1;

  for (const tpl of GENERATOR_TEMPLATES) {
    if (tpl.id === 'generica-legacy') continue;
    let score = 0;
    if (tpl.unit === unit || (tpl.unit === 'ML' && unit === 'M')) score += 3;
    if (tpl.disciplines.includes(discipline)) score += 2;
    for (const kw of tpl.keywords) {
      if (desc.includes(kw)) score += 5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = tpl;
    }
  }

  return bestScore >= 3 && best ? best : GENERATOR_TEMPLATES.find((t) => t.id === 'generica-legacy')!;
}
