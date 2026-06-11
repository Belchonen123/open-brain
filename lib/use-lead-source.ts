"use client";

import { useEffect, useState } from "react";

const SOURCE_STORAGE_KEY = "open-brain-lead-source";
const SOURCE_QUERY_PARAM = "ref";
const DEFAULT_SOURCE = "direct";
const MAX_SOURCE_LENGTH = 64;

function normalize(raw: string) {
  return raw
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SOURCE_LENGTH)
    .toLowerCase();
}

export function useLeadSource() {
  const [source, setSource] = useState<string>(DEFAULT_SOURCE);

  useEffect(() => {
    const url = new URL(window.location.href);
    const refParam = url.searchParams.get(SOURCE_QUERY_PARAM);

    if (refParam) {
      const normalized = normalize(refParam);
      if (normalized.length > 0) {
        window.localStorage.setItem(SOURCE_STORAGE_KEY, normalized);
        setSource(normalized);
        return;
      }
    }

    const stored = window.localStorage.getItem(SOURCE_STORAGE_KEY);
    if (stored) {
      setSource(stored);
    }
  }, []);

  return source;
}

export { DEFAULT_SOURCE as DEFAULT_LEAD_SOURCE };
