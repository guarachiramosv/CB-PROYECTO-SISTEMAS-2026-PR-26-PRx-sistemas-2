export class RequestToJoinRepositoryCommand {
  constructor(
    public readonly repositoryId: number,
    public readonly userId: number,
  ) {}
}
