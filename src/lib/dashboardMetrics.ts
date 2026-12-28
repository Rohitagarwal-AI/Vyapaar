import { auditSheet, parseImportDate, parseImportNumber, type ImportSheet } from './dataImport';

export interface MonthlySalesValue {
  monthKey: string;
  label: string;
  total: number;
  rows: number;
}

export interface SalesRecord {
  id: string;
  source: string;
  sourceRow: number;
  dateText: string;
  date: Date | null;
  invoice: string;
  customer: string;
  product: string;
  quantityText: string;
  amountText: string;
  amount: number | null;
  paidText: string;
  paid: number | null;
  status: string;
}

export interface InventoryRecord {
  id: string;
  name: string;
  stockText: string;
  stock: number | null;
  thresholdText: string;
  threshold: number | null;
}

export interface CustomerBalance {
  id: string;
  name: string;
  balanceText: string;
  balance: number | null;
}

export interface DashboardMetrics {
  sourceRows: number;
  sheetCount: number;
  findingCount: number;
  salesSheetCount: number;
  salesRows: SalesRecord[];
  salesRowCount: number;
  salesTotal: number | null;
  validSalesAmountRows: number;
  missingSalesAmountRows: number;
  salesHasAmountColumn: boolean;
  salesHasDateColumn: boolean;
  paidTotal: number | null;
  pendingTotal: number | null;
  pendingRows: number;
  monthlySales: MonthlySalesValue[];
  inventorySheetCount: number;
  inventoryRows: InventoryRecord[];
  inventoryRowCount: number;
  validStockRows: number;
  stockTotal: number | null;
  lowStockRows: InventoryRecord[];
  comparableStockRows: number;
  missingThresholdRows: number;
  hasThresholdColumn: boolean;
  customerSheetCount: number;
  customerRows: CustomerBalance[];
  customerCount: number;
  customerBalanceTotal: number | null;
  validCustomerBalanceRows: number;
  hasCustomerBalanceColumn: boolean;
}

const mappedText = (sheet: ImportSheet, row: string[], key: string): string => {
  const index = sheet.mapping[key];
  return index === null || index === undefined ? '' : String(row[index] ?? '').trim();
};

const monthKeyFor = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const monthLabelFor = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(year, month - 1, 1));
};

