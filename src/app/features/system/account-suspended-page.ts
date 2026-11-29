import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';

/**
 * AccountSuspendedPageComponent (/account-suspended) — FigCraft `Public/System/AccountSuspended` (6476).
 * Reads company status via `get_my_company_status()` RPC so it remains functional after `0003_hardening.sql`.
 */
@Component({
  selector: 'mnk-account-suspended-page',
  imports: [NgOptimizedImage, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[520px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-403.svg"
        alt="Ilustrasi akses workspace ditangguhkan"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-red-700">
        AKUN PERUSAHAAN DITANGGUHKAN &bull; STATUS: SUSPENDED
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Akses Workspace Perusahaan Sedang Ditangguhkan
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Akun <strong class="font-medium text-zinc-950">{{ companyName() }}</strong> berstatus
        <span class="font-mono text-xs font-medium text-red-700">SUSPENDED</span> oleh pengelola platform Monerik. Seluruh proses payroll, pengajuan klaim, dan portal karyawan sementara dinonaktifkan.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <a href="mailto:dukungan@monerik.id" mnkBtn="primary" size="md">
          Hubungi Dukungan Monerik
        </a>
        <button type="button" mnkBtn="secondary" size="md" (click)="onSignOut()">
          <mnk-icon name="sign-out" size="sm" />
          <span>Keluar dari Workspace</span>
        </button>
      </div>
    </section>
  `,
})
export class AccountSuspendedPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    void this.hydrateCompanyStatus();
  }

  protected companyName(): string {
    return this.authService.company()?.name ?? this.layoutContext.activeCompany().name;
  }

  protected async onSignOut(): Promise<void> {
    await this.authService.signOut();
    await this.router.navigate(['/login']);
  }

  private async hydrateCompanyStatus(): Promise<void> {
    await this.authService.ensureInitialized();
    await this.authService.refreshCompanyStatus();
  }
}
