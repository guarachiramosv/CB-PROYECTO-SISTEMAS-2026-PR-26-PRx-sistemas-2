import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';

import { AppConfirmService } from '@core/services/confirm-dialog.service';
import { NotificationService } from '@core/services/notification.service';
import { NotificationsFacade } from '@features/notifications/application/facades/notifications.facade';
import { NotificationModel } from '@features/notifications/domain/models/notifications.model';
import { RepositoryInvitationFacade } from '@features/repository-invitations/application/facades/repository-invitation.facade';
import { RepositoryFacade } from '@features/repositories/application/facades/repository.facade';
import { RepositoryFunctionModel } from '@features/repositories/domain/models/repository-function.model';
import { RepositoryRoleModel } from '@features/repositories/domain/models/repository-role.model';
import { RepositoryInvitationModel } from '@features/repository-invitations/domain/models/repository-invitation.model';
import { InvitationStatus } from '@shared/enums/invitation-status.enum';
import { NotificationType } from '@shared/enums/notification-type.enum';
import {
  getApiErrorNotificationMessage,
  getApiNotificationMessage,
} from '@shared/utils/api-notification.util';
import { REPOSITORY_INVITATION_MESSAGES } from '@features/repository-invitations/constants/repository-invitation-messages.constants';
import { SkeletonModule } from 'primeng/skeleton';
import { NOTIFICATIONS_MESSAGES } from '@features/notifications/constants/notifications-messages.constants';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-notification-item',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AvatarModule,
    ButtonModule,
    DialogModule,
    SelectModule,
    SkeletonModule,
    RouterModule,
  ],
  templateUrl: './notification-item.component.html',
  styleUrl: './notification-item.component.scss',
})
export class NotificationItemComponent implements OnInit {
  private readonly invitationFacade = inject(RepositoryInvitationFacade);
  private readonly repositoryFacade = inject(RepositoryFacade);
  private readonly notificationsFacade = inject(NotificationsFacade);
  private readonly notificationService = inject(NotificationService);
  private readonly confirmService = inject(AppConfirmService);

  readonly notification = input.required<NotificationModel>();

  readonly deleted = output<number>();
  readonly joinRequestResolved = output<number>();
  readonly invitationResolved = output<{
    notificationId: number;
    accepted: boolean;
    repositoryId?: number;
  }>();

  protected readonly invitation = signal<RepositoryInvitationModel | null>(null);
  protected readonly invitationLoading = signal(false);
  protected readonly actionLoading = signal(false);
  protected readonly deleteLoading = signal(false);
  protected readonly joinRequestDialogVisible = signal(false);
  protected readonly joinRequestCatalogLoading = signal(false);
  protected readonly joinRequestRoles = signal<RepositoryRoleModel[]>([]);
  protected readonly joinRequestFunctions = signal<RepositoryFunctionModel[]>([]);
  protected readonly selectedJoinRoleId = signal<number | null>(null);
  protected readonly selectedJoinFunctionId = signal<number | null>(null);

  protected readonly isInvitation = computed(
    () => this.notification().type === NotificationType.invitacion_repositorio,
  );

  protected readonly isJoinRequest = computed(
    () => this.notification().type === NotificationType.solicitud_union_repositorio,
  );

  protected readonly canRespond = computed(() => {
    const inv = this.invitation();
    return !!inv && inv.invitationStatus === InvitationStatus.pendiente;
  });

  ngOnInit(): void {
    if (this.isInvitation()) {
      this.loadInvitation();
    }
  }

  protected accept(): void {
    if (this.isJoinRequest()) {
      this.openJoinRequestDialog();
      return;
    }
    this.respond('accept');
  }

  protected reject(): void {
    if (this.isJoinRequest()) {
      this.resolveJoinRequest('reject');
      return;
    }
    this.respond('reject');
  }

  protected completeJoinRequestAcceptance(): void {
    const repositoryRoleId = this.selectedJoinRoleId();
    const repositoryFunctionId = this.selectedJoinFunctionId();

    if (!repositoryRoleId || !repositoryFunctionId) {
      this.notificationService.warn(
        'Solicitud para unirse',
        'Selecciona el rol y la función antes de aceptar.',
      );
      return;
    }

    this.resolveJoinRequest('accept', { repositoryRoleId, repositoryFunctionId });
  }

  protected closeJoinRequestDialog(): void {
    this.joinRequestDialogVisible.set(false);
    this.selectedJoinRoleId.set(null);
    this.selectedJoinFunctionId.set(null);
  }

  protected handleJoinRequestDialogVisibleChange(visible: boolean): void {
    if (visible) {
      this.joinRequestDialogVisible.set(true);
    } else {
      this.closeJoinRequestDialog();
    }
  }

