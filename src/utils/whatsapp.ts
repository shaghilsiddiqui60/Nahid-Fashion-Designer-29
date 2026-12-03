import type { CartItem, Product } from '../types/store';
import { formatINR } from './format';

export const BUSINESS_WHATSAPP_NUMBER = '917500491429';
export const BUSINESS_WHATSAPP_DISPLAY = '+91 7500491429';

export function buildGeneralWhatsAppUrl(
  whatsappNumber = BUSINESS_WHATSAPP_NUMBER,
  customMessage = 'Hello NAHID FASHION DESIGNER, I would like to inquire about your designer collections and custom tailoring.'
): string {
  const cleanDigits = whatsappNumber.replace(/\D/g, '') || BUSINESS_WHATSAPP_NUMBER;
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(customMessage)}`;
}

export function buildProductWhatsAppUrl(options: {
  product: Product;
  size: string;
  color: string;
  quantity: number;
  whatsappNumber?: string;
  customerNote?: string;
}): string {
  const { product, size, color, quantity, whatsappNumber, customerNote } = options;
  const cleanDigits = (whatsappNumber || BUSINESS_WHATSAPP_NUMBER).replace(/\D/g, '') || BUSINESS_WHATSAPP_NUMBER;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const imageLink = product.images[0]
    ? product.images[0].startsWith('http')
      ? product.images[0]
      : `${origin}${product.images[0]}`
    : '';
  const productUrl = `${origin}/product/${product.slug}`;
  const total = product.discountedPrice * quantity;

  const lines = [
    'Hello NAHID FASHION DESIGNER,',
    'I would like to submit a *Product Inquiry / Order Request*:',
    '',
    `*Product:* ${product.name}`,
    `*Selected Size:* ${size}`,
    `*Selected Color:* ${color}`,
    `*Quantity:* ${quantity}`,
    `*Unit Price:* ${formatINR(product.discountedPrice)}`,
    `*Estimated Total:* ${formatINR(total)}`,
    imageLink ? `*Photo Link:* ${imageLink}` : '',
    `*Product Page:* ${productUrl}`,
    customerNote ? `*Customer Details / Notes:* ${customerNote}` : '',
    '',
    '(Note: This is a WhatsApp inquiry until confirmed by the boutique.)',
  ].filter(Boolean);

  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildCartWhatsAppUrl(options: {
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  couponCode?: string;
  whatsappNumber?: string;
  customerSummary?: string;
}): string {
  const { items, subtotal, discount, deliveryFee, total, couponCode, whatsappNumber, customerSummary } = options;
  const cleanDigits = (whatsappNumber || BUSINESS_WHATSAPP_NUMBER).replace(/\D/g, '') || BUSINESS_WHATSAPP_NUMBER;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const itemLines = items.map((item, idx) => {
    const imgUrl = item.image?.startsWith('http') ? item.image : `${origin}${item.image}`;
    return `${idx + 1}. *${item.name}* | Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity} | ${formatINR(
      item.unitPrice * item.quantity
    )}\n   Photo: ${imgUrl}`;
  });

  const lines = [
    'Hello NAHID FASHION DESIGNER,',
    'Please review my *Shopping Bag Inquiry*:',
    '',
    ...itemLines,
    '',
    `*Subtotal:* ${formatINR(subtotal)}`,
    couponCode ? `*Coupon (${couponCode}):* -${formatINR(discount)}` : '',
    `*Delivery:* ${deliveryFee === 0 ? 'Complimentary' : formatINR(deliveryFee)}`,
    `*Total Payable:* ${formatINR(total)}`,
    customerSummary ? `\n*Customer Details:*\n${customerSummary}` : '',
    '',
    '(Sent as a WhatsApp boutique inquiry — awaiting boutique confirmation.)',
  ].filter(Boolean);

  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
