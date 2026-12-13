-- مخطط قاعدة بيانات bagsho على Supabase (الخطة المجانية)
-- الصق هذا الملف كاملًا في Supabase > SQL Editor ثم Run.

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  price integer not null check (price >= 0),
  compare_at integer check (compare_at is null or compare_at >= 0),
  stock integer not null default 0,
  image_url text not null default '',
  images jsonb,
  description text not null default '',
  active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  customer_name text not null,
  phone text not null,
  governorate text not null,
  address text not null,
  notes text not null default '',
  items jsonb not null,
  total integer not null check (total >= 0),
  payment_method text not null check (payment_method in ('cod','shamcash')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending_review','paid')),
  status text not null default 'new' check (status in ('new','confirmed','preparing','shipped','delivered','cancelled')),
  proof_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id integer primary key check (id = 1),
  whatsapp text, instagram text, sham_cash_account text, announcement text,
  price_over_image boolean default true, about text, returns_policy text
);

-- جدول المديرين: أضف بريدك هنا بعد إنشاء حسابك في Authentication
create table if not exists public.admins (email text primary key);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = (auth.jwt() ->> 'email'));
$$;

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.settings enable row level security;
alter table public.admins enable row level security;

-- الزوار يقرؤون المنتجات الظاهرة والإعدادات فقط
create policy "public read active products" on public.products for select using (active = true or public.is_admin());
create policy "admin write products" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "public read settings" on public.settings for select using (true);
create policy "admin write settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());
-- الزوار ينشئون طلبًا فقط، ولا يقرؤون طلبات غيرهم؛ المدير يدير الكل
create policy "anyone creates order" on public.orders for insert with check (status = 'new');
create policy "admin manages orders" on public.orders for select using (public.is_admin());
create policy "admin updates orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes orders" on public.orders for delete using (public.is_admin());
create policy "admins read admins" on public.admins for select using (public.is_admin());

-- بيانات البداية: المنتجات الخمسة
insert into public.products (id,name,category,price,compare_at,stock,image_url,images,description,active,placeholder) values
('black-bag','حقيبة نسائية سوداء أنيقة — السعر شامل التوصيل','حقائب نسائية',2025,2648,1,'/images/bagsho-logo-icon.jpg',null,'حقيبة نسائية سوداء أنيقة. السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',true,true),
('white-bag','حقيبة نسائية بيضاء مبطنة بحزام سلسلة ووشاح بني — السعر شامل التوصيل','حقائب نسائية',3500,4500,10,'/images/white-bag-portrait-full-bg.jpg',null,'حقيبة نسائية بيضاء مبطنة بحزام سلسلة ووشاح بني. السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',true,false),
('watch','ساعة رجالية سوداء بحزام جلد — السعر شامل التوصيل','ساعات رجالية',2000,2600,10,'/images/watch-portrait-full-bg.jpg',null,'ساعة رجالية سوداء بحزام جلد. السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',true,false),
('al-tayoor','عطر الطيور AL TAYOOR — 100 مل — السعر شامل التوصيل','عطور نسائية',1500,2000,10,'/images/al-tayoor-portrait-full-bg.jpg',null,'عطر الطيور AL TAYOOR، أو دو بارفان 100 مل. السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',true,false),
('mousuf-wardi','عطر موصوف وردي MOUSUF WARDI — السعر شامل التوصيل','عطور نسائية',2000,2600,10,'/images/mousuf-wardi-portrait-full-bg.jpg','["/images/mousuf-wardi-portrait-full-bg.jpg","/images/mousuf-pouch-portrait-full-bg.jpg"]','عطر موصوف وردي MOUSUF WARDI مع كيسه القماشي الوردي. السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',true,false)
on conflict (id) do nothing;

insert into public.settings (id, whatsapp, instagram, announcement, price_over_image) values
(1,'963996885100','abdullah_deab77','السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل — الدفع عند الاستلام',true)
on conflict (id) do nothing;

-- التخزين: أنشئ من الواجهة (Storage) حاويتين:
-- 1) product-images عامة (Public) لصور المنتجات
-- 2) payment-proofs خاصة (Private) لإثباتات شام كاش
-- ثم نفّذ السياسات التالية بعد إنشاء الحاويتين:
-- create policy "public read product images" on storage.objects for select using (bucket_id = 'product-images');
-- create policy "admin write product images" on storage.objects for all using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
-- create policy "anyone uploads proof" on storage.objects for insert with check (bucket_id = 'payment-proofs');
-- create policy "admin reads proofs" on storage.objects for select using (bucket_id = 'payment-proofs' and public.is_admin());

-- صلاحيات الجداول (RLS وحده لا يكفي)
grant select on public.products, public.settings to anon;
grant insert on public.orders to anon;
grant select, insert, update, delete on public.products, public.orders, public.settings to authenticated;
grant select on public.admins to authenticated;
