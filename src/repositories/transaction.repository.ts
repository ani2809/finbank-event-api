
import { pool } from "../config/database.js";
import type { PoolClient } from "pg";

export interface TransferResult {
  id: string;
  fromAccountId: string | null;
  toAccountId: string;
  amount: string;
  status: string;
  transactionType: string;
  createdAt: Date;
}

// Save the event in the same database transaction as the banking transaction
const insertOutboxEvent = async (
  client: PoolClient,
  transaction: TransferResult
): Promise<void> => {
  const payload = {
    transactionId: transaction.id,
    transactionType: transaction.transactionType,
    fromAccountId: transaction.fromAccountId,
    toAccountId: transaction.toAccountId,
    amount: transaction.amount,
    status: transaction.status,
  };

  await client.query(
    `INSERT INTO transaction_outbox (transaction_id, payload)
     VALUES ($1, $2::jsonb)`,
    [transaction.id, JSON.stringify(payload)]
  );
};

// Execute a money transfer
export const transferMoney = async (
  fromAccountId: string,
  toAccountId: string,
  amount: number,
  idempotencyKey: string
): Promise<TransferResult> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Check whether this request was already processed
    const existing = await client.query(
      `SELECT
         id,
         from_account_id AS "fromAccountId",
         to_account_id AS "toAccountId",
         amount,
         status,
         transaction_type AS "transactionType",
         created_at AS "createdAt"
       FROM transactions
       WHERE idempotency_key = $1`,
      [idempotencyKey]
    );

    if (existing.rows.length > 0) {
      const previousTransfer = existing.rows[0];

      await client.query("ROLLBACK");

      const sameRequest =
        previousTransfer.transactionType === "TRANSFER" &&
        previousTransfer.fromAccountId === fromAccountId &&
        previousTransfer.toAccountId === toAccountId &&
        Number(previousTransfer.amount) === amount;

      if (!sameRequest) {
        throw new Error(
          "Idempotency key already used for a different request"
        );
      }

      return previousTransfer as TransferResult;
    }

    if (fromAccountId === toAccountId) {
      throw new Error("Cannot transfer to the same account");
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Transfer amount must be greater than zero");
    }

    // Lock sender account and check balance
    const sender = await client.query(
      `SELECT id, balance
       FROM accounts
       WHERE id = $1
       FOR UPDATE`,
      [fromAccountId]
    );

    if (sender.rows.length === 0) {
      throw new Error("Sender account not found");
    }

    if (Number(sender.rows[0].balance) < amount) {
      throw new Error("Insufficient balance");
    }

    // Verify receiver exists
    const receiver = await client.query(
      `SELECT id
       FROM accounts
       WHERE id = $1`,
      [toAccountId]
    );

    if (receiver.rows.length === 0) {
      throw new Error("Receiver account not found");
    }

    // Deduct money from sender
    await client.query(
      `UPDATE accounts
       SET balance = balance - $1
       WHERE id = $2`,
      [amount, fromAccountId]
    );

    // Add money to receiver
    await client.query(
      `UPDATE accounts
       SET balance = balance + $1
       WHERE id = $2`,
      [amount, toAccountId]
    );

    // Save transaction history
    const result = await client.query(
      `INSERT INTO transactions (
         from_account_id,
         to_account_id,
         amount,
         status,
         idempotency_key,
         transaction_type
       )
       VALUES ($1, $2, $3, 'COMPLETED', $4, 'TRANSFER')
       RETURNING
         id,
         from_account_id AS "fromAccountId",
         to_account_id AS "toAccountId",
         amount,
         status,
         transaction_type AS "transactionType",
         created_at AS "createdAt"`,
      [fromAccountId, toAccountId, amount, idempotencyKey]
    );

    const transaction = result.rows[0] as TransferResult;

    // Save Kafka event before committing
    await insertOutboxEvent(client, transaction);

    await client.query("COMMIT");

    return transaction;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Find incoming and outgoing transactions for an account
export const findTransactionsByAccount = async (
  accountId: string
): Promise<TransferResult[]> => {
  const result = await pool.query(
    `SELECT
       id,
       from_account_id AS "fromAccountId",
       to_account_id AS "toAccountId",
       amount,
       status,
       transaction_type AS "transactionType",
       created_at AS "createdAt"
     FROM transactions
     WHERE from_account_id = $1
        OR to_account_id = $1
     ORDER BY created_at DESC`,
    [accountId]
  );

  return result.rows as TransferResult[];
};

// Deposit money into an account
export const depositMoney = async (
  accountId: string,
  amount: number,
  idempotencyKey: string
): Promise<TransferResult> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Check whether this request was already processed
    const existing = await client.query(
      `SELECT
         id,
         from_account_id AS "fromAccountId",
         to_account_id AS "toAccountId",
         amount,
         status,
         transaction_type AS "transactionType",
         created_at AS "createdAt"
       FROM transactions
       WHERE idempotency_key = $1`,
      [idempotencyKey]
    );

    if (existing.rows.length > 0) {
      const previousDeposit = existing.rows[0];

      await client.query("ROLLBACK");

      const sameRequest =
        previousDeposit.transactionType === "DEPOSIT" &&
        previousDeposit.toAccountId === accountId &&
        Number(previousDeposit.amount) === amount;

      if (!sameRequest) {
        throw new Error(
          "Idempotency key already used for a different request"
        );
      }

      return previousDeposit as TransferResult;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Deposit amount must be greater than zero");
    }

    // Lock account before updating balance
    const account = await client.query(
      `SELECT id
       FROM accounts
       WHERE id = $1
       FOR UPDATE`,
      [accountId]
    );

    if (account.rows.length === 0) {
      throw new Error("Account not found");
    }

    // Add money to account
    await client.query(
      `UPDATE accounts
       SET balance = balance + $1
       WHERE id = $2`,
      [amount, accountId]
    );

    // Record deposit transaction
    const result = await client.query(
      `INSERT INTO transactions (
         from_account_id,
         to_account_id,
         amount,
         status,
         idempotency_key,
         transaction_type
       )
       VALUES (NULL, $1, $2, 'COMPLETED', $3, 'DEPOSIT')
       RETURNING
         id,
         from_account_id AS "fromAccountId",
         to_account_id AS "toAccountId",
         amount,
         status,
         transaction_type AS "transactionType",
         created_at AS "createdAt"`,
      [accountId, amount, idempotencyKey]
    );

    const transaction = result.rows[0] as TransferResult;

    // Save Kafka event before committing
    await insertOutboxEvent(client, transaction);

    await client.query("COMMIT");

    return transaction;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
