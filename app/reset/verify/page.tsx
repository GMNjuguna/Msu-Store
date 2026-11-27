import { redirect } from "next/navigation";

export default async function ResetVerifyPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  const params = new URLSearchParams({ auth: "verify", purpose: "reset" });
  if (email) params.set("email", email);
  redirect(`/?${params.toString()}`);
}
