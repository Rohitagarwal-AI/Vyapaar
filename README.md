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

Stage 1 provides upload, templates, sample data, sheet detection, editable column mappings, previews, and data-quality findings. The Dashboard supports sales, inventory, customer balances, and real estate listings. Real estate results include status mix, median prices, price per recorded area, property-type and location comparisons, sale-to-list patterns, and searchable filters. A listing-date field is needed for time-based trends; the dashboard says so when it is missing.

Other tab-specific dashboards, Ask Your Data, and PDF/Excel report exports are built in later stages.

Render deployment steps will be added with the final delivery once the application flow is complete.
