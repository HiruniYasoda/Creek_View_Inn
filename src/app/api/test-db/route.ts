import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * GET /api/test-db
 * Diagnostic route to verify whether Supabase environment variables
 * and the database connection are operational.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const isConfigured =
    url &&
    anonKey &&
    !url.includes('your-project-id') &&
    !anonKey.includes('your-anon-key');

  if (!isConfigured) {
    return NextResponse.json({
      status: 'pending_configuration',
      message:
        'Supabase keys are currently placeholders. Please replace them in your .env.local file with your keys from the Supabase Dashboard (Project Settings -> API).',
      supabase_url_configured: Boolean(url && !url.includes('your-project-id')),
      anon_key_configured: Boolean(anonKey && !anonKey.includes('your-anon-key')),
    });
  }

  try {
    const supabase = await createClient();
    // Test a lightweight query
    const { error } = await supabase.from('rooms').select('id').limit(1);

    if (error && error.code !== 'PGRST116') {
      return NextResponse.json({
        status: 'connected_but_table_missing',
        message: `Connected to Supabase project at ${url}, but query error: ${error.message}. (You may need to create the 'rooms' table in your Supabase SQL Editor).`,
        error,
      });
    }

    return NextResponse.json({
      status: 'connected_successfully',
      message: `Successfully connected to Supabase PostgreSQL at ${url}!`,
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown connection error';
    return NextResponse.json(
      {
        status: 'connection_error',
        message: 'Could not connect to Supabase.',
        details: errorMessage,
      },
      { status: 500 }
    );
  }
}
