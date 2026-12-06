export class ResolveJoinRequestCommand {
  constructor(
    public readonly repositoryId: number,
    public readonly notificationId: number,
    public readonly ownerUserId: number,
    public readonly accepted: boolean,
    public readonly repositoryRoleId?: number,
    public readonly repositoryFunctionId?: number,
  ) {}
}
