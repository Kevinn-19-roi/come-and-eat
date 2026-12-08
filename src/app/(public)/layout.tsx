import { PublicHeader } from '@/components/public-header';import { PublicFooter } from '@/components/public-footer';import {getPublicUser} from '@/lib/auth/public-user';
import {MobileCartBar} from '@/components/mobile-cart-bar';
import {getPublicSiteContent} from '@/services/site-content';
export default async function PublicLayout({children}:{children:React.ReactNode}){const [user, content]=await Promise.all([getPublicUser(),getPublicSiteContent()]);return <div className="storefront"><PublicHeader user={user} contact={content.contact} hours={content.hours} announcement={content.announcement}/><main>{children}</main><PublicFooter hours={content.hours} footer={content.footer}/><MobileCartBar/></div>}
