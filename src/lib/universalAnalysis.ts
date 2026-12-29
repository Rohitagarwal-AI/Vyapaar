import { SHEET_TYPE_LABELS, parseImportDate, parseImportNumber, type ImportSheet } from './dataImport';

export type InferredColumnKind = 'number' | 'date' | 'category' | 'text' | 'identifier' | 'empty';

export interface CategoryValue {
  value: string;
  count: number;
  share: number;
}

export interface UniversalColumnProfile {
  index: number;
  name: string;
  kind: InferredColumnKind;
  nonEmpty: number;
  missing: number;
  unique: number;
  numericValues: number[];
  dateValues: Date[];
  minimum: number | null;
  maximum: number | null;
  total: number | null;
  mean: number | null;
  median: number | null;
  topValues: CategoryValue[];
  allValues: string[];
  sampleValues: string[];
}

export interface UniversalInsight {
  title: string;
  finding: string;
  evidence: string;
  action: string;
  tone?: 'attention';
}

export interface UniversalSheetAnalysis {
  sheet: ImportSheet;
  typeLabel: string;
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  completeness: number;
  columns: UniversalColumnProfile[];
  numericColumns: UniversalColumnProfile[];
  categoryColumns: UniversalColumnProfile[];
  dateColumns: UniversalColumnProfile[];
  measure: UniversalColumnProfile | null;
  category: UniversalColumnProfile | null;
  date: UniversalColumnProfile | null;
  insights: UniversalInsight[];
}

export interface UniversalAnalysis {
  sheets: UniversalSheetAnalysis[];
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  filledCells: number;
  totalCells: number;
  completeness: number;
}

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const formatInsightNumber = (value: number | null) => value === null ? 'not available' : numberFormat.format(value);

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
};

const mean = (values: number[]): number | null => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

const isIdentifierName = (name: string) => /(^|\b)(id|code|sku|phone|mobile|postal|zip|pin|account number|invoice number|order number)(\b|$)/i.test(name);
const isDateName = (name: string) => /date|time|timestamp|created|updated|closed|paid on|due on|listed on/i.test(name);
const looksLikeDate = (value: string) => /^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[T\s].*)?$/.test(value)
  || /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(value)
  || /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,)?\s+\d{4}$/i.test(value)
  || /^\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,)?\s+\d{4}$/i.test(value);
const isMeasureName = (name: string) => /amount|price|revenue|sales|cost|spend|budget|balance|quantity|\bqty\b|stock|profit|fee|value|total|count|area|square|bed|bath|age|salary|rate|duration|days|score|rating|weight|units|leads|clicks|conversions|temperature/i.test(name);
const isAdditiveName = (name: string) => /amount|revenue|sales|cost|spend|budget|balance|quantity|\bqty\b|stock|profit|fee|total purchases|total orders|count|units|leads|clicks|conversions|transactions|hours/i.test(name);
const measurePriority = (name: string) => /amount|price|revenue|sales|cost|spend|budget|balance|profit|fee|value|salary|score|rating/i.test(name) ? 2 : isMeasureName(name) ? 1 : 0;
const isCategoryName = (name: string) => /status|type|category|segment|region|city|state|country|department|product|customer|supplier|vendor|role|team|channel|method|brand|group|class/i.test(name);
const categoryPriority = (name: string) => /category|type|segment|class/i.test(name) ? 3 : /region|city|state|country|department|team|channel|method|brand|group/i.test(name) ? 2 : isCategoryName(name) ? 1 : 0;

