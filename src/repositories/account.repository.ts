
import { pool } from "../config/database.js";

export interface Account {
  id: string;
  customerId: string;
  accountNumber: string;
  accountType: string;
  balance: string;
  createdAt: Date;
}

export const insertAccount = async (
  customerId: string,
  accountNumber: string,
  accountType: string
): Promise<Account> => {
  const result = await pool.query(
    `INSERT INTO accounts (
       customer_id,
       account_number,
       account_type
     )
     VALUES ($1, $2, $3)
     RETURNING
       id,
       customer_id AS "customerId",
       account_number AS "accountNumber",
       account_type AS "accountType",
       balance,
       created_at AS "createdAt"`,
    [customerId, accountNumber, accountType]
  );

  return result.rows[0] as Account;
};

export const findAccountsByCustomer = async (
  customerId: string
): Promise<Account[]> => {
  const result = await pool.query(
    `SELECT
       id,
       customer_id AS "customerId",
       account_number AS "accountNumber",
       account_type AS "accountType",
       balance,
       created_at AS "createdAt"
     FROM accounts
     WHERE customer_id = $1
     ORDER BY created_at DESC`,
    [customerId]
  );

  return result.rows as Account[];
};
