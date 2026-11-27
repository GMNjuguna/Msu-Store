import { redirect } from "next/navigation";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const params = new URLSearchParams({ auth: "signup" });
  if (next) params.set("next", next);
  redirect(`/?${params.toString()}`);
}
