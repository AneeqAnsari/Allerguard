// supabase/functions/send-consultation-email/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

serve(async (req) => {
  try {
    const {
      to,
      patient_name,
      consultation_id,
      status,
      scheduled_date,
      consultation_type,
      diagnosis,
      doctor_notes
    } = await req.json()

    const emailContent = getEmailTemplate(
      patient_name,
      status,
      scheduled_date,
      consultation_type,
      diagnosis,
      doctor_notes
    )

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: 'Your Clinic <noreply@yourclinic.com>',
        to: [to],
        subject: `Consultation ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        html: emailContent
      })
    })

    const data = await res.json()

    return new Response(
      JSON.stringify(data),
      { headers: { "Content-Type": "application/json" } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
})

function getEmailTemplate(
  patientName: string,
  status: string,
  scheduledDate: string,
  consultationType: string,
  diagnosis?: string,
  doctorNotes?: string
): string {
  const formattedDate = new Date(scheduledDate).toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'short'
  })

  let content = `
    <h2>Hello ${patientName},</h2>
    <p>Your consultation has been <strong>${status}</strong>.</p>
    <p><strong>Date:</strong> ${formattedDate}</p>
    <p><strong>Type:</strong> ${consultationType}</p>
  `

  if (status === 'completed' && diagnosis) {
    content += `
      <h3>Diagnosis</h3>
      <p>${diagnosis}</p>
    `
    if (doctorNotes) {
      content += `
        <h3>Doctor's Notes</h3>
        <p>${doctorNotes}</p>
      `
    }
  }

  return content
}

