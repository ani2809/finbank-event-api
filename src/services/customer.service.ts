
import {
  insertCustomer,
  findAllCustomers,
  Customer,
} from "../repositories/customer.repository.js";

export const createCustomer = async (
  name: string,
  email: string
): Promise<Customer> => {
  return await insertCustomer(name, email);
};

export const getCustomers = async (): Promise<Customer[]> => {
  return await findAllCustomers();
};


