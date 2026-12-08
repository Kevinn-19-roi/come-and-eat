-- Rollout order: apply after the app stops reading the unrestricted restaurant
-- record. Keep existing write permissions and row policies unchanged.
revoke select on public.restaurants from public, anon, authenticated;
revoke select (whatsapp) on public.restaurants from public, anon, authenticated;
grant select (
  id, name, slug, description, logo_path, cover_path, phone, email, address,
  commune, latitude, longitude, maps_url, timezone, average_prep_minutes,
  delivery_available, pickup_available, operating_status, validation_status,
  rejection_reason, created_at, updated_at, is_official, archived_at,
  suspension_reason, accepts_messages, whatsapp_public
) on public.restaurants to anon, authenticated;
