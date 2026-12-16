export type UserRole =
  | "Principal"
  | "School Admin"
  | "Vice Principal"
  | "Teacher"
  | "Accountant"
  | "Gate Operator"
  | "Parent"
  | "Student";

export type FeatureStatus = "active" | "coming-soon" | "beta";

export interface NavigationItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  iconColorClass?: string;
  groupId: string;
  requiredPermission?: string;
  featureEntitlement?: string;
  roles?: UserRole[];
  status?: FeatureStatus;
  badge?: string;
  description?: string;
  isNew?: boolean;
}

export interface NavigationGroup {
  id: string;
  title: string;
  iconName?: string;
  items: NavigationItem[];
  defaultOpen?: boolean;
  requiredPermission?: string;
  roles?: UserRole[];
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  active?: boolean;
}

export interface SchoolBranch {
  id: string;
  name: string;
  code?: string;
  branchCode?: string;
  city: string;
  affiliation?: string;
  isMainCampus?: boolean;
  isPrimary?: boolean;
}
