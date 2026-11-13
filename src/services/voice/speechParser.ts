/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LanguageCode, TransactionType, Customer, Supplier, Product } from '../../types';
import { rupeesToPaise } from '../../utils/money';

export interface ParsedVoiceKhata {
  rawTranscript: string;
  detectedLanguage: LanguageCode;
  domain: 'shop_customer' | 'shop_supplier' | 'personal';
  targetName: string;
  matchedCustomerId?: string;
  matchedSupplierId?: string;
  ambiguousCandidates?: Array<{ id: string; name: string; phone: string; balancePaise: number }>;
  txType: TransactionType | 'PURCHASE' | 'PAYMENT' | 'EXPENSE' | 'INCOME';
  amountRupees: number;
  amountPaise: number;
  paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
  date: string; // YYYY-MM-DD
  notes: string;
  confidence: number;
}

export interface ParsedVoiceStock {
  rawTranscript: string;
  detectedLanguage: LanguageCode;
  action: 'ADD' | 'REDUCE' | 'SET';
  productName: string;
  matchedProductId?: string;
  ambiguousProducts?: Array<{ id: string; name: string; currentStock: number; unit: string }>;
  quantity: number;
  unit?: string;
  reason?: string;
  confidence: number;
}


/**
 * Multilingual Indian Number and Word Normalizer
 */
function extractAmountFromText(text: string): number {
  const clean = text.toLowerCase();

  // 1. Direct digit match (e.g. 500, 1500, 250.50)
  const digitMatch = clean.match(/(\d+(?:\.\d{1,2})?)/);
  if (digitMatch) {
    const val = parseFloat(digitMatch[1]);
    if (!isNaN(val) && val > 0) return val;
  }

  // 2. Hindi / Hinglish / Regional number words
  let multiplier = 1;
  let baseAmount = 0;

  if (clean.includes('hazar') || clean.includes('hazaar') || clean.includes('vele') || clean.includes('aayiram') || clean.includes('savira')) {
    multiplier = 1000;
  } else if (clean.includes('sau') || clean.includes('so') || clean.includes('vandhu') || clean.includes('nooru') || clean.includes('shoto')) {
    multiplier = 100;
  }

  if (clean.includes('ek') || clean.includes('one') || clean.includes('okati') || clean.includes('ondru')) baseAmount = 1;
  else if (clean.includes('do') || clean.includes('two') || clean.includes('rendu') || clean.includes('irandu')) baseAmount = 2;
  else if (clean.includes('teen') || clean.includes('three') || clean.includes('moodu') || clean.includes('moondru')) baseAmount = 3;
  else if (clean.includes('char') || clean.includes('four') || clean.includes('naalugu') || clean.includes('naangu')) baseAmount = 4;
  else if (clean.includes('paanch') || clean.includes('panch') || clean.includes('five') || clean.includes('aidu') || clean.includes('aindhu')) baseAmount = 5;
  else if (clean.includes('das') || clean.includes('ten') || clean.includes('padi') || clean.includes('pathu')) baseAmount = 10;
  else if (clean.includes('bees') || clean.includes('twenty') || clean.includes('iravai')) baseAmount = 20;
  else if (clean.includes('pachaas') || clean.includes('fifty') || clean.includes('yaabhai')) baseAmount = 50;

  if (baseAmount > 0 && multiplier > 1) {
    return baseAmount * multiplier;
  }

  return 100; // Default sensible fallback
}

/**
 * Deterministic Non-Generative Voice Parser for KhataEasy
 * Operates purely on rule-based regular expressions and string matching.
 */
