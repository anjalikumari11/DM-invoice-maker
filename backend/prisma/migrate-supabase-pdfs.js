import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../generated/invoice-bill-client/index.js';
import { getSupabaseBucket, getSupabaseClient } from '../src/supabase.js';
import { CloudinaryAssetNotFoundError, getCloudinaryAsset, invoicePublicId, isPdf, savePdf } from '../src/storage.js';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const db = new PrismaClient();
async function migrate() {
    const records = await db.invoiceDocument.findMany({
        where: { cloudinaryUrl: null },
        include: { invoice: { select: { invoiceNumber: true, invoiceDate: true } } },
        orderBy: { generatedAt: 'asc' },
    });
    let migrated = 0;
    const failures = [];
    for (const document of records) {
        try {
            if (!document.invoice.invoiceNumber)
                throw new Error('Invoice number is missing.');
            const { data, error } = await getSupabaseClient().storage.from(getSupabaseBucket()).download(document.objectKey);
            if (error || !data)
                throw new Error(`Could not read the existing Supabase object: ${error?.message || 'file missing'}`);
            const bytes = Buffer.from(await data.arrayBuffer());
            if (!isPdf(bytes))
                throw new Error('The existing object is not a valid PDF.');
            const publicId = invoicePublicId(document.invoice.invoiceNumber, document.invoiceId, document.version, document.invoice.invoiceDate);
            let asset;
            try {
                asset = await getCloudinaryAsset(publicId);
                if (asset.bytes !== bytes.length)
                    throw new Error('A Cloudinary asset already exists at this document ID with a different file size.');
            }
            catch (error) {
                if (!(error instanceof CloudinaryAssetNotFoundError))
                    throw error;
                const uploaded = await savePdf(publicId, bytes);
                asset = { public_id: uploaded.publicId, secure_url: uploaded.secureUrl, bytes: uploaded.fileSize };
            }
            await db.$transaction([
                db.invoiceDocument.update({
                    where: { id: document.id },
                    data: {
                        objectKey: asset.public_id,
                        cloudinaryUrl: asset.secure_url,
                        fileSize: bytes.length,
                    },
                }),
                db.invoice.update({
                    where: { id: document.invoiceId },
                    data: { pdfStatus: 'uploaded', pdfUploadedAt: new Date() },
                }),
            ]);
            migrated++;
            console.log(`Migrated document ${document.id}`);
        }
        catch (error) {
            failures.push(document.id);
            console.error(`Could not migrate document ${document.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    console.log(`Cloudinary migration finished: ${migrated}/${records.length} documents updated. Supabase source files were left untouched.`);
    if (failures.length)
        process.exitCode = 1;
}
migrate().catch(error => {
    console.error('Cloudinary PDF migration failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
}).finally(async () => {
    await db.$disconnect();
});
