import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    const customBackendUrl = req.headers.get('X-Backend-Url');
    let backendUrl = customBackendUrl || process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';
    if (backendUrl.includes('hoai313') || backendUrl.includes('hf.space')) backendUrl = 'http://127.0.0.1:8098';

    const { path, method, body } = await req.json();

    if (!path) {
      return NextResponse.json({ error: 'Missing path parameter' }, { status: 400 });
    }

    const url = `${backendUrl.replace(/\/+$/, '')}${path}`;
    const options: RequestInit = {
      method: method || 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(body);
    }

    const res = await fetch(url, options);

    if (!res.ok) {
      const errorText = await res.text();
      return NextResponse.json(
        { error: errorText || `Backend returned status ${res.status}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('Connector endpoint error:', err);
    return NextResponse.json(
      { error: `Không thể kết nối Python Backend: ${err.message || 'Lỗi kết nối'}` },
      { status: 502 }
    );
  }
}
