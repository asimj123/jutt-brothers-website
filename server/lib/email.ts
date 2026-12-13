import { Resend } from 'resend';

export class EmailConfigError extends Error {
  missingConfig: string[];
  statusCode: number;
  constructor(message: string, missingConfig: string[]) {
    super(message);
    this.name = 'EmailConfigError';
    this.missingConfig = missingConfig;
    this.statusCode = 503;
  }
}

function cleanEnv(val: string | undefined): string {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

export interface ParsedResendConfig {
  configured: boolean;
  provider: 'resend' | 'none';
  missingConfig: string[];
  resendApiKey: string;
  fromAddress: string;
  warnings: string[];
}

export function resolveResendConfig(): ParsedResendConfig {
  const resendApiKey = cleanEnv(process.env.RESEND_API_KEY || process.env.RESEND_KEY);
  const configured = Boolean(resendApiKey);
  const warnings: string[] = [];

  if (configured && !resendApiKey.startsWith('re_')) {
    warnings.push('RESEND_API_KEY does not start with expected "re_" prefix.');
  }

  const resendFrom = cleanEnv(process.env.RESEND_FROM);
  const fallbackFrom = cleanEnv(process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.MAIL_FROM);
  const candidateFrom = resendFrom || fallbackFrom;

  let fromAddress = 'Ember & Crust Security <onboarding@resend.dev>';
  if (candidateFrom) {
    if (/emberandcrust\.com/i.test(candidateFrom) && !resendFrom) {
      warnings.push(
        'SMTP_FROM uses unverified placeholder domain emberandcrust.com; using onboarding@resend.dev for Resend delivery.'
      );
    } else {
      fromAddress = candidateFrom;
    }
  }

  return {
    configured,
    provider: configured ? 'resend' : 'none',
    missingConfig: configured ? [] : ['RESEND_API_KEY'],
    resendApiKey,
    fromAddress,
    warnings,
  };
}

let cachedKey = '';
let cachedClient: Resend | null = null;

export function getResendClient(explicitKey?: string): Resend {
  const apiKey = explicitKey ?? resolveResendConfig().resendApiKey;
  if (!apiKey) {
    throw new EmailConfigError(
      'Transactional email delivery is not configured. Set RESEND_API_KEY in server environment variables.',
      ['RESEND_API_KEY']
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new Resend(apiKey);
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function getEmailProviderStatus() {
  const cfg = resolveResendConfig();
  return {
    configured: cfg.configured,
    provider: cfg.provider,
    missingConfig: cfg.missingConfig,
  };
}

export function getParsedEmailConfigDiagnostics() {
  const cfg = resolveResendConfig();
  return {
    configured: cfg.configured,
    provider: cfg.provider,
    missingConfig: cfg.missingConfig,
    resend: {
      keyPresent: Boolean(cfg.resendApiKey),
      keyLength: cfg.resendApiKey.length,
      keyPrefix: cfg.resendApiKey ? `${cfg.resendApiKey.slice(0, 3)}***` : '',
    },
    fromAddress: cfg.fromAddress,
    warnings: cfg.warnings,
  };
}

export interface SendEmailParams {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  from?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<{ provider: 'resend'; messageId?: string }> {
  const cfg = resolveResendConfig();
  if (!cfg.configured) {
    throw new EmailConfigError(
      'Real OTP email delivery is not configured yet. Configure RESEND_API_KEY in server environment variables.',
      cfg.missingConfig
    );
  }

  const resend = getResendClient(cfg.resendApiKey);
  const recipients = Array.isArray(params.to) ? params.to : [params.to];
  const from = cleanEnv(params.from) || cfg.fromAddress;

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: recipients,
      subject: params.subject,
      text: params.text || '',
      ...(params.html ? { html: params.html } : {}),
    });

    if (error) {
      const err: any = new Error(error.message || 'Email delivery failed via Resend.');
      err.statusCode = 502;
      err.provider = 'resend';
      err.errorCode = error.name;
      err.providerStatus = (error as any).statusCode;
      throw err;
    }

    return { provider: 'resend', messageId: data?.id };
  } catch (err: any) {
    if (err instanceof EmailConfigError || err?.statusCode) {
      throw err;
    }
    const wrapped: any = new Error(err?.message || 'Unable to reach Resend email service.');
    wrapped.statusCode = 502;
    wrapped.provider = 'resend';
    throw wrapped;
  }
}

export async function sendOwnerOtpEmail(params: {
  to: string;
  otp: string;
  expiresMinutes: number;
  ipAddress?: string;
}): Promise<{ provider: string; messageId?: string }> {
  const subject = 'Ember & Crust Owner Verification Code (OTP)';
  const textBody = [
    'Ember & Crust Private Owner Access Verification',
    '',
    `Your one-time verification code is: ${params.otp}`,
    '',
    `This single-use code expires in ${params.expiresMinutes} minutes.`,
    params.ipAddress ? `Requested from IP: ${params.ipAddress}` : '',
    '',
    'If you did not request this login, ignore this email and review your security settings.',
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;color:#1c1917">
      <div style="font-size:18px;font-weight:800;color:#ea580c;margin-bottom:6px">Ember &amp; Crust</div>
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800">Owner Admin Verification Code</h2>
      <p style="font-size:14px;color:#57534e;line-height:1.6;margin:0 0 20px">
        Enter this single-use verification code to proceed to the private owner password verification step.
      </p>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:18px;text-align:center;margin-bottom:20px">
        <div style="font-size:32px;font-weight:800;letter-spacing:8px;font-family:ui-monospace,monospace;color:#c2410c">${params.otp}</div>
      </div>
      <p style="font-size:12px;color:#78716c;margin:0">
        Expires in ${params.expiresMinutes} minutes · Single-use only${params.ipAddress ? ` · Request IP: ${params.ipAddress}` : ''}
      </p>
    </div>
  `;

  return sendEmail({
    to: params.to,
    subject,
    text: textBody,
    html: htmlBody,
  });
}
