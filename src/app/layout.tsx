import type { Metadata } from 'next';
import { CartProvider } from '@/components/cart-provider';
import { ToastProvider } from '@/components/toast-provider';
import { NavigationFeedback } from '@/components/navigation-feedback';
import { siteConfig } from '@/config/site';
import './globals.css';
import './conversation.css';
import './marketplace.css';
import '@fontsource-variable/manrope';
import './storefront-redesign.css';
import './v1-improvements.css';
export const metadata:Metadata={metadataBase:new URL(siteConfig.url),applicationName:siteConfig.brand.name,title:{default:`${siteConfig.brand.name} — ${siteConfig.brand.tagline}`,template:`%s | ${siteConfig.brand.name}`},description:siteConfig.brand.description,openGraph:{type:'website',locale:'fr_CI',siteName:siteConfig.brand.name,title:`${siteConfig.brand.name} — ${siteConfig.brand.tagline}`,description:siteConfig.brand.description,images:[{url:'/opengraph-image.jpg',width:1200,height:630,alt:'Come & Eat — Le goût qui parle'}]},icons:{icon:'/icon.png',apple:'/apple-icon.png'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="fr" data-scroll-behavior="smooth"><body><ToastProvider><NavigationFeedback/><CartProvider>{children}</CartProvider></ToastProvider></body></html>}
