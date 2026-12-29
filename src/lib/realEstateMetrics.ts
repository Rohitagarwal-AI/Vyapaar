import { auditSheet, parseImportNumber, type ImportSheet } from './dataImport';

export interface RealEstateListing {
  id: string;
  source: string;
  sourceRow: number;
  listingId: string;
  propertyType: string;
  city: string;
  state: string;
  location: string;
  bedroomsText: string;
  bedrooms: number | null;
  bathroomsText: string;
  bathrooms: number | null;
  areaText: string;
  area: number | null;
  yearBuiltText: string;
  yearBuilt: number | null;
  listPriceText: string;
  listPrice: number | null;
  salePriceText: string;
  salePrice: number | null;
  status: string;
  daysOnMarketText: string;
  daysOnMarket: number | null;
}

export interface RealEstateGroup {
  label: string;
  count: number;
  validPriceCount: number;
  medianListPrice: number | null;
  medianPricePerArea: number | null;
}

export interface RealEstateStatusCount {
  label: string;
  count: number;
}

export interface RealEstateMetrics {
  sheetCount: number;
  rowCount: number;
  findingCount: number;
  rows: RealEstateListing[];
  hasListingId: boolean;
  hasPropertyType: boolean;
  hasLocation: boolean;
  hasStatus: boolean;
  hasListPrice: boolean;
  hasSalePrice: boolean;
  hasArea: boolean;
  hasBedrooms: boolean;
  hasBathrooms: boolean;
  hasListedDate: boolean;
  areaUnit: string | null;
  validListPriceRows: number;
  medianListPrice: number | null;
  averageListPrice: number | null;
  minimumListPrice: number | null;
  maximumListPrice: number | null;
  medianPricePerArea: number | null;
  validAreaPriceRows: number;
  statusCounts: RealEstateStatusCount[];
  soldCount: number;
  activeCount: number;
  pendingCount: number;
  soldSalePriceRows: number;
  medianSaleToListRatio: number | null;
  soldAtOrAboveList: number;
  soldBelowList: number;
  propertyTypes: RealEstateGroup[];
  locations: RealEstateGroup[];
  topLocationsByMedianPrice: RealEstateGroup[];
  lowestLocationByMedianPrice: RealEstateGroup | null;
  areaPriceCorrelation: number | null;
  correlationRowCount: number;
}

const mappedText = (sheet: ImportSheet, row: string[], key: string): string => {
  const index = sheet.mapping[key];
  return index === null || index === undefined ? '' : String(row[index] ?? '').trim();
};

const mappedNumber = (sheet: ImportSheet, row: string[], key: string): number | null => {
  const value = mappedText(sheet, row, key);
  return value ? parseImportNumber(value) : null;
};

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const statusBucket = (status: string): 'sold' | 'active' | 'pending' | 'other' => {
  const normalized = status.toLowerCase().trim().replace(/[^a-z]+/g, ' ');
  if (/^(sold|closed|settled|complete|completed)$/.test(normalized)) return 'sold';
  if (/^(active|available|for sale|new listing)$/.test(normalized)) return 'active';
  if (/^(pending|under contract|contingent|under offer)$/.test(normalized)) return 'pending';
  return 'other';
};

const locationLabel = (listing: Pick<RealEstateListing, 'city' | 'state' | 'location'>) => {
  if (listing.city && listing.state) return `${listing.city}, ${listing.state}`;
  if (listing.city || listing.state) return listing.city || listing.state;
  return listing.location;
};

function groupListings(rows: RealEstateListing[], getLabel: (row: RealEstateListing) => string): RealEstateGroup[] {
  const grouped = new Map<string, RealEstateListing[]>();
  rows.forEach((row) => {
    const label = getLabel(row).trim();
    if (!label) return;
    grouped.set(label, [...(grouped.get(label) ?? []), row]);
  });
  return Array.from(grouped.entries()).map(([label, groupRows]) => {
    const priced = groupRows.filter((row) => row.listPrice !== null && row.listPrice > 0);
    const unitPrices = groupRows
      .filter((row) => row.listPrice !== null && row.listPrice > 0 && row.area !== null && row.area > 0)
      .map((row) => row.listPrice! / row.area!);
    return {
      label,
      count: groupRows.length,
      validPriceCount: priced.length,
      medianListPrice: median(priced.map((row) => row.listPrice!)),
      medianPricePerArea: median(unitPrices),
    };
  });
}

