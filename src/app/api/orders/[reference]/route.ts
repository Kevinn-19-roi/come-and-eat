import {createPublicClient} from '@/lib/supabase/public';

const headers = {'Cache-Control':'no-store'};
const notFound = () => Response.json({error:'Commande introuvable.'},{status:404,headers});
export async function GET(request:Request,{params}:{params:Promise<{reference:string}>}){
 const {reference}=await params;
 const token=new URL(request.url).searchParams.get('token');
 if(!token||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))return notFound();
 const db=createPublicClient();
 const {data,error}=await db.rpc('get_public_order_status',{order_reference:reference,tracking_token:token});
 if(error){
   console.warn('order.tracking_unavailable',{code:error.code});
   return Response.json({error:'Le suivi est momentanément indisponible.'},{status:503,headers});
 }
 return data?Response.json(data,{headers}):notFound();
}
