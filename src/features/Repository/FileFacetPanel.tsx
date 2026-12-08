import React, { useCallback, useMemo, useState, JSX } from 'react';
import {
  useDeepCompareCallback,
  useDeepCompareEffect,
  useDeepCompareMemo,
} from 'use-deep-compare';
import {
  Accessibility,
  CombineMode,
  CoreState,
  extractEnumFilterValue,
  FacetDefinition,
  isIntersection,
  selectIndexFilters,
  convertFilterSetToGqlFilter,
  selectAllCohortFiltersCollapsed,
  toggleCohortBuilderAllFilters,
  useCoreDispatch,
  useCoreSelector,
  clearCohortFilters,
  Includes,
} from '@gen3/core';

import {
  classifyFacets,
  EnumFacetDataHooks,
  FieldToName,
  DropdownPanel,
  getAllFieldsFromFilterConfigs,
  processBucketData,
  removeIntersectionFromEnum,
  useClearFilters,
  useFieldNameToLabel,
  useGetFacetFilters,
  useUpdateFiltersFlat,
  FacetSortType,
  ErrorCard,
  FacetHooks,
} from '@gen3/frontend';
import { partial } from 'lodash';
import {
  useCohortFilterCombineState,
  useFilterExpandedState,
  useSetCohortFilterCombineState,
  useToggleExpandFilter,
} from './hooks';
import { useGetFacetValuesQuery } from './hooks';
import { StylingOverride} from '@/features/types/styling';
import { COHORT_FILTER_INDEX } from '@/core';
import { splitFacetFields, withoutFields } from './optionalFacets';


export interface TabConfig {
  title: string;
  fields: ReadonlyArray<string>; // list of fields
  fieldsConfig: Record<string, FacetDefinition>; // extra/override configuration
  classNames?: StylingOverride;
  defaultSort?: FacetSortType;
}

export interface TabsConfig {
  readonly tabs: ReadonlyArray<TabConfig>;
  // Facets hidden when the file index doesn't have them yet (see optionalFacets.ts).
  readonly optionalFields?: ReadonlyArray<string>;
}

interface FileFacetPanelProps {
  filters: TabsConfig;
  index: string;
  fieldMapping?: ReadonlyArray<FieldToName>;
  tabTitle: string;
  indexPrefix?: string;
  projectId?: string;
}

