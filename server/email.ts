import { configureEmailService } from "./routes";

let resendClient: any = null;

export async function initializeEmailService() {
  const apiKey = process.env.RESEND_API_KEY;
  
  if (!apiKey) {
    console.log("[Email] No RESEND_API_KEY found - email service running in dev mode");
    console.log("[Email] OTP codes will be logged to console instead of sent via email");
    return;
  }

  try {
    const { Resend } = await import("resend");
    resendClient = new Resend(apiKey);
    
    const sendEmailFn = async (to: string, subject: string, html: string): Promise<boolean> => {
      try {
        await resendClient.emails.send({
          from: "Shellff <noreply@shellff.com>",
          to: [to],
          subject,
          html,
        });
        console.log(`[Email] Sent to ${to}: ${subject}`);
        return true;
      } catch (error) {
        console.error("[Email] Failed to send:", error);
        return false;
      }
    };

    configureEmailService(sendEmailFn);
    console.log("[Email] Resend email service configured successfully");
  } catch (error) {
    console.error("[Email] Failed to initialize Resend:", error);
  }
}
