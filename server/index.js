import express, { json } from 'express'
import cors from 'cors'
import nodemailer from 'nodemailer'
import process from 'process'



const app = express()
app.use(cors())
app.use(json())

const PORT = 4000
const OTP_TTL_MS = 5 * 60 * 1000 // 5 minutes
const otps = new Map() // key -> { otp, expiresAt }  (key will be email)

function genOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString() // 6 digits
}

let transporter
async function setupMailer() {
  // Safe helper to read env vars when `process` may not be defined (e.g. browser/build environments).
  const getEnv = (name) => {
    if (typeof process !== 'undefined' && process.env) return process.env[name]
    if (typeof globalThis !== 'undefined' && globalThis.__env && typeof globalThis.__env === 'object') return globalThis.__env[name]
    return undefined
  }

  const host = getEnv('SMTP_HOST')
  const user = getEnv('SMTP_USER')
  const pass = getEnv('SMTP_PASS')
  const portVal = getEnv('SMTP_PORT')

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port: Number(portVal || 587),
      secure: Number(portVal || 587) === 465,
      auth: { user, pass },
    })
    console.log('Using provided SMTP server for email')
  } else {
    // create Ethereal test account if no SMTP config provided
    const testAccount = await nodemailer.createTestAccount()
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    })
    console.log('No SMTP config found — using Ethereal test account (preview URLs will be logged).')
  }
}

async function sendOtpEmail(toEmail, otp) {
  const from = process.env.FROM_EMAIL || `"No Reply" <no-reply@example.com>`
  const msg = {
    from,
    to: toEmail,
    subject: 'Your OTP code',
    text: `Your OTP is ${otp}. It is valid for ${Math.round(OTP_TTL_MS / 60000)} minutes.`,
    html: `<p>Your OTP is <strong>${otp}</strong>. It is valid for ${Math.round(OTP_TTL_MS / 60000)} minutes.</p>`,
  }

  const info = await transporter.sendMail(msg)
  // If using ethereal, you can preview the message using the URL:
  const preview = nodemailer.getTestMessageUrl(info)
  if (preview) console.log(`Preview email: ${preview}`)
  return info
}

app.post('/api/send-otp', async (req, res) => {
  const { email } = req.body
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Valid email is required' })
  }

  const otp = genOtp()
  const expiresAt = Date.now() + OTP_TTL_MS
  otps.set(email, { otp, expiresAt })

  try {
    await sendOtpEmail(email, otp)
    console.log(`Sent OTP to ${email}: ${otp}`)
    return res.json({ success: true, message: 'OTP sent to email' })
  } catch (err) {
    console.error('Email send error', err)
    return res.status(500).json({ success: false, message: 'Failed to send email' })
  }
})

app.post('/api/verify-otp', (req, res) => {
  const { email, otp } = req.body
  if (!email || !otp) return res.status(400).json({ success: false, message: 'Email and otp required' })

  const record = otps.get(email)
  if (!record) return res.status(400).json({ success: false, message: 'No OTP requested for this email' })

  if (Date.now() > record.expiresAt) {
    otps.delete(email)
    return res.status(400).json({ success: false, message: 'OTP expired' })
  }

  if (record.otp !== String(otp)) {
    return res.status(400).json({ success: false, message: 'Invalid OTP' })
  }

  otps.delete(email) // consume OTP
  return res.json({ success: true, message: 'OTP verified' })
})

// Replaced top-level await with an async starter to avoid top-level await issues
async function start() {
  try {
    await setupMailer()
    app.listen(PORT, () => {
      console.log(`OTP server running on http://localhost:${PORT}`)
    })
  } catch (err) {
    console.error('Failed to start server', err)
    process.exit(1)
  }
}

start()