
import { describe, it, expect, vi, beforeEach } from "vitest";

import { startKafkaConsumer } from "../services/kafka-consumer.service.js";

const { connect, subscribe, run, disconnect, query } = vi.hoisted(() => ({
  connect: vi.fn(),
  subscribe: vi.fn(),
  run: vi.fn(),
  disconnect: vi.fn(),
  query: vi.fn(),
}));

vi.mock("../config/kafka.js", () => ({
  kafka: {
    consumer: vi.fn(() => ({
      connect,
      subscribe,
      run,
      disconnect,
    })),
  },
}));

vi.mock("../config/database.js", () => ({
  pool: {
    query,
  },
}));

describe("Kafka Consumer Service", () => {
  let eachMessage: (payload: any) => Promise<void>;

  const validEvent = {
    transactionId: "4b912beb-809f-438a-8095-dcf785018781",
    transactionType: "DEPOSIT",
    fromAccountId: null,
    toAccountId: "612e6d98-163d-4597-b520-fd54730b43ee",
    amount: "5.00",
    status: "COMPLETED",
  };

  beforeEach(() => {
    vi.clearAllMocks();

    connect.mockResolvedValue(undefined);
    subscribe.mockResolvedValue(undefined);
    disconnect.mockResolvedValue(undefined);

    query.mockResolvedValue({
      rowCount: 1,
      rows: [{ transaction_id: validEvent.transactionId }],
    });

    run.mockImplementation(async (options) => {
      eachMessage = options.eachMessage;
    });
  });

  const startConsumer = async () => {
    await startKafkaConsumer();

    expect(run).toHaveBeenCalled();

    return eachMessage;
  };

  const createMessage = (event: object) => ({
    topic: "banking.transactions",
    partition: 1,
    message: {
      value: Buffer.from(JSON.stringify(event)),
    },
  });

  it("should connect and subscribe to the banking topic", async () => {
    await startConsumer();

    expect(connect).toHaveBeenCalledOnce();

    expect(subscribe).toHaveBeenCalledWith({
      topic: "banking.transactions",
      fromBeginning: true,
    });
  });

  it("should record a new transaction event", async () => {
    const handler = await startConsumer();

    await handler(createMessage(validEvent));

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO processed_events"),
      [validEvent.transactionId, "banking.transactions"]
    );
  });

  it("should skip duplicate transaction events", async () => {
    query.mockResolvedValueOnce({
      rowCount: 0,
      rows: [],
    });

    const handler = await startConsumer();

    await handler(createMessage(validEvent));

    expect(query).toHaveBeenCalledOnce();
  });

  it("should ignore events with invalid transaction IDs", async () => {
    const handler = await startConsumer();

    const invalidEvent = {
      ...validEvent,
      transactionId: "invalid-id",
    };

    await handler(createMessage(invalidEvent));

    expect(query).not.toHaveBeenCalled();
  });
  

it("should propagate database errors so Kafka can retry the event", async () => {
  const databaseError = new Error("Database connection failed");

  query.mockRejectedValueOnce(databaseError);

  const handler = await startConsumer();

  await expect(
    handler(createMessage(validEvent))
  ).rejects.toThrow("Database connection failed");

  expect(query).toHaveBeenCalledOnce();
});

  it("should disconnect the Kafka consumer", async () => {
    const { stopKafkaConsumer } = await import(
      "../services/kafka-consumer.service.js"
    );

    await stopKafkaConsumer();

    expect(disconnect).toHaveBeenCalledOnce();
  });
});
