"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import Link from "next/link";
import { startChatAction } from "@/app/actions/products";
import { MessageCircle } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export function StartChatButton({ productId, loggedIn }: { productId: string; loggedIn: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(startChatAction, {});
  const router = useRouter();

  useEffect(() => {
    if (state.conversationId) router.push(`/inbox/${state.conversationId}`);
  }, [state.conversationId, router]);

  if (!loggedIn) {
    return (
      <Link
        href="/login"
        data-auth-open="login"
        data-auth-intent="chat"
        data-auth-product={productId}
        className="btn btn-primary btn-block"
      >
        <MessageCircle className="h-4 w-4" /> Log in to chat
      </Link>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="next" value={`/products/${productId}`} />
      {state.error && <p className="form-error mb-2" role="alert">{state.error}</p>}
      <SubmitButton className="btn btn-primary btn-block"><MessageCircle className="h-4 w-4" /> Chat with Seller</SubmitButton>
    </form>
  );
}
