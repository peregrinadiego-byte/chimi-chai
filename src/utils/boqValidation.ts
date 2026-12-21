import { Project } from '../types/apu';

export type BoqIssueSeverity = 'error' | 'warning' | 'info';

export interface BoqIssue {
  id: string;
  severity: BoqIssueSeverity;
  code:
    | 'EMPTY_CHAPTER'
    | 'ZERO_QUANTITY'
    | 'ZERO_PRICE'
    | 'MISSING_UNIT'
    | 'DUPLICATE_CODE'
    | 'GENERATOR_MISMATCH';
  title: string;
  detail: string;
  conceptId?: string;
  chapterId?: string;
  targetTab?: 'wbs' | 'apu' | 'generators';
}

export interface BoqValidationReport {
  issues: BoqIssue[];
  summary: {
    errors: number;
    warnings: number;
    infos: number;
    totalConcepts: number;
    score: number;
  };
}

export function validateBoq(project: Project): BoqValidationReport {
  const issues: BoqIssue[] = [];
  const concepts = Object.values(project.concepts || {});

  // 1. Capítulos vacíos
  for (const node of project.wbs || []) {
    if (node.type === 'chapter' && (!node.children || node.children.length === 0)) {
      issues.push({
        id: `empty_chap_${node.id}`,
        severity: 'info',
        code: 'EMPTY_CHAPTER',
        title: `Capítulo vacío: ${node.name}`,
        detail: 'No contiene conceptos asignados.',
        chapterId: node.id,
        targetTab: 'wbs',
      });
    }
  }

  // 2. Claves duplicadas
  const codeCount = new Map<string, string[]>();
  for (const c of concepts) {
    const norm = (c.code || '').trim().toUpperCase();
    if (!norm) continue;
    const list = codeCount.get(norm) || [];
    list.push(c.id);
    codeCount.set(norm, list);
  }
  for (const [normCode, ids] of codeCount.entries()) {
    if (ids.length > 1) {
      issues.push({
        id: `dup_${normCode}`,
        severity: 'warning',
        code: 'DUPLICATE_CODE',
        title: `Clave duplicada: ${normCode}`,
        detail: `Aparece en ${ids.length} conceptos del presupuesto.`,
        conceptId: ids[0],
        targetTab: 'wbs',
      });
    }
  }

  // 3. Validaciones por concepto
  for (const c of concepts) {
    if (!(c.quantity > 0)) {
      issues.push({
        id: `zero_qty_${c.id}`,
        severity: 'error',
        code: 'ZERO_QUANTITY',
        title: `${c.code}: cantidad en 0`,
        detail: 'Captura una cantidad o vincula un número generador.',
        conceptId: c.id,
        targetTab: 'generators',
      });
    }

    if (!(c.unitPrice > 0) || !c.items || c.items.length === 0) {
      issues.push({
        id: `zero_price_${c.id}`,
        severity: 'error',
        code: 'ZERO_PRICE',
        title: `${c.code}: sin precio unitario / APU`,
        detail: 'Agrega insumos en la Matriz APU para calcular su costo.',
        conceptId: c.id,
        targetTab: 'apu',
      });
    }

    if (!(c.unit || '').trim()) {
      issues.push({
        id: `no_unit_${c.id}`,
        severity: 'warning',
        code: 'MISSING_UNIT',
        title: `${c.code}: unidad faltante`,
        detail: 'Define la unidad de medición (M2, M3, ML, PZA, etc.).',
        conceptId: c.id,
        targetTab: 'wbs',
      });
    }

    const gen = project.generators?.[c.id];
    if (gen && gen.rows.length > 0 && Math.abs(gen.totalVolume - (c.quantity || 0)) > 0.001) {
      issues.push({
        id: `gen_diff_${c.id}`,
        severity: 'info',
        code: 'GENERATOR_MISMATCH',
        title: `${c.code}: generador desfasado`,
        detail: `Generador = ${gen.totalVolume} ${c.unit}, presupuesto = ${c.quantity} ${c.unit}.`,
        conceptId: c.id,
        targetTab: 'generators',
      });
    }
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;
  const totalConcepts = concepts.length;

  let score = 0;
  if (totalConcepts > 0) {
    const penalty = ((errors * 2 + warnings) / (totalConcepts * 3)) * 100;
    score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  }

  return {
    issues,
    summary: { errors, warnings, infos, totalConcepts, score },
  };
}
