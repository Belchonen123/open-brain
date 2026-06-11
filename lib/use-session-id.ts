"use client";

import { useEffect, useState } from "react";

const SESSION_STORAGE_KEY = "open-brain-session-id";
const SESSION_RESET_EVENT = "open-brain:session-reset";

function createSessionId() {
  return crypto.randomUUID();
}

export function resetOpenBrainSessionId() {
  const nextSessionId = createSessionId();
  window.localStorage.setItem(SESSION_STORAGE_KEY, nextSessionId);
  window.dispatchEvent(
    new CustomEvent<string>(SESSION_RESET_EVENT, {
      detail: nextSessionId,
    }),
  );

  return nextSessionId;
}

export function useSessionId() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const existingSessionId = window.localStorage.getItem(SESSION_STORAGE_KEY);

    if (existingSessionId) {
      setSessionId(existingSessionId);
      return;
    }

    const nextSessionId = createSessionId();
    window.localStorage.setItem(SESSION_STORAGE_KEY, nextSessionId);
    setSessionId(nextSessionId);
  }, []);

  useEffect(() => {
    const handleReset = (event: Event) => {
      setSessionId((event as CustomEvent<string>).detail);
    };

    window.addEventListener(SESSION_RESET_EVENT, handleReset);

    return () => window.removeEventListener(SESSION_RESET_EVENT, handleReset);
  }, []);

  return sessionId;
}
