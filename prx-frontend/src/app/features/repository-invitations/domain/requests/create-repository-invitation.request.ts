export interface CreateRepositoryInvitationRequest {
  invitedUserEmail: string;
  repositoryRoleId: number;
  repositoryFunctionId: number;
  welcomeMessage?: string;
}
