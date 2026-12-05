
import { pool } from "../config/database.js";

export interface Customer {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export const insertCustomer = async (
  name: string,
  email: string
): Promise<Customer> => {
  const result = await pool.query(
    `INSERT INTO customers (id, name, email)
     VALUES (gen_random_uuid(), $1, $2)
     RETURNING
       id,
       name,
       email,
       created_at AS "createdAt"`,
    [name, email]
  );

  return result.rows[0] as Customer;
};

export const findAllCustomers = async (): Promise<Customer[]> => {
  const result = await pool.query(
    `SELECT
       id,
       name,
       email,
       created_at AS "createdAt"
     FROM customers
     ORDER BY created_at DESC`
  );

  return result.rows as Customer[];
};
