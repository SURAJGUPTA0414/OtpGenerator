import React, { useState } from 'react'

const API_BASE = 'http://localhost:4000/api'

export default function Page1() {
  const [step, setStep] = useState('enterEmail') // enterEmail | verifyOtp | success
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const sendOtp = async () => {
    setError('')
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const j = await res.json()
      if (!res.ok || !j.success) {
        setError(j.message || 'Failed to send OTP')
      } else {
        setInfo('OTP sent. Check your email.')
        setStep('verifyOtp')
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const verifyOtp = async () => {
    setError('')
    if (!otp.trim()) {
      setError('Enter OTP')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
      })
      const j = await res.json()
      if (!res.ok || !j.success) {
        setError(j.message || 'OTP verification failed')
      } else {
        setStep('success')
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setOtp('')
    setInfo('')
    await sendOtp()
  }

  return (
    <div style={{ maxWidth: 520, margin: '24px auto', fontFamily: 'Segoe UI, Roboto, Arial' }}>
      {step === 'enterEmail' && (
        <div>
          <h2>Enter email address</h2>
          <input
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: '100%', padding: 8, marginTop: 8 }}
          />
          <div style={{ marginTop: 12 }}>
            <button onClick={sendOtp} disabled={loading}>
              {loading ? 'Sending...' : 'Send OTP'}
            </button>
          </div>
          {error && <div style={{ color: '#d9534f', marginTop: 8 }}>{error}</div>}
        </div>
      )}

      {step === 'verifyOtp' && (
        <div>
          <h2>Verify OTP</h2>
          <div>OTP was sent to: <strong>{email}</strong></div>
          <input
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            style={{ width: '100%', padding: 8, marginTop: 8 }}
          />
          <div style={{ marginTop: 12 }}>
            <button onClick={verifyOtp} disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
            <button onClick={resend} style={{ marginLeft: 8 }} disabled={loading}>
              Resend
            </button>
            <button onClick={() => setStep('enterEmail')} style={{ marginLeft: 8 }}>
              Change Email
            </button>
          </div>
          {info && <div style={{ color: '#2a9d8f', marginTop: 8 }}>{info}</div>}
          {error && <div style={{ color: '#d9534f', marginTop: 8 }}>{error}</div>}
        </div>
      )}

      {step === 'success' && (
        <div>
          <h2 style={{ color: '#2a9d8f' }}>Success</h2>
          <p>OTP verified for {email}. Proceed to next step.</p>
          <button onClick={() => { setEmail(''); setOtp(''); setStep('enterEmail'); setInfo('') }}>Start over</button>
        </div>
      )}
    </div>
  )
}
