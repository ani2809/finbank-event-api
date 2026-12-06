import { buildApp } from "./app.js";
import { producer } from "./config/kafka.js";
import {
  startKafkaConsumer,
  stopKafkaConsumer,
} from "./services/kafka-consumer.service.js";

const app = buildApp();

const start = async () => {
  try {
    await producer.connect();
    console.log("Connected to Kafka producer");

    await startKafkaConsumer();

    await app.listen({ port: 3000, host: "0.0.0.0" });

    console.log("FinBank API running on port 3000");
  } catch (error) {
    app.log.error(error);
    await stopKafkaConsumer().catch(() => {});
    await producer.disconnect().catch(() => {});
    process.exit(1);
  }
};

const shutdown = async () => {
  await stopKafkaConsumer();
  await producer.disconnect();
  await app.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();