function correlation(rows: RealEstateListing[]): { value: number | null; count: number } {
  const pairs = rows
    .filter((row) => row.listPrice !== null && row.listPrice > 0 && row.area !== null && row.area > 0)
    .map((row) => ({ x: row.area!, y: row.listPrice! }));
  if (pairs.length < 2) return { value: null, count: pairs.length };
  const meanX = sum(pairs.map((pair) => pair.x)) / pairs.length;
  const meanY = sum(pairs.map((pair) => pair.y)) / pairs.length;
  const covariance = sum(pairs.map((pair) => (pair.x - meanX) * (pair.y - meanY)));
  const varianceX = sum(pairs.map((pair) => (pair.x - meanX) ** 2));
  const varianceY = sum(pairs.map((pair) => (pair.y - meanY) ** 2));
  const denominator = Math.sqrt(varianceX * varianceY);
  return { value: denominator ? covariance / denominator : null, count: pairs.length };
}

function detectAreaUnit(sheets: ImportSheet[]): string | null {
  for (const sheet of sheets) {
    const index = sheet.mapping.area;
    if (index === null || index === undefined) continue;
    const column = (sheet.columns[index] ?? '').toLowerCase();
    if (/square\s*feet|square\s*foot|\bsq\.?\s*ft\b|\bsqft\b|footage/.test(column)) return 'sq ft';
    if (/square\s*met(?:er|re)s?|\bsq\.?\s*m\b|\bsqm\b|m²/.test(column)) return 'sq m';
    return null;
  }
  return null;
}

