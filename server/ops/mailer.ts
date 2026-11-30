import crypto from 'crypto';
import net from 'net';
import tls from 'tls';

export interface SendSystemEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendSystemEmailResult {
  sent: boolean;
  mode: 'smtp' | 'fallback_log';
  error?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_APP_PASSWORD?.trim());
}

function sanitizeHeaderValue(raw: string): string {
  return String(raw || '').replace(/[\r\n]+/g, ' ').trim();
}

function extractEnvelopeAddress(raw: string): string {
  const clean = sanitizeHeaderValue(raw);
  const angleMatch = clean.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  if (angleMatch?.[1]) {
    return angleMatch[1].trim();
  }
  return clean.replace(/[<>]/g, '').trim();
}

function encodeMimeHeaderUtf8(value: string): string {
  const clean = sanitizeHeaderValue(value);
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  return `=?UTF-8?B?${Buffer.from(clean, 'utf-8').toString('base64')}?=`;
}

function wrapBase64Lines(content: string): string {
  const b64 = Buffer.from(content, 'utf-8').toString('base64');
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join('\r\n');
}

function dotStuffSmtpBody(rawMessage: string): string {
  return rawMessage
    .replace(/\r?\n/g, '\r\n')
    .split('\r\n')
    .map((line) => (line.startsWith('.') ? `.${line}` : line))
    .join('\r\n');
}

function buildMimeMessage(params: {
  fromHeader: string;
  toHeader: string;
  subject: string;
  text: string;
  html?: string;
  domain: string;
}): string {
  const messageId = `<${Date.now()}.${crypto.randomBytes(6).toString('hex')}@${params.domain}>`;
  const dateHeader = new Date().toUTCString();
  const encodedSubject = encodeMimeHeaderUtf8(params.subject);

  const headers = [
    `From: ${sanitizeHeaderValue(params.fromHeader)}`,
    `To: ${sanitizeHeaderValue(params.toHeader)}`,
    `Subject: ${encodedSubject}`,
    `Date: ${dateHeader}`,
    `Message-ID: ${messageId}`,
    'MIME-Version: 1.0',
  ];

  if (params.html && params.html.trim()) {
    const boundary = `uniknow_alt_${crypto.randomBytes(8).toString('hex')}`;
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    const parts = [
      ...headers,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64Lines(params.text),
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64Lines(params.html),
      `--${boundary}--`,
      '',
    ];
    return parts.join('\r\n');
  }

  headers.push('Content-Type: text/plain; charset=UTF-8');
  headers.push('Content-Transfer-Encoding: base64');
  return [...headers, '', wrapBase64Lines(params.text), ''].join('\r\n');
}

interface SmtpResponse {
  code: number;
  message: string;
}

