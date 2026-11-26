import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LayoutContextService } from '../core/services/layout-context.service';
import { AppShellLayoutComponent } from './app-shell-layout/app-shell-layout';
import { EmployeePortalLayoutComponent } from './employee-portal-layout/employee-portal-layout';
import { PublicLayoutComponent } from './public-layout/public-layout';

describe('Monerik Standalone Layout Shells', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent, AppShellLayoutComponent, EmployeePortalLayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  describe('PublicLayoutComponent', () => {
    it('renders Monerik logo from assets/brand/, nav links, and footer', () => {
      const fixture = TestBed.createComponent(PublicLayoutComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      const logo = el.querySelector('img[alt="Monerik"]');
      expect(logo?.getAttribute('src') ?? logo?.getAttribute('ngSrc')).toContain(
        'assets/brand/monerik-lockup-light.svg',
      );
      expect(el.textContent).toContain('Fitur');
      expect(el.textContent).toContain('Keamanan');
      expect(el.textContent).toContain('Harga');
      expect(el.textContent).toContain('Masuk');
      expect(el.textContent).toContain('Daftarkan Perusahaan');
      expect(el.querySelector('router-outlet')).toBeTruthy();
      expect(el.querySelector('footer')?.textContent).toContain('Sistem Operasional');
    });

    it('toggles mobile drawer and closes on Escape key', () => {
      const fixture = TestBed.createComponent(PublicLayoutComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      const toggleBtn = el.querySelector('button[aria-controls="public-mobile-drawer"]') as HTMLButtonElement;
      expect(el.querySelector('#public-mobile-drawer')).toBeNull();

      toggleBtn.click();
      fixture.detectChanges();
      expect(el.querySelector('#public-mobile-drawer')).toBeTruthy();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(el.querySelector('#public-mobile-drawer')).toBeNull();
    });
  });

  describe('AppShellLayoutComponent', () => {
    it('renders company_admin navigation and active tenant indicator', () => {
      const layoutContext = TestBed.inject(LayoutContextService);
      layoutContext.setRoleContext('company_admin');
      layoutContext.setSidebarCollapsed(false);

      const fixture = TestBed.createComponent(AppShellLayoutComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      expect(el.textContent).toContain('PT Kreasi Nusantara Digital');
      expect(el.textContent).toContain('Dashboard');
      expect(el.textContent).toContain('Karyawan');
      expect(el.textContent).toContain('Siklus Gaji');
      expect(el.textContent).toContain('Reimbursement');
      expect(el.textContent).toContain('Audit Log');
      expect(el.textContent).toContain('Pengaturan');
      expect(el.querySelector('router-outlet')).toBeTruthy();
    });

    it('adapts menu and badge for superadmin role', () => {
      const layoutContext = TestBed.inject(LayoutContextService);
      layoutContext.setRoleContext('superadmin');
      layoutContext.setSidebarCollapsed(false);

      const fixture = TestBed.createComponent(AppShellLayoutComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      expect(el.textContent).toContain('SUPERADMIN');
      expect(el.textContent).toContain('Dashboard');
      expect(el.textContent).toContain('Manajemen Tenant');
      expect(el.textContent).not.toContain('Siklus Gaji');
    });
  });

  describe('EmployeePortalLayoutComponent', () => {
    it('renders 3 mobile bottom navigation tabs with >= 44px touch target classes', () => {
      const layoutContext = TestBed.inject(LayoutContextService);
      layoutContext.setRoleContext('employee');

      const fixture = TestBed.createComponent(EmployeePortalLayoutComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      const bottomNav = el.querySelector('nav[aria-label="Navigasi Portal Karyawan"]');
      expect(bottomNav).toBeTruthy();
      const tabs = bottomNav?.querySelectorAll('a') ?? [];
      expect(tabs.length).toBe(3);
      expect(bottomNav?.textContent).toContain('Slip Gaji');
      expect(bottomNav?.textContent).toContain('Reimbursement');
      expect(bottomNav?.textContent).toContain('Profil & Rekening');
      tabs.forEach((tab) => {
        expect(tab.className).toContain('min-h-11');
        expect(tab.className).toContain('min-w-11');
      });
    });
  });
});
