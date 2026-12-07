import { AbstractControl } from '@angular/forms';
import { FormlyFieldConfig } from '@ngx-formly/core';

import { isMeaningfulText } from '@shared/utils/meaningful-text.util';

export function buildCreateBinnacleFormFields(): FormlyFieldConfig[] {
  return [
    {
      fieldGroupClassName: 'grid formgrid p-fluid -mx-2',
      fieldGroup: [
        {
          key: 'name',
          type: 'app-input',
          className: 'col-12 px-2 mb-3',
          props: {
            label: 'Título de la bitácora',
            type: 'text',
            placeholder: 'Ej: Mi día en el trabajo',
            required: true,
            maxLength: 100,
            minLength: 2,
            pKeyFilter: /^[\p{L} ]+$/u,
            trim: true,
            normalizeSpaces: true,
            helperText: 'Usa un título descriptivo con letras y espacios.',
          },
          validators: {
            titleFormat: {
              expression: (control: AbstractControl) => {
                const title = String(control.value ?? '').trim().replace(/\s+/g, ' ');
                return /^[\p{L}]+(?: [\p{L}]+)*$/u.test(title) && isMeaningfulText(title);
              },
              message: () => 'Usa solo letras y espacios; evita números, letras repetidas o texto aleatorio.',
            },
          },
        },
        {
          key: 'content',
          type: 'app-textarea',
          className: 'col-12 px-2 mb-3',
          props: {
            label: 'Descripción',
            placeholder: '¿Qué hiciste hoy?',
            required: true,
            maxLength: 500,
            minLength: 50,
            rows: 5,
            autoResize: true,
            trim: true,
            normalizeSpaces: true,
            helperText: 'Describe lo que hiciste hoy (entre 50 y 500 caracteres).',
          },
          validators: {
            meaningfulText: {
              expression: (control: AbstractControl) => isMeaningfulText(control.value),
              message: () => 'Escribe una descripción clara; evita solo números, letras repetidas o texto aleatorio.',
            },
          },
        },
      ],
    },
  ];
}
