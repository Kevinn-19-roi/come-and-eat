'use server';
import {getOrderAvailability} from '@/lib/order-availability';
import {createClient} from '@/lib/supabase/server';
import {getPaymentProvider} from '@/lib/payments/provider';
import {sendCashOrderNotifications,sendOrderCreatedNotifications} from '@/lib/notifications/service';
export type CheckoutPayload={customerName:string;customerPhone:string;customerEmail?:string;fulfillment:'delivery'|'pickup';paymentMethod:'wave'|'cash';address?:string;commune?:string;note?:string;wantsCutlery:boolean;deliveryZoneId?:string;promotionCode?:string;idempotencyKey:string;items:Array<{productId:string;quantity:number;optionIds:string[]}>};
export type CheckoutQuote={subtotal:number;delivery_fee:number;discount_total:number;total:number;promotion_name?:string};
async function ensureRestaurantsCanOrder(db:Awaited<ReturnType<typeof createClient>>,items:CheckoutPayload['items'],fulfillment:CheckoutPayload['fulfillment']){
 const ids=[...new Set(items.map(item=>item.productId))];
 if(!ids.length)return 'Votre panier est vide.';
 const[settings,productQuery]=await Promise.all([
   db.from('site_settings').select('value').eq('key','platform').eq('is_public',true).maybeSingle(),
   db.from('products').select('id,restaurant_id').in('id',ids).eq('availability',true),
 ]);
 if(settings.error||productQuery.error)return 'La disponibilité n’a pas pu être vérifiée. Réessayez.';
 const availability=getOrderAvailability(settings.data?.value);
 if(!availability.orderingEnabled)return 'Les commandes sont momentanément indisponibles.';
 if(fulfillment==='delivery'&&!availability.deliveryEnabled)return 'La livraison est momentanément indisponible.';
 if(fulfillment==='pickup'&&!availability.pickupEnabled)return 'Le retrait est momentanément indisponible.';
 if(productQuery.data?.length!==ids.length)return 'Un produit du panier n’est plus disponible. Revenez au panier pour le retirer.';
 const restaurantIds=[...new Set(productQuery.data.map(row=>row.restaurant_id))];
 const [status, restaurants]=await Promise.all([
   db.rpc('get_restaurant_ordering_statuses',{targets:restaurantIds}),
   db.from('restaurants').select('id,name,delivery_available,pickup_available').in('id',restaurantIds),
 ]);
 if(status.error||restaurants.error)return 'La disponibilité n’a pas pu être vérifiée. Réessayez.';
 const closed=(status.data??[]).find((row:{can_order:boolean;restaurant_name:string})=>!row.can_order);
 if(closed)return `${closed.restaurant_name} est actuellement fermé et ne peut pas accepter cette commande.`;
 if(restaurants.data?.length!==restaurantIds.length)return 'Un restaurant du panier ne prend plus de commandes.';
 const unavailable=restaurants.data.find(row=>fulfillment==='delivery'?!row.delivery_available:!row.pickup_available);
 return unavailable?`${unavailable.name} ne propose pas ce mode de réception.`:null;
}
export async function quoteOrder(input:Pick<CheckoutPayload,'fulfillment'|'deliveryZoneId'|'promotionCode'|'items'>){const db=await createClient();const unavailable=await ensureRestaurantsCanOrder(db,input.items,input.fulfillment);if(unavailable)return{ok:false as const,error:unavailable};const{data,error}=await db.rpc('quote_marketplace_order',{payload:{fulfillment:input.fulfillment,delivery_zone_id:input.deliveryZoneId??null,promotion_code:input.promotionCode??'',items:input.items.map(item=>({product_id:item.productId,quantity:item.quantity,options:item.optionIds}))}});if(error)return{ok:false as const,error:error.message||'Le code ne peut pas être appliqué.'};return{ok:true as const,quote:data as CheckoutQuote}}
export async function placeOrder(input:CheckoutPayload){if(!input.items.length)return{ok:false as const,error:'Votre panier est vide.'};if(!/^[0-9a-f-]{36}$/i.test(input.idempotencyKey))return{ok:false as const,error:'Veuillez actualiser la page et réessayer.'};if(!['wave','cash'].includes(input.paymentMethod))return{ok:false as const,error:'Choisissez un moyen de paiement.'};const db=await createClient();const unavailable=await ensureRestaurantsCanOrder(db,input.items,input.fulfillment);if(unavailable)return{ok:false as const,error:unavailable};const{data,error}=await db.rpc('place_marketplace_order',{payload:{customer_name:input.customerName,customer_phone:input.customerPhone,customer_email:input.customerEmail??'',fulfillment:input.fulfillment,address:input.address??'',commune:input.commune??'',customer_note:input.note??'',wants_cutlery:input.wantsCutlery,delivery_zone_id:input.deliveryZoneId??null,promotion_code:input.promotionCode??'',idempotency_key:input.idempotencyKey,payment_method:input.paymentMethod,items:input.items.map(item=>({product_id:item.productId,quantity:item.quantity,options:item.optionIds}))}});if(error){console.error('checkout.place_order_failed',{code:error.code,message:error.message});return{ok:false as const,error:error.message||'La commande n’a pas pu être créée.'};}const order=data as {id:string;reference:string;total:number;tracking_token:string;payment_method:'wave'|'cash'};
 const notify=order.payment_method==='cash'?sendCashOrderNotifications:sendOrderCreatedNotifications;
 await notify(order.id).catch((err:unknown)=>console.warn('checkout.notification_failed',{name:err instanceof Error?err.name:'unknown'}));
 if(order.payment_method==='cash')return{ok:true as const,order,payment:null};
 const payment=await getPaymentProvider().createSession({orderReference:order.reference,amount:order.total,currency:'XOF'});
 return{ok:true as const,order,payment};
}
