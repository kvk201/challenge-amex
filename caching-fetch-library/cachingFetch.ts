import { useEffect, useSyncExternalStore } from 'react';

type UseCachingFetch = (url: string) => {
  isLoading: boolean;
  data: unknown;
  error: Error | null;
};

type CacheEntry = {
  data: unknown;
  hasData: boolean;
  error: Error | null;
  isLoading: boolean;
  version: number;
  request?: Promise<void>;
  listeners: Set<() => void>;
};

// One URL gets one place to keep its answer, loading state, and active request.
// This shared memory is what lets several components work as a team.
const cache = new Map<string, CacheEntry>();

// A fresh entry starts empty and hopeful: no answer, no error, no request yet.
const createEntry = (): CacheEntry => ({
  data: null,
  hasData: false,
  error: null,
  isLoading: false,
  version: 0,
  listeners: new Set(),
});

const getEntry = (url: string): CacheEntry => {
  let entry = cache.get(url);
  if (!entry) {
    entry = createEntry();
    cache.set(url, entry);
  }
  return entry;
};

// A small version number tells React that something worth re-reading changed.
const notify = (entry: CacheEntry): void => {
  entry.version += 1;
  entry.listeners.forEach((listener) => listener());
};

// Start or join a request once, then remember either the result or the error.
const load = (url: string, entry: CacheEntry): Promise<void> => {
  if (entry.hasData || entry.error) return Promise.resolve();
  if (entry.request) return entry.request;

  entry.isLoading = true;
  notify(entry);

  entry.request = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `Request failed with status ${response.status} ${response.statusText}`,
        );
      }
      entry.data = await response.json();
      entry.hasData = true;
    } catch (cause) {
      entry.error =
        cause instanceof Error ? cause : new Error(String(cause));
    } finally {
      entry.isLoading = false;
      entry.request = undefined;
      notify(entry);
    }
  })();

  return entry.request;
};

// Browser-facing hook: read shared memory first, fetch when needed, and subscribe
// so the component updates when the answer arrives.
export const useCachingFetch: UseCachingFetch = (url) => {
  const entry = getEntry(url);

  useEffect(() => {
    void load(url, entry);
  }, [url, entry]);

  useSyncExternalStore(
    (listener) => {
      entry.listeners.add(listener);
      return () => entry.listeners.delete(listener);
    },
    () => entry.version,
    () => entry.version,
  );

  return {
    isLoading: entry.isLoading || (!entry.hasData && entry.error === null),
    data: entry.hasData ? entry.data : null,
    error: entry.error,
  };
};

// Server-facing helper: fetch before rendering begins, and leave the answer in
// the cache so every server component can find it immediately.
export const preloadCachingFetch = async (url: string): Promise<void> => {
  const entry = getEntry(url);
  await load(url, entry);
  if (entry.error) throw entry.error;
};

// Package successful cache entries for the HTML, escaping characters that could
// accidentally close or affect a surrounding script tag.
export const serializeCache = (): string => {
  const entries: Array<{ url: string; data: unknown }> = [];
  cache.forEach((entry, url) => {
    if (entry.hasData) entries.push({ url, data: entry.data });
  });

  return JSON.stringify(entries)
    .replace(/'/g, '\\u0027')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
};

// Browser handoff: validate and restore the server's cache before hydration.
export const initializeCache = (serializedCache: string): void => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serializedCache);
  } catch (cause) {
    throw new Error(
      `Could not parse serialized cache: ${
        cause instanceof Error ? cause.message : String(cause)
      }`,
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Serialized cache must be an array');
  }

  const restored = new Map<string, CacheEntry>();
  parsed.forEach((item) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      !('url' in item) ||
      typeof item.url !== 'string' ||
      !('data' in item)
    ) {
      throw new Error('Serialized cache contains an invalid entry');
    }

    const entry = createEntry();
    entry.data = item.data;
    entry.hasData = true;
    restored.set(item.url, entry);
  });

  cache.clear();
  restored.forEach((entry, url) => cache.set(url, entry));
};

// Fresh route, fresh start: discard every remembered answer and request state.
export const wipeCache = (): void => {
  cache.clear();
};
