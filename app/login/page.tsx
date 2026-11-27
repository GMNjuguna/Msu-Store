import { redirect } from "next/navigation";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const params = new URLSearchParams({ auth: "login" });
  if (next) params.set("next", next);
  redirect(`/?${params.toString()}`);
}
