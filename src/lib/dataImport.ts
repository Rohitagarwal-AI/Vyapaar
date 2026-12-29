export type ImportSheetType =
  | 'sales'
  | 'customers'
  | 'inventory'
  | 'payments'
  | 'suppliers'
  | 'delivery'
  | 'staff'
  | 'realEstate'
  | 'unclassified'
  | 'ignored';

export type DataKind = 'text' | 'number' | 'date';

export interface ImportField {
  key: string;
  label: string;
  required?: boolean;
  kind?: DataKind;
  aliases: string[];
}

export interface ImportSheet {
  id: string;
  fileName: string;
  sheetName: string;
  type: ImportSheetType;
  columns: string[];
  rows: string[][];
  mapping: Record<string, number | null>;
}

export interface FieldIssue {
  field: string;
  count: number;
  rows: number[];
}

export interface SheetAudit {
  rowCount: number;
  missingColumns: string[];
  missingValues: FieldIssue[];
  duplicateRows: number[];
  invalidDates: FieldIssue[];
  invalidNumbers: FieldIssue[];
}

export const MAX_IMPORT_FILES = 5;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_SHEET_ROWS = 25_000;
export const MAX_SHEET_COLUMNS = 150;

export const SHEET_TYPE_LABELS: Record<ImportSheetType, string> = {
  sales: 'Orders & sales',
  customers: 'Customers',
  inventory: 'Inventory',
  payments: 'Payments',
  suppliers: 'Suppliers',
  delivery: 'Delivery',
  staff: 'Staff',
  realEstate: 'Real estate',
  unclassified: 'Choose a type',
  ignored: 'Skip this sheet',
};

