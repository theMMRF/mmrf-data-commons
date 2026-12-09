import { getSurvivalCurveCaseIds } from './SurvivalCard';

describe('getSurvivalCurveCaseIds', () => {
  it('returns the case id of every donor in the curve', () => {
    const curve = {
      meta: {},
      donors: [
        { id: 'case-a', time: 1, censored: false, survivalEstimate: 1, submitter_id: 'A', project_id: 'P' },
        { id: 'case-b', time: 2, censored: true, survivalEstimate: 0.5, submitter_id: 'B', project_id: 'P' },
      ],
    };

    expect(getSurvivalCurveCaseIds(curve)).toEqual(['case-a', 'case-b']);
  });

  it('returns no ids when the curve is missing', () => {
    expect(getSurvivalCurveCaseIds(undefined)).toEqual([]);
  });
});
