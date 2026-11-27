import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ProductForm } from "@/components/product-form";
import { requireUser } from "@/lib/auth";
import { getProduct } from "@/lib/data";

export const metadata = { title: "Edit item" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("/my-listings");
  const product = await getProduct(id);
  if (!product) notFound();
  if (product.sellerId !== user.id) redirect("/my-listings");

  return (
    <>
      <PageHeader title="Edit item" subtitle="Change the details or swap the photos." />
      <div className="mx-auto max-w-xl p-4 md:p-6">
        <div className="card p-5">
          <ProductForm product={product} />
        </div>
      </div>
    </>
  );
}