  private openJoinRequestDialog(): void {
    if (this.actionLoading() || this.joinRequestCatalogLoading()) {
      return;
    }

    this.joinRequestDialogVisible.set(true);
    this.joinRequestCatalogLoading.set(true);

    forkJoin({
      roles: this.repositoryFacade.findRoles(),
      functions: this.repositoryFacade.findFunctions(),
    })
      .pipe(finalize(() => this.joinRequestCatalogLoading.set(false)))
      .subscribe({
        next: ({ roles, functions }) => {
          this.joinRequestRoles.set(
            (roles.data ?? [])
              .filter((role) => role.name.toLowerCase() !== 'propietario')
              .map((role) => ({
                ...role,
                name: role.name.charAt(0).toUpperCase() + role.name.slice(1),
              })),
          );
          this.joinRequestFunctions.set(
            (functions.data ?? []).map((func) => ({
              ...func,
              name: func.name.charAt(0).toUpperCase() + func.name.slice(1),
            })),
          );
        },
        error: (error: HttpErrorResponse) => {
          this.closeJoinRequestDialog();
          this.notificationService.error(
            'Solicitud para unirse',
            getApiErrorNotificationMessage(error, 'No se pudieron cargar roles y funciones.'),
          );
        },
      });
  }

  private resolveJoinRequest(
    action: 'accept' | 'reject',
    assignment?: { repositoryRoleId: number; repositoryFunctionId: number },
  ): void {
    if (this.actionLoading()) {
      return;
    }

    const notification = this.notification();
    this.actionLoading.set(true);

    this.repositoryFacade
      .resolveJoinRequest(notification.referenceId, notification.id, action, assignment)
      .pipe(finalize(() => this.actionLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.closeJoinRequestDialog();
          this.notificationService.success(
            'Solicitud para unirse',
            getApiNotificationMessage(
              response,
              action === 'accept' ? 'Solicitud aceptada.' : 'Solicitud rechazada.',
            ),
          );
          this.joinRequestResolved.emit(notification.id);
        },
        error: (error: HttpErrorResponse) => {
          this.notificationService.error(
            'Solicitud para unirse',
            getApiErrorNotificationMessage(error, 'No se pudo resolver la solicitud.'),
          );
        },
      });
  }

  protected onDelete(): void {
    if (this.deleteLoading()) {
      return;
    }

    this.confirmService.confirmDelete('¿Estás seguro que deseas eliminar esta notificación?', () =>
      this.deleteNotification(),
    );
  }

  private deleteNotification(): void {
    this.deleteLoading.set(true);

    this.notificationsFacade
      .deleteNotification(this.notification().id)
      .pipe(finalize(() => this.deleteLoading.set(false)))
      .subscribe({
        next: () => {
          this.notificationService.success('Notificaciones', NOTIFICATIONS_MESSAGES.DELETE.SUCCESS);
          this.deleted.emit(this.notification().id);
        },
        error: () => {
          this.notificationService.error('Notificaciones', NOTIFICATIONS_MESSAGES.DELETE.ERROR);
        },
      });
  }

  private loadInvitation(): void {
    this.invitationLoading.set(true);

    this.invitationFacade
      .getInvitation(this.notification().referenceId)
      .pipe(finalize(() => this.invitationLoading.set(false)))
      .subscribe({
        next: (response) => this.invitation.set(response.data ?? null),
        error: () => this.invitation.set(null),
      });
  }

  private respond(action: 'accept' | 'reject'): void {
    if (this.actionLoading()) {
      return;
    }

    const invitationId = this.notification().referenceId;
    this.actionLoading.set(true);

    const request$ =
      action === 'accept'
        ? this.invitationFacade.acceptInvitation(invitationId)
        : this.invitationFacade.rejectInvitation(invitationId);

    request$.pipe(finalize(() => this.actionLoading.set(false))).subscribe({
      next: (response) => {
        const fallback =
          action === 'accept'
            ? REPOSITORY_INVITATION_MESSAGES.ACCEPT.SUCCESS
            : REPOSITORY_INVITATION_MESSAGES.REJECT.SUCCESS;

        this.notificationService.success(
          'Invitaciones',
          getApiNotificationMessage(response, fallback),
        );

        this.invitationResolved.emit({
          notificationId: this.notification().id,
          accepted: action === 'accept',
          repositoryId: this.invitation()?.repositoryId ?? undefined,
        });
      },
      error: (error: HttpErrorResponse) => {
        this.notificationService.error(
          'Invitaciones',
          getApiErrorNotificationMessage(error, REPOSITORY_INVITATION_MESSAGES.ERROR),
        );
      },
    });
  }
}