export const FileFacetPanel = ({
  filters,
  index,
  tabTitle,
  fieldMapping,
  indexPrefix = '',
                                 projectId,
}: FileFacetPanelProps): JSX.Element => {

  const coreDispatch = useCoreDispatch();

  const repositoryFilters = useCoreSelector((state: CoreState) =>
    selectIndexFilters(state, index),
  );

  let cohortFilter = useCoreSelector((state: CoreState) =>
    selectIndexFilters(state, COHORT_FILTER_INDEX),
  );

  if (projectId) {
    cohortFilter = {
      mode: 'and',
      root: {
        'project.project_id': {
          operator: 'in',
          field: 'project.project_id',
          operands: [projectId],
        } as Includes,
      },
    };
  }

  const cohortFilterGQL = convertFilterSetToGqlFilter(cohortFilter)

  const { requiredFields, optionalFields } = useMemo(
    () =>
      splitFacetFields(
        getAllFieldsFromFilterConfigs(filters?.tabs ?? []),
        filters?.optionalFields,
      ),
    [filters?.tabs, filters?.optionalFields],
  );

  const [accessLevel, setAccessLevel] = useState<Accessibility>(
    Accessibility.ALL,
  );

  const [facetDefinitions, setFacetDefinitions] = useState<
    Record<string, FacetDefinition>
  >({});

  const allFiltersCollapsed = useCoreSelector((state) =>
    selectAllCohortFiltersCollapsed(state, index),
  );

  const toggleAllFiltersExpanded = (expand: boolean) => {
    coreDispatch(toggleCohortBuilderAllFilters({ expand, index }));
  };

  const clearAllFilters = useCallback(() => {
    coreDispatch(clearCohortFilters({ index }));
  }, [coreDispatch, index]);


  const {
    data: requiredFacetData,
    isSuccess: isRequiredFacetsSuccess,
    isFetching: isRequiredFacetsFetching,
    isError: isFacetsQueryError,
  } = useGetFacetValuesQuery({
    cohortFilter: cohortFilterGQL,
    type: index,
    fields: requiredFields,
    filter: repositoryFilters,
    caseIdsFilterPath: "cases.case_id",
    indexPrefix: indexPrefix,
  });

  // Optional facets get their own query so a field missing from the index
  // only hides that facet instead of failing the whole panel.
  const hasOptionalFields = optionalFields.length > 0;
  const {
    data: optionalFacetData,
    isSuccess: isOptionalFacetsSuccess,
    isFetching: isOptionalFacetsFetching,
    isError: isOptionalFacetsError,
  } = useGetFacetValuesQuery(
    {
      cohortFilter: cohortFilterGQL,
      type: index,
      fields: [...optionalFields],
      filter: repositoryFilters,
      caseIdsFilterPath: "cases.case_id",
      indexPrefix: indexPrefix,
    },
    { skip: !hasOptionalFields },
  );

  const isOptionalFacetsSettled =
    !hasOptionalFields || isOptionalFacetsSuccess || isOptionalFacetsError;
  const isFacetsQuerySuccess = isRequiredFacetsSuccess && isOptionalFacetsSettled;
  const isFacetsQueryFetching =
    isRequiredFacetsFetching || (hasOptionalFields && isOptionalFacetsFetching);
  const facetData = useDeepCompareMemo(
    () =>
      isOptionalFacetsError
        ? requiredFacetData
        : { ...optionalFacetData, ...requiredFacetData },
    [requiredFacetData, optionalFacetData, isOptionalFacetsError],
  );

  // Set the facet definitions based on the data only the first time the data is
  // loaded, or again when an optional facet first returns data.
  useDeepCompareEffect(() => {
    const optionalArrived = optionalFields.some(
      (field) => facetData?.[field] && !(field in facetDefinitions),
    );
    if (
      isFacetsQuerySuccess &&
      (Object.keys(facetDefinitions).length === 0 || optionalArrived)
    ) {
      const configFacetDefs = filters?.tabs.reduce(
        (acc: Record<string, FacetDefinition>, tab: any) => {
          return { ...tab.fieldsConfig, ...acc };
        },
        {},
      );
      const facetDefs = classifyFacets(
        facetData,
        index,
        fieldMapping ?? [],
        configFacetDefs ?? {},
      );
      setFacetDefinitions(facetDefs);
    }
  }, [isFacetsQuerySuccess, facetData, facetDefinitions, index, fieldMapping, optionalFields]);

  // Show an optional facet only once its query worked and it has a definition.
  const visibleFilters = useMemo(
    () =>
      withoutFields(
        filters,
        optionalFields.filter(
          (field) => isOptionalFacetsError || !(field in facetDefinitions),
        ),
      ),
    [filters, optionalFields, isOptionalFacetsError, facetDefinitions],
  );

  const getEnumFacetData = useDeepCompareCallback(
    (field: string) => {
      let filters = undefined;
      let combineMode: CombineMode = 'or';
      if (field in repositoryFilters.root) {
        if (isIntersection(repositoryFilters.root[field])) {
          const intersectionFilters = removeIntersectionFromEnum(
            repositoryFilters.root[field],
          );
          if (intersectionFilters) {
            filters = extractEnumFilterValue(intersectionFilters);
            combineMode = 'and';
          }
        } else {
          filters = extractEnumFilterValue(repositoryFilters.root[field]);
        }
      }

      return {
        data: processBucketData(facetData?.[field]),
        enumFilters: filters,
        combineMode: combineMode,
        isSuccess: isFacetsQuerySuccess,
        isFetching: isFacetsQueryFetching,
      };
    },
    [repositoryFilters.root, facetData, isFacetsQuerySuccess],
  );

  const facetDataHooks: Record<'enum', FacetHooks | EnumFacetDataHooks> =
    useDeepCompareMemo(() => {
      return {
        enum: {
          useGetFacetData: getEnumFacetData,
          useUpdateFacetFilters: partial(useUpdateFiltersFlat, index),
          useGetFacetFilters: partial(useGetFacetFilters, index),
          useClearFilter: partial(useClearFilters, index),
          useFilterExpanded: partial(useFilterExpandedState, index),
          useToggleExpandFilter: partial(useToggleExpandFilter, index),
          useGetCombineMode: partial(useCohortFilterCombineState, index),
          useSetCombineMode: partial(useSetCohortFilterCombineState, index),
          useFieldNameToLabel: useFieldNameToLabel,
          useTotalCounts: undefined,
          useUpdateCombineMode: () => null,
        },
      };
    }, [getEnumFacetData, index]);

  if (isFacetsQueryError) {
    return <ErrorCard message="Unable to fetch data from server" />; // TODO: replace with configurable message
  }

  return (
    <DropdownPanel<'enum'>
      filters={visibleFilters}
      facetDefinitions={facetDefinitions}
      facetDataHooks={facetDataHooks}
      showAccessLevel={false}
      tabTitle={tabTitle}
      onAccessChange={setAccessLevel}
      accessLevel={accessLevel}
      allFiltersCollapsed={allFiltersCollapsed}
      toggleAllFiltersExpanded={toggleAllFiltersExpanded}
      clearAllFilters={clearAllFilters}
    />
  );
};

export default FileFacetPanel;
