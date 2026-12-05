
import { FastifyInstance } from "fastify";
import {
  createTransfer,
  getAccountTransactions,
  createDeposit,
} from "../controllers/transaction.controller.js";

export default async function transactionRoutes(app: FastifyInstance) {
  // Create a money transfer
  app.post("/api/v1/transfers", createTransfer);

  // Get transaction history for an account
  app.get(
    "/api/v1/accounts/:accountId/transactions",
    getAccountTransactions
  );

  // Deposit money into an account
  app.post(
    "/api/v1/accounts/:accountId/deposit",
    createDeposit
  );
}
