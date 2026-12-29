import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ChartNoAxesCombined,
  CircleAlert,
  Database,
  FileSearch,
  FilterX,
  Rows3,
  Search,
  ShieldCheck,
  TableProperties,
} from 'lucide-react';
import type { ImportSheet } from '../lib/dataImport';
import {
  analyzeUniversalData,
  deriveMonthlySeries,
  filterSheetRows,
  formatInsightNumber,
  type UniversalColumnProfile,
  type UniversalSheetAnalysis,
} from '../lib/universalAnalysis';

interface UniversalDashboardProps {
  sheets: ImportSheet[];
  onReviewData: () => void;
}

const compactNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const percent = (value: number) => `${compactNumber.format(value * 100)}%`;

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
  icon: typeof Database;
  tone: 'violet' | 'green' | 'amber' | 'blue';
}) {
  return <article className="data-metric-card">
    <div className={`data-metric-icon ${tone}`}><Icon size={18} /></div>
    <div className="data-metric-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
  </article>;
}

function InsightCard({ insight }: { insight: UniversalSheetAnalysis['insights'][number] }) {
  const attention = insight.tone === 'attention';
  return <article className={`data-insight-card ${attention ? 'is-unavailable' : ''}`}>
    <div className="data-insight-title"><span>{attention ? <CircleAlert size={15} /> : <BadgeCheck size={15} />}</span><h3>{insight.title}</h3></div>
    <div className="data-insight-block"><small>Finding</small><p>{insight.finding}</p></div>
    <div className="data-insight-block"><small>Numbers behind it</small><p>{insight.evidence}</p></div>
    <div className="data-insight-action"><strong>Suggested action</strong><p>{insight.action}</p></div>
  </article>;
}

function CategoryChart({ column }: { column: UniversalColumnProfile | null }) {
  if (!column) return <div className="universal-chart-empty">No grouped column was found in this sheet. Category, type, status, or location fields help compare segments.</div>;
  const biggest = Math.max(...column.topValues.map((item) => item.count), 0);
  return <div className="universal-bar-list">
    {column.topValues.slice(0, 6).map((item) => <div className="universal-bar-row" key={item.value}>
      <div><strong title={item.value}>{item.value}</strong><small>{item.count.toLocaleString()} rows · {percent(item.share)}</small></div>
      <i><span style={{ width: `${biggest ? item.count / biggest * 100 : 0}%` }} /></i>
      <b>{item.count.toLocaleString()}</b>
    </div>)}
    {column.unique > column.topValues.length && <small className="universal-chart-footnote">Showing the {Math.min(6, column.topValues.length)} most common of {column.unique.toLocaleString()} values.</small>}
  </div>;
}

function NumericChart({ column }: { column: UniversalColumnProfile | null }) {
  if (!column || column.minimum === null || column.maximum === null) return <div className="universal-chart-empty">No numeric field with usable values was found in this sheet.</div>;
  const binCount = column.minimum === column.maximum ? 1 : 6;
  const bins = Array.from({ length: binCount }, (_, index) => ({ index, count: 0 }));
  column.numericValues.forEach((value) => {
    const index = column.minimum === column.maximum
      ? 0
      : Math.min(binCount - 1, Math.floor((value - column.minimum!) / (column.maximum! - column.minimum!) * binCount));
    bins[index].count += 1;
  });
  const maxBin = Math.max(...bins.map((bin) => bin.count), 1);
  return <div className="universal-histogram-wrap">
    <div className="universal-histogram" role="img" aria-label={`${column.name} distribution, ${column.numericValues.length} usable values`}>
      {bins.map((bin) => <div className="universal-histogram-bin" key={bin.index}>
        <b>{bin.count.toLocaleString()}</b><span><i style={{ height: `${Math.max(3, bin.count / maxBin * 100)}%` }} /></span>
        <small>{column.minimum === column.maximum ? formatInsightNumber(column.minimum) : formatInsightNumber(column.minimum! + (column.maximum! - column.minimum!) * bin.index / binCount)}</small>
      </div>)}
    </div>
    <div className="universal-stat-strip">
      <span><small>Minimum</small><b>{formatInsightNumber(column.minimum)}</b></span>
      <span><small>Median</small><b>{formatInsightNumber(column.median)}</b></span>
      <span><small>Maximum</small><b>{formatInsightNumber(column.maximum)}</b></span>
    </div>
    <p className="universal-chart-footnote">Distribution of {column.numericValues.length.toLocaleString()} valid values in {column.name}. Units follow the source file.</p>
  </div>;
}

