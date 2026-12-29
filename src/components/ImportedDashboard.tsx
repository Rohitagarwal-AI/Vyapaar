import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Boxes,
  CircleAlert,
  ClipboardList,
  FileSearch,
  Search,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import type { ImportSheet } from '../lib/dataImport';
import { deriveDashboardMetrics, type DashboardMetrics } from '../lib/dashboardMetrics';
import RealEstateDashboard from './RealEstateDashboard';

interface ImportedDashboardProps {
  sheets: ImportSheet[];
  onReviewData: () => void;
}

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const showNumber = (value: number | null) => value === null ? 'Needs data' : numberFormat.format(value);

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof TrendingUp;
  tone: 'violet' | 'green' | 'amber' | 'blue';
}) {
  return <article className="data-metric-card">
    <div className={`data-metric-icon ${tone}`}><Icon size={18} /></div>
    <div className="data-metric-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
  </article>;
}

function InsightCard({
  title,
  finding,
  evidence,
  action,
  unavailable = false,
}: {
  title: string;
  finding: string;
  evidence: string;
  action: string;
  unavailable?: boolean;
}) {
  return <article className={`data-insight-card ${unavailable ? 'is-unavailable' : ''}`}>
    <div className="data-insight-title"><span>{unavailable ? <CircleAlert size={15} /> : <BadgeCheck size={15} />}</span><h3>{title}</h3></div>
    <div className="data-insight-block"><small>Finding</small><p>{finding}</p></div>
    <div className="data-insight-block"><small>Numbers behind it</small><p>{evidence}</p></div>
    <div className="data-insight-action"><strong>Suggested action</strong><p>{action}</p></div>
  </article>;
}

function salesInsights(metrics: DashboardMetrics) {
  if (!metrics.salesSheetCount) return {
    finding: 'Sales results are not available because no Orders & sales sheet was included.',
    evidence: 'No sales rows were imported.',
    action: 'Add a sales sheet with a sale date and sale amount to calculate sales totals and monthly results.',
    unavailable: true,
  };
  if (!metrics.salesHasAmountColumn) return {
    finding: 'Sales totals are not available until a sale amount column is mapped.',
    evidence: `${metrics.salesRowCount.toLocaleString()} sales rows were found; none has a mapped Sale amount field.`,
    action: 'Return to the data check and map the column that contains each sale total.',
    unavailable: true,
  };
  if (metrics.salesRowCount === 0) return {
    finding: 'The sales sheet has no data rows yet.',
    evidence: 'The checked sheet contains headers but no sales records to total.',
    action: 'Add order rows with sale dates and amounts, then run the data check again.',
    unavailable: true,
  };
  if (metrics.validSalesAmountRows === 0) return {
    finding: 'No usable sale amount values were found in the mapped rows.',
    evidence: `${metrics.salesRowCount.toLocaleString()} sales rows were checked and 0 had a valid numeric sale amount.`,
    action: 'Review the amount cells marked missing or invalid, then recheck the source file.',
    unavailable: true,
  };

  const largestMonth = [...metrics.monthlySales].sort((left, right) => right.total - left.total)[0];
  const coverage = `${metrics.validSalesAmountRows.toLocaleString()} of ${metrics.salesRowCount.toLocaleString()} sales rows have a valid amount`;
  return {
    finding: `Recorded sales total ${showNumber(metrics.salesTotal)} across the imported sales rows.`,
    evidence: `${coverage}.${largestMonth ? ` ${largestMonth.label} contributed ${showNumber(largestMonth.total)} across ${largestMonth.rows} dated rows.` : ' No rows had both a valid date and amount for the monthly chart.'}`,
    action: largestMonth && metrics.monthlySales.length > 1
      ? 'Compare orders from the highest recorded month with other months before changing stock or staffing plans.'
      : largestMonth
        ? 'Import another period before comparing trends, and verify the source orders in the recorded month.'
        : 'Correct or map the sale date column to make month-by-month review possible.',
    unavailable: false,
  };
}

