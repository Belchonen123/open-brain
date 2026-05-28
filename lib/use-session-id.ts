"use client";

import { useEffect, useState } from "react";

const SESSION_STORAGE_KEY = "open-brain-session-id";

export function useSessionId() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const existingSessionId = window.localStorage.getItem(SESSION_STORAGE_KEY);

    if (existingSessionId) {
      setSessionId(existingSessionId);
      return;
    }

    const nextSessionId = crypto.randomUUID();
    window.localStorage.setItem(SESSION_STORAGE_KEY, nextSessionId);
    setSessionId(nextSessionId);
  }, []);

  return sessionId;
}
