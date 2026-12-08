"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import {retryEmailEvent,sendOrderStatusNotification,sendPaymentConfirmedNotifications} from "@/lib/notifications/service";
const value = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();
const checked = (form: FormData, name: string) => form.get(name) === "on";
const number = (form: FormData, name: string) =>
  Math.max(0, Number(value(form, name)) || 0);
async function adminDb() {
  await requireAdmin();
  return createClient();
}
export async function updateRestaurantAdmin(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const payload = {
    name: value(form, "name"),
    description: value(form, "description"),
    phone: value(form, "phone") || null,
    whatsapp: value(form, "whatsapp") || null,
    email: value(form, "email") || null,
    address: value(form, "address") || null,
    commune: value(form, "commune") || null,
    maps_url: value(form, "maps_url") || null,
    logo_path: value(form, "logo_path") || null,
    cover_path: value(form, "cover_path") || null,
    average_prep_minutes: number(form, "average_prep_minutes") || 25,
    delivery_available: checked(form, "delivery_available"),
    pickup_available: checked(form, "pickup_available"),
    operating_status: value(form, "operating_status"),
  };
  const { error } = await db.from("restaurants").update(payload).eq("id", id);
  if (error) throw error;
  const cuisines = form.getAll("cuisine_ids").map(String);
  await db.from("restaurant_cuisine_types").delete().eq("restaurant_id", id);
  if (cuisines.length) {
    const result = await db
      .from("restaurant_cuisine_types")
      .insert(
        cuisines.map((cuisine_type_id) => ({
          restaurant_id: id,
          cuisine_type_id,
        })),
      );
    if (result.error) throw result.error;
  }
  revalidatePath("/admin/restaurants");
  revalidatePath(`/admin/restaurants/${id}`);
}
export async function setRestaurantState(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const action = value(form, "action");
  if (!["suspend", "restore", "approve", "pause", "open", "archive", "unarchive"].includes(action)) throw new Error("INVALID_RESTAURANT_ACTION");
  const administrative = ["suspend", "restore", "approve"].includes(action);
  if (administrative && value(form, "confirmed") !== "yes") throw new Error("CONFIRMATION_REQUIRED");
  const reason = value(form, "reason");
  if (reason.length > 1000) throw new Error("INVALID_SUSPENSION_REASON");
  const current = await db.from("restaurants").select("validation_status,is_official,archived_at").eq("id", id).maybeSingle();
  if (current.error) throw current.error;
  if (!current.data || current.data.is_official) throw new Error("RESTAURANT_STATE_NOT_UPDATED");
  const targetStatus = action === "suspend" ? "suspended" : "approved";
  if (administrative && current.data.validation_status === targetStatus) redirect(`/admin/restaurants/${id}?saved=${action}`);
  if (administrative && (current.data.archived_at || current.data.validation_status !== (action === "suspend" ? "approved" : action === "restore" ? "suspended" : "pending_review"))) throw new Error("INVALID_RESTAURANT_TRANSITION");
  if (administrative) {
    const audit = await db.from("restaurant_validation_events").select("id").eq("restaurant_id", id).limit(1);
    if (audit.error) throw new Error("RESTAURANT_AUDIT_UNAVAILABLE");
  }
  const payload =
    action === "suspend"
      ? { validation_status: "suspended", suspension_reason: reason || null }
      : action === "approve" || action === "restore"
        ? { validation_status: "approved", suspension_reason: null }
        : action === "pause"
          ? { operating_status: "paused" }
          : action === "open"
            ? { operating_status: "open" }
            : action === "archive"
              ? {
                  archived_at: new Date().toISOString(),
                  operating_status: "closed",
                }
              : { archived_at: null };
  const { data, error } = await db
    .from("restaurants")
    .update(payload)
    .eq("id", id)
    .eq("is_official", false)
    .eq("validation_status", current.data.validation_status)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("RESTAURANT_STATE_NOT_UPDATED");
  revalidatePath("/admin/restaurants");
  revalidatePath(`/admin/restaurants/${id}`);
  redirect(`/admin/restaurants/${id}?saved=${encodeURIComponent(action)}`);
}
export async function moderateProduct(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const action = value(form, "action");
  const note = value(form, "note") || null;
  const payload =
    action === "hide"
      ? {
          hidden_by_admin: true,
          moderation_status: "hidden",
          moderation_note: note,
          availability: false,
        }
      : action === "show"
        ? {
            hidden_by_admin: false,
            moderation_status: "approved",
            moderation_note: null,
          }
        : action === "archive"
          ? { is_archived: true, availability: false }
          : action === "available"
            ? { availability: true }
            : action === "unavailable"
              ? { availability: false }
              : action === "flag"
                ? { moderation_status: "flagged", moderation_note: note }
                : { category_id: value(form, "category_id") };
  const { error } = await db.from("products").update(payload).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/products");
}
export async function deleteProductAdmin(form: FormData) {
  const db = await adminDb();
  const { error } = await db.rpc("admin_delete_product_if_unused", {
    target_product: value(form, "id"),
  });
  if (error) redirect(`/admin/products?deleted=history`);
  revalidatePath("/admin/products");
  redirect("/admin/products?deleted=success");
}
export async function saveCategory(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const payload = {
    name: value(form, "name"),
    description: value(form, "description") || null,
    image_path: value(form, "image_path") || null,
    sort_order: number(form, "sort_order"),
    is_active: checked(form, "is_active"),
  };
  const result = id
    ? await db.from("categories").update(payload).eq("id", id)
    : await db.from("categories").insert({ ...payload, slug: "" });
  if (result.error) throw result.error;
  revalidatePath("/admin/categories");
}
export async function archiveCategory(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const { count } = await db
    .from("products")
    .select("*", { count: "exact", head: true })
    .eq("category_id", id)
    .eq("is_archived", false);
  if (count) {
    await db
      .from("categories")
      .update({ is_active: false, archived_at: new Date().toISOString() })
      .eq("id", id);
  } else await db.from("categories").delete().eq("id", id);
  revalidatePath("/admin/categories");
}
export async function saveCuisineType(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const payload = {
    name: value(form, "name"),
    sort_order: number(form, "sort_order"),
    is_active: checked(form, "is_active"),
    archived_at: checked(form, "archived") ? new Date().toISOString() : null,
  };
  const result = id
    ? await db.from("cuisine_types").update(payload).eq("id", id)
    : await db.from("cuisine_types").insert({ ...payload, slug: "" });
  if (result.error) throw result.error;
  revalidatePath("/admin/cuisine-types");
}
export async function changeUserRole(form: FormData) {
  const admin = await requireAdmin();
  if (admin.role !== "super_admin")
    throw new Error("Seul un super administrateur peut modifier les rôles.");
  const db = await createClient();
  const { error } = await db.rpc("admin_set_user_role", {
    target_user: value(form, "user_id"),
    new_role: value(form, "role"),
  });
  if (error) throw error;
  revalidatePath("/admin/users");
}
export async function saveRestaurantMember(form: FormData) {
  const db = await adminDb();
  const restaurant_id = value(form, "restaurant_id");
  const user_id = value(form, "user_id");
  const action = value(form, "action") === "remove" ? "remove" : "upsert";
  const role = value(form, "role") || "staff";
  if (!['owner','manager','staff'].includes(role)) throw new Error('Rôle restaurant invalide.');
  const { error } = await db.rpc('admin_manage_restaurant_member', {target_restaurant:restaurant_id,target_user:user_id,new_role:role,operation:action});
  if (error) throw error;
  revalidatePath(`/admin/restaurants/${restaurant_id}`);
  revalidatePath('/', 'layout');
  revalidatePath('/vendor', 'layout');
  redirect(`/admin/restaurants/${restaurant_id}?saved=member-${action}`);
}
export async function updateAdminOrderStatus(form: FormData) {
  const db = await adminDb();
  const orderId=value(form,"order_id");const subOrderId=value(form,"restaurant_order_id");const status=value(form,"status");
  const { error } = await db.rpc('vendor_update_restaurant_order_status',{target:subOrderId,new_status:status});
  if (error) {console.error('[admin-order] transition_failed',{code:error.code});redirect(`/admin/orders/${orderId}?updated=transition-error`);}
  await sendOrderStatusNotification(subOrderId,status);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${orderId}?updated=${encodeURIComponent(status)}`);
}
export async function confirmManualPayment(form: FormData) {
  const db = await adminDb();
  const orderId = value(form, "order_id");
  const { error } = await db.rpc("admin_confirm_manual_payment", { target_order: orderId });
  if (error) {
    console.error("[admin-payment] confirmation_failed", { code: error.code });
    redirect(`/admin/orders/${orderId}?payment=error`);
  }
  await sendPaymentConfirmedNotifications(orderId);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/order`);
  redirect(`/admin/orders/${orderId}?payment=paid`);
}
export async function confirmAdminCashCollection(form: FormData) {
  const db = await adminDb();
  const orderId = value(form, "order_id");
  const subOrderId = value(form, "restaurant_order_id");
  const { error } = await db.rpc("confirm_cash_collection", { target_restaurant_order: subOrderId });
  if (error) {
    console.error("[admin-payment] cash_collection_failed", { code: error.code });
    redirect(`/admin/orders/${orderId}?payment=cash-error`);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?payment=cash-collected`);
}
export async function retryOrderEmail(form:FormData){await adminDb();const orderId=value(form,'order_id'),eventId=value(form,'event_id');await retryEmailEvent(eventId);revalidatePath(`/admin/orders/${orderId}`);redirect(`/admin/orders/${orderId}?email=retry`)}
export async function savePromotionAdmin(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const restaurant = value(form, "restaurant_id") || null;
  const product = value(form, "product_id") || null;
  const category = value(form, "category_id") || null;
  const scope = product
    ? "product"
    : category
      ? "category"
      : restaurant
        ? "restaurant"
        : "platform";
  const payload = {
    name: value(form, "name"),
    scope,
    discount_type: value(form, "discount_type"),
    value: number(form, "value"),
    code: value(form, "code") || null,
    restaurant_id: restaurant,
    product_id: product,
    category_id: category,
    starts_at: value(form, "starts_at") || null,
    ends_at: value(form, "ends_at") || null,
    is_active: checked(form, "is_active"),
    archived_at: null,
  };
  const result = id
    ? await db.from("promotions").update(payload).eq("id", id)
    : await db.from("promotions").insert(payload);
  if (result.error) throw result.error;
  revalidatePath("/admin/promotions");
}
export async function togglePromotion(form: FormData) {
  const db = await adminDb();
  const action = value(form, "action");
  const payload =
    action === "archive"
      ? { archived_at: new Date().toISOString(), is_active: false }
      : { is_active: action === "activate" };
  const { error } = await db
    .from("promotions")
    .update(payload)
    .eq("id", value(form, "id"));
  if (error) throw error;
  revalidatePath("/admin/promotions");
}
export async function saveDeliveryZone(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const payload = {
    name: value(form, "name"),
    fee: number(form, "fee"),
    is_active: checked(form, "is_active"),
    sort_order: number(form, "sort_order"),
    estimated_minutes: value(form, "estimated_minutes")
      ? number(form, "estimated_minutes")
      : null,
    restaurant_id: null,
  };
  const result = id
    ? await db.from("delivery_zones").update(payload).eq("id", id)
    : await db.from("delivery_zones").insert(payload);
  if (result.error) throw result.error;
  revalidatePath("/admin/delivery");
}
export async function toggleDeliveryZone(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const active = value(form, "active") === "true";
  const { error } = await db.from("delivery_zones").update({ is_active: active }).eq("id", id).is("restaurant_id", null);
  if (error) throw error;
  revalidatePath("/admin/delivery");
  revalidatePath("/checkout");
  redirect(`/admin/delivery?updated=${active ? "activated" : "deactivated"}`);
}
export async function saveSiteSetting(form: FormData) {
  const admin = await requireAdmin();
  const db = await createClient();
  const key = value(form, "key");
  const entries = Array.from(form.entries()).filter(
    ([name]) => !["key"].includes(name),
  );
  const content = Object.fromEntries(
    entries.map(([name, entry]) => [name, String(entry).trim()]),
  );
  const { error } = await db
    .from("site_settings")
    .upsert(
      { key, value: content, is_public: true, updated_by: admin.id },
      { onConflict: "key" },
    );
  if (error) throw error;
  revalidatePath("/admin/content");
  revalidatePath("/admin/settings");
  if (key === "platform") revalidatePath("/checkout");
  revalidatePath("/");
}
export async function saveCommissionSetting(form: FormData) {
  const admin = await requireAdmin();
  const db = await createClient();
  const rate = Number(value(form, "commission_rate"));
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error("La commission doit être comprise entre 0 et 100 %.");
  const { error } = await db.from("site_settings").upsert({
    key: "marketplace_commission",
    value: { rate_bps: Math.round(rate * 100) },
    is_public: false,
    updated_by: admin.id,
  }, { onConflict: "key" });
  if (error) throw error;
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=commission");
}
export async function saveEmailSettings(form: FormData) {
  const admin = await requireAdmin();
  const db = await createClient();
  const replyTo = value(form, "reply_to");
  const adminRecipient = value(form, "admin_recipient");
  const isEmail = (entry: string) => !entry || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry);
  if (!isEmail(replyTo) || !isEmail(adminRecipient)) {
    throw new Error("Vérifiez les adresses e-mail indiquées.");
  }
  const { error } = await db.from("site_settings").upsert({
    key: "email",
    value: {
      enabled: checked(form, "enabled"),
      sender_name: value(form, "sender_name") || "Come & Eat",
      reply_to: replyTo,
      admin_recipient: adminRecipient,
    },
    is_public: false,
    updated_by: admin.id,
  }, { onConflict: "key" });
  if (error) throw error;
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=email");
}
export async function saveCommitmentsImage(_state: {ok?:boolean;error?:string;message?:string}, form: FormData) {
  const db = await adminDb();
  const mediaId = value(form, 'media_id');
  try {
    if (mediaId) {
      const media = await db.from('media').select('id').eq('id', mediaId).eq('is_public', true).eq('bucket', 'restaurant-media').maybeSingle();
      if (media.error || !media.data) return {error:'Cette image n’est pas disponible. Sélectionnez une photo de la médiathèque.'};
    }
    const current = await db.from('homepage_sections').select('id').eq('section_key','concept').maybeSingle();
    if (current.error) throw current.error;
    const result = current.data
      ? await db.from('homepage_sections').update({media_id:mediaId||null}).eq('id',current.data.id)
      : await db.from('homepage_sections').insert({section_key:'concept',media_id:mediaId||null,is_visible:true});
    if (result.error) throw result.error;
    revalidatePath('/'); revalidatePath('/admin/content');
    return {ok:true,message:mediaId?'Image des engagements enregistrée.':'Image par défaut rétablie.'};
  } catch { return {error:'L’image n’a pas pu être enregistrée. Réessayez.'}; }
}
export async function saveHomepageSection(form: FormData) {
  const db = await adminDb();
  const id = value(form, "id");
  const payload = {
    section_key: value(form, "section_key"),
    title: value(form, "title") || null,
    subtitle: value(form, "subtitle") || null,
    body: value(form, "body") || null,
    sort_order: number(form, "sort_order"),
    is_visible: checked(form, "is_visible"),
  };
  const result = id
    ? await db.from("homepage_sections").update(payload).eq("id", id)
    : await db.from("homepage_sections").insert(payload);
  if (result.error) throw result.error;
  revalidatePath("/admin/content");
  revalidatePath("/");
}
