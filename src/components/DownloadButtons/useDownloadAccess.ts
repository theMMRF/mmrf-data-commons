import { useEffect, useState } from 'react';
import {
  type AuthzMapping,
  GEN3_INDEXD_API,
  type IndexObject,
  useGetAuthzMappingsQuery,
} from '@gen3/core';

type FileRecord = Pick<IndexObject, 'did' | 'authz' | 'urls'>;
type Result = { id: string; record?: FileRecord; error?: boolean };
type Lookup = { id: string; resolve: (result: Result) => void };

// Batch rows mounted together. Never cache records or request signed URLs here.
let pending: Lookup[] = [];

async function loadRecords(batch: Lookup[]) {
  const ids = [...new Set(batch.map(({ id }) => id))].join(',');
  try {
    const response = await fetch(
      `${GEN3_INDEXD_API}/index/?${new URLSearchParams({ ids })}`,
      { credentials: 'include', cache: 'no-store' },
    );
    if (!response.ok) throw new Error();
    const { records }: { records: FileRecord[] } = await response.json();
    const byId = new Map(records.map((record) => [record.did, record]));
    batch.forEach(({ id, resolve }) => resolve({ id, record: byId.get(id) }));
  } catch {
    batch.forEach(({ id, resolve }) => resolve({ id, error: true }));
  }
}

function flush() {
  const batch = pending;
  pending = [];
  // Bound the query string even on large pages.
  for (let i = 0; i < batch.length; i += 50) {
    void loadRecords(batch.slice(i, i + 50));
  }
}

function canDownload(record: FileRecord, grants: AuthzMapping) {
  const allowed = Object.entries(grants).filter(
    ([, actions]) =>
      Array.isArray(actions) &&
      actions.some(
        ({ service, method }) =>
          (service === 'fence' || service === '*') &&
          (method === 'read-storage' || method === '*'),
      ),
  );
  const paths = record.authz;
  return (
    Array.isArray(paths) &&
    paths.length > 0 &&
    paths.every(
      (path) =>
        typeof path === 'string' &&
        path.startsWith('/') &&
        allowed.some(
          ([resource]) =>
            resource === '/' ||
            resource === path ||
            path.startsWith(resource + '/'),
        ),
    )
  );
}

export const DOWNLOAD_DENIED = "You don't have permission to download this file.";

export function useDownloadAccess(id: string) {
  const {
    currentData: grants,
    isError,
    isFetching,
  } = useGetAuthzMappingsQuery();
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    if (!id) return;
    const lookup = { id, resolve: setResult };
    if (!pending.length) queueMicrotask(flush);
    pending.push(lookup);
    return () => {
      lookup.resolve = () => {};
    };
  }, [id]);

  if (!id) return 'File unavailable.';
  if (isError || (result?.id === id && result.error))
    return 'Could not check download access. Reload to try again.';
  if (isFetching || !grants || result?.id !== id)
    return 'Checking download access…';
  if (!result.record || !canDownload(result.record, grants))
    return DOWNLOAD_DENIED;
  if (!result.record.urls?.length) return 'File unavailable.';
  return null;
}
