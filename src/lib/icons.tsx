import React from "react";
import {
  Anchor,
  Apple,
  Award,
  Beef,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  CakeSlice,
  Calculator,
  Camera,
  Car,
  Coffee,
  Compass,
  Cookie,
  CreditCard,
  Cross,
  Dumbbell,
  Fish,
  Flag,
  Fuel,
  Gift,
  Globe,
  GraduationCap,
  Hammer,
  Handshake,
  Heart,
  HeartPulse,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Lamp,
  Landmark,
  Laptop,
  MapPin,
  Megaphone,
  Moon,
  Music,
  Navigation,
  Package,
  Pill,
  Plane,
  Scale,
  Scissors,
  Shield,
  ShieldCheck,
  Ship,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Smile,
  Sofa,
  Sparkles,
  Star,
  Stethoscope,
  Store,
  Sun,
  Trees,
  Trophy,
  Tv,
  User,
  UserCheck,
  UserCog,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ChaliyamMark } from "@/components/shared/ChaliyamLogo";
import { cn } from "./utils";

export interface IconOption {
  name: string;
  label: string;
  group: string;
  icon?: LucideIcon;
}

export const ICON_OPTIONS: IconOption[] = [
  { name: "ChaliyamMark", label: "Chaliyam Emblem", group: "Brand" },
  { name: "Store", label: "Store", group: "Commerce", icon: Store },
  { name: "ShoppingCart", label: "Shopping Cart", group: "Commerce", icon: ShoppingCart },
  { name: "ShoppingBag", label: "Shopping Bag", group: "Commerce", icon: ShoppingBag },
  { name: "Package", label: "Package", group: "Commerce", icon: Package },
  { name: "Calculator", label: "POS / Calculator", group: "Commerce", icon: Calculator },
  { name: "Wallet", label: "Wallet", group: "Commerce", icon: Wallet },
  { name: "CreditCard", label: "Credit Card", group: "Commerce", icon: CreditCard },
  { name: "Gift", label: "Gift", group: "Commerce", icon: Gift },
  { name: "Shirt", label: "Fashion", group: "Commerce", icon: Shirt },
  { name: "Scissors", label: "Tailoring / Salon", group: "Commerce", icon: Scissors },
  { name: "CakeSlice", label: "Bakery / Cake", group: "Food", icon: CakeSlice },
  { name: "Coffee", label: "Cafe / Tea", group: "Food", icon: Coffee },
  { name: "Utensils", label: "Restaurant / Food", group: "Food", icon: Utensils },
  { name: "Cookie", label: "Snacks", group: "Food", icon: Cookie },
  { name: "Apple", label: "Produce / Grocery", group: "Food", icon: Apple },
  { name: "Fish", label: "Fish / Marine", group: "Food", icon: Fish },
  { name: "Beef", label: "Meat / Poultry", group: "Food", icon: Beef },
  { name: "HeartPulse", label: "Healthcare", group: "Health", icon: HeartPulse },
  { name: "Pill", label: "Pharmacy", group: "Health", icon: Pill },
  { name: "Stethoscope", label: "Clinic / Doctor", group: "Health", icon: Stethoscope },
  { name: "Cross", label: "Medical Cross", group: "Health", icon: Cross },
  { name: "Dumbbell", label: "Fitness", group: "Health", icon: Dumbbell },
  { name: "Smile", label: "Wellness", group: "Health", icon: Smile },
  { name: "Car", label: "Car", group: "Transit", icon: Car },
  { name: "Bike", label: "Bike", group: "Transit", icon: Bike },
  { name: "Bus", label: "Bus", group: "Transit", icon: Bus },
  { name: "Ship", label: "Ferry / Boat", group: "Transit", icon: Ship },
  { name: "Anchor", label: "Harbour / Anchor", group: "Transit", icon: Anchor },
  { name: "Navigation", label: "Navigation", group: "Transit", icon: Navigation },
  { name: "Fuel", label: "Fuel", group: "Transit", icon: Fuel },
  { name: "Zap", label: "Electric / EV", group: "Transit", icon: Zap },
  { name: "Plane", label: "Travel", group: "Transit", icon: Plane },
  { name: "Compass", label: "Tourism / Explore", group: "Places", icon: Compass },
  { name: "MapPin", label: "Map Pin", group: "Places", icon: MapPin },
  { name: "Home", label: "Home / Stay", group: "Places", icon: Home },
  { name: "Building2", label: "Building", group: "Places", icon: Building2 },
  { name: "Landmark", label: "Bank / Heritage", group: "Places", icon: Landmark },
  { name: "Trees", label: "Garden / Nature", group: "Places", icon: Trees },
  { name: "Sun", label: "Day / Beach", group: "Places", icon: Sun },
  { name: "Moon", label: "Heritage / Masjid", group: "Places", icon: Moon },
  { name: "Globe", label: "Global / Web", group: "Places", icon: Globe },
  { name: "Smartphone", label: "Phone / Mobile", group: "Tech & Home", icon: Smartphone },
  { name: "Laptop", label: "Electronics", group: "Tech & Home", icon: Laptop },
  { name: "Tv", label: "Appliances", group: "Tech & Home", icon: Tv },
  { name: "Camera", label: "Media / Studio", group: "Tech & Home", icon: Camera },
  { name: "Sofa", label: "Furniture", group: "Tech & Home", icon: Sofa },
  { name: "Lamp", label: "Decor", group: "Tech & Home", icon: Lamp },
  { name: "Wrench", label: "Hardware / Repair", group: "Tech & Home", icon: Wrench },
  { name: "Hammer", label: "Construction", group: "Tech & Home", icon: Hammer },
  { name: "GraduationCap", label: "Education", group: "Community", icon: GraduationCap },
  { name: "BookOpen", label: "Books / Study", group: "Community", icon: BookOpen },
  { name: "Users", label: "Community / Group", group: "Community", icon: Users },
  { name: "User", label: "Person", group: "Community", icon: User },
  { name: "UserCheck", label: "Verified Leader", group: "Community", icon: UserCheck },
  { name: "UserCog", label: "Service Specialist", group: "Community", icon: UserCog },
  { name: "Briefcase", label: "Jobs / Business", group: "Community", icon: Briefcase },
  { name: "Shield", label: "Police / Security", group: "Community", icon: Shield },
  { name: "ShieldCheck", label: "Public Service", group: "Community", icon: ShieldCheck },
  { name: "Scale", label: "Governance", group: "Community", icon: Scale },
  { name: "Flag", label: "Civic / Party", group: "Community", icon: Flag },
  { name: "Megaphone", label: "Announcements", group: "Community", icon: Megaphone },
  { name: "Handshake", label: "Collective / Guild", group: "Community", icon: Handshake },
  { name: "Heart", label: "Trust / Charity", group: "Community", icon: Heart },
  { name: "Award", label: "Leader / Honour", group: "Community", icon: Award },
  { name: "Trophy", label: "Sports / Club", group: "Community", icon: Trophy },
  { name: "Music", label: "Culture / Arts", group: "Community", icon: Music },
  { name: "Sparkles", label: "Featured / Design", group: "Community", icon: Sparkles },
  { name: "Star", label: "Star / Highlight", group: "Community", icon: Star },
  { name: "Image", label: "Photo", group: "General", icon: ImageIcon },
  { name: "HelpCircle", label: "Help / FAQ", group: "General", icon: HelpCircle },
];

export const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  ICON_OPTIONS.filter((opt): opt is IconOption & { icon: LucideIcon } => Boolean(opt.icon)).map(
    (opt) => [opt.name, opt.icon]
  )
);

export function CategoryIcon({
  iconName,
  iconImageUrl,
  className = "h-4 w-4",
  alt = "",
}: {
  iconName?: string | null;
  iconImageUrl?: string | null;
  className?: string;
  alt?: string;
}) {
  if (iconImageUrl && iconImageUrl.trim()) {
    return (
      <img
        src={iconImageUrl}
        alt={alt}
        className={cn("inline-block shrink-0 rounded-sm object-contain", className)}
      />
    );
  }
  if (iconName === "ChaliyamMark") {
    return <ChaliyamMark className={className} />;
  }
  if (iconName && ICON_MAP[iconName]) {
    const IconComp = ICON_MAP[iconName];
    return <IconComp className={cn("shrink-0", className)} aria-hidden="true" />;
  }
  return null;
}