const fieldDefinitions: Record<Exclude<ImportSheetType, 'unclassified' | 'ignored'>, ImportField[]> = {
  sales: [
    { key: 'date', label: 'Sale date', required: true, kind: 'date', aliases: ['date', 'sale date', 'order date', 'invoice date', 'transaction date'] },
    { key: 'amount', label: 'Sale amount', required: true, kind: 'number', aliases: ['amount', 'total', 'total amount', 'invoice total', 'sale amount', 'sales amount', 'net sales', 'revenue'] },
    { key: 'invoice', label: 'Invoice or order number', aliases: ['invoice', 'invoice no', 'invoice number', 'order id', 'order number', 'bill no', 'receipt no'] },
    { key: 'customer', label: 'Customer', aliases: ['customer', 'customer name', 'buyer', 'client', 'party', 'party name'] },
    { key: 'product', label: 'Product', aliases: ['product', 'product name', 'item', 'item name', 'description'] },
    { key: 'quantity', label: 'Quantity', kind: 'number', aliases: ['quantity', 'qty', 'units', 'items sold'] },
    { key: 'unitPrice', label: 'Unit price', kind: 'number', aliases: ['unit price', 'price', 'rate', 'selling price'] },
    { key: 'paidAmount', label: 'Amount paid', kind: 'number', aliases: ['paid', 'paid amount', 'amount paid', 'collected', 'received'] },
    { key: 'status', label: 'Order status', aliases: ['status', 'order status', 'fulfilment status'] },
  ],
  customers: [
    { key: 'name', label: 'Customer name', required: true, aliases: ['name', 'customer', 'customer name', 'buyer', 'client', 'party name'] },
    { key: 'phone', label: 'Phone', aliases: ['phone', 'phone number', 'mobile', 'mobile number', 'contact number'] },
    { key: 'email', label: 'Email', aliases: ['email', 'email address'] },
    { key: 'address', label: 'Address or location', aliases: ['address', 'location', 'area', 'city', 'village'] },
    { key: 'balance', label: 'Outstanding balance', kind: 'number', aliases: ['balance', 'outstanding', 'pending', 'due', 'amount due', 'receivable'] },
    { key: 'totalPurchases', label: 'Total purchases', kind: 'number', aliases: ['total purchases', 'purchase total', 'lifetime value', 'sales to date'] },
    { key: 'creditLimit', label: 'Credit limit', kind: 'number', aliases: ['credit limit', 'limit'] },
  ],
  inventory: [
    { key: 'name', label: 'Product name', required: true, aliases: ['name', 'product', 'product name', 'item', 'item name', 'description'] },
    { key: 'stock', label: 'Stock quantity', required: true, kind: 'number', aliases: ['stock', 'quantity', 'qty', 'on hand', 'stock quantity', 'available'] },
    { key: 'sku', label: 'SKU or product code', aliases: ['sku', 'product code', 'item code', 'stock code'] },
    { key: 'category', label: 'Category', aliases: ['category', 'product category', 'type'] },
    { key: 'minStock', label: 'Reorder threshold', kind: 'number', aliases: ['min stock', 'minimum stock', 'reorder level', 'reorder point'] },
    { key: 'unit', label: 'Unit', aliases: ['unit', 'uom', 'measure'] },
    { key: 'purchasePrice', label: 'Purchase price', kind: 'number', aliases: ['purchase price', 'cost', 'cost price', 'buy price'] },
    { key: 'sellingPrice', label: 'Selling price', kind: 'number', aliases: ['selling price', 'sale price', 'retail price', 'unit price'] },
    { key: 'supplier', label: 'Supplier', aliases: ['supplier', 'supplier name', 'vendor', 'vendor name'] },
  ],
  payments: [
    { key: 'date', label: 'Payment date', required: true, kind: 'date', aliases: ['date', 'payment date', 'transaction date', 'received date'] },
    { key: 'amount', label: 'Payment amount', required: true, kind: 'number', aliases: ['amount', 'payment amount', 'paid amount', 'received', 'collection'] },
    { key: 'customer', label: 'Customer', aliases: ['customer', 'customer name', 'buyer', 'party', 'party name'] },
    { key: 'invoice', label: 'Invoice or order number', aliases: ['invoice', 'invoice no', 'invoice number', 'order id', 'reference'] },
    { key: 'method', label: 'Payment method', aliases: ['method', 'payment mode', 'mode', 'channel'] },
    { key: 'dueDate', label: 'Due date', kind: 'date', aliases: ['due date', 'payment due'] },
    { key: 'status', label: 'Payment status', aliases: ['status', 'payment status'] },
  ],
  suppliers: [
    { key: 'name', label: 'Supplier name', required: true, aliases: ['name', 'supplier', 'supplier name', 'vendor', 'vendor name'] },
    { key: 'contact', label: 'Contact', aliases: ['contact', 'phone', 'phone number', 'mobile', 'email'] },
    { key: 'category', label: 'Category', aliases: ['category', 'product category', 'supplies'] },
    { key: 'pending', label: 'Amount payable', kind: 'number', aliases: ['pending', 'payable', 'amount due', 'balance'] },
    { key: 'purchases', label: 'Purchase total', kind: 'number', aliases: ['purchases', 'total purchases', 'purchase total', 'spend'] },
    { key: 'lastOrder', label: 'Last order date', kind: 'date', aliases: ['last order', 'last order date', 'order date'] },
  ],
  delivery: [
    { key: 'date', label: 'Delivery date', required: true, kind: 'date', aliases: ['date', 'delivery date', 'scheduled date', 'dispatch date'] },
    { key: 'customer', label: 'Customer', aliases: ['customer', 'customer name', 'buyer', 'recipient'] },
    { key: 'address', label: 'Delivery address', required: true, aliases: ['address', 'delivery address', 'location', 'destination'] },
    { key: 'order', label: 'Order or invoice number', aliases: ['order', 'order id', 'order number', 'invoice', 'invoice no'] },
    { key: 'assignee', label: 'Assigned staff or driver', aliases: ['assignee', 'driver', 'staff', 'assigned to', 'delivery person'] },
    { key: 'status', label: 'Delivery status', aliases: ['status', 'delivery status'] },
  ],
  staff: [
    { key: 'name', label: 'Staff name', required: true, aliases: ['name', 'staff', 'staff name', 'employee', 'employee name'] },
    { key: 'phone', label: 'Phone', aliases: ['phone', 'phone number', 'mobile', 'contact'] },
    { key: 'role', label: 'Role', aliases: ['role', 'job title', 'position', 'designation'] },
    { key: 'attendance', label: 'Attendance', aliases: ['attendance', 'attendance status', 'present'] },
    { key: 'task', label: 'Task', aliases: ['task', 'responsibility', 'assigned task'] },
    { key: 'access', label: 'Access permissions', aliases: ['access', 'permissions', 'permission profile'] },
  ],
  realEstate: [
    { key: 'listingId', label: 'Listing ID', aliases: ['listing id', 'listing number', 'listing code', 'property id', 'mls number', 'mls id'] },
    { key: 'propertyType', label: 'Property type', required: true, aliases: ['property type', 'home type', 'dwelling type', 'building type', 'type of property'] },
    { key: 'city', label: 'City', aliases: ['city', 'municipality', 'town', 'locality'] },
    { key: 'state', label: 'State or region', aliases: ['state', 'province', 'region'] },
    { key: 'location', label: 'Location', aliases: ['location', 'market', 'address', 'neighborhood'] },
    { key: 'bedrooms', label: 'Bedrooms', kind: 'number', aliases: ['bedrooms', 'bedroom', 'beds', 'bed count'] },
    { key: 'bathrooms', label: 'Bathrooms', kind: 'number', aliases: ['bathrooms', 'bathroom', 'baths', 'bath count'] },
    { key: 'area', label: 'Property area or square footage', kind: 'number', aliases: ['square footage', 'square feet', 'sq ft', 'sqft', 'floor area', 'living area', 'built up area', 'area'] },
    { key: 'yearBuilt', label: 'Year built', kind: 'number', aliases: ['year built', 'built year', 'construction year'] },
    { key: 'listPrice', label: 'List or asking price', required: true, kind: 'number', aliases: ['list price', 'listing price', 'asking price', 'original price', 'asking amount'] },
    { key: 'salePrice', label: 'Sale or contract price', kind: 'number', aliases: ['sale price', 'sold price', 'closing price', 'contract price'] },
    { key: 'status', label: 'Listing status', aliases: ['listing status', 'market status', 'status'] },
    { key: 'listedDate', label: 'Listing date', kind: 'date', aliases: ['listing date', 'date listed', 'listed on', 'listing start date'] },
    { key: 'daysOnMarket', label: 'Days on market', kind: 'number', aliases: ['days on market', 'market days', 'days listed', 'dom'] },
  ],
};

