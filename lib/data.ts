import "server-only";
import { createClient } from "@/lib/supabase/server";
import type {
  AppNotification, Condition, Conversation, Deal, Meetup, MeetupSpot, MeetupStatus,
  Message, Offer, Product, ProductStatus, Review, User,
} from "@/lib/types";

type Row = Record<string, any>;

const PUBLIC_PROFILE = "id,name,username,avatar_url,campus_area,created_at,verified_at";

function mapUser(row: Row | null | undefined): User | undefined {
  if (!row) return undefined;
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    photoUrl: row.avatar_url ?? null,
    location: row.campus_area ?? null,
    createdAt: row.created_at,
    lastSeenAt: (row.last_seen_at as string | null) ?? null,
    verifiedAt: (row.verified_at as string | null) ?? null,
  };
}

function mapProduct(row: Row, seller?: User, itemCount?: number): Product {
  if (seller && itemCount !== undefined) seller.itemCount = itemCount;
  const images: Row[] = Array.isArray(row.product_images) ? row.product_images : [];
  return {
    id: row.id,
    sellerId: row.seller_id,
    title: row.title,
    description: row.description,
    price: Number(row.price),
    category: row.category,
    condition: (row.condition === "new" ? "New" : "Used") as Condition,
    location: row.location,
    photos: images.sort((a, b) => a.position - b.position).map((image) => image.image_url),
    status: row.status as ProductStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at ?? null,
    seller,
  };
}

function conditionToDb(value: Condition): string {
  return value === "New" ? "new" : "used";
}

async function sellersFor(ids: string[]): Promise<Map<string, User>> {
  const map = new Map<string, User>();
  if (!ids.length) return map;
  const supabase = await createClient();
  const { data, error } = await supabase.from("public_profiles").select(PUBLIC_PROFILE).in("id", ids);
  if (error) throw error;
  for (const row of data ?? []) {
    const user = mapUser(row);
    if (user) map.set(user.id, user);
  }
  return map;
}

async function itemCounts(ids: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!ids.length) return counts;
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("seller_id").in("seller_id", ids);
  if (error) throw error;
  for (const row of data ?? []) counts.set(row.seller_id, (counts.get(row.seller_id) ?? 0) + 1);
  return counts;
}

export interface ProductFilters {
  q?: string;
  category?: string;
  condition?: Condition;
  minPrice?: number;
  maxPrice?: number;
  sellerId?: string;
  status?: ProductStatus;
  hiddenSellerIds?: string[];
  page?: number;
  pageSize?: number;
}

