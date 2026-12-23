import { Client as WorkflowClient } from "@upstash/workflow";
import { Client as QStashClient, resend } from "@upstash/qstash";
import config from "@/lib/config";

export const workflowClient = new WorkflowClient({
  baseUrl: config.env.upstash.qstashUrl,
  token: config.env.upstash.qstashToken,
});

const qstashClient = new QStashClient({
  token: config.env.upstash.qstashToken,
});

// This function is used to send an email using the QStash service and Resend service

export const sendEmail = async ({
  email,
  subject,
  message,
}: {
  email: string;
  subject: string;
  message: string;
}) => {
  const from = config.env.resendFromEmail?.trim();

  if (!from) {
    throw new Error(
      "RESEND_FROM_EMAIL is not set. Set it to a sender address verified in Resend.",
    );
  }

  await qstashClient.publishJSON({
    api: {
      name: "email",
      provider: resend({ token: config.env.resendToken }),
    },
    body: {
      from,
      to: [email],
      subject,
      html: message,
    },
  });
};
