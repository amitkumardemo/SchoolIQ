import {
  BOARD_GRADING_PRESETS,
} from './exam-config-engine.service.js';
import {
  computeEffectiveObtainedMarks,
  resolveGradeFromSlabs,
  roundMark,
} from './marks-calculation-engine.service.js';
import {
  buildCanonicalIntegrityHash,
  generateVerificationId,
} from './approval-version-engine.service.js';

describe('Report Card Phase 1 Foundation Engines', () => {
  describe('roundMark', () => {
    it('supports ROUND_HALF_UP, CEIL, FLOOR and NONE', () => {
      expect(roundMark(87.456, 'ROUND_HALF_UP')).toBe(87.46);
      expect(roundMark(87.1, 'CEIL')).toBe(88);
      expect(roundMark(87.9, 'FLOOR')).toBe(87);
      expect(roundMark(87.454, 'NONE')).toBe(87.45);
    });
  });

  describe('resolveGradeFromSlabs', () => {
    const cbseSlabs = BOARD_GRADING_PRESETS.CBSE.map((s) => ({
      grade: s.grade,
      minPercent: s.minPercent,
      maxPercent: s.maxPercent,
      gradePoint: s.gradePoint ?? 0,
      remark: s.remark ?? null,
      isPass: s.isPass ?? true,
    }));

    it('resolves CBSE grades accurately', () => {
      expect(resolveGradeFromSlabs(95, cbseSlabs).grade).toBe('A1');
      expect(resolveGradeFromSlabs(75.5, cbseSlabs).grade).toBe('B1');
      expect(resolveGradeFromSlabs(33, cbseSlabs)).toMatchObject({
        grade: 'D',
        isPass: true,
      });
      expect(resolveGradeFromSlabs(28, cbseSlabs)).toMatchObject({
        grade: 'E',
        isPass: false,
      });
    });
  });

  describe('computeEffectiveObtainedMarks', () => {
    it('sums theory + practical + internal + project when obtainedMarks is omitted', () => {
      expect(
        computeEffectiveObtainedMarks({
          assessmentKind: 'THEORY_PRACTICAL',
          theoryObtained: 54,
          practicalObtained: 26,
          markStatus: 'PRESENT',
        })
      ).toEqual({ value: 80, excluded: false });
    });

    it('excludes ABSENT by default and honors explicit ZERO policy', () => {
      expect(
        computeEffectiveObtainedMarks({
          obtainedMarks: 0,
          markStatus: 'ABSENT',
        })
      ).toEqual({ value: null, excluded: true });

      expect(
        computeEffectiveObtainedMarks({
          obtainedMarks: 0,
          markStatus: 'ABSENT',
          nonNumericPolicy: { ABSENT: 'ZERO' },
        })
      ).toEqual({ value: 0, excluded: false });
    });

    it('excludes MEDICAL_LEAVE and EXEMPTED safely', () => {
      expect(
        computeEffectiveObtainedMarks({
          obtainedMarks: null,
          markStatus: 'MEDICAL_LEAVE',
        })
      ).toEqual({ value: null, excluded: true });
      expect(
        computeEffectiveObtainedMarks({
          obtainedMarks: null,
          markStatus: 'EXEMPTED',
        })
      ).toEqual({ value: null, excluded: true });
    });
  });

  describe('approval & verification helpers', () => {
    it('produces deterministic SHA-256 integrity hash', () => {
      const a = buildCanonicalIntegrityHash({ id: 'rc-1', total: 450 });
      const b = buildCanonicalIntegrityHash({ id: 'rc-1', total: 450 });
      const c = buildCanonicalIntegrityHash({ id: 'rc-1', total: 451 });
      expect(a).toHaveLength(64);
      expect(a).toBe(b);
      expect(a).not.toBe(c);
    });

    it('formats verification IDs with sanitized school prefix', () => {
      const code = generateVerificationId('srps-01!');
      expect(code).toMatch(/^SRPS01-RC-\d{4}-[A-F0-9]{10}$/);
    });
  });
});
