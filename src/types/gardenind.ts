export type UserRole = 'ADMIN' | 'MEMBER';
export type MembershipStatus = 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'SUSPENDED';
export type PublicationStatus = 'ACTIVE' | 'DRAFT' | 'INACTIVE';
export type GeneralStatus = 'ACTIVE' | 'INACTIVE';

export interface UserRecord {
  ID: string;
  MEMBER_ID: string;
  FULL_NAME: string;
  PASSWORD_HASH: string;
  PASSWORD_SALT: string;
  WHATSAPP: string;
  ADDRESS: string;
  CITY: string;
  USER_ROLE: UserRole;
  MEMBERSHIP_STATUS: MembershipStatus;
  JOIN_DATE: string;
  EXPIRY_DATE: string;
  ADMIN_NOTE: string;
  LAST_LOGIN: string;
  CREATED_AT: string;
  UPDATED_AT: string;
}

export type PublicUser = Omit<UserRecord, 'PASSWORD_HASH' | 'PASSWORD_SALT'>;

export interface UrlLibraryRecord {
  URL_ID: string;
  TITLE: string;
  CATEGORY_ID: string;
  SHORT_DESCRIPTION: string;
  FULL_DESCRIPTION: string;
  DESTINATION_URL: string;
  PREVIEW_URL: string;
  COVER_IMAGE: string;
  ICON: string;
  PUBLICATION_STATUS: PublicationStatus;
  DISPLAY_ORDER: number;
  CREATED_AT: string;
  UPDATED_AT: string;
}

export interface CategoryRecord {
  CATEGORY_ID: string;
  CATEGORY_NAME: string;
  CATEGORY_DESCRIPTION: string;
  ICON: string;
  STATUS: GeneralStatus;
  DISPLAY_ORDER: number;
  CREATED_AT: string;
}

export interface AnnouncementRecord {
  ANNOUNCEMENT_ID: string;
  TITLE: string;
  CONTENT: string;
  PUBLICATION_DATE: string;
  STATUS: GeneralStatus;
  CREATED_AT: string;
  UPDATED_AT: string;
}

export interface ActivityLogRecord {
  LOG_ID: string;
  USER_ID: string;
  MEMBER_ID: string;
  ACTIVITY_TYPE: string;
  ACTIVITY_DETAIL: string;
  TARGET_ID: string;
  TIMESTAMP: string;
}

export interface SettingRecord {
  SETTING_KEY: string;
  SETTING_VALUE: string;
  DESCRIPTION: string;
  UPDATED_AT: string;
}

export interface GardenindDatabase {
  USERS: UserRecord[];
  URL_LIBRARY: UrlLibraryRecord[];
  CATEGORIES: CategoryRecord[];
  ANNOUNCEMENTS: AnnouncementRecord[];
  ACTIVITY_LOG: ActivityLogRecord[];
  SETTINGS: SettingRecord[];
}

export interface DashboardStats {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  expiredMembers: number;
  suspendedMembers: number;
  totalUrls: number;
  activeUrls: number;
  totalCategories: number;
  activeAnnouncements: number;
}

export interface AuthSession {
  token: string;
  user: PublicUser;
  expiresAt: string;
}
