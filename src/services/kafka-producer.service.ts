import { producer } from "../config/kafka.js";

export const publishTransactionEvent = async (event: {
  transactionId: string;
  transactionType: string;
  fromAccountId: string | null;
  toAccountId: string;
  amount: string;
  status: string;
}) => {
  try {
    await producer.send({
      topic: "banking.transactions",
      messages: [
        {
          key: event.transactionId,
          value: JSON.stringify(event),
        },
      ],
    });

    console.log("Transaction event published:", event.transactionId);
  } catch (error) {
    console.error("Failed to publish transaction event:", error);
    throw error;
  }
};