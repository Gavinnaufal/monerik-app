import { computed, Injectable, signal } from '@angular/core';
import { Company, Profile, UserRole } from '../models/database.types';

export interface BreadcrumbItem {
  label: string;
  route?: string;
}

export interface TopbarQuickAction {
  label: string;
  route?: string;
  icon?: 'plus' | 'download';
  onClick?: () => void;
}

const SIDEBAR_STORAGE_KEY = 'monerik.sidebar.collapsed';

function createEmptyCompany(): Company {
  return {
    id: '',
    name: '',
    industry: null,
    address: null,
    logo_url: null,
    plan: 'starter',
    status: 'active',
    max_employees: 0,
    created_at: '',
  };
}

function createEmptyProfile(): Profile {
  return {
    id: '',
    company_id: null,
    role: 'employee',
    full_name: '',
    email: '',
    created_at: '',
  };
}

/**
 * Holds UI-only layout shell context (active profile, active company indicator,
 * sidebar collapse preference, breadcrumbs, and topbar quick-action slot).
 * Starts empty (no demo placeholders) and resets on sign-out or user switch.
 */
@Injectable({
  providedIn: 'root',
})
export class LayoutContextService {
  readonly activeCompany = signal<Company>(createEmptyCompany());
  readonly activeProfile = signal<Profile>(createEmptyProfile());

  readonly activeEmployeeCount = signal<number>(0);
  readonly pendingReimbursementCount = signal<number>(0);
  readonly unreadNotificationCount = signal<number>(0);

  readonly breadcrumbs = signal<BreadcrumbItem[]>([]);
  readonly mobilePageTitle = signal<string>('');
  readonly quickAction = signal<TopbarQuickAction | null>(null);

  readonly sidebarCollapsed = signal<boolean>(this.readStoredCollapseState());

  readonly initials = computed(() => {
    const name = this.activeProfile().full_name.trim();
    if (!name) return 'MN';
    const parts = name.split(/\s+/);
    return parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  });

  readonly roleLabel = computed(() => {
    const prof = this.activeProfile();
    if (!prof.id) return '';
    const roleMap: Record<UserRole, string> = {
      company_admin: 'Company Admin',
      superadmin: 'Superadmin',
      employee: 'Karyawan',
    };
    return roleMap[prof.role];
  });

  resetContext(): void {
    this.activeCompany.set(createEmptyCompany());
    this.activeProfile.set(createEmptyProfile());
    this.activeEmployeeCount.set(0);
    this.pendingReimbursementCount.set(0);
    this.unreadNotificationCount.set(0);
    this.breadcrumbs.set([]);
    this.mobilePageTitle.set('');
    this.quickAction.set(null);
  }

  syncCompany(company: Company | null): void {
    this.activeCompany.set(company ?? createEmptyCompany());
  }

  syncProfile(profile: Profile | null): void {
    this.activeProfile.set(profile ?? createEmptyProfile());
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.sidebarCollapsed.set(collapsed);
    this.writeStoredCollapseState(collapsed);
  }

  toggleSidebarCollapsed(): void {
    this.setSidebarCollapsed(!this.sidebarCollapsed());
  }

  setPageMeta(
    breadcrumbs: BreadcrumbItem[],
    mobileTitle: string,
    quickAction: TopbarQuickAction | null = null,
  ): void {
    this.breadcrumbs.set(breadcrumbs);
    this.mobilePageTitle.set(mobileTitle);
    this.quickAction.set(quickAction);
  }

  setRoleContext(
    role: UserRole,
    companyOverride?: Partial<Company>,
    profileOverride?: Partial<Profile>,
  ): void {
    this.activeProfile.set({
      ...createEmptyProfile(),
      id: `test-prof-${role}`,
      role,
      ...profileOverride,
    });
    if (companyOverride) {
      this.activeCompany.set({
        ...createEmptyCompany(),
        ...companyOverride,
      });
    }

    if (role === 'superadmin') {
      this.setPageMeta(
        [{ label: 'Superadmin', route: '/superadmin/tenants' }, { label: 'Kelola Tenant' }],
        'Kelola Tenant',
        null,
      );
    } else if (role === 'employee') {
      this.setPageMeta([{ label: 'Portal Karyawan' }, { label: 'Slip Gaji' }], 'Slip Gaji', null);
    } else {
      this.setPageMeta(
        [{ label: 'Admin', route: '/admin/dashboard' }, { label: 'Dashboard' }],
        'Dashboard',
        null,
      );
    }
  }

  private readStoredCollapseState(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private writeStoredCollapseState(collapsed: boolean): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
      }
    } catch {
      // Ignore storage quota or SSR access errors
    }
  }
}
