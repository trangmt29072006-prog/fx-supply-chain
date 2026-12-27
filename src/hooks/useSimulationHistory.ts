"use client";

import * as React from "react";
import {
  resolveSimulationRepository,
  type SimulationHistoryInput,
  type SimulationHistoryRecord,
} from "@/lib/simulations";
import {
  isDemoPresentationActive,
  PRESENTATION_EVENT,
} from "@/lib/demo/presentationMode";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import type { StorageMode } from "./useContracts";

export function useSimulationHistory() {
  const { user, loading: authLoading } = useAuth();
  const [presentationActive, setPresentationActive] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setPresentationActive(isDemoPresentationActive());
    sync();
    window.addEventListener(PRESENTATION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PRESENTATION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const repository = React.useMemo(() => {
    const supabaseClient = getSupabaseBrowserClient();
    return resolveSimulationRepository({
      supabaseClient,
      userId: user?.id ?? null,
      demoPresentationActive: presentationActive,
    });
  }, [user?.id, presentationActive]);

  const storageMode: StorageMode = presentationActive
    ? "demo_presentation"
    : repository.backendName === "supabase"
      ? "supabase"
      : "local_demo";

  const [records, setRecords] = React.useState<SimulationHistoryRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  const loadRecords = React.useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      const items = await repository.list();
      setRecords(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải lịch sử mô phỏng tỷ giá."
      );
    } finally {
      setLoading(false);
    }
  }, [repository, authLoading]);

  React.useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const saveSimulation = React.useCallback(
    async (input: SimulationHistoryInput): Promise<boolean> => {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);
      try {
        const saved = await repository.create(input);
        await loadRecords();
        setSuccessMessage(
          storageMode === "supabase"
            ? `Đã lưu kịch bản "${saved.title}" lên Supabase.`
            : `Đã lưu kịch bản "${saved.title}" vào bộ nhớ cục bộ (DEMO).`
        );
        return true;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Không thể lưu lịch sử mô phỏng."
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [repository, loadRecords, storageMode]
  );

  const deleteSimulation = React.useCallback(
    async (id: string): Promise<void> => {
      setError(null);
      setSuccessMessage(null);
      try {
        await repository.delete(id);
        await loadRecords();
        setSuccessMessage("Đã xóa bản ghi lịch sử mô phỏng.");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Không thể xóa bản ghi lịch sử."
        );
      }
    },
    [repository, loadRecords]
  );

  const clearFeedback = React.useCallback(() => {
    setError(null);
    setSuccessMessage(null);
  }, []);

  return {
    records,
    loading: loading || authLoading,
    saving,
    error,
    successMessage,
    clearFeedback,
    storageMode,
    refresh: loadRecords,
    saveSimulation,
    deleteSimulation,
  };
}
