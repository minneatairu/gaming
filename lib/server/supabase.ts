const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseServiceRoleKey);

const getSupabaseRestUrl = () => {
  if (!supabaseUrl) {
    throw new Error('Missing SUPABASE_URL environment variable.');
  }

  return `${supabaseUrl}/rest/v1`;
};

const getSupabaseKey = () => {
  if (!supabaseServiceRoleKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable.');
  }

  return supabaseServiceRoleKey;
};

export const supabaseRequest = async <T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null }> => {
  try {
    const response = await fetch(`${getSupabaseRestUrl()}${path}`, {
      ...options,
      headers: {
        apikey: getSupabaseKey(),
        Authorization: `Bearer ${getSupabaseKey()}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(options.headers ?? {}),
      },
      cache: 'no-store',
    });

    const text = await response.text();
    const parsed = text ? (JSON.parse(text) as T | { message?: string }) : null;

    if (!response.ok) {
      const message =
        parsed && typeof parsed === 'object' && 'message' in parsed
          ? parsed.message
          : 'Supabase request failed.';
      return { data: null, error: message ?? 'Supabase request failed.' };
    }

    return { data: parsed as T, error: null };
  } catch (requestError) {
    const message = requestError instanceof Error ? requestError.message : 'Supabase request failed.';
    return { data: null, error: message };
  }
};
