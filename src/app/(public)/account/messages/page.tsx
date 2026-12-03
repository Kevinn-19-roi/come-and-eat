import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {ActionForm} from '@/components/vendor-forms';
import {ConversationInbox} from '@/components/conversation-inbox';
import {startConversation} from './actions';
export const metadata={title:'Mes messages',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;status?:string;before_time?:string;before_id?:string;restaurant?:string;compose?:string}>}){
 const query=await searchParams;
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if (!user) {
   const dest = new URLSearchParams();
   if (query.restaurant && /^[0-9a-f-]{36}$/i.test(query.restaurant)) dest.set('restaurant', query.restaurant);
   if (query.compose === '1') dest.set('compose', '1');
   redirect(`/login?next=${encodeURIComponent('/account/messages'+(dest.size ? '?'+dest.toString() : ''))}`);
 }
 const {data:restaurants,error}=await db.from('restaurants').select('id,name').eq('accepts_messages',true).eq('validation_status','approved').is('archived_at',null).order('name').limit(100);
 const target = restaurants?.find(r=>r.id===query.restaurant)?.id ?? '';
 if (error) return <section className="store-container section"><h1>Mes messages</h1><p role="status">La messagerie est momentanément indisponible.</p></section>;
 return <section className="store-container section"><p className="section-kicker">À votre écoute</p><h1>Mes messages</h1><ConversationInbox search={query.q} status={query.status} beforeTime={query.before_time} beforeId={query.before_id}/>{query.restaurant && !target ? <p role="status">Ce restaurant ne reçoit pas de messages sur le site actuellement.</p> : null}<details className="card" open={Boolean(target || query.compose === "1")}><summary>Écrire un nouveau message</summary><ActionForm action={startConversation} submitLabel="Envoyer mon message"><input type="hidden" name="key" value={crypto.randomUUID()}/><label className="field"><span>Destinataire</span><select name="restaurant" defaultValue={target}><option value="">L’équipe Come & Eat</option>{restaurants?.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label><label className="field"><span>Sujet</span><input name="subject" required minLength={3} maxLength={120}/></label><label className="field"><span>Votre message</span><textarea name="message" required rows={5} maxLength={4000}/></label><small>N’envoyez pas de mot de passe, de pièce d’identité ou de coordonnées bancaires.</small></ActionForm></details></section>;
}
