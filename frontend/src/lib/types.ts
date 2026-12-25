export type UserRole = "FARMER" | "END_USER" | "RETAILER" | "ADMIN";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type ProductCategory = "VEGETABLES" | "PULSES" | "GRAINS" | "OTHERS";
export type ProductUnit = "KG" | "QUINTAL" | "BUNDLE" | "DOZEN";
export type ProductStatus = "DRAFT" | "ACTIVE" | "OUT_OF_STOCK" | "MODERATION_HOLD" | "ARCHIVED";
export type OrderTier = "RETAIL" | "WHOLESALE";
export type FulfillmentType = "DELIVERY" | "FARM_PICKUP";
export type OrderStatus = "PENDING" | "CONFIRMED" | "OUT_FOR_DELIVERY" | "READY_FOR_PICKUP" | "COMPLETED" | "CANCELLED";
export type AppLocale = "en" | "te" | "ta";

export interface FarmerProfile {
  id: string;
  farmName: string;
  village: string;
  district: string;
  state: string;
  verificationStatus: VerificationStatus;
  averageRating: number;
  reviewCount: number;
}

export interface UserProfile {
  id: string;
  maskedPhone: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: AppLocale;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  farmerProfile: FarmerProfile | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  isNewUser: boolean;
  user: UserProfile;
}

export interface Product {
  id: string;
  farmerId: string;
  farmName: string;
  farmerName: string;
  maskedFarmerPhone: string;
  farmerVerificationStatus: VerificationStatus;
  farmerRating: number;
  farmerReviewCount: number;
  cropNameEn: string;
  cropNameTe: string | null;
  cropNameTa: string | null;
  category: ProductCategory;
  description: string | null;
  retailPrice: number;
  unit: ProductUnit;
  wholesalePrice: number | null;
  wholesaleMoq: number | null;
  availableQuantity: number;
  imageUrls: string[];
  status: ProductStatus;
  voiceDraft: boolean;
  latitude: number | null;
  longitude: number | null;
  village: string | null;
  district: string | null;
  distanceKm: number | null;
  farmDirectionsUrl: string | null;
  createdAt: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  productId: string;
  cropNameEn: string;
  cropNameTe: string | null;
  cropNameTa: string | null;
  unit: ProductUnit;
  buyerId: string;
  buyerName: string;
  maskedBuyerPhone: string;
  farmerId: string;
  farmName: string;
  farmerName: string;
  maskedFarmerPhone: string;
  orderTier: OrderTier;
  fulfillmentType: FulfillmentType;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paymentStatus: string;
  paymentReference: string | null;
  status: OrderStatus;
  deliveryAddress: string | null;
  directionsToFarmUrl: string | null;
  directionsToBuyerUrl: string | null;
  hasReview: boolean;
  notes: string | null;
  createdAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  productId: string;
  farmerId: string;
  buyerName: string;
  rating: number;
  comment: string | null;
  imageUrls: string[];
  visible: boolean;
  createdAt: string;
}

export interface VoiceDraftResponse {
  draftProductId: string;
  cropNameEn: string;
  cropNameTe: string | null;
  cropNameTa: string | null;
  category: ProductCategory;
  suggestedQuantity: number;
  suggestedRetailPrice: number;
  unit: ProductUnit;
  rawTranscript: string;
  confidence: number;
  message: string;
}

export interface AdminFarmer {
  id: string;
  farmerName: string;
  maskedPhone: string;
  farmName: string;
  village: string;
  district: string;
  status: VerificationStatus;
  averageRating: number;
  reviewCount: number;
}

export interface Complaint {
  id: string;
  reporterName: string;
  orderId: string | null;
  productId: string | null;
  subject: string;
  description: string;
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";
  resolutionNote: string | null;
  createdAt: string;
}
