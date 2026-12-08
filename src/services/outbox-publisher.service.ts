
import { pool } from "../config/database.js";
import { publishTransactionEvent } from "./kafka-producer.service.js";

interface TransactionEvent {
  transactionId: string;
  transactionType: string;
  fromAccountId: string | null;
  toAccountId: string;
  amount: string;
  status: string;
}

interface OutboxRecord {
  id: string;
  payload: TransactionEvent;
}

// Prevent overlapping polling runs
let activeRun: Promise<void> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

const processPendingEvents = async (): Promise<void> => {
  const result = await pool.query(
    `SELECT id, payload
     FROM transaction_outbox
     WHERE status = 'PENDING'
     ORDER BY created_at
     LIMIT 50`
  );

  for (const record of result.rows as OutboxRecord[]) {
    try {
      // Publish event to Kafka
      await publishTransactionEvent(record.payload);

      // Mark event as published
      await pool.query(
        `UPDATE transaction_outbox
         SET status = 'PUBLISHED',
             published_at = CURRENT_TIMESTAMP,
             last_error = NULL
         WHERE id = $1`,
        [record.id]
      );
    } catch (error) {
      // Keep event pending so it can be retried
      await pool.query(
        `UPDATE transaction_outbox
         SET attempts = attempts + 1,
             last_error = $2
         WHERE id = $1`,
        [
          record.id,
          error instanceof Error ? error.message : String(error),
        ]
      );

      console.error(
        "Outbox event publishing failed:",
        record.id,
        error
      );
    }
  }
};

export const publishPendingEvents = async (): Promise<void> => {
  // Avoid overlapping executions
  if (activeRun) {
    return activeRun;
  }

  activeRun = processPendingEvents()
    .catch((error) => {
      console.error("Outbox publisher error:", error);
    })
    .finally(() => {
      activeRun = null;
    });

  return activeRun;
};

export const startOutboxPublisher = (): void => {
  if (pollTimer) {
    return;
  }

  console.log("Starting outbox publisher");

  // Process existing events immediately
  void publishPendingEvents();

  // Check for new events every 5 seconds
  pollTimer = setInterval(() => {
    void publishPendingEvents();
  }, 5000);
};

export const stopOutboxPublisher = async (): Promise<void> => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  // Allow an ongoing publishing run to finish
  if (activeRun) {
    await activeRun;
  }

  console.log("Outbox publisher stopped");
};
