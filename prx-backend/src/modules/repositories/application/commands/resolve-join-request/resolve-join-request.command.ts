export class ResolveJoinRequestCommand {
  constructor(
    public readonly repositoryId: number,
    public readonly notificationId: number,
    public readonly ownerUserId: number,
    public readonly accepted: boolean,
  ) {}
}
