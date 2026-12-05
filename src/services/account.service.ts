
import {
  insertAccount,
  findAccountsByCustomer,
  Account,
} from "../repositories/account.repository.js";

export const createAccount = async (
  customerId: string,
  accountNumber: string,
  accountType: string
): Promise<Account> => {
  if (!["SAVINGS", "CHECKING"].includes(accountType)) {
    throw new Error("Invalid account type");
  }

  return await insertAccount(
    customerId,
    accountNumber,
    accountType
  );
};

export const getCustomerAccounts = async (
  customerId: string
): Promise<Account[]> => {
  return await findAccountsByCustomer(customerId);
};