function profileColumn(name: string, index: number, rows: string[][]): UniversalColumnProfile {
  const rawValues = rows.map((row) => String(row[index] ?? '').trim());
  const values = rawValues.filter(Boolean);
  const uniqueValues = new Set(values);
  const numberValues = values.map(parseImportNumber).filter((value): value is number => value !== null && Number.isFinite(value));
  const dateValues = values.map(parseImportDate).filter((value): value is Date => value !== null);
  const numberRatio = values.length ? numberValues.length / values.length : 0;
  const dateRatio = values.length ? dateValues.length / values.length : 0;
  const dateLikeCount = values.filter(looksLikeDate).length;
  const uniqueRatio = values.length ? uniqueValues.size / values.length : 0;
  const identifier = isIdentifierName(name);
  const likelyDate = !/year/i.test(name) && (isDateName(name) || (dateLikeCount >= Math.min(3, values.length) && dateRatio >= 0.75));
  const likelyNumber = !identifier && !likelyDate && (isMeasureName(name) || (numberValues.length >= 3 && numberRatio >= 0.8 && uniqueValues.size >= 3));
  const likelyCategory = !identifier && !likelyDate && !likelyNumber
    && uniqueValues.size > 0
    && ((uniqueValues.size <= 40 && uniqueRatio <= 0.7) || (isCategoryName(name) && uniqueValues.size <= 120));
  const kind: InferredColumnKind = !values.length ? 'empty'
    : identifier ? 'identifier'
      : likelyDate ? 'date'
        : likelyNumber ? 'number'
          : likelyCategory ? 'category' : 'text';
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  const topValues = [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 8)
    .map(([value, count]) => ({ value, count, share: values.length ? count / values.length : 0 }));
  return {
    index,
    name: name || `Column ${index + 1}`,
    kind,
    nonEmpty: values.length,
    missing: rawValues.length - values.length,
    unique: uniqueValues.size,
    numericValues: kind === 'number' ? numberValues : [],
    dateValues: kind === 'date' ? dateValues : [],
    minimum: kind === 'number' && numberValues.length ? Math.min(...numberValues) : null,
    maximum: kind === 'number' && numberValues.length ? Math.max(...numberValues) : null,
    total: kind === 'number' && numberValues.length ? numberValues.reduce((sum, value) => sum + value, 0) : null,
    mean: kind === 'number' ? mean(numberValues) : null,
    median: kind === 'number' ? median(numberValues) : null,
    topValues,
    allValues: [...uniqueValues].sort((left, right) => left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' })),
    sampleValues: [...uniqueValues].slice(0, 3),
  };
}

function bestMeasure(columns: UniversalColumnProfile[]): UniversalColumnProfile | null {
  const candidates = columns.filter((column) => column.kind === 'number' && column.unique > 1 && column.nonEmpty > 0);
  return candidates.sort((left, right) => {
    return measurePriority(right.name) - measurePriority(left.name) || right.nonEmpty - left.nonEmpty || right.unique - left.unique;
  })[0] ?? null;
}

function bestCategory(columns: UniversalColumnProfile[]): UniversalColumnProfile | null {
  const candidates = columns.filter((column) => column.kind === 'category' && column.unique > 1 && column.unique <= 120);
  return candidates.sort((left, right) => {
    return categoryPriority(right.name) - categoryPriority(left.name) || left.unique - right.unique || right.nonEmpty - left.nonEmpty;
  })[0] ?? null;
}

function duplicateCount(rows: string[][]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  rows.forEach((row) => {
    const key = row.map((cell) => String(cell ?? '').trim().toLowerCase()).join('\u001f');
    if (!key.replaceAll('\u001f', '')) return;
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  });
  return duplicates;
}

export function deriveMonthlySeries(sheet: ImportSheet, date: UniversalColumnProfile, measure: UniversalColumnProfile | null) {
  const grouped = new Map<string, { total: number; count: number }>();
  sheet.rows.forEach((row) => {
    const parsedDate = parseImportDate(String(row[date.index] ?? '').trim());
    if (!parsedDate) return;
    const key = `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, '0')}`;
    const current = grouped.get(key) ?? { total: 0, count: 0 };
    if (measure) {
      const value = parseImportNumber(String(row[measure.index] ?? '').trim());
      if (value === null) return;
      current.total += value;
    }
    current.count += 1;
    grouped.set(key, current);
  });
  return [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([month, value]) => ({
    month,
    label: new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit' }).format(new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1)),
    value: measure ? value.total / value.count : value.count,
    rows: value.count,
  }));
}

function buildInsights(sheet: ImportSheet, columns: UniversalColumnProfile[], measure: UniversalColumnProfile | null, category: UniversalColumnProfile | null, date: UniversalColumnProfile | null, missingCount: number, duplicateRows: number): UniversalInsight[] {
  const rowCount = sheet.rows.length;
  const insights: UniversalInsight[] = [];
  if (!rowCount) {
    return [{ title: 'No records yet', finding: 'This sheet has headers but no data rows to analyze.', evidence: `${sheet.columns.length} columns were found and 0 data rows were available.`, action: 'Add source records to this sheet, then upload it again.' }];
  }
  if (missingCount > 0) {
    const cells = Math.max(1, rowCount * Math.max(1, sheet.columns.length));
    const missingPercent = missingCount / cells * 100;
    insights.push({
      title: 'Data completeness',
      finding: `${numberFormat.format(missingCount)} cells are blank (${numberFormat.format(missingPercent)}% of the analyzed cells).`,
      evidence: `${rowCount.toLocaleString()} rows × ${sheet.columns.length.toLocaleString()} columns were checked; blank cells are preserved and excluded only from calculations that need them.`,
      action: 'Check whether blanks are expected for a record’s status or stage. Fill or map them only when the specific comparison requires those values.',
      tone: 'attention',
    });
  }
  if (duplicateRows > 0) {
    insights.push({
      title: 'Repeated rows',
      finding: `${duplicateRows.toLocaleString()} rows exactly repeat an earlier row in this sheet.`,
      evidence: `The check compares all source cells in each row; it does not remove or change records.`,
      action: 'Check repeated records against the original source and decide whether they represent legitimate repeated events.',
      tone: 'attention',
    });
  }
  const stockColumn = columns.find((column) => column.kind === 'number' && /stock|on hand|available quantity|inventory quantity/i.test(column.name) && !/min|minimum|threshold|reorder/i.test(column.name));
  const thresholdColumn = columns.find((column) => column.kind === 'number' && /min(imum)?|threshold|reorder level|reorder point/i.test(column.name));
  if (stockColumn && thresholdColumn) {
    let comparable = 0;
    let atOrBelow = 0;
    let flaggedNames: string[] = [];
    sheet.rows.forEach((row) => {
      const stock = parseImportNumber(String(row[stockColumn.index] ?? '').trim());
      const threshold = parseImportNumber(String(row[thresholdColumn.index] ?? '').trim());
      if (stock === null || threshold === null) return;
      comparable += 1;
      if (stock <= threshold) {
        atOrBelow += 1;
        const labelIndex = columns.find((column) => /product|item|name|sku|code/i.test(column.name) && column.index !== stockColumn.index && column.index !== thresholdColumn.index)?.index;
        const label = labelIndex === undefined ? '' : String(row[labelIndex] ?? '').trim();
        if (label && flaggedNames.length < 3) flaggedNames.push(`${label} (${formatInsightNumber(stock)} vs ${formatInsightNumber(threshold)})`);
      }
    });
    if (comparable > 0) insights.push({
      title: 'Stock against reorder level',
      finding: `${atOrBelow.toLocaleString()} of ${comparable.toLocaleString()} rows are at or below the mapped threshold.`,
      evidence: `${stockColumn.name} was compared with ${thresholdColumn.name}.${flaggedNames.length ? ` Flagged rows include ${flaggedNames.join('; ')}.` : ''}`,
      action: atOrBelow ? 'Confirm the physical counts and supplier lead times, then prioritize a reorder decision for the flagged rows.' : 'Keep checking the recorded counts against the mapped reorder threshold as new data arrives.',
    });
  }
  if (measure && measure.minimum !== null && measure.maximum !== null && measure.median !== null) {
    const spread = measure.maximum - measure.minimum;
    const totalText = isAdditiveName(measure.name) ? ` The recorded total is ${formatInsightNumber(measure.total)}.` : '';
    insights.push({
      title: `${measure.name}: range and typical value`,
      finding: `${measure.name} has a median of ${formatInsightNumber(measure.median)} and ranges from ${formatInsightNumber(measure.minimum)} to ${formatInsightNumber(measure.maximum)}.${totalText}`,
      evidence: `${measure.numericValues.length.toLocaleString()} numeric values; average ${formatInsightNumber(measure.mean)}; ${measure.unique.toLocaleString()} distinct values.`,
      action: spread > Math.max(1, Math.abs(measure.median) * 4)
        ? 'Review the high and low records, then compare similar groups before setting targets or budgets.'
        : 'Use the median as a typical reference and compare it with the groups or periods that matter to your operation.',
    });
  }
  if (category && category.topValues.length) {
    const top = category.topValues[0];
    insights.push({
      title: `${category.name}: largest group`,
      finding: `${top.value} is the most common ${category.name.toLowerCase()} value, with ${top.count.toLocaleString()} of ${category.nonEmpty.toLocaleString()} populated rows (${numberFormat.format(top.share * 100)}%).`,
      evidence: `${category.unique.toLocaleString()} distinct ${category.name.toLowerCase()} values were found. ${category.topValues.slice(0, 3).map((item) => `${item.value}: ${item.count.toLocaleString()}`).join('; ')}.`,
      action: 'Check outcomes within each group before reallocating effort; group size alone does not explain performance or demand.',
    });
  }
  if (measure && category) {
    const grouped = new Map<string, number[]>();
    sheet.rows.forEach((row) => {
      const groupName = String(row[category.index] ?? '').trim();
      const value = parseImportNumber(String(row[measure.index] ?? '').trim());
      if (!groupName || value === null) return;
      const values = grouped.get(groupName) ?? [];
      values.push(value);
      grouped.set(groupName, values);
    });
    const groupStats = [...grouped.entries()]
      .filter(([, values]) => values.length >= 3)
      .map(([name, values]) => ({ name, count: values.length, median: median(values)! }))
      .sort((left, right) => left.median - right.median);
    if (groupStats.length >= 2 && groupStats.at(-1)!.median !== groupStats[0].median) {
      const lower = groupStats[0];
      const higher = groupStats.at(-1)!;
      insights.push({
        title: `${measure.name} by ${category.name}`,
        finding: `The highest median ${measure.name.toLowerCase()} is in ${higher.name} (${formatInsightNumber(higher.median)}); the lowest is in ${lower.name} (${formatInsightNumber(lower.median)}).`,
        evidence: `${higher.name}: ${higher.count.toLocaleString()} rows; ${lower.name}: ${lower.count.toLocaleString()} rows. Only groups with at least 3 usable values are compared.`,
        action: `Compare like-for-like records in ${higher.name} and ${lower.name}; this difference is descriptive and does not show what caused it.`,
      });
    }
  }
  const correlationColumns = columns
    .filter((column) => column.kind === 'number' && column.unique > 1 && column.nonEmpty >= 5)
    .sort((left, right) => measurePriority(right.name) - measurePriority(left.name) || right.nonEmpty - left.nonEmpty)
    .slice(0, 10);
  let strongestCorrelation: { left: UniversalColumnProfile; right: UniversalColumnProfile; value: number; count: number } | null = null;
  for (let leftIndex = 0; leftIndex < correlationColumns.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < correlationColumns.length; rightIndex += 1) {
      const left = correlationColumns[leftIndex];
      const right = correlationColumns[rightIndex];
      const pairs: Array<[number, number]> = [];
      sheet.rows.forEach((row) => {
        const leftValue = parseImportNumber(String(row[left.index] ?? '').trim());
        const rightValue = parseImportNumber(String(row[right.index] ?? '').trim());
        if (leftValue !== null && rightValue !== null) pairs.push([leftValue, rightValue]);
      });
      if (pairs.length < 5) continue;
      const leftMean = mean(pairs.map(([value]) => value))!;
      const rightMean = mean(pairs.map(([, value]) => value))!;
      const numerator = pairs.reduce((sum, [leftValue, rightValue]) => sum + (leftValue - leftMean) * (rightValue - rightMean), 0);
      const leftVariance = pairs.reduce((sum, [leftValue]) => sum + (leftValue - leftMean) ** 2, 0);
      const rightVariance = pairs.reduce((sum, [, rightValue]) => sum + (rightValue - rightMean) ** 2, 0);
      if (!leftVariance || !rightVariance) continue;
      const value = numerator / Math.sqrt(leftVariance * rightVariance);
      if (!strongestCorrelation || Math.abs(value) > Math.abs(strongestCorrelation.value)) strongestCorrelation = { left, right, value, count: pairs.length };
    }
  }
  if (strongestCorrelation && Math.abs(strongestCorrelation.value) >= 0.5) {
    const direction = strongestCorrelation.value > 0 ? 'positive' : 'negative';
    insights.push({
      title: 'Related numeric fields',
      finding: `${strongestCorrelation.left.name} and ${strongestCorrelation.right.name} have a ${direction} association in these rows (correlation ${strongestCorrelation.value.toFixed(2)}).`,
      evidence: `${strongestCorrelation.count.toLocaleString()} rows have valid values for both fields. Correlation describes association; it does not establish cause.`,
      action: 'Compare the relationship within similar groups and time periods, then check operational context before changing a decision.',
    });
  }
  if (date) {
    const series = deriveMonthlySeries(sheet, date, measure);
    if (series.length >= 2) {
      const first = series[0];
      const last = series.at(-1)!;
      const change = last.value - first.value;
      const direction = change > 0 ? 'increased' : change < 0 ? 'decreased' : 'was unchanged';
      const measureName = measure ? `average ${measure.name.toLowerCase()}` : 'record count';
      insights.push({
        title: 'Change over time',
        finding: `Monthly ${measureName} ${direction} from ${formatInsightNumber(first.value)} in ${first.label} to ${formatInsightNumber(last.value)} in ${last.label}.`,
        evidence: `${series.length.toLocaleString()} months have usable dates${measure ? ` and ${measure.name} values` : ''}; the first and latest month are compared.`,
        action: 'Review the source records and operational changes around the periods shown. The data identifies when the pattern changed, but not why.',
      });
    } else {
      insights.push({
        title: 'Time coverage',
        finding: 'A date field is available, but there are not enough distinct months to establish a time pattern.',
        evidence: `${date.dateValues.length.toLocaleString()} valid date values were found.`,
        action: 'Add more dated records before drawing conclusions about direction or seasonality.',
        tone: 'attention',
      });
    }
  }
  if (!measure && !category && !date) {
    insights.push({
      title: 'More structure needed',
      finding: 'The sheet contains records, but no reliable numeric, date, or grouped field was detected for a pattern comparison.',
      evidence: `${rowCount.toLocaleString()} rows and ${columns.length.toLocaleString()} columns were scanned.`,
      action: 'Review the column headers and choose a recognizable sheet type in Data Check, or make sure numeric and date values use consistent formats.',
      tone: 'attention',
    });
  }
  return insights.slice(0, 5);
}

