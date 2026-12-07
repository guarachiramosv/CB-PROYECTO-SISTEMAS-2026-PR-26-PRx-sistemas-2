import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';

import { NotificationService } from '@core/services/notification.service';
import { BinnacleFacade } from '@features/binnacles/application/facades/binnacle.facade';
import {
  BinnacleLinkModel,
  BinnacleModel,
  BinnacleTaskModel,
} from '@features/binnacles/domain/models/binnacle.model';
import { getApiErrorNotificationMessage } from '@shared/utils/api-notification.util';
import { meaningfulTextValidator } from '@shared/utils/meaningful-text.util';
import { WebLinkService } from '@shared/services/web-link.service';
import { AppConfirmService } from '@core/services/confirm-dialog.service';

@Component({
  selector: 'app-binnacle-detail-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './binnacle-detail-page.component.html',
  styleUrl: './binnacle-detail-page.component.scss',
})
export class BinnacleDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly binnacleFacade = inject(BinnacleFacade);
  private readonly notifications = inject(NotificationService);
  private readonly confirmService = inject(AppConfirmService);
  private readonly webLinks = inject(WebLinkService);

  protected readonly binnacle = signal<BinnacleModel | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editing = signal(false);
  protected readonly tasks = signal<BinnacleTaskModel[]>([]);
  protected readonly links = signal<BinnacleLinkModel[]>([]);
  protected readonly completedTaskCount = computed(
    () => this.tasks().filter((task) => task.completed).length,
  );

  protected newTaskTitle = '';
  protected newLinkUrl = '';

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100), Validators.pattern(/^(?=.*[aeiouáéíóúü])[\p{L}]+(?: [\p{L}]+)*$/iu), meaningfulTextValidator],
    }),
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(50), Validators.maxLength(500), meaningfulTextValidator],
    }),
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.back();
      return;
    }

    this.binnacleFacade
      .findById(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.data) {
            this.back();
            return;
          }
          this.setBinnacle(response.data);
          if (this.route.snapshot.queryParamMap.get('edit') === 'true') {
            this.editing.set(true);
          }
        },
        error: (error: HttpErrorResponse) => {
          this.notifications.error(
            'Bitácora',
            getApiErrorNotificationMessage(error, 'No se pudo cargar la bitácora'),
          );
          this.back();
        },
      });
  }

  protected startEditing(): void {
    this.editing.set(true);
  }

  protected cancelEditing(): void {
    const binnacle = this.binnacle();
    if (binnacle) {
      this.setBinnacle(binnacle);
    }
    this.newTaskTitle = '';
    this.newLinkUrl = '';
    this.editing.set(false);
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.addTask() || !this.addLink()) {
      return;
    }

    const binnacleName = this.binnacle()?.name ?? 'esta bitácora';
    this.confirmService.confirm({
      header: 'Guardar cambios',
      message: `¿Deseas guardar los cambios realizados en la bitácora "${binnacleName}"?`,
      icon: 'pi pi-save',
      acceptLabel: 'Guardar',
      acceptButtonStyleClass: 'p-button-primary',
      accept: () => this.persist(true),
    });
  }

  private persist(closeEditor: boolean): void {
    const binnacle = this.binnacle();
    if (!binnacle) {
      return;
    }

    this.saving.set(true);
    this.binnacleFacade
      .update(binnacle.id, {
        name: this.form.controls.name.value.trim().replace(/\s+/g, ' '),
        content: this.form.controls.content.value.trim().replace(/\s+/g, ' '),
        tasks: this.tasks(),
        links: this.links(),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (response) => {
          if (response.data) {
            this.setBinnacle(response.data);
          }
          if (closeEditor) {
            this.editing.set(false);
            this.notifications.success('Bitácora', 'Bitácora actualizada correctamente');
          }
        },
        error: (error: HttpErrorResponse) => {
          this.setBinnacle(binnacle);
          this.notifications.error(
            'Bitácora',
            getApiErrorNotificationMessage(error, 'No se pudo actualizar la bitácora'),
          );
        },
      });
  }

  protected addTask(): boolean {
    const title = this.newTaskTitle.trim();
    if (!title) {
      return true;
    }
    if (title.length > 250) {
      this.notifications.warn('Bitácora', 'La tarea no puede superar los 250 caracteres.');
      return false;
    }

    this.tasks.update((tasks) => [...tasks, { id: crypto.randomUUID(), title, completed: false }]);
    this.newTaskTitle = '';
    return true;
  }

  protected toggleTask(id: string): void {
    if (this.saving()) {
      return;
    }
    const task = this.tasks().find((item) => item.id === id);
    if (!task) return;
    const completed = !task.completed;
    const applyChange = () => {
      this.tasks.update((tasks) =>
        tasks.map((item) => (item.id === id ? { ...item, completed } : item)),
      );
      if (!this.editing()) this.persist(false);
    };
    if (this.editing()) {
      applyChange();
      return;
    }
    this.confirmService.confirm({
      header: 'Actualizar tarea',
      message: `¿Marcar "${task.title}" como ${completed ? 'completada' : 'pendiente'}?`,
      icon: 'pi pi-check-square',
      acceptLabel: 'Confirmar',
      accept: applyChange,
    });
  }

  protected removeTask(id: string): void {
    const task = this.tasks().find((item) => item.id === id);
    if (!task) return;
    this.confirmService.confirm({
      header: 'Eliminar tarea',
      message: `¿Deseas eliminar la tarea "${task.title}"?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Eliminar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.tasks.update((tasks) => tasks.filter((item) => item.id !== id)),
    });
  }

  protected editTask(id: string): void {
    const task = this.tasks().find((item) => item.id === id);
    if (!task) return;
    const title = window.prompt('Editar tarea', task.title)?.trim();
    if (!title || title === task.title) return;
    if (title.length > 250) {
      this.notifications.warn('Bitácora', 'La tarea no puede superar los 250 caracteres.');
      return;
    }
    this.confirmService.confirm({
      header: 'Actualizar tarea',
      message: `¿Guardar el nuevo nombre de la tarea "${title}"?`,
      icon: 'pi pi-pencil',
      acceptLabel: 'Guardar',
      accept: () => this.tasks.update((tasks) => tasks.map((item) => item.id === id ? { ...item, title } : item)),
    });
  }

  protected addLink(): boolean {
    const url = this.webLinks.normalize(this.newLinkUrl);
    if (!url) {
      return true;
    }
    if (!this.webLinks.isValid(url)) {
      this.notifications.warn('Bitácora', 'Ingresa una URL válida.');
      return false;
    }

    this.links.update((links) => [...links, { id: crypto.randomUUID(), url }]);
    this.newLinkUrl = '';
    return true;
  }

  protected removeLink(id: string): void {
    const link = this.links().find((item) => item.id === id);
    if (!link) return;
    this.confirmService.confirm({
      header: 'Eliminar enlace',
      message: `¿Deseas quitar el enlace ${link.url}?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Eliminar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.links.update((links) => links.filter((item) => item.id !== id)),
    });
  }

  protected editLink(id: string): void {
    const link = this.links().find((item) => item.id === id);
    if (!link) return;
    const value = window.prompt('Editar URL', link.url)?.trim();
    if (!value || value === link.url) return;
    const url = this.webLinks.normalize(value);
    if (!this.webLinks.isValid(url)) {
      this.notifications.warn('Bitácora', 'Ingresa una URL válida.');
      return;
    }
    this.confirmService.confirm({
      header: 'Actualizar enlace',
      message: `¿Guardar la URL ${url}?`,
      icon: 'pi pi-pencil',
      acceptLabel: 'Guardar',
      accept: () => this.links.update((links) => links.map((item) => item.id === id ? { ...item, url } : item)),
    });
  }

  protected back(): void {
    void this.router.navigateByUrl('/binnacles/me');
  }

  private setBinnacle(binnacle: BinnacleModel): void {
    const normalized = {
      ...binnacle,
      tasks: binnacle.tasks ?? [],
      links: binnacle.links ?? [],
    };
    this.binnacle.set(normalized);
    this.form.setValue({ name: normalized.name, content: normalized.content });
    this.tasks.set(normalized.tasks);
    this.links.set(normalized.links);
  }
}
