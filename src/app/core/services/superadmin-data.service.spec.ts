import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SuperadminDataService } from './superadmin-data.service';
import { SupabaseService } from './supabase';

describe('SuperadminDataService', () => {
  function setup() {
    const tenantsData = [
      {
        id: 'comp-1',
        name: 'PT Kreasi Nusantara Digital',
        industry: 'Teknologi',
        plan: 'starter',
        status: 'active',
        max_employees: 15,
        employee_count: 10,
        created_at: '2026-11-20T00:00:00Z',
      },
    ];

    const metricsData = {
      total_companies: 3,
      active_companies: 2,
      suspended_companies: 1,
      total_employees: 25,
      plan_counts: { starter: 2, pro: 1, enterprise: 0 },
      signups_6m: [{ month: 11, year: 2026, count: 3 }],
      recent_companies: [],
      largest_companies: [],
    };

    const rpcSpy = vi.fn().mockImplementation(async (fnName: string) => {
      if (fnName === 'get_tenants_overview') return { data: tenantsData, error: null };
      if (fnName === 'get_global_saas_metrics') return { data: metricsData, error: null };
      return { data: null, error: null };
    });

    const fromSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: SupabaseService, useValue: { client: { rpc: rpcSpy, from: fromSpy } } },
      ],
    });

    return {
      service: TestBed.inject(SuperadminDataService),
      rpcSpy,
      fromSpy,
    };
  }

  it('fetches tenant overview and global SaaS metrics exclusively via RPC without querying raw tables', async () => {
    const { service, rpcSpy, fromSpy } = setup();

    const tenants = await service.getTenantsOverview();
    expect(rpcSpy).toHaveBeenCalledWith('get_tenants_overview');
    expect(tenants[0].employee_count).toBe(10);

    const metrics = await service.getGlobalSaasMetrics();
    expect(rpcSpy).toHaveBeenCalledWith('get_global_saas_metrics');
    expect(metrics.total_companies).toBe(3);

    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('updates tenant status and plan via set_tenant_status and set_tenant_plan RPCs', async () => {
    const { service, rpcSpy } = setup();

    await service.updateCompanyStatus('comp-1', 'suspended');
    expect(rpcSpy).toHaveBeenCalledWith('set_tenant_status', {
      p_company_id: 'comp-1',
      p_status: 'suspended',
    });

    await service.updateCompanyPlan('comp-1', 'pro');
    expect(rpcSpy).toHaveBeenCalledWith('set_tenant_plan', {
      p_company_id: 'comp-1',
      p_plan: 'pro',
    });
  });
});
