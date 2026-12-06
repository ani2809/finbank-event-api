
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
  insertCustomer,
  findAllCustomers,
} from "../repositories/customer.repository.js";

describe("Customer Repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should insert a customer and return the created customer", async () => {
    const mockCustomer = {
      id: "customer-001",
      name: "Alice Brown",
      email: "alice@example.com",
      createdAt: new Date(),
    };

    mockQuery.mockResolvedValue({
      rows: [mockCustomer],
    });

    const result = await insertCustomer(
      "Alice Brown",
      "alice@example.com"
    );

    expect(mockQuery).toHaveBeenCalledTimes(1);

    const [query, params] = mockQuery.mock.calls[0];

    expect(query).toContain("INSERT INTO customers");
    expect(query).toContain("gen_random_uuid()");
    expect(query).toContain("RETURNING");

    expect(params).toEqual([
      "Alice Brown",
      "alice@example.com",
    ]);

    expect(result).toEqual(mockCustomer);
  });

  it("should retrieve all customers ordered by creation date descending", async () => {
    const mockCustomers = [
      {
        id: "customer-001",
        name: "Alice Brown",
        email: "alice@example.com",
        createdAt: new Date(),
      },
      {
        id: "customer-002",
        name: "Bob Smith",
        email: "bob@example.com",
        createdAt: new Date(),
      },
    ];

    mockQuery.mockResolvedValue({
      rows: mockCustomers,
    });

    const result = await findAllCustomers();

    expect(mockQuery).toHaveBeenCalledTimes(1);

    const [query] = mockQuery.mock.calls[0];

    expect(query).toContain("FROM customers");
    expect(query).toContain("ORDER BY created_at DESC");
    expect(result).toEqual(mockCustomers);
  });

  it("should return an empty array when no customers exist", async () => {
    mockQuery.mockResolvedValue({
      rows: [],
    });

    const result = await findAllCustomers();

    expect(result).toEqual([]);
  });

  it("should propagate database errors when inserting a customer", async () => {
    mockQuery.mockRejectedValue(new Error("Database error"));

    await expect(
      insertCustomer("Alice Brown", "alice@example.com")
    ).rejects.toThrow("Database error");
  });

  it("should propagate database errors when retrieving customers", async () => {
    mockQuery.mockRejectedValue(new Error("Database error"));

    await expect(
      findAllCustomers()
    ).rejects.toThrow("Database error");
  });
});
