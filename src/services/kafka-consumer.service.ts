
import { kafka } from "../config/kafka.js";
import { pool } from "../config/database.js";

interface TransactionEvent {
  transactionId: string;
  transactionType: string;
  fromAccountId: string | null;
  toAccountId: string;
  amount: string;
  status: string;
}

const consumer = kafka.consumer({
  groupId: "finbank-transaction-consumers",
});

export const startKafkaConsumer = async () => {
  try {
    await consumer.connect();

    console.log("Kafka consumer connected");

    await consumer.subscribe({
      topic: "banking.transactions",
      fromBeginning: true,
    });

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        if (!message.value) {
          return;
        }

        const event = JSON.parse(
          message.value.toString()
        ) as TransactionEvent;

        const uuidRegex =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidRegex.test(event.transactionId)) {
          console.warn(
            "Skipping event with invalid transaction ID:",
            event.transactionId
          );
          return;
        }

        const result = await pool.query(
          `INSERT INTO processed_events (transaction_id, topic)
           VALUES ($1, $2)
           ON CONFLICT (transaction_id) DO NOTHING
           RETURNING transaction_id`,
          [event.transactionId, topic]
        );

        if (result.rowCount === 0) {
          console.log(
            "Duplicate event skipped:",
            event.transactionId
          );
          return;
        }

        console.log("Received new banking event:");

        console.log({
          topic,
          partition,
          event,
        });
      },
    });

    console.log("Kafka consumer started");
  } catch (error) {
    console.error("Kafka consumer failed:", error);
    throw error;
  }
};

export const stopKafkaConsumer = async () => {
  await consumer.disconnect();
};
