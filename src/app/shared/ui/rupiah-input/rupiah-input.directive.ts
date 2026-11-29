import {
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  OnInit,
  output,
  Renderer2,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatRupiah, parseRupiahDigits } from '../../../core/utils/formatters';

/**
 * Auto-formats numeric money inputs live into Indonesian Rupiah (`Rp 12.500.000`)
 * while emitting clean integer `number` values for Angular Reactive Forms and Signals.
 */
@Directive({
  selector: 'input[mnkRupiahInput]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RupiahInputDirective),
      multi: true,
    },
  ],
  host: {
    '(input)': 'onInput($event)',
    '(blur)': 'onBlur()',
    '(focus)': 'onFocus()',
  },
})
export class RupiahInputDirective implements ControlValueAccessor, OnInit {
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

  /** Optional signal/property binding when used outside Reactive Forms. */
  readonly rupiahValue = input<number | null | undefined>(undefined);
  readonly rupiahChange = output<number>();

  private currentAmount = 0;
  private isFocused = false;
  private isClearedWhileFocused = false;
  private onChange: (val: number) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    effect(() => {
      const bound = this.rupiahValue();
      if (bound === undefined || bound === null) return;
      const normalized = parseRupiahDigits(bound);
      const currentDomParsed = parseRupiahDigits(this.el.nativeElement.value);
      if (this.isFocused && this.isClearedWhileFocused && normalized === 0) {
        return;
      }
      if (!this.isFocused || currentDomParsed !== normalized) {
        this.isClearedWhileFocused = false;
        this.currentAmount = normalized;
        this.writeFormattedToDom(formatRupiah(normalized));
      }
    });
  }

  ngOnInit(): void {
    const inputEl = this.el.nativeElement;
    if (!inputEl.getAttribute('inputmode')) {
      this.renderer.setAttribute(inputEl, 'inputmode', 'numeric');
    }
    if (!inputEl.value && this.rupiahValue() === undefined) {
      this.writeFormattedToDom(formatRupiah(this.currentAmount));
    }
    this.destroyRef.onDestroy(() => {
      this.isFocused = false;
    });
  }

  writeValue(value: number | string | null | undefined): void {
    const normalized = parseRupiahDigits(value);
    this.currentAmount = normalized;
    this.isClearedWhileFocused = false;
    this.writeFormattedToDom(formatRupiah(normalized));
  }

  registerOnChange(fn: (val: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.renderer.setProperty(this.el.nativeElement, 'disabled', isDisabled);
  }

  protected onFocus(): void {
    this.isFocused = true;
  }

  protected onInput(event: Event): void {
    const inputEl = (event.target as HTMLInputElement | null) ?? this.el.nativeElement;
    const raw = inputEl.value ?? '';
    const selectionStart = inputEl.selectionStart;

    const rawDigits = raw.replace(/\D+/g, '');
    if (!rawDigits) {
      this.isClearedWhileFocused = true;
      this.currentAmount = 0;
      this.writeFormattedToDom('');
      this.onChange(0);
      this.rupiahChange.emit(0);
      return;
    }

    this.isClearedWhileFocused = false;
    const digitsBeforeCursor =
      selectionStart === null
        ? null
        : raw.slice(0, selectionStart).replace(/\D+/g, '').length;

    const amount = parseRupiahDigits(rawDigits);
    const formatted = formatRupiah(amount);
    this.currentAmount = amount;
    this.writeFormattedToDom(formatted);

    if (digitsBeforeCursor !== null && this.isFocused) {
      const nextPos = this.findCaretIndexAfterDigits(formatted, digitsBeforeCursor);
      try {
        inputEl.setSelectionRange(nextPos, nextPos);
      } catch {
        // Ignore on browsers/elements not supporting selection range
      }
    }

    this.onChange(amount);
    this.rupiahChange.emit(amount);
  }

  protected onBlur(): void {
    this.isFocused = false;
    this.isClearedWhileFocused = false;
    const parsed = parseRupiahDigits(this.el.nativeElement.value);
    this.currentAmount = parsed;
    this.writeFormattedToDom(formatRupiah(parsed));
    this.onTouched();
  }

  private writeFormattedToDom(formatted: string): void {
    this.renderer.setProperty(this.el.nativeElement, 'value', formatted);
  }

  private findCaretIndexAfterDigits(formatted: string, digitCount: number): number {
    if (digitCount <= 0) {
      const firstDigit = formatted.search(/\d/);
      return firstDigit === -1 ? formatted.length : firstDigit;
    }
    let seen = 0;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) {
        seen++;
        if (seen >= digitCount) {
          return i + 1;
        }
      }
    }
    return formatted.length;
  }
}
