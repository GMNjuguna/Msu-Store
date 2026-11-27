import { redirect } from "next/navigation";

export default function NewPasswordPage() {
  redirect("/?auth=resetPassword");
}
