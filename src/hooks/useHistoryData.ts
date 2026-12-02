import { useEffect, useState } from "react";
import type { AnalysisResult } from "../types";
import { getHistory } from "../services/storage";
import { supabase } from "../services/supabase";
import { getCloudHistory } from "../services/cloudData";

export function useHistoryData() {
  const [history, setHistory] = useState<AnalysisResult[]>(() => getHistory());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const loadCloud = async () => {
      if (!active) return;
      setLoading(true);
      setError(null);
      try {
        const cloudHistory = await getCloudHistory();
        if (active) setHistory(cloudHistory);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load cloud scan history.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setError(sessionError.message);
      } else if (data.session) {
        void loadCloud();
      } else {
        setHistory(getHistory());
      }
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setHistory(getHistory());
        setLoading(false);
        setError(null);
      } else {
        window.setTimeout(() => { void loadCloud(); }, 0);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { history, loading, error };
}
