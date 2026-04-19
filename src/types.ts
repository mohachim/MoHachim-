export type UserRole = 'admin' | 'validator' | 'user';
export type UserType = 'student' | 'professor' | 'other';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  // New fields
  classLevel?: string;
  birthDate?: string;
  userType?: UserType;
  bio?: string;
  phoneNumber?: string;
}

export type ResourceType = 'room' | 'equipment';
export type ResourceStatus = 'available' | 'maintenance' | 'unavailable';

export interface Resource {
  id: string;
  name: string;
  type: ResourceType;
  capacity?: number;
  status: ResourceStatus;
  description: string;
  imageUrl?: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface Booking {
  id: string;
  resourceId: string;
  userId: string;
  userDisplayName: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  purpose: string;
  createdAt: string;
}

export interface MaintenanceRecord {
  id: string;
  resourceId: string;
  date: string;
  reason: string;
  adminId: string;
}

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  link?: string;
}