function inventoryInsights(metrics: DashboardMetrics) {
  if (!metrics.inventorySheetCount) return {
    finding: 'Inventory results are not available because no Inventory sheet was included.',
    evidence: 'No inventory rows were imported.',
    action: 'Add product name, stock quantity, and reorder threshold columns to calculate stock risk.',
    unavailable: true,
  };
  if (metrics.inventoryRowCount === 0) return {
    finding: 'The inventory sheet has no product rows yet.',
    evidence: 'No stock counts can be compared with reorder thresholds.',
    action: 'Add product names, stock quantities, and reorder thresholds before reviewing stock risk.',
    unavailable: true,
  };
  if (!metrics.hasThresholdColumn) return {
    finding: 'Low-stock status cannot be calculated without a reorder threshold.',
    evidence: `${metrics.inventoryRowCount.toLocaleString()} inventory rows were found, but no threshold column is mapped.`,
    action: 'Map a minimum stock or reorder level column during the data check.',
    unavailable: true,
  };
  if (!metrics.comparableStockRows) return {
    finding: 'No inventory rows have both a usable stock quantity and reorder threshold.',
    evidence: `${metrics.inventoryRowCount.toLocaleString()} inventory rows were checked; 0 could be compared.`,
    action: 'Review missing or invalid stock and threshold values in the data check before planning a reorder.',
    unavailable: true,
  };
  const names = metrics.lowStockRows.slice(0, 3).map((row) => `${row.name || 'Unnamed item'} (${showNumber(row.stock)} vs ${showNumber(row.threshold)})`).join('; ');
  return {
    finding: metrics.lowStockRows.length
      ? `${metrics.lowStockRows.length} of ${metrics.comparableStockRows} comparable inventory rows are at or below their reorder threshold.`
      : `None of the ${metrics.comparableStockRows} comparable inventory rows are at or below their reorder threshold.`,
    evidence: `${metrics.lowStockRows.length ? names : `${metrics.comparableStockRows.toLocaleString()} rows had both stock and reorder values; 0 were at or below the threshold.`}${metrics.missingThresholdRows ? ` ${metrics.missingThresholdRows} additional rows could not be compared because stock or threshold values are missing or invalid.` : ''}`,
    action: metrics.lowStockRows.length
      ? 'Confirm the current counts and supplier lead time, then decide whether to reorder the listed items.'
      : 'Keep checking stock against the mapped reorder thresholds as new inventory data arrives.',
    unavailable: false,
  };
}

function customerInsights(metrics: DashboardMetrics) {
  if (!metrics.customerSheetCount) return {
    finding: 'Customer balance results are not available because no Customers sheet was included.',
    evidence: 'No customer rows were imported.',
    action: 'Add customer names and outstanding balances to review receivables.',
    unavailable: true,
  };
  if (metrics.customerRows.length === 0) return {
    finding: 'The customer sheet has no data rows yet.',
    evidence: 'No customer balances were available to total.',
    action: 'Add customer rows with current outstanding balances before reviewing receivables.',
    unavailable: true,
  };
  if (!metrics.hasCustomerBalanceColumn) return {
    finding: 'Customer balances are not available until an outstanding balance column is mapped.',
    evidence: `${metrics.customerCount.toLocaleString()} named customer rows were found, but no balance column is mapped.`,
    action: 'Map the column containing each customer’s current outstanding balance.',
    unavailable: true,
  };
  if (!metrics.validCustomerBalanceRows) return {
    finding: 'No valid customer balance values were found in the mapped rows.',
    evidence: `${metrics.customerRows.length.toLocaleString()} customer rows were checked; 0 had a usable numeric balance.`,
    action: 'Review the balance cells flagged as missing or invalid before using a total.',
    unavailable: true,
  };
  const topCustomer = [...metrics.customerRows]
    .filter((customer) => customer.balance !== null)
    .sort((left, right) => right.balance! - left.balance!)[0];
  return {
    finding: `Mapped customer balances total ${showNumber(metrics.customerBalanceTotal)} across ${metrics.validCustomerBalanceRows} rows with valid balances.`,
    evidence: `${topCustomer ? `${topCustomer.name || 'Unnamed customer'} has the highest mapped balance at ${showNumber(topCustomer.balance)}.` : 'No valid balance values were found in the mapped customer rows.'}${metrics.customerRows.length > metrics.validCustomerBalanceRows ? ` ${metrics.customerRows.length - metrics.validCustomerBalanceRows} rows were missing a valid balance.` : ''}`,
    action: 'Reconcile the balances with your payment records before sending payment reminders.',
    unavailable: false,
  };
}

