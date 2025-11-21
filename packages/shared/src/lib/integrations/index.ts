import { User } from '../users';

export * from './slack';

export enum IntegrationType {
  SLACK = 'slack',
  NYLAS = 'nylas',
}

export type UserIntegration = {
  id: string;
  user: User;
  type: IntegrationType;
  config: UserIntegrationConfig;
  createdAt: string;
  updatedAt: string;
};

export type UserIntegrationConfig =
  | SlackIntegrationConfig
  | NylasIntegrationConfig;

export type SlackIntegrationConfig = {
  accessToken: string;
  slackUserId: string;
};

export type NylasIntegrationConfig = {
  grantId: string;
  email?: string;
  username?: string;
  connectedAt: string; // ISO date string
};