export const fieldsForType = (type: ImportSheetType): ImportField[] =>
  type === 'unclassified' || type === 'ignored' ? [] : fieldDefinitions[type];

const normalize = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, ' ').trim();

function mapFields(columns: string[], type: ImportSheetType): Record<string, number | null> {
  const fields = fieldsForType(type);
  return Object.fromEntries(fields.map((field) => {
    const normalizedAliases = field.aliases.map(normalize);
    const index = columns.findIndex((column) => normalizedAliases.includes(normalize(column)));
    return [field.key, index >= 0 ? index : null];
  }));
}

export function detectSheetType(columns: string[]): ImportSheetType {
  let bestType: ImportSheetType = 'unclassified';
  let bestScore = 0;
  let tied = false;

  for (const type of Object.keys(fieldDefinitions) as Array<keyof typeof fieldDefinitions>) {
    const matched = mapFields(columns, type);
    const score = Object.values(matched).filter((index) => index !== null).length;
    const requiredMatches = fieldDefinitions[type].filter((field) => field.required && matched[field.key] !== null).length;
    const minimumRequired = Math.min(1, fieldDefinitions[type].filter((field) => field.required).length);
    const realEstateSignals = ['listingId', 'propertyType', 'city', 'state', 'location', 'bedrooms', 'bathrooms', 'area', 'yearBuilt', 'salePrice', 'status', 'listedDate', 'daysOnMarket']
      .filter((key) => matched[key] !== null).length;
    const hasRealEstateShape = type !== 'realEstate' || (matched.listPrice !== null && realEstateSignals >= 2);
    if (score > bestScore && requiredMatches >= minimumRequired && hasRealEstateShape) {
      bestType = type;
      bestScore = score;
      tied = false;
    } else if (score > 0 && score === bestScore) {
      tied = true;
    }
  }

  return bestScore >= 2 && !tied ? bestType : 'unclassified';
}