function SalesChart({ metrics }: { metrics: DashboardMetrics }) {
  if (!metrics.salesSheetCount) return <div className="data-chart-empty">Add an Orders & sales sheet to see sales by month.</div>;
  if (!metrics.salesHasAmountColumn || !metrics.salesHasDateColumn) {
    const needed = [!metrics.salesHasDateColumn && 'Sale date', !metrics.salesHasAmountColumn && 'Sale amount'].filter(Boolean).join(' and ');
    return <div className="data-chart-empty">Map {needed} in the sales sheet to calculate monthly sales.</div>;
  }
  if (!metrics.monthlySales.length) return <div className="data-chart-empty">No rows have both a valid sale date and amount. Review the flagged source rows to build this chart.</div>;

  const largest = Math.max(...metrics.monthlySales.map((month) => month.total), 0);
  return <div className="data-chart" role="img" aria-label={`Sales by month. ${metrics.monthlySales.map((month) => `${month.label}: ${showNumber(month.total)}`).join('; ')}`}>
    <div className="data-chart-guides"><span>{showNumber(largest)}</span><span>{showNumber(largest / 2)}</span><span>0</span></div>
    <div className="data-chart-bars">
      {metrics.monthlySales.map((month) => {
        const height = largest > 0 ? Math.max(5, month.total / largest * 100) : 5;
        return <div className="data-chart-month" key={month.monthKey}>
          <strong title={showNumber(month.total)}>{showNumber(month.total)}</strong>
          <div className="data-chart-track"><span style={{ height: `${height}%` }} /></div>
          <small>{month.label}</small>
        </div>;
      })}
    </div>
  </div>;
}

