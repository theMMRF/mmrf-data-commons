import { GdcFile } from '@/core';
import { referenceGenomeFor, shouldDisplayReferenceGenome } from './utils';

const file = (fields: Record<string, unknown>) => fields as unknown as GdcFile;

describe('reference genome panel', () => {
  it('shows for files from an alignment-based workflow', () => {
    expect(
      shouldDisplayReferenceGenome(
        file({
          fileType: 'aligned_reads',
          analysis: { workflow_type: 'BWA-mem' },
        }),
      ),
    ).toBe(true);
  });

  it('hides for unaligned reads, which were never aligned to a genome', () => {
    expect(
      shouldDisplayReferenceGenome(
        file({
          fileType: 'aligned_reads',
          analysis: { workflow_type: 'Unaligned' },
        }),
      ),
    ).toBe(false);
  });

  it('keeps the existing exclusions', () => {
    expect(
      shouldDisplayReferenceGenome(
        file({ analysis: { workflow_type: 'Birdseed' } }),
      ),
    ).toBe(false);
    expect(
      shouldDisplayReferenceGenome(
        file({ fileType: 'masked_methylation_array' }),
      ),
    ).toBe(false);
  });
});

describe('reference genome values', () => {
  it("shows TGen's GRCh38 reference for aligned CoMMpass files", () => {
    expect(
      referenceGenomeFor(
        file({
          project_id: 'MMRF-COMMPASS-IA24',
          fileType: 'aligned_reads',
          analysis: { workflow_type: 'BWA-mem' },
        }),
      ),
    ).toEqual({ build: 'GRCh38', name: 'GRCh38tgen_decoy_alts_hla' });
  });

  it('hides for other projects, which have no recorded reference', () => {
    expect(
      referenceGenomeFor(
        file({
          project_id: 'MMRF-Precision-Prevention-Study',
          fileType: 'aligned_reads',
          analysis: { workflow_type: 'BWA-mem' },
        }),
      ),
    ).toBeUndefined();
  });

  it('keeps hiding unaligned CoMMpass reads', () => {
    expect(
      referenceGenomeFor(
        file({
          project_id: 'MMRF-COMMPASS-IA24',
          fileType: 'aligned_reads',
          analysis: { workflow_type: 'Unaligned' },
        }),
      ),
    ).toBeUndefined();
  });
});
