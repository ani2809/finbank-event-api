
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.fn();
const mockRelease = vi.fn();

const mockClient = {
  query: mockQuery,
  release: mockRelease,
};

vi.mock("../config/database.js", () => ({
  pool: {
    connect: vi.fn(() => Promise.resolve(mockClient)),
  },
}));

import { transferMoney , depositMoney } from "../repositories/transaction.repository.js";

describe("Transaction Repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should transfer money successfully and commit the transaction", async () => {
    const transactionResult = {
      id: "transaction-001",
      fromAccountId: "account-001",
      toAccountId: "account-002",
      amount: "100.00",
      status: "COMPLETED",
      transactionType: "TRANSFER",
      createdAt: new Date(),
    };

    mockQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ id: "account-001", balance: "500.00" }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: "account-002" }],
      })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [transactionResult] })
      .mockResolvedValueOnce({ rows: [] });

    const result = await transferMoney(
      "account-001",
      "account-002",
      100,
      "test-transfer-001"
    );

    expect(result).toEqual(transactionResult);
    expect(mockQuery).toHaveBeenCalledWith("BEGIN");
    expect(mockQuery).toHaveBeenCalledWith("COMMIT");

    expect(
      mockQuery.mock.calls.some(([sql]) =>
        String(sql).includes("FOR UPDATE")
      )
    ).toBe(true);

    expect(mockRelease).toHaveBeenCalledOnce();
  });
   

  it("should deposit money successfully and commit the transaction", async () => {
    const depositResult = {
      id: "deposit-001",
      fromAccountId: null,
      toAccountId: "account-001",
      amount: "200.00",
      status: "COMPLETED",
      transactionType: "DEPOSIT",
      createdAt: new Date(),
    };

    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // Idempotency lookup
      .mockResolvedValueOnce({
        rows: [{ id: "account-001" }],
      }) // Lock account
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // Update balance
      .mockResolvedValueOnce({ rows: [depositResult] }) // Insert transaction
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const result = await depositMoney(
      "account-001",
      200,
      "test-deposit-001"
    );

    expect(result).toEqual(depositResult);
    expect(mockQuery).toHaveBeenCalledWith("BEGIN");
    expect(mockQuery).toHaveBeenCalledWith("COMMIT");

    expect(
      mockQuery.mock.calls.some(([sql]) =>
        String(sql).includes("FOR UPDATE")
      )
    ).toBe(true);

    expect(mockRelease).toHaveBeenCalledOnce();
  });

  it("should return existing deposit for a repeated idempotency key", async () => {
    const existingDeposit = {
      id: "deposit-existing",
      fromAccountId: null,
      toAccountId: "account-001",
      amount: "200.00",
      status: "COMPLETED",
      transactionType: "DEPOSIT",
      createdAt: new Date(),
    };

    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({
        rows: [existingDeposit],
      }) // Existing transaction
      .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

    const result = await depositMoney(
      "account-001",
      200,
      "test-deposit-existing-001"
    );

    expect(result).toEqual(existingDeposit);
    expect(mockQuery).toHaveBeenCalledWith("ROLLBACK");
    expect(mockQuery).not.toHaveBeenCalledWith("COMMIT");
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockRelease).toHaveBeenCalledOnce();
  });

  it("should rollback when sender has insufficient balance", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ id: "account-001", balance: "50.00" }],
      })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      transferMoney(
        "account-001",
        "account-002",
        100,
        "test-transfer-insufficient-001"
      )
    ).rejects.toThrow("Insufficient balance");

    expect(mockQuery).toHaveBeenCalledWith("ROLLBACK");
    expect(mockQuery).not.toHaveBeenCalledWith("COMMIT");
    expect(mockRelease).toHaveBeenCalledOnce();
  });

  it("should return the existing transaction for a repeated idempotency key", async () => {
    const existingTransaction = {
      id: "transaction-existing",
      fromAccountId: "account-001",
      toAccountId: "account-002",
      amount: "100.00",
      status: "COMPLETED",
      transactionType: "TRANSFER",
      createdAt: new Date(),
    };

    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({
        rows: [existingTransaction],
      }) // Existing transaction
      .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

    const result = await transferMoney(
      "account-001",
      "account-002",
      100,
      "test-transfer-existing-001"
    );

    expect(result).toEqual(existingTransaction);
    expect(mockQuery).toHaveBeenCalledWith("ROLLBACK");
    expect(mockQuery).not.toHaveBeenCalledWith("COMMIT");

    // No balance updates or new transaction insertion.
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockRelease).toHaveBeenCalledOnce();
  });
});
