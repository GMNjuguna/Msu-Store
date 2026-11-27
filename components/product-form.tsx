"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { createProductAction, updateProductAction } from "@/app/actions/products";
import { PhotoUploader } from "@/components/photo-uploader";
import { SubmitButton } from "@/components/submit-button";
import { CATEGORIES, CONDITIONS } from "@/lib/constants";
import type { ActionState, Product } from "@/lib/types";

export function ProductForm({ product }: { product?: Product }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    product ? updateProductAction : createProductAction,
    {},
  );
  const router = useRouter();
  useEffect(() => {
    if (state.productId) router.push(`/products/${state.productId}`);
  }, [state.productId, router]);
  return (
    <form action={formAction} className="space-y-4">
      {product && <input type="hidden" name="productId" value={product.id} />}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}

      <PhotoUploader name="photos" initial={product?.photos ?? []} max={5} label="Photos of your item" hint="Add 1 to 5 photos. They are resized before upload to keep things fast." />

      <div>
        <label className="label" htmlFor="item-title">Title</label>
        <input id="item-title" name="title" className="field" placeholder="e.g. Mattress, single bed" defaultValue={product?.title} required maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="item-description">Description</label>
        <textarea id="item-description" name="description" className="field" placeholder="Tell buyers about its condition and why you are selling." defaultValue={product?.description} required maxLength={3000} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="item-price">Price (KSh)</label>
          <input id="item-price" name="price" type="number" inputMode="numeric" min="1" className="field" placeholder="e.g. 2500" defaultValue={product?.price} required />
        </div>
        <div>
          <label className="label" htmlFor="item-category">Category</label>
          <select id="item-category" name="category" className="field" defaultValue={product?.category ?? ""} required>
            <option value="" disabled>Choose a category</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="item-condition">Condition</label>
          <select id="item-condition" name="condition" className="field" defaultValue={product?.condition ?? "Used"} required>
            {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="item-location">Location / hostel</label>
          <input id="item-location" name="location" className="field" placeholder="e.g. Sunrise hostel" defaultValue={product?.location} required />
        </div>
      </div>
      <SubmitButton pendingText={product ? "Saving…" : "Posting…"}>{product ? "Save changes" : "Post Item"}</SubmitButton>
    </form>
  );
}
