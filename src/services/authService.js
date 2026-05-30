// ═══════════════════════════════════
// Auth Service — OTP + Verification
// ═══════════════════════════════════
import { supabase } from './supabase'

// Send Email OTP
export async function sendOTP(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email
  })
  if (error) throw error
  return true
}

// Login with Password (for Admin)
export async function loginWithPassword(email, password) {
  let { data, error } = await supabase.auth.signInWithPassword({
    email: email,
    password: password,
  })
  
  // If user doesn't exist, try to sign them up automatically
  if (error && error.message.includes('Invalid login credentials')) {
    const res = await supabase.auth.signUp({
      email: email,
      password: password,
    })
    
    if (res.error) throw res.error
    
    // If sign up succeeds but requires email confirmation
    if (!res.data.session) {
      throw new Error('Please check your email to confirm your account first!')
    }
    return res.data.session
  }
  
  if (error) throw error
  return data.session
}

// Verify OTP
export async function verifyOTP(email, otp) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email,
    token: otp,
    type:  'email',
  })
  if (error) throw error
  return data
}

// Logout
export async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// Get current user
export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// Customer profile get
export async function getCustomerProfile(userId) {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('auth_user_id', userId)
    .single()
  if (error) throw error
  return data
}

// ═══════════════════════════════════
// Aadhaar + License verify
// Using Google Vision API
// Verified flag is saved on first success
// ═══════════════════════════════════
const GOOGLE_VISION_KEY = 'your-google-vision-api-key'

export async function submitKYCForApproval(aadhaarBase64, licenseBase64) {
  try {
    const user = await getCurrentUser()
    
    // First, try to update
    const { data, error } = await supabase
      .from('customers')
      .update({
        aadhaar_url: `data:image/jpeg;base64,${aadhaarBase64}`,
        license_url: `data:image/jpeg;base64,${licenseBase64}`,
        is_verified: false // Admin will set this to true
      })
      .eq('auth_user_id', user.id)
      .select()

    if (error) throw error

    // If no row was updated, the user doesn't exist in the table. We need to insert them.
    if (!data || data.length === 0) {
      const dummyPhone = '99' + Math.floor(10000000 + Math.random() * 90000000).toString()
      const { error: insertError } = await supabase
        .from('customers')
        .insert({
          auth_user_id: user.id,
          name: 'Rider',
          phone: dummyPhone, // Random dummy to avoid unique constraint
          aadhaar_url: `data:image/jpeg;base64,${aadhaarBase64}`,
          license_url: `data:image/jpeg;base64,${licenseBase64}`,
          is_verified: false
        })
      if (insertError) throw insertError
    }

    return { success: true }
  } catch (err) {
    throw err
  }
}

// Keeping the old checkDocument here in case they want it later
async function checkDocument(base64Image, type, customerName) {
  const url = `https://vision.googleapis.com/v1/images:annotate?key=${GOOGLE_VISION_KEY}`

  const body = {
    requests: [{
      image:    { content: base64Image },
      features: [{ type: 'TEXT_DETECTION', maxResults: 10 }]
    }]
  }

  const res  = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  })
  const json = await res.json()

  const text = json.responses?.[0]?.fullTextAnnotation?.text || ''

  if (type === 'AADHAAR') {
    // Aadhaar check — look for 12 digit number
    const hasNumber = /\d{4}\s?\d{4}\s?\d{4}/.test(text)
    const hasName   = text.toLowerCase().includes(customerName.toLowerCase().split(' ')[0])
    return { valid: hasNumber && hasName, name: customerName }
  }

  if (type === 'LICENSE') {
    // License check — DL number format
    const hasLicense = /[A-Z]{2}\d{2}/.test(text)
    const licenseNo  = text.match(/[A-Z]{2}\d{2}[\s-]?\d{4}[\s-]?\d{7}/)?.[0] || ''
    return { valid: hasLicense, licenseNo }
  }

  return { valid: false }
}