function analyzeSheet(sheet: ImportSheet): UniversalSheetAnalysis {
  const columns = sheet.columns.map((name, index) => profileColumn(name, index, sheet.rows));
  const numericColumns = columns.filter((column) => column.kind === 'number');
  const categoryColumns = columns.filter((column) => column.kind === 'category');
  const dateColumns = columns.filter((column) => column.kind === 'date');
  const measure = bestMeasure(numericColumns);
  const category = bestCategory(categoryColumns);
  const date = dateColumns.sort((left, right) => right.nonEmpty - left.nonEmpty)[0] ?? null;
  const duplicateRows = duplicateCount(sheet.rows);
  const filledCells = columns.reduce((sum, column) => sum + column.nonEmpty, 0);
  const totalCells = sheet.rows.length * sheet.columns.length;
  return {
    sheet,
    typeLabel: sheet.type === 'unclassified' ? 'General dataset' : SHEET_TYPE_LABELS[sheet.type] ?? 'General data',
    rowCount: sheet.rows.length,
    columnCount: sheet.columns.length,
    duplicateRows,
    completeness: totalCells ? filledCells / totalCells : 0,
    columns,
    numericColumns,
    categoryColumns,
    dateColumns,
    measure,
    category,
    date,
    insights: buildInsights(sheet, columns, measure, category, date, totalCells - filledCells, duplicateRows),
  };
}

