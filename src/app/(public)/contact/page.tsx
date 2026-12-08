import Link from 'next/link';
import type { Metadata } from 'next';
import { getPublicSiteContent } from '@/services/site-content';

export const metadata: Metadata = { title: 'Contact', alternates: { canonical: '/contact' } };

export default async function Page() {
  const { contact } = await getPublicSiteContent();
  const telephone = contact.phone.replace(/[^+0-9]/g, '');
  const email = contact.email.trim();
  const canEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !/\.(local|invalid|test|example|localhost)$/i.test(email);
  return <>
    <section className="page-hero"><div className="container"><p className="eyebrow">Une question ?</p><h1 className="page-title">Contactez-nous</h1></div></section>
    <section className="section" style={{ paddingTop: 0 }}><div className="container checkout-grid">
      <div className="card"><h2>Écrivez-nous</h2><p>Écrivez à l’équipe Come &amp; Eat et retrouvez vos réponses dans votre compte.</p><Link className="btn btn-dark" href="/account/messages?compose=1">Écrire un message</Link></div>
      <aside className="card"><h2>Le restaurant</h2><p className="lead">{contact.address}</p>
        {telephone.length >= 8 ? <p><a href={`tel:${telephone}`}><strong>{contact.phone}</strong></a></p> : null}
        {canEmail ? <p><a href={`mailto:${email}`}>{email}</a></p> : null}
      </aside>
    </div></section>
  </>;
}
