"use client";

import { useSyncExternalStore } from "react";
import { isArxivId } from "./arxiv";
import { paperById } from "./data";

export const bookmarkKey = "lattice-bookmarks:v1";

const changeEvent = "lattice:bookmarks";
const empty: readonly string[] = [];
let lastValue: string | null = null;
let lastIds = empty;
let visitOnly = false;

export function parseBookmarks(value: string | null): readonly string[] {
  try {
    const ids: unknown = value === null ? [] : JSON.parse(value);
    if (!Array.isArray(ids)) return empty;
    return [...new Set(ids.filter((id): id is string => typeof id === "string" && (!!paperById(id) || isArxivId(id))))];
  } catch {
    return empty;
  }
}

function readBookmarks() {
  if (visitOnly) return lastIds;

  try {
    const value = window.localStorage.getItem(bookmarkKey);
    if (value !== lastValue) {
      lastIds = parseBookmarks(value);
      lastValue = value;
    }
  } catch {
    visitOnly = true;
  }
  return lastIds;
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === bookmarkKey || event.key === null) onChange();
  };

  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useBookmarks() {
  return useSyncExternalStore<readonly string[] | null>(subscribe, readBookmarks, () => null);
}

export function toggleBookmark(id: string): { saved: boolean; persisted: boolean } {
  const ids = readBookmarks();
  const saved = !ids.includes(id);
  const updated = saved ? [id, ...ids] : ids.filter((entry) => entry !== id);
  const value = JSON.stringify(updated);

  if (!visitOnly) {
    try {
      window.localStorage.setItem(bookmarkKey, value);
    } catch {
      visitOnly = true;
    }
  }
  lastIds = updated;
  lastValue = value;
  window.dispatchEvent(new Event(changeEvent));

  return { saved, persisted: !visitOnly };
}
