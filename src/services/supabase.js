// ═══════════════════════════════════
// Supabase client setup
// Set your Supabase URL and Key here
// ═══════════════════════════════════
import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'

const SUPABASE_URL  = 'https://dngxxkujvnahtqzvmmpd.supabase.co'
const SUPABASE_ANON = 'sb_publishable_ZLFVkl7Cg6vCZmrw0MmZCg_-KpnXDJG'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    storage:          AsyncStorage,
    autoRefreshToken: true,
    persistSession:   true,
    detectSessionInUrl: false,
  },
})
