ALTER TABLE `InvoiceDocument`
ADD COLUMN `cloudinaryUrl` VARCHAR(1000) NULL,
ADD COLUMN `fileType` VARCHAR(100) NOT NULL DEFAULT 'application/pdf';
