import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export interface ShowToastOptions {
  variant?: ToastVariant;
  message: string;
  durationMs?: number;
  undoLabel?: string;
  onUndo?: () => void;
}

/**
 * Global signal-based toast notification service for instant action feedback.
 */
@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<ToastItem[]>([]);

  show(options: ShowToastOptions): number {
    const id = this.nextId++;
    const item: ToastItem = {
      id,
      variant: options.variant ?? 'info',
      message: options.message,
      undoLabel: options.undoLabel,
      onUndo: options.onUndo,
    };

    this.toasts.update((list) => [...list.slice(-3), item]);

    const duration = options.durationMs ?? 5000;
    if (duration > 0) {
      const timer = setTimeout(() => this.dismiss(id), duration);
      this.timers.set(id, timer);
    }
    return id;
  }

  success(message: string, undoLabel?: string, onUndo?: () => void): number {
    return this.show({ variant: 'success', message, undoLabel, onUndo });
  }

  error(message: string): number {
    return this.show({ variant: 'error', message, durationMs: 6500 });
  }

  warning(message: string): number {
    return this.show({ variant: 'warning', message });
  }

  info(message: string): number {
    return this.show({ variant: 'info', message });
  }

  triggerUndo(toast: ToastItem): void {
    toast.onUndo?.();
    this.dismiss(toast.id);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }
}