export function analyzeUniversalData(sheets: ImportSheet[]): UniversalAnalysis {
  const included = sheets.filter((sheet) => sheet.type !== 'ignored');
  const sheetProfiles = included.map(analyzeSheet);
  const rowCount = sheetProfiles.reduce((sum, profile) => sum + profile.rowCount, 0);
  const columnCount = sheetProfiles.reduce((sum, profile) => sum + profile.columnCount, 0);
  const filledCells = sheetProfiles.reduce((sum, profile) => sum + profile.columns.reduce((filled, column) => filled + column.nonEmpty, 0), 0);
  const totalCells = sheetProfiles.reduce((sum, profile) => sum + profile.rowCount * profile.columnCount, 0);
  return {
    sheets: sheetProfiles,
    rowCount,
    columnCount,
    duplicateRows: sheetProfiles.reduce((sum, profile) => sum + profile.duplicateRows, 0),
    filledCells,
    totalCells,
    completeness: totalCells ? filledCells / totalCells : 0,
  };
}

export function filterSheetRows(sheet: ImportSheet, options: {
  search: string;
  categoryIndex: number | null;
  categoryValue: string;
  measureIndex: number | null;
  minimum: string;
  maximum: string;
}): ImportSheet {
  const search = options.search.trim().toLowerCase();
  const minimum = options.minimum.trim() ? Number(options.minimum) : null;
  const maximum = options.maximum.trim() ? Number(options.maximum) : null;
  return {
    ...sheet,
    rows: sheet.rows.filter((row) => {
      if (search && !row.some((cell) => String(cell ?? '').toLowerCase().includes(search))) return false;
      if (options.categoryIndex !== null && options.categoryValue) {
        if (String(row[options.categoryIndex] ?? '').trim() !== options.categoryValue) return false;
      }
      if (options.measureIndex !== null && minimum !== null) {
        const value = parseImportNumber(String(row[options.measureIndex] ?? '').trim());
        if (value === null || value < minimum) return false;
      }
      if (options.measureIndex !== null && maximum !== null) {
        const value = parseImportNumber(String(row[options.measureIndex] ?? '').trim());
        if (value === null || value > maximum) return false;
      }
      return true;
    }),
  };
}
