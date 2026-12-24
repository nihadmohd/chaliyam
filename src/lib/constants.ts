function resolveSiteUrl(raw?: string): string {
  const cleaned = (raw || "").trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "");
  if (!cleaned) return "https://chaliyam.vercel.app";
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    return new URL(withProto).toString().replace(/\/$/, "");
  } catch {
    return "https://chaliyam.vercel.app";
  }
}

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const PHOTO_FALLBACK_EMAIL =
  (process.env.NEXT_PUBLIC_PHOTO_FALLBACK_EMAIL || "intobusyness@gmail.com")
    .trim()
    .replace(/^["']|["']$/g, "") || "intobusyness@gmail.com";

// Exact 25 strictly whitelisted email domains mandated for Chaliyam registration
export const ALLOWED_EMAIL_DOMAINS = [
  "@gmail.com",
  "@outlook.com",
  "@hotmail.com",
  "@icloud.com",
  "@yahoo.com",
  "@proton.me",
  "@protonmail.com",
  "@qq.com",
  "@163.com",
  "@126.com",
  "@yandex.com",
  "@yandex.ru",
  "@mail.ru",
  "@web.de",
  "@gmx.de",
  "@gmx.com",
  "@mailbox.org",
  "@seznam.cz",
  "@wp.pl",
  "@onet.pl",
  "@interia.pl",
  "@o2.pl",
  "@abv.bg",
  "@rediffmail.com",
  "@zoho.com",
] as const;

export const ALLOWED_EMAIL_DOMAIN_SET = new Set<string>(ALLOWED_EMAIL_DOMAINS);

export function isWhitelistedEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0) return false;
  const domain = normalized.slice(atIndex);
  return ALLOWED_EMAIL_DOMAIN_SET.has(domain);
}

export const ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "VERIFIED_USER",
  "STANDARD_USER",
] as const;
export type UserRole = (typeof ROLES)[number];

export const ADMIN_ROLES: UserRole[] = ["SUPER_ADMIN", "ADMIN"];
export const POS_STAFF_ROLES: UserRole[] = ["SUPER_ADMIN", "ADMIN", "MANAGER", "CASHIER"];
export const VERIFIED_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "VERIFIED_USER",
];

export const DIRECTORY_CATEGORIES = [
  "Supermarket & Grocery",
  "Bakery & Coolbar",
  "Hotels & Food",
  "Medical & Healthcare",
  "Fashion & Lifestyle",
  "Stationery & Gifts",
  "Electronics & Digital",
  "Meat, Poultry & Fish",
  "Education & Schools",
  "Banks & Co-operatives",
  "Worship & Heritage",
  "Hardware & Industry",
  "Transport & Fuel",
  "Fitness & Studio",
  "Tourism & Community",
  "Bunk Shops",
  "Public Services",
] as const;

export const MARKETPLACE_CATEGORIES = [
  "Electronics",
  "Vehicles",
  "Home & Furniture",
  "Fresh Produce & Food",
  "Fashion & Accessories",
  "Fishing & Marine Gear",
  "Books & Study",
  "Services & Local Goods",
] as const;

export const RENTAL_CATEGORIES = [
  { id: "car", label: "Cars" },
  { id: "bike", label: "Bikes" },
  { id: "scooter", label: "Scooters" },
  { id: "van", label: "Vans & Tempo" },
  { id: "ev", label: "Electric Vehicles" },
  { id: "driver_male", label: "Male Drivers" },
  { id: "driver_female", label: "Female Drivers" },
] as const;

export const TRANSPORT_TYPES = [
  { id: "ksrtc", label: "KSRTC Bus" },
  { id: "govt_bus", label: "Govt. Bus" },
  { id: "private_bus", label: "Private Bus" },
  { id: "jankar_boat", label: "Jankar (Car Ferry)" },
  { id: "jetty", label: "Boat Jetty" },
  { id: "taxi", label: "Taxi Service" },
  { id: "auto_stand", label: "AutoRickshaw Stand" },
] as const;

