import { Resend } from 'resend';
import type { SendAppointmentConfirmation } from '../../application/application-admin.js';

// Display the appointment in Lisbon time regardless of the server timezone.
const appointmentDate = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'Europe/Lisbon',
});

export function createAppointmentEmail(source: NodeJS.ProcessEnv = process.env): SendAppointmentConfirmation {
  const key = source.RESEND_API_KEY?.trim();
  const from = source.RESEND_FROM_EMAIL?.trim();
  const client = key && from ? new Resend(key) : null;

  return async ({ email, nutritionist, scheduledAt }) => {
    if (!client || !from) {
      console.warn('[resend] Missing configuration for appointment confirmation.');
      return;
    }

    // Prepare plain text and HTML content from the same appointment details.
    const date = appointmentDate.format(scheduledAt);
    const safeName = nutritionist.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const { data, error } = await client.emails.send({
      from,
      to: email,
      subject: 'A tua consulta Nutribetter está confirmada',
      text: [
        'A tua consulta de nutrição está confirmada.',
        '',
        `Nutricionista: ${nutritionist}`,
        `Data e hora: ${date} (hora de Lisboa)`,
        '',
        'Nutribetter',
      ].join('\n'),
      html: `<html lang="pt-PT"><body style="margin:0;background:#f7f5ef;color:#26352f;font:16px Arial,sans-serif">
        <div style="max-width:600px;margin:0 auto;padding:24px">
          <div style="background:#315c48;color:#fff;padding:20px 24px">
            <strong>Nutribetter</strong>
            <h1 style="margin:8px 0 0;font-size:26px">Consulta confirmada</h1>
          </div>
          <div style="background:#fff;padding:24px">
            <div style="background:#e4ebdc;padding:16px;line-height:1.65">
              <h2 style="font-size:19px;margin:0 0 12px">Detalhes da consulta</h2>
              <p style="margin:0 0 12px"><strong>Data e hora</strong><br>${date} (hora de Lisboa)</p>
              <p style="margin:0"><strong>Nutricionista</strong><br>${safeName}</p>
            </div>
          </div>
        </div>
      </body></html>`,
    });
    if (error || !data?.id) {
      console.error('[resend] Appointment confirmation was not accepted.', {
        code: error?.name ?? 'missing_email_id',
        status: error?.statusCode,
      });
    }
  };
}
