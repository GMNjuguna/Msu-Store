/** Thin line icons in the Lucide style, kept local so there is no icon dependency. */
type P = { className?: string };

function Svg({ children, className = "h-4 w-4" }: P & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const Search = (p: P) => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></Svg>;
export const Bell = (p: P) => <Svg {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9" /><path d="M10 21h4" /></Svg>;
export const MessageCircle = (p: P) => <Svg {...p}><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l1.9-5.7A8.4 8.4 0 1 1 21 11.5Z" /></Svg>;
export const Sun = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>;
export const Moon = (p: P) => <Svg {...p}><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></Svg>;
export const ShoppingBag = (p: P) => <Svg {...p}><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></Svg>;
export const Plus = (p: P) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const RefreshCw = (p: P) => <Svg {...p}><path d="M20 11a8 8 0 1 0-2.3 6.2" /><path d="M20 5v6h-6" /></Svg>;
export const X = (p: P) => <Svg {...p}><path d="M18 6 6 18M6 6l12 12" /></Svg>;
export const ChevronDown = (p: P) => <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>;
export const ChevronLeft = (p: P) => <Svg {...p}><path d="m15 18-6-6 6-6" /></Svg>;
export const ChevronRight = (p: P) => <Svg {...p}><path d="m9 18 6-6-6-6" /></Svg>;
export const User = (p: P) => <Svg {...p}><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></Svg>;
export const LogOut = (p: P) => <Svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></Svg>;
export const LogIn = (p: P) => <Svg {...p}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="m10 17 5-5-5-5M3 12h12" /></Svg>;
export const UserPlus = (p: P) => <Svg {...p}><path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="3.5" /><path d="M19 8v6M16 11h6" /></Svg>;
export const Check = (p: P) => <Svg {...p}><path d="m5 12 4.5 4.5L19 7" /></Svg>;
export const Download = (p: P) => <Svg {...p}><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></Svg>;
export const Sparkles = (p: P) => <Svg {...p}><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></Svg>;
export const CheckCheck = (p: P) => <Svg {...p}><path d="m2 12 4 4 8-9M10 15l2 2 10-11" /></Svg>;
export const Image = (p: P) => <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5L5 20" /></Svg>;
export const Send = (p: P) => <Svg {...p}><path d="m3 11 18-8-8 18-2.5-7.5L3 11Z" /><path d="m10.5 13.5 5-5" /></Svg>;
export const MapPin = (p: P) => <Svg {...p}><path d="M12 21s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11Z" /><circle cx="12" cy="10" r="2" /></Svg>;
export const Mail = (p: P) => <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></Svg>;
export const Shield = (p: P) => <Svg {...p}><path d="M12 3 5 6v5c0 4.6 2.9 8.5 7 10 4.1-1.5 7-5.4 7-10V6l-7-3Z" /></Svg>;
export const Flag = (p: P) => <Svg {...p}><path d="M5 21V4m0 1h11l-2 4 2 4H5" /></Svg>;
export const Camera = (p: P) => <Svg {...p}><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>;
export const Trash = (p: P) => <Svg {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" /></Svg>;
export const Edit = (p: P) => <Svg {...p}><path d="m4 16 11-11 4 4L8 20H4v-4Z" /></Svg>;
export const Megaphone = (p: P) => <Svg {...p}><path d="m3 11 14-6v14L3 13v-2Z" /><path d="M17 8a3 3 0 0 1 0 6M6 14v5" /></Svg>;
export const Sliders = (p: P) => <Svg {...p}><path d="M4 6h10M18 6h2M4 12h3M11 12h9M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></Svg>;
export const Eye = (p: P) => <Svg {...p}><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></Svg>;
export const EyeOff = (p: P) => <Svg {...p}><path d="m3 3 18 18" /><path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c6.4 0 10 6 10 6a16 16 0 0 1-3.2 3.7M6.2 8.2A16 16 0 0 0 2 12s3.6 6 10 6a9.7 9.7 0 0 0 3.8-.8" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></Svg>;
export const ShoppingCart = (p: P) => <Svg {...p}><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2 3h2.5l2.2 11.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21 7H5" /></Svg>;
export const Pin = (p: P) => <Svg {...p}><path d="m15 3 6 6-3 1-4 5 1 4-2 2-5-5-6 6M6 15l-3-3 6-6 4 1 5-4 3 3-4 5-1 4-2 2-4-5-4-1Z" /></Svg>;
export const Archive = (p: P) => <Svg {...p}><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" /></Svg>;
export const Info = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Svg>;
export const More = (p: P) => <Svg {...p}><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></Svg>;
export const Smile = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></Svg>;
export const Paperclip = (p: P) => <Svg {...p}><path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7" /></Svg>;
export const BellOff = (p: P) => <Svg {...p}><path d="M3 3l18 18M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16M10 21h4" /></Svg>;
export const Calendar = (p: P) => <Svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></Svg>;
export const Tag = (p: P) => <Svg {...p}><path d="M20 12 12 20 4 12V4h8l8 8Z" /><circle cx="8" cy="8" r="1" /></Svg>;
export const Reply = (p: P) => <Svg {...p}><path d="m9 17-5-5 5-5M4 12h10a6 6 0 0 1 6 6v1" /></Svg>;
export const Star = (p: P) => <Svg {...p}><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9L12 3Z" /></Svg>;
export const ShieldCheck = (p: P) => <Svg {...p}><path d="M12 3 5 6v5c0 4.6 2.9 8.5 7 10 4.1-1.5 7-5.4 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></Svg>;
export const External = (p: P) => <Svg {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Svg>;
export const Phone = (p: P) => <Svg {...p}><path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 5 5L15 12l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 4 5a2 2 0 0 1 2-2Z" /></Svg>;
export const HelpCircle = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4M12 17h.01" /></Svg>;
