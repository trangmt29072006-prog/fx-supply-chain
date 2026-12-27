"use client";

import * as React from "react";
import {
  resolveContractRepository,
  type Contract,
  type ContractInput,
} from "@/lib/contracts";
import {
  isDemoPresentationActive,
  PRESENTATION_EVENT,
} from "@/lib/demo/presentationMode";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";

export type StorageMode = "supabase" | "demo_presentation" | "local_demo";

export function useContracts() {
  const { user, loading: authLoading } = useAuth();
  const [presentationActive, setPresentationActive] = React.useState(false);

  React.useEffect(() => {
    const syncPresentation = () =>
      setPresentationActive(isDemoPresentationActive());
    syncPresentation();
    window.addEventListener(PRESENTATION_EVENT, syncPresentation);
    window.addEventListener("storage", syncPresentation);
    return () => {
      window.removeEventListener(PRESENTATION_EVENT, syncPresentation);
      window.removeEventListener("storage", syncPresentation);
    };
  }, []);

  const repository = React.useMemo(() => {
    const supabaseClient = getSupabaseBrowserClient();
    return resolveContractRepository({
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

  const [contracts, setContracts] = React.useState<Contract[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  const loadContracts = React.useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      const items = await repository.list();
      setContracts(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách hợp đồng."
      );
    } finally {
      setLoading(false);
    }
  }, [repository, authLoading]);

  React.useEffect(() => {
    void loadContracts();
  }, [loadContracts]);

  const createContract = React.useCallback(
    async (input: ContractInput): Promise<Contract> => {
      setSuccessMessage(null);
      const created = await repository.create(input);
      await loadContracts();
      setSuccessMessage(
        `Đã tạo hợp đồng ${created.contractReference} thành công.`
      );
      return created;
    },
    [repository, loadContracts]
  );

  const updateContract = React.useCallback(
    async (id: string, input: ContractInput): Promise<Contract> => {
      setSuccessMessage(null);
      const updated = await repository.update(id, input);
      await loadContracts();
      setSuccessMessage(
        `Đã cập nhật hợp đồng ${updated.contractReference} thành công.`
      );
      return updated;
    },
    [repository, loadContracts]
  );

  const deleteContract = React.useCallback(
    async (id: string): Promise<boolean> => {
      setSuccessMessage(null);
      const deleted = await repository.delete(id);
      await loadContracts();
      if (deleted) {
        setSuccessMessage("Đã xóa hợp đồng thành công.");
      }
      return deleted;
    },
    [repository, loadContracts]
  );

  const resetDemoData = React.useCallback(async () => {
    setSuccessMessage(null);
    const items = await repository.resetDemoSeed();
    setContracts(items);
    setSuccessMessage("Đã khôi phục danh sách hợp đồng mẫu.");
  }, [repository]);

  const clearSuccess = React.useCallback(() => setSuccessMessage(null), []);

  return {
    contracts,
    loading: loading || authLoading,
    error,
    successMessage,
    clearSuccess,
    backendName: repository.backendName,
    storageMode,
    refresh: loadContracts,
    createContract,
    updateContract,
    deleteContract,
    resetDemoData,
  };
}
