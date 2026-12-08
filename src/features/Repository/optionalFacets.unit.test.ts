import { splitFacetFields, withoutFields } from './optionalFacets';

describe('splitFacetFields', () => {
  it('keeps optional fields out of the main facet query', () => {
    expect(
      splitFacetFields(
        ['experimental_strategy', 'cases.samples.disease_stage', 'data_type'],
        ['cases.samples.disease_stage'],
      ),
    ).toEqual({
      requiredFields: ['experimental_strategy', 'data_type'],
      optionalFields: ['cases.samples.disease_stage'],
    });
  });

  it('ignores optional fields that no tab shows', () => {
    expect(splitFacetFields(['data_type'], ['cases.samples.disease_stage'])).toEqual({
      requiredFields: ['data_type'],
      optionalFields: [],
    });
  });
});

describe('withoutFields', () => {
  const filters = {
    tabs: [
      { title: 'Filters', fields: ['experimental_strategy', 'cases.samples.disease_stage'] },
    ],
  };

  it('hides the given fields from every tab', () => {
    expect(withoutFields(filters, ['cases.samples.disease_stage']).tabs[0].fields).toEqual([
      'experimental_strategy',
    ]);
  });

  it('returns the same config when nothing is hidden', () => {
    expect(withoutFields(filters, [])).toBe(filters);
  });
});
