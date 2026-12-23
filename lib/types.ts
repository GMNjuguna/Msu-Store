export type SystemBill = {
  id: string;
  name: string;
  amount: string;
  cycle: "monthly" | "yearly" | "one-time";
  dueDate: string;
  status: "unpaid" | "paid";
  notes?: string;
};

export type VerifyResult = { ok: boolean; message?: string; error?: string; devCode?: string; channel?: "sms" | "dev" };

export type Condition = "New" | "Used";
export type ProductStatus = "available" | "reserved" | "sold";

export interface User {
  id: string;
  email?: string;
  username: string;
  name: string;
  photoUrl: string | null;
  phone?: string | null;
  location: string | null;
  createdAt: string;
  itemCount?: number;
  lastSeenAt?: string | null;
  verifiedAt?: string | null;
  campusEmail?: string | null;
  role?: "user" | "admin" | "super_admin" | "finance_admin" | "support_admin" | "developer_admin";
  status?: "active" | "suspended" | "banned";
  suspendedUntil?: string | null;
  statusReason?: string | null;
  itemsSold?: number;
  averageRating?: number | null;
  reviewCount?: number;
  notificationsEnabled?: boolean;
}

export interface Product {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: Condition;
  location: string;
  photos: string[];
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string | null;
  seller?: User;
}

export type MessageType = "text" | "image" | "offer" | "meetup" | "system";

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  imageUrl: string | null;
  imageUrls?: string[];
  type?: MessageType;
  replyToId?: string | null;
  replyTo?: Message | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  deliveredAt?: string | null;
  readAt: string | null;
  createdAt: string;
  /** Client-only optimistic state. */
  localState?: "sending" | "failed";
}

export interface Conversation {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  createdAt: string;
  lastMessageAt?: string;
  product?: Product;
  buyer?: User;
  seller?: User;
  lastMessage?: Message | null;
  unreadCount?: number;
  otherUnreadCount?: number;
  settings?: { pinned: boolean; archived: boolean; muted: boolean };
}

export type OfferStatus = "pending" | "countered" | "accepted" | "declined" | "withdrawn" | "expired";

export interface Offer {
  id: string;
  conversationId: string;
  productId: string;
  madeBy: string;
  amount: number;
  note: string;
  status: OfferStatus;
  parentOfferId: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface MeetupSpot {
  id: string;
  name: string;
  description: string;
}

export type MeetupStatus = "proposed" | "confirmed" | "cancelled";

export interface Meetup {
  id: string;
  conversationId: string;
  proposedBy: string;
  spotId: string | null;
  customSpot: string | null;
  spot?: MeetupSpot;
  scheduledAt: string;
  status: MeetupStatus;
  createdAt: string;
}

export interface Deal {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  agreedPrice: number;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  reservationReleased: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface Review {
  id: string;
  dealId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  conversationId: string | null;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface Block {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: "product" | "user";
  targetId: string;
  reason: string;
  details: string;
  createdAt: string;
}

export type OtpPurpose = "signup" | "reset";
export type AuthStep = "login" | "signup" | "verify" | "forgot" | "resetPassword" | "success";

export interface ActionState {
  error?: string;
  retryAfter?: number;
  ok?: boolean;
  message?: string;
  kind?: AuthStep | "verified" | "resetDone";
  purpose?: OtpPurpose;
  email?: string;
  context?: { username: string; name: string; email: string };
  conversationId?: string;
  productId?: string;
  offerId?: string;
  meetupId?: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  type: "listing" | "user" | "message" | "request";
  targetId: string;
  productId: string | null;
  userId: string | null;
  conversationId: string | null;
  reason: string;
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  assignedTo: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditItem {
  id: string;
  actor: string | null;
  target: string | null;
  action: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface VerificationRequestItem {
  id: string;
  userId: string;
  type: "campus_email" | "vendor";
  note: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy: string | null;
  reviewNote: string;
  createdAt: string;
}

export interface AdminCounts {
  newUsersWeek: number;
  activeListings: number;
  openReports: number;
  itemsSold: number;
  messagesSent: number;
}

export interface Viewer {
  id: string;
  role?: "user" | "admin" | "super_admin" | "finance_admin" | "support_admin" | "developer_admin";
  status?: "active" | "suspended" | "banned";
  statusReason?: string | null;
  suspendedUntil?: string | null;
  username: string;
  name: string;
  photoUrl: string | null;
  location: string | null;
  createdAt: string;
  notificationsEnabled?: boolean;
}
