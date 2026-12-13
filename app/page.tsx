'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { asset, BASE_PATH, CATEGORIES, GOVERNORATES, discount, fmt, seedProducts, seedSettings, type Order, type Product, type Settings } from '@/lib/store';
import { getSupabase, supabaseConfigured } from '@/lib/supabase';

type View = 'home' | 'about' | 'returns' | 'admin' | 'custom';
type CartLine = { key: string; id: string; qty: number; giftWrap?: boolean; customName?: string; customNote?: string };
const LS = { products: 'bagsho-products', orders: 'bagsho-orders', settings: 'bagsho-settings', cart: 'bagsho-cart' };
const statusAr: Record<Order['status'], string> = { new: 'جديد', confirmed: 'مؤكد', preparing: 'قيد التجهيز', shipped: 'تم الشحن', delivered: 'تم التسليم', cancelled: 'ملغي' };
const payAr: Record<Order['paymentStatus'], string> = { unpaid: 'غير مدفوع', pending_review: 'بانتظار مراجعة الإثبات', paid: 'مدفوع' };

function load<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full */ } }

export default function Page() {
  const [view, setView] = useState<View>('home');
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<Settings>(seedSettings);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('الكل');
  const [selected, setSelected] = useState<Product | null>(null);
  const [sheet, setSheet] = useState<'none' | 'cart' | 'checkout' | 'done'>('none');
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#admin' || window.location.hash.includes('type=recovery')) setView('admin');
    setProducts(load(LS.products, seedProducts));
    setOrders(load(LS.orders, [] as Order[]));
    setSettings({ ...seedSettings, ...load(LS.settings, seedSettings) });
    setCart(load(LS.cart, [] as CartLine[]));
    setReady(true);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register(BASE_PATH + '/sw.js').catch(() => {});
    const sb = getSupabase();
    if (sb) {
      sb.from('products').select('*').eq('active', true).order('created_at').then(({ data }) => {
        if (data && data.length) setProducts(data.map(mapProduct));
      });
      sb.from('settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => {
        if (data) setSettings((s) => ({ ...s, whatsapp: data.whatsapp ?? s.whatsapp, instagram: data.instagram ?? s.instagram, shamCashAccount: data.sham_cash_account ?? '', announcement: data.announcement ?? s.announcement, priceOverImage: data.price_over_image ?? s.priceOverImage, about: data.about ?? s.about, returns: data.returns_policy ?? s.returns, giftWrapFee: data.gift_wrap_fee ?? s.giftWrapFee, customNameFee: data.custom_name_fee ?? s.customNameFee, blockedPhones: data.blocked_phones ?? s.blockedPhones, whatsappIntro: data.whatsapp_intro ?? s.whatsappIntro }));
      });
    }
  }, []);
  useEffect(() => { if (ready) save(LS.cart, cart); }, [cart, ready]);
  const navReady = useRef(false);
  const popping = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const state = { view, sheet, selectedId: selected?.id ?? null };
    if (!navReady.current) { navReady.current = true; window.history.replaceState(state, ''); return; }
    if (popping.current) { popping.current = false; return; }
    window.history.pushState(state, '');
  }, [view, sheet, selected, ready]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as { view?: View; sheet?: typeof sheet; selectedId?: string | null } | null;
      popping.current = true;
      setSheet(st?.sheet ?? 'none');
      setView(st?.view ?? 'home');
      setSelected(st?.selectedId ? products.find((p) => p.id === st.selectedId) ?? null : null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [products]);

  const persistProducts = (next: Product[]) => { setProducts(next); save(LS.products, next); };
  const persistOrders = (next: Order[]) => { setOrders(next); save(LS.orders, next); };
  const persistSettings = (next: Settings) => { setSettings(next); save(LS.settings, next); };

  const visible = useMemo(() => products.filter((p) => p.active)
    .filter((p) => category === 'الكل' || p.category === category)
    .filter((p) => !query.trim() || (p.name + ' ' + p.category).includes(query.trim())), [products, category, query]);
  const cartDetailed = cart.map((l) => ({ line: l, product: products.find((p) => p.id === l.id) ?? (l.id === 'custom-request' ? { id: 'custom-request', name: 'طلب خاص', category: 'طلب خاص', price: 0, stock: 99, image: '/images/bagsho-logo-icon.jpg', description: '', active: true } as Product : undefined) })).filter((x) => x.product) as { line: CartLine; product: Product }[];
  const cartCount = cart.reduce((a, l) => a + l.qty, 0);
  const lineExtra = (l: CartLine) => (l.giftWrap ? settings.giftWrapFee : 0) + (l.customName?.trim() ? settings.customNameFee : 0);
  const lineOptions = (l: CartLine) => [l.giftWrap ? 'تغليف هدية' : '', l.customName?.trim() ? `اسم مخصص: ${l.customName.trim()}` : '', l.customNote?.trim() ? `طلب خاص: ${l.customNote.trim()}` : ''].filter(Boolean).join(' — ');
  const cartTotal = cartDetailed.reduce((a, x) => a + (x.product.price + lineExtra(x.line)) * x.line.qty, 0);

  const addToCart = (id: string, opts?: { giftWrap?: boolean; customName?: string; customNote?: string }) => setCart((c) => {
    const key = id + '|' + (opts?.giftWrap ? 'gift' : '') + '|' + (opts?.customName?.trim() ?? '') + '|' + (opts?.customNote?.trim() ?? '');
    const found = c.find((l) => (l.key ?? l.id) === key);
    return found ? c.map((l) => ((l.key ?? l.id) === key ? { ...l, qty: l.qty + 1 } : l)) : [...c, { key, id, qty: 1, ...opts }];
  });
  const waLink = (text: string) => `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(text)}`;
  const productWa = (p: Product) => {
    const img = p.image.startsWith('http') || p.image.startsWith('data:') ? p.image : (typeof window !== 'undefined' ? window.location.origin : '') + asset(p.image);
    return waLink(`مرحبًا bagsho، أنا مهتم بهذا المنتج:\n${p.name}\nالسعر: ${fmt(p.price)} شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة.\nصورة المنتج: ${img}\nممكن تفاصيل الطلب؟`);
  };

  async function submitOrder(order: Order) {
    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.from('orders').insert({
        id: order.id, customer_name: order.customerName, phone: order.phone, governorate: order.governorate,
        address: order.address, notes: order.notes ?? '', items: order.items, total: order.total,
        payment_method: order.paymentMethod, payment_status: order.paymentStatus, status: order.status,
        proof_name: order.proofName ?? null,
      });
      if (error) throw new Error('تعذر إرسال الطلب، حاول مرة أخرى أو اطلب عبر واتساب.');
    }
    persistOrders([order, ...orders]);
    setCart([]); setLastOrder(order); setSheet('done');
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('طلب جديد في bagsho', { body: `${order.customerName} — ${fmt(order.total)} — ${order.governorate}` });
    }
  }

  if (view === 'admin') return (
    <Admin products={products} orders={orders} settings={settings}
      onProducts={persistProducts} onOrders={persistOrders} onSettings={persistSettings}
      onExit={() => setView('home')} waLink={waLink} />
  );

  return (
    <>
      <div className="announce">{settings.announcement}</div>
      <header><div className="wrap">
        <div className="header-in">
          <a className="logo" href="#" onClick={(e) => { e.preventDefault(); setView('home'); }}>
            <img src={asset("/images/bagsho-logo-icon.jpg")} alt="شعار bagsho" />
            <span>bagsho<small>باغشو</small></span>
          </a>
          <label className="search"><span>⌕</span>
            <input value={query} onChange={(e) => { setQuery(e.target.value); setView('home'); }} placeholder="ابحث عن منتج أو تصنيف…" aria-label="بحث" />
          </label>
          <button className="icon-btn" onClick={() => setSheet('cart')}>السلة{cartCount > 0 && <span className="badge">{cartCount}</span>}</button>
        </div>
        <nav className="cats">
          {CATEGORIES.map((c) => <button key={c} className={category === c && view === 'home' ? 'on' : ''} onClick={() => { setCategory(c); setView('home'); }}>{c}</button>)}
          <button className={view === 'custom' ? 'on' : ''} onClick={() => setView('custom')}>طلب خاص</button>
          <button onClick={() => setView('about')}>من نحن</button>
          <button onClick={() => setView('returns')}>الاسترجاع والتبديل</button>
        </nav>
      </div></header>

      <main className="wrap">
        {view === 'home' && <>
          <section className="hero">
            <div><h1>أناقتك تبدأ من <em>bagsho</em></h1>
              <p>حقائب وعطور وساعات مختارة بعناية، بأسعار واضحة تشمل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.</p></div>
            <img src={asset("/images/bagsho-logo-square.jpg")} alt="bagsho" />
          </section>
          <section className="features">
            <div className="feature">الدفع عند الاستلام<small>ادفع نقدًا عند وصول طلبك، أو عبر شام كاش.</small></div>
            <div className="feature">السعر شامل التوصيل<small>لدمشق وريفها والشحن لباقي المحافظات المشمولة، دون رسوم إضافية عند إتمام الطلب.</small></div>
            <div className="feature">تأكيد واتساب قبل الشحن<small>نؤكد كل طلب معك قبل تجهيزه وشحنه.</small></div>
          </section>
          <h2 className="section">{query ? `نتائج «${query}»` : category === 'الكل' ? <>منتجات <em>bagsho</em></> : category}</h2>
          {visible.length === 0 ? <div className="empty">لا توجد منتجات مطابقة. جرّب كلمة بحث أخرى.</div> : (
            <section className="grid">
              {visible.map((p) => (
                <article className="card" key={p.id}>
                  <div className="img" onClick={() => setSelected(p)}>
                    <img src={asset(p.image)} alt={p.name} loading="lazy" />
                    {discount(p) > 0 && <span className="disc-tag">خصم {discount(p)}%</span>}
                    {settings.priceOverImage && <span className="price-tag">{fmt(p.price)}</span>}
                    {p.placeholder && <span className="soon">صورة المنتج الحقيقية قريبًا</span>}
                  </div>
                  <div className="body">
                    <h3 onClick={() => setSelected(p)}>{p.name}</h3>
                    <div className="prices"><span className="price">{fmt(p.price)}</span>
                      {p.compareAt && p.compareAt > p.price && <><span className="compare">{fmt(p.compareAt)}</span><span className="disc">خصم {discount(p)}%</span></>}</div>
                    <span className="stock">{p.stock > 0 ? 'متوفر' : 'نفدت الكمية'} — شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة</span>
                    <div className="actions">
                      <button className="btn" disabled={p.stock <= 0} onClick={() => { addToCart(p.id); setSheet('cart'); }}>أضف للسلة</button>
                      <a className="wa-btn" href={productWa(p)} target="_blank" rel="noreferrer">واتساب</a>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}
          <section className="features" style={{ marginTop: 28 }}>
            <div className="feature">طلب خاص<small>تغليف هدية، اسم مخصص على عطر، بطاقة إهداء أو أي تفصيل ببالك.</small></div>
            <div className="feature">كيف بيشتغل؟<small>عبّي قسم الطلب الخاص وضيفه لسلتك، وبيوصلنا مع طلبك.</small></div>
            <button className="btn" onClick={() => setView('custom')}>اطلب طلبًا خاصًا</button>
          </section>
        </>}
        {view === 'custom' && <CustomRequest products={products.filter((p) => p.active)} settings={settings} waLink={waLink}
          onAdd={(id, opts) => { addToCart(id, opts); setSheet('cart'); }} />}
        {view === 'about' && <><h2 className="section">من <em>نحن</em></h2><div className="page-text">{settings.about}</div></>}
        {view === 'returns' && <><h2 className="section">سياسة <em>الاسترجاع والتبديل</em></h2><div className="page-text">{settings.returns}</div></>}
      </main>

      <footer><div className="wrap"><div className="cols">
        <div><h4>bagsho — باغشو</h4><p>حقائب وعطور وساعات، السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة.</p></div>
        <div><h4>معلومات</h4>
          <button className="link" onClick={() => setView('custom')}>طلب خاص</button>
          <button className="link" onClick={() => setView('about')}>من نحن</button>
          <button className="link" onClick={() => setView('returns')}>سياسة الاسترجاع والتبديل</button>
        </div>
        <div><h4>تواصل معنا</h4>
          <a href={waLink(settings.whatsappIntro)} target="_blank" rel="noreferrer">واتساب المتجر</a><br />
          <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer">إنستغرام @{settings.instagram}</a>
        </div>
      </div></div></footer>
      <a className="wa-float" href={waLink(settings.whatsappIntro)} target="_blank" rel="noreferrer">واتساب</a>

      {selected && <ProductSheet p={selected} settings={settings} onClose={() => setSelected(null)}
        onAdd={(opts) => { addToCart(selected.id, opts); setSelected(null); setSheet('cart'); }} wa={productWa(selected)} />}
      {sheet === 'cart' && (
        <Sheet title="سلة التسوق" onClose={() => setSheet('none')}>
          {cartDetailed.length === 0 ? <div className="empty">سلتك فارغة.</div> : <>
            {cartDetailed.map(({ line, product }) => (
              <div className="cart-line" key={line.key ?? line.id}>
                <img src={asset(product.image)} alt="" />
                <div style={{ flex: 1 }}><strong>{product.name}</strong>{lineOptions(line) && <div className="stock">{lineOptions(line)}</div>}<div className="price">{fmt((product.price + lineExtra(line)) * line.qty)}</div></div>
                <div className="qty">
                  <button onClick={() => setCart(cart.map((l) => (l.key ?? l.id) === (line.key ?? line.id) ? { ...l, qty: l.qty + 1 } : l))}>+</button>
                  <span>{line.qty}</span>
                  <button onClick={() => setCart(cart.map((l) => (l.key ?? l.id) === (line.key ?? line.id) ? { ...l, qty: l.qty - 1 } : l).filter((l) => l.qty > 0))}>−</button>
                </div>
              </div>
            ))}
            <div className="notice">التوصيل مشمول بالسعر لدمشق وريفها والشحن لباقي المحافظات المشمولة، ولا تُضاف رسوم توصيل عند إتمام الطلب.</div>
            <div className="total"><span>الإجمالي</span><span>{fmt(cartTotal)}</span></div>
            <button className="btn" style={{ width: '100%' }} onClick={() => setSheet('checkout')}>إتمام الطلب</button>
          </>}
        </Sheet>
      )}
      {sheet === 'checkout' && (
        <Checkout settings={settings} total={cartTotal}
          items={cartDetailed.map(({ line, product }) => ({ productId: product.id, name: product.name, price: product.price, qty: line.qty, options: lineOptions(line) || undefined, extra: lineExtra(line) || undefined }))}
          onClose={() => setSheet('cart')} onSubmit={submitOrder} />
      )}
      {sheet === 'done' && lastOrder && (
        <Sheet title="تم استلام طلبك" onClose={() => setSheet('none')}>
          <div className="success"><div className="big">✓</div>
            <p>شكرًا {lastOrder.customerName}. رقم طلبك <strong>{lastOrder.id}</strong> والإجمالي <strong>{fmt(lastOrder.total)}</strong>.</p>
            <p>سنؤكد الطلب معك عبر واتساب قبل الشحن. {lastOrder.paymentMethod === 'cod' ? 'الدفع عند الاستلام.' : 'سنراجع إثبات تحويل شام كاش ونؤكد الدفع.'}</p>
            <a className="btn dark" href={waLink(`مرحبًا bagsho، أنا ${lastOrder.customerName}، أرسلت الطلب ${lastOrder.id} بإجمالي ${fmt(lastOrder.total)} إلى ${lastOrder.governorate}. بانتظار التأكيد.`)} target="_blank" rel="noreferrer">تأكيد الطلب عبر واتساب</a>
          </div>
        </Sheet>
      )}
    </>
  );
}

function CustomRequest({ products, settings, waLink, onAdd }: {
  products: Product[]; settings: Settings; waLink: (t: string) => string;
  onAdd: (id: string, opts: { giftWrap?: boolean; customName?: string; customNote?: string }) => void;
}) {
  const [type, setType] = useState('تغليف هدية');
  const [productId, setProductId] = useState('');
  const [customName, setCustomName] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<{ name: string; dataUrl: string } | null>(null);
  const fee = (type === 'تغليف هدية' ? settings.giftWrapFee : 0) + (customName.trim() ? settings.customNameFee : 0);
  return <>
    <h2 className="section">طلب <em>خاص</em></h2>
    <div className="page-text" style={{ maxWidth: 720 }}>
      <p style={{ lineHeight: 1.9 }}>هالقسم لطلبك الخاص لحاله: تغليف هدية، اسم مخصص على قارورة عطر أو منتج، بطاقة إهداء، أو أي تفصيل ثاني ببالك. اختر المنتج المرتبط إن وجد، واكتب التفاصيل، وضيف الطلب لسلتك حتى يوصلنا مع طلبك ونؤكده معك واتساب قبل التنفيذ والشحن.</p>
      <div className="field"><label>نوع الطلب الخاص</label>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option>تغليف هدية</option><option>اسم مخصص</option><option>بطاقة إهداء</option><option>طلب آخر</option>
        </select></div>
      <div className="field"><label>المنتج المرتبط (اختياري)</label>
        <select value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">بدون منتج محدد</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} — {fmt(p.price)}</option>)}
        </select></div>
      <div className="field"><label>الاسم المخصص{settings.customNameFee > 0 ? ` (+${fmt(settings.customNameFee)})` : ''}</label>
        <input value={customName} maxLength={40} placeholder="مثال: اسم على قارورة العطر" onChange={(e) => setCustomName(e.target.value)} /></div>
      <div className="field"><label>تفاصيل طلبك الخاص</label>
        <textarea rows={4} maxLength={500} value={details} placeholder="لون التغليف، نص بطاقة الإهداء، مكان الاسم، أي تفصيل آخر…" onChange={(e) => setDetails(e.target.value)} /></div>
      <div className="field"><label>صورة المنتج أو مثال لطلبك (اختياري)</label>
        <input type="file" accept="image/*" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          if (f.size > 2_500_000) { setError('حجم الصورة كبير، اختر صورة أصغر من 2.5MB.'); return; }
          const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); });
          setPhoto({ name: f.name, dataUrl }); setError('');
        }} />
        {photo && <><img src={photo.dataUrl} alt="صورة الطلب الخاص" style={{ maxWidth: 220, borderRadius: 12, marginTop: 10 }} />
        <p className="stock">أرسل هالصورة نفسها واتساب بالزر تحت حتى توصلنا مع طلبك.</p></>}
      </div>
      <a className="wa-btn" style={{ display: 'inline-block', marginBottom: 14 }} target="_blank" rel="noreferrer"
        href={waLink(`${settings.whatsappIntro}\n\nعندي طلب خاص: ${type}${customName.trim() ? ` — اسم مخصص: ${customName.trim()}` : ''}${details.trim() ? `\nالتفاصيل: ${details.trim()}` : ''}${photo ? '\nسأرفق صورة المنتج بهذه المحادثة.' : ''}`)}>
        أرسل صورة المنتج وطلبك واتساب</a>
      {type === 'تغليف هدية' && <div className="notice">رسوم تغليف الهدية: {settings.giftWrapFee > 0 ? fmt(settings.giftWrapFee) : 'مجاني حاليًا'}.</div>}
      {error && <p className="error">{error}</p>}
      <div className="total"><span>رسوم الطلب الخاص</span><span>{fee > 0 ? fmt(fee) : 'مجاني'}</span></div>
      <button className="btn" style={{ width: '100%' }} onClick={() => {
        if (!details.trim() && !customName.trim() && type !== 'تغليف هدية') { setError('اكتب تفاصيل طلبك الخاص أو الاسم المخصص.'); return; }
        onAdd(productId || 'custom-request', { giftWrap: type === 'تغليف هدية', customName, customNote: `${type}${details.trim() ? ': ' + details.trim() : ''}${photo ? ' — صورة مرفقة واتساب' : ''}` });
      }}>ضيف الطلب الخاص للسلة</button>
    </div>
  </>;
}

