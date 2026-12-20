import { createClient } from '@supabase/supabase-js';
let client;
export function getSupabaseClient() {
    if (client)
        return client;
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceRoleKey) {
        throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API server.');
    }
    client = createClient(url, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    return client;
}
export function getSupabaseBucket() {
    const bucket = process.env.SUPABASE_BUCKET || 'dinesh-invoices';
    return bucket;
}
