import { CATEGORY_IMAGE_MAP } from "./constants";

export type CategoryScope =
  | "directory"
  | "marketplace"
  | "rentals"
  | "tourism"
  | "community"
  | "transport"
  | "people"
  | "hub";

export interface SeedCategoryConfig {
  id: string;
  scope: CategoryScope;
  key: string;
  label: string;
  iconName: string | null;
  iconImageUrl: string | null;
  defaultImageUrl: string | null;
  sortOrder: number;
}

export interface SeedSiteMediaSlot {
  id: string;
  slotKey: string;
  label: string;
  pageName: string;
  description: string;
  imageUrl: string | null;
  iconName: string | null;
  altText: string;
}

export const BUILTIN_IMAGES = [
  {
    id: "media_builtin_hero",
    filename: "chaliyam-hero.jpg",
    originalName: "Chaliyam Pulimuttu Hero.jpg",
    url: "/images/chaliyam-hero.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_market",
    filename: "chaliyam-market.jpg",
    originalName: "Chaliyam Market & POS.jpg",
    url: "/images/chaliyam-market.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_bakery",
    filename: "chaliyam-bakery.jpg",
    originalName: "Chaliyam Bakery & Food.jpg",
    url: "/images/chaliyam-bakery.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_garden",
    filename: "chaliyam-garden.jpg",
    originalName: "Chaliyam Garden & Campus.jpg",
    url: "/images/chaliyam-garden.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_harbour",
    filename: "chaliyam-harbour.jpg",
    originalName: "Chaliyam Harbour & Ferry.jpg",
    url: "/images/chaliyam-harbour.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_heritage",
    filename: "chaliyam-heritage.jpg",
    originalName: "Chaliyam Heritage & Civic.jpg",
    url: "/images/chaliyam-heritage.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_transport",
    filename: "chaliyam-transport.jpg",
    originalName: "Chaliyam Transport & Rentals.jpg",
    url: "/images/chaliyam-transport.jpg",
    mimeType: "image/jpeg",
    source: "builtin",
  },
  {
    id: "media_builtin_logo",
    filename: "chaliyam-logo.svg",
    originalName: "Chaliyam Brand Mark.svg",
    url: "/images/chaliyam-logo.svg",
    mimeType: "image/svg+xml",
    source: "builtin",
  },
  {
    id: "media_builtin_logo_full",
    filename: "chaliyam-logo-full.svg",
    originalName: "Chaliyam Horizontal Wordmark.svg",
    url: "/images/chaliyam-logo-full.svg",
    mimeType: "image/svg+xml",
    source: "builtin",
  },
] as const;

const DIR_ICON_MAP: Record<string, string> = {
  "Supermarket & Grocery": "ShoppingCart",
  "Bakery & Coolbar": "CakeSlice",
  "Hotels & Food": "Utensils",
  "Medical & Healthcare": "HeartPulse",
  "Fashion & Lifestyle": "Shirt",
  "Stationery & Gifts": "Gift",
  "Electronics & Digital": "Smartphone",
  "Meat, Poultry & Fish": "Fish",
  "Education & Schools": "GraduationCap",
  "Banks & Co-operatives": "Landmark",
  "Worship & Heritage": "Moon",
  "Hardware & Industry": "Wrench",
  "Transport & Fuel": "Fuel",
  "Fitness & Studio": "Dumbbell",
  "Tourism & Community": "Compass",
  "Bunk Shops": "Store",
  "Public Services": "ShieldCheck",
};

export const DIRECTORY_CATEGORY_CONFIGS: SeedCategoryConfig[] = Object.keys(DIR_ICON_MAP).map(
  (key, idx) => ({
    id: `cat_dir_${idx + 1}`,
    scope: "directory",
    key,
    label: key,
    iconName: DIR_ICON_MAP[key] || "Store",
    iconImageUrl: null,
    defaultImageUrl: CATEGORY_IMAGE_MAP[key] || "/images/chaliyam-hero.jpg",
    sortOrder: idx + 1,
  })
);

