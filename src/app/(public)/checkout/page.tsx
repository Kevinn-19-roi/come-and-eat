import Link from 'next/link';
import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/checkout-form';
import { getOrderAvailability } from '@/lib/order-availability';
import { createPublicClient } from '@/lib/supabase/public';
import { marketplaceRepositories, settingsRepository } from '@/services/repositories';

export const metadata: Metadata = { title: 'Finaliser la commande', robots: { index: false, follow: false } };

export default async function Page() {
  const [zones, settings, modes] = await Promise.all([
    settingsRepository.getDeliveryZones(),
    marketplaceRepositories.settingsRepository.getRaw().catch(() => null),
    createPublicClient().from('restaurants').select('id,delivery_available,pickup_available').eq('validation_status','approved').is('archived_at',null),
  ]);
  const availability = getOrderAvailability(settings?.platform);
  const availableZones = settings && availability.deliveryEnabled ? zones : [];
  const pickupEnabled = Boolean(settings && availability.pickupEnabled);
  return <>
    <section className="inner-hero checkout-hero"><div className="store-container"><h1>Finaliser ma commande</h1><p>Plus que quelques informations avant de passer à table.</p></div></section>
    {availableZones.length || pickupEnabled ? <CheckoutForm zones={availableZones} pickupEnabled={pickupEnabled} restaurantModes={modes.data ?? []} />
      : <div className="store-container"><div className="empty-state" role="status"><h2>Les commandes sont momentanément indisponibles.</h2><p>Votre panier est conservé.</p><Link className="btn btn-orange" href="/cart">Retour au panier</Link></div></div>}
  </>;
}
