import { useHttp } from '@/composables/useHttp';

export type ListEmailsResponse = {
  request_id: string;
  data: any[];
  next_cursor?: string;
};

export const useNylasEmailService = () => {
  const { sendRequest } = useHttp();

  function listEmails({ limit, cursor }: { limit?: number; cursor?: string }) {
    return sendRequest('/nylas/emails', {
      params: { limit, cursor },
    }) as Promise<ListEmailsResponse>;
  }

  function listThreadMessages({
    threadId,
    limit,
    cursor,
  }: {
    threadId: string;
    limit?: number;
    cursor?: string;
  }) {
    return sendRequest(`/nylas/threads/${threadId}/messages`, {
      params: { limit, cursor },
    });
  }

  function sendEmail({
    to,
    subject,
    body,
    cc,
    bcc,
    attachments,
    replyToMessageId,
  }: {
    to: { email: string; name?: string }[] | string[] | string;
    subject: string;
    body: string;
    cc?: { email: string; name?: string }[] | string[] | string;
    bcc?: { email: string; name?: string }[] | string[] | string;
    attachments?: string[];
    replyToMessageId?: string;
  }) {
    return sendRequest('/nylas/emails/send', {
      method: 'POST',
      data: {
        to,
        subject,
        body,
        cc,
        bcc,
        attachments,
        replyToMessageId,
      },
    });
  }

  return { listEmails, listThreadMessages, sendEmail };
};
