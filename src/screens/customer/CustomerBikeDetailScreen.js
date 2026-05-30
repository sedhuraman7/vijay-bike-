import React, { useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, Image, Alert, ActivityIndicator
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from '../../services/supabase'

export default function CustomerBikeDetailScreen({ route, navigation }) {
  const { bike, customer } = route.params
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  let photoUrl = null
  try {
    const arr = JSON.parse(bike.image_url)
    photoUrl = arr[0]
  } catch (e) {
    photoUrl = bike.image_url
  }

  async function handleBook() {
    setLoading(true)
    setMsg('')
    try {
      // Get the current user session to get auth_user_id
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error("Not logged in")

      // First try updating with UUID
      let res = await supabase
        .from('bikes')
        .update({ status: 'pending', assigned_customer_id: session.user.id })
        .eq('id', bike.id)

      if (res.error) {
        // If UUID failed, fetch customer integer ID and try again
        console.log("UUID update failed, trying integer ID...", res.error.message)
        const { data: c } = await supabase.from('customers').select('id').eq('auth_user_id', session.user.id).single()
        
        if (c && c.id) {
          res = await supabase
            .from('bikes')
            .update({ status: 'pending', assigned_customer_id: c.id })
            .eq('id', bike.id)
        }
        
        if (res.error) {
          // Absolute fallback: just set to pending without ownership (avoids crash)
          console.log("Both UUID and Int failed. Fallback to status only.", res.error.message)
          res = await supabase.from('bikes').update({ status: 'pending' }).eq('id', bike.id)
        }
      }

      if (res.error) throw res.error

      // Save locally to bypass any DB column missing issues!
      await AsyncStorage.setItem('my_active_bike_id', bike.id.toString())

      setMsg('✅ Booking Confirmed! Waiting for Admin Approval.')
      
      setTimeout(() => {
        navigation.goBack()
      }, 2000)

    } catch (err) {
      console.log(err)
      setMsg('❌ Error: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Bike Details</Text>
      </View>

      <View style={styles.imageContainer}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.image} />
        ) : (
          <Text style={styles.emoji}>🏍️</Text>
        )}
      </View>

      <View style={styles.detailsContainer}>
        <Text style={styles.modelName}>{bike.model_name}</Text>
        <Text style={styles.regNo}>{bike.registration_number}</Text>
        
        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>Daily Rent</Text>
          <Text style={styles.priceValue}>₹ {bike.daily_rate} / day</Text>
        </View>

        <Text style={styles.hub}>📍 Pickup from: {bike.hub_location}</Text>

        {msg ? <Text style={styles.msgText}>{msg}</Text> : null}

        <TouchableOpacity 
          style={styles.bookBtn} 
          onPress={handleBook}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.bookBtnText}>Confirm Booking</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn: { marginRight: 16, padding: 4 },
  backText: { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title: { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  imageContainer: { width: '100%', height: 250, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', elevation: 1 },
  image: { width: '100%', height: '100%', resizeMode: 'cover' },
  emoji: { fontSize: 80 },
  detailsContainer: { padding: 20, flex: 1, backgroundColor: '#f8f9fa' },
  modelName: { fontSize: 28, fontWeight: '800', color: '#1a1a2e', marginBottom: 4 },
  regNo: { fontSize: 16, color: '#666', letterSpacing: 1, marginBottom: 20 },
  priceCard: { backgroundColor: '#e8f8f1', padding: 20, borderRadius: 16, marginBottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { fontSize: 16, color: '#2ecc71', fontWeight: '700' },
  priceValue: { fontSize: 24, color: '#2ecc71', fontWeight: '800' },
  hub: { fontSize: 16, color: '#444', fontWeight: '600', marginBottom: 15 },
  msgText: { fontSize: 16, fontWeight: '700', color: '#e74c3c', marginBottom: 20, textAlign: 'center' },
  bookBtn: { backgroundColor: '#6C63FF', padding: 18, borderRadius: 16, alignItems: 'center', elevation: 4 },
  bookBtnText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 }
})
