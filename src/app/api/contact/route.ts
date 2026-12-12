import { NextRequest, NextResponse } from 'next/server';
import { saveContactSubmission } from '@/lib/db';

interface ContactPayload {
  name?: string;
  email?: string;
  company?: string;
  service_interest?: string;
  message?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ContactPayload;
    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    const message = (body.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, message: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }

    const result = await saveContactSubmission({
      name,
      email,
      company: body.company?.trim(),
      service_interest: body.service_interest?.trim(),
      message,
    });

    return NextResponse.json({
      success: true,
      storedInMysql: result.storedInMysql,
      id: result.insertId ?? null,
      message: 'Thanks! Your message has been received. We will get back to you within one business day.',
    });
  } catch (err) {
    console.error('[api/contact] error:', err);
    return NextResponse.json(
      { success: false, message: 'Unable to process contact submission.' },
      { status: 500 }
    );
  }
}
