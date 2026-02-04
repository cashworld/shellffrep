import { Resend } from 'resend';
import { configureEmailService } from "./routes";

// Resend integration using Replit Connectors
// Reference: connection:conn_resend_01KGM4BHREJ3V80WZW5X70QGNV

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken || !hostname) {
    return null;
  }

  try {
    connectionSettings = await fetch(
      'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
      {
        headers: {
          'Accept': 'application/json',
          'X_REPLIT_TOKEN': xReplitToken
        }
      }
    ).then(res => res.json()).then(data => data.items?.[0]);

    if (!connectionSettings || !connectionSettings.settings?.api_key) {
      return null;
    }
    return {
      apiKey: connectionSettings.settings.api_key, 
      fromEmail: connectionSettings.settings.from_email || 'noreply@shellff.com'
    };
  } catch (error) {
    console.error('[Email] Failed to get Resend credentials:', error);
    return null;
  }
}

// Get fresh Resend client (tokens can expire)
async function getResendClient() {
  const credentials = await getCredentials();
  if (!credentials) return null;
  
  return {
    client: new Resend(credentials.apiKey),
    fromEmail: credentials.fromEmail
  };
}

export async function initializeEmailService() {
  // Test if we can get credentials
  const credentials = await getCredentials();
  
  if (!credentials) {
    console.log("[Email] Resend connector not configured - email service running in dev mode");
    console.log("[Email] OTP codes will be logged to console instead of sent via email");
    return;
  }

  const sendEmailFn = async (to: string, subject: string, html: string): Promise<boolean> => {
    try {
      const resend = await getResendClient();
      if (!resend) {
        console.log(`[Email] No Resend client available, logging email instead`);
        console.log(`[Email] To: ${to}, Subject: ${subject}`);
        return false;
      }
      
      await resend.client.emails.send({
        from: `Shellff <${resend.fromEmail}>`,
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
  console.log(`[Email] Resend email service configured (from: ${credentials.fromEmail})`);
}
