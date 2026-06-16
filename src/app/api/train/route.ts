import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';


export async function POST(req: NextRequest) {
  try {
    const customBackendUrl = req.headers.get('X-Backend-Url');
    let backendUrl = customBackendUrl || process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';
    if (backendUrl.includes('hoai313') || backendUrl.includes('hf.space')) backendUrl = 'http://127.0.0.1:8098';
    const formData = await req.formData();

    const response = await fetch(`${backendUrl}/train`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      let errorMsg = 'Python backend chưa được khởi động hoặc có lỗi xảy ra.';
      try {
        const errorData = await response.json();
        errorMsg = errorData.detail || errorMsg;
      } catch (e) {}

      return NextResponse.json(
        { error: errorMsg },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      {
        error: 'Không kết nối được Python Backend.',
        hint: 'Chạy lệnh: cd "d:\\AI SO XO\\backend" && uvicorn main:app --reload'
      },
      { status: 503 }
    );
  }
}