export function deriveDashboardMetrics(sheets: ImportSheet[]): DashboardMetrics {
  const included = sheets.filter((sheet) => sheet.type !== 'ignored' && sheet.type !== 'unclassified');
  const salesSheets = included.filter((sheet) => sheet.type === 'sales');
  const inventorySheets = included.filter((sheet) => sheet.type === 'inventory');
  const customerSheets = included.filter((sheet) => sheet.type === 'customers');

  const salesRows = salesSheets.flatMap((sheet) => sheet.rows.map((row, rowIndex): SalesRecord => {
    const dateText = mappedText(sheet, row, 'date');
    const amountText = mappedText(sheet, row, 'amount');
    const paidText = mappedText(sheet, row, 'paidAmount');
    return {
      id: `${sheet.id}-${rowIndex}`,
      source: sheet.sheetName || sheet.fileName,
      sourceRow: rowIndex + 2,
      dateText,
      date: dateText ? parseImportDate(dateText) : null,
      invoice: mappedText(sheet, row, 'invoice'),
      customer: mappedText(sheet, row, 'customer'),
      product: mappedText(sheet, row, 'product'),
      quantityText: mappedText(sheet, row, 'quantity'),
      amountText,
      amount: amountText ? parseImportNumber(amountText) : null,
      paidText,
      paid: paidText ? parseImportNumber(paidText) : null,
      status: mappedText(sheet, row, 'status'),
    };
  }));

  const amountRows = salesRows.filter((row) => row.amount !== null);
  const paidRows = salesRows.filter((row) => row.paid !== null);
  const rowsWithAmountsAndPaid = salesRows.filter((row) => row.amount !== null && row.paid !== null);
  const monthlyTotals = new Map<string, { total: number; rows: number }>();
  salesRows.forEach((row) => {
    if (!row.date || row.amount === null) return;
    const key = monthKeyFor(row.date);
    const current = monthlyTotals.get(key) ?? { total: 0, rows: 0 };
    current.total += row.amount;
    current.rows += 1;
    monthlyTotals.set(key, current);
  });

  const inventoryRows = inventorySheets.flatMap((sheet) => sheet.rows.map((row, rowIndex): InventoryRecord => {
    const stockText = mappedText(sheet, row, 'stock');
    const thresholdText = mappedText(sheet, row, 'minStock');
    return {
      id: `${sheet.id}-${rowIndex}`,
      name: mappedText(sheet, row, 'name'),
      stockText,
      stock: stockText ? parseImportNumber(stockText) : null,
      thresholdText,
      threshold: thresholdText ? parseImportNumber(thresholdText) : null,
    };
  }));
  const validStockRows = inventoryRows.filter((row) => row.stock !== null);
  const comparableStock = inventoryRows.filter((row) => row.stock !== null && row.threshold !== null);
  const lowStockRows = comparableStock.filter((row) => row.stock! <= row.threshold!);

  const customerRows = customerSheets.flatMap((sheet) => sheet.rows.map((row, rowIndex): CustomerBalance => {
    const balanceText = mappedText(sheet, row, 'balance');
    return {
      id: `${sheet.id}-${rowIndex}`,
      name: mappedText(sheet, row, 'name'),
      balanceText,
      balance: balanceText ? parseImportNumber(balanceText) : null,
    };
  }));
  const validCustomerBalances = customerRows.filter((row) => row.balance !== null);

  const findingCount = included.reduce((sum, sheet) => {
    const audit = auditSheet(sheet);
    return sum + audit.missingColumns.length
      + audit.missingValues.reduce((count, issue) => count + issue.count, 0)
      + audit.duplicateRows.length
      + audit.invalidDates.reduce((count, issue) => count + issue.count, 0)
      + audit.invalidNumbers.reduce((count, issue) => count + issue.count, 0);
  }, 0);

  return {
    sourceRows: included.reduce((sum, sheet) => sum + sheet.rows.length, 0),
    sheetCount: included.length,
    findingCount,
    salesSheetCount: salesSheets.length,
    salesRows,
    salesRowCount: salesRows.length,
    salesTotal: salesSheets.some((sheet) => sheet.mapping.amount != null)
      ? amountRows.reduce((sum, row) => sum + row.amount!, 0)
      : null,
    validSalesAmountRows: amountRows.length,
    missingSalesAmountRows: Math.max(0, salesRows.length - amountRows.length),
    salesHasAmountColumn: salesSheets.some((sheet) => sheet.mapping.amount != null),
    salesHasDateColumn: salesSheets.some((sheet) => sheet.mapping.date != null),
    paidTotal: salesSheets.some((sheet) => sheet.mapping.paidAmount != null)
      ? paidRows.reduce((sum, row) => sum + row.paid!, 0)
      : null,
    pendingTotal: salesSheets.some((sheet) => sheet.mapping.paidAmount != null)
      ? rowsWithAmountsAndPaid.reduce((sum, row) => sum + row.amount! - row.paid!, 0)
      : null,
    pendingRows: rowsWithAmountsAndPaid.length,
    monthlySales: Array.from(monthlyTotals.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(-12)
      .map(([monthKey, value]) => ({ monthKey, label: monthLabelFor(monthKey), ...value })),
    inventorySheetCount: inventorySheets.length,
    inventoryRows,
    inventoryRowCount: inventoryRows.length,
    validStockRows: validStockRows.length,
    stockTotal: inventorySheets.some((sheet) => sheet.mapping.stock != null)
      ? validStockRows.reduce((sum, row) => sum + row.stock!, 0)
      : null,
    lowStockRows,
    comparableStockRows: comparableStock.length,
    missingThresholdRows: Math.max(0, inventoryRows.length - comparableStock.length),
    hasThresholdColumn: inventorySheets.some((sheet) => sheet.mapping.minStock != null),
    customerSheetCount: customerSheets.length,
    customerRows,
    customerCount: customerRows.filter((row) => row.name).length,
    customerBalanceTotal: customerSheets.some((sheet) => sheet.mapping.balance != null)
      ? validCustomerBalances.reduce((sum, row) => sum + row.balance!, 0)
      : null,
    validCustomerBalanceRows: validCustomerBalances.length,
    hasCustomerBalanceColumn: customerSheets.some((sheet) => sheet.mapping.balance != null),
  };
}
