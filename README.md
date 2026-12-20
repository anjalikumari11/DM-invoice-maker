# Dinesh Motors Tax Invoice System

## Overview

This application manages tax invoice drafts, finalization, PDF storage, and invoice history. The working path is: administrator-created user signs in, staff creates an invoice draft, the server calculates taxes, an administrator finalizes it, PDFKit generates the document, and the API uploads it to Cloudinary as an authenticated raw PDF. MySQL through Prisma stores its Cloudinary public ID, secure URL, size, checksum, and version. Administrators have a searchable invoice history and can request five-minute signed view/download links. Search and CSV export are available. Cloudinary, database backups, HTTPS hosting and service configuration are not provisioned here.

## Project structure

- `frontend/` contains the React and Vite application.
- `backend/` contains the Node.js and Express JavaScript API, Prisma schema, migrations, and PDF storage.

## Requirements

- Node.js 20+ and npm 10+
- MySQL 8+
- Cloudinary account (required for PDF finalization)

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and a random `JWT_SECRET` (32+ random characters).
2. From the repository root run `npm install`.
3. Apply the checked-in migration: `npm run db:migrate --workspace backend`.
4. In development, set `SEED_ADMIN_USERNAME`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` (12+ characters) in `backend/.env`, then run `npm run db:seed --workspace backend`. The seed refuses to run when `NODE_ENV=production`.
5. Start both services: `npm run dev`.
6. Open http://localhost:5173. The API listens on http://localhost:4000.

Set the seed variables only in your ignored local `.env`. Choose a unique password and never seed production. For production, create the first administrator through an audited operator procedure after database provisioning.

## Environment variables

See `backend/.env.example`. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env` from the Cloudinary Console. Keep all three values on the backend; do not add them to React or commit them. PDFs are uploaded as `raw` assets with `authenticated` delivery under the `dinesh-motors/invoices/YYYY/MM` folder. The API checks admin authorization before creating a five-minute signed URL. Apply the additive SQL migration with `npm run db:migrate --workspace backend`, then regenerate Prisma Client with `npm run db:generate --workspace backend`. Existing Supabase PDFs can be copied using `npm run db:migrate-cloudinary-pdfs --workspace backend` after setting both the legacy Supabase variables and the Cloudinary variables; the script preserves every Supabase source file and can be safely rerun.

## Production deployment checklist

- Deploy the static `frontend/dist` bundle and API to HTTPS-capable hosting; configure `FRONTEND_ORIGIN` to the exact production origin and set `NODE_ENV=production`.
- Provision managed MySQL, run migrations as a deployment step, and restrict network access to the API.
- Set a strong unique `JWT_SECRET`; use secret management from the hosting provider.
- Configure Cloudinary and set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the API host's secret manager. Keep all credentials out of frontend settings.
- Configure daily managed MySQL backups with documented retention (suggested 30 days), and a separate encrypted backup copy if feasible. Verify a restore before launch. No backups are currently configured or observed by this application.
- Set rate limits, monitor authentication failures, configure log retention, and test signed PDF access from each role.
- Test restore of both the database and object versions before deployment. Database restoration should target a separate instance first; validate invoice/document counts and object keys before promoting it.

## Roles

- `ADMIN`: full access and user creation.
- `INVOICE_STAFF`: draft creation and invoice access.
- `VIEWER`: read and search access. PDF access requires an administrator.

All role checks are applied in the API. User creation is administrator-only. Finalized invoice commercial details are protected from editing. Current cancellation is admin-only and requires a reason; obtain accounting/tax review of the cancellation/credit-note process before production use.

## Database and API notes

The Prisma schema defines users, company settings, customers, products, financial-year sequences, invoices and line items, PDF document metadata, and audit logs, with search indexes and financial-year-scoped unique numbering. Monetary storage uses MySQL `DECIMAL`; the calculation service converts to integer paise for tax and rounding. API endpoints are implemented in `backend/src/index.ts`; session authentication uses an HTTP-only cookie, 8-hour expiry and login rate limiting.

The PDF endpoints return a short-lived signed URL only after administrator authentication. Finalization is retry-safe for a failed upload: it retains the assigned invoice number, and a retry uploads the PDF without issuing a second number. PDF public IDs are organized under `dinesh-motors/invoices/YYYY/MM/` and include invoice ID and document version. `Invoice.pdfStatus` and `pdfUploadedAt` record upload state. Administrators can retry a failed PDF upload without creating a new invoice number; legacy PDFs are migrated only by explicitly running the migration script.

## Reservations and billing master

From `backend`, run `npm run db:generate`, `npm run db:migrate`, then `npm run db:seed-hsn`. The seed is repeatable and leaves all classifications unverified with null GST rates. Review codes and rates with your accountant using the [official GST search](https://services.gst.gov.in/services/searchhsnsac). The proposed external API could not be verified, so local search is used.

Reservations do not consume invoice numbers. Issuance uses the current Asia/Kolkata financial year and a locked sequence. Existing numbers remain unchanged. Review flags for transactions over 30 days old are a general service reminder and do not establish the applicable statutory deadline. Historical imports are recorded separately with their original number and supporting reference.