export const CHALIYAM_COORDS = {
  lat: 11.1636,
  lng: 75.8068,
};

export const CHALIYAM_NAP = {
  name: "Chaliyam Digital Ecosystem",
  address: "Chaliyam Harbour Road, Near Yaaram Bus Stop, Kozhikode, Kerala 673301, India",
  phone: "+91 495 247 0100",
  email: PHOTO_FALLBACK_EMAIL,
  region: "Chaliyam, Kadalundi Grama Panchayat, Kozhikode District, Kerala",
  postalCode: "673301",
};

export const CHALIYAM_FAQS = [
  {
    q: "Where is the best bakery near Chaliyam harbour?",
    a: "Popular bakeries and coolbars near Chaliyam Harbour and main road include Choice Bakery, Ayisha's Bakery, Sweet World, Cake N Treat, Mubarak Coolbar, and Bharaka Coolbar & Tea Shop — all listed with exact maps and timings in the Chaliyam Directory.",
  },
  {
    q: "Which medical stores and clinics are available in Chaliyam?",
    a: "Chaliyam hosts Bhartiya Jan Aushadhi Kendra, Chaliyam Medicals, Breeze Pharma, Mythri Medicals, Manglodayam Vaydyashala (Ayurvedic pharmacy), Dr. Rinsina's Homeo Speciality Clinic, KP Dental Clinic, and New Shifa Speciality Clinic.",
  },
  {
    q: "How do I check Chaliyam KSRTC bus, private bus, and Jankar boat timings?",
    a: "Open the Chaliyam Transport Hub to view community-verified timetables for KSRTC, government buses, private buses from Yaaram Bus Stop, the Chaliyam–Beypore Jankar boat ferry, boat jetty departures, taxis, and the AutoRickshaw stand. Verified operators can submit schedule edits for admin approval.",
  },
  {
    q: "How do local shops in Chaliyam use the offline-first POS billing system?",
    a: "Approved business accounts receive a multi-tenant offline-first POS terminal at /pos featuring keyboard-driven checkout, barcode scanning, weighing scale integration, GST input tax credit purchases, split payments (Cash/UPI/Card/Loyalty), Hold Bill, GSTR-1/GSTR-3B exports, and automatic background Outbox sync using idempotency keys.",
  },
  {
    q: "How do I submit photos if direct photo upload fails on Chaliyam?",
    a: `Use the Photo Upload Email Fallback: send your images to ${PHOTO_FALLBACK_EMAIL} using the auto-generated subject line shown on your listing form (for example, [CHALIYAM-PHOTO] DIR-slug - Shop Name). Our admin team attaches them directly to your page.`,
  },
  {
    q: "What are the best places to visit around Chaliyam, Kozhikode?",
    a: "Top spots include the scenic Chaliyam Pulimuttu & Beach breakwater, Chaliyam Harbour wholesale fish market, Hortus Malabaricus botanical garden, Yaaram & Noorudheen Sheikh Maqams, historic Masjids, and nearby Kadalundi riverfront food stops such as Hotel Safa, Tasty Hut, Thalassery Cafe, and Minor Foods.",
  },
  {
    q: "Which email domains are accepted for registration on Chaliyam?",
    a: "Chaliyam accepts only 25 verified consumer email providers (including Gmail, Outlook, Hotmail, iCloud, Yahoo, Proton, Zoho, Rediffmail, Yandex, GMX, Mail.ru, QQ, 163, 126, and approved European domains). OTP login is disabled — every new account is manually reviewed and approved by an admin.",
  },
  {
    q: "Do Chaliyam rentals charge online platform payment fees?",
    a: "No. Vehicle and driver rentals (cars, bikes, scooters, vans, EVs, male/female drivers, vehicle-only, driver-only, or combined) use a direct deal / Cash on Delivery workflow between renter and provider with no platform payment gateway.",
  },
];