export function makeImportSheet(input: Omit<ImportSheet, 'mapping'>): ImportSheet {
  const type = input.type;
  return { ...input, mapping: mapFields(input.columns, type) };
}

export function remapSheetType(sheet: ImportSheet, type: ImportSheetType): ImportSheet {
  return { ...sheet, type, mapping: mapFields(sheet.columns, type) };
}

export function remapSheetColumn(sheet: ImportSheet, fieldKey: string, columnIndex: number | null): ImportSheet {
  return { ...sheet, mapping: { ...sheet.mapping, [fieldKey]: columnIndex } };
}

const displayCell = (value: unknown) => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString().slice(0, 10);
  return String(value);
};

export interface ParseResult {
  sheets: ImportSheet[];
  errors: string[];
}

export async function parseUploadFiles(files: File[]): Promise<ParseResult> {
  const errors: string[] = [];
  const sheets: ImportSheet[] = [];

  if (files.length > MAX_IMPORT_FILES) {
    return { sheets: [], errors: [`Choose up to ${MAX_IMPORT_FILES} files at a time. No files were read.`] };
  }

  const XLSX = await import('xlsx');

  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'csv' && extension !== 'xlsx') {
      errors.push(`${file.name}: only CSV and XLSX files are supported.`);
      continue;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push(`${file.name}: this file is larger than 10 MB and was not read.`);
      continue;
    }

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, dense: true });
      if (!workbook.SheetNames.length) {
        errors.push(`${file.name}: no sheets were found.`);
        continue;
      }

      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        const rangeText = worksheet?.['!ref'];
        if (rangeText) {
          const range = XLSX.utils.decode_range(rangeText);
          const rowCount = range.e.r - range.s.r + 1;
          const columnCount = range.e.c - range.s.c + 1;
          if (rowCount > MAX_SHEET_ROWS || columnCount > MAX_SHEET_COLUMNS) {
            errors.push(`${file.name} / ${sheetName}: this sheet is larger than the ${MAX_SHEET_ROWS.toLocaleString()} row or ${MAX_SHEET_COLUMNS} column limit and was not read.`);
            continue;
          }
        }

        const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          raw: false,
          defval: '',
          blankrows: true,
        });
        const width = matrix.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0);
        const columns = Array.from({ length: width }, (_, index) => displayCell(matrix[0]?.[index]));
        const rows = matrix.slice(1).map((row) =>
          Array.from({ length: width }, (_, index) => displayCell(row?.[index])),
        );
        const detectedType = detectSheetType(columns);
        sheets.push(makeImportSheet({
          id: `${file.name}-${sheetName}-${sheets.length}`,
          fileName: file.name,
          sheetName,
          type: detectedType,
          columns,
          rows,
        }));
      }
    } catch {
      errors.push(`${file.name}: iLikeData could not read this file. Check that it is a valid CSV or XLSX workbook.`);
    }
  }

  return { sheets, errors };
}

export function parseImportNumber(value: string): number | null {
  let candidate = value.trim();
  if (!candidate) return null;
  const isAccountingNegative = /^\(.*\)$/.test(candidate);
  candidate = candidate.replace(/[₹$€£,\s]/g, '').replace(/^\((.*)\)$/, '$1');
  if (!candidate || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(candidate)) return null;
  const number = Number(candidate);
  return Number.isFinite(number) ? (isAccountingNegative ? -number : number) : null;
}

