import { ChatPlaceholder, InboxShell } from "@/components/inbox-shell";
import { requireUser } from "@/lib/auth";
import { listConversations } from "@/lib/data";

export const metadata = { title: "Inbox & Chats" };

export default async function InboxPage() {
  const user = await requireUser("/inbox");
  const conversations = await listConversations(user.id);
  return <InboxShell conversations={conversations} viewerId={user.id}><ChatPlaceholder /></InboxShell>;
}
