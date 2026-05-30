// ═══════════════════════════════════
// Customer — OTP Login Screen
// ═══════════════════════════════════
import React, { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView
} from 'react-native'
import { sendOTP, verifyOTP, getCustomerProfile } from '../../services/authService'

import BackgroundWrapper from '../../components/BackgroundWrapper'

export default function CustomerLoginScreen({ navigation, route }) {
  const role = route?.params?.role || 'customer'
  const isCustomer = role === 'customer'

  const [phone,   setPhone]   = useState('')
  const [email,   setEmail]   = useState('')
  const [otp,     setOtp]     = useState('')
  const [step,    setStep]    = useState('input') // 'input' | 'otp'
  const [loading, setLoading] = useState(false)

  const [password, setPassword] = useState('')

  // Step 1 — Send OTP (Customer)
  async function handleSendOTP() {
    const p = phone.trim()
    const e = email.trim()
    if (p.length !== 10) {
      alert('Enter a valid 10-digit mobile number')
      return
    }
    if (!e.includes('@')) {
      alert('Enter a valid email address')
      return
    }
    setLoading(true)
    try {
      await sendOTP(e)
      setStep('otp')
      alert(`OTP sent to ${e}`)
    } catch (err) {
      alert('Error: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  // Step 2 — Verify OTP (Customer)
  async function handleVerifyOTP() {
    const o = otp.trim()
    const e = email.trim()
    if (o.length !== 6) {
      alert('Enter a 6-digit OTP')
      return
    }
    setLoading(true)
    try {
      const session = await verifyOTP(e, o)
      const profile = await getCustomerProfile(session.user.id)

      if (profile?.is_verified) {
        navigation.replace('CustomerHome', { customer: profile })
      } else {
        navigation.replace('CustomerVerify', { customer: profile })
      }
    } catch (err) {
      alert('Invalid OTP: Please enter a valid OTP')
    } finally {
      setLoading(false)
    }
  }

  // Admin Login
  async function handleAdminLogin() {
    const e = email.trim()
    const pass = password.trim()
    if (!e || !pass) {
      alert('Enter email and password')
      return
    }
    setLoading(true)
    try {
      // Import loginWithPassword dynamically or update imports (handled in imports)
      const { loginWithPassword } = require('../../services/authService')
      await loginWithPassword(e, pass)
      // AppNavigator will automatically detect session and route to AdminDashboard
    } catch (err) {
      alert(err.message || 'Invalid Admin Credentials')
    } finally {
      setLoading(false)
    }
  }

  // Step 3 — Resend OTP
  async function handleResendOTP() {
    const e = email.trim()
    setLoading(true)
    try {
      await sendOTP(e)
      alert(`A new OTP has been sent to ${e}`)
    } catch (err) {
      alert('Error: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  // RENDER ADMIN
  if (!isCustomer) {
    return (
      <BackgroundWrapper>
        <KeyboardAvoidingView style={styles.container} behavior="padding">
          <Text style={styles.title}>Admin Portal</Text>
          <Text style={styles.subtitle}>Enter Admin Credentials to Login</Text>
          
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Admin Email"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>
          <TouchableOpacity
            style={styles.btn}
            onPress={handleAdminLogin}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Secure Login</Text>
            }
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </BackgroundWrapper>
    )
  }

  // RENDER CUSTOMER
  return (
    <BackgroundWrapper>
      <KeyboardAvoidingView style={styles.container} behavior="padding">
      <Text style={styles.title}>Rider Login</Text>
      <Text style={styles.subtitle}>Enter Phone and Email to Login</Text>

      {step === 'input' ? (
        <>
          <View style={styles.inputRow}>
            <Text style={styles.prefix}>+91</Text>
            <TextInput
              style={styles.input}
              placeholder="Mobile Number"
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
            />
          </View>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Email address"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>
          <TouchableOpacity
            style={styles.btn}
            onPress={handleSendOTP}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Send OTP</Text>
            }
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={styles.info}>OTP sent to {email}</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="6 digit OTP"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />
          <TouchableOpacity
            style={styles.btn}
            onPress={handleVerifyOTP}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Verify</Text>
            }
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10 }}>
            <TouchableOpacity onPress={() => setStep('input')}>
              <Text style={styles.link}>Change details?</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleResendOTP} disabled={loading}>
              <Text style={styles.link}>Resend OTP</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
    </BackgroundWrapper>
  )
}

const styles = StyleSheet.create({
  container:  { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'transparent' },
  title:      { fontSize: 32, fontWeight: '700', textAlign: 'center', color: '#1a1a2e', marginBottom: 8 },
  subtitle:   { fontSize: 16, textAlign: 'center', color: '#666', marginBottom: 40 },
  inputRow:   { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#ddd', borderRadius: 12, marginBottom: 16, paddingHorizontal: 12 },
  prefix:     { fontSize: 16, color: '#333', marginRight: 8 },
  input:      { flex: 1, height: 52, fontSize: 18, letterSpacing: 2 },
  otpInput:   { borderWidth: 1, borderColor: '#ddd', borderRadius: 12, height: 64, fontSize: 28, textAlign: 'center', letterSpacing: 8, marginBottom: 16 },
  btn:        { backgroundColor: '#6C63FF', borderRadius: 12, height: 52, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: '600' },
  info:       { textAlign: 'center', color: '#666', marginBottom: 20 },
  link:       { textAlign: 'center', color: '#6C63FF', marginTop: 8 },
})
