import assert from 'node:assert/strict';
import { validateBoq } from '../src/utils/boqValidation';
import {
  autoDetectMapping,
  buildImportedBoq,
  mergeImportedBoqIntoProject,
  parseDelimitedTable,
} from '../src/utils/boqImport';
import { INITIAL_PROJECT } from '../src/data/seedData';
import { Project } from '../src/types/apu';

// 1. Validación BOQ
const testProject: Project = {
  ...INITIAL_PROJECT,
  wbs: [
    ...INITIAL_PROJECT.wbs,
    { id: 'chap_empty', code: '99', name: 'VACIO', type: 'chapter', isExpanded: true, children: [], totalPrice: 0 },
  ],
  concepts: {
    c1: {
      id: 'c1',
      code: 'A-01',
      description: 'Trazo',
      unit: 'M2',
      quantity: 0,
      directCost: 0,
      indirectPercent: 12.5,
      financingPercent: 1.5,
      profitPercent: 10,
      extraChargesPercent: 0.5,
      unitPrice: 0,
      totalPrice: 0,
      items: [],
      minorToolsPercent: 3,
      safetyEquipmentPercent: 2,
    },
    c2: {
      id: 'c2',
      code: 'A-01',
      description: 'Duplicado',
      unit: '',
      quantity: 10,
      directCost: 100,
      indirectPercent: 12.5,
      financingPercent: 1.5,
      profitPercent: 10,
      extraChargesPercent: 0.5,
      unitPrice: 120,
      totalPrice: 1200,
      items: [{ id: 'i1', resourceId: 'r1', code: 'M1', description: 'Mat', unit: 'PZA', type: 'material', quantity: 1, unitCost: 100, totalCost: 100 }],
      minorToolsPercent: 3,
      safetyEquipmentPercent: 2,
    },
  },
  generators: {
    c2: {
      id: 'g2',
      conceptId: 'c2',
      conceptCode: 'A-01',
      conceptDescription: 'Duplicado',
      unit: 'M2',
      partida: '01',
      contratista: '',
      direccion: '',
      obraNombre: '',
      clienteNombre: '',
      fecha: '2026-01-01',
      rows: [{ id: 'r1', eje: 'A', tramoDesde: '', tramoHasta: '', largo: 5, ancho: 3, alto: 1, piezas: 1, subtotal: 15 }],
      totalVolume: 15,
    },
  },
};

const report = validateBoq(testProject);
assert.equal(report.issues.some((i) => i.code === 'ZERO_QUANTITY'), true);
assert.equal(report.issues.some((i) => i.code === 'ZERO_PRICE'), true);
assert.equal(report.issues.some((i) => i.code === 'DUPLICATE_CODE'), true);
assert.equal(report.issues.some((i) => i.code === 'MISSING_UNIT'), true);
assert.equal(report.issues.some((i) => i.code === 'EMPTY_CHAPTER'), true);
assert.equal(report.issues.some((i) => i.code === 'GENERATOR_MISMATCH'), true);
assert.equal(report.summary.errors, 2);

// 2. Parser CSV/BIM y agrupación
const csv = [
  'Category,Code,Description,Unit,Quantity,Unit Price',
  'Muros,MUR-01,"Muro block 15cm, exterior",M2,"1,200.50",450',
  'Muros,MUR-01,"Muro block 15cm, exterior",M2,100.50,450',
  'Losas,LOS-01,Losa maciza 12cm,M3,25,3200',
].join('\n');

const parsed = parseDelimitedTable(csv);
assert.equal(parsed.delimiter, ',');
assert.equal(parsed.rows.length, 3);
const mapping = autoDetectMapping(parsed.headers);
assert.equal(mapping.chapter, 0);
assert.equal(mapping.quantity, 4);

const grouped = buildImportedBoq(parsed.rows, mapping, { groupByKey: true });
assert.equal(grouped.length, 2);
assert.equal(grouped[0].concepts.length, 1);
assert.equal(grouped[0].concepts[0].quantity, 1301);

const merged = mergeImportedBoqIntoProject(INITIAL_PROJECT, grouped);
assert.equal(Object.keys(merged.concepts).length, Object.keys(INITIAL_PROJECT.concepts).length + 2);

console.log('phase5 tests OK');
