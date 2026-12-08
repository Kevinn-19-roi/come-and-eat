import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import { marketplaceRepositories } from '@/services/repositories';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const [restaurants, products] = await Promise.all([
    marketplaceRepositories.restaurantRepository.listPublic().catch(() => []),
    marketplaceRepositories.productRepository.listPublic().catch(() => []),
  ]);
  const staticPages = ['', '/restaurants', '/menu', '/about', '/contact'].map(path => ({ url: `${base}${path}`, changeFrequency: path === '' ? 'daily' as const : 'weekly' as const, priority: path === '' ? 1 : path === '/restaurants' || path === '/menu' ? .9 : .6 }));
  return [...staticPages, ...restaurants.map(item => ({ url: `${base}/restaurants/${item.slug}`, changeFrequency: 'daily' as const, priority: .8 })), ...products.map(item => ({ url: `${base}/menu/${item.slug}`, changeFrequency: 'weekly' as const, priority: .7 }))];
}