function mapProduct(r: Record<string, unknown>): Product {
  return { id: String(r.id), name: String(r.name), category: String(r.category), price: Number(r.price),
    compareAt: r.compare_at ? Number(r.compare_at) : undefined, stock: Number(r.stock ?? 0),
    image: String(r.image_url ?? ''), images: (r.images as string[]) ?? undefined,
    description: String(r.description ?? ''), active: Boolean(r.active), placeholder: Boolean(r.placeholder) };
}
function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="overlay" onClick={onClose}><div className="sheet" onClick={(e) => e.stopPropagation()}>
    <button className="close" onClick={onClose} aria-label="إغلاق">✕</button><h2>{title}</h2>{children}</div></div>;
}
function ProductSheet({ p, settings, onClose, onAdd, wa }: { p: Product; settings: Settings; onClose: () => void; onAdd: (o: { giftWrap?: boolean; customName?: string; customNote?: string }) => void; wa: string }) {
  const imgs = p.images?.length ? p.images : [p.image];
  const [img, setImg] = useState(imgs[0]);
  const [giftWrap, setGiftWrap] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customNote, setCustomNote] = useState('');
  return <Sheet title={p.category} onClose={onClose}>
    <img className="pimg" src={asset(img)} alt={p.name} />
    {imgs.length > 1 && <div className="thumbs">{imgs.map((i) => <img key={i} src={i} alt="" className={i === img ? 'on' : ''} onClick={() => setImg(i)} />)}</div>}
    {p.placeholder && <div className="notice" style={{ marginTop: 12 }}>صورة المنتج الحقيقية قيد التجهيز، تواصل واتساب لرؤية المنتج قبل الطلب.</div>}
    <h2 style={{ marginTop: 16 }}>{p.name}</h2>
    <div className="prices"><span className="price" style={{ fontSize: 24 }}>{fmt(p.price)}</span>
      {p.compareAt && p.compareAt > p.price && <><span className="compare">{fmt(p.compareAt)}</span><span className="disc">خصم {discount(p)}%</span></>}</div>
    <p style={{ lineHeight: 1.9 }}>{p.description}</p>
    <div style={{ display: 'flex', gap: 10 }}>
      <button className="btn" style={{ flex: 1 }} disabled={p.stock <= 0} onClick={() => onAdd({ giftWrap, customName, customNote })}>أضف للسلة</button>
      <a className="wa-btn" href={wa} target="_blank" rel="noreferrer">اطلب واتساب</a>
    </div>
  </Sheet>;
}

