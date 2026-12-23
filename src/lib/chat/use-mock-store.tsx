"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { CLEAR_MOCK_DATA_EVENT } from "./clear-browser-data";
import {
  MOCK_STORAGE_KEY,
  createSeedState,
  parseMockState,
  serializeMockState,
  type MockState,
} from "./mock-store";

/**
 * Browser-persisted mock store for Phase 03 development preview
 * (ADR-019). Data lives only in localStorage and is clearly labeled
 * mock in the UI. Phase 04 replaces this path with the server
 * gateway + PostgreSQL persistence.
 *
 * Implemented as an external store (useSyncExternalStore) so the
 * first client render matches SSR, then swaps to the persisted
 * browser state after hydration.
 */

interface MockStoreContextValue {
  state: MockState;
  ready: boolean;
  update: (updater: (current: MockState) => MockState) => void;
  setState: Dispatch<SetStateAction<MockState>>;
}

const MockStoreContext = createContext<MockStoreContextValue | null>(null);

const seedSnapshot = serializeMockState(createSeedState());
let currentSnapshot: string = seedSnapshot;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);

  const onStorage = (event: StorageEvent) => {
    if (event.key === MOCK_STORAGE_KEY) {
      const stored = parseMockState(event.newValue);
      currentSnapshot = stored ? serializeMockState(stored) : seedSnapshot;
      notify();
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): string {
  if (!storageLoaded && typeof window !== "undefined") {
    storageLoaded = true;
    loadFromStorageOnce();
  }
  return currentSnapshot;
}

function getServerSnapshot(): string {
  return seedSnapshot;
}

function loadFromStorageOnce() {
  try {
    const stored = parseMockState(window.localStorage.getItem(MOCK_STORAGE_KEY));
    if (stored) {
      currentSnapshot = serializeMockState(stored);
    }
  } catch {
    // Storage unavailable: keep the in-memory seed.
  }
}

let storageLoaded = false;

/** Issue #60: reset the singleton so cleared chats cannot resurrect. */
export function resetMockStore(): void {
  currentSnapshot = seedSnapshot;
  storageLoaded = false;
  notify();
}

if (typeof window !== "undefined") {
  window.addEventListener(CLEAR_MOCK_DATA_EVENT, resetMockStore);
}

function writeState(next: MockState) {
  currentSnapshot = serializeMockState(next);
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, currentSnapshot);
  } catch {
    // Non-fatal: in-memory state still applies for this session.
  }
  notify();
}

function parseSnapshot(serialized: string): MockState {
  return parseMockState(serialized) ?? createSeedState();
}

const emptySubscribe = () => () => {};

export function MockStoreProvider({ children }: { children: ReactNode }) {
  const serialized = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const state = useMemo(() => parseSnapshot(serialized), [serialized]);

  const setState = useCallback<Dispatch<SetStateAction<MockState>>>((action) => {
    const current = parseSnapshot(currentSnapshot);
    const next = typeof action === "function" ? action(current) : action;
    writeState(next);
  }, []);

  const update = useCallback(
    (updater: (current: MockState) => MockState) => {
      setState(updater);
    },
    [setState],
  );

  const value = useMemo<MockStoreContextValue>(
    () => ({ state, ready, update, setState }),
    [state, ready, update, setState],
  );

  return <MockStoreContext.Provider value={value}>{children}</MockStoreContext.Provider>;
}

export function useMockStore(): MockStoreContextValue {
  const context = useContext(MockStoreContext);
  if (!context) {
    throw new Error("useMockStore must be used within MockStoreProvider.");
  }
  return context;
}
