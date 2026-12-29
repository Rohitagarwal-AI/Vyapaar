import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleAlert,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  auditSheet,
  createSampleSheets,
  downloadTemplate,
  fieldsForType,
  MAX_FILE_SIZE_BYTES,
  MAX_IMPORT_FILES,
  parseUploadFiles,
  remapSheetColumn,
  remapSheetType,
  SHEET_TYPE_LABELS,
  type ImportSheet,
  type ImportSheetType,
} from '../lib/dataImport';

type ImportStep = 'upload' | 'check' | 'complete';
type ImportableType = Exclude<ImportSheetType, 'unclassified' | 'ignored'>;

const importableTypes: ImportableType[] = ['sales', 'customers', 'inventory', 'payments', 'suppliers', 'delivery', 'staff', 'realEstate'];

const formatBytes = (size: number) => size < 1024 * 1024
  ? `${Math.max(1, Math.round(size / 1024))} KB`
  : `${(size / (1024 * 1024)).toFixed(1)} MB`;

const columnLabel = (value: string, index: number) => value.trim() || `Column ${index + 1}`;

function Stepper({ step }: { step: ImportStep }) {
  const active = step === 'upload' ? 0 : step === 'check' ? 1 : 2;
  return <div className="import-steps" aria-label="Import progress">
    {['Select files', 'Check data', 'Ready'].map((label, index) => <div className={index <= active ? 'active' : ''} key={label}>
      <i>{index < active ? <Check size={13} /> : index + 1}</i><span>{label}</span>
    </div>)}
  </div>;
}

function ImportHeader({ step }: { step: ImportStep }) {
  return <header className="import-header">
    <div className="import-brand" aria-label="iLikeData">
      <span><FileSpreadsheet size={21} /></span>
      <strong>iLikeData</strong>
    </div>
    <span className="import-header-note"><ShieldCheck size={15} /> Your business data stays private</span>
    <Stepper step={step} />
  </header>;
}

function IssueLines({ sheet }: { sheet: ImportSheet }) {
  const audit = auditSheet(sheet);
  const missingValueCount = audit.missingValues.reduce((sum, issue) => sum + issue.count, 0);
  const invalidDateCount = audit.invalidDates.reduce((sum, issue) => sum + issue.count, 0);
  const invalidNumberCount = audit.invalidNumbers.reduce((sum, issue) => sum + issue.count, 0);

  if (sheet.type === 'ignored') return <div className="import-issue-note"><Check size={15} />You chose to skip this sheet. Its original rows remain in the import package.</div>;
  if (sheet.type === 'unclassified') return <div className="import-issue-note"><CircleAlert size={15} />Choose a sheet type to run the matching checks.</div>;
  if (audit.rowCount === 0) return <div className="import-issue-note"><CircleAlert size={15} />No data rows were found below the header.</div>;

  const hasIssues = audit.missingColumns.length + missingValueCount + audit.duplicateRows.length + invalidDateCount + invalidNumberCount > 0;
  return <div className={`import-issue-box ${hasIssues ? 'has-issues' : 'is-clean'}`}>
    <div className="import-issue-heading">
      {hasIssues ? <CircleAlert size={17} /> : <BadgeCheck size={17} />}
      <strong>{hasIssues ? 'Review data quality' : 'No issues found in the checked columns'}</strong>
      <span>{audit.rowCount.toLocaleString()} rows</span>
    </div>
    {audit.missingColumns.length > 0 && <p><b>Required columns not mapped:</b> {audit.missingColumns.join(', ')}.</p>}
    {audit.missingValues.map((issue) => <p key={`missing-${issue.field}`}><b>Missing {issue.field}:</b> {issue.count} {issue.count === 1 ? 'row' : 'rows'}{issue.rows.length ? ` (source rows ${issue.rows.join(', ')}${issue.count > issue.rows.length ? ', …' : ''})` : ''}.</p>)}
    {audit.duplicateRows.length > 0 && <p><b>Possible duplicate rows:</b> {audit.duplicateRows.length} rows; source rows {audit.duplicateRows.slice(0, 5).join(', ')}{audit.duplicateRows.length > 5 ? ', …' : ''}. No rows were removed.</p>}
    {audit.invalidDates.map((issue) => <p key={`date-${issue.field}`}><b>Invalid {issue.field}:</b> {issue.count} {issue.count === 1 ? 'value' : 'values'}; source rows {issue.rows.join(', ')}{issue.count > issue.rows.length ? ', …' : ''}.</p>)}
    {audit.invalidNumbers.map((issue) => <p key={`number-${issue.field}`}><b>Invalid {issue.field}:</b> {issue.count} {issue.count === 1 ? 'value' : 'values'}; source rows {issue.rows.join(', ')}{issue.count > issue.rows.length ? ', …' : ''}.</p>)}
    {hasIssues && <small>Nothing was corrected or deleted. Review the source rows before using this data.</small>}
  </div>;
}