function Checkout({ settings, total, items, onClose, onSubmit }: {
  settings: Settings; total: number; items: Order['items']; onClose: () => void; onSubmit: (o: Order) => Promise<void>;
}) {
  const [form, setForm] = useState({ name: '', phone: '', governorate: 'دمشق', address: '', notes: '', payment: 'cod' as 'cod' | 'shamcash', proofRef: '' });
  const [proof, setProof] = useState<{ name: string; dataUrl: string } | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [waConfirm, setWaConfirm] = useState(false); const [trap, setTrap] = useState('');
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  async function handleFile(file?: File) {
    if (!file) return;
    if (file.size > 2_500_000) { setError('حجم صورة الإثبات كبير، اختر صورة أصغر من 2.5MB.'); return; }
    const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(file); });
    setProof({ name: file.name, dataUrl });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const phone = form.phone.replace(/[\s-]/g, '');
    if (trap) { setError('تعذر إرسال الطلب.'); return; }
    if (!/^09\d{8}$/.test(phone) && !/^\+?9639\d{8}$/.test(phone)) { setError('أدخل رقم هاتف سوري صحيح يبدأ بـ 09.'); return; }
    const norm = phone.replace(/\D/g, '').replace(/^963/, '0');
    const blocked = settings.blockedPhones.split(/[\n,;]/).map((x) => x.replace(/\D/g, '').replace(/^963/, '0')).filter(Boolean);
    if (blocked.includes(norm)) { setError('تعذر قبول طلب بهذا الرقم، تواصل معنا واتساب.'); return; }
    if (!waConfirm) { setError('أكّد أن الرقم يعمل على واتساب حتى نؤكد طلبك قبل الشحن.'); return; }
    try {
      const log = JSON.parse(localStorage.getItem('bagsho-order-log') ?? '[]') as { phone: string; at: number }[];
      const recent = log.filter((x) => Date.now() - x.at < 86400000);
      if (recent.filter((x) => x.phone === norm).length >= 3) { setError('وصلت للحد اليومي للطلبات بهذا الرقم، تواصل معنا واتساب لأي طلب إضافي.'); return; }
      localStorage.setItem('bagsho-order-log', JSON.stringify([...recent, { phone: norm, at: Date.now() }]));
    } catch { /* ignore */ }
    if (form.payment === 'shamcash' && !proof && !form.proofRef.trim()) { setError('ارفع صورة إثبات تحويل شام كاش أو أدخل رقم العملية.'); return; }
    setBusy(true);
    try {
      await onSubmit({
        id: 'BG-' + Date.now().toString(36).toUpperCase(), createdAt: new Date().toISOString(),
        customerName: form.name.trim(), phone, governorate: form.governorate, address: form.address.trim(),
        notes: form.notes.trim(), items, total, paymentMethod: form.payment,
        paymentStatus: form.payment === 'shamcash' ? 'pending_review' : 'unpaid', status: 'new',
        proofName: proof?.name ?? (form.proofRef ? `رقم عملية: ${form.proofRef}` : undefined),
        proofDataUrl: proof?.dataUrl,
      });
    } catch (err) { setError(err instanceof Error ? err.message : 'حدث خطأ، حاول مرة أخرى.'); setBusy(false); }
  }
  return <Sheet title="إتمام الطلب" onClose={onClose}>
    <form onSubmit={submit}>
      <div className="row2">
        <div className="field"><label>الاسم الكامل</label><input required value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div className="field"><label>رقم الهاتف (واتساب)</label><input required dir="ltr" style={{ textAlign: 'right' }} placeholder="09xxxxxxxx" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
      </div>
      <div className="row2">
        <div className="field"><label>المحافظة</label>
          <select value={form.governorate} onChange={(e) => set('governorate', e.target.value)}>
            {GOVERNORATES.map((g) => <option key={g}>{g}</option>)}
          </select></div>
        <div className="field"><label>العنوان بالتفصيل</label><input required value={form.address} onChange={(e) => set('address', e.target.value)} /></div>
      </div>
      <input value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', opacity: 0, height: 0, pointerEvents: 'none' }} />
      <label className="switch"><input type="checkbox" checked={waConfirm} onChange={(e) => setWaConfirm(e.target.checked)} /> أؤكد أن هذا الرقم يعمل على واتساب لاستلام تأكيد الطلب قبل الشحن</label>
      <div className="field" style={{ marginTop: 10 }}><label>ملاحظات (اختياري)</label><textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} /></div>
      <div className="field"><label>طريقة الدفع</label>
        <select value={form.payment} onChange={(e) => set('payment', e.target.value)}>
          <option value="cod">الدفع عند الاستلام</option>
          <option value="shamcash">تحويل شام كاش</option>
        </select></div>
      {form.payment === 'shamcash' && <>
        <div className="notice">حوّل مبلغ <strong>{fmt(total)}</strong> عبر شام كاش{settings.shamCashAccount ? <> إلى الحساب: <strong dir="ltr">{settings.shamCashAccount}</strong></> : ' إلى حساب المتجر (اطلبه عبر واتساب إن لم يظهر هنا)'}، ثم ارفع صورة الإثبات أو أدخل رقم العملية. لن يُشحن الطلب قبل تأكيد الدفع.</div>
        <div className="field"><label>صورة إثبات التحويل</label><input type="file" accept="image/*" onChange={(e) => handleFile(e.target.files?.[0])} /></div>
        <div className="field"><label>أو رقم عملية التحويل</label><input value={form.proofRef} onChange={(e) => set('proofRef', e.target.value)} /></div>
      </>}
      <div className="notice">السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة. إن كانت محافظتك غير مشمولة حاليًا سنخبرك عند تأكيد الطلب عبر واتساب قبل أي دفع أو شحن.</div>
      {error && <p className="error">{error}</p>}
      <div className="total"><span>الإجمالي</span><span>{fmt(total)}</span></div>
      <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'جارٍ إرسال الطلب…' : 'تأكيد الطلب'}</button>
    </form>
  </Sheet>;
}

