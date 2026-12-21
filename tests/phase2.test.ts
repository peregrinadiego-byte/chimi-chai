import assert from 'node:assert/strict';
import { evaluateFormula } from '../src/utils/formulaParser';
import {
  computeTemplateRowSubtotal,
  getGeneratorTemplateById,
  suggestTemplateForConcept,
} from '../src/data/generatorTemplates';
import { getWorkspaceConfig } from '../src/config/workspaces';
import { GeneratorRow } from '../src/types/apu';

// 1. Parser seguro de fórmulas
assert.deepEqual(evaluateFormula('2 + 3 * 4', {}), { ok: true, value: 14 });
assert.deepEqual(evaluateFormula('(2 + 3) * 4', {}), { ok: true, value: 20 });
assert.deepEqual(evaluateFormula('ceil(200 / 25) + 1', {}), { ok: true, value: 9 });
assert.deepEqual(evaluateFormula('max(0, 2 * (4 + 3.5) - 0.9)', {}), { ok: true, value: 14.1 });
assert.deepEqual(evaluateFormula('10 / 0', {}), { ok: true, value: 0 });
assert.equal(evaluateFormula('process.exit(1)', {}).ok, false);
assert.equal(evaluateFormula('foo(1)', {}).ok, false);

const makeRow = (values: Record<string, number | string>): GeneratorRow => ({
  id: 'r1',
  eje: '',
  tramoDesde: '',
  tramoHasta: '',
  largo: 0,
  ancho: 0,
  alto: 0,
  piezas: 1,
  subtotal: 0,
  values,
});

// 2. Plantillas funcionales
const zanja = getGeneratorTemplateById('excavacion-zanja-m3')!;
const zanjaRes = computeTemplateRowSubtotal(
  zanja,
  makeRow({ largo: 10, ancho_fondo: 0.8, prof_ini: 1.0, prof_fin: 1.4, talud: 0.5 }),
  'M3'
);
// prof_prom = 1.2; ancho_prom = 0.8 + 0.5*1.2 = 1.4; vol = 10 * 1.4 * 1.2 = 16.8
assert.equal(zanjaRes.value, 16.8);

const zoclo = getGeneratorTemplateById('zoclo-ml')!;
assert.equal(
  computeTemplateRowSubtotal(zoclo, makeRow({ largo: 4, ancho: 3, descuento_puertas: 0.9 }), 'ML').value,
  13.1
);

const pavimento = getGeneratorTemplateById('pavimento-estacion-m2')!;
assert.equal(
  computeTemplateRowSubtotal(pavimento, makeRow({ est_ini: 0, est_fin: 120, ancho_calzada: 7.5 }), 'M2').value,
  900
);

const luminarias = getGeneratorTemplateById('luminarias-urbanas-pza')!;
assert.equal(
  computeTemplateRowSubtotal(luminarias, makeRow({ largo_tramo: 200, separacion: 25, lados: 2 }), 'PZA').value,
  18
);

// 3. Auto-sugerencia de plantilla por concepto y especialidad
assert.equal(
  suggestTemplateForConcept({ description: 'Muro de block hueco 15cm', unit: 'M2' }, 'arquitectura').id,
  'muro-m2'
);
assert.equal(
  suggestTemplateForConcept({ description: 'Suministro e instalación de luminaria LED en vialidad', unit: 'PZA' }, 'urbano').id,
  'luminarias-urbanas-pza'
);
assert.equal(
  suggestTemplateForConcept({ description: 'Zoclo de porcelanato en recámaras', unit: 'ML' }, 'interiores').id,
  'zoclo-ml'
);

// 4. Espacios de trabajo por especialidad
assert.equal(getWorkspaceConfig('interiores').hiddenByDefaultInGuided.includes('earned'), true);
assert.equal(getWorkspaceConfig('urbano').vocab.chapterLabel, 'Frente / Tramo');
assert.equal(getWorkspaceConfig(undefined).id, 'arquitectura');

console.log('phase2 tests OK');
