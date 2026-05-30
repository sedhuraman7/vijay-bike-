import React, { useState, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, Image,
  StyleSheet, ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, FlatList, Platform
} from 'react-native'
import { supabase } from '../../services/supabase'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import imageCompression from 'browser-image-compression'
import heic2any from 'heic2any'

export default function AdminAddBikeScreen({ navigation }) {
  const [modelName, setModelName] = useState('')
  const [regNo, setRegNo] = useState('')
  const [dailyRate, setDailyRate] = useState('')
  
  // Location Autocomplete States
  const [searchQuery, setSearchQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [isSearching, setIsSearching] = useState(false)
  
  // 3 Photos
  const [frontPhoto, setFrontPhoto] = useState(null)
  const [backPhoto,  setBackPhoto]  = useState(null)
  
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Fetch Location Suggestions (Debounced)
  useEffect(() => {
    if (searchQuery.length < 3) {
      setSuggestions([])
      return
    }
    const delayId = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&countrycodes=in&limit=4`)
        const data = await res.json()
        setSuggestions(data)
      } catch (e) {
        console.log('Search err:', e)
      } finally {
        setIsSearching(false)
      }
    }, 800) // wait 800ms after user stops typing to save API calls

    return () => clearTimeout(delayId)
  }, [searchQuery])

  function handleSelectSuggestion(item) {
    // Make the name readable (e.g. "RS Puram, Coimbatore, Tamil Nadu")
    const parts = item.display_name.split(', ')
    const shortName = parts.length > 3 ? `${parts[0]}, ${parts[1]}, ${parts[parts.length-2]}` : item.display_name

    setSearchQuery(shortName)
    setSelectedLocation({
      name: shortName,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon)
    })
    setSuggestions([])
  }

  async function pickImage(type) {
    setErrorMsg('')

    if (Platform.OS === 'web') {
      try {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = 'image/*'
        
        input.onchange = async (e) => {
          let file = e.target.files[0]
          if (!file) return
          
          setLoading(true)
          try {
            // 1. Convert HEIC if needed
            if (file.name.toLowerCase().endsWith('.heic') || file.type === 'image/heic') {
              const convertedBlob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.5 })
              // heic2any can return an array of blobs if it's a burst photo
              file = new File([Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob], 'photo.jpg', { type: 'image/jpeg' })
            }

            // 2. Compress using browser-image-compression
            const options = {
              maxSizeMB: 0.5,
              maxWidthOrHeight: 800,
              useWebWorker: false,
              fileType: 'image/jpeg'
            }
            const compressedFile = await imageCompression(file, options)

            // 3. Convert back to base64
            const reader = new FileReader()
            reader.onload = (event) => {
              const b64 = event.target.result
              if (type === 'front') setFrontPhoto(b64)
              if (type === 'back')  setBackPhoto(b64)
              setLoading(false)
            }
            reader.onerror = () => {
              setErrorMsg('Failed to read compressed file.')
              setLoading(false)
            }
            reader.readAsDataURL(compressedFile)

          } catch (err) {
            console.error('Web compression error:', err)
            // Fallback: Bypass compression if the browser engine completely rejects the image format
            const fallbackReader = new FileReader()
            fallbackReader.onload = (event) => {
              const b64 = event.target.result
              if (type === 'front') setFrontPhoto(b64)
              if (type === 'back')  setBackPhoto(b64)
              setLoading(false)
              setErrorMsg('Warning: Photo format rejected by browser compressor. Attached original size.')
            }
            fallbackReader.readAsDataURL(file)
          }
        }
        
        input.click()
      } catch (err) {
        setErrorMsg('Error opening file picker.')
      }
      return
    }

    // Native implementation (Android/iOS)
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.5,
        base64: true
      })

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]
        try {
          const manipResult = await ImageManipulator.manipulateAsync(
            asset.uri,
            [{ resize: { width: 800 } }],
            { compress: 0.5, format: ImageManipulator.SaveFormat.JPEG, base64: true }
          )
          const compressedBase64 = `data:image/jpeg;base64,${manipResult.base64}`
          if (type === 'front') setFrontPhoto(compressedBase64)
          if (type === 'back')  setBackPhoto(compressedBase64)
        } catch (manipError) {
          const rawBase64 = `data:image/jpeg;base64,${asset.base64}`
          if (type === 'front') setFrontPhoto(rawBase64)
          if (type === 'back')  setBackPhoto(rawBase64)
        }
      }
    } catch (err) {
      setErrorMsg('Error picking image: ' + err.message)
    }
  }

  // Geocode location string to Lat/Lng
  async function getLatLng(address) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`)
      const data = await res.json()
      if (data && data.length > 0) {
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
      }
    } catch (e) {
      console.log('Geocoding error', e)
    }
    return { lat: 11.0168, lng: 76.9558 } // Default fallback
  }

  // AI Validation using Google Vision API
  async function checkIsBikeImage(base64Str) {
    const GOOGLE_VISION_KEY = 'your-google-vision-api-key' // Put your real key here later
    if (GOOGLE_VISION_KEY === 'your-google-vision-api-key') {
      return true // Skip validation if no real key is configured so testing isn't blocked
    }

    try {
      // Remove the "data:image/jpeg;base64," prefix for Google API
      const rawBase64 = base64Str.split(',')[1]
      const url = `https://vision.googleapis.com/v1/images:annotate?key=${GOOGLE_VISION_KEY}`
      
      const body = {
        requests: [{
          image: { content: rawBase64 },
          features: [{ type: 'LABEL_DETECTION', maxResults: 10 }]
        }]
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      const labels = json.responses?.[0]?.labelAnnotations || []
      
      // Check if labels contain bike-related keywords
      const bikeKeywords = ['motorcycle', 'vehicle', 'bicycle', 'motor vehicle', 'scooter', 'bike', 'tire', 'wheel']
      const isBike = labels.some(label => 
        bikeKeywords.some(keyword => label.description.toLowerCase().includes(keyword))
      )
      
      return isBike
    } catch (err) {
      console.log('Vision API error', err)
      return true // If API fails, allow it so it doesn't break the app
    }
  }

  async function handleAddBike() {
    setErrorMsg('')
    if (!modelName || !regNo || !dailyRate || !searchQuery || !frontPhoto || !backPhoto) {
      setErrorMsg('Please fill all details, type a location, and upload 2 photos!')
      Alert.alert('Error', 'Please fill all details, type a location, and upload 2 photos!')
      return
    }

    setLoading(true)
    try {
      // 1. AI Image Validation - Check if front photo is actually a bike
      const isBike = await checkIsBikeImage(frontPhoto)
      if (!isBike) {
        Alert.alert('Invalid Photo ❌', 'AI detected that the photo is NOT a bike! Please upload a valid bike photo.')
        setLoading(false)
        return
      }

      // 2. Location Logic (If they didn't select from dropdown, just geocode their text)
      let finalLat, finalLng, finalName
      if (selectedLocation) {
        finalLat = selectedLocation.lat
        finalLng = selectedLocation.lng
        finalName = selectedLocation.name
      } else {
        const coords = await getLatLng(searchQuery)
        finalLat = coords.lat
        finalLng = coords.lng
        finalName = searchQuery
      }

      // Store 2 photos as a JSON string
      const photosArray = JSON.stringify([frontPhoto, backPhoto])

      const { error } = await supabase.from('bikes').insert({
        model_name: modelName,
        registration_number: regNo.toUpperCase(),
        daily_rate: Number(dailyRate),
        hub_location: finalName, 
        location_lat: finalLat,
        location_lng: finalLng,
        status: 'available',
        engine_locked: true,
        image_url: photosArray 
      })

      if (error) {
        throw error
      }

      // Success!
      setErrorMsg('✅ Bike added successfully!')
      Alert.alert('Success', 'Bike added successfully!')
      
      // Clear form so they know it worked
      setModelName('')
      setRegNo('')
      setDailyRate('')
      setSearchQuery('')
      setFrontPhoto(null)
      setBackPhoto(null)
      
      setTimeout(() => {
         navigation.goBack()
      }, 1500)

    } catch (err) {
      console.log('Error adding bike:', err.message)
      setErrorMsg(err.message)
      Alert.alert('Error', err.message)
    } finally {
      setLoading(false)
    }
  }

  function PhotoBox({ title, photoUrl, onPick }) {
    return (
      <View style={styles.photoBoxContainer}>
        <Text style={styles.photoBoxTitle}>{title}</Text>
        <TouchableOpacity style={styles.imagePicker} onPress={onPick}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.previewImage} />
          ) : (
            <View style={styles.placeholder}>
              <Text style={{ fontSize: 30 }}>📸</Text>
              <Text style={styles.placeholderText}>Tap</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <BackgroundWrapper>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Add New Bike</Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          
          <Text style={styles.label}>Location / Hub Search</Text>
          <View style={{ zIndex: 10 }}>
            <TextInput
              style={styles.input}
              placeholder="e.g. RS Puram, Coimbatore..."
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text)
                setSelectedLocation(null) // reset if they type again
              }}
            />
            {isSearching && <ActivityIndicator style={styles.searchLoader} color="#6C63FF" />}
            
            {/* Suggestions Dropdown */}
            {suggestions.length > 0 && !selectedLocation && (
              <View style={styles.dropdown}>
                {suggestions.map((item, index) => (
                  <TouchableOpacity 
                    key={index} 
                    style={styles.dropdownItem}
                    onPress={() => handleSelectSuggestion(item)}
                  >
                    <Text style={styles.dropdownText} numberOfLines={2}>📍 {item.display_name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <Text style={styles.label}>Bike Photos (Required 3)</Text>
          <View style={styles.photoRow}>
            <PhotoBox title="Front" photoUrl={frontPhoto} onPick={() => pickImage('front')} />
            <PhotoBox title="Back"  photoUrl={backPhoto}  onPick={() => pickImage('back')} />
          </View>

          <Text style={styles.label}>Bike Model Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Honda Activa 6G"
            value={modelName}
            onChangeText={setModelName}
          />

          <Text style={styles.label}>Registration Number</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. TN-38-AB-1234"
            autoCapitalize="characters"
            value={regNo}
            onChangeText={setRegNo}
          />

          <Text style={styles.label}>Daily Rent Rate (₹)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 500"
            keyboardType="number-pad"
            value={dailyRate}
            onChangeText={setDailyRate}
          />

          {errorMsg ? (
            <Text style={{ color: 'red', textAlign: 'center', marginTop: 12, fontWeight: 'bold' }}>{errorMsg}</Text>
          ) : null}

          <TouchableOpacity 
            style={styles.submitBtn} 
            onPress={handleAddBike}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Save Bike</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </BackgroundWrapper>
  )
}

function BackgroundWrapper({ children }) {
  return <View style={{ flex: 1, backgroundColor: '#f8f9fa' }}>{children}</View>
}

const styles = StyleSheet.create({
  header:       { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn:      { marginRight: 16, padding: 4 },
  backText:     { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title:        { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  content:      { padding: 24 },
  label:        { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8, marginTop: 16 },
  input:        { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 12, padding: 16, fontSize: 16, elevation: 1 },
  
  searchLoader: { position: 'absolute', right: 16, top: 20 },
  dropdown:     { backgroundColor: '#fff', borderRadius: 12, marginTop: 4, elevation: 4, borderWidth: 1, borderColor: '#ddd', overflow: 'hidden' },
  dropdownItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  dropdownText: { fontSize: 14, color: '#444' },

  photoRow:     { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  photoBoxContainer: { flex: 1 },
  photoBoxTitle:{ fontSize: 12, fontWeight: '600', color: '#666', textAlign: 'center', marginBottom: 6 },
  imagePicker:  { backgroundColor: '#fff', borderWidth: 2, borderColor: '#ddd', borderStyle: 'dashed', borderRadius: 12, height: 100, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  placeholder:  { alignItems: 'center' },
  placeholderText:{ color: '#999', marginTop: 4, fontWeight: '600', fontSize: 11 },
  
  submitBtn:    { backgroundColor: '#6C63FF', borderRadius: 16, height: 60, justifyContent: 'center', alignItems: 'center', marginTop: 40, elevation: 4 },
  submitText:   { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 }
})
