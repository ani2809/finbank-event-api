

import { FastifyRequest, FastifyReply } from "fastify";
import {
  createCustomer,
  getCustomers,
} from "../services/customer.service.js";

interface CreateCustomerRequest {
  name: string;
  email: string;
}

export const registerCustomer = async (
  request: FastifyRequest<{ Body: CreateCustomerRequest }>,
  reply: FastifyReply
) => {
  try {
    const { name, email } = request.body;

    if (!name || !email) {
      return reply.status(400).send({
        message: "Name and email are required",
      });
    }

    const customer = await createCustomer(name, email);

    return reply.status(201).send(customer);
  } catch (error: any) {
    if (error.code === "23505") {
      return reply.status(409).send({
        message: "Email already registered",
      });
    }

    request.log.error(error);

    return reply.status(500).send({
      message: "Internal server error",
    });
  }
};

export const listCustomers = async (
  request: FastifyRequest,
  reply: FastifyReply
) => {
  try {
    const customers = await getCustomers();
    return reply.send(customers);
  } catch (error) {
    request.log.error(error);

    return reply.status(500).send({
      message: "Unable to retrieve customers",
    });
  }
};

