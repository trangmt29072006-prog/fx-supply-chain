import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createSupabaseContractRepository,
  resolveContractRepository,
  type ContractInput,
} from "@/lib/contracts";
import {
  createLocalSimulationRepository,
  createSupabaseSimulationRepository,
  resolveSimulationRepository,
  validateSimulationHistoryInput,
  type SimulationHistoryInput,
} from "@/lib/simulations";
import {
  getUserProfile,
  upsertUserProfile,
  validateProfileUpdateInput,
} from "@/lib/supabase/profileService";
import type { KeyValueStorage } from "@/lib/contracts/localRepository";

const TEST_USER_ID = "user-uuid-001";

const SAMPLE_CONTRACT_INPUT: ContractInput = {
  contractReference: "HD-SB-2027-01",
  supplier: "Seoul Semiconductor Co.",
  tradeType: "import",
  currency: "USD",
  contractAmount: 50000,
  signingDate: "2026-12-20",
  paymentDueDate: "2027-01-20",
  budgetExchangeRate: 26000,
  actualPaymentRate: null,
  status: "active",
  notes: "Test Supabase contract",
};

const SAMPLE_SIM_INPUT: SimulationHistoryInput = {
  title: "Kịch bản L/C Tháng 1",
  contractCurrency: "USD",
  foreignAmount: 100000,
  baselineRate: 26016,
  baselineVnd: 2601600000,
  customShockPercent: 3.5,
  bestCaseVnd: 2471520000,
  worstCaseVnd: 2731680000,
  scenarios: [],
  notes: "Kiểm thử lưu lịch sử",
};