export function parseImportDate(value: string): Date | null {
  const candidate = value.trim();
  if (!candidate) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(candidate);
  if (iso) {
    const [, year, month, day] = iso;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    return parsed.getFullYear() === Number(year)
      && parsed.getMonth() === Number(month) - 1
      && parsed.getDate() === Number(day) ? parsed : null;
  }
  const slashDate = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(candidate);
  if (slashDate) {
    const first = Number(slashDate[1]);
    const second = Number(slashDate[2]);
    const year = Number(slashDate[3].length === 2 ? `20${slashDate[3]}` : slashDate[3]);
    const month = first > 12 ? second : first;
    const day = first > 12 ? first : second;
    const parsed = new Date(year, month - 1, day);
    return month >= 1 && month <= 12 && parsed.getFullYear() === year
      && parsed.getMonth() === month - 1 && parsed.getDate() === day ? parsed : null;
  }
  const parsed = new Date(candidate);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}

const rowFieldValue = (sheet: ImportSheet, row: string[], key: string) => {
  const index = sheet.mapping[key];
  return index === null || index === undefined ? '' : String(row[index] ?? '').trim();
};

function duplicateKey(sheet: ImportSheet, row: string[]): string | null {
  const get = (key: string) => key === '__fullRow'
    ? row.map((value) => String(value ?? '').trim().toLowerCase()).join('|')
    : rowFieldValue(sheet, row, key).toLowerCase();
  const partsByType: Record<Exclude<ImportSheetType, 'unclassified' | 'ignored'>, string[]> = {
    sales: get('invoice') ? (get('product') ? ['invoice', 'product', 'quantity', 'amount'] : ['invoice', 'date', 'amount']) : ['date', 'customer', 'amount'],
    customers: get('phone') ? ['phone'] : ['name'],
    inventory: get('sku') ? ['sku'] : ['name'],
    payments: get('invoice') ? ['invoice', 'date', 'amount'] : ['customer', 'date', 'amount'],
    suppliers: ['name'],
    delivery: get('order') ? ['order', 'date'] : ['customer', 'date', 'address'],
    staff: get('phone') ? ['phone'] : ['name'],
    realEstate: get('listingId') ? ['listingId'] : ['__fullRow'],
  };
  const parts = partsByType[sheet.type as keyof typeof partsByType];
  if (!parts || parts.every((key) => !get(key))) return null;
  return parts.map(get).join('|');
}

export function auditSheet(sheet: ImportSheet): SheetAudit {
  const fields = fieldsForType(sheet.type);
  const missingColumns = fields.filter((field) => field.required && sheet.mapping[field.key] == null).map((field) => field.label);
  const missingValues: FieldIssue[] = [];
  const invalidDates: FieldIssue[] = [];
  const invalidNumbers: FieldIssue[] = [];

  for (const field of fields) {
    const index = sheet.mapping[field.key];
    if (index == null) continue;
    const missingRows: number[] = [];
    const invalidRows: number[] = [];
    sheet.rows.forEach((row, rowIndex) => {
      const value = String(row[index] ?? '').trim();
      if (!value) {
        const status = sheet.type === 'realEstate' ? rowFieldValue(sheet, row, 'status').toLowerCase() : '';
        const soldPriceRequired = field.key === 'salePrice' && /^(sold|closed|settled|completed?)$/.test(status);
        if (field.key !== 'salePrice' || soldPriceRequired) missingRows.push(rowIndex + 2);
      }
      else if (field.kind === 'date' && parseImportDate(value) === null) invalidRows.push(rowIndex + 2);
      else if (field.kind === 'number') {
        const parsed = parseImportNumber(value);
        const mustBePositive = sheet.type === 'realEstate' && ['listPrice', 'salePrice', 'area'].includes(field.key);
        if (parsed === null || (mustBePositive && parsed <= 0)) invalidRows.push(rowIndex + 2);
      }
    });
    if (missingRows.length) missingValues.push({ field: field.label, count: missingRows.length, rows: missingRows.slice(0, 5) });
    if (invalidRows.length && field.kind === 'date') invalidDates.push({ field: field.label, count: invalidRows.length, rows: invalidRows.slice(0, 5) });
    if (invalidRows.length && field.kind === 'number') invalidNumbers.push({ field: field.label, count: invalidRows.length, rows: invalidRows.slice(0, 5) });
  }

  const seen = new Set<string>();
  const duplicateRows: number[] = [];
  sheet.rows.forEach((row, rowIndex) => {
    const key = duplicateKey(sheet, row);
    if (key === null) return;
    if (seen.has(key)) duplicateRows.push(rowIndex + 2);
    else seen.add(key);
  });

  return { rowCount: sheet.rows.length, missingColumns, missingValues, duplicateRows, invalidDates, invalidNumbers };
}

