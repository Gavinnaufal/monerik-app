import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { SupabaseService } from './supabase';

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SupabaseService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('uses fetch with cache: no-store to prevent stale GET snapshots after writes', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));

    try {
      await service.client.from('employees').select('id');
      expect(fetchSpy).toHaveBeenCalled();
      const callInit = fetchSpy.mock.calls[0]?.[1];
      expect(callInit?.cache).toBe('no-store');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
