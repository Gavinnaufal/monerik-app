import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  it('adds and dismisses toast notifications', () => {
    const service = TestBed.inject(ToastService);
    const id = service.success('Siklus gaji berhasil dibuat', 'Urungkan', () => {});
    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].id).toBe(id);

    service.dismiss(id);
    expect(service.toasts().length).toBe(0);
  });
});
