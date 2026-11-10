/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LanguageCode } from '../types';
import { formatCurrency } from '../utils/money';

export interface ReminderPayload {
  customerName: string;
  phoneNumber: string;
  amountPaise: number;
  shopName: string;
  shopPhone?: string;
  dueDate?: string;
  upiId?: string;
}

export function generateReminderText(payload: ReminderPayload, lang: LanguageCode): string {
  const formattedAmount = formatCurrency(payload.amountPaise);
  const upiPlaceholder = payload.upiId 
    ? `\nUPI ID: ${payload.upiId}` 
    : '\n[Online Payment Link: Will be activated once payment gateway is connected]';

  switch (lang) {
    case 'hi':
      return `नमस्ते ${payload.customerName} जी,\n` +
        `आपके ${payload.shopName} पर ₹${formattedAmount.replace('₹', '')} की उधारी बकाया है।\n` +
        (payload.dueDate ? `कृपया इसे ${payload.dueDate} तक चुकाने की कृपा करें।\n` : `कृपया जल्द से जल्द भुगतान करें।\n`) +
        `${upiPlaceholder}\n\n` +
        `धन्यवाद,\n${payload.shopName}\nफोन: ${payload.shopPhone || ''}`;

    case 'te':
      return `నమస్కారం ${payload.customerName} గారు,\n` +
        `${payload.shopName} లో మీ ఖాతా బాకీ మొత్తం ${formattedAmount}.\n` +
        (payload.dueDate ? `దయచేసి ఈ మొత్తాన్ని ${payload.dueDate} లోపు చెల్లించగలరు.\n` : `దయచేసి వీలైనంత త్వరగా చెల్లించగలరు.\n`) +
        `${upiPlaceholder}\n\n` +
        `ధన్యవాదాలు,\n${payload.shopName}\nఫోన్: ${payload.shopPhone || ''}`;

    case 'ta':
      return `வணக்கம் ${payload.customerName},\n` +
        `${payload.shopName}-ல் உங்கள் நிலுவைத் தொகை ${formattedAmount}.\n` +
        (payload.dueDate ? `தயவுசெய்து ${payload.dueDate} தேதிக்குள் செலுத்தவும்.\n` : `தயவுசெய்து விரைவில் செலுத்தவும்.\n`) +
        `${upiPlaceholder}\n\n` +
        `நன்றி,\n${payload.shopName}`;

    case 'kn':
      return `ನಮಸ್ಕಾರ ${payload.customerName},\n` +
        `${payload.shopName} ನಲ್ಲಿ ನಿಮ್ಮ ಉಳಿಕೆ ಬಾಕಿ ಮೊತ್ತ ${formattedAmount}.\n` +
        (payload.dueDate ? `ದಯವಿಟ್ಟು ${payload.dueDate} ದಿನಾಂಕದೊಳಗೆ ಪಾವತಿಸಿ.\n` : `ದಯವಿಟ್ಟು ಶೀಘ್ರದಲ್ಲೇ ಪಾವತಿಸಿ.\n`) +
        `${upiPlaceholder}\n\n` +
        `ಧನ್ಯವಾದಗಳು,\n${payload.shopName}`;

    case 'ml':
      return `നമസ്കാരം ${payload.customerName},\n` +
        `${payload.shopName}-ൽ താങ്കളുടെ കുടിശ്ശിക തുക ${formattedAmount} ആണ്.\n` +
        (payload.dueDate ? `ദയവായി ${payload.dueDate}-ന് മുൻപായി നൽകുക.\n` : `ദയവായി വേഗം നൽകുക.\n`) +
        `${upiPlaceholder}\n\n` +
        `നന്ദി,\n${payload.shopName}`;

    case 'mr':
      return `नमस्कार ${payload.customerName} जी,\n` +
        `${payload.shopName} कडे आपली शिल्लक उधारी ${formattedAmount} आहे.\n` +
        (payload.dueDate ? `कृपया ${payload.dueDate} पर्यंत चुकता करावी.\n` : `कृपया लवकरात लवकर रक्कम भरावी.\n`) +
        `${upiPlaceholder}\n\n` +
        `धन्यवाद,\n${payload.shopName}`;

    case 'bn':
      return `নমস্কার ${payload.customerName},\n` +
        `${payload.shopName}-এ আপনার বাকি টাকার পরিমাণ ${formattedAmount}।\n` +
        (payload.dueDate ? `অনুগ্রহ করে ${payload.dueDate}-এর মধ্যে পরিশোধ করুন।\n` : `অনুগ্রহ করে দ্রুত পরিশোধ করুন।\n`) +
        `${upiPlaceholder}\n\n` +
        `ধন্যবাদ,\n${payload.shopName}`;

    case 'en':
    default:
      return `Dear ${payload.customerName},\n` +
        `This is a gentle reminder regarding your outstanding balance of ${formattedAmount} at ${payload.shopName}.\n` +
        (payload.dueDate ? `Please clear the dues on or before ${payload.dueDate}.\n` : `Please clear this at your earliest convenience.\n`) +
        `${upiPlaceholder}\n\n` +
        `Thank you,\n${payload.shopName}\nContact: ${payload.shopPhone || ''}`;
  }
}

export function getWhatsAppShareUrl(phoneNumber: string, message: string): string {
  const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
  const internationalPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(message)}`;
}

export function getSmsShareUrl(phoneNumber: string, message: string): string {
  const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
  return `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
}
