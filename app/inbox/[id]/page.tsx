import { notFound } from "next/navigation";
import { ChatRoom } from "@/components/chat-room";
import { ChatContext } from "@/components/chat-context";
import { InboxShell } from "@/components/inbox-shell";
import { requireUser } from "@/lib/auth";
import {
  getConversation, listConversations, listDeals, listMeetups, listMessagesPage,
  listOffers, listMeetupSpots, markConversationRead, sellerStats, touchLastSeen,
} from "@/lib/data";
import { getCurrentSeason } from "@/lib/seasons";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [user, season] = await Promise.all([requireUser("/inbox"), getCurrentSeason()]);
  const conversation = await getConversation(id, user.id);
  if (!conversation) notFound();
  const other = conversation.buyerId === user.id ? conversation.seller : conversation.buyer;
  if (!other || !conversation.product) notFound();

  await markConversationRead(id, user.id);
  await touchLastSeen(user.id);

  const [messages, conversations, offers, meetups, deals, spots, stats] = await Promise.all([
    listMessagesPage(id, undefined, 30),
    listConversations(user.id),
    listOffers(id),
    listMeetups(id),
    listDeals(user.id),
    listMeetupSpots(),
    sellerStats(other.id),
  ]);
  const deal = deals.find((item) => item.productId === conversation.product!.id) ?? null;

  const context = (
    <ChatContext
      conversationId={conversation.id}
      product={{
        id: conversation.product.id,
        title: conversation.product.title,
        price: conversation.product.price,
        photo: conversation.product.photos[0] ?? null,
        condition: conversation.product.condition,
        category: conversation.product.category,
        status: conversation.product.status,
      }}
      other={{ ...other, ...stats }}
      offers={offers}
      meetups={meetups}
      deal={deal}
      spots={spots}
      phone={user.phone ?? null}
    />
  );

  return (
    <InboxShell conversations={conversations} viewerId={user.id} activeId={conversation.id} context={context}>
      <ChatRoom
        conversationId={conversation.id}
        currentUserId={user.id}
        other={{ ...other, ...stats }}
        product={conversation.product}
        initialMessages={messages}
        offers={offers}
        meetups={meetups}
        deal={deal}
        spots={spots}
        phone={user.phone ?? null}
        context={context}
        season={season?.theme}
      />
    </InboxShell>
  );
}
