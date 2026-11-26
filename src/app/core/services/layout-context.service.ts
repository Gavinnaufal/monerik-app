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

/**
 * Holds UI-only layout shell context (active profile, active company indicator,
 * sidebar collapse preference, breadcrumbs, and topbar quick-action slot).
 * Contains zero payroll calculation or reimbursement locking logic.
 */
@Injectable({
  providedIn: 'root',
})
export class LayoutContextService {
  readonly activeCompany = signal<Company>({
    id: 'comp-demo-001',
    name: 'PT Kreasi Nusantara Digital',
    industry: 'Teknologi Finansial',
    address: null,
    logo_url: null,
    plan: 'pro',
    status: 'active',
    max_employees: 100,
    created_at: '2026-08-01T08:00:00Z',
  });

  readonly activeProfile = signal<Profile>({
    id: 'prof-admin-001',
    company_id: 'comp-demo-001',
    role: 'company_admin',
    full_name: 'Rina Hartono',
    email: 'rina.hartono@kreasinusantara.co.id',
    created_at: '2026-08-01T08:00:00Z',
  });

  readonly activeEmployeeCount = signal<number>(42);
  readonly pendingReimbursementCount = signal<number>(3);
  readonly unreadNotificationCount = signal<number>(2);

  readonly breadcrumbs = signal<BreadcrumbItem[]>([
    { label: 'Admin', route: '/admin/dashboard' },
    { label: 'Dashboard' },
  ]);

  readonly mobilePageTitle = signal<string>('Slip Gaji');
  readonly quickAction = signal<TopbarQuickAction | null>({
    label: 'Buat Siklus Gaji',
    route: '/admin/payroll',
    icon: 'plus',
  });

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
    const roleMap: Record<UserRole, string> = {
      company_admin: 'Company Admin',
      superadmin: 'Superadmin',
      employee: 'Karyawan',
    };
    return roleMap[this.activeProfile().role];
  });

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

  setRoleContext(role: UserRole): void {
    const presets: Record<UserRole, Profile> = {
      company_admin: {
        id: 'prof-admin-001',
        company_id: 'comp-demo-001',
        role: 'company_admin',
        full_name: 'Rina Hartono',
        email: 'rina.hartono@kreasinusantara.co.id',
        created_at: '2026-08-01T08:00:00Z',
      },
      superadmin: {
        id: 'prof-super-001',
        company_id: null,
        role: 'superadmin',
        full_name: 'Dimas Pratama',
        email: 'dimas@monerik.id',
        created_at: '2026-07-01T08:00:00Z',
      },
      employee: {
        id: 'prof-emp-001',
        company_id: 'comp-demo-001',
        role: 'employee',
        full_name: 'Budi Santoso',
        email: 'budi.santoso@kreasinusantara.co.id',
        created_at: '2026-08-15T08:00:00Z',
      },
    };
    this.activeProfile.set(presets[role]);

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
        { label: 'Buat Siklus Gaji', route: '/admin/payroll', icon: 'plus' },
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
