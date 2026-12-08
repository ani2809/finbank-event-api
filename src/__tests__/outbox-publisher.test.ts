
import { describe, it, expect, vi, beforeEach } from "vitest";

import { publishPendingEvents } from "../services/outbox-publisher.service.js";

const { query, publishTransactionEvent } = vi.hoisted(() => ({
  query: vi.fn(),
  publishTransactionEvent: vi.fn(),
}));

vi.mock("../config/database.js", () => ({
  pool: { query },
}));

vi.mock("../services/kafka-producer.service.js", () => ({
  publishTransactionEvent,
}));

describe("Outbox Publisher Service", () => {
  const record = {
    id: "outbox-123",
    payload: {
      transactionId: "4b912beb-809f-438a-8095-dcf785018781",
      transactionType: "DEPOSIT",
      fromAccountId: null,
      toAccountId: "612e6d98-163d-4597-b520-fd54730b43ee",
      amount: "5.00",
      status: "COMPLETED",
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    query.mockResolvedValue({
      rows: [record],
      rowCount: 1,
    });

    publishTransactionEvent.mockResolvedValue(undefined);
  });

  it("should publish pending events and mark them as published", async () => {
    await publishPendingEvents();

    expect(publishTransactionEvent).toHaveBeenCalledWith(
      record.payload
    );

    expect(query).toHaveBeenCalledTimes(2);

    expect(query.mock.calls[1][0]).toContain(
      "SET status = 'PUBLISHED'"
    );

    expect(query.mock.calls[1][1]).toEqual([record.id]);
  });

  it("should keep failed events pending and record the error", async () => {
    publishTransactionEvent.mockRejectedValueOnce(
      new Error("Kafka temporarily unavailable")
    );

    await publishPendingEvents();

    expect(query).toHaveBeenCalledTimes(2);

    expect(query.mock.calls[1][0]).toContain(
      "attempts = attempts + 1"
    );

    expect(query.mock.calls[1][1]).toEqual([
      record.id,
      "Kafka temporarily unavailable",
    ]);
  });

  it("should retry a pending event successfully on the next polling run", async () => {
    publishTransactionEvent
      .mockRejectedValueOnce(new Error("Kafka temporarily unavailable"))
      .mockResolvedValueOnce(undefined);

    await publishPendingEvents();

    // Simulate the next polling cycle finding the same pending event.
    query.mockClear();

    await publishPendingEvents();

    expect(publishTransactionEvent).toHaveBeenCalledTimes(2);

    expect(query).toHaveBeenCalledTimes(2);

    expect(query.mock.calls[1][0]).toContain(
      "SET status = 'PUBLISHED'"
    );
  });

  it("should not publish anything when there are no pending events", async () => {
    query.mockResolvedValueOnce({
      rows: [],
      rowCount: 0,
    });

    await publishPendingEvents();

    expect(publishTransactionEvent).not.toHaveBeenCalled();
  });
});
