
import {
  insertCustomer,
  findAllCustomers,
  Customer,
} from "../repositories/customer.repository.js";

import {
  getCache,
  setCache,
  deleteCache,
} from "./cache.service.js";

const CUSTOMER_CACHE_KEY = "customers:all";

export const createCustomer = async (
  name: string,
  email: string
): Promise<Customer> => {
  const customer = await insertCustomer(name, email);

  // Invalidate cached customer list after successful creation.
  await deleteCache(CUSTOMER_CACHE_KEY);

  return customer;
};

export const getCustomers = async (): Promise<Customer[]> => {
  // Try Redis first.
  const cachedCustomers = await getCache<Customer[]>(CUSTOMER_CACHE_KEY);

  if (cachedCustomers !== null) {
    return cachedCustomers;
  }

  // Cache miss: fetch from PostgreSQL.
  const customers = await findAllCustomers();

  // Cache results for 60 seconds.
  await setCache(CUSTOMER_CACHE_KEY, customers, 60);

  return customers;
};
