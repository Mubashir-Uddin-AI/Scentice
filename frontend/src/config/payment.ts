export interface PaymentConfig {
  supportWhatsapp: string;
  supportPhone: string;
  onlinePaymentWhatsappUrl: string;
}

function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

const supportWhatsapp = readEnv(import.meta.env.VITE_SUPPORT_WHATSAPP, '923161744253');
const supportWhatsappDigits = supportWhatsapp.replace(/[^0-9]/g, '') || '923161744253';

export const PAYMENT_CONFIG: PaymentConfig = {
  supportWhatsapp,
  supportPhone: readEnv(import.meta.env.VITE_SUPPORT_PHONE, '0316-1744253'),
  onlinePaymentWhatsappUrl: `https://wa.me/${supportWhatsappDigits}?text=Hi%20Scentice%2C%20I%20would%20like%20to%20pay%20online%20for%20my%20order.`,
};
