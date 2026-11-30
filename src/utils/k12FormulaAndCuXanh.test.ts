import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  K12_FORMULAS,
  PERIODIC_ELEMENTS_K12,
  PHYSICS_CONSTANTS_K12,
  filterK12Formulas,
  filterPeriodicElements,
  filterPhysicsConstants,
} from '../data/k12FormulaCatalog.ts';

describe('Sổ Tay Công Thức & Hằng Số Toàn Diện Lớp 1–12', () => {
  it('covers Tiểu học (1–5), THCS (6–9), and THPT (10–12) across Math, Physics, and Chemistry', () => {
    const mathElem = filterK12Formulas({ level: 'TIEU_HOC', subject: 'math', query: '' });
    const mathThcs = filterK12Formulas({ level: 'THCS', subject: 'math', query: '' });
    const mathThpt = filterK12Formulas({ level: 'THPT', subject: 'math', query: '' });
    const physAll = filterK12Formulas({ level: 'ALL', subject: 'physics', query: '' });
    const chemAll = filterK12Formulas({ level: 'ALL', subject: 'chemistry', query: '' });

    assert.ok(mathElem.length >= 5, 'Should include Tiểu học Math formulas');
    assert.ok(mathThcs.length >= 4, 'Should include THCS Math formulas');
    assert.ok(mathThpt.length >= 7, 'Should include THPT Math formulas');
    assert.ok(physAll.length >= 6, 'Should include Physics topic formulas');
    assert.ok(chemAll.length >= 4, 'Should include Chemistry calculation formulas');
    assert.ok(K12_FORMULAS.length >= 25);
  });

  it('includes all 14 essential Physical Constants and Periodic Elements', () => {
    const allConsts = filterPhysicsConstants({ level: 'ALL', query: '' });
    assert.equal(allConsts.length, PHYSICS_CONSTANTS_K12.length);
    assert.ok(allConsts.length >= 14);
    assert.ok(allConsts.some((c) => c.symbol === 'h'));
    assert.ok(allConsts.some((c) => c.symbol === 'N_A'));
    assert.ok(allConsts.some((c) => c.symbol === '1u'));

    const elemSearch = filterPeriodicElements('Sắt');
    assert.ok(elemSearch.some((el) => el.sym === 'Fe' && el.z === 26));
    assert.ok(PERIODIC_ELEMENTS_K12.length >= 25);
  });

  it('filters formulas accurately by keyword query and advanced/basic scope', () => {
    const heron = filterK12Formulas({ level: 'THPT', subject: 'math', query: 'Heron' });
    assert.equal(heron.length, 1);
    const dkc = filterK12Formulas({ level: 'ALL', subject: 'chemistry', query: '24.79' });
    assert.equal(dkc.length, 1);

    const mathAdv = filterK12Formulas({ level: 'THPT', subject: 'math', query: '', scope: 'ADVANCED' });
    const physAdv = filterK12Formulas({ level: 'THPT', subject: 'physics', query: '', scope: 'ADVANCED' });
    const chemAdv = filterK12Formulas({ level: 'THPT', subject: 'chemistry', query: '', scope: 'ADVANCED' });
    assert.ok(mathAdv.length >= 35, 'Should include expanded advanced Math formulas');
    assert.ok(physAdv.length >= 35, 'Should include expanded advanced Physics formulas');
    assert.ok(chemAdv.length >= 20, 'Should include expanded advanced Chemistry formulas');

    const byGradeRangeQuery = filterK12Formulas({ level: 'ALL', subject: 'chemistry', query: 'nang cao' });
    assert.equal(byGradeRangeQuery.length, chemAdv.length);
  });
});
