import { serve } from "@upstash/workflow/nextjs";
import db from "@/database/drizzle";
import { lower, users } from "@/database/drizzle/schema";
import { eq } from "drizzle-orm";
import { sendEmail } from "@/lib/workflow";
import { getWelcomeEmailHTML } from "@/lib/emails/WelcomeEmail";

type UserState = "active" | "non-active" | "deleted";

type InitialData = {
  email: string;
  name: string;
  token: string;
  productionUrl: string;
};

const DAY_IN_SECONDS = 24 * 60 * 60;
const ACTIVE_WINDOW_IN_MS = 3 * DAY_IN_SECONDS * 1000;

// Active = the user has been seen within the last 3 days.
// Any longer gap (including more than 30 days) counts as non-active.
const getUserState = async (email: string): Promise<UserState> => {
  const user = await db
    .select({ lastActivityDate: users.lastActivityDate })
    .from(users)
    .where(eq(lower(users.email), email.toLowerCase()))
    .limit(1);

  if (user.length === 0) return "deleted";

  const lastActivityDate = user[0].lastActivityDate
    ? new Date(user[0].lastActivityDate)
    : new Date(0);
  const timeDifference = Date.now() - lastActivityDate.getTime();

  return timeDifference <= ACTIVE_WINDOW_IN_MS ? "active" : "non-active";
};

// Reminders go to non-active users on day 3, day 10 and day 30 after signup.
// The workflow ends after the last check-in.
const FOLLOW_UPS = [
  { step: "check-in-1", waitSeconds: 3 * DAY_IN_SECONDS },
  { step: "check-in-2", waitSeconds: 7 * DAY_IN_SECONDS },
  { step: "check-in-3", waitSeconds: 20 * DAY_IN_SECONDS },
];

export const { POST } = serve<InitialData>(async (context) => {
  const { email, name, token, productionUrl } = context.requestPayload;

  const verifyEmailData = {
    name,
    token,
    productionUrl,
  };

  // Welcome Email
  await context.run("new-signup", async () => {
    await sendEmail({
      email,
      subject: "Welcome to Igbanibo's Platform 🎉",
      message: getWelcomeEmailHTML(verifyEmailData),
    });
  });

  for (const { step, waitSeconds } of FOLLOW_UPS) {
    await context.sleep(`${step}-wait`, waitSeconds);

    const state = await context.run(`${step}-check-user-state`, async () => {
      return await getUserState(email);
    });

    // Stop for deleted users. Active users need no reminder.
    if (state === "deleted") return;
    if (state === "active") continue;

    await context.run(`${step}-send-email-non-active`, async () => {
      await sendEmail({
        email,
        subject: "Are you still there?",
        message: `Hey ${name}, we miss you!`,
      });
    });
  }
});
