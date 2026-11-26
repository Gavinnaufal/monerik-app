import { inject, Injectable } from '@angular/core';
import {
  CompanyStatus,
  GlobalSaasMetrics,
  PlanTier,
  TenantOverviewRow,
} from '../models/database.types';
import { SupabaseService } from './supabase';

@Injectable({
  providedIn: 'root',
})
export class SuperadminDataService {
  private readonly supabase = inject(SupabaseService);

  async getTenantsOverview(): Promise<TenantOverviewRow[]> {
    const { data, error } = await this.supabase.client.rpc('get_tenants_overview');
    if (error) throw new Error(error.message);
    return (data ?? []) as TenantOverviewRow[];
  }

  async getGlobalSaasMetrics(): Promise<GlobalSaasMetrics> {
    const { data, error } = await this.supabase.client.rpc('get_global_saas_metrics');
    if (error) throw new Error(error.message);
    return data as GlobalSaasMetrics;
  }

  async updateCompanyStatus(companyId: string, status: CompanyStatus): Promise<void> {
    const { error } = await this.supabase.client.rpc('set_tenant_status', {
      p_company_id: companyId,
      p_status: status,
    });

    if (error) throw new Error(error.message);
  }

  async updateCompanyPlan(companyId: string, plan: PlanTier): Promise<void> {
    const { error } = await this.supabase.client.rpc('set_tenant_plan', {
      p_company_id: companyId,
      p_plan: plan,
    });

    if (error) throw new Error(error.message);
  }
}
