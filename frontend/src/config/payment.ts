export interface PaymentConfig {
  walletAccountName: string;
  walletNumber: string;
  bankName: string;
  bankAccountTitle: string;
  bankIban: string;
  supportWhatsapp: string;
  supportPhone: string;
}

function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export const PAYMENT_CONFIG: PaymentConfig = {
  walletAccountName: readEnv(import.meta.env.VITE_WALLET_ACCOUNT_NAME, 'Scentice'),
  walletNumber: readEnv(import.meta.env.VITE_WALLET_NUMBER, '0316-1744253'),
  bankName: readEnv(import.meta.env.VITE_BANK_NAME, 'Meezan Bank'),
  bankAccountTitle: readEnv(import.meta.env.VITE_BANK_ACCOUNT_TITLE, 'Scentice'),
  bankIban: readEnv(import.meta.env.VITE_BANK_IBAN, 'PK36MEZN0001234567890123'),
  supportWhatsapp: readEnv(import.meta.env.VITE_SUPPORT_WHATSAPP, '923161744253'),
  supportPhone: readEnv(import.meta.env.VITE_SUPPORT_PHONE, '0316-1744253'),
};
