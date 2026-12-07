
import { buildApp } from "./app.js";
import { producer } from "./config/kafka.js";
import { redisClient } from "./config/redis.js";

import {
  startKafkaConsumer,
  stopKafkaConsumer,
} from "./services/kafka-consumer.service.js";

const app = buildApp();

const start = async () => {
  try {
    // Connect to Redis
    await redisClient.connect();
    console.log("Connected to Redis");

    // Connect to Kafka producer
    await producer.connect();
    console.log("Connected to Kafka producer");

    // Start Kafka consumer
    await startKafkaConsumer();

    // Start API server
    await app.listen({ port: 3000, host: "0.0.0.0" });

    console.log("FinBank API running on port 3000");
  } catch (error) {
    app.log.error(error);

    await stopKafkaConsumer().catch(() => {});
    await producer.disconnect().catch(() => {});

    if (redisClient.isOpen) {
      await redisClient.quit().catch(() => {});
    }

    process.exit(1);
  }
};

const shutdown = async () => {
  console.log("Shutting down FinBank API...");

  await stopKafkaConsumer().catch(() => {});
  await producer.disconnect().catch(() => {});

  if (redisClient.isOpen) {
    await redisClient.quit().catch(() => {});
  }

  await app.close();

  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();
