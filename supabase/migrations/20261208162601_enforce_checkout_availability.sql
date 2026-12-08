-- Connect the existing admin switches to the database order entry point.
-- No customer records or setting values are changed by this migration.
create schema if not exists checkout_private;
revoke all on schema checkout_private from public, anon, authenticated;

create function checkout_private.enforce_order_availability()
returns trigger language plpgsql security invoker set search_path = pg_catalog, pg_temp as $$
declare settings jsonb;
begin
  select value into settings from public.site_settings where key = 'platform';
  if coalesce(settings->>'ordering_enabled','true') in ('false','off') then
    raise exception 'Les commandes sont momentanément indisponibles.';
  end if;
  if new.fulfillment = 'delivery' and coalesce(settings->>'delivery_enabled','true') in ('false','off') then
    raise exception 'La livraison est momentanément indisponible.';
  end if;
  if new.fulfillment = 'pickup' and coalesce(settings->>'pickup_enabled','true') in ('false','off') then
    raise exception 'Le retrait est momentanément indisponible.';
  end if;
  return new;
end $$;

create trigger enforce_order_availability_before_insert
  before insert on public.orders for each row
  execute function checkout_private.enforce_order_availability();

-- Keep the restaurant-hours guard and honor its delivery/pickup settings too.
create or replace function public.enforce_restaurant_ordering_on_new_order()
returns trigger language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  status jsonb := public.get_restaurant_ordering_status(new.restaurant_id, now());
  mode public.fulfillment_type;
  allowed boolean;
begin
  if not coalesce((status->>'can_order')::boolean,false) then
    raise exception '% est actuellement fermé et ne peut pas accepter cette commande.',coalesce(status->>'restaurant_name','Ce restaurant');
  end if;
  select fulfillment into mode from public.orders where id = new.order_id;
  select case when mode = 'delivery' then delivery_available else pickup_available end into allowed
    from public.restaurants where id = new.restaurant_id;
  if not coalesce(allowed,false) then
    raise exception '% ne propose pas ce mode de réception.', coalesce(status->>'restaurant_name','Ce restaurant');
  end if;
  return new;
end $$;

-- These functions are for signed-in staff only; their own role checks stay intact.
revoke execute on function
  public.admin_confirm_manual_payment(uuid),
  public.admin_dashboard_counts(),
  public.admin_delete_product_if_unused(uuid),
  public.admin_list_users(text,integer,integer),
  public.admin_manage_restaurant_member(uuid,uuid,public.restaurant_member_role,text),
  public.admin_set_user_role(uuid,public.app_role),
  public.approve_seller_application(uuid),
  public.confirm_cash_collection(uuid),
  public.review_seller_application(uuid,public.seller_application_status,text),
  public.vendor_update_restaurant_order_status(uuid,public.restaurant_order_status)
from public, anon;

grant execute on function
  public.admin_confirm_manual_payment(uuid),
  public.admin_dashboard_counts(),
  public.admin_delete_product_if_unused(uuid),
  public.admin_list_users(text,integer,integer),
  public.admin_manage_restaurant_member(uuid,uuid,public.restaurant_member_role,text),
  public.admin_set_user_role(uuid,public.app_role),
  public.approve_seller_application(uuid),
  public.confirm_cash_collection(uuid),
  public.review_seller_application(uuid,public.seller_application_status,text),
  public.vendor_update_restaurant_order_status(uuid,public.restaurant_order_status)
to authenticated;

alter function public.slugify(text) set search_path = pg_catalog, pg_temp;
alter function public.set_updated_at() set search_path = pg_catalog, pg_temp;
alter function public.set_restaurant_slug() set search_path = pg_catalog, pg_temp;
alter function public.set_category_slug() set search_path = pg_catalog, pg_temp;
alter function public.set_cuisine_type_slug() set search_path = pg_catalog, pg_temp;
alter function public.set_product_generated_fields() set search_path = pg_catalog, pg_temp;
