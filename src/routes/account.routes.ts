
import { FastifyInstance } from "fastify";
import {
  registerAccount,
  listCustomerAccounts,
} from "../controllers/account.controller.js";

export default async function accountRoutes(
  app: FastifyInstance
) {
  app.post("/api/v1/accounts", registerAccount);

  app.get(
    "/api/v1/customers/:customerId/accounts",
    listCustomerAccounts
  );
}