function TimeChart({ profile }: { profile: UniversalSheetAnalysis }) {
  if (!profile.date) return <div className="universal-chart-empty">No date or time column was detected. Add a consistently formatted date field to see change over time.</div>;
  const series = deriveMonthlySeries(profile.sheet, profile.date, profile.measure);
  if (!series.length) return <div className="universal-chart-empty">Dates were detected, but none could be grouped into a usable month.</div>;
  const largest = Math.max(...series.map((item) => item.value), 0);
  return <div className="universal-time-chart">
    <div className="data-chart-bars">
      {series.slice(-12).map((item) => <div className="data-chart-month" key={item.month}>
        <strong title={formatInsightNumber(item.value)}>{formatInsightNumber(item.value)}</strong>
        <div className="data-chart-track"><span style={{ height: `${largest > 0 ? Math.max(4, item.value / largest * 100) : 4}%` }} /></div>
        <small>{item.label}</small>
      </div>)}
    </div>
    <p className="universal-chart-footnote">{profile.measure ? `Monthly average ${profile.measure.name}.` : 'Monthly record count.'} This shows timing, not what caused a change.</p>
  </div>;
}

function SheetTable({ profile }: { profile: UniversalSheetAnalysis }) {
  const [sortIndex, setSortIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const sortedRows = useMemo(() => {
    if (sortIndex === null) return profile.sheet.rows;
    return [...profile.sheet.rows].sort((left, right) => {
      const leftText = String(left[sortIndex] ?? '').trim();
      const rightText = String(right[sortIndex] ?? '').trim();
      const leftNumber = Number(leftText.replace(/[,$₹€£\s]/g, ''));
      const rightNumber = Number(rightText.replace(/[,$₹€£\s]/g, ''));
      const bothNumbers = leftText !== '' && rightText !== '' && Number.isFinite(leftNumber) && Number.isFinite(rightNumber);
      const comparison = bothNumbers ? leftNumber - rightNumber : leftText.localeCompare(rightText, undefined, { numeric: true, sensitivity: 'base' });
      return direction === 'asc' ? comparison : -comparison;
    });
  }, [profile.sheet.rows, sortIndex, direction]);
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const currentRows = sortedRows.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const sort = (index: number) => {
    if (sortIndex === index) setDirection((current) => current === 'asc' ? 'desc' : 'asc');
    else { setSortIndex(index); setDirection('asc'); }
    setPage(0);
  };
  return <div className="universal-table-section">
    <div className="universal-table-heading"><div><strong>Source rows</strong><span>Original cell values are preserved.</span></div><div className="universal-pagination"><span>{profile.rowCount ? `${(safePage * pageSize + 1).toLocaleString()}–${Math.min((safePage + 1) * pageSize, profile.rowCount).toLocaleString()} of ${profile.rowCount.toLocaleString()}` : '0 rows'}</span><button disabled={safePage === 0} onClick={() => setPage(Math.max(0, safePage - 1))}>Previous</button><button disabled={safePage >= pageCount - 1} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}>Next</button></div></div>
    {profile.rowCount ? <div className="data-table-scroll"><table className="data-sales-table universal-table">
      <thead><tr>{profile.sheet.columns.map((name, index) => <th key={`${name}-${index}`}><button onClick={() => sort(index)} title={`Sort by ${name || `Column ${index + 1}`}`}>{name || `Column ${index + 1}`}{sortIndex === index ? (direction === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>)}</tr></thead>
      <tbody>{currentRows.map((row, rowIndex) => <tr key={`${profile.sheet.id}-${safePage * pageSize + rowIndex}`}>{profile.sheet.columns.map((_, columnIndex) => <td key={columnIndex} title={String(row[columnIndex] ?? '')}>{String(row[columnIndex] ?? '') || '—'}</td>)}</tr>)}</tbody>
    </table></div> : <div className="universal-empty-rows"><FileSearch size={18} /><strong>No records match these filters</strong><span>Clear or adjust the filters to see more rows and recalculate the analysis.</span></div>}
  </div>;
}

function SheetSection({ profile, expanded }: { profile: UniversalSheetAnalysis; expanded: boolean }) {
  return <details className="universal-sheet" open={expanded}>
    <summary><span><strong>{profile.sheet.sheetName || profile.sheet.fileName}</strong><small>{profile.sheet.fileName} · {profile.typeLabel}</small></span><b>{profile.rowCount.toLocaleString()} rows · {profile.columnCount.toLocaleString()} columns</b></summary>
    <div className="universal-sheet-body">
      <div className="universal-chart-grid">
        <article className="data-panel universal-chart-panel"><div className="data-panel-heading"><div><span>Numeric pattern</span><h2>{profile.measure?.name ?? 'Numeric distribution'}</h2></div><ChartNoAxesCombined size={17} /></div><NumericChart column={profile.measure} /></article>
        <article className="data-panel universal-chart-panel"><div className="data-panel-heading"><div><span>Category pattern</span><h2>{profile.category?.name ?? 'Category mix'}</h2></div><Database size={17} /></div><CategoryChart column={profile.category} /></article>
        <article className="data-panel universal-chart-panel"><div className="data-panel-heading"><div><span>Time pattern</span><h2>{profile.date?.name ? `By ${profile.date.name}` : 'Records over time'}</h2></div><Rows3 size={17} /></div><TimeChart profile={profile} /></article>
      </div>
      <section className="data-panel universal-insights-panel"><div className="data-panel-heading"><div><span>Calculated from this sheet</span><h2>Findings, strategy & next steps</h2><p>Recommendations summarize patterns in the uploaded rows. They do not prove cause or predict guaranteed outcomes.</p></div><BadgeCheck size={17} /></div>
        <div className="universal-insight-grid">{profile.insights.map((insight) => <InsightCard key={`${profile.sheet.id}-${insight.title}`} insight={insight} />)}</div>
      </section>
      <section className="data-panel universal-records-panel"><div className="data-panel-heading"><div><span>Explore</span><h2>Filter and sort records</h2><p>Use the shared filters above; all results on this dashboard update with them.</p></div><TableProperties size={17} /></div><SheetTable profile={profile} /></section>
    </div>
  </details>;
}

export default function UniversalDashboard({ sheets, onReviewData }: UniversalDashboardProps) {
  const base = useMemo(() => analyzeUniversalData(sheets), [sheets]);
  const [selectedSheetId, setSelectedSheetId] = useState('all');
  const [search, setSearch] = useState('');
  const [categoryIndex, setCategoryIndex] = useState<number | null>(null);
  const [categoryValue, setCategoryValue] = useState('');
  const [measureIndex, setMeasureIndex] = useState<number | null>(null);
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');

  const selectedProfile = base.sheets.find((profile) => profile.sheet.id === selectedSheetId) ?? null;
  const filterProfile = selectedProfile ?? (base.sheets.length === 1 ? base.sheets[0] : null);
  const filteredSheets = useMemo(() => {
    const sourceScope = selectedProfile ? [selectedProfile] : base.sheets;
    return sourceScope.map((profile) => filterSheetRows(profile.sheet, {
      search,
      categoryIndex: filterProfile ? categoryIndex : null,
      categoryValue: filterProfile ? categoryValue : '',
      measureIndex: filterProfile ? measureIndex : null,
      minimum: filterProfile ? minimum : '',
      maximum: filterProfile ? maximum : '',
    }));
  }, [base.sheets, selectedProfile, filterProfile, search, categoryIndex, categoryValue, measureIndex, minimum, maximum]);
  const current = useMemo(() => analyzeUniversalData(filteredSheets), [filteredSheets]);
  const hasFilters = Boolean(search || categoryValue || minimum || maximum);

  const clearFilters = () => {
    setSearch('');
    setCategoryIndex(null);
    setCategoryValue('');
    setMeasureIndex(null);
    setMinimum('');
    setMaximum('');
  };
  const changeSheet = (sheetId: string) => {
    setSelectedSheetId(sheetId);
    clearFilters();
  };

  return <div className="data-dashboard universal-dashboard">
    <header className="data-dashboard-header">
      <div className="data-brand"><span><Database size={20} /></span><strong>iLikeData</strong></div>
      <div className="data-dashboard-source"><ShieldCheck size={15} /><span>{current.sheets.length.toLocaleString()} sheets · {current.rowCount.toLocaleString()} records in view</span></div>
      <button className="data-outline-button" onClick={onReviewData}><ArrowLeft size={15} />Review data check</button>
    </header>
    <main className="data-dashboard-main">
      <div className="data-dashboard-heading">
        <div><p className="data-eyebrow">Calculated from your uploaded data</p><h1>Data insights dashboard</h1><p>Explore the patterns, gaps, and comparisons found in your own columns and records.</p></div>
        <div className="data-session-badge"><ShieldCheck size={16} />Processed in this browser session</div>
      </div>
      {sheets.length > 0 && <section className="data-panel universal-filter-panel">
        <div className="data-panel-heading"><div><span>Explore your data</span><h2>Choose a dataset and filter the analysis</h2><p>Filters recalculate the summary, charts, findings, and source rows.</p></div><Search size={17} /></div>
        <div className="universal-filter-grid">
          <label><span>Dataset sheet</span><select value={selectedSheetId} onChange={(event) => changeSheet(event.target.value)}><option value="all">All sheets</option>{base.sheets.map((profile) => <option value={profile.sheet.id} key={profile.sheet.id}>{profile.sheet.sheetName || profile.sheet.fileName}</option>)}</select></label>
          <label className="universal-search"><span>Search values in rows</span><div><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search any column" aria-label="Search values in uploaded rows" /></div></label>
          <label><span>Group by column</span><select disabled={!filterProfile} value={categoryIndex ?? ''} onChange={(event) => { setCategoryIndex(event.target.value === '' ? null : Number(event.target.value)); setCategoryValue(''); }}><option value="">No category filter</option>{filterProfile?.categoryColumns.map((column) => <option value={column.index} key={column.index}>{column.name}</option>)}</select></label>
          <label><span>Group value</span><select disabled={categoryIndex === null} value={categoryValue} onChange={(event) => setCategoryValue(event.target.value)}><option value="">All values</option>{(filterProfile?.categoryColumns.find((column) => column.index === categoryIndex)?.allValues ?? []).map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
          <label><span>Numeric column</span><select disabled={!filterProfile} value={measureIndex ?? ''} onChange={(event) => { setMeasureIndex(event.target.value === '' ? null : Number(event.target.value)); setMinimum(''); setMaximum(''); }}><option value="">No numeric filter</option>{filterProfile?.numericColumns.map((column) => <option value={column.index} key={column.index}>{column.name}</option>)}</select></label>
          <label><span>Minimum</span><input type="number" value={minimum} onChange={(event) => setMinimum(event.target.value)} disabled={measureIndex === null} placeholder="Any" /></label>
          <label><span>Maximum</span><input type="number" value={maximum} onChange={(event) => setMaximum(event.target.value)} disabled={measureIndex === null} placeholder="Any" /></label>
          <button className="data-outline-button universal-clear-button" onClick={clearFilters} disabled={!hasFilters}><FilterX size={14} />Clear filters</button>
        </div>
      </section>}

      <section className="data-metrics-grid" aria-label="Data overview">
        <MetricCard label="Sheets analyzed" value={current.sheets.length.toLocaleString()} detail={selectedProfile ? `Selected: ${selectedProfile.sheet.sheetName || selectedProfile.sheet.fileName}` : 'All uploaded sheets in this view'} icon={Database} tone="violet" />
        <MetricCard label="Records in view" value={current.rowCount.toLocaleString()} detail={hasFilters ? 'After the current filters' : 'Rows included in the current scope'} icon={Rows3} tone="green" />
        <MetricCard label="Fields analyzed" value={current.columnCount.toLocaleString()} detail={`${current.sheets.reduce((sum, profile) => sum + profile.numericColumns.length, 0)} numeric · ${current.sheets.reduce((sum, profile) => sum + profile.categoryColumns.length, 0)} grouped`} icon={ChartNoAxesCombined} tone="amber" />
        <MetricCard label="Filled cells" value={percent(current.completeness)} detail={`${current.filledCells.toLocaleString()} of ${current.totalCells.toLocaleString()} cells have values`} icon={BadgeCheck} tone="blue" />
      </section>

      {current.sheets.length === 0 ? <div className="data-table-empty universal-no-sheets"><FileSearch size={20} /><strong>No uploaded sheets to analyze</strong><span>Return to data check and finish importing one or more sheets.</span><button className="data-outline-button" onClick={onReviewData}>Review data check</button></div> : <>
        {current.duplicateRows > 0 && <div className="data-quality-banner universal-quality-banner"><CircleAlert size={16} /><span><strong>{current.duplicateRows.toLocaleString()} exact repeated rows found.</strong> They remain in the source data and are included in calculations. Review them before acting if they may be accidental copies.</span><button onClick={onReviewData}>Review data check</button></div>}
        <div className="universal-analysis-intro"><div><span>Analysis scope</span><strong>{selectedProfile ? `${selectedProfile.sheet.fileName} · ${selectedProfile.sheet.sheetName}` : 'All uploaded sheets'}</strong></div><span>{current.rowCount.toLocaleString()} of {base.rowCount.toLocaleString()} source records{hasFilters ? ' match the current filters' : ''}. {current.duplicateRows.toLocaleString()} exact duplicate rows in this view.</span></div>
        {current.sheets.length > 1 && <section className="data-panel universal-overview-insights"><div className="data-panel-heading"><div><span>Start here</span><h2>Key findings from your upload</h2><p>One data-backed signal per sheet. Open a sheet below to explore its full patterns and records.</p></div><BadgeCheck size={17} /></div>
          <div className="universal-overview-grid">{current.sheets.map((profile) => {
            const insight = profile.insights.find((item) => item.tone !== 'attention') ?? profile.insights[0];
            return insight ? <article className="universal-overview-card" key={profile.sheet.id}><span>{profile.sheet.sheetName || profile.sheet.fileName} · {profile.typeLabel}</span><h3>{insight.title}</h3><p>{insight.finding}</p><small>{insight.evidence}</small><div><strong>Suggested action</strong><p>{insight.action}</p></div></article> : null;
          })}</div>
        </section>}
        <section className="universal-sheet-list" aria-label="Analysis by uploaded sheet">
          {current.sheets.map((profile) => <SheetSection key={profile.sheet.id} profile={profile} expanded={current.sheets.length === 1 || Boolean(selectedProfile)} />)}
        </section>
        {sheets.some((sheet) => sheet.type === 'unclassified') && <p className="universal-note"><CircleAlert size={14} />Some sheets use general pattern analysis because their column names do not match a preset business template. No records were discarded; update the sheet type and mappings in Data Check for more specific comparisons.</p>}
      </>}
    </main>
  </div>;
}
