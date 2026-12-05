
import {
  transferMoney,
  findTransactionsByAccount,
  depositMoney,
  TransferResult,
} from "../repositories/transaction.repository.js";

export const executeTransfer = async (
  fromAccountId: string,
  toAccountId: string,
  amount: number,
  idempotencyKey: string
): Promise<TransferResult> => {
  if (!fromAccountId || !toAccountId) {
    throw new Error("Source and destination accounts are required");
  }

  if (fromAccountId === toAccountId) {
    throw new Error("Cannot transfer to the same account");
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Transfer amount must be greater than zero");
  }

  if (!idempotencyKey || idempotencyKey.trim().length === 0) {
    throw new Error("Idempotency key is required");
  }

  return await transferMoney(
    fromAccountId,
    toAccountId,
    amount,
    idempotencyKey
  );
};

// Retrieve transaction history for an account
export const getAccountTransactions = async (
  accountId: string
): Promise<TransferResult[]> => {
  if (!accountId) {
    throw new Error("Account ID is required");
  }

  return await findTransactionsByAccount(accountId);
};

// Deposit money into an account
export const executeDeposit = async (
  accountId: string,
  amount: number,
  idempotencyKey: string
): Promise<TransferResult> => {
  if (!accountId) {
    throw new Error("Account ID is required");
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Deposit amount must be greater than zero");
  }

  if (!idempotencyKey || idempotencyKey.trim().length === 0) {
    throw new Error("Idempotency key is required");
  }

  return await depositMoney(accountId, amount, idempotencyKey);
};