export function createSampleSheets(): ImportSheet[] {
  const samples: Array<{ type: Exclude<ImportSheetType, 'unclassified' | 'ignored'>; sheetName: string; columns: string[]; rows: string[][] }> = [
    { type: 'sales', sheetName: 'Orders', columns: ['Order Date', 'Invoice No', 'Customer Name', 'Product', 'Quantity', 'Amount', 'Paid Amount', 'Status'], rows: [
      ['2026-12-02', 'INV-1001', 'Asha Furniture', 'Plywood 18mm', '4', '7200', '5000', 'Confirmed'],
      ['2026-12-04', 'INV-1002', 'Dev Interiors', 'Laminate Sheet', '6', '5400', '5400', 'Delivered'],
    ] },
    { type: 'customers', sheetName: 'Customers', columns: ['Customer Name', 'Phone', 'Location', 'Balance', 'Total Purchases'], rows: [
      ['Asha Furniture', '9876500011', 'Jaipur', '2200', '14800'],
      ['Dev Interiors', '9876500022', 'Ajmer', '0', '5400'],
    ] },
    { type: 'inventory', sheetName: 'Inventory', columns: ['Product Name', 'SKU', 'Category', 'Stock', 'Min Stock', 'Unit', 'Purchase Price', 'Selling Price'], rows: [
      ['Plywood 18mm', 'PLY-18', 'Plywood', '7', '10', 'sheets', '1500', '1800'],
      ['Laminate Sheet', 'LAM-01', 'Laminates', '24', '8', 'sheets', '700', '900'],
    ] },
    { type: 'payments', sheetName: 'Payments', columns: ['Payment Date', 'Customer Name', 'Invoice No', 'Amount', 'Payment Mode', 'Status'], rows: [
      ['2026-12-02', 'Asha Furniture', 'INV-1001', '5000', 'UPI', 'Partial'],
      ['2026-12-04', 'Dev Interiors', 'INV-1002', '5400', 'Bank', 'Paid'],
    ] },
    { type: 'suppliers', sheetName: 'Suppliers', columns: ['Supplier Name', 'Contact', 'Category', 'Pending', 'Purchases', 'Last Order Date'], rows: [
      ['Rajasthan Boards', '9876500100', 'Plywood', '12000', '42500', '2026-12-01'],
      ['Jaipur Surface Co', '9876500200', 'Laminates', '0', '28000', '2026-11-28'],
    ] },
    { type: 'delivery', sheetName: 'Delivery', columns: ['Delivery Date', 'Customer Name', 'Delivery Address', 'Order ID', 'Driver', 'Status'], rows: [
      ['2026-12-05', 'Asha Furniture', 'MI Road, Jaipur', 'INV-1001', 'Ravi Kumar', 'Scheduled'],
    ] },
    { type: 'staff', sheetName: 'Staff', columns: ['Employee Name', 'Phone', 'Role', 'Attendance', 'Task', 'Access'], rows: [
      ['Ravi Kumar', '9876500300', 'Delivery Executive', 'Present', 'Deliver INV-1001', 'Delivery only'],
      ['Meena Singh', '9876500400', 'Store Assistant', 'Present', 'Count plywood stock', 'Inventory only'],
    ] },
  ];

  return samples.map((sample, index) => makeImportSheet({
    id: `sample-${sample.type}-${index}`,
    fileName: 'iLikeData sample workbook',
    sheetName: sample.sheetName,
    type: sample.type,
    columns: sample.columns,
    rows: sample.rows,
  }));
}

export function downloadTemplate(type: Exclude<ImportSheetType, 'unclassified' | 'ignored'>) {
  const headers = fieldsForType(type).map((field) => field.label);
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const csv = `${headers.map(escape).join(',')}\r\n`;
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `ilikedata-${type}-template.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
