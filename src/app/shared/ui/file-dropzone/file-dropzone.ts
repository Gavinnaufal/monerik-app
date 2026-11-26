import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IconComponent } from '../icon/icon';

/**
 * File Upload Dropzone matching FigCraft `FileUpload/Dropzone/Default` (1520).
 */
@Component({
  selector: 'mnk-file-dropzone',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <div
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
      [class]="
        dragging()
          ? 'border-emerald-700 bg-emerald-100/70'
          : 'border-emerald-600 bg-emerald-50 hover:bg-emerald-50/80'
      "
      class="relative flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors"
    >
      <input
        [id]="inputId()"
        type="file"
        [accept]="accept()"
        (change)="onInputChange($event)"
        class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />

      <mnk-icon name="upload" size="lg" class="text-emerald-700" />
      <p class="mt-2.5 text-sm font-medium text-emerald-700">
        {{ title() }}
      </p>
      <p class="mt-1 text-[13px] text-zinc-600">
        {{ subtitle() }}
      </p>

      @if (fileName()) {
        <div class="relative z-10 mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-950">
          <mnk-icon name="file-check" size="xs" class="text-emerald-600" />
          <span class="truncate">{{ fileName() }}</span>
          <button
            type="button"
            (click)="clearFile($event)"
            aria-label="Hapus file terpilih"
            class="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <mnk-icon name="times" size="xs" />
          </button>
        </div>
      }
    </div>
  `,
})
export class FileDropzoneComponent {
  readonly inputId = input<string>('mnk-file-upload');
  readonly accept = input<string>('image/jpeg,image/png,image/webp,application/pdf');
  readonly title = input<string>('Unggah Foto Struk / Tarik File ke Sini');
  readonly subtitle = input<string>('JPG, PNG, WebP atau PDF • Maks. 5 MB • Bucket privat');
  readonly fileName = input<string>('');
  readonly fileSelected = output<File | null>();

  protected readonly dragging = signal(false);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0] ?? null;
    if (file) {
      this.fileSelected.emit(file);
    }
  }

  protected onInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.fileSelected.emit(file);
  }

  protected clearFile(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.fileSelected.emit(null);
  }
}
