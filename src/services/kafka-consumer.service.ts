
import { kafka } from "../config/kafka.js";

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

        const event = JSON.parse(message.value.toString());

        console.log("Received banking event:");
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
