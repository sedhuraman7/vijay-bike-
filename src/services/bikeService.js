// ═══════════════════════════════════
// Bike Service — All API calls
// ═══════════════════════════════════
import { supabase } from './supabase'

// Get all bikes (admin)
export async function getAllBikes() {
  const { data, error } = await supabase
    .from('bikes')
    .select('*')
    .order('id')
  if (error) throw error
  return data
}

// Get customer's assigned bike
export async function getMyBike(customerId) {
  const { data, error } = await supabase
    .from('bikes')
    .select('*')
    .eq('assigned_customer_id', customerId)
    .single()
  if (error) throw error
  return data
}

// Lock bike
export async function lockBike(bikeId) {
  // Supabase Edge Function call → MQTT publish (Optional for Demo)
  try {
    const { data, error } = await supabase.functions.invoke('bike-command', {
      body: { bike_id: bikeId, command: 'LOCK' }
    })
    if (error) console.log("Edge function missing/failed (Lock):", error)
  } catch(e) {
    console.log("Edge function not deployed yet.")
  }

  // DB update
  await supabase
    .from('bikes')
    .update({ is_locked: true, last_command: 'LOCK', updated_at: new Date() })
    .eq('id', bikeId)

  return true
}

// Unlock bike
export async function unlockBike(bikeId) {
  // Supabase Edge Function call → MQTT publish (Optional for Demo)
  try {
    const { data, error } = await supabase.functions.invoke('bike-command', {
      body: { bike_id: bikeId, command: 'UNLOCK' }
    })
    if (error) console.log("Edge function missing/failed (Unlock):", error)
  } catch (e) {
    console.log("Edge function not deployed yet.")
  }

  await supabase
    .from('bikes')
    .update({ is_locked: false, last_command: 'UNLOCK', updated_at: new Date() })
    .eq('id', bikeId)

  return true
}

// Live GPS location get
export async function getBikeLocation(bikeId) {
  const { data, error } = await supabase
    .from('bike_locations')
    .select('lat, lon, updated_at')
    .eq('bike_id', bikeId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .single()
  if (error) throw error
  return data
}

// Admin — assign bike to customer
export async function assignBike(bikeId, customerId) {
  const { error } = await supabase
    .from('bikes')
    .update({ assigned_customer_id: customerId, updated_at: new Date() })
    .eq('id', bikeId)
  if (error) throw error
}

// Get bike history
export async function getBikeHistory(bikeId) {
  const { data, error } = await supabase
    .from('bike_logs')
    .select('*')
    .eq('bike_id', bikeId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}
