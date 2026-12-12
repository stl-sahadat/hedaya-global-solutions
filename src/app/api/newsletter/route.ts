import { NextRequest, NextResponse } from 'next/server';
import { saveNewsletterSubscriber } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = (body.email || '').trim();
    if (!email) {
      return NextResponse.json(
        { success: false, message: 'Email is required.' },
        { status: 400 }
      );
    }

    const result = await saveNewsletterSubscriber(email);
    return NextResponse.json({
      success: true,
      storedInMysql: result.storedInMysql,
      message: 'Subscribed!',
    });
  } catch (err) {
    console.error('[api/newsletter] error:', err);
    return NextResponse.json(
      { success: false, message: 'Unable to subscribe right now.' },
      { status: 500 }
    );
  }
}
