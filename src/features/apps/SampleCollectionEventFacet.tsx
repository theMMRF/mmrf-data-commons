import { MAX_CASES } from '@/core/constants';
import {
  Accessibility,
  guppyApi,
  removeCohortFilter,
  selectIndexFilters,
  updateCohortFilter,
  useCoreDispatch,
  useCoreSelector,
  useGetCountsQuery,
} from '@gen3/core';
import { Button, MultiSelect, Text } from '@mantine/core';
import React from 'react';
import {
  buildCollectionEventFilter,
  collectSampleEvents,
  COLLECTION_EVENT_FIELD,
  NOT_RECORDED,
  readCollectionEventFilter,
} from './collectionEventFilters';

type CollectionEventResponse = {
  data?: {
    cases: Parameters<typeof collectSampleEvents>[0];
    CaseCentric__aggregation: { case_centric: { _totalCount: number } };
  };
};

const collectionEventApi = guppyApi.injectEndpoints({
  endpoints: (builder) => ({
    sampleCollectionEvents: builder.query<
      ReturnType<typeof collectSampleEvents>,
      void
    >({
      async queryFn(_arg, _api, _options, baseQuery) {
        const result = await baseQuery({
          query: `query sampleCollectionEvents {
            cases: CaseCentric_case_centric(first: ${MAX_CASES}, accessibility: ${Accessibility.ACCESSIBLE}) {
              case_id
              samples { sample_id collection_event }
            }
            CaseCentric__aggregation {
              case_centric(accessibility: ${Accessibility.ACCESSIBLE}) { _totalCount }
            }
          }`,
        });
        if (result.error) return { error: result.error };

        const data = (result.data as CollectionEventResponse | undefined)?.data;
        if (
          !data?.cases ||
          data.cases.length !==
            data.CaseCentric__aggregation?.case_centric?._totalCount
        ) {
          return {
            error: {
              message: 'The sample lookup returned an incomplete set of cases.',
            },
          };
        }
        return { data: collectSampleEvents(data.cases) };
      },
    }),
  }),
});

const SampleCollectionEventFacet = ({ index }: { index: string }) => {
  const dispatch = useCoreDispatch();
  const filters = useCoreSelector((state) => selectIndexFilters(state, index));
  const { [COLLECTION_EVENT_FIELD]: operation, ...otherFilters } = filters.root;
  const { values } = readCollectionEventFilter(operation);
  const { data, isError, isFetching, refetch } =
    collectionEventApi.useSampleCollectionEventsQuery();
  const unrecordedFilter = buildCollectionEventFilter(
    [NOT_RECORDED],
    data?.unrecordedCaseIds ?? [],
  );
  const { currentData: unrecordedCount } = useGetCountsQuery(
    {
      type: index,
      indexPrefix: 'CaseCentric_',
      accessibility: Accessibility.ACCESSIBLE,
      filters: {
        ...filters,
        root: unrecordedFilter
          ? { ...otherFilters, [COLLECTION_EVENT_FIELD]: unrecordedFilter }
          : otherFilters,
      },
    },
    { skip: !unrecordedFilter },
  );
  const options = [
    ...(data?.recordedEvents ?? []),
    ...(data?.unrecordedCaseIds.length ? [NOT_RECORDED] : []),
  ];

  return (
    <section
      id={COLLECTION_EVENT_FIELD}
      aria-label="Sample Collection Event"
      className="mx-3 mt-4 w-full max-w-md rounded-md border border-base-light bg-base-max p-3"
    >
      <MultiSelect
        label="Sample Collection Event"
        description="Not recorded includes cases with at least one sample whose event is unknown or missing."
        data={[...new Set([...options, ...values])]}
        value={values}
        searchable
        clearable
        disabled={!data}
        placeholder={
          isFetching ? 'Loading collection events…' : 'Select collection events'
        }
        nothingFoundMessage="No matching collection events"
        renderOption={({ option }) => (
          <div className="flex w-full items-center gap-2">
            <span>{option.label}</span>
            {option.value === NOT_RECORDED && unrecordedCount !== undefined && (
              <Text component="span" size="xs" className="ml-auto">
                {unrecordedCount.toLocaleString()}{' '}
                {unrecordedCount === 1 ? 'case' : 'cases'}
              </Text>
            )}
          </div>
        )}
        onChange={(selection) => {
          if (!data) return;
          const filter = buildCollectionEventFilter(
            selection,
            data.unrecordedCaseIds,
          );
          dispatch(
            filter
              ? updateCohortFilter({
                  index,
                  field: COLLECTION_EVENT_FIELD,
                  filter,
                })
              : removeCohortFilter({ index, field: COLLECTION_EVENT_FIELD }),
          );
        }}
      />
      {isError && (
        <div className="mt-2 flex items-center gap-2" role="status">
          <Text size="sm">Could not load sample collection events.</Text>
          <Button
            size="compact-xs"
            onClick={() => void refetch()}
            loading={isFetching}
          >
            Retry
          </Button>
        </div>
      )}
    </section>
  );
};

export default SampleCollectionEventFacet;