function SheetCard({ sheet, index, onChange }: { sheet: ImportSheet; index: number; onChange: (next: ImportSheet) => void }) {
  const fields = fieldsForType(sheet.type);
  const visibleRows = sheet.rows.slice(0, 5);
  return <section className="import-sheet-card">
    <div className="import-sheet-title">
      <div className="import-sheet-icon"><FileSpreadsheet size={18} /></div>
      <div className="import-sheet-source">
        <strong>{sheet.sheetName || `Sheet ${index + 1}`}</strong>
        <span>{sheet.fileName} · {sheet.rows.length.toLocaleString()} data rows · {sheet.columns.length} columns</span>
      </div>
      <label className="import-type-select">
        <span>Sheet type</span>
        <select value={sheet.type} onChange={(event) => onChange(remapSheetType(sheet, event.target.value as ImportSheetType))}>
          <option value="unclassified">Choose a type</option>
          {importableTypes.map((type) => <option value={type} key={type}>{SHEET_TYPE_LABELS[type]}</option>)}
          <option value="ignored">Skip this sheet</option>
        </select>
        <ChevronDown size={14} />
      </label>
    </div>

    {fields.length > 0 && <div className="import-mapping-area">
      <div className="import-subheading"><div><strong>Column mapping</strong><span>Confirm which source columns hold each field.</span></div><span>{fields.filter((field) => field.required).length} required</span></div>
      <div className="import-mapping-grid">
        {fields.map((field) => <label key={field.key}>
          <span>{field.label}{field.required && <b>Required</b>}</span>
          <select
            value={sheet.mapping[field.key] ?? ''}
            onChange={(event) => onChange(remapSheetColumn(sheet, field.key, event.target.value === '' ? null : Number(event.target.value)))}
          >
            <option value="">Not mapped</option>
            {sheet.columns.map((column, columnIndex) => <option value={columnIndex} key={`${columnIndex}-${column}`}>
              {columnLabel(column, columnIndex)}
            </option>)}
          </select>
        </label>)}
      </div>
    </div>}

    <div className="import-preview-head"><strong>Preview</strong><span>Showing up to 5 rows. Source values are unchanged.</span></div>
    {sheet.columns.length === 0 ? <div className="import-empty-preview">This sheet has no header row or data to preview.</div> : <div className="import-preview-scroll">
      <table className="import-preview-table">
        <thead><tr>{sheet.columns.map((column, columnIndex) => <th key={`${columnIndex}-${column}`}>{columnLabel(column, columnIndex)}</th>)}</tr></thead>
        <tbody>{visibleRows.length === 0 ? <tr><td colSpan={Math.max(sheet.columns.length, 1)}>No data rows found.</td></tr> : visibleRows.map((row, rowIndex) => <tr key={rowIndex}>
          {sheet.columns.map((column, columnIndex) => <td title={row[columnIndex] || ''} key={`${rowIndex}-${columnIndex}`}>{row[columnIndex] || <span className="import-blank-cell">Blank</span>}</td>)}
        </tr>)}</tbody>
      </table>
      {sheet.rows.length > visibleRows.length && <div className="import-preview-more">+ {sheet.rows.length - visibleRows.length} more rows in this sheet</div>}
    </div>}
    <IssueLines sheet={sheet} />
  </section>;
}

