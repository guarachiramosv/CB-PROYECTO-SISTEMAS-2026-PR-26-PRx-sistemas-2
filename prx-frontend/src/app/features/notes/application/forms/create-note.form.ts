import { AbstractControl } from '@angular/forms';
import { FormlyFieldConfig } from '@ngx-formly/core';

import { isMeaningfulText } from '@shared/utils/meaningful-text.util';

export function buildCreateNoteFormFields(): FormlyFieldConfig[] {
  return [
    {
      fieldGroupClassName: 'grid formgrid p-fluid -mx-2',
      fieldGroup: [
        {
          key: 'title',
          type: 'app-input',
          className: 'col-12 px-2 mb-3',
          props: {
            label: 'Título',
            type: 'text',
            placeholder: 'Ej: Mi nota importante',
            required: true,
            maxLength: 150,
            trim: true,
            normalizeSpaces: true,
          },
          validators: {
            meaningfulText: {
              expression: (control: AbstractControl) => isMeaningfulText(control.value),
              message: () =>
                'Escribe texto válido; evita solo números, letras repetidas o texto aleatorio.',
            },
          },
        },
        {
          key: 'content',
          type: 'app-textarea',
          className: 'col-12 px-2 mb-3',
          props: {
            label: 'Contenido',
            placeholder: 'Ej: Descripción detallada de la nota',
            required: true,
            maxLength: 65535,
            rows: 6,
            trim: true,
            normalizeSpaces: true,
          },
          validators: {
            meaningfulText: {
              expression: (control: AbstractControl) => isMeaningfulText(control.value),
              message: () =>
                'Escribe texto válido; evita solo números, letras repetidas o texto aleatorio.',
            },
          },
        },
      ],
    },
  ];
}
