
import "dotenv/config";
import { Kafka } from "kafkajs";

export const kafka = new Kafka({
  clientId: "finbank-event-api",
  brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
});

export const producer = kafka.producer();
