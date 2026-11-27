"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children, pendingText = "Please wait…", className = "btn btn-primary btn-block", disabled = false, title,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending || disabled} className={className} title={title}>{pending ? pendingText : children}</button>;
}