export function parseVoiceInput(
  rawTranscript: string,
  lang: LanguageCode,
  mode: 'shop' | 'personal',
  existingCustomers: Customer[] = [],
  existingSuppliers: Supplier[] = []
): ParsedVoiceKhata {
  const lower = rawTranscript.trim().toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const amountRupees = extractAmountFromText(lower);
  const amountPaise = rupeesToPaise(amountRupees);

  // 1. Detect Payment Mode
  let paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' = 'CASH';
  if (lower.includes('upi') || lower.includes('phonepe') || lower.includes('gpay') || lower.includes('paytm')) {
    paymentMode = 'UPI';
  } else if (lower.includes('bank') || lower.includes('transfer') || lower.includes('neft') || lower.includes('rtgs')) {
    paymentMode = 'BANK';
  } else if (lower.includes('cheque') || lower.includes('check')) {
    paymentMode = 'CHEQUE';
  }

  // 2. Personal Mode Parsing
  if (mode === 'personal') {
    let txType: 'EXPENSE' | 'INCOME' = 'EXPENSE';
    if (
      lower.includes('salary') ||
      lower.includes('income') ||
      lower.includes('vachindi') ||
      lower.includes('aaya') ||
      lower.includes('mila') ||
      lower.includes('received') ||
      lower.includes('varavu') ||
      lower.includes('kamai')
    ) {
      txType = 'INCOME';
    }

    return {
      rawTranscript,
      detectedLanguage: lang,
      domain: 'personal',
      targetName: txType === 'INCOME' ? 'Income' : 'Daily Expense',
      txType,
      amountRupees,
      amountPaise,
      paymentMode,
      date: today,
      notes: rawTranscript,
      confidence: 0.95,
    };
  }

  // 3. Shop Mode Parsing (Customer vs Supplier)
  let txType: TransactionType | 'PURCHASE' | 'PAYMENT' = 'UDHAAR';

  // Detection for Jama / Received
  const isJama =
    lower.includes('jama') ||
    lower.includes('mila') ||
    lower.includes('mile') ||
    lower.includes('vachindi') ||
    lower.includes('received') ||
    lower.includes('got') ||
    lower.includes('petru') ||
    lower.includes('aaya') ||
    lower.includes('paid me') ||
    lower.includes('jama kiya') ||
    lower.includes('vasool');

  if (isJama) {
    txType = 'JAMA';
  } else {
    // Default in Khata is Udhaar (gave goods/credit)
    txType = 'UDHAAR';
  }

  // Customer Name Extraction:
  // Remove known transaction words, prepositions, numbers, and currency words
  let cleanedName = lower
    .replace(/\b\d+(\.\d{1,2})?\b/g, '') // remove numbers
    .replace(/\b(rupees|rupaye|rs|inr|rupai|paise|roopayi)\b/gi, '')
    .replace(/\b(udhaar|jama|diye|diya|mila|mile|ko|se|ki|se|kiya|kare|gave|received|cash|upi|mein|lo)\b/gi, '')
    .replace(/\b(appu|vachindi|ichanu|kadan|petru|koduthen|dhar|dila)\b/gi, '')
    .trim();

  // If empty, default to "Customer"
  if (!cleanedName || cleanedName.length < 2) {
    cleanedName = 'Customer';
  } else {
    // Capitalize words
    cleanedName = cleanedName
      .split(' ')
      .filter(w => w.length > 0)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  // Search existing customers for matches / disambiguation
  const matchingCustomers = existingCustomers.filter(c =>
    c.name.toLowerCase().includes(cleanedName.toLowerCase()) ||
    cleanedName.toLowerCase().includes(c.name.toLowerCase())
  );

  let matchedCustomerId: string | undefined;
  let ambiguousCandidates: Array<{ id: string; name: string; phone: string; balancePaise: number }> | undefined;

  if (matchingCustomers.length === 1) {
    matchedCustomerId = matchingCustomers[0].id;
    cleanedName = matchingCustomers[0].name;
  } else if (matchingCustomers.length > 1) {
    // Multiple matches require manual disambiguation
    ambiguousCandidates = matchingCustomers.map(c => ({
      id: c.id,
      name: c.name,
      phone: c.phoneNumber,
      balancePaise: c.currentBalancePaise,
    }));
  }

  return {
    rawTranscript,
    detectedLanguage: lang,
    domain: 'shop_customer',
    targetName: cleanedName,
    matchedCustomerId,
    ambiguousCandidates,
    txType,
    amountRupees,
    amountPaise,
    paymentMode,
    date: today,
    notes: rawTranscript,
    confidence: matchingCustomers.length === 1 ? 0.98 : 0.85,
  };
}

/**
 * Check if the spoken transcript is an inventory/stock command
 */
export function isStockVoiceCommand(transcript: string, existingProducts: Product[] = []): boolean {
  const lower = transcript.toLowerCase();
  
  // Stock-specific trigger words
  const stockKeywords = [
    'piece', 'pcs', 'packet', 'kg', 'kilo', 'litre', 'ltr', 'meter', 'metre',
    'stock', 'mal aaya', 'maal aaya', 'bache hain', 'kharab', 'damage',
    'add karo', 'kam karo', 'ghataye', 'set karo', 'count'
  ];
  const hasKeyword = stockKeywords.some(kw => lower.includes(kw));
  if (hasKeyword) return true;

  // Check if starts with or mentions existing product name
  const matchesProduct = existingProducts.some(p => {
    const nameLower = p.name.toLowerCase();
    return lower.includes(nameLower) || (p.sku && lower.includes(p.sku.toLowerCase()));
  });

  return matchesProduct;
}

/**
 * Deterministic Voice Parser for Stock Updates
 * Examples:
 * - "Philips 9 watt bulb ke 20 piece aaye"
 * - "Copper wire ke 50 metre add karo"
 * - "Sugar 50 kg stock set karo"
 * - "Basmati rice 5 packet kharab ho gaya"
 */
export function parseVoiceStock(
  rawTranscript: string,
  lang: LanguageCode,
  existingProducts: Product[] = []
): ParsedVoiceStock {
  const lower = rawTranscript.trim().toLowerCase();

  // 1. Detect Action
  let action: 'ADD' | 'REDUCE' | 'SET' = 'ADD';
  if (
    lower.includes('set karo') ||
    lower.includes('barabar') ||
    lower.includes('stock hai') ||
    lower.includes('bache hain') ||
    lower.includes('count hai') ||
    lower.includes('set to')
  ) {
    action = 'SET';
  } else if (
    lower.includes('kam karo') ||
    lower.includes('ghataye') ||
    lower.includes('damage') ||
    lower.includes('kharab') ||
    lower.includes('tuta') ||
    lower.includes('minus') ||
    lower.includes('waste')
  ) {
    action = 'REDUCE';
  } else {
    action = 'ADD'; // default: 'aaye', 'aaya', 'add karo', 'plus'
  }

  // 2. Extract Quantity and optional Unit
  let quantity = 1;
  let unit: string | undefined;

  const unitRegex = /\b(\d+(?:\.\d{1,2})?)\s*(piece|pcs|packet|pkt|kg|kilo|litre|ltr|meter|metre|box|dabba|tin|bottle|set|pair)?\b/i;
  const match = lower.match(unitRegex);
  if (match) {
    quantity = parseFloat(match[1]);
    if (match[2]) {
      unit = match[2].toLowerCase();
      if (unit === 'kilo') unit = 'kg';
      if (unit === 'ltr') unit = 'litre';
      if (unit === 'pkt') unit = 'packet';
      if (unit === 'piece') unit = 'pcs';
      if (unit === 'meter') unit = 'metre';
    }
  } else {
    // Try extract amount helper
    quantity = extractAmountFromText(lower);
  }

  // 3. Extract Product Name & Match with existing products
  let cleaned = lower
    .replace(/\b\d+(\.\d{1,2})?\b/g, '') // remove numbers
    .replace(/\b(piece|pcs|packet|pkt|kg|kilo|litre|ltr|meter|metre|box|dabba|tin|bottle|set|pair)\b/gi, '')
    .replace(/\b(stock|aaye|aaya|aayi|add|karo|jodo|kam|ghataye|kharab|damage|set|barabar|bache|hain|ke|ka|ki|ko|se|mein|me|ho|gaya|gaye)\b/gi, '')
    .trim();

  // Search existing products
  let matchedProduct: Product | undefined;
  let ambiguousProducts: Array<{ id: string; name: string; currentStock: number; unit: string }> | undefined;

  const matchingProds = existingProducts.filter(p => {
    const pName = p.name.toLowerCase();
    const pBrand = p.brand ? p.brand.toLowerCase() : '';
    return pName.includes(cleaned) || cleaned.includes(pName) || (pBrand && cleaned.includes(pBrand));
  });

  if (matchingProds.length === 1) {
    matchedProduct = matchingProds[0];
  } else if (matchingProds.length > 1) {
    ambiguousProducts = matchingProds.map(p => ({
      id: p.id,
      name: p.name,
      currentStock: p.availableQuantity,
      unit: p.unit,
    }));
  }

  const finalName = matchedProduct ? matchedProduct.name : (cleaned.length > 1 ? cleaned : 'Item');

  return {
    rawTranscript,
    detectedLanguage: lang,
    action,
    productName: finalName,
    matchedProductId: matchedProduct?.id,
    ambiguousProducts,
    quantity,
    unit: unit || matchedProduct?.unit || 'pcs',
    reason: rawTranscript,
    confidence: matchedProduct ? 0.95 : (ambiguousProducts ? 0.75 : 0.6),
  };
}

