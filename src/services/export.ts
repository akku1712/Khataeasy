/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Customer, CustomerTransaction, Supplier, SupplierTransaction, Shop } from '../types';
import { formatCurrency, paiseToRupees } from '../utils/money';

/**
 * Generates CSV string for customer transaction ledger
 */
export function generateCustomerCsv(
  customer: Customer,
  transactions: CustomerTransaction[],
  shop: Shop
): string {
  const headers = ['Date', 'Type', 'Description', 'Given (Udhaar ₹)', 'Received (Jama ₹)', 'Balance After (₹)', 'Payment Mode'];
  
  const rows = transactions.map(t => {
    const isUdhaar = t.type === 'UDHAAR';
    const udhaarAmt = isUdhaar ? paiseToRupees(t.amountPaise).toFixed(2) : '0.00';
    const jamaAmt = !isUdhaar ? paiseToRupees(t.amountPaise).toFixed(2) : '0.00';
    const bal = paiseToRupees(t.balanceAfterPaise).toFixed(2);
    const desc = (t.description || '').replace(/"/g, '""');
    const mode = t.paymentMode || 'CASH';

    return `"${t.date}","${t.type}","${desc}","${udhaarAmt}","${jamaAmt}","${bal}","${mode}"`;
  });

  const metadata = [
    `"KhataEasy - Customer Statement"`,
    `"Shop: ${shop.name} | Phone: ${shop.phoneNumber}"`,
    `"Customer: ${customer.name} | Phone: ${customer.phoneNumber}"`,
    `"Generated On: ${new Date().toLocaleDateString('en-IN')}"`,
    `"Current Outstanding: ${formatCurrency(customer.currentBalancePaise)}"`,
    `""`,
  ];

  return [...metadata, headers.join(','), ...rows].join('\n');
}

/**
 * Generates CSV string for all customers outstanding summary
 */
export function generateAllCustomersCsv(customers: Customer[], shop: Shop): string {
  const headers = ['Customer Name', 'Phone Number', 'Due Date', 'Outstanding Balance (₹)', 'Status'];
  const rows = customers.map(c => {
    const bal = paiseToRupees(c.currentBalancePaise).toFixed(2);
    const status = c.currentBalancePaise > 0 ? "You'll Get" : c.currentBalancePaise < 0 ? "You'll Give" : "Settled";
    return `"${c.name}","${c.phoneNumber}","${c.dueDate || '-'}","${bal}","${status}"`;
  });

  const metadata = [
    `"KhataEasy - Customer Outstanding Summary"`,
    `"Shop: ${shop.name} | Date: ${new Date().toLocaleDateString('en-IN')}"`,
    `""`,
  ];

  return [...metadata, headers.join(','), ...rows].join('\n');
}

/**
 * Generates CSV string for suppliers summary
 */
export function generateSupplierCsv(suppliers: Supplier[], shop: Shop): string {
  const headers = ['Supplier Name', 'Phone Number', 'Category', 'Current Payable (₹)'];
  const rows = suppliers.map(s => {
    const bal = paiseToRupees(s.currentBalancePaise).toFixed(2);
    return `"${s.name}","${s.phoneNumber}","${s.category || 'General'}","${bal}"`;
  });

  return [
    `"KhataEasy - Supplier Ledger Summary"`,
    `"Shop: ${shop.name} | Date: ${new Date().toLocaleDateString('en-IN')}"`,
    `""`,
    headers.join(','),
    ...rows
  ].join('\n');
}

/**
 * Downloads a data string as a file in the browser
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export complete structured business backup as JSON
 */
export function exportCompleteBackupJson(data: any, shopName: string) {
  const jsonStr = JSON.stringify({
    version: '1.0.0',
    exportTimestamp: new Date().toISOString(),
    shopName,
    data,
  }, null, 2);

  const filename = `KhataEasy_Backup_${shopName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
  downloadFile(jsonStr, filename, 'application/json');
}
