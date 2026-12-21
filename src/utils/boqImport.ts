import { MatrixConcept, Project, WBSNode } from '../types/apu';

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export interface ColumnMapping {
  chapter?: number;
  code?: number;
  description?: number;
  unit?: number;
  quantity?: number;
  unitPrice?: number;
}

export interface ImportedConcept {
  code: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface ImportedChapter {
  name: string;
  concepts: ImportedConcept[];
}

function detectDelimiter(firstLine: string): string {
  const tabs = (firstLine.match(/\t/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function parseLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseDelimitedTable(text: string): ParsedTable {
  const clean = (text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = clean.split('\n').filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return { headers: [], rows: [], delimiter: ',' };
  const delimiter = detectDelimiter(rawLines[0]);
  const headers = parseLine(rawLines[0], delimiter);
  const rows = rawLines.slice(1).map((l) => parseLine(l, delimiter));
  return { headers, rows, delimiter };
}

function normalizeHeader(h: string): string {
  return (h || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const map: ColumnMapping = {};
  headers.forEach((h, idx) => {
    const n = normalizeHeader(h);
    if (map.chapter === undefined && /(capitulo|chapter|category|categoria|partida|nivel|level|frente|local)/.test(n)) {
      map.chapter = idx;
    } else if (map.code === undefined && /(clave|code|codigo|item|id)/.test(n)) {
      map.code = idx;
    } else if (map.description === undefined && /(descripcion|description|concepto|nombre|name|tipo|type|elemento)/.test(n)) {
      map.description = idx;
    } else if (map.unit === undefined && /(unidad|unit|uom|ud)/.test(n)) {
      map.unit = idx;
    } else if (map.quantity === undefined && /(cantidad|quantity|qty|volumen|volume|area|cant|medicion)/.test(n)) {
      map.quantity = idx;
    } else if (map.unitPrice === undefined && /(precio|pu|p\.u\.|unit_price|unit price|price|costo|cost)/.test(n)) {
      map.unitPrice = idx;
    }
  });
  return map;
}

export function parseLocaleNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.,-]/g, '');
  if (!cleaned) return 0;
  // Si tiene comas y punto (ej. 1,250.50), quitar comas de miles
  const normalized = cleaned.includes('.') ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

export function buildImportedBoq(
  rows: string[][],
  mapping: ColumnMapping,
  options: { groupByKey?: boolean; defaultChapter?: string } = {}
): ImportedChapter[] {
  const defaultChapter = options.defaultChapter || 'IMPORTADO';
  const groupByKey = options.groupByKey ?? true;
  const chaptersMap = new Map<string, Map<string, ImportedConcept>>();

  let seq = 1;
  for (const row of rows) {
    const desc = mapping.description !== undefined ? (row[mapping.description] || '').trim() : '';
    const codeRaw = mapping.code !== undefined ? (row[mapping.code] || '').trim() : '';
    if (!desc && !codeRaw) continue;

    const chapterName =
      (mapping.chapter !== undefined ? (row[mapping.chapter] || '').trim() : '') || defaultChapter;
    const unit = (mapping.unit !== undefined ? (row[mapping.unit] || '').trim() : '') || 'PZA';
    const quantity = mapping.quantity !== undefined ? parseLocaleNumber(row[mapping.quantity]) : 1;
    const unitPrice = mapping.unitPrice !== undefined ? parseLocaleNumber(row[mapping.unitPrice]) : 0;
    const code = codeRaw || `IMP-${String(seq).padStart(3, '0')}`;
    const description = desc || code;

    if (!chaptersMap.has(chapterName)) chaptersMap.set(chapterName, new Map());
    const conceptMap = chaptersMap.get(chapterName)!;
    const key = groupByKey ? `${code.toUpperCase()}||${description.toUpperCase()}||${unit.toUpperCase()}` : `${seq}`;

    const existing = conceptMap.get(key);
    if (existing) {
      existing.quantity = Number((existing.quantity + quantity).toFixed(3));
      if (existing.unitPrice === 0 && unitPrice > 0) existing.unitPrice = unitPrice;
    } else {
      conceptMap.set(key, {
        code,
        description,
        unit: unit.toUpperCase(),
        quantity: Number(quantity.toFixed(3)),
        unitPrice: Number(unitPrice.toFixed(2)),
      });
    }
    seq++;
  }

  return Array.from(chaptersMap.entries()).map(([name, cMap]) => ({
    name,
    concepts: Array.from(cMap.values()),
  }));
}

export function mergeImportedBoqIntoProject(project: Project, imported: ImportedChapter[]): Project {
  const nextWbs: WBSNode[] = project.wbs.map((n) => ({
    ...n,
    children: n.children ? [...n.children] : [],
  }));
  const nextConcepts: Record<string, MatrixConcept> = { ...project.concepts };
  const ts = Date.now();
  let idx = 0;

  for (const chap of imported) {
    const normChap = chap.name.trim().toUpperCase();
    let targetChapter = nextWbs.find((n) => n.type === 'chapter' && n.name.trim().toUpperCase() === normChap);

    if (!targetChapter) {
      const chapCode = String(nextWbs.length + 1).padStart(2, '0');
      targetChapter = {
        id: `chap_imp_${ts}_${idx++}`,
        code: chapCode,
        name: chap.name,
        type: 'chapter',
        isExpanded: true,
        children: [],
        totalPrice: 0,
      };
      nextWbs.push(targetChapter);
    }

    for (const c of chap.concepts) {
      const conceptId = `con_imp_${ts}_${idx++}`;
      const totalPrice = Number((c.quantity * c.unitPrice).toFixed(2));
      nextConcepts[conceptId] = {
        id: conceptId,
        code: c.code,
        description: c.description,
        unit: c.unit,
        quantity: c.quantity,
        directCost: c.unitPrice,
        indirectPercent: (project.markupConfig?.indirectOffice || 0) + (project.markupConfig?.indirectField || 0),
        financingPercent: project.markupConfig?.financing || 0,
        profitPercent: project.markupConfig?.profit || 0,
        extraChargesPercent: project.markupConfig?.extraCharges || 0,
        unitPrice: c.unitPrice,
        totalPrice,
        items: [],
        minorToolsPercent: 3,
        safetyEquipmentPercent: 2,
      };
      targetChapter.children = targetChapter.children || [];
      targetChapter.children.push({
        id: `wbs_imp_${ts}_${idx++}`,
        code: c.code,
        name: c.description,
        type: 'concept',
        unit: c.unit,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        totalPrice,
        conceptId,
      });
    }
  }

  return {
    ...project,
    wbs: nextWbs,
    concepts: nextConcepts,
    lastModified: new Date().toISOString(),
  };
}
