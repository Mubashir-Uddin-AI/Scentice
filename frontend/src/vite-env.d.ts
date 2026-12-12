/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WALLET_ACCOUNT_NAME?: string;
  readonly VITE_WALLET_NUMBER?: string;
  readonly VITE_BANK_NAME?: string;
  readonly VITE_BANK_ACCOUNT_TITLE?: string;
  readonly VITE_BANK_IBAN?: string;
  readonly VITE_SUPPORT_WHATSAPP?: string;
  readonly VITE_SUPPORT_PHONE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
