import {
  BadRequestException,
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

const OWNER_ROLE_NAME = 'propietario';
const COOWNER_ROLE_NAME = 'copropietario';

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
    const {
      repositoryId,
      notificationId,
      ownerUserId,
      accepted,
      repositoryRoleId,
      repositoryFunctionId,
    } = command;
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
    let assignedRoleName: string | undefined;
    let assignedFunctionName: string | undefined;

    if (accepted) {
      const activeMember = await this.repositoryUserRepository.findByRepositoryIdAndUserId(
        repositoryId,
        requesterUserId,
      );

      if (activeMember) {
        throw new ConflictException('El usuario ya es miembro de este repositorio.');
      }

      if (repositoryRoleId === undefined || repositoryFunctionId === undefined) {
        throw new BadRequestException('Debes seleccionar un rol y una función.');
      }

      const [roles, functions, previousMember] = await Promise.all([
        this.repositoryRoleRepository.findAll(),
        this.repositoryFunctionRepository.findAll(),
        this.repositoryUserRepository.findByRepositoryIdAndUserIdIgnoreStatus(
          repositoryId,
          requesterUserId,
        ),
      ]);
      const selectedRole = roles.find(
        (role) => Number(role.id) === Number(repositoryRoleId),
      );
      const selectedFunction = functions.find(
        (func) => Number(func.id) === Number(repositoryFunctionId),
      );

      if (!selectedRole) {
        throw new NotFoundException('El rol seleccionado no existe.');
      }
      if (selectedRole.name === OWNER_ROLE_NAME) {
        throw new BadRequestException('No se puede asignar la propiedad al aceptar una solicitud.');
      }
      if (!selectedFunction) {
        throw new NotFoundException('La función seleccionada no existe.');
      }
      assignedRoleName = selectedRole.name;
      assignedFunctionName = selectedFunction.name;

      if (selectedRole.name === COOWNER_ROLE_NAME) {
        const coOwnerCount = await this.repositoryUserRepository.countByRoleName(
          repositoryId,
          COOWNER_ROLE_NAME,
        );
        if (coOwnerCount >= 2) {
          throw new ConflictException('El repositorio ya alcanzó el límite de copropietarios.');
        }
      }

      if (previousMember) {
        await this.repositoryUserRepository.reactivate(previousMember.id as number, {
          repositoryRoleId: selectedRole.id as number,
          repositoryFunctionId: selectedFunction.id as number,
          updatedBy: ownerUserId,
        });
      } else {
        await this.repositoryUserRepository.create({
          repositoryId,
          userId: requesterUserId,
          repositoryRoleId: selectedRole.id as number,
          repositoryFunctionId: selectedFunction.id as number,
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
      message: accepted
        ? `Solicitud aceptada con rol ${assignedRoleName} y función ${assignedFunctionName}.`
        : 'Solicitud rechazada.',
    };
  }
}
