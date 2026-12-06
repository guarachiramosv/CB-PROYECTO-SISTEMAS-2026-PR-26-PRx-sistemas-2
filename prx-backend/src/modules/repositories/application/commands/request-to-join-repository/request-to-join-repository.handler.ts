import {
  BadRequestException,
  ConflictException,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { NotificationType, RepositoryVisibility } from '@generated-prisma/enums';

import { CreateNotificationCommand } from '@modules/notifications/application/commands/create-notification/create-notification.command';
import { NOTIFICATION_MESSAGES } from '@modules/notifications/application/constants/notification-messages.constants';
import { NotificationRepository } from '@modules/notifications/domain/repositories/notification.repository';
import { REPOSITORY_MESSAGES } from '@modules/repositories/application/constants/repository-messages.constants';
import { RequestToJoinRepositoryCommand } from '@modules/repositories/application/commands/request-to-join-repository/request-to-join-repository.command';
import { RepositoryRepository } from '@modules/repositories/domain/repositories/repository.repository';
import { RepositoryUserRepository } from '@modules/repositories/domain/repositories/repository-user.repository';
import { UserRepository } from '@modules/users/domain/repositories/user.repository';

@CommandHandler(RequestToJoinRepositoryCommand)
export class RequestToJoinRepositoryHandler implements ICommandHandler<RequestToJoinRepositoryCommand> {
  constructor(
    @Inject(RepositoryRepository)
    private readonly repositoryRepository: RepositoryRepository,
    @Inject(RepositoryUserRepository)
    private readonly repositoryUserRepository: RepositoryUserRepository,
    @Inject(NotificationRepository)
    private readonly notificationRepository: NotificationRepository,
    @Inject(UserRepository)
    private readonly userRepository: UserRepository,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(command: RequestToJoinRepositoryCommand) {
    const repository = await this.repositoryRepository.findById(command.repositoryId);

    if (!repository) {
      throw new NotFoundException(REPOSITORY_MESSAGES.NOT_FOUND);
    }

    if (repository.visibility !== RepositoryVisibility.publico) {
      throw new BadRequestException(REPOSITORY_MESSAGES.JOIN_REQUEST_NOT_PUBLIC);
    }

    if (repository.ownerUserId === command.userId) {
      throw new ConflictException(REPOSITORY_MESSAGES.CANNOT_REQUEST_OWN_REPOSITORY);
    }

    const member = await this.repositoryUserRepository.findByRepositoryIdAndUserId(
      command.repositoryId,
      command.userId,
    );

    if (member) {
      throw new ConflictException(REPOSITORY_MESSAGES.USER_ALREADY_MEMBER);
    }

    const requester = await this.userRepository.findById(command.userId);

    if (!requester) {
      throw new NotFoundException('No se encontró el usuario solicitante.');
    }

    const existingRequest = await this.notificationRepository.existsActiveJoinRequest(
      command.userId,
      repository.ownerUserId,
      command.repositoryId,
    );

    if (existingRequest) {
      throw new ConflictException(REPOSITORY_MESSAGES.JOIN_REQUEST_ALREADY_SENT);
    }

    await this.commandBus.execute(
      new CreateNotificationCommand(
        command.userId,
        repository.ownerUserId,
        NOTIFICATION_MESSAGES.JOIN_REQUEST_TITLE,
        NotificationType.solicitud_union_repositorio,
        command.repositoryId,
        command.userId,
        `@${requester.username} solicita unirse como miembro al repositorio "${repository.name}".`,
      ),
    );

    return { message: REPOSITORY_MESSAGES.JOIN_REQUEST_SENT };
  }
}
