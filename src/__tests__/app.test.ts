
import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildApp } from "../app.js";

import {
  insertCustomer,
  findAllCustomers,
} from "../repositories/customer.repository.js";

import {
  insertAccount,
  findAccountsByCustomer,
} from "../repositories/account.repository.js";

vi.mock("../repositories/customer.repository.js", () => ({
  insertCustomer: vi.fn(),
  findAllCustomers: vi.fn(),
}));

vi.mock("../repositories/account.repository.js", () => ({
  insertAccount: vi.fn(),
  findAccountsByCustomer: vi.fn(),
}));

describe("FinBank API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return API health status", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "UP",
      message: "FinBank API is running",
    });

    await app.close();
  });

  it("should register a customer successfully", async () => {
    const app = buildApp();

    vi.mocked(insertCustomer).mockResolvedValue({
      id: "customer-001",
      name: "Test Customer",
      email: "test@example.com",
      createdAt: new Date("2026-12-06T00:00:00.000Z"),
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/customers",
      payload: {
        name: "Test Customer",
        email: "test@example.com",
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().name).toBe("Test Customer");

    await app.close();
  });

  it("should return 400 when customer fields are missing", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/customers",
      payload: {
        name: "Test Customer",
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Name and email are required",
    });

    await app.close();
  });

  it("should return 409 when customer email already exists", async () => {
    const app = buildApp();

    vi.mocked(insertCustomer).mockRejectedValue({
      code: "23505",
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/customers",
      payload: {
        name: "Test Customer",
        email: "test@example.com",
      },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      message: "Email already registered",
    });

    await app.close();
  });

  it("should return 500 when customer registration fails unexpectedly", async () => {
    const app = buildApp();

    vi.mocked(insertCustomer).mockRejectedValue(
      new Error("Database unavailable")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/customers",
      payload: {
        name: "Test Customer",
        email: "test@example.com",
      },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      message: "Internal server error",
    });

    await app.close();
  });

  it("should retrieve all customers successfully", async () => {
    const app = buildApp();

    const createdAt = new Date("2026-12-06T00:00:00.000Z");

    vi.mocked(findAllCustomers).mockResolvedValue([
      {
        id: "customer-001",
        name: "Test Customer",
        email: "test@example.com",
        createdAt,
      },
    ]);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customers",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveLength(1);
    expect(response.json()[0]).toEqual({
      id: "customer-001",
      name: "Test Customer",
      email: "test@example.com",
      createdAt: createdAt.toISOString(),
    });

    expect(findAllCustomers).toHaveBeenCalledTimes(1);

    await app.close();
  });

  it("should return 500 when retrieving customers fails", async () => {
    const app = buildApp();

    vi.mocked(findAllCustomers).mockRejectedValue(
      new Error("Database unavailable")
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customers",
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      message: "Unable to retrieve customers",
    });

    await app.close();
  });

  it("should create a savings account successfully", async () => {
    const app = buildApp();

    vi.mocked(insertAccount).mockResolvedValue({
      id: "account-001",
      customerId: "customer-001",
      accountNumber: "1000000001",
      accountType: "SAVINGS",
      balance: "0.00",
      createdAt: new Date("2026-12-06T00:00:00.000Z"),
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "savings",
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().accountType).toBe("SAVINGS");

    await app.close();
  });

  it("should return 400 when account fields are missing", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
      },
    });

    expect(response.statusCode).toBe(400);

    await app.close();
  });

  it("should return 400 for an invalid account type", async () => {
    const app = buildApp();

    vi.mocked(insertAccount).mockRejectedValue(
      new Error("Invalid account type")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "INVALID",
      },
    });

    expect(response.statusCode).toBe(400);

    await app.close();
  });

  it("should return 404 when the customer does not exist", async () => {
    const app = buildApp();

    vi.mocked(insertAccount).mockRejectedValue({
      code: "23503",
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "SAVINGS",
      },
    });

    expect(response.statusCode).toBe(404);

    await app.close();
  });

  it("should return 409 when account number already exists", async () => {
    const app = buildApp();

    vi.mocked(insertAccount).mockRejectedValue({
      code: "23505",
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "SAVINGS",
      },
    });

    expect(response.statusCode).toBe(409);

    await app.close();
  });

  it("should return 500 when account creation fails unexpectedly", async () => {
    const app = buildApp();

    vi.mocked(insertAccount).mockRejectedValue(
      new Error("Database unavailable")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts",
      payload: {
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "SAVINGS",
      },
    });

    expect(response.statusCode).toBe(500);

    await app.close();
  });

  it("should retrieve customer accounts successfully", async () => {
    const app = buildApp();

    vi.mocked(findAccountsByCustomer).mockResolvedValue([
      {
        id: "account-001",
        customerId: "customer-001",
        accountNumber: "1000000001",
        accountType: "SAVINGS",
        balance: "1000.00",
        createdAt: new Date("2026-12-06T00:00:00.000Z"),
      },
    ]);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customers/customer-001/accounts",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveLength(1);

    await app.close();
  });

  it("should return an empty list when customer has no accounts", async () => {
    const app = buildApp();

    vi.mocked(findAccountsByCustomer).mockResolvedValue([]);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customers/customer-001/accounts",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);

    await app.close();
  });

  it("should return 500 when retrieving customer accounts fails", async () => {
    const app = buildApp();

    vi.mocked(findAccountsByCustomer).mockRejectedValue(
      new Error("Database unavailable")
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/customers/customer-001/accounts",
    });

    expect(response.statusCode).toBe(500);

    await app.close();
  });
});