function StandardImportedDashboard({ sheets, onReviewData }: ImportedDashboardProps) {
  const metrics = useMemo(() => deriveDashboardMetrics(sheets), [sheets]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const statuses = useMemo(() => Array.from(new Set(metrics.salesRows.map((row) => row.status).filter(Boolean))).sort(), [metrics.salesRows]);
  const visibleSalesRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return [...metrics.salesRows]
      .sort((left, right) => (right.date?.valueOf() ?? 0) - (left.date?.valueOf() ?? 0))
      .filter((row) => statusFilter === 'all' || row.status === statusFilter)
      .filter((row) => !normalizedSearch || [row.invoice, row.customer, row.product, row.status, row.source]
        .some((value) => value.toLowerCase().includes(normalizedSearch)));
  }, [metrics.salesRows, search, statusFilter]);
  const salesFinding = salesInsights(metrics);
  const inventoryFinding = inventoryInsights(metrics);
  const customerFinding = customerInsights(metrics);

  return <div className="data-dashboard">
    <header className="data-dashboard-header">
      <div className="data-brand"><span><FileSearch size={20} /></span><strong>iLikeData</strong></div>
      <div className="data-dashboard-source"><ShieldCheck size={15} /><span>{metrics.sheetCount} sheets · {metrics.sourceRows.toLocaleString()} source rows</span></div>
      <button className="data-outline-button" onClick={onReviewData}><ArrowLeft size={15} />Review data check</button>
    </header>

    <main className="data-dashboard-main">
      <div className="data-dashboard-heading">
        <div><p className="data-eyebrow">Calculated from your uploaded rows</p><h1>Dashboard</h1><p>Business results from the sheets you checked. Values follow the units and currency in your source files.</p></div>
        <div className="data-session-badge"><ShieldCheck size={16} />Private browser session</div>
      </div>

      {metrics.findingCount > 0 && <div className="data-quality-banner" role="status">
        <CircleAlert size={17} /><span><strong>{metrics.findingCount.toLocaleString()} data-quality findings</strong> remain in the checked sheets. Dashboard totals use values that can be parsed; review flagged rows before acting.</span>
        <button onClick={onReviewData}>Review findings</button>
      </div>}

      <section className="data-metrics-grid" aria-label="Business metrics">
        <MetricCard label="Recorded sales" value={metrics.validSalesAmountRows ? showNumber(metrics.salesTotal) : 'Needs data'} detail={!metrics.salesSheetCount ? 'Add an Orders & sales sheet' : !metrics.salesHasAmountColumn ? 'Need a mapped Sale amount column' : metrics.salesRowCount ? `${metrics.validSalesAmountRows} of ${metrics.salesRowCount} rows have a valid sale amount` : 'No sales rows to total'} icon={TrendingUp} tone="violet" />
        <MetricCard label="Sales rows" value={metrics.salesSheetCount ? metrics.salesRowCount.toLocaleString() : 'Needs data'} detail={metrics.salesSheetCount ? 'Source rows in Orders & sales sheets' : 'Add an Orders & sales sheet'} icon={ClipboardList} tone="green" />
        <MetricCard label="Low stock items" value={!metrics.inventorySheetCount || !metrics.inventoryRowCount || !metrics.hasThresholdColumn ? 'Needs data' : metrics.lowStockRows.length.toLocaleString()} detail={!metrics.inventorySheetCount ? 'Add an Inventory sheet' : !metrics.inventoryRowCount ? 'No inventory rows to compare' : !metrics.hasThresholdColumn ? 'Need a reorder threshold column' : `${metrics.comparableStockRows} rows compared with mapped thresholds`} icon={Boxes} tone="amber" />
        <MetricCard label="Customer balances" value={metrics.validCustomerBalanceRows ? showNumber(metrics.customerBalanceTotal) : 'Needs data'} detail={!metrics.customerSheetCount ? 'Add a Customers sheet' : !metrics.customerRows.length ? 'No customer rows to total' : !metrics.hasCustomerBalanceColumn ? 'Need an Outstanding balance column' : `${metrics.validCustomerBalanceRows} rows have a valid mapped balance`} icon={WalletCards} tone="blue" />
      </section>

      <section className="data-dashboard-grid">
        <article className="data-panel data-chart-panel">
          <div className="data-panel-heading"><div><span>Sales activity</span><h2>Sales by month</h2><p>Latest 12 recorded months with valid mapped dates and amounts.</p></div><TrendingUp size={18} /></div>
          <SalesChart metrics={metrics} />
        </article>
        <article className="data-panel data-insights-panel">
          <div className="data-panel-heading"><div><span>Evidence from your data</span><h2>Conclusions & actions</h2></div><BadgeCheck size={18} /></div>
          <div className="data-insight-list">
            <InsightCard title="Sales" {...salesFinding} />
            <InsightCard title="Inventory" {...inventoryFinding} />
            <InsightCard title="Customer balances" {...customerFinding} />
          </div>
        </article>
      </section>

      <section className="data-panel data-table-panel">
        <div className="data-table-heading"><div><span>Orders & sales</span><h2>Imported sales rows</h2><p>Rows are shown as imported, including values flagged during the data check.</p></div><span className="data-table-count">{visibleSalesRows.length} of {metrics.salesRowCount} rows</span></div>
        <div className="data-table-controls">
          <label className="data-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search invoice, customer, product" aria-label="Search sales rows" /></label>
          <label className="data-status-filter"><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter sales by status"><option value="all">All statuses</option>{statuses.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
        </div>
        {visibleSalesRows.length ? <div className="data-table-scroll"><table className="data-sales-table">
          <thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Product</th><th>Qty</th><th>Sale amount</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>{visibleSalesRows.map((row) => <tr key={row.id}>
            <td>{row.dateText || '—'}</td><td>{row.invoice || '—'}</td><td>{row.customer || '—'}</td><td>{row.product || '—'}</td><td>{row.quantityText || '—'}</td><td>{row.amountText || '—'}</td><td>{row.paidText || '—'}</td><td>{row.status || '—'}</td>
          </tr>)}</tbody>
        </table></div> : <div className="data-table-empty"><UsersRound size={19} /><strong>No sales rows match this view</strong><span>{metrics.salesRowCount ? 'Try another search or status filter.' : 'Add an Orders & sales sheet with Sale date and Sale amount columns.'}</span></div>}
        <p className="data-table-source"><FileSearch size={13} />The table keeps the source values. Invalid dates and numbers remain visible for review.</p>
      </section>
    </main>
  </div>;
}

export default function ImportedDashboard(props: ImportedDashboardProps) {
  if (props.sheets.some((sheet) => sheet.type === 'realEstate')) {
    return <RealEstateDashboard sheets={props.sheets} onReviewData={props.onReviewData} />;
  }
  return <StandardImportedDashboard {...props} />;
}
