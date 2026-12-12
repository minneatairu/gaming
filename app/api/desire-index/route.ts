import { NextResponse } from 'next/server';

import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

type DesireIndexItemRow = {
  id: string;
  title: string;
  price_value: string | null;
  price_currency: string | null;
  image_url: string | null;
  item_web_url: string | null;
  condition: string | null;
};

type SearchItem = {
  id: string;
  title: string;
  priceValue: string | null;
  priceCurrency: string | null;
  imageUrl: string | null;
  itemWebUrl: string | null;
  condition: string | null;
};

const TABLE_NAME = 'desire_index_items';

const toSearchItem = (item: DesireIndexItemRow): SearchItem => ({
  id: item.id,
  title: item.title,
  priceValue: item.price_value,
  priceCurrency: item.price_currency,
  imageUrl: item.image_url,
  itemWebUrl: item.item_web_url,
  condition: item.condition,
});

const toRow = (item: SearchItem): DesireIndexItemRow => ({
  id: item.id,
  title: item.title,
  price_value: item.priceValue,
  price_currency: item.priceCurrency,
  image_url: item.imageUrl,
  item_web_url: item.itemWebUrl,
  condition: item.condition,
});

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 500 });
  }

  const { data, error } = await supabaseRequest<DesireIndexItemRow[]>(
    `/${TABLE_NAME}?select=id,title,price_value,price_currency,image_url,item_web_url,condition&order=created_at.desc`
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ items: (data ?? []).map(toSearchItem) });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 500 });
  }

  const body = (await request.json()) as { item?: SearchItem };

  if (!body.item?.id || !body.item.title) {
    return NextResponse.json({ error: 'Item id and title are required.' }, { status: 400 });
  }

  const { error } = await supabaseRequest<DesireIndexItemRow[]>(`/${TABLE_NAME}?on_conflict=id`, {
    method: 'POST',
    headers: {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(toRow(body.item)),
  });

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 500 });
  }

  const body = (await request.json()) as { itemId?: string; title?: string };

  if (!body.itemId || typeof body.title !== 'string') {
    return NextResponse.json({ error: 'Item id and title are required.' }, { status: 400 });
  }

  const { error } = await supabaseRequest<DesireIndexItemRow[]>(
    `/${TABLE_NAME}?id=eq.${encodeURIComponent(body.itemId)}`,
    {
      method: 'PATCH',
      headers: {
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ title: body.title }),
    }
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 500 });
  }

  const { searchParams } = new URL(request.url);
  const itemId = searchParams.get('id');

  if (!itemId) {
    return NextResponse.json({ error: 'Item id is required.' }, { status: 400 });
  }

  const { error } = await supabaseRequest<DesireIndexItemRow[]>(
    `/${TABLE_NAME}?id=eq.${encodeURIComponent(itemId)}`,
    {
      method: 'DELETE',
      headers: {
        Prefer: 'return=minimal',
      },
    }
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
