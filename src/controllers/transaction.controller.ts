
import { FastifyRequest, FastifyReply } from "fastify";
import {
  executeTransfer,
  getAccountTransactions as fetchAccountTransactions,
  executeDeposit,
} from "../services/transaction.service.js";
import { publishTransactionEvent } from "../services/kafka-producer.service.js";

interface TransferRequest {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
}

interface AccountTransactionsParams {
  accountId: string;
}

interface DepositParams {
  accountId: string;
}

interface DepositRequest {
  amount: number;
}

// Create a money transfer
export const createTransfer = async (
  request: FastifyRequest<{ Body: TransferRequest }>,
  reply: FastifyReply
) => {
  try {
    const { fromAccountId, toAccountId, amount } = request.body;
    const idempotencyKey = request.headers["idempotency-key"];

    if (typeof idempotencyKey !== "string" || !idempotencyKey.trim()) {
      return reply.status(400).send({
        message: "Idempotency-Key header is required",
      });
    }

    if (!fromAccountId || !toAccountId || amount === undefined) {
      return reply.status(400).send({
        message:
          "Source account, destination account and amount are required",
      });
    }

    const transfer = await executeTransfer(
      fromAccountId,
      toAccountId,
      amount,
      idempotencyKey
    );

    try {
      await publishTransactionEvent({
  transactionId: transfer.id,
  transactionType: transfer.transactionType,
  fromAccountId: transfer.fromAccountId,
  toAccountId: transfer.toAccountId,
  amount: transfer.amount,
  status: transfer.status,
});
    } catch (error) {
      request.log.error(error, "Failed to publish transfer event");
    }

    return reply.status(201).send(transfer);
  } catch (error: any) {
    if (
      error.message ===
      "Idempotency key already used for a different request"
    ) {
      return reply.status(409).send({ message: error.message });
    }

    if (error.message === "Insufficient balance") {
      return reply.status(400).send({ message: error.message });
    }

    if (
      error.message === "Sender account not found" ||
      error.message === "Receiver account not found"
    ) {
      return reply.status(404).send({ message: error.message });
    }

    if (
      error.message === "Cannot transfer to the same account" ||
      error.message === "Transfer amount must be greater than zero" ||
      error.message === "Source and destination accounts are required"
    ) {
      return reply.status(400).send({ message: error.message });
    }

    request.log.error(error);
    return reply.status(500).send({ message: "Transfer failed" });
  }
};

// Get incoming and outgoing transactions for an account
export const getAccountTransactions = async (
  request: FastifyRequest<{ Params: AccountTransactionsParams }>,
  reply: FastifyReply
) => {
  try {
    const { accountId } = request.params;

    if (!accountId) {
      return reply.status(400).send({
        message: "Account ID is required",
      });
    }

    const transactions = await fetchAccountTransactions(accountId);

    return reply.status(200).send(transactions);
  } catch (error) {
    request.log.error(error);
    return reply.status(500).send({
      message: "Failed to retrieve account transactions",
    });
  }
};

// Deposit money into an account
export const createDeposit = async (
  request: FastifyRequest<{
    Params: DepositParams;
    Body: DepositRequest;
  }>,
  reply: FastifyReply
) => {
  try {
    const { accountId } = request.params;
    const { amount } = request.body;
    const idempotencyKey = request.headers["idempotency-key"];

    if (!accountId) {
      return reply.status(400).send({
        message: "Account ID is required",
      });
    }

    if (typeof idempotencyKey !== "string" || !idempotencyKey.trim()) {
      return reply.status(400).send({
        message: "Idempotency-Key header is required",
      });
    }

    if (amount === undefined) {
      return reply.status(400).send({
        message: "Deposit amount is required",
      });
    }

    const deposit = await executeDeposit(
      accountId,
      amount,
      idempotencyKey
    );

    try {
      await publishTransactionEvent({
  transactionId: deposit.id,
  transactionType: deposit.transactionType,
  fromAccountId: deposit.fromAccountId,
  toAccountId: deposit.toAccountId,
  amount: deposit.amount,
  status: deposit.status,
});
    } catch (error) {
      request.log.error(error, "Failed to publish deposit event");
    }

    return reply.status(201).send(deposit);
  } catch (error: any) {
    if (
      error.message ===
      "Idempotency key already used for a different request"
    ) {
      return reply.status(409).send({ message: error.message });
    }

    if (error.message === "Account not found") {
      return reply.status(404).send({ message: error.message });
    }

    if (error.message === "Deposit amount must be greater than zero") {
      return reply.status(400).send({ message: error.message });
    }

    request.log.error(error);
    return reply.status(500).send({ message: "Deposit failed" });
  }
};
