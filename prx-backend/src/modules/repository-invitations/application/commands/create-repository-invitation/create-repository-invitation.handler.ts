import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NotificationType, InvitationStatus } from '@generated-prisma/enums';

import { CreateRepositoryInvitationCommand } from '@modules/repository-invitations/application/commands/create-repository-invitation/create-repository-invitation.command';
import { RepositoryInvitationRepository } from '@modules/repository-invitations/domain/repositories/repository-invitation.repository';
import { RepositoryInvitationEntity } from '@modules/repository-invitations/domain/entities/repository-invitation.entity';
import { RepositoryInvitationResponseMapper } from '@modules/repository-invitations/application/mappers/repository-invitation-response.mapper';

import { UserRepository } from '@modules/users/domain/repositories/user.repository';

import { RepositoryUserRepository } from '@modules/repositories/domain/repositories/repository-user.repository';
import { RepositoryRoleRepository } from '@modules/repositories/domain/repositories/repository-role.repository';
import { RepositoryFunctionRepository } from '@modules/repositories/domain/repositories/repository-function.repository';
import { RepositoryRepository } from '@modules/repositories/domain/repositories/repository.repository';
import { REPOSITORY_MESSAGES } from '@modules/repositories/application/constants/repository-messages.constants';
import { REPOSITORY_ROLE_MESSAGES } from '@modules/repositories/application/constants/repository-role-messages.constants';

import { CreateNotificationCommand } from '@modules/notifications/application/commands/create-notification/create-notification.command';
import { NOTIFICATION_MESSAGES } from '@modules/notifications/application/constants/notification-messages.constants';

import { USER_MESSAGES } from '@modules/users/application/constants/user-messages.constants';

const OWNER_ROLE_NAME = 'propietario';
const COOWNER_ROLE_NAME = 'copropietario';

@CommandHandler(CreateRepositoryInvitationCommand)
export class CreateRepositoryInvitationHandler implements ICommandHandler<CreateRepositoryInvitationCommand> {
  constructor(
    @Inject(UserRepository)
    private readonly userRepository: UserRepository,
    @Inject(RepositoryUserRepository)
    private readonly repositoryUserRepository: RepositoryUserRepository,
    @Inject(RepositoryInvitationRepository)
    private readonly invitationRepository: RepositoryInvitationRepository,
    @Inject(RepositoryRoleRepository)
    private readonly repositoryRoleRepository: RepositoryRoleRepository,
    @Inject(RepositoryFunctionRepository)
    private readonly repositoryFunctionRepository: RepositoryFunctionRepository,
    @Inject(RepositoryRepository)
    private readonly repositoryRepository: RepositoryRepository,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(command: CreateRepositoryInvitationCommand) {
    const { repositoryId, dto, senderUserId } = command;

    const invitedUser = await this.userRepository.findByEmail(
      dto.invitedUserEmail,
    );
    if (!invitedUser) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND_BY_EMAIL);
    }

    const invitedUserId = invitedUser.id as number;

    if (senderUserId === invitedUserId) {
      throw new BadRequestException(REPOSITORY_MESSAGES.CANNOT_INVITE_SELF);
    }

    const existingMember =
      await this.repositoryUserRepository.findByRepositoryIdAndUserId(
        repositoryId,
        invitedUserId,
      );
    if (existingMember) {
      throw new ConflictException(REPOSITORY_MESSAGES.USER_ALREADY_MEMBER);
    }

    const existingInvitation =
      await this.invitationRepository.findByRepositoryIdAndUserId(
        repositoryId,
        invitedUserId,
      );
    if (existingInvitation) {
      throw new ConflictException(
        REPOSITORY_MESSAGES.PENDING_INVITATION_EXISTS,
      );
    }

    const [roles, functions] = await Promise.all([
      this.repositoryRoleRepository.findAll(),
      this.repositoryFunctionRepository.findAll(),
    ]);
    const requestedRole = roles.find(
      (role) => Number(role.id) === Number(dto.repositoryRoleId),
    );
    const requestedFunction = functions.find(
      (func) => Number(func.id) === Number(dto.repositoryFunctionId),
    );

    if (!requestedRole) {
      throw new NotFoundException(REPOSITORY_ROLE_MESSAGES.ROLE_NOT_FOUND);
    }
    if (!requestedFunction) {
      throw new NotFoundException('La función seleccionada no existe.');
    }
    if (requestedRole.name === OWNER_ROLE_NAME) {
      throw new BadRequestException(
        'No se puede invitar a un colaborador como propietario.',
      );
    }

    if (requestedRole.name === COOWNER_ROLE_NAME) {
      const repository = await this.repositoryRepository.findById(repositoryId);
      if (!repository) {
        throw new NotFoundException(REPOSITORY_MESSAGES.NOT_FOUND);
      }
      if (repository.ownerUserId !== senderUserId) {
        throw new ForbiddenException(
          'Solo el propietario puede invitar a un copropietario.',
        );
      }

      const coOwnerCount = await this.repositoryUserRepository.countByRoleName(
        repositoryId,
        COOWNER_ROLE_NAME,
      );
      if (coOwnerCount >= 2) {
        throw new ConflictException(REPOSITORY_MESSAGES.COOWNER_LIMIT_EXCEEDED);
      }
    }

    const invitationEntity = new RepositoryInvitationEntity(
      null,
      repositoryId,
      senderUserId,
      invitedUserId,
      requestedRole.id as number,
      dto.repositoryFunctionId,
      InvitationStatus.pendiente,
      dto.welcomeMessage ?? null,
      senderUserId,
    );

    const createdInvitation =
      await this.invitationRepository.create(invitationEntity);

    await this.commandBus.execute(
      new CreateNotificationCommand(
        senderUserId,
        invitedUserId,
        NOTIFICATION_MESSAGES.INVITATION_TITLE,
        NotificationType.invitacion_repositorio,
        createdInvitation.id as number,
        senderUserId,
        dto.welcomeMessage ?? null,
      ),
    );

    return {
      message: REPOSITORY_MESSAGES.INVITATION_CREATED,
      data: RepositoryInvitationResponseMapper.toRepositoryInvitationResponse(
        createdInvitation,
      ),
    };
  }
}
