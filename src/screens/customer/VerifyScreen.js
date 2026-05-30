// ═══════════════════════════════════
// Customer — Aadhaar + License Verify
// First time only this screen will appear
// ═══════════════════════════════════
import React, { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, Image,
  StyleSheet, Alert, ActivityIndicator, ScrollView
} from 'react-native'
import { launchImageLibrary } from 'react-native-image-picker'
import { submitKYCForApproval, logout, getCustomerProfile } from '../../services/authService'
import { Platform } from 'react-native'

export default function CustomerVerifyScreen({ navigation, route }) {
  const customer = route.params?.customer || { name: 'Rider' }

  const [aadhaarPhoto, setAadhaarPhoto]   = useState(null)
  const [licensePhoto, setLicensePhoto]   = useState(null)
  const [loading,      setLoading]        = useState(true)
  const [step,         setStep]           = useState('aadhaar') // aadhaar | license | done
  const [isPending,    setIsPending]      = useState(false)
  const [errorMsg,     setErrorMsg]       = useState('')

  useEffect(() => {
    async function checkStatus() {
      try {
        const user = await getCurrentUser()
        if (!user) return // Should not happen, but safe check
        
        const profile = await getCustomerProfile(user.id)
        
        if (profile?.aadhaar_url && profile?.aadhaar_url.length > 10 && !profile?.is_verified) {
          setIsPending(true)
        }
      } catch (e) {
        console.log('Error fetching status:', e.message)
      } finally {
        setLoading(false)
      }
    }
    checkStatus()
  }, [])

  // Photo upload — from gallery/computer
  async function pickPhoto(type) {
    setErrorMsg('')
    if (Platform.OS === 'web') {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.onchange = (e) => {
        const file = e.target.files[0]
        if (!file) return
        
        const reader = new FileReader()
        reader.onload = (event) => {
          // Compress image for Web to prevent "Payload Too Large" from Supabase
          const img = new window.Image()
          img.onload = () => {
            const canvas = document.createElement('canvas')
            const MAX_WIDTH = 800
            let scaleSize = 1
            if (img.width > MAX_WIDTH) {
              scaleSize = MAX_WIDTH / img.width
            }
            canvas.width = img.width * scaleSize
            canvas.height = img.height * scaleSize
            
            const ctx = canvas.getContext('2d')
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.5).split(',')[1]
            const asset = { uri: reader.result, base64: compressedBase64 }
            
            if (type === 'aadhaar') {
              setAadhaarPhoto(asset)
              setStep('license')
            } else {
              setLicensePhoto(asset)
              setStep('done')
            }
          }
          img.src = event.target.result
        }
        reader.readAsDataURL(file)
      }
      input.click()
      return
    }

    launchImageLibrary(
      { mediaType: 'photo', quality: 0.2, includeBase64: true },
      (response) => {
        if (response.didCancel || response.errorCode) return
        const asset = response.assets?.[0]
        if (type === 'aadhaar') {
          setAadhaarPhoto(asset)
          setStep('license')
        } else {
          setLicensePhoto(asset)
          setStep('done')
        }
      }
    )
  }

  // Convert photo to base64
  async function toBase64(uri) {
    const res    = await fetch(uri)
    const buffer = await res.arrayBuffer()
    const bytes  = new Uint8Array(buffer)
    let binary   = ''
    bytes.forEach(b => binary += String.fromCharCode(b))
    return btoa(binary)
  }

  // Verify submit
  async function handleVerify() {
    setErrorMsg('')
    if (!aadhaarPhoto || !licensePhoto) {
      setErrorMsg('Please capture both photos')
      Alert.alert('Error', 'Please capture both photos')
      return
    }
    setLoading(true)
    try {
      const aadhaarB64 = aadhaarPhoto.base64 || await toBase64(aadhaarPhoto.uri)
      const licenseB64 = licensePhoto.base64 || await toBase64(licensePhoto.uri)

      const result = await submitKYCForApproval(aadhaarB64, licenseB64)

      if (result.success) {
        setIsPending(true)
        Alert.alert(
          'Documents Submitted!',
          'Your documents have been sent to the Admin for approval.',
          [{ text: 'OK' }]
        )
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unknown error occurred')
      Alert.alert('Error', err.message || 'Unknown error occurred')
    } finally {
      setLoading(false)
    }
  }

  if (loading) return (
    <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
      <ActivityIndicator size="large" color="#6C63FF" />
    </View>
  )

  if (isPending) return (
    <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
      <Text style={{ fontSize: 60, marginBottom: 20 }}>⏳</Text>
      <Text style={[styles.title, { textAlign: 'center' }]}>Pending Approval</Text>
      <Text style={[styles.subtitle, { textAlign: 'center', marginTop: 10 }]}>
        Your Aadhaar and Driving License have been submitted.
        An Admin is currently reviewing your documents.
      </Text>
      <TouchableOpacity 
        style={[styles.submitBtn, { width: '100%', marginTop: 30 }]} 
        onPress={() => navigation.replace('Welcome')}
      >
        <Text style={styles.submitText}>Check Later</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={styles.title}>Document Verify</Text>
        <TouchableOpacity onPress={async () => { await logout() }}>
          <Text style={{ color: '#e74c3c', fontSize: 16, fontWeight: '600' }}>Logout</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.subtitle}>
        Capture a clear photo of your Aadhaar card and Driving License
      </Text>

      {/* Aadhaar Section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Aadhaar Card</Text>
        {aadhaarPhoto ? (
          <>
            <Image source={{ uri: aadhaarPhoto.uri }} style={styles.preview} />
            <TouchableOpacity style={styles.retake} onPress={() => { setAadhaarPhoto(null); setStep('aadhaar') }}>
              <Text style={styles.retakeText}>Retake Photo</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={styles.photoBtn} onPress={() => pickPhoto('aadhaar')}>
            <Text style={styles.photoBtnText}>Upload Photo</Text>
            <Text style={styles.photoBtnSub}>Select Aadhaar card image</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* License Section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Driving License</Text>
        {licensePhoto ? (
          <>
            <Image source={{ uri: licensePhoto.uri }} style={styles.preview} />
            <TouchableOpacity style={styles.retake} onPress={() => { setLicensePhoto(null); setStep('license') }}>
              <Text style={styles.retakeText}>Retake Photo</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[styles.photoBtn, step !== 'license' && step !== 'done' && styles.disabled]}
            onPress={() => pickPhoto('license')}
            disabled={step === 'aadhaar'}
          >
            <Text style={styles.photoBtnText}>Upload Photo</Text>
            <Text style={styles.photoBtnSub}>Select License front side</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Submit */}
      {step === 'done' && (
        <TouchableOpacity
          style={styles.submitBtn}
          onPress={handleVerify}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitText}>Verify</Text>
          }
        </TouchableOpacity>
      )}

      {errorMsg ? (
        <Text style={{ color: 'red', textAlign: 'center', marginTop: 12, fontWeight: 'bold' }}>{errorMsg}</Text>
      ) : null}

      <Text style={styles.note}>
        Your photos are not stored — they are deleted immediately after verification
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f9fa' },
  content:      { padding: 20, paddingBottom: 40 },
  title:        { fontSize: 26, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  subtitle:     { fontSize: 14, color: '#666', marginBottom: 24, lineHeight: 22 },
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, elevation: 2 },
  cardTitle:    { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 12 },
  photoBtn:     { borderWidth: 2, borderColor: '#6C63FF', borderStyle: 'dashed', borderRadius: 12, padding: 24, alignItems: 'center' },
  photoBtnText: { fontSize: 16, color: '#6C63FF', fontWeight: '600' },
  photoBtnSub:  { fontSize: 12, color: '#999', marginTop: 4 },
  disabled:     { borderColor: '#ccc', opacity: 0.5 },
  preview:      { width: '100%', height: 180, borderRadius: 12, resizeMode: 'cover' },
  retake:       { marginTop: 10, alignItems: 'center' },
  retakeText:   { color: '#6C63FF', fontSize: 14 },
  submitBtn:    { backgroundColor: '#6C63FF', borderRadius: 14, height: 56, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  submitText:   { color: '#fff', fontSize: 18, fontWeight: '700' },
  note:         { textAlign: 'center', color: '#999', fontSize: 12, marginTop: 20 },
})
