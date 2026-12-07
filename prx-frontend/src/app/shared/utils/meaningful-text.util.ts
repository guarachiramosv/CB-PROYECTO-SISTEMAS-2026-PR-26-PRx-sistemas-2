import { AbstractControl, ValidationErrors } from '@angular/forms';

const REPEATED_CHARACTERS = /(.)\1{3,}/iu;
const KEYBOARD_MASH = /[bcdfghjklmnpqrstvwxyzñ]{6,}/iu;
const HAS_VOWEL = /[aeiouáéíóúü]/iu;

/** Rejects numeric-only text, repeated-character spam, and obvious keyboard mashes. */
export function isMeaningfulText(value: unknown): boolean {
  const text = String(value ?? '').trim();
  if (!text) return true;
  return (
    /\p{L}/u.test(text) &&
    HAS_VOWEL.test(text) &&
    !REPEATED_CHARACTERS.test(text) &&
    !KEYBOARD_MASH.test(text)
  );
}

export function meaningfulTextValidator(control: AbstractControl): ValidationErrors | null {
  return isMeaningfulText(control.value) ? null : { meaningfulText: true };
}
