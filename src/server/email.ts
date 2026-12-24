import nodemailer from "nodemailer";
import { env } from "./env";

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

/** In development, links are printed to the terminal instead. */
export const canSendEmail = transport !== null || process.env.NODE_ENV !== "production";

export async function sendEmail(to: string, subject: string, message: string, url: string) {
  if (transport) {
    await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text: `${message}\n\n${url}\n` });
  } else if (process.env.NODE_ENV === "production") {
    // Never log the link here: anyone with log access could use it.
    console.error(`Email "${subject}" was not sent because SMTP_URL is not set.`);
  } else {
    console.info(`[email] ${subject}: ${url}`);
  }
}
