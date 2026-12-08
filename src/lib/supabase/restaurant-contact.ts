import 'server-only';
import type { createClient } from './server';

type Client = Awaited<ReturnType<typeof createClient>>;

// Restaurant pages may read these fields without a session. The WhatsApp
// number is read through narrowly scoped operations, not through this list.
export const restaurantPublicFields = 'id,name,slug,description,logo_path,cover_path,phone,email,address,commune,latitude,longitude,maps_url,timezone,average_prep_minutes,delivery_available,pickup_available,operating_status,validation_status,is_official,archived_at';
export const restaurantManagementFields = `${restaurantPublicFields},suspension_reason,accepts_messages,whatsapp_public` as const;

export async function getOperationalWhatsApp(db: Client, restaurantId: string): Promise<string | null> {
  const { data, error } = await db.rpc('restaurant_operational_whatsapp', { target: restaurantId });
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}
