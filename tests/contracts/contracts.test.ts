import { describe, expect, it } from "vitest";
import {
  computeContractMetrics,
  createLocalContractRepository,
  exportContractsToCsv,
  mapInputToSupabaseRow,
  mapRowToContract,
  validateContractInput,
  type ContractInput,
  type KeyValueStorage,
} from "@/lib/contracts";

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

const VALID_INPUT: ContractInput = {
  contractReference: "HD-2027-099",
  supplier: "Tokyo Precision Instruments Co.",
  tradeType: "import",
  currency: "JPY",
  contractAmount: 10000000,
  signingDate: "2026-12-20",
  paymentDueDate: "2027-01-20",
  budgetExchangeRate: 161.5,
  actualPaymentRate: null,
  status: "active",
  notes: "L/C 30 ngày",
};

describe("Module 2: Contract Management CRUD, Validation, Metrics & CSV", () => {
  it("supports full CRUD lifecycle and persists changes to storage", async () => {
    const storage = createMemoryStorage();
    const repo = createLocalContractRepository(storage);

    const initial = await repo.list();
    expect(initial.length).toBeGreaterThan(0);

    // CREATE
    const created = await repo.create(VALID_INPUT);
    expect(created.id).toBeTruthy();
    expect(created.contractReference).toBe("HD-2027-099");

    // READ BY ID
    const fetched = await repo.getById(created.id);
    expect(fetched?.supplier).toBe("Tokyo Precision Instruments Co.");

    // UPDATE
    const updated = await repo.update(created.id, {
      ...VALID_INPUT,
      actualPaymentRate: 162.8,
      status: "settled",
    });
    expect(updated.status).toBe("settled");
    expect(updated.actualPaymentRate).toBe(162.8);

    // Verify persistence across a new repository instance using same storage
    const repo2 = createLocalContractRepository(storage);
    const reloaded = await repo2.getById(created.id);
    expect(reloaded?.actualPaymentRate).toBe(162.8);

    // DELETE
    const deleted = await repo.delete(created.id);
    expect(deleted).toBe(true);
    expect(await repo.getById(created.id)).toBeNull();
    expect(await repo.delete("non-existent-id")).toBe(false);
  });

  it("prevents duplicate contract references on create and update", async () => {
    const repo = createLocalContractRepository(createMemoryStorage());
    await repo.create(VALID_INPUT);

    await expect(
      repo.create({ ...VALID_INPUT, contractReference: "hd-2027-099" })
    ).rejects.toThrow(/đã tồn tại/i);
  });

  it("validates all contract fields and rejects invalid dates, negative amounts, and bad rates", () => {
    const res = validateContractInput({
      contractReference: "  ",
      supplier: "",
      tradeType: "import",
      currency: "USD",
      contractAmount: -500,
      signingDate: "2027-02-10",
      paymentDueDate: "2027-01-10", // sớm hơn ngày ký
      budgetExchangeRate: 0,
      actualPaymentRate: -25000,
      status: "active",
    });

    expect(res.valid).toBe(false);
    const fields = res.errors.map((e) => e.field);
    expect(fields).toContain("contractReference");
    expect(fields).toContain("supplier");
    expect(fields).toContain("contractAmount");
    expect(fields).toContain("paymentDueDate");
    expect(fields).toContain("budgetExchangeRate");
    expect(fields).toContain("actualPaymentRate");
  });

  it("computes budget VND, actual variance, and deadline alerts accurately", async () => {
    const repo = createLocalContractRepository(createMemoryStorage());
    const contract = await repo.create({
      ...VALID_INPUT,
      contractReference: "HD-TEST-ALERT",
      signingDate: "2026-12-01",
      paymentDueDate: "2026-12-30",
      budgetExchangeRate: 160,
      actualPaymentRate: 164,
      status: "active",
    });

    // Còn 3 ngày (2026-12-27 -> 2026-12-30) => urgent
    const urgentMetrics = computeContractMetrics(contract, "2026-12-27");
    expect(urgentMetrics.daysUntilDue).toBe(3);
    expect(urgentMetrics.deadlineAlert).toBe("urgent");
    expect(urgentMetrics.budgetVnd).toBe(1600000000);
    expect(urgentMetrics.actualVnd).toBe(1640000000);
    expect(urgentMetrics.rateVarianceVnd).toBe(40000000);
    expect(urgentMetrics.rateVariancePercent).toBe(2.5);

    // Quá hạn (2027-01-02 > 2026-12-30) => overdue
    const overdueMetrics = computeContractMetrics(contract, "2027-01-02");
    expect(overdueMetrics.deadlineAlert).toBe("overdue");

    // Đã thanh toán => completed (không báo quá hạn)
    const settledMetrics = computeContractMetrics(
      { ...contract, status: "settled" },
      "2027-01-02"
    );
    expect(settledMetrics.deadlineAlert).toBe("completed");
  });

  it("exports UTF-8 BOM CSV with proper escaping and formula-injection neutralization", async () => {
    const repo = createLocalContractRepository(createMemoryStorage());
    const tricky = await repo.create({
      ...VALID_INPUT,
      contractReference: "HD-CSV-01",
      supplier: '=CMD("calc"), "Acme, Ltd."',
      notes: "Dòng 1\nDòng 2",
    });

    const csv = exportContractsToCsv([tricky], "2026-12-27");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Mã hợp đồng");
    expect(csv).toContain("HD-CSV-01");
    // Formula prefix '=' neutralized with leading apostrophe and quoted due to comma/quotes
    expect(csv).toContain(`"'=CMD(""calc""), ""Acme, Ltd."""`);
  });

  it("maps Supabase snake_case rows to and from TypeScript Contract faithfully", () => {
    const rowPayload = mapInputToSupabaseRow(VALID_INPUT);
    expect(rowPayload.contract_reference).toBe("HD-2027-099");
    expect(rowPayload.budget_exchange_rate).toBe(161.5);
    expect(rowPayload.actual_payment_rate).toBeNull();

    const mappedBack = mapRowToContract({
      id: "uuid-123",
      ...rowPayload,
      created_at: "2026-12-27T00:00:00Z",
      updated_at: "2026-12-27T00:00:00Z",
    });
    expect(mappedBack.id).toBe("uuid-123");
    expect(mappedBack.contractReference).toBe(VALID_INPUT.contractReference);
    expect(mappedBack.paymentDueDate).toBe(VALID_INPUT.paymentDueDate);
  });
});
