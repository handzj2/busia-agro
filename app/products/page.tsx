import { getProductCategories, getCompany } from "@/lib/content/fromDb";
import ProductsCatalogue from "@/components/ProductsCatalogue";

export default async function ProductsPage() {
  const [categories, company] = await Promise.all([
    getProductCategories(),
    getCompany(),
  ]);

  return (
    <ProductsCatalogue
      categories={categories}
      companyWhatsapp={company.whatsapp}
    />
  );
}
