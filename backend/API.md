# REST API

All routes use the `/api` prefix. JSON endpoints require an authenticated HTTP-only session cookie except login and health. Mutating invoice and company routes enforce the caller's role on the server.

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Process health check |
| POST | `/auth/login` | Public, rate limited | Login using username/email and password |
| POST | `/auth/logout` | Session | Clear session cookie |
| GET | `/auth/me` | Session | Current user |
| GET | `/dashboard` | Signed in | Dashboard summary |
| GET/PUT | `/company` | Signed in / Admin | Read or save company settings |
| GET/POST | `/customers` | Signed in / Staff or Admin | Search or create customers |
| GET/POST | `/products` | Signed in / Staff or Admin | Search or create products |
| GET | `/invoices` | Signed in | Paginated server search and filters |
| POST | `/invoices` | Staff or Admin | Create server-calculated draft |
| GET | `/invoices/:id` | Signed in | Invoice details |
| PUT | `/invoices/:id` | Staff or Admin | Draft update placeholder; returns conflict |
| POST | `/invoices/:id/finalize` | Admin | Assign sequence, generate the PDF, and save it to authenticated Cloudinary storage |
| POST | `/invoices/:id/retry-upload` | Admin | Retry PDF generation/upload for an already-numbered invoice without allocating another number |
| GET | `/invoices/:id/pdf` | Admin | Five-minute signed view URL |
| GET | `/admin/invoices` | Admin | Search finalized invoice history (number, customer, GSTIN, phone), paginated; includes PDF status |
| GET | `/admin/invoices/:id/view` | Admin | Create a five-minute signed view URL |
| GET | `/admin/invoices/:id/download` | Admin | Create a five-minute signed download URL |
| POST | `/admin/invoices/:id/pdf` | Admin, multipart `file` | Save a validated PDF (10 MB maximum) for a finalized invoice |
| DELETE | `/admin/invoices/:id/pdf` | Admin | Delete the Cloudinary asset and then its SQL record |
| POST | `/invoices/:id/cancel` | Admin | Cancel with required reason |
| GET | `/invoices/export.csv` | Signed in | CSV of invoice records |
| GET/POST | `/admin/users` | Admin | List/create staff accounts |

Search query parameters include `q`, `status`, `paymentStatus`, `financialYear`, `customerId`, `createdById`, `from`, `to`, `minAmount`, `maxAmount`, `gstin`, `sort`, `page`, and `pageSize`.
