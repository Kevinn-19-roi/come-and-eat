import type {MetadataRoute} from 'next';
import { siteConfig } from '@/config/site';
export default function robots():MetadataRoute.Robots{return{rules:{userAgent:'*',allow:'/',disallow:['/admin/','/vendor/','/account/','/cart/','/checkout/','/favorites/','/login','/signup','/forgot-password','/reset-password','/auth/','/order/','/search']},sitemap:`${siteConfig.url}/sitemap.xml`}}
