alter table public.settings add column if not exists gift_wrap_fee integer not null default 0;
alter table public.settings add column if not exists custom_name_fee integer not null default 0;
alter table public.settings add column if not exists blocked_phones text not null default '';
alter table public.settings add column if not exists whatsapp_intro text not null default '';
