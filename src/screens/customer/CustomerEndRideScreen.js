import React, { useState } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Image, ScrollView, Platform
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import imageCompression from 'browser-image-compression'
import { supabase } from '../../services/supabase'
import { lockBike } from '../../services/bikeService'
import AsyncStorage from '@react-native-async-storage/async-storage'

export default function CustomerEndRideScreen({ route, navigation }) {
  const { bike, setLocalBikeId } = route.params || {}
  
  const [photos, setPhotos] = useState({
    front: null,
    back: null,
    left: null,
    right: null
  })
  const [loading, setLoading] = useState(false)

  // Compress image to avoid Payload Too Large errors
  async function compressImageWeb(uri) {
    if (Platform.OS !== 'web') return uri
    try {
      const res = await fetch(uri)
      const blob = await res.blob()
      const compressedBlob = await imageCompression(blob, {
        maxSizeMB: 0.1,
        maxWidthOrHeight: 800,
        useWebWorker: true,
        fileType: 'image/jpeg'
      })
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(compressedBlob)
      })
    } catch (e) {
      console.log('Compression failed:', e)
      return uri
    }
  }

  async function handlePickImage(side) {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
    })

    if (!result.canceled) {
      let finalUri = result.assets[0].uri
      if (Platform.OS === 'web') {
        finalUri = await compressImageWeb(finalUri)
      }
      setPhotos(prev => ({ ...prev, [side]: finalUri }))
    }
  }

  async function handleFinishRide() {
    if (!photos.front || !photos.back || !photos.left || !photos.right) {
      alert("Please upload all 4 photos to verify bike condition.")
      return
    }

    setLoading(true)
    try {
      // 1. Lock the bike
      await lockBike(bike.id)
      
      // 2. Mark bike as available (Note: avoiding assigned_customer_id to prevent DB crash)
      const res = await supabase.from('bikes').update({ status: 'available' }).eq('id', bike.id)
      if (res.error) throw res.error

      // 3. Clear local storage
      await AsyncStorage.removeItem('my_active_bike_id')
      if (setLocalBikeId) setLocalBikeId(null)
      
      alert("🏁 Trip Ended Successfully! The bike has been securely locked.")
      navigation.goBack()
    } catch (err) {
      console.log(err)
      alert("Error ending trip: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  const PhotoBox = ({ side, title }) => (
    <TouchableOpacity style={styles.photoBox} onPress={() => handlePickImage(side)}>
      {photos[side] ? (
        <Image source={{ uri: photos[side] }} style={styles.img} />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.iconText}>📸</Text>
          <Text style={styles.boxTitle}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  )

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} disabled={loading}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>End Trip Verification</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.instruction}>
          Please upload 4 clear photos of the bike to prove it is in the same condition as when you rented it.
        </Text>

        <View style={styles.grid}>
          <PhotoBox side="front" title="Front View" />
          <PhotoBox side="back" title="Back View" />
          <PhotoBox side="left" title="Left Side" />
          <PhotoBox side="right" title="Right Side" />
        </View>

        <TouchableOpacity 
          style={[styles.submitBtn, loading && { opacity: 0.7 }]}
          onPress={handleFinishRide}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>Submit & End Trip</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f9fa' },
  header:       { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn:      { marginRight: 16, padding: 4 },
  backText:     { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title:        { fontSize: 20, fontWeight: '800', color: '#1a1a2e' },
  scroll:       { padding: 20 },
  instruction:  { fontSize: 15, color: '#555', marginBottom: 24, lineHeight: 22, fontWeight: '500' },
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', marginBottom: 30 },
  photoBox:     { width: '47%', aspectRatio: 1, backgroundColor: '#e2d4ff', borderRadius: 16, overflow: 'hidden', elevation: 2 },
  placeholder:  { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 10 },
  img:          { width: '100%', height: '100%' },
  iconText:     { fontSize: 32, marginBottom: 8 },
  boxTitle:     { fontSize: 14, fontWeight: '700', color: '#6C63FF', textAlign: 'center' },
  submitBtn:    { backgroundColor: '#e74c3c', padding: 18, borderRadius: 16, alignItems: 'center', elevation: 4 },
  submitText:   { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: 1 }
})
