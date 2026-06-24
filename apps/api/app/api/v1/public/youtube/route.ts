import { NextResponse } from 'next/server';
import { Composio } from '@composio/client';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { query } = body;

    if (!query) {
      return NextResponse.json({ error: 'Missing query' }, { status: 400 });
    }

    const apiKey = process.env.COMPOSIO_API_KEY;
    if (!apiKey) {
      throw new Error('COMPOSIO_API_KEY is not set');
    }

    const composio = new Composio({ apiKey });
    const connectedAccountId = 'ca_ruo1xUb-Qf37';

    // Retrieve the connection to get the entity_id
    const account: any = await composio.connectedAccounts.retrieve(connectedAccountId);
    const entity_id = account.user_id || account.clientUniqueUserId || 'default';

    const result = await composio.tools.execute('YOUTUBE_SEARCH_YOU_TUBE', {
      connected_account_id: connectedAccountId,
      entity_id,
      arguments: { q: query, max_results: 3 }
    });

    return NextResponse.json({ success: true, data: result.data });
  } catch (error: any) {
    console.error('Composio Error:', error);
    let message = error.message || 'Unknown error';
    if (error.response?.data) {
      message = JSON.stringify(error.response.data);
    }
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
