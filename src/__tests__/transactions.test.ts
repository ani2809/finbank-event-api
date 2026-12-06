
import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildApp } from "../app.js";
import {
  executeTransfer,
  executeDeposit,
} from "../services/transaction.service.js";
import { publishTransactionEvent } from "../services/kafka-producer.service.js";

vi.mock("../services/transaction.service.js", () => ({
  executeTransfer: vi.fn(),
  executeDeposit: vi.fn(),
  getAccountTransactions: vi.fn(),
}));

vi.mock("../services/kafka-producer.service.js", () => ({
  publishTransactionEvent: vi.fn().mockResolvedValue(undefined),
}));

describe("Transaction API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const transferResult = {
    id: "transaction-001",
    fromAccountId: "account-001",
    toAccountId: "account-002",
    amount: "100.00",
    status: "COMPLETED",
    transactionType: "TRANSFER",
    createdAt: new Date("2026-12-06T00:00:00.000Z"),
  };

  const depositResult = {
    id: "transaction-002",
    fromAccountId: null,
    toAccountId: "account-001",
    amount: "50.00",
    status: "COMPLETED",
    transactionType: "DEPOSIT",
    createdAt: new Date("2026-12-06T00:00:00.000Z"),
  };

  it("should complete a money transfer successfully", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockResolvedValue(transferResult);

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-001",
      },
      payload: {
        fromAccountId: "account-001",
        toAccountId: "account-002",
        amount: 100,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().id).toBe("transaction-001");

    expect(executeTransfer).toHaveBeenCalledWith(
      "account-001",
      "account-002",
      100,
      "test-transfer-001"
    );

    expect(publishTransactionEvent).toHaveBeenCalledTimes(1);

    await app.close();
  });

  it("should reject a transfer without an idempotency key", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      payload: {
        fromAccountId: "account-001",
        toAccountId: "account-002",
        amount: 100,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Idempotency-Key header is required",
    });

    expect(executeTransfer).not.toHaveBeenCalled();

    await app.close();
  });

  it("should reject a transfer when the balance is insufficient", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockRejectedValue(
      new Error("Insufficient balance")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-002",
      },
      payload: {
        fromAccountId: "account-001",
        toAccountId: "account-002",
        amount: 10000,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Insufficient balance",
    });

    expect(publishTransactionEvent).not.toHaveBeenCalled();

    await app.close();
  });

  it("should reject reuse of an idempotency key for a different request", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockRejectedValue(
      new Error("Idempotency key already used for a different request")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-001",
      },
      payload: {
        fromAccountId: "account-001",
        toAccountId: "account-002",
        amount: 200,
      },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      message: "Idempotency key already used for a different request",
    });

    await app.close();
  });

  it("should complete a deposit successfully", async () => {
    const app = buildApp();

    vi.mocked(executeDeposit).mockResolvedValue(depositResult);

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts/account-001/deposit",
      headers: {
        "idempotency-key": "test-deposit-001",
      },
      payload: {
        amount: 50,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().id).toBe("transaction-002");
    expect(response.json().transactionType).toBe("DEPOSIT");

    expect(executeDeposit).toHaveBeenCalledWith(
      "account-001",
      50,
      "test-deposit-001"
    );

    expect(publishTransactionEvent).toHaveBeenCalledTimes(1);

    await app.close();
  });

  it("should reject a deposit with an invalid amount", async () => {
    const app = buildApp();

    vi.mocked(executeDeposit).mockRejectedValue(
      new Error("Deposit amount must be greater than zero")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts/account-001/deposit",
      headers: {
        "idempotency-key": "test-deposit-002",
      },
      payload: {
        amount: -50,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Deposit amount must be greater than zero",
    });

    expect(publishTransactionEvent).not.toHaveBeenCalled();

    await app.close();
  });


  it("should return 404 when the sender account does not exist", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockRejectedValue(
      new Error("Sender account not found")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-404-001",
      },
      payload: {
        fromAccountId: "missing-account",
        toAccountId: "account-002",
        amount: 100,
      },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      message: "Sender account not found",
    });

    await app.close();
  });

  it("should return 404 when the receiver account does not exist", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockRejectedValue(
      new Error("Receiver account not found")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-404-002",
      },
      payload: {
        fromAccountId: "account-001",
        toAccountId: "missing-account",
        amount: 100,
      },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      message: "Receiver account not found",
    });

    await app.close();
  });

  it("should return 404 when the deposit account does not exist", async () => {
    const app = buildApp();

    vi.mocked(executeDeposit).mockRejectedValue(
      new Error("Account not found")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts/missing-account/deposit",
      headers: {
        "idempotency-key": "test-deposit-404-001",
      },
      payload: {
        amount: 50,
      },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      message: "Account not found",
    });

    await app.close();
  });

  it("should return 201 even when Kafka event publishing fails", async () => {
    const app = buildApp();

    vi.mocked(executeTransfer).mockResolvedValue(transferResult);

    vi.mocked(publishTransactionEvent).mockRejectedValue(
      new Error("Kafka unavailable")
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/transfers",
      headers: {
        "idempotency-key": "test-transfer-kafka-001",
      },
      payload: {
        fromAccountId: "account-001",
        toAccountId: "account-002",
        amount: 100,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().id).toBe("transaction-001");
    expect(publishTransactionEvent).toHaveBeenCalledTimes(1);

    await app.close();
  });


  it("should reject a deposit without an idempotency key", async () => {
    const app = buildApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/v1/accounts/account-001/deposit",
      payload: {
        amount: 50,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Idempotency-Key header is required",
    });

    expect(executeDeposit).not.toHaveBeenCalled();

    await app.close();
  });
});
