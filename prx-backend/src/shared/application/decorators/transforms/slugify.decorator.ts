import { Transform } from 'class-transformer';

export function Slugify(
  options: { preserveCase?: boolean; preserveSpaces?: boolean } = {},
) {
  return Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const normalized = value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return (options.preserveCase ? normalized : normalized.toLowerCase())
      .replace(/\s+/g, options.preserveSpaces ? ' ' : '-')
      .replace(
        options.preserveCase
          ? options.preserveSpaces
            ? /[^a-zA-Z0-9 -]/g
            : /[^a-zA-Z0-9-]/g
          : options.preserveSpaces
            ? /[^a-z0-9 -]/g
            : /[^a-z0-9-]/g,
        '',
      )
      .replace(/-+/g, '-')
      .replace(/^[ -]+|[ -]+$/g, '');
  });
}
