
import { FastifyRequest, FastifyReply } from "fastify";
import {
  createAccount,
  getCustomerAccounts,
} from "../services/account.service.js";

interface CreateAccountRequest {
  customerId: string;
  accountNumber: string;
  accountType: string;
}

interface CustomerParams {
  customerId: string;
}

export const registerAccount = async (
  request: FastifyRequest<{ Body: CreateAccountRequest }>,
  reply: FastifyReply
) => {
  try {
    const { customerId, accountNumber, accountType } = request.body;

    if (!customerId || !accountNumber || !accountType) {
      return reply.status(400).send({
        message: "Customer ID, account number and account type are required",
      });
    }

    const account = await createAccount(
      customerId,
      accountNumber,
      accountType.toUpperCase()
    );

    return reply.status(201).send(account);
  } catch (error: any) {
    if (error.code === "23505") {
      return reply.status(409).send({
        message: "Account number already exists",
      });
    }

    if (error.code === "23503") {
      return reply.status(404).send({
        message: "Customer not found",
      });
    }

    if (error.message === "Invalid account type") {
      return reply.status(400).send({
        message: error.message,
      });
    }

    request.log.error(error);

    return reply.status(500).send({
      message: "Unable to create account",
    });
  }
};

export const listCustomerAccounts = async (
  request: FastifyRequest<{ Params: CustomerParams }>,
  reply: FastifyReply
) => {
  try {
    const { customerId } = request.params;

    const accounts = await getCustomerAccounts(customerId);

    return reply.send(accounts);
  } catch (error) {
    request.log.error(error);

    return reply.status(500).send({
      message: "Unable to retrieve accounts",
    });
  }
};
