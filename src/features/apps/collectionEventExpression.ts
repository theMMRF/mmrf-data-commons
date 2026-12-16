import {
  removeCohortFilter,
  selectIndexFilters,
  selectSharedFilters,
  selectShouldShareFilters,
  updateCohortFilter,
  useCoreDispatch,
  useCoreSelector,
  type Operation,
} from '@gen3/core';
import {
  buildCollectionEventFilter,
  COLLECTION_EVENT_FIELD,
  readCollectionEventFilter,
} from './collectionEventFilters';

// Render the selected labels in the cohort bar while keeping the real query
// operation in the cohort store for counts, saving and export.
export const useCollectionEventExpressionFilters = (index: string) => {
  const filters = useCoreSelector((state) => selectIndexFilters(state, index));
  const { values } = readCollectionEventFilter(
    filters.root[COLLECTION_EVENT_FIELD],
  );
  if (!values.length) return filters;

  return {
    ...filters,
    root: {
      ...filters.root,
      [COLLECTION_EVENT_FIELD]: {
        operator: 'in' as const,
        field: COLLECTION_EVENT_FIELD,
        operands: values,
      },
    },
  };
};

export const useUpdateCollectionEventExpression = (
  collectionEventIndex: string,
) => {
  const dispatch = useCoreDispatch();
  const savedFilter = useCoreSelector(
    (state) =>
      selectIndexFilters(state, collectionEventIndex).root[
        COLLECTION_EVENT_FIELD
      ],
  );
  const shareFilters = useCoreSelector(selectShouldShareFilters);
  const sharedFilters = useCoreSelector(selectSharedFilters);

  return (index: string, field: string, filter: Operation) => {
    if (
      index === collectionEventIndex &&
      field === COLLECTION_EVENT_FIELD &&
      filter.operator === 'in'
    ) {
      const { unrecordedCaseIds } = readCollectionEventFilter(savedFilter);
      const values = filter.operands.filter(
        (value): value is string => typeof value === 'string',
      );
      const updated = buildCollectionEventFilter(values, unrecordedCaseIds);
      dispatch(
        updated
          ? updateCohortFilter({ index, field, filter: updated })
          : removeCohortFilter({ index, field }),
      );
      return;
    }

    // Match the Gen3 query bar's update behavior for its standard filters.
    if (shareFilters && field in sharedFilters) {
      for (const shared of sharedFilters[field]) {
        dispatch(updateCohortFilter({ index: shared.index, field, filter }));
      }
    } else {
      dispatch(updateCohortFilter({ index, field, filter }));
    }
  };
};
