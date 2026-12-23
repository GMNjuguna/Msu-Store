import { AiChatRoom } from "@/components/ai-chat-room";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Msu Assistant" };

export default async function AssistantChatPage() {
  const user = await requireUser("/inbox/assistant");
  const privileged = user.role === "admin" || user.role === "super_admin";
  return <AiChatRoom privileged={privileged} />;
}
