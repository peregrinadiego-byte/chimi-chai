import { Project, Resource } from '../types/apu';
import { INITIAL_PROJECT } from '../data/seedData';

export const PROJECT_BUNDLE_VERSION = 2;

export type ValidationResult =
  | { ok: true; project: Project; resources?: Resource[] }
  | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, any> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isValidResource(r: any): r is Resource {
  return (
    isObj(r) &&
    typeof r.id === 'string' &&
    typeof r.code === 'string' &&
    typeof r.description === 'string' &&
    typeof r.unit === 'string' &&
    typeof r.type === 'string' &&
    typeof r.baseCost === 'number' &&
    Number.isFinite(r.baseCost)
  );
}

export function validateAndNormalizeProject(raw: unknown): ValidationResult {
  if (!isObj(raw)) return { ok: false, error: 'El archivo no contiene un objeto JSON válido.' };

  const isBundle = isObj(raw.project);
  const p: any = isBundle ? raw.project : raw;

  if (typeof p.id !== 'string' || typeof p.name !== 'string') {
    return { ok: false, error: 'Falta el identificador o nombre del proyecto.' };
  }
  if (!Array.isArray(p.wbs)) return { ok: false, error: 'El proyecto no tiene estructura WBS válida.' };
  if (!isObj(p.concepts)) return { ok: false, error: 'El proyecto no tiene conceptos válidos.' };

  const project: Project = {
    ...INITIAL_PROJECT,
    ...p,
    code: typeof p.code === 'string' ? p.code : INITIAL_PROJECT.code,
    client: typeof p.client === 'string' ? p.client : '',
    location: typeof p.location === 'string' ? p.location : '',
    date: typeof p.date === 'string' ? p.date : new Date().toISOString().slice(0, 10),
    currency: typeof p.currency === 'string' ? p.currency : 'MXN',
    discipline:
      p.discipline === 'arquitectura' || p.discipline === 'urbano' || p.discipline === 'interiores'
        ? p.discipline
        : 'arquitectura',
    markupConfig: { ...INITIAL_PROJECT.markupConfig, ...(isObj(p.markupConfig) ? p.markupConfig : {}) },
    fsrConfig: { ...INITIAL_PROJECT.fsrConfig, ...(isObj(p.fsrConfig) ? p.fsrConfig : {}) },
    wbs: p.wbs,
    concepts: p.concepts,
    lastModified: typeof p.lastModified === 'string' ? p.lastModified : new Date().toISOString(),
  };

  let resources: Resource[] | undefined;
  if (isBundle && Array.isArray(raw.resources)) {
    resources = raw.resources.filter(isValidResource);
  }

  return { ok: true, project, resources };
}
