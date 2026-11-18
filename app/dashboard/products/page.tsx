import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import ProductCatalogManager from "./product-catalog-manager";

export default async function ProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");
  return <ProductCatalogManager />;
}
