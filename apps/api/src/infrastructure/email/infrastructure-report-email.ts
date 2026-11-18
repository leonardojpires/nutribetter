import { Resend } from 'resend';
import type { SendReport } from '../../application/application-lead-submission.js';

// Escape report text before inserting it into the email markup.
function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function formatReport(value: string) {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  const blocks: string[] = [];
  let pending: string[] = [];
  let isList = false;

  // Write the pending block before switching between a paragraph and a list.
  function flush() {
    if (!pending.length) return;

    if (isList) {
      const items = pending.map((item) => `<li style="padding-left:4px;margin:0 0 8px">${item}</li>`);
      blocks.push(`<ul style="margin:0 0 20px;padding-left:24px;line-height:1.7">${items.join('')}</ul>`);
    } else {
      blocks.push(`<p style="margin:0 0 16px;line-height:1.65">${pending.join('<br>')}</p>`);
    }

    pending = [];
  }

  // Group consecutive lines as paragraphs or list items.
  for (const line of lines) {
    if (!line.trim()) {
      flush();
      continue;
    }

    const bullet = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
    const nextIsList = bullet !== null;
    if (nextIsList !== isList) flush();

    isList = nextIsList;
    pending.push(escapeHtml(bullet?.[1] ?? line));
  }

  flush();
  return blocks.join('');
}

export function createReportEmail(source: NodeJS.ProcessEnv = process.env): SendReport {
  const key = source.RESEND_API_KEY?.trim();
  const from = source.RESEND_FROM_EMAIL?.trim();
  const client = key && from ? new Resend(key) : null;
  if (!client) {
    console.warn('[resend] Report email unavailable. Missing configuration.', {
      apiKeyConfigured: Boolean(key),
      senderConfigured: Boolean(from),
    });
  }

  return async ({ email, preview, details, token }) => {
    if (!client || !from) return false;
    const report = formatReport(details);
    // Send both plain text and HTML using the draft token for deduplication.
    const { data, error } = await client.emails.send({
      from,
      to: email,
      subject: 'O teu relatório Nutribetter',
      text: `Nutribetter\n\nVisão geral\n${preview}\n\nRelatório completo\n${details}\n\nEste relatório é educativo e não substitui uma consulta com um nutricionista.`,
      html: `<html lang="pt-PT"><body style="margin:0;background:#f7f5ef;color:#26352f;font:16px Arial,sans-serif">
        <div style="max-width:600px;margin:0 auto;padding:24px">
          <div style="background:#315c48;color:#fff;padding:20px 24px"><strong>Nutribetter</strong>
            <h1 style="margin:8px 0 0;font-size:26px">O teu relatório de hábitos</h1></div>
          <div style="background:#fff;padding:24px">
            <div style="background:#e4ebdc;padding:16px;margin-bottom:24px">
              <h2 style="font-size:19px;margin:0 0 8px">Visão geral</h2>
              <p style="margin:0;line-height:1.65">${escapeHtml(preview)}</p>
            </div>
            <h2 style="font-size:21px;margin:0 0 12px">Relatório completo</h2>
            ${report}
            <div style="margin:28px 0;padding:20px;background:#f1efe6;border-radius:8px">
              <h2 style="font-size:20px;margin:0 0 8px">Queres dar o próximo passo?</h2>
              <p style="margin:0 0 16px;line-height:1.65">Se te fizer sentido conversar sobre os teus objetivos, escolhe um horário para uma primeira consulta, sem compromisso.</p>
              <a href="${escapeHtml(source.WEB_ORIGIN?.trim() || 'http://localhost:5173')}/agendar" style="display:inline-block;padding:12px 18px;background:#315c48;color:#fff;text-decoration:none;border-radius:5px;font-weight:bold">Ver horários disponíveis</a>
            </div>
            <p style="border-top:1px solid #d4ded2;padding-top:16px;font-size:14px">Este relatório é educativo e não substitui uma consulta com um nutricionista.</p>
          </div>
        </div></body></html>`,
    }, { idempotencyKey: `questionnaire-report/${token}` });
    // Record delivery rejection without changing the saved report.
    if (error || !data?.id) {
      const message = error?.message ?? '';
      const reason = /testing emails|own email address/i.test(message) ? 'test_recipient_restriction'
        : /domain.*(?:not verified|unverified)|verify.*domain/i.test(message) ? 'sender_domain_not_verified'
        : undefined;
      console.error('[resend] Report email rejected or unconfirmed.', {
        code: error?.name ?? 'missing_email_id',
        status: error?.statusCode,
        reason,
        message: message.slice(0, 300),
      });
      return false;
    }
    console.info('[resend] Report email accepted.', { emailId: data.id });
    return true;
  };
}
