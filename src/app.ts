import Fastify from "fastify";

import customerRoutes from "./routes/customer.routes.js";
import accountRoutes from "./routes/account.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";

export const buildApp = () => {
  const app = Fastify({ logger: true });

  app.get("/health", async () => ({
    status: "UP",
    message: "FinBank API is running",
  }));

  app.register(customerRoutes);
  app.register(accountRoutes);
  app.register(transactionRoutes);

  return app;
};