export const MARKETPLACE_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_mkt_1", scope: "marketplace", key: "Electronics", label: "Electronics", iconName: "Laptop", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-hero.jpg", sortOrder: 1 },
  { id: "cat_mkt_2", scope: "marketplace", key: "Vehicles", label: "Vehicles", iconName: "Bike", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 2 },
  { id: "cat_mkt_3", scope: "marketplace", key: "Home & Furniture", label: "Home & Furniture", iconName: "Sofa", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-market.jpg", sortOrder: 3 },
  { id: "cat_mkt_4", scope: "marketplace", key: "Fresh Produce & Food", label: "Fresh Produce & Food", iconName: "Apple", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-bakery.jpg", sortOrder: 4 },
  { id: "cat_mkt_5", scope: "marketplace", key: "Fashion & Accessories", label: "Fashion & Accessories", iconName: "Shirt", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-market.jpg", sortOrder: 5 },
  { id: "cat_mkt_6", scope: "marketplace", key: "Fishing & Marine Gear", label: "Fishing & Marine Gear", iconName: "Anchor", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-harbour.jpg", sortOrder: 6 },
  { id: "cat_mkt_7", scope: "marketplace", key: "Books & Study", label: "Books & Study", iconName: "BookOpen", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-garden.jpg", sortOrder: 7 },
  { id: "cat_mkt_8", scope: "marketplace", key: "Services & Local Goods", label: "Services & Local Goods", iconName: "Package", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-market.jpg", sortOrder: 8 },
];

export const RENTAL_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_ren_1", scope: "rentals", key: "car", label: "Cars", iconName: "Car", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 1 },
  { id: "cat_ren_2", scope: "rentals", key: "bike", label: "Bikes", iconName: "Bike", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-hero.jpg", sortOrder: 2 },
  { id: "cat_ren_3", scope: "rentals", key: "scooter", label: "Scooters", iconName: "Navigation", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 3 },
  { id: "cat_ren_4", scope: "rentals", key: "van", label: "Vans & Tempo", iconName: "Bus", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 4 },
  { id: "cat_ren_5", scope: "rentals", key: "ev", label: "Electric Vehicles", iconName: "Zap", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 5 },
  { id: "cat_ren_6", scope: "rentals", key: "driver_male", label: "Male Drivers", iconName: "UserCheck", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 6 },
  { id: "cat_ren_7", scope: "rentals", key: "driver_female", label: "Female Drivers", iconName: "User", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 7 },
];

export const TOURISM_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_tour_1", scope: "tourism", key: "trip_spot", label: "Trip Spots", iconName: "Compass", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-garden.jpg", sortOrder: 1 },
  { id: "cat_tour_2", scope: "tourism", key: "food_spot", label: "Best Food Spots", iconName: "Utensils", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-bakery.jpg", sortOrder: 2 },
  { id: "cat_tour_3", scope: "tourism", key: "stay", label: "Best Stays", iconName: "Home", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 3 },
];

export const COMMUNITY_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_comm_1", scope: "community", key: "club", label: "Club", iconName: "Trophy", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-harbour.jpg", sortOrder: 1 },
  { id: "cat_comm_2", scope: "community", key: "kudumbashree", label: "Kudumbashree", iconName: "Handshake", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-bakery.jpg", sortOrder: 2 },
  { id: "cat_comm_3", scope: "community", key: "political_party", label: "Political Party Office", iconName: "Flag", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-heritage.jpg", sortOrder: 3 },
  { id: "cat_comm_4", scope: "community", key: "team", label: "Local Team", iconName: "Users", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-harbour.jpg", sortOrder: 4 },
  { id: "cat_comm_5", scope: "community", key: "trust", label: "Trust / Foundation", iconName: "Heart", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-hero.jpg", sortOrder: 5 },
  { id: "cat_comm_6", scope: "community", key: "education", label: "Education Group", iconName: "GraduationCap", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-garden.jpg", sortOrder: 6 },
  { id: "cat_comm_7", scope: "community", key: "religious", label: "Religious & Heritage", iconName: "Moon", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-heritage.jpg", sortOrder: 7 },
];

export const TRANSPORT_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_tr_1", scope: "transport", key: "ksrtc", label: "KSRTC Bus", iconName: "Bus", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 1 },
  { id: "cat_tr_2", scope: "transport", key: "govt_bus", label: "Govt. Bus", iconName: "Bus", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 2 },
  { id: "cat_tr_3", scope: "transport", key: "private_bus", label: "Private Bus", iconName: "Bus", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 3 },
  { id: "cat_tr_4", scope: "transport", key: "jankar_boat", label: "Jankar (Car Ferry)", iconName: "Ship", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-harbour.jpg", sortOrder: 4 },
  { id: "cat_tr_5", scope: "transport", key: "jetty", label: "Boat Jetty", iconName: "Anchor", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-harbour.jpg", sortOrder: 5 },
  { id: "cat_tr_6", scope: "transport", key: "taxi", label: "Taxi Service", iconName: "Car", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 6 },
  { id: "cat_tr_7", scope: "transport", key: "auto_stand", label: "AutoRickshaw Stand", iconName: "Navigation", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-transport.jpg", sortOrder: 7 },
];

export const PEOPLE_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_ppl_1", scope: "people", key: "ward_member", label: "Ward Member", iconName: "UserCheck", iconImageUrl: null, defaultImageUrl: null, sortOrder: 1 },
  { id: "cat_ppl_2", scope: "people", key: "police", label: "Coastal Police", iconName: "Shield", iconImageUrl: null, defaultImageUrl: null, sortOrder: 2 },
  { id: "cat_ppl_3", scope: "people", key: "leader", label: "Community Leader", iconName: "Award", iconImageUrl: null, defaultImageUrl: null, sortOrder: 3 },
  { id: "cat_ppl_4", scope: "people", key: "healthcare", label: "Healthcare Specialist", iconName: "Stethoscope", iconImageUrl: null, defaultImageUrl: null, sortOrder: 4 },
  { id: "cat_ppl_5", scope: "people", key: "educator", label: "Educator", iconName: "GraduationCap", iconImageUrl: null, defaultImageUrl: null, sortOrder: 5 },
  { id: "cat_ppl_6", scope: "people", key: "Home Repairs", label: "Home Repairs (Freelance)", iconName: "Wrench", iconImageUrl: null, defaultImageUrl: null, sortOrder: 6 },
  { id: "cat_ppl_7", scope: "people", key: "Food & Catering", label: "Food & Catering (Freelance)", iconName: "Utensils", iconImageUrl: null, defaultImageUrl: "/images/chaliyam-bakery.jpg", sortOrder: 7 },
  { id: "cat_ppl_8", scope: "people", key: "Digital & Design", label: "Digital & Design (Freelance)", iconName: "Sparkles", iconImageUrl: null, defaultImageUrl: null, sortOrder: 8 },
];

export const HUB_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  { id: "cat_hub_1", scope: "hub", key: "/directory", label: "Shop Directory", iconName: "Store", iconImageUrl: null, defaultImageUrl: null, sortOrder: 1 },
  { id: "cat_hub_2", scope: "hub", key: "/pos", label: "Offline POS", iconName: "Calculator", iconImageUrl: null, defaultImageUrl: null, sortOrder: 2 },
  { id: "cat_hub_3", scope: "hub", key: "/marketplace", label: "Marketplace", iconName: "ShoppingBag", iconImageUrl: null, defaultImageUrl: null, sortOrder: 3 },
  { id: "cat_hub_4", scope: "hub", key: "/jobs", label: "Job Portal", iconName: "Briefcase", iconImageUrl: null, defaultImageUrl: null, sortOrder: 4 },
  { id: "cat_hub_5", scope: "hub", key: "/rentals", label: "Rentals", iconName: "Car", iconImageUrl: null, defaultImageUrl: null, sortOrder: 5 },
  { id: "cat_hub_6", scope: "hub", key: "/transport", label: "Time Charts", iconName: "Bus", iconImageUrl: null, defaultImageUrl: null, sortOrder: 6 },
  { id: "cat_hub_7", scope: "hub", key: "/tourism", label: "Tourism", iconName: "Compass", iconImageUrl: null, defaultImageUrl: null, sortOrder: 7 },
  { id: "cat_hub_8", scope: "hub", key: "/community", label: "Communities", iconName: "Users", iconImageUrl: null, defaultImageUrl: null, sortOrder: 8 },
];

export const DEFAULT_CATEGORY_CONFIGS: SeedCategoryConfig[] = [
  ...DIRECTORY_CATEGORY_CONFIGS,
  ...MARKETPLACE_CATEGORY_CONFIGS,
  ...RENTAL_CATEGORY_CONFIGS,
  ...TOURISM_CATEGORY_CONFIGS,
  ...COMMUNITY_CATEGORY_CONFIGS,
  ...TRANSPORT_CATEGORY_CONFIGS,
  ...PEOPLE_CATEGORY_CONFIGS,
  ...HUB_CATEGORY_CONFIGS,
];

export const DEFAULT_SITE_MEDIA_SLOTS: SeedSiteMediaSlot[] = [
  {
    id: "slot_home_hero",
    slotKey: "home_hero",
    label: "Homepage Hero Banner",
    pageName: "Home Page (/)",
    description: "Full-bleed background banner behind the Chaliyam hero search and ecosystem metrics.",
    imageUrl: "/images/chaliyam-hero.jpg",
    iconName: null,
    altText: "Chaliyam Pulimuttu breakwater where the Chaliyar river meets the Arabian Sea",
  },
  {
    id: "slot_home_pos_spotlight",
    slotKey: "home_pos_spotlight",
    label: "Offline POS Spotlight Image",
    pageName: "Home Page (/)",
    description: "Feature preview image shown in the Offline-First GST POS card on the homepage.",
    imageUrl: "/images/chaliyam-market.jpg",
    iconName: null,
    altText: "Modern Kerala supermarket checkout powered by Chaliyam Offline POS",
  },
  {
    id: "slot_transport_banner",
    slotKey: "transport_banner",
    label: "Transport & Ferry Hero Image",
    pageName: "Transport (/transport)",
    description: "Coastal jetty / harbour photo featured at the top of the Transport Time Charts page.",
    imageUrl: "/images/chaliyam-harbour.jpg",
    iconName: null,
    altText: "Chaliyam ferry jetty and coastal harbour morning",
  },
  {
    id: "slot_brand_logo",
    slotKey: "brand_logo",
    label: "Platform Brand Logo (Header & Footer)",
    pageName: "Global Header & Footer",
    description: "Bespoke Chaliyam estuary emblem in the header and footer. Keep default mark, pick any icon, or upload a custom logo.",
    imageUrl: null,
    iconName: "ChaliyamMark",
    altText: "Chaliyam Platform Logo",
  },
  {
    id: "slot_og_default",
    slotKey: "og_default",
    label: "Default Social / OpenGraph Image",
    pageName: "SEO & Social Previews",
    description: "Fallback preview image used for metadata and listings without custom photos.",
    imageUrl: "/images/chaliyam-hero.jpg",
    iconName: null,
    altText: "Chaliyam Digital Ecosystem",
  },
];
