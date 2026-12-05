
import Fastify from "fastify";
import customerRoutes from "./routes/customer.routes.js";
import accountRoutes from "./routes/account.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import { producer } from "./config/kafka.js";
import {
  startKafkaConsumer,
  stopKafkaConsumer,
} from "./services/kafka-consumer.service.js";

const app = Fastify({ logger: true });

app.get("/health", async () => ({
  status: "UP",
  message: "FinBank API is running",
}));

app.register(customerRoutes);
app.register(accountRoutes);
app.register(transactionRoutes);

const start = async () => {
  try {
    // Connect Kafka producer
    await producer.connect();
    console.log("Connected to Kafka producer");

    // Start Kafka consumer
    await startKafkaConsumer();

    // Start HTTP server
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
