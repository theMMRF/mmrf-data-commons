import { CASE_ID_FIELD } from '@/core/constants';
import type { Operation } from '@gen3/core';

export const COLLECTION_EVENT_FIELD = 'samples.collection_event';
export const NOT_RECORDED = 'Not recorded';

interface SampleEventCase {
  case_id: string;
  samples?: ReadonlyArray<{ collection_event?: string | null } | null> | null;
}

const isUnrecorded = (value: string | null | undefined) => {
  const normalized = value?.trim().toLowerCase();
  return (
    !normalized || normalized === 'unknown' || normalized === 'not recorded'
  );
};

export const collectSampleEvents = (cases: ReadonlyArray<SampleEventCase>) => {
  const recordedEvents = new Set<string>();
  const unrecordedCaseIds = new Set<string>();

  for (const { case_id, samples } of cases) {
    for (const sample of samples ?? []) {
      if (!sample) continue;
      const event = sample.collection_event;
      if (event == null || isUnrecorded(event)) unrecordedCaseIds.add(case_id);
      else recordedEvents.add(event);
    }
  }

  return {
    recordedEvents: [...recordedEvents].sort((a, b) => a.localeCompare(b)),
    unrecordedCaseIds: [...unrecordedCaseIds].sort(),
  };
};

export const buildCollectionEventFilter = (
  values: readonly string[],
  unrecordedCaseIds: readonly string[],
): Operation | undefined => {
  const events = values.filter((value) => value !== NOT_RECORDED);
  const operands: Operation[] = [];
  if (events.length) {
    operands.push({
      operator: 'in',
      field: COLLECTION_EVENT_FIELD,
      operands: events,
    });
  }
  if (values.includes(NOT_RECORDED) && unrecordedCaseIds.length) {
    operands.push({
      operator: 'in',
      field: CASE_ID_FIELD,
      operands: unrecordedCaseIds,
    });
  }
  return operands.length > 1 ? { operator: 'or', operands } : operands[0];
};

// The collection-event root key distinguishes these IDs from a case ID filter
// independently added by a user.
export const readCollectionEventFilter = (filter: Operation | undefined) => {
  const values: string[] = [];
  let unrecordedCaseIds: string[] = [];
  const operands = filter?.operator === 'or' ? filter.operands : [filter];

  for (const operand of operands) {
    if (operand?.operator !== 'in' && operand?.operator !== 'includes')
      continue;
    const strings = operand.operands.filter(
      (value): value is string => typeof value === 'string',
    );
    if (operand.field === COLLECTION_EVENT_FIELD) {
      values.push(...strings);
    } else if (operand.field === CASE_ID_FIELD) {
      values.push(NOT_RECORDED);
      unrecordedCaseIds = strings;
    }
  }

  return { values, unrecordedCaseIds };
};
