// Facets listed in a repository config's `optionalFields` are queried on their
// own. When the file index doesn't have one of them (prod before a new field's
// data is deployed), that query fails and the facets are hidden, so the rest of
// the filter panel keeps working.

interface FacetTab {
  fields: ReadonlyArray<string>;
}

export const splitFacetFields = (
  fields: ReadonlyArray<string>,
  optionalFields: ReadonlyArray<string> = [],
) => {
  const optional = new Set(optionalFields);
  return {
    requiredFields: fields.filter((field) => !optional.has(field)),
    optionalFields: fields.filter((field) => optional.has(field)),
  };
};

export const withoutFields = <T extends { tabs: ReadonlyArray<FacetTab> }>(
  filters: T,
  hiddenFields: ReadonlyArray<string>,
): T => {
  if (hiddenFields.length === 0) return filters;
  const hidden = new Set(hiddenFields);
  return {
    ...filters,
    tabs: filters.tabs.map((tab) => ({
      ...tab,
      fields: tab.fields.filter((field) => !hidden.has(field)),
    })),
  };
};
