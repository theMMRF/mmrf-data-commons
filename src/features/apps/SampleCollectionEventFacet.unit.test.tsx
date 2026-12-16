import React from 'react';
import { CoreProvider, selectIndexFilters, useCoreSelector } from '@gen3/core';
import { MantineProvider } from '@mantine/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SampleCollectionEventFacet from './SampleCollectionEventFacet';
import { COLLECTION_EVENT_FIELD } from './collectionEventFilters';

const index = 'case_centric';

const SelectedFilter = () => {
  const filters = useCoreSelector((state) => selectIndexFilters(state, index));
  return (
    <output aria-label="Stored filter">
      {JSON.stringify(filters.root[COLLECTION_EVENT_FIELD])}
    </output>
  );
};

afterEach(() => jest.restoreAllMocks());

it('shows one Not recorded option and stores only IDs of cases with unrecorded samples', async () => {
  global.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
  const fetch = jest
    .spyOn(global, 'fetch')
    .mockImplementation(async (_url, init) => {
      const request = JSON.parse(init?.body as string);
      const counts = {
        CaseCentric__aggregation: { case_centric: { _totalCount: 3 } },
      };
      if (request.query.includes('query sampleCollectionEvents')) {
        return Response.json({
          data: {
            CaseCentric__aggregation: { case_centric: { _totalCount: 4 } },
            cases: [
              {
                case_id: 'mixed-missing',
                samples: [
                  { collection_event: 'Baseline' },
                  { collection_event: null },
                ],
              },
              {
                case_id: 'mixed-unknown',
                samples: [
                  { collection_event: 'Relapse/Progression' },
                  { collection_event: 'Unknown' },
                ],
              },
              {
                case_id: 'unknown',
                samples: [{ collection_event: 'Unknown' }],
              },
              {
                case_id: 'recorded',
                samples: [{ collection_event: 'Baseline' }],
              },
            ],
          },
        });
      }
      return Response.json({ data: counts });
    });

  render(
    <CoreProvider>
      <MantineProvider env="test">
        <SampleCollectionEventFacet index={index} />
        <SelectedFilter />
      </MantineProvider>
    </CoreProvider>,
  );

  const input = screen.getByRole('combobox', {
    name: 'Sample Collection Event',
  });
  await waitFor(() => expect(input).toBeEnabled());
  await userEvent.click(input);
  const unrecorded = await screen.findByRole('option', {
    name: /Not recorded/,
  });
  await waitFor(() => expect(unrecorded).toHaveTextContent('3 cases'));
  expect(
    screen.queryByRole('option', { name: 'Unknown' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Baseline' })).toBeInTheDocument();
  await userEvent.click(unrecorded);
  expect(screen.getByLabelText('Stored filter')).toHaveTextContent(
    '{"operator":"in","field":"case_id","operands":["mixed-missing","mixed-unknown","unknown"]}',
  );
  const requests = fetch.mock.calls.map(([, init]) =>
    JSON.parse(init?.body as string),
  );
  expect(requests).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        variables: {
          filter: {
            and: [
              {
                in: { case_id: ['mixed-missing', 'mixed-unknown', 'unknown'] },
              },
            ],
          },
        },
      }),
    ]),
  );
});
