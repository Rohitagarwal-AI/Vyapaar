# iLikeData

iLikeData helps a business owner upload spreadsheets, check their columns and data quality, and review insights calculated from the uploaded rows.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To verify the production build:

```bash
npm run build
```

CSV and XLSX files are parsed in the browser. The current upload and dashboard flow keeps the imported rows in the browser session and does not require an API key.

## Current build stage

Stage 1 provides upload, templates, sample data, sheet detection, editable column mappings, previews, and data-quality findings. The Dashboard analyzes every included sheet with a shared engine. It infers numeric, date, grouped, and text columns from the uploaded values; calculates coverage, distributions, medians, ranges, group comparisons, numeric associations, and time patterns when the source supports them; and creates evidence-backed next steps. Selecting a sheet and applying search, group, or numeric range filters recalculates the dashboard and its source table. Unknown sheet formats still receive general pattern analysis. Recommendations are calculated in code and do not claim a cause or guaranteed result.

Other tab-specific dashboards, Ask Your Data, and PDF/Excel report exports are built in later stages.

Render deployment steps will be added with the final delivery once the application flow is complete.
