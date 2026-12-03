export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type OfferType =
  | 'Todays Special'
  | 'Limited Time'
  | 'Festival Sale'
  | 'Bridal Offer'
  | 'Flat Discount'
  | 'Buy One Get One'
  | 'Combo Offer'
  | 'Clearance'
  | 'Seasonal';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  description: string;
  fabricDetails: string;
  originalPrice: number;
  discountedPrice: number;
  discountPercent: number;
  sizes: string[];
  colors: string[];
  images: string[];
  stock: number;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  offerType: OfferType;
  bannerImage: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  couponCode: string;
  minOrderAmount: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  size: string;
  color: string;
  availableSizes: string[];
  availableColors: string[];
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  mobile: string;
  whatsapp: string;
  addressLine: string;
  townOrVillage: string;
  district: string;
  state: string;
  pinCode: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  whatsapp: string;
  savedAddresses: SavedAddress[];
  wishlistIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  size: string;
  color: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  addressLine: string;
  townOrVillage: string;
  district: string;
  state: string;
  pinCode: string;
  orderNotes: string;
  items: OrderItem[];
  couponCode: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: 'COD' | 'ONLINE_RAZORPAY';
  paymentStatus: 'COD_Pending' | 'Paid_Verified';
  paymentReference: string;
  status: OrderStatus;
  trackingKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  trackingKey: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  paymentMethod: 'COD' | 'ONLINE_RAZORPAY';
  paymentStatus: 'COD_Pending' | 'Paid_Verified';
  totalAmount: number;
  itemCount: number;
  district: string;
  state: string;
  statusNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Testimonial {
  id: string;
  name: string;
  city: string;
  garment: string;
  quote: string;
}

export interface SiteConfig {
  brandName: string;
  tagline: string;
  address: string;
  whatsappNumber: string;
  email: string;
  businessHours: string;
  mapLocationLabel: string;
  mapEmbedUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  aboutStory: string;
  craftsmanshipNote: string;
  footerAbout: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  seoTitle: string;
  seoDescription: string;
  socialLinks: {
    instagram: string;
    facebook: string;
    youtube: string;
    pinterest: string;
  };
  testimonials: Testimonial[];
  updatedAt?: unknown;
}
