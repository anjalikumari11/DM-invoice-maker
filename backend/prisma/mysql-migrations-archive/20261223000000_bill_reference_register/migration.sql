-- Additive draft-reference register. Existing statutory invoices and sequences are untouched.
CREATE TABLE `BillReferenceSequence` (
  `id` VARCHAR(30) NOT NULL,
  `financialYear` VARCHAR(10) NOT NULL,
  `series` VARCHAR(30) NOT NULL,
  `nextNumber` INTEGER NOT NULL DEFAULT 1,
  UNIQUE INDEX `BillReferenceSequence_financialYear_series_key` (`financialYear`, `series`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `BillNumberRegister` (
  `id` VARCHAR(30) NOT NULL,
  `billNumber` VARCHAR(60) NOT NULL,
  `financialYear` VARCHAR(10) NOT NULL,
  `series` VARCHAR(30) NOT NULL,
  `number` INTEGER NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'RESERVED',
  `reservationReason` VARCHAR(100) NULL,
  `reservedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `issuedAt` DATETIME(3) NULL,
  `invoiceId` VARCHAR(30) NULL,
  `reservationId` VARCHAR(30) NOT NULL,
  `createdById` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `BillNumberRegister_invoiceId_key` (`invoiceId`),
  UNIQUE INDEX `BillNumberRegister_reservationId_key` (`reservationId`),
  UNIQUE INDEX `BillNumberRegister_financialYear_series_number_key` (`financialYear`, `series`, `number`),
  UNIQUE INDEX `BillNumberRegister_financialYear_billNumber_key` (`financialYear`, `billNumber`),
  INDEX `BillNumberRegister_financialYear_series_status_idx` (`financialYear`, `series`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `BillNumberRegister` ADD CONSTRAINT `BillNumberRegister_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `BillNumberRegister` ADD CONSTRAINT `BillNumberRegister_reservationId_fkey` FOREIGN KEY (`reservationId`) REFERENCES `InvoiceReservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `BillNumberRegister` ADD CONSTRAINT `BillNumberRegister_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
