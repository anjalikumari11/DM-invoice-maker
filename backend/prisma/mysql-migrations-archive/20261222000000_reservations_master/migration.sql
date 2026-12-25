ALTER TABLE `Invoice` MODIFY `paymentStatus` ENUM('UNPAID','PARTIAL','PARTIALLY_PAID','PAID') NOT NULL DEFAULT 'UNPAID';
ALTER TABLE `Product` MODIFY `gstRate` DECIMAL(5,2) NULL,
 ADD COLUMN `brand` VARCHAR(100) NULL, ADD COLUMN `modelNumber` VARCHAR(100) NULL,
 ADD COLUMN `capacityAh` DECIMAL(10,2) NULL, ADD COLUMN `category` VARCHAR(100) NULL,
 ADD COLUMN `type` VARCHAR(20) NOT NULL DEFAULT 'PRODUCT', ADD COLUMN `warrantyPeriod` VARCHAR(100) NULL,
 ADD COLUMN `verified` BOOLEAN NOT NULL DEFAULT false, ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
ALTER TABLE `Invoice` ADD COLUMN `transactionDate` DATETIME(3) NULL, ADD COLUMN `supplyDate` DATETIME(3) NULL,
 ADD COLUMN `issuedAt` DATETIME(3) NULL, ADD COLUMN `cancelledAt` DATETIME(3) NULL, ADD COLUMN `paymentMethod` VARCHAR(30) NULL;
CREATE TABLE `InvoiceReservation` (
 `id` VARCHAR(30) NOT NULL, `reference` VARCHAR(40) NOT NULL, `customerName` VARCHAR(191) NULL,
 `transactionDate` DATETIME(3) NOT NULL, `supplyDate` DATETIME(3) NULL, `paymentMethod` VARCHAR(30) NOT NULL,
 `reason` VARCHAR(100) NOT NULL, `notes` TEXT NULL, `status` VARCHAR(20) NOT NULL DEFAULT 'RESERVED',
 `draftData` JSON NULL, `createdById` VARCHAR(191) NOT NULL, `invoiceId` VARCHAR(191) NULL,
 `reservedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
 `cancelledAt` DATETIME(3) NULL, `cancellationReason` TEXT NULL,
 UNIQUE INDEX `InvoiceReservation_reference_key` (`reference`), UNIQUE INDEX `InvoiceReservation_invoiceId_key` (`invoiceId`),
 INDEX `InvoiceReservation_status_transactionDate_idx` (`status`,`transactionDate`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `HsnSacMaster` (
 `id` VARCHAR(30) NOT NULL, `code` VARCHAR(20) NOT NULL, `name` VARCHAR(191) NOT NULL,
 `description` TEXT NULL, `type` VARCHAR(10) NOT NULL, `category` VARCHAR(100) NOT NULL, `keywords` TEXT NULL,
 `gstRate` DECIMAL(5,2) NULL, `source` VARCHAR(500) NULL, `isVerified` BOOLEAN NOT NULL DEFAULT false,
 `verifiedAt` DATETIME(3) NULL, `effectiveFrom` DATETIME(3) NULL, `effectiveTo` DATETIME(3) NULL,
 `isActive` BOOLEAN NOT NULL DEFAULT true, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
 UNIQUE INDEX `HsnSacMaster_code_name_key` (`code`,`name`), INDEX `HsnSacMaster_code_idx` (`code`),
 INDEX `HsnSacMaster_name_idx` (`name`), INDEX `HsnSacMaster_category_idx` (`category`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `InvoiceReservation` ADD CONSTRAINT `InvoiceReservation_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `InvoiceReservation` ADD CONSTRAINT `InvoiceReservation_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE `HistoricalInvoiceImport` (
 `id` VARCHAR(30) NOT NULL, `originalNumber` VARCHAR(60) NOT NULL, `originalIssueDate` DATETIME(3) NOT NULL,
 `financialYear` VARCHAR(10) NOT NULL, `supportingReference` TEXT NOT NULL, `customerName` VARCHAR(191) NOT NULL,
 `amount` DECIMAL(14,2) NOT NULL, `enteredById` VARCHAR(191) NOT NULL, `enteredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `HistoricalInvoiceImport_financialYear_originalNumber_key` (`financialYear`,`originalNumber`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `HistoricalInvoiceImport` ADD CONSTRAINT `HistoricalInvoiceImport_enteredById_fkey` FOREIGN KEY (`enteredById`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
