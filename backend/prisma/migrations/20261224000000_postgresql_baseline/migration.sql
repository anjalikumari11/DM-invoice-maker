-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'INVOICE_STAFF', 'VIEWER');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('DRAFT', 'FINALIZED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PARTIAL', 'PARTIALLY_PAID', 'PAID');

-- CreateTable
CREATE TABLE "User" (
    "id" VARCHAR(30) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "username" VARCHAR(80) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VIEWER',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricalInvoiceImport" (
    "id" VARCHAR(30) NOT NULL,
    "originalNumber" VARCHAR(60) NOT NULL,
    "originalIssueDate" TIMESTAMP(3) NOT NULL,
    "financialYear" VARCHAR(10) NOT NULL,
    "supportingReference" TEXT NOT NULL,
    "customerName" VARCHAR(191) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "enteredById" TEXT NOT NULL,
    "enteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricalInvoiceImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanySettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL DEFAULT 'Dinesh Motors',
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pinCode" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "gstin" TEXT,
    "stateCode" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "branch" TEXT,
    "ifsc" TEXT,
    "signatory" TEXT,
    "logoKey" TEXT,
    "logoImage" TEXT,
    "signatureImage" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'DM',
    "terms" TEXT,
    "paymentTerms" TEXT,
    "roundOff" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(191) NOT NULL,
    "gstin" VARCHAR(20),
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "state" TEXT,
    "stateCode" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" VARCHAR(30) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "hsnSac" VARCHAR(30),
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "gstRate" DECIMAL(5,2),
    "brand" VARCHAR(100),
    "modelNumber" VARCHAR(100),
    "capacityAh" DECIMAL(10,2),
    "category" VARCHAR(100),
    "type" VARCHAR(20) NOT NULL DEFAULT 'PRODUCT',
    "warrantyPeriod" VARCHAR(100),
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'Nos',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceSequence" (
    "id" VARCHAR(30) NOT NULL,
    "financialYear" VARCHAR(10) NOT NULL,
    "prefix" VARCHAR(30) NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "InvoiceSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" VARCHAR(30) NOT NULL,
    "invoiceNumber" VARCHAR(60),
    "financialYear" VARCHAR(10) NOT NULL,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "transactionDate" TIMESTAMP(3),
    "supplyDate" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "paymentMethod" VARCHAR(30),
    "customerId" TEXT,
    "buyerName" VARCHAR(191) NOT NULL,
    "buyerGstin" VARCHAR(20),
    "billingAddress" TEXT,
    "shippingAddress" TEXT,
    "buyerState" TEXT,
    "buyerStateCode" VARCHAR(10),
    "supplierGstin" VARCHAR(20),
    "placeOfSupply" VARCHAR(100),
    "paymentTerms" TEXT,
    "supplierReference" TEXT,
    "otherReferences" TEXT,
    "buyerOrderNumber" TEXT,
    "termsOfDelivery" TEXT,
    "transportMode" TEXT,
    "vehicleNumber" TEXT,
    "gstMode" VARCHAR(20),
    "oldBatteryLess" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "reverseCharge" BOOLEAN NOT NULL DEFAULT false,
    "taxableSubtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "roundOff" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "documentStatus" "DocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "finalizedAt" TIMESTAMP(3),
    "pdfStatus" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "pdfUploadedAt" TIMESTAMP(3),

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceReservation" (
    "id" VARCHAR(30) NOT NULL,
    "reference" VARCHAR(40) NOT NULL,
    "customerName" VARCHAR(191),
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "supplyDate" TIMESTAMP(3),
    "paymentMethod" VARCHAR(30) NOT NULL,
    "reason" VARCHAR(100) NOT NULL,
    "notes" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'RESERVED',
    "draftData" JSONB,
    "createdById" TEXT NOT NULL,
    "invoiceId" TEXT,
    "reservedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,

    CONSTRAINT "InvoiceReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillReferenceSequence" (
    "id" VARCHAR(30) NOT NULL,
    "financialYear" VARCHAR(10) NOT NULL,
    "series" VARCHAR(30) NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "BillReferenceSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillNumberRegister" (
    "id" VARCHAR(30) NOT NULL,
    "billNumber" VARCHAR(60) NOT NULL,
    "financialYear" VARCHAR(10) NOT NULL,
    "series" VARCHAR(30) NOT NULL,
    "number" INTEGER NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'RESERVED',
    "reservationReason" VARCHAR(100),
    "reservedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedAt" TIMESTAMP(3),
    "invoiceId" VARCHAR(30),
    "reservationId" VARCHAR(30) NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillNumberRegister_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HsnSacMaster" (
    "id" VARCHAR(30) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(191) NOT NULL,
    "description" TEXT,
    "type" VARCHAR(10) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "keywords" TEXT,
    "gstRate" DECIMAL(5,2),
    "source" VARCHAR(500),
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "effectiveFrom" TIMESTAMP(3),
    "effectiveTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HsnSacMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceItem" (
    "id" VARCHAR(30) NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "hsnSac" VARCHAR(30),
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxableAmount" DECIMAL(14,2) NOT NULL,
    "gstRate" DECIMAL(5,2) NOT NULL,
    "cgstAmount" DECIMAL(14,2) NOT NULL,
    "sgstAmount" DECIMAL(14,2) NOT NULL,
    "igstAmount" DECIMAL(14,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceDocument" (
    "id" VARCHAR(30) NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "objectKey" VARCHAR(500) NOT NULL,
    "cloudinaryUrl" VARCHAR(1000),
    "fileType" VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    "version" INTEGER NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "checksum" VARCHAR(64),
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoiceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" VARCHAR(30) NOT NULL,
    "userId" TEXT NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "entityType" VARCHAR(80) NOT NULL,
    "entityId" VARCHAR(60) NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalInvoiceImport_financialYear_originalNumber_key" ON "HistoricalInvoiceImport"("financialYear", "originalNumber");

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");

-- CreateIndex
CREATE INDEX "Customer_gstin_idx" ON "Customer"("gstin");

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Product_description_idx" ON "Product"("description");

-- CreateIndex
CREATE INDEX "Product_hsnSac_idx" ON "Product"("hsnSac");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceSequence_financialYear_prefix_key" ON "InvoiceSequence"("financialYear", "prefix");

-- CreateIndex
CREATE INDEX "Invoice_invoiceDate_idx" ON "Invoice"("invoiceDate");

-- CreateIndex
CREATE INDEX "Invoice_buyerName_idx" ON "Invoice"("buyerName");

-- CreateIndex
CREATE INDEX "Invoice_buyerGstin_idx" ON "Invoice"("buyerGstin");

-- CreateIndex
CREATE INDEX "Invoice_paymentStatus_documentStatus_idx" ON "Invoice"("paymentStatus", "documentStatus");

-- CreateIndex
CREATE INDEX "Invoice_financialYear_invoiceDate_idx" ON "Invoice"("financialYear", "invoiceDate");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_financialYear_invoiceNumber_key" ON "Invoice"("financialYear", "invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceReservation_reference_key" ON "InvoiceReservation"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceReservation_invoiceId_key" ON "InvoiceReservation"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoiceReservation_status_transactionDate_idx" ON "InvoiceReservation"("status", "transactionDate");

-- CreateIndex
CREATE UNIQUE INDEX "BillReferenceSequence_financialYear_series_key" ON "BillReferenceSequence"("financialYear", "series");

-- CreateIndex
CREATE UNIQUE INDEX "BillNumberRegister_invoiceId_key" ON "BillNumberRegister"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "BillNumberRegister_reservationId_key" ON "BillNumberRegister"("reservationId");

-- CreateIndex
CREATE INDEX "BillNumberRegister_financialYear_series_status_idx" ON "BillNumberRegister"("financialYear", "series", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BillNumberRegister_financialYear_series_number_key" ON "BillNumberRegister"("financialYear", "series", "number");

-- CreateIndex
CREATE UNIQUE INDEX "BillNumberRegister_financialYear_billNumber_key" ON "BillNumberRegister"("financialYear", "billNumber");

-- CreateIndex
CREATE INDEX "HsnSacMaster_code_idx" ON "HsnSacMaster"("code");

-- CreateIndex
CREATE INDEX "HsnSacMaster_name_idx" ON "HsnSacMaster"("name");

-- CreateIndex
CREATE INDEX "HsnSacMaster_category_idx" ON "HsnSacMaster"("category");

-- CreateIndex
CREATE UNIQUE INDEX "HsnSacMaster_code_name_key" ON "HsnSacMaster"("code", "name");

-- CreateIndex
CREATE INDEX "InvoiceItem_hsnSac_idx" ON "InvoiceItem"("hsnSac");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceDocument_objectKey_key" ON "InvoiceDocument"("objectKey");

-- CreateIndex
CREATE INDEX "InvoiceDocument_invoiceId_idx" ON "InvoiceDocument"("invoiceId");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "HistoricalInvoiceImport" ADD CONSTRAINT "HistoricalInvoiceImport_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceReservation" ADD CONSTRAINT "InvoiceReservation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceReservation" ADD CONSTRAINT "InvoiceReservation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillNumberRegister" ADD CONSTRAINT "BillNumberRegister_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillNumberRegister" ADD CONSTRAINT "BillNumberRegister_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "InvoiceReservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillNumberRegister" ADD CONSTRAINT "BillNumberRegister_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceDocument" ADD CONSTRAINT "InvoiceDocument_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