export function deriveRealEstateMetrics(sheets: ImportSheet[]): RealEstateMetrics {
  const estateSheets = sheets.filter((sheet) => sheet.type === 'realEstate');
  const rows = estateSheets.flatMap((sheet) => sheet.rows.map((row, rowIndex): RealEstateListing => {
    const listing: RealEstateListing = {
      id: `${sheet.id}-${rowIndex}`,
      source: sheet.sheetName || sheet.fileName,
      sourceRow: rowIndex + 2,
      listingId: mappedText(sheet, row, 'listingId'),
      propertyType: mappedText(sheet, row, 'propertyType'),
      city: mappedText(sheet, row, 'city'),
      state: mappedText(sheet, row, 'state'),
      location: mappedText(sheet, row, 'location'),
      bedroomsText: mappedText(sheet, row, 'bedrooms'),
      bedrooms: mappedNumber(sheet, row, 'bedrooms'),
      bathroomsText: mappedText(sheet, row, 'bathrooms'),
      bathrooms: mappedNumber(sheet, row, 'bathrooms'),
      areaText: mappedText(sheet, row, 'area'),
      area: mappedNumber(sheet, row, 'area'),
      yearBuiltText: mappedText(sheet, row, 'yearBuilt'),
      yearBuilt: mappedNumber(sheet, row, 'yearBuilt'),
      listPriceText: mappedText(sheet, row, 'listPrice'),
      listPrice: mappedNumber(sheet, row, 'listPrice'),
      salePriceText: mappedText(sheet, row, 'salePrice'),
      salePrice: mappedNumber(sheet, row, 'salePrice'),
      status: mappedText(sheet, row, 'status'),
      daysOnMarketText: mappedText(sheet, row, 'daysOnMarket'),
      daysOnMarket: mappedNumber(sheet, row, 'daysOnMarket'),
    };
    return { ...listing, location: locationLabel(listing) };
  }));

  const validPrices = rows.filter((row) => row.listPrice !== null && row.listPrice > 0).map((row) => row.listPrice!);
  const validUnitPrices = rows
    .filter((row) => row.listPrice !== null && row.listPrice > 0 && row.area !== null && row.area > 0)
    .map((row) => row.listPrice! / row.area!);
  const soldRows = rows.filter((row) => statusBucket(row.status) === 'sold');
  const soldWithPrices = soldRows.filter((row) => row.listPrice !== null && row.listPrice > 0 && row.salePrice !== null && row.salePrice > 0);
  const saleToListRatios = soldWithPrices.map((row) => row.salePrice! / row.listPrice!);
  const propertyTypes = groupListings(rows, (row) => row.propertyType).sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
  const locations = groupListings(rows, (row) => row.location);
  const comparableLocations = locations.filter((group) => group.count >= 5 && group.medianListPrice !== null);
  const topLocationsByMedianPrice = [...comparableLocations]
    .sort((left, right) => right.medianListPrice! - left.medianListPrice! || right.count - left.count)
    .slice(0, 8);
  const lowestLocationByMedianPrice = [...comparableLocations]
    .sort((left, right) => left.medianListPrice! - right.medianListPrice! || right.count - left.count)[0] ?? null;
  const statusMap = new Map<string, number>();
  rows.forEach((row) => {
    if (row.status) statusMap.set(row.status, (statusMap.get(row.status) ?? 0) + 1);
  });
  const statusCounts = Array.from(statusMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
  const relation = correlation(rows);
  const findingCount = estateSheets.reduce((total, sheet) => {
    const audit = auditSheet(sheet);
    return total + audit.missingColumns.length
      + audit.missingValues.reduce((count, issue) => count + issue.count, 0)
      + audit.duplicateRows.length
      + audit.invalidDates.reduce((count, issue) => count + issue.count, 0)
      + audit.invalidNumbers.reduce((count, issue) => count + issue.count, 0);
  }, 0);

  return {
    sheetCount: estateSheets.length,
    rowCount: rows.length,
    findingCount,
    rows,
    hasListingId: estateSheets.some((sheet) => sheet.mapping.listingId != null),
    hasPropertyType: estateSheets.some((sheet) => sheet.mapping.propertyType != null),
    hasLocation: estateSheets.some((sheet) => ['city', 'state', 'location'].some((key) => sheet.mapping[key] != null)),
    hasStatus: estateSheets.some((sheet) => sheet.mapping.status != null),
    hasListPrice: estateSheets.some((sheet) => sheet.mapping.listPrice != null),
    hasSalePrice: estateSheets.some((sheet) => sheet.mapping.salePrice != null),
    hasArea: estateSheets.some((sheet) => sheet.mapping.area != null),
    hasBedrooms: estateSheets.some((sheet) => sheet.mapping.bedrooms != null),
    hasBathrooms: estateSheets.some((sheet) => sheet.mapping.bathrooms != null),
    hasListedDate: estateSheets.some((sheet) => sheet.mapping.listedDate != null),
    areaUnit: detectAreaUnit(estateSheets),
    validListPriceRows: validPrices.length,
    medianListPrice: median(validPrices),
    averageListPrice: validPrices.length ? sum(validPrices) / validPrices.length : null,
    minimumListPrice: validPrices.length ? Math.min(...validPrices) : null,
    maximumListPrice: validPrices.length ? Math.max(...validPrices) : null,
    medianPricePerArea: median(validUnitPrices),
    validAreaPriceRows: validUnitPrices.length,
    statusCounts,
    soldCount: soldRows.length,
    activeCount: rows.filter((row) => statusBucket(row.status) === 'active').length,
    pendingCount: rows.filter((row) => statusBucket(row.status) === 'pending').length,
    soldSalePriceRows: soldWithPrices.length,
    medianSaleToListRatio: median(saleToListRatios),
    soldAtOrAboveList: soldWithPrices.filter((row) => row.salePrice! >= row.listPrice!).length,
    soldBelowList: soldWithPrices.filter((row) => row.salePrice! < row.listPrice!).length,
    propertyTypes,
    locations,
    topLocationsByMedianPrice,
    lowestLocationByMedianPrice,
    areaPriceCorrelation: relation.value,
    correlationRowCount: relation.count,
  };
}
