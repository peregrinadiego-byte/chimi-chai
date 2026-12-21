import assert from 'node:assert/strict';
import { calculateGeneratorRowSubtotal, escapeCsvCell } from '../src/utils/generatorCalculations';
import { validateAndNormalizeProject } from '../src/utils/projectValidation';
import { INITIAL_PROJECT } from '../src/data/seedData';

const d = { largo: 2, ancho: 3, alto: 0.15, piezas: 2 };
assert.equal(calculateGeneratorRowSubtotal('M3', d), 1.8);
assert.equal(calculateGeneratorRowSubtotal('M2', d), 12);
assert.equal(calculateGeneratorRowSubtotal('ML', d), 4);
assert.equal(calculateGeneratorRowSubtotal('PZA', { ...d, largo: 0 }), 2);
assert.equal(calculateGeneratorRowSubtotal('M2', { ...d, piezas: 0 }), 0);

assert.equal(escapeCsvCell('a"b'), '"a""b"');
assert.equal(escapeCsvCell('=SUM(A1)'), `"'=SUM(A1)"`);
assert.equal(escapeCsvCell(undefined), '""');

const legacy = validateAndNormalizeProject(JSON.parse(JSON.stringify(INITIAL_PROJECT)));
assert.equal(legacy.ok, true);
const bundle = validateAndNormalizeProject({ version: 2, project: INITIAL_PROJECT, resources: [{ id: 'r', code: 'c', description: 'd', unit: 'u', type: 'material', baseCost: 1, category: 'x' }, { bad: 1 }] });
assert.equal(bundle.ok && bundle.resources?.length, 1);
assert.equal(validateAndNormalizeProject({ foo: 1 }).ok, false);
assert.equal(validateAndNormalizeProject(null).ok, false);
const partial = validateAndNormalizeProject({ id: 'x', name: 'y', wbs: [], concepts: {} });
assert.equal(partial.ok && !!partial.project.fsrConfig, true);
console.log('phase1 tests OK');
