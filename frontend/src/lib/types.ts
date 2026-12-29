export type Role = 'ADMIN' | 'SELLER' | 'BUYER';
export type ListingStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESERVED' | 'SOLD';
export type CategoryType = 'HOUSE' | 'LAND' | 'APARTMENT' | 'COMMERCIAL';
export type AreaUnit = 'AANA' | 'PAISA' | 'DAAM' | 'ROPANI' | 'BIGHA' | 'KATTHA' | 'DHUR' | 'SQFT' | 'SQM';
export type FurnishingStatus = 'UNFURNISHED' | 'SEMI_FURNISHED' | 'FURNISHED';
export type RoadType = 'BLACKTOP' | 'GRAVEL' | 'EARTH' | 'CONCRETE';
export type LandUseCategory = 'RESIDENTIAL' | 'COMMERCIAL' | 'AGRICULTURAL' | 'MIXED_USE' | 'INDUSTRIAL';

export interface UserProfile {
  id?: string;
  fullName: string;
  phone?: string | null;
  province?: string | null;
  district?: string | null;
  municipality?: string | null;
  wardNumber?: number | null;
  address?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName?: string;
  isSuspended?: boolean;
  profile?: UserProfile | null;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: { field: string; message: string }[];
  meta?: {
    page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean;
  };
}

export interface PropertyImage {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

export interface Amenity {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  type: CategoryType;
  description?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface HouseDetail {
  bedrooms?: number | null;
  bathrooms?: number | null;
  kitchens?: number | null;
  livingRooms?: number | null;
  floors?: number | null;
  builtUpAreaSqft?: number | null;
  parkingSpaces?: number;
  furnishingStatus?: FurnishingStatus | null;
  waterSupply?: boolean;
  electricity?: boolean;
  drainage?: boolean;
  internet?: boolean;
  gardenOrBalcony?: boolean;
}

export interface LandDetail {
  landShape?: string | null;
  roadType?: RoadType | null;
  waterAvailability?: boolean;
  electricityAvailability?: boolean;
  landUseCategory?: LandUseCategory;
}

export interface Property {
  id: string;
  slug: string;
  title: string;
  description: string;
  province: string;
  district: string;
  municipality: string;
  wardNumber?: number | null;
  address: string;
  landmark?: string | null;
  priceNpr: number;
  negotiable: boolean;
  areaValue: number;
  areaUnit: AreaUnit;
  areaSqft: number;
  roadAccess: boolean;
  roadWidth?: number | null;
  sellerContactName?: string;
  sellerContactPhone?: string;
  sellerContactEmail?: string;
  status: ListingStatus;
  isFeatured: boolean;
  adminRemarks?: string | null;
  publishedAt?: string | null;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  category: { id: string; name: string; slug: string; type: CategoryType };
  seller: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    district?: string | null;
    memberSince: string;
    bio?: string | null;
  };
  images: PropertyImage[];
  amenities: Amenity[];
  houseDetail?: HouseDetail | null;
  landDetail?: LandDetail | null;
  stats?: { favorites: number; inquiries: number };
}

export type InquiryStatus = 'OPEN' | 'RESPONDED' | 'CLOSED';

export interface Inquiry {
  id: string;
  propertyId: string;
  buyerId: string;
  sellerId: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
  property?: { id: string; title: string; slug: string; priceNpr: number; status: ListingStatus; images?: PropertyImage[] };
  buyer?: { id: string; email: string; role?: Role; profile?: UserProfile | null };
  seller?: { id: string; email: string; role?: Role; profile?: UserProfile | null };
  conversation?: { id: string; lastMessageAt?: string; _count?: { messages: number } } | null;
}

export interface Conversation {
  id: string;
  inquiryId?: string;
  propertyId?: string;
  buyerId?: string;
  sellerId?: string;
  property: { id: string; title: string; slug: string; priceNpr?: number; status?: ListingStatus; images?: PropertyImage[] };
  buyer: { id: string; email: string; role?: Role; profile?: UserProfile | null };
  seller: { id: string; email: string; role?: Role; profile?: UserProfile | null };
  inquiry?: { id: string; status: InquiryStatus; message?: string; createdAt?: string; updatedAt?: string } | null;
  inquiryStatus?: InquiryStatus;
  lastMessage?: Message | null;
  unreadCount?: number;
  lastMessageAt: string;
  createdAt?: string;
}

export interface Message {
  id: string;
  conversationId?: string;
  senderId: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  sender?: { id: string; email: string; role: Role; profile?: UserProfile | null };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  propertyId: string;
  reporterId: string;
  reason: string;
  details?: string | null;
  status: 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';
  adminRemark?: string | null;
  createdAt: string;
  property?: { id: string; title: string; slug: string; status: ListingStatus };
  reporter?: { id: string; email: string; profile?: UserProfile | null };
}

export interface PropertyFilters {
  q?: string;
  category?: string;
  type?: CategoryType;
  province?: string;
  district?: string;
  municipality?: string;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  bedrooms?: number;
  bathrooms?: number;
  roadAccess?: string;
  parking?: string;
  furnishing?: FurnishingStatus;
  landUse?: LandUseCategory;
  roadType?: RoadType;
  amenities?: string;
  status?: 'APPROVED' | 'RESERVED' | 'SOLD';
  listedAfter?: string;
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'area_desc' | 'area_asc' | 'popular';
  page?: number;
  limit?: number;
  featured?: string;
}