function Admin({ products, orders, settings, onProducts, onOrders, onSettings, onExit, waLink }: {
  products: Product[]; orders: Order[]; settings: Settings;
  onProducts: (p: Product[]) => void; onOrders: (o: Order[]) => void; onSettings: (s: Settings) => void;
  onExit: () => void; waLink: (t: string) => string;
}) {
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [tab, setTab] = useState<'orders' | 'products' | 'settings'>('orders');
  const [msg, setMsg] = useState('');
  const [draft, setDraft] = useState<Product | null>(null);
  const [localSettings, setLocalSettings] = useState(settings);
  const [recovery] = useState(() => typeof window !== 'undefined' && window.location.hash.includes('type=recovery'));
  const [newPassword, setNewPassword] = useState('');
  async function resetPassword(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const sb = getSupabase(); if (!sb) return;
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) { setMsg('تعذر تعيين كلمة المرور، اطلب رابط استرداد جديدًا.'); return; }
    window.history.replaceState(null, '', window.location.pathname + '#admin');
    setMsg('عُيّنت كلمة المرور الجديدة. سجّل دخولك بها الآن.');
    await sb.auth.signOut();
  }

  async function login(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { setMsg('بيانات الدخول غير صحيحة.'); return; }
      const { data } = await sb.from('orders').select('*').order('created_at', { ascending: false });
      if (data) onOrders(data.map(mapOrder));
    } else if (password !== 'bagsho-admin') { setMsg('كلمة مرور الوضع التجريبي غير صحيحة.'); return; }
    setAuthed(true);
  }
  if (!authed) return (
    <div className="admin"><div className="panel" style={{ maxWidth: 440, margin: '8vh auto' }}>
      <h1>لوحة تحكم bagsho</h1>
      <p>{recovery ? 'عيّن كلمة مرور جديدة للوحة التحكم.' : supabaseConfigured ? 'سجّل دخولك بحساب المدير.' : 'الوضع التجريبي المحلي.'}</p>
      {recovery && <form onSubmit={resetPassword}>
        <div className="field"><label>كلمة المرور الجديدة</label><input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
        {msg && <p className="error">{msg}</p>}
        <button className="btn" style={{ width: '100%' }}>تعيين كلمة المرور</button>
      </form>}
      <form onSubmit={login}>
        {supabaseConfigured && <div className="field"><label>البريد الإلكتروني</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
        <div className="field"><label>كلمة المرور</label><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {msg && <p className="error">{msg}</p>}
        <button className="btn" style={{ width: '100%' }}>دخول</button>
      </form>
      <button className="btn ghost" style={{ width: '100%', marginTop: 10 }} onClick={onExit}>عودة للمتجر</button>
    </div></div>
  );

  async function syncProduct(p: Product) {
    const sb = getSupabase(); if (!sb) return;
    await sb.from('products').upsert({ id: p.id, name: p.name, category: p.category, price: p.price, compare_at: p.compareAt ?? null, stock: p.stock, image_url: p.image, images: p.images ?? null, description: p.description, active: p.active, placeholder: Boolean(p.placeholder) });
  }
  async function syncOrder(o: Order) {
    const sb = getSupabase(); if (!sb) return;
    await sb.from('orders').update({ status: o.status, payment_status: o.paymentStatus }).eq('id', o.id);
  }
  const updateOrder = (id: string, patch: Partial<Order>) => {
    const next = orders.map((o) => (o.id === id ? { ...o, ...patch } : o));
    onOrders(next); const changed = next.find((o) => o.id === id); if (changed) syncOrder(changed);
  };
  const saveDraft = () => {
    if (!draft) return;
    const exists = products.some((p) => p.id === draft.id);
    onProducts(exists ? products.map((p) => (p.id === draft.id ? draft : p)) : [draft, ...products]);
    syncProduct(draft); setDraft(null); setMsg('حُفظ المنتج.');
  };
  return (
    <div className="admin">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <h1>لوحة تحكم bagsho</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn ghost" onClick={async () => { if ('Notification' in window) { const r = await Notification.requestPermission(); setMsg(r === 'granted' ? 'إشعارات المتصفح مفعّلة على هذا الجهاز.' : 'لم تُفعّل الإشعارات.'); } }}>تفعيل إشعارات الطلبات</button>
          <button className="btn dark" onClick={onExit}>عرض المتجر</button>
        </div>
      </div>
      <p className="pill">{supabaseConfigured ? 'متصل بـ Supabase' : 'وضع تجريبي محلي — البيانات على هذا الجهاز فقط'}</p>
      {msg && <div className="notice" style={{ marginTop: 12 }}>{msg}</div>}
      <div className="tabs">
        <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>الطلبات ({orders.length})</button>
        <button className={tab === 'products' ? 'on' : ''} onClick={() => setTab('products')}>المنتجات</button>
        <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>الإعدادات والصفحات</button>
      </div>

      {tab === 'orders' && (orders.length === 0 ? <div className="empty">لا توجد طلبات بعد.</div> : orders.map((o) => (
        <div className="panel" key={o.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{o.id} — {o.customerName}</strong><span className="pill">{statusAr[o.status]}</span>
          </div>
          <p>{new Date(o.createdAt).toLocaleString('ar-SY')} — {o.governorate}، {o.address}<br />
            الهاتف: <span dir="ltr">{o.phone}</span>{o.notes ? ` — ملاحظات: ${o.notes}` : ''}</p>
          <ul>{o.items.map((i, ix) => <li key={ix}>{i.name} × {i.qty} — {fmt((i.price + (i.extra ?? 0)) * i.qty)}{i.options ? <><br /><span className="pill">{i.options}</span></> : null}</li>)}</ul>
          <p><strong>الإجمالي: {fmt(o.total)}</strong> — {o.paymentMethod === 'cod' ? 'الدفع عند الاستلام' : 'شام كاش'} — <span className="pill">{payAr[o.paymentStatus]}</span>
            {o.proofName ? ` — الإثبات: ${o.proofName}` : ''}</p>
          {o.proofDataUrl && <img src={o.proofDataUrl} alt="إثبات تحويل شام كاش" style={{ maxWidth: 280, borderRadius: 12 }} />}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <select value={o.status} onChange={(e) => updateOrder(o.id, { status: e.target.value as Order['status'] })}>
              {Object.entries(statusAr).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {o.paymentMethod === 'shamcash' && o.paymentStatus !== 'paid' &&
              <button className="btn" onClick={() => updateOrder(o.id, { paymentStatus: 'paid' })}>تأكيد دفع شام كاش</button>}
            {o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' &&
              <button className="btn ghost" onClick={() => updateOrder(o.id, { paymentStatus: 'paid' })}>تأكيد الاستلام والدفع</button>}
            <a className="wa-btn" target="_blank" rel="noreferrer"
              href={`https://wa.me/${o.phone.startsWith('09') ? '963' + o.phone.slice(1) : o.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`مرحبًا ${o.customerName}، معك متجر bagsho بخصوص طلبك ${o.id} بإجمالي ${fmt(o.total)}. نؤكد الطلب قبل الشحن، هل العنوان صحيح؟`)}`}>واتساب الزبون</a>
          </div>
        </div>
      )))}

      {tab === 'products' && <>
        <button className="btn" onClick={() => setDraft({ id: 'p-' + Date.now().toString(36), name: '', category: 'حقائب نسائية', price: 0, stock: 10, image: '/images/bagsho-logo-icon.jpg', description: '', active: true })}>+ منتج جديد</button>
        <div className="panel" style={{ marginTop: 14, overflowX: 'auto' }}><table>
          <thead><tr><th>المنتج</th><th>السعر</th><th>قبل الخصم</th><th>المخزون</th><th>ظاهر</th><th></th></tr></thead>
          <tbody>{products.map((p) => <tr key={p.id}>
            <td>{p.name}</td><td>{fmt(p.price)}</td><td>{p.compareAt ? fmt(p.compareAt) : '—'}</td><td>{p.stock}</td>
            <td>{p.active ? 'نعم' : 'لا'}</td>
            <td><button className="btn ghost" onClick={() => setDraft({ ...p })}>تعديل</button></td></tr>)}
          </tbody></table></div>
        {draft && <div className="panel"><h3>{products.some((p) => p.id === draft.id) ? 'تعديل منتج' : 'منتج جديد'}</h3>
          <div className="field"><label>الاسم</label><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
          <div className="row2">
            <div className="field"><label>التصنيف</label><select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              {CATEGORIES.slice(1).concat(['حقائب رجالية', 'عطور رجالية', 'ساعات نسائية']).map((c) => <option key={c}>{c}</option>)}</select></div>
            <div className="field"><label>المخزون</label><input type="number" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })} /></div>
            <div className="field"><label>السعر (ل.س)</label><input type="number" value={draft.price} onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })} /></div>
            <div className="field"><label>السعر قبل الخصم (اختياري)</label><input type="number" value={draft.compareAt ?? ''} onChange={(e) => setDraft({ ...draft, compareAt: e.target.value ? Number(e.target.value) : undefined })} /></div>
          </div>
          <div className="field"><label>رابط الصورة</label><input dir="ltr" value={draft.image.startsWith('data:') ? '' : draft.image} placeholder="/images/… أو https://…" onChange={(e) => setDraft({ ...draft, image: e.target.value, placeholder: false })} /></div>
          <div className="field"><label>أو ارفع صورة</label><input type="file" accept="image/*" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const sb = getSupabase();
            if (sb) {
              const path = `${draft.id}-${Date.now()}-${f.name}`;
              const { error } = await sb.storage.from('product-images').upload(path, f, { upsert: true });
              if (!error) { const { data } = sb.storage.from('product-images').getPublicUrl(path); setDraft({ ...draft, image: data.publicUrl, placeholder: false }); return; }
            }
            const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); });
            setDraft({ ...draft, image: dataUrl, placeholder: false });
          }} /></div>
          <div className="field"><label>الوصف</label><textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
          <label className="switch"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> ظاهر في المتجر</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button className="btn" onClick={saveDraft}>حفظ المنتج</button>
            <button className="btn ghost" onClick={() => setDraft(null)}>إلغاء</button>
            {products.some((p) => p.id === draft.id) && <button className="btn ghost" style={{ color: 'var(--red)' }}
              onClick={async () => { onProducts(products.filter((p) => p.id !== draft.id)); const sb = getSupabase(); if (sb) await sb.from('products').delete().eq('id', draft.id); setDraft(null); }}>حذف</button>}
          </div>
        </div>}
      </>}

      {tab === 'settings' && <div className="panel">
        <div className="row2">
          <div className="field"><label>رقم واتساب المتجر (دولي دون +)</label><input dir="ltr" value={localSettings.whatsapp} onChange={(e) => setLocalSettings({ ...localSettings, whatsapp: e.target.value })} /></div>
          <div className="field"><label>إنستغرام</label><input dir="ltr" value={localSettings.instagram} onChange={(e) => setLocalSettings({ ...localSettings, instagram: e.target.value })} /></div>
        </div>
        <div className="field"><label>حساب شام كاش لاستقبال التحويلات</label><input dir="ltr" value={localSettings.shamCashAccount} placeholder="رقم الحساب كما يظهر للزبون" onChange={(e) => setLocalSettings({ ...localSettings, shamCashAccount: e.target.value })} /></div>
        <div className="field"><label>رسالة واتساب التعريفية</label><textarea rows={4} value={localSettings.whatsappIntro} onChange={(e) => setLocalSettings({ ...localSettings, whatsappIntro: e.target.value })} /></div>
        <div className="field"><label>شريط الإعلان العلوي</label><input value={localSettings.announcement} onChange={(e) => setLocalSettings({ ...localSettings, announcement: e.target.value })} /></div>
        <div className="row2">
          <div className="field"><label>رسوم تغليف الهدية (ل.س، 0 = مجاني)</label><input type="number" value={localSettings.giftWrapFee} onChange={(e) => setLocalSettings({ ...localSettings, giftWrapFee: Number(e.target.value) })} /></div>
          <div className="field"><label>رسوم الاسم المخصص (ل.س، 0 = مجاني)</label><input type="number" value={localSettings.customNameFee} onChange={(e) => setLocalSettings({ ...localSettings, customNameFee: Number(e.target.value) })} /></div>
        </div>
        <div className="field"><label>أرقام محظورة من الطلب (رقم بكل سطر)</label><textarea rows={3} dir="ltr" value={localSettings.blockedPhones} placeholder="09xxxxxxxx" onChange={(e) => setLocalSettings({ ...localSettings, blockedPhones: e.target.value })} /></div>
        <label className="switch"><input type="checkbox" checked={localSettings.priceOverImage} onChange={(e) => setLocalSettings({ ...localSettings, priceOverImage: e.target.checked })} /> إظهار السعر فوق صورة المنتج</label>
        <div className="field" style={{ marginTop: 14 }}><label>صفحة من نحن</label><textarea rows={5} value={localSettings.about} onChange={(e) => setLocalSettings({ ...localSettings, about: e.target.value })} /></div>
        <div className="field"><label>سياسة الاسترجاع والتبديل</label><textarea rows={7} value={localSettings.returns} onChange={(e) => setLocalSettings({ ...localSettings, returns: e.target.value })} /></div>
        <button className="btn" onClick={async () => {
          onSettings(localSettings);
          const sb = getSupabase();
          if (sb) await sb.from('settings').upsert({ id: 1, whatsapp: localSettings.whatsapp, instagram: localSettings.instagram, sham_cash_account: localSettings.shamCashAccount, announcement: localSettings.announcement, price_over_image: localSettings.priceOverImage, about: localSettings.about, returns_policy: localSettings.returns, gift_wrap_fee: localSettings.giftWrapFee, custom_name_fee: localSettings.customNameFee, blocked_phones: localSettings.blockedPhones, whatsapp_intro: localSettings.whatsappIntro });
          setMsg('حُفظت الإعدادات.');
        }}>حفظ الإعدادات</button>
        <p>تنبيه بريدي عند كل طلب جديد: فعّل Edge Function المرفقة (supabase/functions/notify-order) مع Resend المجاني كما في README. إشعارات المتصفح تعمل من زر «تفعيل إشعارات الطلبات» على جهازك.</p>
      </div>}
    </div>
  );
}
function mapOrder(r: Record<string, unknown>): Order {
  return { id: String(r.id), createdAt: String(r.created_at), customerName: String(r.customer_name), phone: String(r.phone),
    governorate: String(r.governorate), address: String(r.address), notes: String(r.notes ?? ''),
    items: (r.items as Order['items']) ?? [], total: Number(r.total),
    paymentMethod: r.payment_method as Order['paymentMethod'], paymentStatus: r.payment_status as Order['paymentStatus'],
    status: r.status as Order['status'], proofName: r.proof_name ? String(r.proof_name) : undefined };
}
