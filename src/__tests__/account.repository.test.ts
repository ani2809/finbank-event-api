
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockQuery } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
}));

vi.mock("../config/database.js", () => ({
  pool: {
    query: mockQuery,
  },
}));

import {
  insertAccount,
  findAccountsByCustomer,
} from "../repositories/account.repository.js";

describe("Account Repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should insert an account and return the created account", async () => {
    const mockAccount = {
      id: "account-001",
      customerId: "customer-001",
      accountNumber: "1000000001",
      accountType: "SAVINGS",
      balance: "0.00",
      createdAt: new Date(),
    };

    mockQuery.mockResolvedValue({ rows: [mockAccount] });

    const result = await insertAccount(
      "customer-001",
      "1000000001",
      "SAVINGS"
    );

    expect(mockQuery).toHaveBeenCalledTimes(1);

    const [query, params] = mockQuery.mock.calls[0];

    expect(query).toContain("INSERT INTO accounts");
    expect(query).toContain("RETURNING");
    expect(params).toEqual([
      "customer-001",
      "1000000001",
      "SAVINGS",
    ]);
    expect(result).toEqual(mockAccount);
  });

  it("should retrieve accounts belonging to a customer", async () => {
    const mockAccounts = [
      {
        id: "account-001",
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "SAVINGS",
        balance: "1000.00",
        createdAt: new Date(),
      },
      {
        id: "account-002",
        customerId: "customer-001",
        accountNumber: "1000000002",
        accountType: "CHECKING",
        balance: "500.00",
        createdAt: new Date(),
      },
    ];

    mockQuery.mockResolvedValue({ rows: mockAccounts });

    const result = await findAccountsByCustomer("customer-001");

    expect(mockQuery).toHaveBeenCalledTimes(1);

    const [query, params] = mockQuery.mock.calls[0];

    expect(query).toContain("FROM accounts");
    expect(query).toContain("WHERE customer_id = $1");
    expect(query).toContain("ORDER BY created_at DESC");
    expect(params).toEqual(["customer-001"]);
    expect(result).toEqual(mockAccounts);
  });

  it("should return an empty array when a customer has no accounts", async () => {
    mockQuery.mockResolvedValue({ rows: [] });

    const result = await findAccountsByCustomer("customer-002");

    expect(result).toEqual([]);
  });

  it("should propagate database errors when inserting an account", async () => {
    mockQuery.mockRejectedValue(new Error("Database error"));

    await expect(
      insertAccount("customer-001", "1000000001", "SAVINGS")
    ).rejects.toThrow("Database error");
  });

  it("should propagate database errors when retrieving accounts", async () => {
    mockQuery.mockRejectedValue(new Error("Database error"));

    await expect(
      findAccountsByCustomer("customer-001")
    ).rejects.toThrow("Database error");
  });
});