export async function listProducts(filters: ProductFilters = {}): Promise<{
  products: Product[];
  total: number;
  hasMore: boolean;
}> {
  const supabase = await createClient();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 12, 1), 48);
  const page = Math.max(filters.page ?? 1, 1);
  const from = (page - 1) * pageSize;

  // Public/seller queries must exclude hidden, removed and expired items even
  // when the viewer is an admin — RLS intentionally lets admins read those rows
  // for moderation in Admin → Listings.
  let query = supabase
    .from("products")
    .select("*, product_images(image_url, position)", { count: "exact" })
    .eq("is_hidden", false)
    .is("removed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (filters.sellerId) query = query.eq("seller_id", filters.sellerId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.condition) query = query.eq("condition", conditionToDb(filters.condition));
  if (typeof filters.minPrice === "number") query = query.gte("price", filters.minPrice);
  if (typeof filters.maxPrice === "number") query = query.lte("price", filters.maxPrice);
  if (filters.hiddenSellerIds?.length) {
    query = query.not("seller_id", "in", `(${filters.hiddenSellerIds.join(",")})`);
  }
  const rawQuery = filters.q?.trim() ?? "";
  if (rawQuery.startsWith("@")) {
    // Seller lookup: "@username" returns all active listings by matching sellers.
    const username = rawQuery.slice(1).replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 40);
    if (!username) return { products: [], total: 0, hasMore: false };
    const { data: sellersFound, error: sellerError } = await supabase
      .from("public_profiles")
      .select("id")
      .ilike("username", `%${username}%`)
      .limit(25);
    if (sellerError) throw sellerError;
    const ids = (sellersFound ?? []).map((row) => row.id);
    if (!ids.length) return { products: [], total: 0, hasMore: false };
    query = query.in("seller_id", ids);
  } else if (rawQuery) {
    // Normal search matches listing text and also seller usernames.
    const q = rawQuery.replace(/[%,()]/g, " ").trim();
    if (q) {
      const usernamePart = q.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 40);
      const { data: sellersFound } = usernamePart.length >= 2
        ? await supabase.from("public_profiles").select("id").ilike("username", `%${usernamePart}%`).limit(25)
        : { data: [] };
      const sellerClause = sellersFound?.length
        ? `,seller_id.in.(${sellersFound.map((row) => row.id).join(",")})`
        : "";
      query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,location.ilike.%${q}%${sellerClause}`);
    }
  }

  const { data, error, count } = await query;
  if (error) throw error;
  const rows = data ?? [];
  const sellerIds = [...new Set(rows.map((row) => row.seller_id))];
  const [sellers, counts] = await Promise.all([
    sellersFor(sellerIds),
    itemCounts(sellerIds),
  ]);
  const products = rows.map((row) => mapProduct(row, sellers.get(row.seller_id), counts.get(row.seller_id) ?? 0));
  const total = count ?? products.length;
  return { products, total, hasMore: from + products.length < total };
}

export async function getProduct(id: string): Promise<Product | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*, product_images(image_url, position)")
    .eq("id", id)
    .eq("is_hidden", false)
    .is("removed_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const sellers = await sellersFor([data.seller_id]);
  const counts = await itemCounts([data.seller_id]);
  return mapProduct(data, sellers.get(data.seller_id), counts.get(data.seller_id) ?? 0);
}

export async function getProductStatus(id: string): Promise<ProductStatus | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_product_status", { p_id: id });
  if (error) return null;
  return (data as ProductStatus | null) ?? null;
}

export async function itemCount(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", userId);
  if (error) throw error;
  return count ?? 0;
}

export async function createProduct(
  sellerId: string,
  input: {
    title: string;
    description: string;
    price: number;
    category: string;
    condition: Condition;
    location: string;
    photos: string[];
  },
): Promise<Product> {
  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .insert({
      seller_id: sellerId,
      title: input.title,
      description: input.description,
      price: input.price,
      category: input.category,
      condition: conditionToDb(input.condition),
      location: input.location,
    })
    .select()
    .single();
  if (error) throw error;

  if (input.photos.length) {
    const { error: imageError } = await supabase.from("product_images").insert(
      input.photos.map((image_url, position) => ({
        product_id: product.id,
        image_url,
        position,
      })),
    );
    if (imageError) throw imageError;
  }
  return getProduct(product.id) as Promise<Product>;
}

export async function updateProduct(
  id: string,
  sellerId: string,
  patch: {
    title?: string;
    description?: string;
    price?: number;
    category?: string;
    condition?: Condition;
    location?: string;
    status?: ProductStatus;
    photos?: string[];
  },
): Promise<Product | null> {
  const supabase = await createClient();
  const changes: Row = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) changes.title = patch.title;
  if (patch.description !== undefined) changes.description = patch.description;
  if (patch.price !== undefined) changes.price = patch.price;
  if (patch.category !== undefined) changes.category = patch.category;
  if (patch.condition !== undefined) changes.condition = conditionToDb(patch.condition);
  if (patch.location !== undefined) changes.location = patch.location;
  if (patch.status !== undefined) changes.status = patch.status;

  const { data, error } = await supabase
    .from("products")
    .update(changes)
    .eq("id", id)
    .eq("seller_id", sellerId)
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  if (patch.photos) {
    const { error: deleteError } = await supabase.from("product_images").delete().eq("product_id", id);
    if (deleteError) throw deleteError;
    if (patch.photos.length) {
      const { error: imageError } = await supabase.from("product_images").insert(
        patch.photos.map((image_url, position) => ({ product_id: id, image_url, position })),
      );
      if (imageError) throw imageError;
    }
  }
  return getProduct(id);
}

export async function deleteProduct(id: string, sellerId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .eq("seller_id", sellerId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

// Conversations and messages --------------------------------------------------
async function decorateConversations(rows: Row[], viewerId: string): Promise<Conversation[]> {
  if (!rows.length) return [];
  const supabase = await createClient();
  const ids = rows.map((row) => row.id);
  const productIds = [...new Set(rows.map((row) => row.product_id))];
  const userIds = [...new Set(rows.flatMap((row) => [row.buyer_id, row.seller_id]))];

  const [{ data: products }, { data: profiles }, { data: messages }, { data: settings }] = await Promise.all([
    productIds.length
      ? supabase.from("products").select("*, product_images(image_url, position)").in("id", productIds)
          .eq("is_hidden", false).is("removed_at", null).gt("expires_at", new Date().toISOString())
      : Promise.resolve({ data: [] as Row[] }),
    userIds.length
      ? supabase.from("public_profiles").select(PUBLIC_PROFILE).in("id", userIds)
      : Promise.resolve({ data: [] as Row[] }),
    supabase.from("messages").select("*").in("conversation_id", ids).order("created_at", { ascending: true }),
    supabase.from("conversation_settings").select("*").eq("user_id", viewerId).in("conversation_id", ids),
  ]);

  const productMap = new Map((products ?? []).map((row) => [row.id, mapProduct(row)]));
  const userMap = new Map((profiles ?? []).map((row) => [row.id, mapUser(row)!]));
  const settingsMap = new Map((settings ?? []).map((row) => [row.conversation_id, row]));
  const byConversation = new Map<string, Row[]>();
  for (const message of messages ?? []) {
    const list = byConversation.get(message.conversation_id) ?? [];
    list.push(message);
    byConversation.set(message.conversation_id, list);
  }

  return rows.map((row) => {
    const list = byConversation.get(row.id) ?? [];
    const last = list.at(-1) as Row | undefined;
    const setting = settingsMap.get(row.id);
    return {
      id: row.id,
      productId: row.product_id,
      buyerId: row.buyer_id,
      sellerId: row.seller_id,
      createdAt: row.created_at,
      lastMessageAt: (row.last_message_at as string | undefined) ?? last?.created_at ?? row.created_at,
      product: productMap.get(row.product_id),
      buyer: userMap.get(row.buyer_id),
      seller: userMap.get(row.seller_id),
      settings: setting
        ? { pinned: setting.pinned, archived: setting.archived, muted: setting.muted }
        : { pinned: false, archived: false, muted: false },
      lastMessage: last ? mapMessage(last) : null,
      unreadCount: list.filter((message) => message.sender_id !== viewerId && !message.read_at).length,
      otherUnreadCount: list.filter((message) => message.sender_id === viewerId && !message.read_at).length,
    };
  });
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const conversations = await decorateConversations(data ?? [], userId);
  return conversations.sort(
    (a, b) => (b.lastMessage?.createdAt ?? b.createdAt).localeCompare(a.lastMessage?.createdAt ?? a.createdAt),
  );
}

export async function getConversation(id: string, userId: string): Promise<Conversation | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", id)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [conversation] = await decorateConversations([data], userId);
  return conversation ?? null;
}

export async function createConversation(
  productId: string,
  buyerId: string,
  sellerId: string,
): Promise<Conversation> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("product_id", productId)
    .eq("buyer_id", buyerId)
    .maybeSingle();
  if (existing) {
    const found = await getConversation(existing.id, buyerId);
    if (found) return found;
  }
  const { data, error } = await supabase
    .from("conversations")
    .insert({ product_id: productId, buyer_id: buyerId, seller_id: sellerId })
    .select()
    .single();
  if (error) throw error;
  const found = await getConversation(data.id, buyerId);
  if (!found) throw new Error("Could not open the conversation.");
  return found;
}

function mapMessage(row: Row): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body ?? "",
    imageUrl: row.image_url ?? null,
    imageUrls: Array.isArray(row.image_urls) ? row.image_urls : [],
    type: row.type ?? "text",
    replyToId: row.reply_to_id ?? null,
    editedAt: row.edited_at ?? null,
    deletedAt: row.deleted_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    readAt: row.read_at ?? null,
    createdAt: row.created_at,
  };
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapMessage);
}

export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  body: string;
  imageUrl: string | null;
  imageUrls?: string[];
  type?: Message["type"];
  replyToId?: string | null;
}): Promise<Message> {
  const supabase = await createClient();
  const images = input.imageUrls?.length ? input.imageUrls : input.imageUrl ? [input.imageUrl] : [];
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      body: input.body,
      image_url: input.imageUrl,
      image_urls: images,
      type: input.type ?? (images.length ? "image" : "text"),
      reply_to_id: input.replyToId ?? null,
      delivered_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return mapMessage(data);
}

export async function markConversationRead(conversationId: string, userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .is("read_at", null);
  if (error) throw error;
}

// Trust and safety -----------------------------------------------------------
export async function isBlocked(blockerId: string, blockedId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blocks")
    .select("blocker_id")
    .eq("blocker_id", blockerId)
    .eq("blocked_id", blockedId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("blocks")
    .upsert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error) throw error;
}

export async function blockedUserIds(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blocks")
    .select("blocker_id, blocked_id")
    .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
  if (error) throw error;
  return (data ?? []).map((row) => (row.blocker_id === userId ? row.blocked_id : row.blocker_id));
}

// Paged messages, settings, and rich message actions ------------------------
export async function listMessagesPage(conversationId: string, before?: string, limit = 30): Promise<Message[]> {
  const supabase = await createClient();
  let query = supabase.from("messages").select("*").eq("conversation_id", conversationId)
    .order("created_at", { ascending: false }).limit(limit);
  if (before) query = query.lt("created_at", before);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapMessage).reverse();
}

export async function setConversationSetting(
  userId: string,
  conversationId: string,
  patch: { pinned?: boolean; archived?: boolean; muted?: boolean },
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("conversation_settings").upsert({
    user_id: userId,
    conversation_id: conversationId,
    ...patch,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function editMessage(id: string, senderId: string, body: string): Promise<Message | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("messages")
    .update({ body, edited_at: new Date().toISOString() })
    .eq("id", id).eq("sender_id", senderId).is("deleted_at", null).select().maybeSingle();
  if (error) throw error;
  return data ? mapMessage(data) : null;
}

export async function deleteMessage(id: string, senderId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("messages")
    .update({ deleted_at: new Date().toISOString(), body: "" })
    .eq("id", id).eq("sender_id", senderId).select("id").maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function touchLastSeen(userId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
}

export async function sellerStats(userId: string): Promise<{ itemsSold: number; averageRating: number | null; reviewCount: number }> {
  const supabase = await createClient();
  const [{ count: itemsSold }, { data: reviews }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("seller_id", userId).eq("status", "sold"),
    supabase.from("reviews").select("rating").eq("reviewee_id", userId),
  ]);
  const ratings = (reviews ?? []).map((row) => Number(row.rating));
  return {
    itemsSold: itemsSold ?? 0,
    reviewCount: ratings.length,
    averageRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
  };
}

// Offers --------------------------------------------------------------------
function mapOffer(row: Row): Offer {
  return {
    id: row.id, conversationId: row.conversation_id, productId: row.product_id,
    madeBy: row.made_by, amount: Number(row.amount), note: row.note ?? "",
    status: row.status, parentOfferId: row.parent_offer_id ?? null,
    expiresAt: row.expires_at, createdAt: row.created_at,
  };
}

export async function listOffers(conversationId: string): Promise<Offer[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("offers").select("*")
    .eq("conversation_id", conversationId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapOffer);
}

export async function makeOffer(input: {
  conversationId: string; productId: string; madeBy: string; amount: number; note: string;
}): Promise<Offer> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("offers").insert({
    conversation_id: input.conversationId, product_id: input.productId,
    made_by: input.madeBy, amount: input.amount, note: input.note,
    expires_at: new Date(Date.now() + 48 * 3_600_000).toISOString(),
  }).select().single();
  if (error) throw error;
  return mapOffer(data);
}

export async function acceptOffer(offerId: string): Promise<Offer> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_offer", { p_offer_id: offerId });
  if (error) throw error;
  return mapOffer(data as Row);
}

export async function counterOffer(offerId: string, amount: number, note: string): Promise<Offer> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("counter_offer", {
    p_offer_id: offerId, p_amount: amount, p_note: note,
  });
  if (error) throw error;
  return mapOffer(data as Row);
}

export async function withdrawOffer(offerId: string, userId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("offers").update({ status: "withdrawn" })
    .eq("id", offerId).eq("made_by", userId).eq("status", "pending");
}

// Meetups -------------------------------------------------------------------
export async function listMeetupSpots(): Promise<MeetupSpot[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("meetup_spots").select("*").order("name");
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, description: row.description }));
}

export async function listMeetups(conversationId: string): Promise<Meetup[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("meetups").select("*, meetup_spots(*)")
    .eq("conversation_id", conversationId).order("scheduled_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, conversationId: row.conversation_id, proposedBy: row.proposed_by,
    spotId: row.spot_id, customSpot: row.custom_spot,
    spot: row.meetup_spots ? { id: row.meetup_spots.id, name: row.meetup_spots.name, description: row.meetup_spots.description } : undefined,
    scheduledAt: row.scheduled_at, status: row.status, createdAt: row.created_at,
  }));
}

export async function proposeMeetup(input: {
  conversationId: string; proposedBy: string; spotId: string | null;
  customSpot: string | null; scheduledAt: string;
}): Promise<Meetup> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("meetups").insert({
    conversation_id: input.conversationId, proposed_by: input.proposedBy,
    spot_id: input.spotId, custom_spot: input.customSpot, scheduled_at: input.scheduledAt,
  }).select().single();
  if (error) throw error;
  return {
    id: data.id, conversationId: data.conversation_id, proposedBy: data.proposed_by,
    spotId: data.spot_id, customSpot: data.custom_spot, scheduledAt: data.scheduled_at,
    status: data.status, createdAt: data.created_at,
  };
}

export async function updateMeetup(id: string, patch: { status?: MeetupStatus; scheduledAt?: string }): Promise<void> {
  const supabase = await createClient();
  const changes: Row = {};
  if (patch.status) changes.status = patch.status;
  if (patch.scheduledAt) changes.scheduled_at = patch.scheduledAt;
  const { error } = await supabase.from("meetups").update(changes).eq("id", id);
  if (error) throw error;
}

// Deals and reviews ---------------------------------------------------------
export async function listDeals(userId: string): Promise<Deal[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("deals").select("*")
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => mapDeal(row));
}

function mapDeal(row: Row): Deal {
  return {
    id: row.id, productId: row.product_id, buyerId: row.buyer_id, sellerId: row.seller_id,
    agreedPrice: Number(row.agreed_price), buyerConfirmed: row.buyer_confirmed,
    sellerConfirmed: row.seller_confirmed, reservationReleased: row.reservation_released,
    completedAt: row.completed_at ?? null, createdAt: row.created_at,
  };
}

export async function getDeal(id: string): Promise<Deal | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("deals").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? mapDeal(data) : null;
}

export async function completeDeal(dealId: string): Promise<Deal> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_deal", { p_deal_id: dealId });
  if (error) throw error;
  return mapDeal(data as Row);
}

export async function releaseReservation(dealId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("release_reservation", { p_deal_id: dealId });
  if (error) throw error;
}

export async function listReviews(userId: string): Promise<Review[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("reviews").select("*")
    .eq("reviewee_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, dealId: row.deal_id, reviewerId: row.reviewer_id, revieweeId: row.reviewee_id,
    rating: row.rating, comment: row.comment, createdAt: row.created_at,
  }));
}

export async function makeReview(input: {
  dealId: string; reviewerId: string; revieweeId: string; rating: number; comment: string;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").insert({
    deal_id: input.dealId, reviewer_id: input.reviewerId, reviewee_id: input.revieweeId,
    rating: input.rating, comment: input.comment,
  });
  if (error) throw error;
}

// Notifications and campus verification -------------------------------------
export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("notifications").select("*")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(40);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, userId: row.user_id, conversationId: row.conversation_id,
    type: row.type, title: row.title, body: row.body ?? "",
    readAt: row.read_at ?? null, createdAt: row.created_at,
  }));
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId);
}

export async function notify(input: {
  userId: string; conversationId?: string; type: string; title: string; body?: string;
}): Promise<void> {
  const supabase = await createClient();
  await supabase.from("notifications").insert({
    user_id: input.userId, conversation_id: input.conversationId ?? null,
    type: input.type, title: input.title, body: input.body ?? "",
  });
}

// Campus verification is handled in app/actions/chat.ts through the
// service-role RPCs in migration 0018; the OTP hash is never sent to a client.

export async function createReport(input: {
  reporterId: string;
  targetType: "product" | "user";
  targetId: string;
  reason: string;
  details: string;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({
    reporter_id: input.reporterId,
    product_id: input.targetType === "product" ? input.targetId : null,
    user_id: input.targetType === "user" ? input.targetId : null,
    reason: input.reason,
    details: input.details,
  });
  if (error) throw error;
}
