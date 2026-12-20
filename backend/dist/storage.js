import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { getCloudinary } from './cloudinary.js';
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export class CloudinaryAssetNotFoundError extends Error {
    constructor() {
        super('The PDF is no longer available in Cloudinary.');
        this.name = 'CloudinaryAssetNotFoundError';
    }
}
export function isPdf(buffer) {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}
function safeName(value) {
    return value.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'invoice';
}
export function invoicePublicId(invoiceNumber, invoiceId, version, invoiceDate = new Date()) {
    const year = invoiceDate.getUTCFullYear();
    const month = String(invoiceDate.getUTCMonth() + 1).padStart(2, '0');
    return `dinesh-motors/invoices/${year}/${month}/${safeName(invoiceNumber)}-${safeName(invoiceId)}-v${version}.pdf`;
}
export async function savePdf(publicId, body) {
    if (!isPdf(body))
        throw new Error('The file does not contain a valid PDF header.');
    if (body.length > MAX_PDF_BYTES)
        throw new Error('PDF exceeds the 10 MB storage limit.');
    const result = await new Promise((resolve, reject) => {
        const stream = getCloudinary().uploader.upload_stream({
            resource_type: 'raw',
            type: 'authenticated',
            asset_folder: publicId.slice(0, publicId.lastIndexOf('/')),
            public_id: publicId,
            overwrite: false,
            unique_filename: false,
            use_filename: false,
        }, (error, uploaded) => {
            if (error)
                return reject(new Error(`Cloudinary PDF upload failed: ${error.message}`));
            if (!uploaded?.secure_url || !uploaded.public_id)
                return reject(new Error('Cloudinary returned incomplete PDF metadata.'));
            resolve({ public_id: uploaded.public_id, secure_url: uploaded.secure_url, bytes: uploaded.bytes });
        });
        Readable.from([body]).pipe(stream);
    });
    return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        fileSize: result.bytes,
        checksum: createHash('sha256').update(body).digest('hex'),
    };
}
export async function getCloudinaryAsset(publicId) {
    try {
        return await getCloudinary().api.resource(publicId, { resource_type: 'raw', type: 'authenticated' });
    }
    catch (error) {
        if (typeof error === 'object' && error !== null && 'http_code' in error && error.http_code === 404) {
            throw new CloudinaryAssetNotFoundError();
        }
        throw new Error(`Unable to verify the Cloudinary PDF: ${error instanceof Error ? error.message : 'Cloudinary request failed.'}`);
    }
}
export async function deletePdf(publicId) {
    const result = await getCloudinary().uploader.destroy(publicId, { resource_type: 'raw', type: 'authenticated', invalidate: true });
    if (result.result === 'ok' || result.result === 'not found')
        return result.result;
    throw new Error(`Cloudinary PDF deletion failed: ${result.result || 'unknown response'}`);
}
export async function pdfUrl(publicId, attachment = false) {
    await getCloudinaryAsset(publicId);
    return getCloudinary().utils.private_download_url(publicId, 'pdf', {
        resource_type: 'raw',
        type: 'authenticated',
        expires_at: Math.floor(Date.now() / 1000) + 300,
        attachment,
    });
}
