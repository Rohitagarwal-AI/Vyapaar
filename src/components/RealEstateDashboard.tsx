import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CircleAlert,
  FileSearch,
  Home,
  MapPin,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { ImportSheet } from '../lib/dataImport';
import { deriveRealEstateMetrics, type RealEstateGroup, type RealEstateMetrics } from '../lib/realEstateMetrics';

interface RealEstateDashboardProps {
  sheets: ImportSheet[];
  onReviewData: () => void;
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
const showNumber = (value: number | null) => value === null ? 'Needs data' : numberFormat.format(value);
const showPercent = (value: number) => percentFormat.format(value);
const hasValue = (value: number | null): value is number => value !== null && Number.isFinite(value);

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
  icon: typeof Home;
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

function HorizontalBarList({
  groups,
  mode,
}: {
  groups: RealEstateGroup[];
  mode: 'count' | 'price';
}) {
  if (!groups.length) return <div className="data-chart-empty">Map the columns needed for this comparison, then review the source rows.</div>;
  const largest = mode === 'count'
    ? Math.max(...groups.map((group) => group.count), 0)
    : Math.max(...groups.map((group) => group.medianListPrice ?? 0), 0);
  return <div className="estate-bar-list">
    {groups.map((group) => {
      const value = mode === 'count' ? group.count : group.medianListPrice ?? 0;
      const width = largest ? Math.max(5, value / largest * 100) : 0;
      return <div className="estate-bar-row" key={group.label}>
        <div className="estate-bar-label"><strong>{group.label}</strong><span>{mode === 'count' ? `${group.count.toLocaleString()} listings` : `${group.count.toLocaleString()} listings · median ${showNumber(group.medianListPrice)}`}</span></div>
        <div className="estate-bar-track" aria-hidden="true"><span style={{ width: `${width}%` }} /></div>
        <b>{showNumber(mode === 'count' ? group.count : group.medianListPrice)}</b>
      </div>;
    })}
  </div>;
}

function statusInsight(metrics: RealEstateMetrics) {
  if (!metrics.hasStatus) return {
    finding: 'Listing status patterns are unavailable because no Listing status column is mapped.',
    evidence: `${metrics.rowCount.toLocaleString()} source rows were found.`,
    action: 'Map a status column such as Active, Pending, or Sold to compare the current listing mix.',
    unavailable: true,
  };
  if (!metrics.statusCounts.length) return {
    finding: 'The mapped status column has no non-empty values.',
    evidence: `${metrics.rowCount.toLocaleString()} rows were checked; 0 have a status value.`,
    action: 'Review the status column and map the source field that contains each listing status.',
    unavailable: true,
  };
  const detail = metrics.statusCounts.map((status) => `${status.label}: ${status.count.toLocaleString()} (${showPercent(metrics.rowCount ? status.count / metrics.rowCount : 0)})`).join('; ');
  const largest = metrics.statusCounts[0];
  return {
    finding: `${largest.label} is the most common status, with ${largest.count.toLocaleString()} of ${metrics.rowCount.toLocaleString()} records.`,
    evidence: detail,
    action: 'Review Active and Pending records as a snapshot. Status counts do not show how quickly listings sell because this file has no listing dates.',
    unavailable: false,
  };
}

function typeInsight(metrics: RealEstateMetrics) {
  if (!metrics.hasPropertyType || !metrics.propertyTypes.length) return {
    finding: 'Property-type comparisons are unavailable until Property type is mapped.',
    evidence: `${metrics.rowCount.toLocaleString()} real estate rows were imported.`,
    action: 'Map the source property category column, then compare counts and median list prices by type.',
    unavailable: true,
  };
  const largest = metrics.propertyTypes[0];
  const medianText = hasValue(largest.medianListPrice) ? ` Its median list price is ${showNumber(largest.medianListPrice)}.` : '';
  const overall = hasValue(metrics.medianListPrice) ? ` The dataset median is ${showNumber(metrics.medianListPrice)}.` : '';
  return {
    finding: `${largest.label} is the largest represented property type: ${largest.count.toLocaleString()} of ${metrics.rowCount.toLocaleString()} rows (${showPercent(metrics.rowCount ? largest.count / metrics.rowCount : 0)}).${medianText}`,
    evidence: `${largest.validPriceCount.toLocaleString()} ${largest.label.toLowerCase()} rows have a valid list price.${overall}`,
    action: 'Compare the same property type within each city or state before changing asking-price guidance.',
    unavailable: false,
  };
}

function salePriceInsight(metrics: RealEstateMetrics) {
  const needed = [!metrics.hasStatus && 'Listing status', !metrics.hasListPrice && 'List price', !metrics.hasSalePrice && 'Sale price'].filter(Boolean).join(', ');
  if (needed) return {
    finding: `Sale-to-list comparisons need mapped ${needed} columns.`,
    evidence: `${metrics.soldCount.toLocaleString()} rows currently match a sold status; usable sale-to-list pairs cannot be calculated from all required fields.`,
    action: 'Map the missing fields in Data check. Sale-to-list results use sold records with positive list and sale prices only.',
    unavailable: true,
  };
  if (!metrics.soldSalePriceRows || !hasValue(metrics.medianSaleToListRatio)) return {
    finding: 'No sold records have both a valid list price and sale price.',
    evidence: `${metrics.soldCount.toLocaleString()} rows are marked Sold; 0 have a usable pair of prices.`,
    action: 'Review sold records with missing or invalid prices before comparing negotiated sale amounts.',
    unavailable: true,
  };
  return {
    finding: `The median sale-to-list ratio is ${showPercent(metrics.medianSaleToListRatio)} across ${metrics.soldSalePriceRows.toLocaleString()} sold listings.`,
    evidence: `${metrics.soldAtOrAboveList.toLocaleString()} sold at or above list price; ${metrics.soldBelowList.toLocaleString()} sold below list price.`,
    action: 'Compare below-list outcomes by location and property type. The workbook has no dates, so it cannot show whether negotiation patterns changed over time.',
    unavailable: false,
  };
}

function areaPriceInsight(metrics: RealEstateMetrics) {
  if (!metrics.hasArea || !metrics.hasListPrice) return {
    finding: 'The relationship between area and list price is unavailable because a property area or list price column is missing.',
    evidence: `${metrics.correlationRowCount.toLocaleString()} rows have both usable fields.`,
    action: 'Map property area and list price to compare the values recorded in this file.',
    unavailable: true,
  };
  if (!hasValue(metrics.areaPriceCorrelation)) return {
    finding: 'There are not enough varied area and list-price pairs to calculate a relationship.',
    evidence: `${metrics.correlationRowCount.toLocaleString()} rows have usable values.`,
    action: 'Add more complete listings with varied area and list price values, then run the analysis again.',
    unavailable: true,
  };
  const relationship = metrics.areaPriceCorrelation > 0.15 ? 'positively' : metrics.areaPriceCorrelation < -0.15 ? 'negatively' : 'weakly';
  return {
    finding: `Recorded area and list price are ${relationship} associated in these rows (correlation ${metrics.areaPriceCorrelation.toFixed(2)}).`,
    evidence: `${metrics.correlationRowCount.toLocaleString()} listings have both a positive list price and positive recorded area. This is an association in this dataset, not evidence of cause.`,
    action: 'Use nearby listings with similar property type and location when comparing price per area.',
    unavailable: false,
  };
}

function locationInsight(metrics: RealEstateMetrics) {
  if (!metrics.hasLocation) return {
    finding: 'Location comparisons are unavailable because no City, State, or Location column is mapped.',
    evidence: `${metrics.rowCount.toLocaleString()} real estate rows were imported.`,
    action: 'Map a city, region, or location column to compare prices across markets.',
    unavailable: true,
  };
  if (!metrics.topLocationsByMedianPrice.length || !metrics.lowestLocationByMedianPrice) return {
    finding: 'There are not enough priced listings per location to compare market medians.',
    evidence: 'Location comparisons include groups with at least 5 listings and valid list prices.',
    action: 'Add more listings per location or review the current records without ranking small groups.',
    unavailable: true,
  };
  const highest = metrics.topLocationsByMedianPrice[0];
  const lowest = metrics.lowestLocationByMedianPrice;
  const eligibleCount = metrics.locations.filter((location) => location.count >= 5 && hasValue(location.medianListPrice)).length;
  return {
    finding: `Among ${eligibleCount} locations with at least 5 listings, ${highest.label} has the highest median list price (${showNumber(highest.medianListPrice)}; ${highest.count} listings).`,
    evidence: `${lowest.label} has the lowest median list price (${showNumber(lowest.medianListPrice)}; ${lowest.count} listings).`,
    action: 'Compare like-for-like properties within each location before treating these market medians as pricing guidance.',
    unavailable: false,
  };
}

function EstateFilterControls({
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  propertyTypeFilter,
  setPropertyTypeFilter,
  locationFilter,
  setLocationFilter,
  minimumPrice,
  setMinimumPrice,
  maximumPrice,
  setMaximumPrice,
  bedroomFilter,
  setBedroomFilter,
  sortBy,
  setSortBy,
  metrics,
  clearFilters,
}: {
  search: string;
  setSearch: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  propertyTypeFilter: string;
  setPropertyTypeFilter: (value: string) => void;
  locationFilter: string;
  setLocationFilter: (value: string) => void;
  minimumPrice: string;
  setMinimumPrice: (value: string) => void;
  maximumPrice: string;
  setMaximumPrice: (value: string) => void;
  bedroomFilter: string;
  setBedroomFilter: (value: string) => void;
  sortBy: string;
  setSortBy: (value: string) => void;
  metrics: RealEstateMetrics;
  clearFilters: () => void;
}) {
  const locationOptions = [...new Set(metrics.rows.map((row) => row.location).filter(Boolean))].sort((left, right) => left.localeCompare(right));
  const statuses = metrics.statusCounts.map((status) => status.label);
  const types = metrics.propertyTypes.map((type) => type.label);
  return <div className="estate-filter-controls">
    <label className="data-search estate-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search listing ID, type, city, or state" aria-label="Search real estate listings" /></label>
    <label className="estate-select-filter"><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by listing status" disabled={!metrics.hasStatus}><option value="all">All statuses</option>{statuses.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
    <label className="estate-select-filter"><span>Property type</span><select value={propertyTypeFilter} onChange={(event) => setPropertyTypeFilter(event.target.value)} aria-label="Filter by property type" disabled={!metrics.hasPropertyType}><option value="all">All types</option>{types.map((type) => <option value={type} key={type}>{type}</option>)}</select></label>
    <label className="estate-select-filter"><span>Location</span><select value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} aria-label="Filter by location" disabled={!metrics.hasLocation}><option value="all">All locations</option>{locationOptions.map((location) => <option value={location} key={location}>{location}</option>)}</select></label>
    <label className="estate-number-filter"><span>Min list price</span><input inputMode="decimal" type="number" min="0" value={minimumPrice} onChange={(event) => setMinimumPrice(event.target.value)} placeholder="Any" aria-label="Minimum list price" /></label>
    <label className="estate-number-filter"><span>Max list price</span><input inputMode="decimal" type="number" min="0" value={maximumPrice} onChange={(event) => setMaximumPrice(event.target.value)} placeholder="Any" aria-label="Maximum list price" /></label>
    <label className="estate-select-filter"><span>Bedrooms</span><select value={bedroomFilter} onChange={(event) => setBedroomFilter(event.target.value)} aria-label="Filter by bedrooms" disabled={!metrics.hasBedrooms}><option value="all">Any</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4+">4 or more</option></select></label>
    <label className="estate-select-filter"><span>Sort by</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort listings"><option value="price-desc">Highest list price</option><option value="price-asc">Lowest list price</option><option value="city">City A to Z</option><option value="type">Property type A to Z</option></select></label>
    <button className="data-outline-button estate-clear-button" onClick={clearFilters}>Clear filters</button>
  </div>;
}

