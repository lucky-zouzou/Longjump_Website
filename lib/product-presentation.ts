import { categoryLabels } from './catalog';
import { merchandisingTips } from './merchandising';
import { products, type Product } from './site-content';

const originalProducts = new Map(
  products.map((product) => [product.id, product]),
);

// Only replace the supplied catalog's exact stock prompt. CMS edits to the
// title or description and other products keep their original copy.
export function productPresentation(product: Product) {
  const suffix = ` · ${product.id.toUpperCase()}`;
  const name = product.name.toUpperCase().endsWith(suffix)
    ? product.name.slice(0, -suffix.length)
    : product.name;
  const original = originalProducts.get(product.id);
  const defaultDescription = `${name}. Hubungi tim kami untuk pilihan warna, ukuran, dan harga.`;
  const tip =
    original?.name === product.name &&
    original.image === product.image &&
    product.description === defaultDescription &&
    product.description === original.description
      ? merchandisingTips[product.id]
      : undefined;
  return {
    name,
    category: categoryLabels[product.category] || product.category,
    code: product.id.toUpperCase(),
    tip,
    description: tip ? '' : product.description,
  };
}
