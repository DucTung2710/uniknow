export function readJetbotLabConfig(value?: string) {
  if (!value?.trim()) return { webhookUrl: '', reportingEnabled: false };
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com' ||
      !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname) ||
      url.username || url.password || url.port || url.search || url.hash) {
    throw new Error('JETBOT_REPORT_WEBHOOK_URL phải là URL triển khai Google Apps Script HTTPS đã được chủ hệ thống xác nhận.');
  }
  return { webhookUrl: url.href, reportingEnabled: true };
}

export function jetbotContentSecurityPolicy(reportingEnabled: boolean) {
  const connections = reportingEnabled ? 'https://script.google.com https://script.googleusercontent.com' : "'none'";
  return `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src ${connections}; base-uri 'none'; form-action 'none'; frame-ancestors 'self';`;
}
