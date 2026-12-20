-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(30) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `username` VARCHAR(80) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'INVOICE_STAFF', 'VIEWER') NOT NULL DEFAULT 'VIEWER',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_email_key`(`email`),
    UNIQUE INDEX `User_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompanySettings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `name` VARCHAR(191) NOT NULL DEFAULT 'Dinesh Motors',
    `address` TEXT NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `pinCode` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `website` VARCHAR(191) NULL,
    `gstin` VARCHAR(191) NULL,
    `stateCode` VARCHAR(191) NULL,
    `bankName` VARCHAR(191) NULL,
    `accountNumber` VARCHAR(191) NULL,
    `branch` VARCHAR(191) NULL,
    `ifsc` VARCHAR(191) NULL,
    `signatory` VARCHAR(191) NULL,
    `logoKey` VARCHAR(191) NULL,
    `invoicePrefix` VARCHAR(191) NOT NULL DEFAULT 'DM',
    `terms` TEXT NULL,
    `paymentTerms` VARCHAR(191) NULL,
    `roundOff` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Customer` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `gstin` VARCHAR(20) NULL,
    `billingAddress` TEXT NULL,
    `shippingAddress` TEXT NULL,
    `state` VARCHAR(191) NULL,
    `stateCode` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Customer_name_idx`(`name`),
    INDEX `Customer_gstin_idx`(`gstin`),
    INDEX `Customer_phone_idx`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Product` (
    `id` VARCHAR(30) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `hsnSac` VARCHAR(30) NULL,
    `unitPrice` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `unit` VARCHAR(191) NOT NULL DEFAULT 'Nos',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Product_description_idx`(`description`),
    INDEX `Product_hsnSac_idx`(`hsnSac`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceSequence` (
    `id` VARCHAR(30) NOT NULL,
    `financialYear` VARCHAR(10) NOT NULL,
    `prefix` VARCHAR(30) NOT NULL,
    `nextNumber` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `InvoiceSequence_financialYear_prefix_key`(`financialYear`, `prefix`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` VARCHAR(30) NOT NULL,
    `invoiceNumber` VARCHAR(60) NULL,
    `financialYear` VARCHAR(10) NOT NULL,
    `invoiceDate` DATETIME(3) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `buyerName` VARCHAR(191) NOT NULL,
    `buyerGstin` VARCHAR(20) NULL,
    `billingAddress` TEXT NULL,
    `shippingAddress` TEXT NULL,
    `buyerState` VARCHAR(191) NULL,
    `buyerStateCode` VARCHAR(10) NULL,
    `supplierGstin` VARCHAR(20) NULL,
    `placeOfSupply` VARCHAR(100) NULL,
    `paymentTerms` VARCHAR(191) NULL,
    `supplierReference` VARCHAR(191) NULL,
    `otherReferences` VARCHAR(191) NULL,
    `buyerOrderNumber` VARCHAR(191) NULL,
    `termsOfDelivery` VARCHAR(191) NULL,
    `transportMode` VARCHAR(191) NULL,
    `vehicleNumber` VARCHAR(191) NULL,
    `reverseCharge` BOOLEAN NOT NULL DEFAULT false,
    `taxableSubtotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `cgstAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `sgstAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `igstAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `roundOff` DECIMAL(8, 2) NOT NULL DEFAULT 0,
    `grandTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `paymentStatus` ENUM('UNPAID', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'UNPAID',
    `documentStatus` ENUM('DRAFT', 'FINALIZED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `createdById` VARCHAR(191) NOT NULL,
    `updatedById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `finalizedAt` DATETIME(3) NULL,

    INDEX `Invoice_invoiceDate_idx`(`invoiceDate`),
    INDEX `Invoice_buyerName_idx`(`buyerName`),
    INDEX `Invoice_buyerGstin_idx`(`buyerGstin`),
    INDEX `Invoice_paymentStatus_documentStatus_idx`(`paymentStatus`, `documentStatus`),
    INDEX `Invoice_financialYear_invoiceDate_idx`(`financialYear`, `invoiceDate`),
    UNIQUE INDEX `Invoice_financialYear_invoiceNumber_key`(`financialYear`, `invoiceNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceItem` (
    `id` VARCHAR(30) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `hsnSac` VARCHAR(30) NULL,
    `quantity` DECIMAL(12, 3) NOT NULL,
    `unitPrice` DECIMAL(14, 2) NOT NULL,
    `discount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `taxableAmount` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `cgstAmount` DECIMAL(14, 2) NOT NULL,
    `sgstAmount` DECIMAL(14, 2) NOT NULL,
    `igstAmount` DECIMAL(14, 2) NOT NULL,
    `lineTotal` DECIMAL(14, 2) NOT NULL,

    INDEX `InvoiceItem_hsnSac_idx`(`hsnSac`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceDocument` (
    `id` VARCHAR(30) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `objectKey` VARCHAR(500) NOT NULL,
    `version` INTEGER NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `checksum` VARCHAR(64) NULL,
    `generatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `InvoiceDocument_objectKey_key`(`objectKey`),
    INDEX `InvoiceDocument_invoiceId_idx`(`invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(80) NOT NULL,
    `entityType` VARCHAR(80) NOT NULL,
    `entityId` VARCHAR(60) NOT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `AuditLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_updatedById_fkey` FOREIGN KEY (`updatedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceDocument` ADD CONSTRAINT `InvoiceDocument_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

