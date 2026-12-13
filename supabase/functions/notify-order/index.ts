// تنبيه بريدي مجاني عند طلب جديد عبر Resend (الخطة المجانية).
// النشر: supabase functions deploy notify-order
// الأسرار: supabase secrets set RESEND_API_KEY=re_xxx ORDER_NOTIFY_EMAIL=you@example.com ORDER_FROM_EMAIL=onboarding@resend.dev
// ثم اربطها بـ Database Webhook على جدول orders عند INSERT.
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const TO = Deno.env.get('ORDER_NOTIFY_EMAIL');
const FROM = Deno.env.get('ORDER_FROM_EMAIL') ?? 'onboarding@resend.dev';

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const o = payload.record ?? payload;
    if (!RESEND_API_KEY || !TO) return new Response('missing secrets', { status: 500 });
    const items = Array.isArray(o.items) ? o.items.map((i: any) => `• ${i.name} × ${i.qty}`).join('\n') : '';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `bagsho <${FROM}>`, to: [TO],
        subject: `طلب جديد ${o.id} — ${o.total} ل.س — ${o.governorate}`,
        text: `طلب جديد في bagsho\nرقم الطلب: ${o.id}\nالزبون: ${o.customer_name}\nالهاتف: ${o.phone}\nالمحافظة: ${o.governorate}\nالعنوان: ${o.address}\nالدفع: ${o.payment_method === 'cod' ? 'عند الاستلام' : 'شام كاش'}\nالإجمالي: ${o.total} ل.س\n${items}`,
      }),
    });
    return new Response(await res.text(), { status: res.status });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
