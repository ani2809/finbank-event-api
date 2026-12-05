
import { FastifyInstance } from "fastify";
import {
  registerCustomer,
  listCustomers,
} from "../controllers/customer.controller.js";

export default async function customerRoutes(
  app: FastifyInstance
) {
  app.post("/api/v1/customers", registerCustomer);

  app.get("/api/v1/customers", listCustomers);
}