export default function ImportWizard({ onOpenDashboard }: { onOpenDashboard: (sheets: ImportSheet[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<ImportStep>('upload');
  const [sheets, setSheets] = useState<ImportSheet[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [templateType, setTemplateType] = useState<ImportableType>('sales');

  const readFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setErrors([]);
    try {
      const result = await parseUploadFiles(files);
      setErrors(result.errors);
      if (result.sheets.length) {
        setSheets(result.sheets);
        setStep('check');
      }
    } catch {
      setErrors(['iLikeData could not process those files. Try a valid CSV or XLSX workbook.']);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    void readFiles(Array.from(event.currentTarget.files ?? []));
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void readFiles(Array.from(event.dataTransfer.files));
  };

  const trySample = () => {
    setErrors([]);
    setSheets(createSampleSheets());
    setStep('check');
  };

  const updateSheet = (index: number, next: ImportSheet) => {
    setSheets((current) => current.map((sheet, sheetIndex) => sheetIndex === index ? next : sheet));
  };

  const reset = () => {
    setErrors([]);
    setSheets([]);
    setStep('upload');
  };

  const activeSheets = sheets.filter((sheet) => sheet.type !== 'ignored');
  const unclassifiedCount = activeSheets.filter((sheet) => sheet.type === 'unclassified').length;
  const totalRows = activeSheets.reduce((sum, sheet) => sum + sheet.rows.length, 0);
  const totalIssues = activeSheets.reduce((sum, sheet) => {
    const audit = auditSheet(sheet);
    return sum + audit.missingColumns.length + audit.missingValues.reduce((count, issue) => count + issue.count, 0)
      + audit.duplicateRows.length + audit.invalidDates.reduce((count, issue) => count + issue.count, 0)
      + audit.invalidNumbers.reduce((count, issue) => count + issue.count, 0);
  }, 0);

  if (step === 'complete') return <div className="import-shell">
    <ImportHeader step={step} />
    <main className="import-main import-complete-main">
      <div className="import-complete-card">
        <div className="import-complete-mark"><BadgeCheck size={28} /></div>
        <p className="import-eyebrow">Data check complete</p>
        <h1>Your files are ready for review</h1>
        <p className="import-complete-copy">iLikeData checked {activeSheets.length} sheets and {totalRows.toLocaleString()} rows. {totalIssues > 0 ? `${totalIssues.toLocaleString()} data quality findings are listed above for review.` : 'No issues were found in the mapped required fields.'}</p>
        <div className="import-complete-stats">
          <span><strong>{activeSheets.length}</strong> included sheets</span>
          <span><strong>{sheets.filter((sheet) => sheet.type === 'ignored').length}</strong> skipped by you</span>
          <span><strong>{totalRows.toLocaleString()}</strong> source rows kept</span>
        </div>
        <div className="import-notice"><ShieldCheck size={16} /><span>This data check is held in this browser session. File contents were not sent to an API.</span></div>
        <button className="import-primary-button import-open-dashboard" onClick={() => onOpenDashboard(activeSheets)}>Open Dashboard<ArrowRight size={16} /></button>
        <div className="import-complete-actions"><button className="import-secondary-button" onClick={() => setStep('check')}><ArrowLeft size={16} />Review sheets and findings</button>
        <button className="import-secondary-button" onClick={reset}><RotateCcw size={16} />Start another data check</button></div>
      </div>
      <div className="import-complete-list">
        {sheets.map((sheet, index) => {
          const audit = auditSheet(sheet);
          const issueCount = audit.missingColumns.length + audit.missingValues.reduce((sum, issue) => sum + issue.count, 0) + audit.duplicateRows.length + audit.invalidDates.reduce((sum, issue) => sum + issue.count, 0) + audit.invalidNumbers.reduce((sum, issue) => sum + issue.count, 0);
          return <div key={sheet.id}><FileText size={17} /><span><strong>{sheet.fileName} / {sheet.sheetName || `Sheet ${index + 1}`}</strong><small>{sheet.type === 'ignored' ? 'Skipped by you' : `${SHEET_TYPE_LABELS[sheet.type]} · ${sheet.rows.length.toLocaleString()} rows`}</small></span><b>{sheet.type === 'ignored' ? 'Skipped' : issueCount ? `${issueCount} findings` : 'Checked'}</b></div>;
        })}
      </div>
    </main>
  </div>;

  return <div className="import-shell">
    <ImportHeader step={step} />
    {step === 'upload' ? <main className="import-main import-upload-main">
      <section className="import-hero">
        <div className="import-eyebrow"><Sparkles size={14} /> Business data, made clearer</div>
        <h1>Bring your business data<br /><em>into one clear view.</em></h1>
        <p>Upload your spreadsheets and iLikeData will organize each sheet, check the data, and show you what needs attention.</p>
      </section>

      <section
        className={`import-dropzone ${dragging ? 'is-dragging' : ''} ${busy ? 'is-busy' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={handleDrop}
      >
        <div className="import-drop-icon">{busy ? <span className="import-spinner" /> : <CloudUpload size={27} />}</div>
        <h2>{busy ? 'Reading your files…' : dragging ? 'Drop your files here' : 'Drop your files here'}</h2>
        <p>{busy ? 'Checking workbook sheets and column names.' : 'CSV or Excel workbooks (.xlsx), with multiple files and sheets supported.'}</p>
        <button className="import-primary-button" onClick={() => inputRef.current?.click()} disabled={busy}>
          <FileSpreadsheet size={17} />Select files
        </button>
        <span className="import-file-limits">Up to {MAX_IMPORT_FILES} files · {formatBytes(MAX_FILE_SIZE_BYTES)} max each</span>
        <input ref={inputRef} className="visually-hidden" type="file" multiple accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleInput} />
      </section>

      {errors.length > 0 && <div className="import-error-list" role="alert"><strong>Some files could not be read</strong>{errors.map((error) => <p key={error}><CircleAlert size={15} />{error}</p>)}</div>}

      <div className="import-options">
        <button className="import-sample-button" onClick={trySample} disabled={busy}><Sparkles size={17} /><span><strong>Try sample data</strong><small>Explore example sheets for sales, inventory, customers, and more</small></span><ArrowRight size={16} /></button>
        <div className="import-template-card">
          <div className="import-template-icon"><Download size={17} /></div>
          <label><strong>Download a template</strong><span>Start with columns iLikeData can recognize.</span></label>
          <div className="import-template-control"><select value={templateType} onChange={(event) => setTemplateType(event.target.value as ImportableType)} aria-label="Template type">{importableTypes.map((type) => <option key={type} value={type}>{SHEET_TYPE_LABELS[type]}</option>)}</select><button onClick={() => downloadTemplate(templateType)}>Download</button></div>
        </div>
      </div>

      <div className="import-private-note"><ShieldCheck size={16} /><span>Files are read in your browser for this check. iLikeData does not send your file contents to an API.</span></div>
    </main> : <main className="import-main import-check-main">
      <div className="import-check-heading">
        <div><button className="import-back-button" onClick={reset}><ArrowLeft size={15} />Back to upload</button><p className="import-eyebrow">Step 2 · Data check</p><h1>Review your sheets</h1><p>Confirm each sheet type and column mapping. Findings stay visible; iLikeData does not alter or remove rows.</p></div>
        <div className="import-check-count"><strong>{sheets.length}</strong><span>sheets found</span></div>
      </div>

      {errors.length > 0 && <div className="import-error-list" role="status"><strong>Files needing attention</strong>{errors.map((error) => <p key={error}><CircleAlert size={15} />{error}</p>)}</div>}

      <div className="import-check-banner"><ShieldCheck size={18} /><span>Original sheet names and cell values are retained. Changing a mapping only changes how iLikeData checks the columns.</span></div>
      <div className="import-sheet-list">{sheets.map((sheet, index) => <SheetCard key={sheet.id} sheet={sheet} index={index} onChange={(next) => updateSheet(index, next)} />)}</div>

      <div className="import-check-footer">
        <div><strong>{activeSheets.length} sheets included · {totalRows.toLocaleString()} rows</strong><span>{unclassifiedCount ? `${unclassifiedCount} sheet${unclassifiedCount === 1 ? '' : 's'} need a type or an explicit skip choice.` : totalIssues ? `${totalIssues.toLocaleString()} findings need review.` : 'Required mapped fields look complete.'} Your choice to skip a sheet is listed in the result.</span></div>
        <button className="import-primary-button" onClick={() => setStep('complete')} disabled={!activeSheets.length || unclassifiedCount > 0}>
          Finish data check<ArrowRight size={16} />
        </button>
      </div>
      <p className="import-footer-note">A finding is a prompt to review the source file. iLikeData has not changed or deleted any source values.</p>
    </main>}
  </div>;
}
