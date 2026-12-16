import { convertFilterSetToGqlFilter } from '@gen3/core';
import {
  buildCollectionEventFilter,
  collectSampleEvents,
  COLLECTION_EVENT_FIELD,
  NOT_RECORDED,
  readCollectionEventFilter,
} from './collectionEventFilters';

it('includes a case once when any sample has an unknown or missing event', () => {
  expect(
    collectSampleEvents([
      { case_id: 'mixed', samples: [{ collection_event: 'Baseline' }, {}] },
      {
        case_id: 'unknown',
        samples: [
          { collection_event: ' Unknown ' },
          { collection_event: 'unknown' },
        ],
      },
      {
        case_id: 'blank',
        samples: [{ collection_event: '  ' }, { collection_event: null }],
      },
      { case_id: 'empty', samples: [{ collection_event: '' }] },
      { case_id: 'null-sample', samples: [null] },
      { case_id: 'no-samples', samples: [] },
      {
        case_id: 'recorded',
        samples: [
          { collection_event: 'Month 6' },
          { collection_event: 'Relapse/Progression' },
        ],
      },
    ]),
  ).toEqual({
    recordedEvents: ['Baseline', 'Month 6', 'Relapse/Progression'],
    unrecordedCaseIds: ['blank', 'empty', 'mixed', 'unknown'],
  });
});

it('ORs Not recorded with recorded values and keeps independent cohort criteria', () => {
  const selected = [NOT_RECORDED, 'Baseline'];
  const caseIds = ['mixed', 'unknown'];
  const filter = buildCollectionEventFilter(selected, caseIds)!;
  expect(
    convertFilterSetToGqlFilter({
      mode: 'and',
      root: {
        'project.project_id': {
          operator: 'in',
          field: 'project.project_id',
          operands: ['MMRF-IA24'],
        },
        [COLLECTION_EVENT_FIELD]: filter,
      },
    }),
  ).toEqual({
    and: [
      { in: { 'project.project_id': ['MMRF-IA24'] } },
      {
        or: [
          { in: { [COLLECTION_EVENT_FIELD]: ['Baseline'] } },
          { in: { case_id: caseIds } },
        ],
      },
    ],
  });
  expect(readCollectionEventFilter(JSON.parse(JSON.stringify(filter)))).toEqual(
    {
      values: ['Baseline', NOT_RECORDED],
      unrecordedCaseIds: caseIds,
    },
  );
  expect(buildCollectionEventFilter([NOT_RECORDED], caseIds)).toEqual({
    operator: 'in',
    field: 'case_id',
    operands: caseIds,
  });
  expect(buildCollectionEventFilter([], caseIds)).toBeUndefined();
});