class SmtpLineReader {
  private buffer = '';
  private currentLines: string[] = [];
  private pendingResolve: ((res: SmtpResponse) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;
  private queuedResponses: SmtpResponse[] = [];
  private terminalError: Error | null = null;

  constructor(private readonly socket: net.Socket | tls.TLSSocket) {
    socket.setEncoding('utf-8');
    socket.on('data', (chunk: string) => this.onData(chunk));
    socket.on('error', (err: Error) => this.onError(err));
    socket.on('close', () => this.onError(new Error('SMTP connection closed unexpectedly.')));
    socket.on('timeout', () => this.onError(new Error('SMTP connection timed out.')));
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let idx: number;
    while ((idx = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, idx).replace(/\r$/, '');
      this.buffer = this.buffer.slice(idx + 1);
      if (!line) continue;
      this.currentLines.push(line);
      const match = line.match(/^(\d{3})([ -])(.*)$/);
      if (match && match[2] === ' ') {
        const res: SmtpResponse = {
          code: Number(match[1]),
          message: this.currentLines.join('\n'),
        };
        this.currentLines = [];
        if (this.pendingResolve) {
          const resolve = this.pendingResolve;
          this.pendingResolve = null;
          this.pendingReject = null;
          resolve(res);
        } else {
          this.queuedResponses.push(res);
        }
      }
    }
  }

  private onError(err: Error): void {
    if (!this.terminalError) {
      this.terminalError = err;
    }
    if (this.pendingReject) {
      const reject = this.pendingReject;
      this.pendingResolve = null;
      this.pendingReject = null;
      reject(err);
    }
  }

  public nextResponse(): Promise<SmtpResponse> {
    if (this.queuedResponses.length > 0) {
      return Promise.resolve(this.queuedResponses.shift()!);
    }
    if (this.terminalError) {
      return Promise.reject(this.terminalError);
    }
    return new Promise<SmtpResponse>((resolve, reject) => {
      this.pendingResolve = resolve;
      this.pendingReject = reject;
    });
  }

  public sendCommand(cmd: string): Promise<SmtpResponse> {
    const next = this.nextResponse();
    this.socket.write(`${cmd}\r\n`);
    return next;
  }
}

export async function sendSystemEmail(
  input: SendSystemEmailInput
): Promise<SendSystemEmailResult> {
  const toEnvelope = extractEnvelopeAddress(input.to);
  if (!toEnvelope || !toEnvelope.includes('@')) {
    return {
      sent: false,
      mode: isSmtpConfigured() ? 'smtp' : 'fallback_log',
      error: 'Địa chỉ email người nhận không hợp lệ.',
    };
  }

  if (!isSmtpConfigured()) {
    console.info(
      `[Mailer:fallback_log] to=${toEnvelope} subject="${sanitizeHeaderValue(input.subject)}"`
    );
    return { sent: false, mode: 'fallback_log' };
  }

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_APP_PASSWORD!.trim();
  const fromHeader = process.env.SMTP_FROM?.trim() || user;
  const fromEnvelope = extractEnvelopeAddress(fromHeader) || extractEnvelopeAddress(user);
  const usePlainSocket = process.env.SMTP_TLS === 'false';
  const rejectUnauthorized = process.env.SMTP_REJECT_UNAUTHORIZED !== 'false';

  let socket: net.Socket | tls.TLSSocket | null = null;
  try {
    socket = await new Promise<net.Socket | tls.TLSSocket>((resolve, reject) => {
      const onConnectError = (err: Error) => reject(err);
      const sock = usePlainSocket
        ? net.connect({ host, port }, () => {
            sock.off('error', onConnectError);
            resolve(sock);
          })
        : tls.connect(
            {
              host,
              port,
              servername: host,
              rejectUnauthorized,
            },
            () => {
              sock.off('error', onConnectError);
              resolve(sock);
            }
          );
      sock.setTimeout(15_000);
      sock.once('error', onConnectError);
    });

    const reader = new SmtpLineReader(socket);

    const greeting = await reader.nextResponse();
    if (greeting.code !== 220) {
      throw new Error(`SMTP greeting failed (${greeting.code}): ${greeting.message}`);
    }

    const ehloDomain = fromEnvelope.split('@')[1] || 'uniknow.local';
    const ehlo = await reader.sendCommand(`EHLO ${ehloDomain}`);
    if (ehlo.code !== 250) {
      throw new Error(`SMTP EHLO failed (${ehlo.code}): ${ehlo.message}`);
    }

    // Try AUTH PLAIN first, fall back to AUTH LOGIN if server requires two-step prompt
    const plainToken = Buffer.from(`\0${user}\0${pass}`, 'utf-8').toString('base64');
    const authPlain = await reader.sendCommand(`AUTH PLAIN ${plainToken}`);
    if (authPlain.code !== 235) {
      const authLoginStart = await reader.sendCommand('AUTH LOGIN');
      if (authLoginStart.code !== 334) {
        throw new Error(`SMTP AUTH rejected (${authPlain.code}): ${authPlain.message}`);
      }
      const userStep = await reader.sendCommand(Buffer.from(user, 'utf-8').toString('base64'));
      if (userStep.code !== 334) {
        throw new Error(`SMTP AUTH username rejected (${userStep.code}): ${userStep.message}`);
      }
      const passStep = await reader.sendCommand(Buffer.from(pass, 'utf-8').toString('base64'));
      if (passStep.code !== 235) {
        throw new Error(`SMTP AUTH password rejected (${passStep.code}): ${passStep.message}`);
      }
    }

    const mailFrom = await reader.sendCommand(`MAIL FROM:<${fromEnvelope}>`);
    if (mailFrom.code !== 250) {
      throw new Error(`SMTP MAIL FROM failed (${mailFrom.code}): ${mailFrom.message}`);
    }

    const rcptTo = await reader.sendCommand(`RCPT TO:<${toEnvelope}>`);
    if (rcptTo.code !== 250 && rcptTo.code !== 251) {
      throw new Error(`SMTP RCPT TO failed (${rcptTo.code}): ${rcptTo.message}`);
    }

    const dataStart = await reader.sendCommand('DATA');
    if (dataStart.code !== 354) {
      throw new Error(`SMTP DATA failed (${dataStart.code}): ${dataStart.message}`);
    }

    const mime = buildMimeMessage({
      fromHeader,
      toHeader: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      domain: ehloDomain,
    });
    const payload = `${dotStuffSmtpBody(mime)}\r\n.`;
    const dataDone = await reader.sendCommand(payload);
    if (dataDone.code !== 250) {
      throw new Error(`SMTP message rejected (${dataDone.code}): ${dataDone.message}`);
    }

    void reader.sendCommand('QUIT').catch(() => {});
    socket.end();
    return { sent: true, mode: 'smtp' };
  } catch (err) {
    if (socket && !socket.destroyed) {
      socket.destroy();
    }
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[Mailer:smtp] Failed sending email to ${toEnvelope}: ${message}`);
    return { sent: false, mode: 'smtp', error: message };
  }
}
