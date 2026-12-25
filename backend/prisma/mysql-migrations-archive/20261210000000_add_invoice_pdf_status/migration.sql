ALTER TABLE `Invoice`
ADD COLUMN `pdfStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
ADD COLUMN `pdfUploadedAt` DATETIME(3) NULL;

UPDATE `Invoice` AS i
SET i.`pdfStatus` = 'uploaded',
    i.`pdfUploadedAt` = (
      SELECT MAX(d.`generatedAt`)
      FROM `InvoiceDocument` AS d
      WHERE d.`invoiceId` = i.`id` AND d.`cloudinaryUrl` IS NOT NULL
    )
WHERE EXISTS (
  SELECT 1 FROM `InvoiceDocument` AS d
  WHERE d.`invoiceId` = i.`id` AND d.`cloudinaryUrl` IS NOT NULL
);
