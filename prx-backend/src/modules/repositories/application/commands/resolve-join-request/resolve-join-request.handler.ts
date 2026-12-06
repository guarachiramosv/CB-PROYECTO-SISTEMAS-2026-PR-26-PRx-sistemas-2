import {
  ConflictException,
  ForbiddenException,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NotificationType } from '@generated-prisma/enums';

import { ResolveJoinRequestCommand } from '@modules/repositories/application/commands/resolve-join-request/resolve-join-request.command';
import { NotificationRepository } from '@modules/notifications/domain/repositories/notification.repository';
import { RepositoryFunctionRepository } from '@modules/repositories/domain/repositories/repository-function.repository';
import { RepositoryRepository } from '@modules/repositories/domain/repositories/repository.repository';
import { RepositoryRoleRepository } from '@modules/repositories/domain/repositories/repository-role.repository';
import { RepositoryUserRepository } from '@modules/repositories/domain/repositories/repository-user.repository';

@CommandHandler(ResolveJoinRequestCommand)
export class ResolveJoinRequestHandler implements ICommandHandler<ResolveJoinRequestCommand> {
  constructor(
    @Inject(RepositoryRepository)
    private readonly repositoryRepository: RepositoryRepository,
    @Inject(RepositoryUserRepository)
    private readonly repositoryUserRepository: RepositoryUserRepository,
    @Inject(RepositoryRoleRepository)
    private readonly repositoryRoleRepository: RepositoryRoleRepository,
    @Inject(RepositoryFunctionRepository)
    private readonly repositoryFunctionRepository: RepositoryFunctionRepository,
    @Inject(NotificationRepository)
    private readonly notificationRepository: NotificationRepository,
  ) {}

  async execute(command: ResolveJoinRequestCommand) {
    const { repositoryId, notificationId, ownerUserId, accepted } = command;
    const repository = await this.repositoryRepository.findById(repositoryId);

    if (!repository) {
      throw new NotFoundException('No se encontró el repositorio.');
    }

    if (repository.ownerUserId !== ownerUserId) {
      throw new ForbiddenException('Solo el propietario puede resolver esta solicitud.');
    }

    const notification = await this.notificationRepository.findById(notificationId);

    if (
      !notification ||
      notification.type !== NotificationType.solicitud_union_repositorio ||
      notification.referenceId !== repositoryId ||
      notification.receiverUserId !== ownerUserId
    ) {
      throw new NotFoundException('La solicitud ya fue atendida o no existe.');
    }

    const requesterUserId = notification.senderUserId;

    if (accepted) {
      const activeMember = await this.repositoryUserRepository.findByRepositoryIdAndUserId(
        repositoryId,
        requesterUserId,
      );

      if (activeMember) {
        throw new ConflictException('El usuario ya es miembro de este repositorio.');
      }

      const [memberRole, defaultFunction, previousMember] = await Promise.all([
        this.repositoryRoleRepository.findByName('miembro'),
        this.repositoryFunctionRepository.findByName('experto'),
        this.repositoryUserRepository.findByRepositoryIdAndUserIdIgnoreStatus(
          repositoryId,
          requesterUserId,
        ),
      ]);

      if (!memberRole || !defaultFunction) {
        throw new NotFoundException('No se encontró el rol o función predeterminados para miembros.');
      }

      if (previousMember) {
        await this.repositoryUserRepository.reactivate(previousMember.id as number, {
          repositoryRoleId: memberRole.id as number,
          repositoryFunctionId: defaultFunction.id as number,
          updatedBy: ownerUserId,
        });
      } else {
        await this.repositoryUserRepository.create({
          repositoryId,
          userId: requesterUserId,
          repositoryRoleId: memberRole.id as number,
          repositoryFunctionId: defaultFunction.id as number,
          createdBy: ownerUserId,
        });
      }
    }

    await this.notificationRepository.softDelete(
      notification.id as number,
      ownerUserId,
      ownerUserId,
    );

    return {
      message: accepted ? 'Solicitud aceptada. El usuario ya es miembro.' : 'Solicitud rechazada.',
    };
  }
}
