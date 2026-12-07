import { registerDecorator, ValidationOptions } from 'class-validator';

const REPEATED_CHARACTERS = /(.)\1{3,}/iu;
const KEYBOARD_MASH = /[bcdfghjklmnpqrstvwxyzñ]{6,}/iu;
const HAS_VOWEL = /[aeiouáéíóúü]/iu;

/** Rejects numeric-only text, repeated-character spam, and obvious keyboard mashes. */
export function IsMeaningfulText(validationOptions?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    registerDecorator({
      name: 'isMeaningfulText',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: {
        message: 'Escribe texto válido; evita solo números, letras repetidas o texto aleatorio.',
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return false;
          const text = value.trim();
          if (!text) return true;
          return (
            /\p{L}/u.test(text) &&
            HAS_VOWEL.test(text) &&
            !REPEATED_CHARACTERS.test(text) &&
            !KEYBOARD_MASH.test(text)
          );
        },
      },
    });
  };
}
