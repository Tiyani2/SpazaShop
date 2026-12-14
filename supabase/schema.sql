-- SpazaShop Supabase schema
-- Run once in the Supabase SQL Editor. The app uses Supabase Auth and
-- row-level security; never put a service-role key in the browser.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  sku text,
  category text not null default 'General',
  unit text not null default 'units',
  stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer not null default 5
    check (low_stock_threshold >= 0),
  cost_price numeric(12, 2) check (cost_price is null or cost_price >= 0),
  selling_price numeric(12, 2)
    check (selling_price is null or selling_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists products_owner_sku_unique
  on public.products (user_id, lower(sku))
  where sku is not null and btrim(sku) <> '';

create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  movement_type text not null
    check (movement_type in ('received', 'dispatched', 'sale')),
  quantity integer not null check (quantity > 0),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sale_id uuid not null references public.sales (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists movements_owner_created_idx
  on public.movements (user_id, created_at desc);
create index if not exists sales_owner_created_idx
  on public.sales (user_id, created_at desc);
create index if not exists sale_items_owner_sale_idx
  on public.sale_items (user_id, sale_id);

alter table public.products enable row level security;
alter table public.movements enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;

drop policy if exists "Owners can read their products" on public.products;
create policy "Owners can read their products"
  on public.products for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Owners can add their products" on public.products;
create policy "Owners can add their products"
  on public.products for insert to authenticated
  with check (user_id = (select auth.uid()) and stock = 0);
drop policy if exists "Owners can edit product details" on public.products;
create policy "Owners can edit product details"
  on public.products for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "Owners can delete their products" on public.products;
create policy "Owners can delete their products"
  on public.products for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Owners can read their movements" on public.movements;
create policy "Owners can read their movements"
  on public.movements for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Owners can read their sales" on public.sales;
create policy "Owners can read their sales"
  on public.sales for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Owners can read their sale items" on public.sale_items;
create policy "Owners can read their sale items"
  on public.sale_items for select to authenticated
  using (user_id = (select auth.uid()));

-- Product metadata may be created and edited directly through the client, but
-- stock cannot. Stock changes go through the atomic functions below.
revoke all on public.products, public.movements, public.sales, public.sale_items
  from anon, authenticated;
grant select, delete on public.products to authenticated;
grant insert (user_id, name, sku, category, unit, low_stock_threshold,
  cost_price, selling_price) on public.products to authenticated;
grant update (name, sku, category, unit, low_stock_threshold, cost_price,
  selling_price, updated_at) on public.products to authenticated;
grant select on public.movements, public.sales, public.sale_items
  to authenticated;

create or replace function public.apply_stock_movement_batch(
  p_items jsonb,
  p_type text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_item record;
  v_stock integer;
  v_product_name text;
begin
  if v_owner is null then
    raise exception 'Sign in before updating stock';
  end if;
  if p_type is null or p_type not in ('received', 'dispatched') then
    raise exception 'Movement type must be received or dispatched';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Add at least one product to the batch';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one product to the batch';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
    where item.product_id is null or item.quantity is null or item.quantity <= 0
  ) then
    raise exception 'Each product needs a valid positive whole-number quantity';
  end if;
  if exists (
    select item.product_id
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
    group by item.product_id
    having count(*) > 1
  ) then
    raise exception 'A product can only appear once in a batch';
  end if;

  -- Lock and validate every row before making any changes.
  for v_item in
    select item.product_id, item.quantity
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
    order by item.product_id
  loop
    select product.stock into v_stock
    from public.products as product
    where product.id = v_item.product_id and product.user_id = v_owner
    for update;
    if not found then
      raise exception 'A product in this batch could not be found';
    end if;
    if p_type = 'dispatched' and v_stock < v_item.quantity then
      raise exception 'A dispatch quantity is greater than available stock';
    end if;
  end loop;

  for v_item in
    select item.product_id, item.quantity
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
    order by item.product_id
  loop
    update public.products as product
    set stock = case
          when p_type = 'received' then product.stock + v_item.quantity
          else product.stock - v_item.quantity
        end,
        updated_at = now()
    where product.id = v_item.product_id and product.user_id = v_owner
    returning product.name into v_product_name;

    insert into public.movements (
      user_id, product_id, product_name, movement_type, quantity, note
    ) values (
      v_owner, v_item.product_id, v_product_name, p_type, v_item.quantity,
      nullif(btrim(p_note), '')
    );
  end loop;
end;
$$;

create or replace function public.record_sale(
  p_items jsonb,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_item record;
  v_stock integer;
  v_product_name text;
  v_sale_id uuid;
  v_total numeric(12, 2);
begin
  if v_owner is null then
    raise exception 'Sign in before recording a sale';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Add at least one product to the sale';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one product to the sale';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity integer, unit_price numeric
    )
    where item.product_id is null or item.quantity is null
       or item.quantity <= 0 or item.unit_price is null or item.unit_price < 0
  ) then
    raise exception 'Each sale line needs a valid quantity and non-negative price';
  end if;
  if exists (
    select item.product_id
    from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity integer, unit_price numeric
    )
    group by item.product_id
    having count(*) > 1
  ) then
    raise exception 'A product can only appear once in a sale';
  end if;

  -- Lock and validate the complete sale before creating the sale record.
  for v_item in
    select item.product_id, item.quantity, item.unit_price
    from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity integer, unit_price numeric
    )
    order by item.product_id
  loop
    select product.stock into v_stock
    from public.products as product
    where product.id = v_item.product_id and product.user_id = v_owner
    for update;
    if not found then
      raise exception 'A product in this sale could not be found';
    end if;
    if v_stock < v_item.quantity then
      raise exception 'A sale quantity is greater than available stock';
    end if;
  end loop;

  select round(sum(item.quantity * item.unit_price), 2)
  into v_total
  from jsonb_to_recordset(p_items) as item(
    product_id uuid, quantity integer, unit_price numeric
  );

  insert into public.sales (user_id, total_amount, note)
  values (v_owner, v_total, nullif(btrim(p_note), ''))
  returning id into v_sale_id;

  for v_item in
    select item.product_id, item.quantity, item.unit_price
    from jsonb_to_recordset(p_items) as item(
      product_id uuid, quantity integer, unit_price numeric
    )
    order by item.product_id
  loop
    update public.products as product
    set stock = product.stock - v_item.quantity,
        updated_at = now()
    where product.id = v_item.product_id and product.user_id = v_owner
    returning product.name into v_product_name;

    insert into public.sale_items (
      user_id, sale_id, product_id, product_name, quantity, unit_price,
      line_total
    ) values (
      v_owner, v_sale_id, v_item.product_id, v_product_name, v_item.quantity,
      v_item.unit_price, round(v_item.quantity * v_item.unit_price, 2)
    );
    insert into public.movements (
      user_id, product_id, product_name, movement_type, quantity, note
    ) values (
      v_owner, v_item.product_id, v_product_name, 'sale', v_item.quantity,
      nullif(btrim(p_note), '')
    );
  end loop;

  return v_sale_id;
end;
$$;

revoke all on function public.apply_stock_movement_batch(jsonb, text, text)
  from public, anon;
grant execute on function public.apply_stock_movement_batch(jsonb, text, text)
  to authenticated;
revoke all on function public.record_sale(jsonb, text) from public, anon;
grant execute on function public.record_sale(jsonb, text) to authenticated;