export default function RealEstateDashboard({ sheets, onReviewData }: RealEstateDashboardProps) {
  const metrics = useMemo(() => deriveRealEstateMetrics(sheets), [sheets]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [minimumPrice, setMinimumPrice] = useState('');
  const [maximumPrice, setMaximumPrice] = useState('');
  const [bedroomFilter, setBedroomFilter] = useState('all');
  const [sortBy, setSortBy] = useState('price-desc');
  const otherSheetTypes = sheets.filter((sheet) => sheet.type !== 'realEstate' && sheet.type !== 'ignored' && sheet.type !== 'unclassified');

  const visibleRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const minimum = minimumPrice.trim() ? Number(minimumPrice) : null;
    const maximum = maximumPrice.trim() ? Number(maximumPrice) : null;
    return [...metrics.rows]
      .filter((row) => statusFilter === 'all' || row.status === statusFilter)
      .filter((row) => propertyTypeFilter === 'all' || row.propertyType === propertyTypeFilter)
      .filter((row) => locationFilter === 'all' || row.location === locationFilter)
      .filter((row) => !normalizedSearch || [row.listingId, row.propertyType, row.city, row.state, row.location, row.status]
        .some((value) => value.toLowerCase().includes(normalizedSearch)))
      .filter((row) => minimum === null || (row.listPrice !== null && row.listPrice >= minimum))
      .filter((row) => maximum === null || (row.listPrice !== null && row.listPrice <= maximum))
      .filter((row) => bedroomFilter === 'all' || (row.bedrooms !== null && (bedroomFilter === '4+' ? row.bedrooms >= 4 : row.bedrooms === Number(bedroomFilter))))
      .sort((left, right) => {
        if (sortBy === 'price-asc') return (left.listPrice ?? Number.POSITIVE_INFINITY) - (right.listPrice ?? Number.POSITIVE_INFINITY);
        if (sortBy === 'city') return left.location.localeCompare(right.location) || left.listingId.localeCompare(right.listingId);
        if (sortBy === 'type') return left.propertyType.localeCompare(right.propertyType) || left.location.localeCompare(right.location);
        return (right.listPrice ?? Number.NEGATIVE_INFINITY) - (left.listPrice ?? Number.NEGATIVE_INFINITY);
      });
  }, [metrics.rows, search, statusFilter, propertyTypeFilter, locationFilter, minimumPrice, maximumPrice, bedroomFilter, sortBy]);

  const insights = [statusInsight(metrics), typeInsight(metrics), salePriceInsight(metrics), areaPriceInsight(metrics), locationInsight(metrics)];
  const priceUnit = metrics.areaUnit ? `per ${metrics.areaUnit}` : 'per recorded area unit';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPropertyTypeFilter('all');
    setLocationFilter('all');
    setMinimumPrice('');
    setMaximumPrice('');
    setBedroomFilter('all');
    setSortBy('price-desc');
  };

  return <div className="data-dashboard estate-dashboard">
    <header className="data-dashboard-header">
      <div className="data-brand"><span><Building2 size={20} /></span><strong>iLikeData</strong></div>
      <div className="data-dashboard-source"><ShieldCheck size={15} /><span>{metrics.sheetCount} real estate sheets · {metrics.rowCount.toLocaleString()} source listings</span></div>
      <button className="data-outline-button" onClick={onReviewData}><ArrowLeft size={15} />Review data check</button>
    </header>

    <main className="data-dashboard-main">
      <div className="data-dashboard-heading">
        <div><p className="data-eyebrow">Calculated from your uploaded real estate rows</p><h1>Real estate dashboard</h1><p>Prices are shown in the units provided by the workbook. Market patterns describe these listings only.</p></div>
        <div className="data-session-badge"><ShieldCheck size={16} />Private browser session</div>
      </div>

      {otherSheetTypes.length > 0 && <div className="estate-scope-note"><CircleAlert size={16} /><span>This view summarizes real estate sheets. {otherSheetTypes.length} other imported sheet{otherSheetTypes.length === 1 ? ' is' : 's are'} not included in this domain dashboard.</span></div>}
      {metrics.findingCount > 0 && <div className="data-quality-banner" role="status"><CircleAlert size={17} /><span><strong>{metrics.findingCount.toLocaleString()} data-quality findings</strong> remain. Metrics use values that can be parsed; review flagged source rows before acting.</span><button onClick={onReviewData}>Review findings</button></div>}

      <section className="data-metrics-grid" aria-label="Real estate metrics">
        <MetricCard label="Total listings" value={metrics.rowCount.toLocaleString()} detail={`${metrics.validListPriceRows.toLocaleString()} have a valid list price`} icon={Home} tone="violet" />
        <MetricCard label="Median list price" value={metrics.hasListPrice ? showNumber(metrics.medianListPrice) : 'Needs data'} detail={metrics.hasListPrice ? 'Source price units · median reduces outlier influence' : 'Map a List or asking price column'} icon={TrendingUp} tone="green" />
        <MetricCard label="Sold listings" value={metrics.hasStatus ? metrics.soldCount.toLocaleString() : 'Needs data'} detail={metrics.hasStatus ? `${showPercent(metrics.rowCount ? metrics.soldCount / metrics.rowCount : 0)} of rows are marked sold` : 'Map Listing status to count sold records'} icon={BadgeCheck} tone="amber" />
        <MetricCard label={`Median list price ${priceUnit}`} value={metrics.hasArea && metrics.hasListPrice ? showNumber(metrics.medianPricePerArea) : 'Needs data'} detail={metrics.hasArea ? `${metrics.validAreaPriceRows.toLocaleString()} listings have a usable price and area` : 'Map property area or square footage'} icon={MapPin} tone="blue" />
      </section>

      <div className="estate-status-summary">
        <div><span>Listing status mix</span><strong>Snapshot from the source rows</strong></div>
        {metrics.statusCounts.length ? metrics.statusCounts.map((status) => <div className="estate-status-item" key={status.label}><span>{status.label}</span><strong>{status.count.toLocaleString()}</strong><small>{showPercent(metrics.rowCount ? status.count / metrics.rowCount : 0)} of rows</small></div>) : <p>Map a Listing status column to see the status mix.</p>}
      </div>

      <section className="estate-chart-grid">
        <article className="data-panel estate-chart-panel">
          <div className="data-panel-heading"><div><span>Inventory mix</span><h2>Listings by property type</h2><p>Counts are based on the imported rows.</p></div><Home size={18} /></div>
          {metrics.hasPropertyType ? <HorizontalBarList groups={metrics.propertyTypes} mode="count" /> : <div className="data-chart-empty">Map Property type to compare the listing mix.</div>}
        </article>
        <article className="data-panel estate-chart-panel">
          <div className="data-panel-heading"><div><span>Location pricing</span><h2>Median list price by location</h2><p>Highest 8 locations, each with at least 5 listings.</p></div><MapPin size={18} /></div>
          {metrics.hasLocation ? <HorizontalBarList groups={metrics.topLocationsByMedianPrice} mode="price" /> : <div className="data-chart-empty">Map City, State, or Location to compare markets.</div>}
        </article>
      </section>

      {!metrics.hasListedDate && <p className="estate-time-note"><CircleAlert size={14} />This workbook has no listing date column, so time-based price and sales trends are unavailable.</p>}

      <section className="data-panel estate-insights-panel">
        <div className="data-panel-heading"><div><span>Patterns in your data</span><h2>Key insights & actions</h2></div><BadgeCheck size={18} /></div>
        <div className="estate-insight-grid">{insights.map((insight, index) => <InsightCard key={index} title={['Status mix', 'Property types', 'Sale vs list price', 'Area and price', 'Location pricing'][index]} {...insight} />)}</div>
      </section>

      <section className="data-panel data-table-panel estate-table-panel">
        <div className="data-table-heading"><div><span>Imported listings</span><h2>Property records</h2><p>Source values remain unchanged. Filters affect only this view.</p></div><span className="data-table-count">{visibleRows.length.toLocaleString()} of {metrics.rowCount.toLocaleString()} listings</span></div>
        <EstateFilterControls
          search={search} setSearch={setSearch}
          statusFilter={statusFilter} setStatusFilter={setStatusFilter}
          propertyTypeFilter={propertyTypeFilter} setPropertyTypeFilter={setPropertyTypeFilter}
          locationFilter={locationFilter} setLocationFilter={setLocationFilter}
          minimumPrice={minimumPrice} setMinimumPrice={setMinimumPrice}
          maximumPrice={maximumPrice} setMaximumPrice={setMaximumPrice}
          bedroomFilter={bedroomFilter} setBedroomFilter={setBedroomFilter}
          sortBy={sortBy} setSortBy={setSortBy}
          metrics={metrics} clearFilters={clearFilters}
        />
        {visibleRows.length ? <div className="data-table-scroll"><table className="data-sales-table estate-listing-table">
          <thead><tr><th>Listing ID</th><th>Property type</th><th>City</th><th>State / region</th><th>Beds</th><th>Baths</th><th>Area</th><th>Year built</th><th>List price</th><th>Sale price</th><th>Status</th></tr></thead>
          <tbody>{visibleRows.map((row) => <tr key={row.id}>
            <td>{row.listingId || '—'}</td><td>{row.propertyType || '—'}</td><td>{row.city || row.location || '—'}</td><td>{row.state || '—'}</td><td>{row.bedroomsText || '—'}</td><td>{row.bathroomsText || '—'}</td><td>{row.areaText || '—'}</td><td>{row.yearBuiltText || '—'}</td><td>{row.listPriceText || '—'}</td><td>{row.salePriceText || '—'}</td><td>{row.status || '—'}</td>
          </tr>)}</tbody>
        </table></div> : <div className="data-table-empty"><FileSearch size={19} /><strong>No listings match these filters</strong><span>{metrics.rowCount ? 'Change or clear the filters to see more records.' : 'Add property rows with list price and property type columns.'}</span><button className="data-outline-button" onClick={clearFilters}>Clear filters</button></div>}
        <p className="data-table-source"><FileSearch size={13} />Rows remain as imported, including blanks. {metrics.hasListPrice ? `Median list price: ${showNumber(metrics.medianListPrice)} source price units.` : 'Map a List or asking price column to calculate price insights.'}</p>
      </section>
    </main>
  </div>;
}