function createMemoryStorage(): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
  };
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Supabase Integration Layer (Repositories, Profiles, Security)", () => {
  it("resolves Supabase repository only when authenticated and not in Demo Presentation Mode", () => {
    const fakeClient = {} as SupabaseClient;

    const demoRepo = resolveContractRepository({
      supabaseClient: fakeClient,
      userId: TEST_USER_ID,
      demoPresentationActive: true,
    });
    expect(demoRepo.backendName).toBe("local");

    const anonRepo = resolveContractRepository({
      supabaseClient: fakeClient,
      userId: null,
      demoPresentationActive: false,
    });
    expect(anonRepo.backendName).toBe("local");

    const authRepo = resolveContractRepository({
      supabaseClient: fakeClient,
      userId: TEST_USER_ID,
      demoPresentationActive: false,
    });
    expect(authRepo.backendName).toBe("supabase");

    const simAuthRepo = resolveSimulationRepository({
      supabaseClient: fakeClient,
      userId: TEST_USER_ID,
      demoPresentationActive: false,
    });
    expect(simAuthRepo.backendName).toBe("supabase");
  });

  it("executes SupabaseContractRepository CRUD scoped to user_id and handles duplicate 23505 errors", async () => {
    const dbRow = {
      id: "sb-ct-1",
      user_id: TEST_USER_ID,
      contract_reference: "HD-SB-2027-01",
      supplier: "Seoul Semiconductor Co.",
      trade_type: "import",
      currency: "USD",
      contract_amount: 50000,
      signing_date: "2026-12-20",
      payment_due_date: "2027-01-20",
      budget_exchange_rate: 26000,
      actual_payment_rate: null,
      status: "active",
      notes: "Test Supabase contract",
      created_at: "2026-12-27T00:00:00.000Z",
      updated_at: "2026-12-27T00:00:00.000Z",
    };

    const insertSpy = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: dbRow, error: null }),
      }),
    });

    const eqSpy = vi.fn().mockReturnValue({
      order: vi.fn().mockResolvedValue({ data: [dbRow], error: null }),
    });

    const mockClient = {
      from: vi.fn((table: string) => {
        expect(table).toBe("contracts");
        return {
          select: vi.fn().mockReturnValue({ eq: eqSpy }),
          insert: insertSpy,
          delete: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi
                  .fn()
                  .mockResolvedValue({ data: [{ id: "sb-ct-1" }], error: null }),
              }),
            }),
          }),
        };
      }),
    } as unknown as SupabaseClient;

    const repo = createSupabaseContractRepository(mockClient, TEST_USER_ID);
    const created = await repo.create(SAMPLE_CONTRACT_INPUT);
    expect(created.id).toBe("sb-ct-1");
    expect(created.contractReference).toBe("HD-SB-2027-01");
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: TEST_USER_ID })
    );

    const listed = await repo.list();
    expect(listed).toHaveLength(1);
    expect(eqSpy).toHaveBeenCalledWith("user_id", TEST_USER_ID);

    const deleted = await repo.delete("sb-ct-1");
    expect(deleted).toBe(true);

    // Kiểm tra thông báo lỗi thân thiện khi trùng mã hợp đồng (PostgreSQL 23505)
    const dupClient = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "23505", message: "duplicate key value" },
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const dupRepo = createSupabaseContractRepository(dupClient, TEST_USER_ID);
    await expect(dupRepo.create(SAMPLE_CONTRACT_INPUT)).rejects.toThrow(
      /đã tồn tại trong tài khoản/i
    );
  });

  it("supports SimulationHistoryRepository CRUD in both local demo mode and Supabase mode", async () => {
    const localRepo = createLocalSimulationRepository(createMemoryStorage());
    const initial = await localRepo.list();
    expect(initial.length).toBeGreaterThan(0);

    const createdLocal = await localRepo.create(SAMPLE_SIM_INPUT);
    expect(createdLocal.title).toBe("Kịch bản L/C Tháng 1");
    expect(await localRepo.delete(createdLocal.id)).toBe(true);

    const invalidCheck = validateSimulationHistoryInput({
      ...SAMPLE_SIM_INPUT,
      title: "   ",
      foreignAmount: -10,
    });
    expect(invalidCheck.valid).toBe(false);

    const sbRow = {
      id: "sb-sim-1",
      user_id: TEST_USER_ID,
      title: SAMPLE_SIM_INPUT.title,
      contract_currency: SAMPLE_SIM_INPUT.contractCurrency,
      foreign_amount: SAMPLE_SIM_INPUT.foreignAmount,
      baseline_rate: SAMPLE_SIM_INPUT.baselineRate,
      baseline_vnd: SAMPLE_SIM_INPUT.baselineVnd,
      custom_shock_percent: SAMPLE_SIM_INPUT.customShockPercent,
      best_case_vnd: SAMPLE_SIM_INPUT.bestCaseVnd,
      worst_case_vnd: SAMPLE_SIM_INPUT.worstCaseVnd,
      scenarios_json: [],
      notes: SAMPLE_SIM_INPUT.notes,
      created_at: "2026-12-27T00:00:00.000Z",
    };

    const mockSbClient = {
      from: vi.fn((table: string) => {
        expect(table).toBe("simulation_history");
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: sbRow, error: null }),
            }),
          }),
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: [sbRow], error: null }),
              }),
            }),
          }),
        };
      }),
    } as unknown as SupabaseClient;

    const sbRepo = createSupabaseSimulationRepository(
      mockSbClient,
      TEST_USER_ID
    );
    const savedSb = await sbRepo.create(SAMPLE_SIM_INPUT);
    expect(savedSb.id).toBe("sb-sim-1");
    expect((await sbRepo.list()).length).toBe(1);
  });

  it("validates and maps user profiles cleanly via profileService", async () => {
    expect(
      validateProfileUpdateInput({
        fullName: "   ",
        companyName: "Test",
        roleTitle: "CFO",
        defaultCurrency: "USD",
      }).valid
    ).toBe(false);

    const profileRow = {
      id: TEST_USER_ID,
      email: "cfo@donghai.vn",
      full_name: "Nguyễn Minh Khôi",
      company_name: "XNK Đông Hải",
      role_title: "Giám đốc Tài chính",
      default_currency: "EUR",
      created_at: "2026-12-27T00:00:00.000Z",
      updated_at: "2026-12-27T00:00:00.000Z",
    };

    const mockClient = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi
              .fn()
              .mockResolvedValue({ data: profileRow, error: null }),
          }),
        }),
        upsert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi
              .fn()
              .mockResolvedValue({ data: profileRow, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const fetched = await getUserProfile(mockClient, TEST_USER_ID);
    expect(fetched?.companyName).toBe("XNK Đông Hải");
    expect(fetched?.defaultCurrency).toBe("EUR");

    const saved = await upsertUserProfile(
      mockClient,
      TEST_USER_ID,
      "cfo@donghai.vn",
      {
        fullName: "Nguyễn Minh Khôi",
        companyName: "XNK Đông Hải",
        roleTitle: "Giám đốc Tài chính",
        defaultCurrency: "EUR",
      }
    );
    expect(saved.fullName).toBe("Nguyễn Minh Khôi");
  });

  it("never references a Supabase service role key in any src/ file", () => {
    const srcDir = path.resolve(import.meta.dirname, "../../src");
    const files = collectSourceFiles(srcDir);
    const forbiddenPattern = /SUPABASE_SERVICE_ROLE|service_role/i;

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      expect(
        forbiddenPattern.test(content),
        `Found forbidden service role reference in ${file}`
      ).toBe(false);
    }
  });
});