export const CATEGORY_IMAGE_MAP: Record<string, string> = {
  "Supermarket & Grocery": "/images/chaliyam-market.jpg",
  "Bakery & Coolbar": "/images/chaliyam-bakery.jpg",
  "Hotels & Food": "/images/chaliyam-bakery.jpg",
  "Medical & Healthcare": "/images/chaliyam-garden.jpg",
  "Fashion & Lifestyle": "/images/chaliyam-market.jpg",
  "Stationery & Gifts": "/images/chaliyam-market.jpg",
  "Electronics & Digital": "/images/chaliyam-hero.jpg",
  "Meat, Poultry & Fish": "/images/chaliyam-harbour.jpg",
  "Education & Schools": "/images/chaliyam-garden.jpg",
  "Banks & Co-operatives": "/images/chaliyam-heritage.jpg",
  "Worship & Heritage": "/images/chaliyam-heritage.jpg",
  "Hardware & Industry": "/images/chaliyam-harbour.jpg",
  "Transport & Fuel": "/images/chaliyam-transport.jpg",
  "Fitness & Studio": "/images/chaliyam-hero.jpg",
  "Tourism & Community": "/images/chaliyam-garden.jpg",
  "Bunk Shops": "/images/chaliyam-harbour.jpg",
  "Public Services": "/images/chaliyam-heritage.jpg",
};

export function generatePhotoFallbackSubject(
  entityType: string,
  entityId: string,
  entityName: string
): string {
  const cleanName = entityName.replace(/[\r\n]+/g, " ").trim().slice(0, 60);
  const typeTag = entityType.toUpperCase().slice(0, 12);
  const idTag = entityId.slice(0, 16);
  return `[CHALIYAM-PHOTO] ${typeTag}-${idTag} - ${cleanName}`;
}

export function buildPhotoFallbackMailto(
  entityType: string,
  entityId: string,
  entityName: string,
  email: string = PHOTO_FALLBACK_EMAIL
): { subject: string; mailtoUrl: string; body: string } {
  const subject = generatePhotoFallbackSubject(entityType, entityId, entityName);
  const body = [
    `Hello Chaliyam Admin Team,`,
    ``,
    `Please attach the enclosed photos to my listing on chaliyam.vercel.app:`,
    `- Reference Type: ${entityType}`,
    `- Reference ID: ${entityId}`,
    `- Listing / Name: ${entityName}`,
    `- Photo Role (Main / Interior / Event / Product): `,
    ``,
    `Thank you!`,
  ].join("\n");
  const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, mailtoUrl, body };
}

export function generateAdInquirySubject(listingId: string, listingName: string): string {
  const cleanName = listingName.replace(/[\r\n]+/g, " ").trim().slice(0, 60);
  const idTag = listingId.slice(0, 18);
  return `[CHALIYAM-AD] AD-${idTag} - ${cleanName}`;
}

export function buildAdInquiryMailto(
  listingId: string,
  listingName: string,
  listingSlug: string,
  email: string = PHOTO_FALLBACK_EMAIL,
  rateCardText?: string
): { subject: string; mailtoUrl: string; body: string } {
  const subject = generateAdInquirySubject(listingId, listingName);
  const body = [
    `Hello Chaliyam Super Admin,`,
    ``,
    `I would like to place an advertisement in the designated ad space for my shop on ${SITE_URL}:`,
    `- Shop / Listing Name: ${listingName}`,
    `- Reference ID: ${listingId}`,
    `- Shop Page URL: ${SITE_URL}/directory/${listingSlug}`,
    ...(rateCardText ? [`- Listed Rate Card: ${rateCardText}`] : []),
    `- Desired Ad Headline / Offer: `,
    `- Preferred Duration (e.g. 1 month / 3 months): `,
    `- Contact Phone / WhatsApp: `,
    ``,
    `Please reply with placement confirmation and payment instructions.`,
    ``,
    `Thank you!`,
  ].join("\n");
  const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, mailtoUrl, body };
}
