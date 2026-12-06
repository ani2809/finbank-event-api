
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../repositories/transaction.repository.js", () => ({
  transferMoney: vi.fn(),
  findTransactionsByAccount: vi.fn(),
  depositMoney: vi.fn(),
}));

import {
  transferMoney,
  findTransactionsByAccount,
  depositMoney,
} from "../repositories/transaction.repository.js";

import {
  executeTransfer,
  getAccountTransactions,
  executeDeposit,
} from "../services/transaction.service.js";

describe("Transaction Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("executeTransfer", () => {
    it("should reject missing account IDs", async () => {
      await expect(
        executeTransfer("", "account-2", 100, "key-1")
      ).rejects.toThrow("Source and destination accounts are required");
    });

    it("should reject transfers to the same account", async () => {
      await expect(
        executeTransfer("account-1", "account-1", 100, "key-1")
      ).rejects.toThrow("Cannot transfer to the same account");
    });

    it("should reject zero, negative, or invalid amounts", async () => {
      for (const amount of [0, -10, NaN, Infinity]) {
        await expect(
          executeTransfer("account-1", "account-2", amount, "key-1")
        ).rejects.toThrow("Transfer amount must be greater than zero");
      }
    });

    it("should reject a missing or blank idempotency key", async () => {
      for (const key of ["", "   "]) {
        await expect(
          executeTransfer("account-1", "account-2", 100, key)
        ).rejects.toThrow("Idempotency key is required");
      }
    });

    it("should call the repository for a valid transfer", async () => {
      vi.mocked(transferMoney).mockResolvedValue({} as any);

      await executeTransfer("account-1", "account-2", 100, "key-1");

      expect(transferMoney).toHaveBeenCalledWith(
        "account-1",
        "account-2",
        100,
        "key-1"
      );
    });
  });

  describe("getAccountTransactions", () => {
    it("should reject a missing account ID", async () => {
      await expect(
        getAccountTransactions("")
      ).rejects.toThrow("Account ID is required");
    });

    it("should call the repository for a valid account ID", async () => {
      vi.mocked(findTransactionsByAccount).mockResolvedValue([]);

      await expect(
        getAccountTransactions("account-1")
      ).resolves.toEqual([]);

      expect(findTransactionsByAccount).toHaveBeenCalledWith("account-1");
    });
  });

  describe("executeDeposit", () => {
    it("should reject a missing account ID", async () => {
      await expect(
        executeDeposit("", 100, "key-1")
      ).rejects.toThrow("Account ID is required");
    });

    it("should reject zero, negative, or invalid amounts", async () => {
      for (const amount of [0, -10, NaN, Infinity]) {
        await expect(
          executeDeposit("account-1", amount, "key-1")
        ).rejects.toThrow("Deposit amount must be greater than zero");
      }
    });

    it("should reject a missing or blank idempotency key", async () => {
      for (const key of ["", "   "]) {
        await expect(
          executeDeposit("account-1", 100, key)
        ).rejects.toThrow("Idempotency key is required");
      }
    });

    it("should call the repository for a valid deposit", async () => {
      vi.mocked(depositMoney).mockResolvedValue({} as any);

      await executeDeposit("account-1", 100, "key-1");

      expect(depositMoney).toHaveBeenCalledWith(
        "account-1",
        100,
        "key-1"
      );
    });
  });
});
