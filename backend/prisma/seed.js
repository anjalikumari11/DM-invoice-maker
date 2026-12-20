import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '../generated/invoice-bill-client/index.js';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
if (process.env.NODE_ENV === 'production')
    throw new Error('Development seed is disabled in production.');
const username = process.env.SEED_ADMIN_USERNAME, email = process.env.SEED_ADMIN_EMAIL, password = process.env.SEED_ADMIN_PASSWORD;
if (!username || !email || !password || password.length < 12)
    throw new Error('Set SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD with at least 12 characters.');
const db = new PrismaClient();
try {
    await db.companySettings.upsert({ where: { id: 1 }, create: { id: 1, name: 'Dinesh Motors' }, update: {} });
    await db.user.upsert({ where: { username }, create: { username, email, passwordHash: await bcrypt.hash(password, 12), role: Role.ADMIN }, update: { email, passwordHash: await bcrypt.hash(password, 12), role: Role.ADMIN, active: true } });
    console.log(`Development admin ${username} is ready.`);
}
finally {
    await db.$disconnect();
}
