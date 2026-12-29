import type { ImportSheet } from '../lib/dataImport';
import UniversalDashboard from './UniversalDashboard';

interface ImportedDashboardProps {
  sheets: ImportSheet[];
  onReviewData: () => void;
}

export default function ImportedDashboard(props: ImportedDashboardProps) {
  return <UniversalDashboard {...props} />;
}
