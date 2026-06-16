import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';


const BACKEND_URL = process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';

export async function POST(req: NextRequest) {
  try {
    const customBackendUrl = req.headers.get('X-Backend-Url');
    let backendUrl = customBackendUrl || process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';
    if (backendUrl.includes('hoai313') || backendUrl.includes('hf.space')) backendUrl = 'http://127.0.0.1:8098';
    const body = await req.json();

    const res = await fetch(`${backendUrl}/generate-lyrics`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Gemini-API-Key': process.env.GEMINI_API_KEY || ''
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Lỗi không xác định' }));
      return NextResponse.json({ error: err.detail || 'Lỗi backend' }, { status: res.status });
    }

    // Proxy stream thẳng về client
    const stream = new ReadableStream({
      async start(controller) {
        const reader = res.body?.getReader();
        if (!reader) { controller.close(); return; }
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
        } finally {
          reader.releaseLock();
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
      }
    });

  } catch (err) {
    console.error('Lyrics API error:', err);
    return NextResponse.json({ error: '❌ Lỗi kết nối tới Backend sinh lyrics.' }, { status: 500 });
  }
}
