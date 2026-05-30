// ═══════════════════════════════════
// Customer — Main Home / Bike List
// ═══════════════════════════════════
import React, { useState, useEffect } from 'react'
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, RefreshControl, ScrollView, Image, Alert
} from 'react-native'
import { getAllBikes, unlockBike, lockBike } from '../../services/bikeService'
import { logout } from '../../services/authService'
import { supabase } from '../../services/supabase'
import * as Location from 'expo-location'
import AsyncStorage from '@react-native-async-storage/async-storage'

import BackgroundWrapper from '../../components/BackgroundWrapper'

export default function CustomerHomeScreen({ navigation, route }) {
  const customer = route.params?.customer || { name: 'Rider' }

  const [bikes,      setBikes]    = useState([])
  const [locations,  setLocations]= useState([])
  const [loading,    setLoading]  = useState(true)
  const [refreshing, setRefresh]  = useState(false)
  const [selectedLoc, setSelectedLoc] = useState('')
  const [userId,     setUserId]   = useState(null)
  const [custId,     setCustId]   = useState(null)
  const [localBikeId,setLocalBikeId]= useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        setUserId(session.user.id)
        // Fetch customer integer ID just in case bikes table uses it
        const { data: c } = await supabase.from('customers').select('id').eq('auth_user_id', session.user.id).single()
        if (c) setCustId(c.id)
      }
    })
    
    // Check local storage for bike ownership fallback
    AsyncStorage.getItem('my_active_bike_id').then(id => {
      if (id) setLocalBikeId(id)
    })

    fetchBikes()

    // Realtime subscription (update bike availability live)
    const sub = supabase
      .channel('bikes-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' },
        (payload) => {
          setBikes(prev => {
            const newBikes = prev.map(b => b.id === payload.new.id ? { ...b, ...payload.new } : b)
            updateLocations(newBikes)
            return newBikes
          })
        }
      )
      .subscribe()

    return () => supabase.removeChannel(sub)
  }, [])

  function updateLocations(bikeData) {
    // Extract unique hub_locations
    const uniqueLocs = [...new Set(bikeData.map(b => b.hub_location).filter(Boolean))]
    setLocations(uniqueLocs)
    
    // Auto-select first location if current selection is empty or invalid
    if (uniqueLocs.length > 0 && (!selectedLoc || !uniqueLocs.includes(selectedLoc))) {
      setSelectedLoc(uniqueLocs[0])
    }
  }

  async function fetchBikes() {
    try {
      const data = await getAllBikes()
      setBikes(data || [])
      updateLocations(data || [])
    } catch (err) {
      console.log(err)
    } finally {
      setLoading(false)
      setRefresh(false)
    }
  }

  // Filter only 'available' bikes in selected location
  const availableBikes = bikes.filter(b => b.status === 'available' && b.hub_location === selectedLoc)
  
  // Find my active bike (pending or rented)
  const myActiveBike = bikes.find(b => 
    ((userId && b.assigned_customer_id === userId) || 
     (custId && b.assigned_customer_id === custId) || 
     (localBikeId && b.id.toString() === localBikeId)) && 
    (b.status === 'pending' || b.status === 'rented')
  ) || null

  function BikeCard({ item }) {
    let photoUrl = null
    try {
      const arr = JSON.parse(item.image_url)
      photoUrl = arr[0] // Front photo
    } catch(e) {
      photoUrl = item.image_url 
    }

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('CustomerBikeDetail', { bike: item, customer })}
      >
        <View style={styles.imagePlaceholder}>
          {photoUrl ? (
             <Image source={{ uri: photoUrl }} style={{ width: '100%', height: '100%', borderRadius: 12 }} />
          ) : (
             <Text style={styles.bikeEmoji}>🏍️</Text>
          )}
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.modelName}>{item.model_name}</Text>
          <Text style={styles.dailyRate}>₹{item.daily_rate} / day</Text>
          <Text style={styles.bikeLocation}>📍 {item.hub_location}</Text>
          <TouchableOpacity 
            style={styles.bookBtn}
            onPress={() => navigation.navigate('CustomerBikeDetail', { bike: item, customer })}
          >
            <Text style={styles.bookBtnText}>Book Now</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    )
  }

  // Calculate Distance (Haversine formula)
  function getDistanceFromLatLonInM(lat1, lon1, lat2, lon2) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null
    var R = 6371e3; // Radius of the earth in m
    var dLat = deg2rad(lat2-lat1);  
    var dLon = deg2rad(lon2-lon1); 
    var a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2)
      ; 
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    var d = R * c; // Distance in m
    return d;
  }
  function deg2rad(deg) {
    return deg * (Math.PI/180)
  }

  async function handleUnlock() {
    if (!myActiveBike) return
    setActionLoading(true)
    
    try {
      // 1. Check if bike has GPS set
      const bLat = myActiveBike.location_lat
      const bLng = myActiveBike.location_lng
      
      if (bLat && bLng) {
        // 2. Request user location
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          alert('Permission to access location was denied. Cannot verify distance to bike.');
          setActionLoading(false);
          return;
        }

        let location = await Location.getCurrentPositionAsync({});
        const uLat = location.coords.latitude;
        const uLng = location.coords.longitude;

        // 3. Calculate distance
        const dist = getDistanceFromLatLonInM(uLat, uLng, bLat, bLng);
        
        if (dist !== null && dist > 10) {
          alert(`You are ${Math.round(dist)} meters away! You must be within 10 meters to unlock the bike.`);
          setActionLoading(false);
          return;
        }
      } else {
         console.log("Bike has no GPS coords in DB, bypassing distance check for demo.")
      }

      // 4. Send Unlock Command
      await unlockBike(myActiveBike.id)
      alert("🔓 Bike Unlocked Successfully! Safe journey.")
      
    } catch (err) {
      console.log(err)
      alert("Error: " + err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleLock() {
    if (!myActiveBike) return
    setActionLoading(true)
    try {
      await lockBike(myActiveBike.id)
      alert("🔒 Bike Locked Successfully!")
    } catch (err) {
      alert("Error: " + err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleEndRide() {
    if (!myActiveBike) return
    
    // Navigate to the End Ride Verification Screen where they must upload 4 photos!
    navigation.navigate('CustomerEndRide', { 
      bike: myActiveBike, 
      setLocalBikeId: setLocalBikeId 
    })
  }

  if (loading) return (
    <BackgroundWrapper>
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    </BackgroundWrapper>
  )

  return (
    <BackgroundWrapper>
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {customer.name} 👋</Text>
          <Text style={styles.subtitle}>Find a bike near you</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.profileBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Location Filter */}
      {locations.length > 0 && !myActiveBike && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {locations.map(loc => (
              <TouchableOpacity 
                key={loc} 
                style={[styles.chip, selectedLoc === loc && styles.chipActive]}
                onPress={() => setSelectedLoc(loc)}
              >
                <Text style={[styles.chipText, selectedLoc === loc && styles.chipTextActive]}>📍 {loc}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Active Ride Banner */}
      {myActiveBike && (
        <View style={styles.activeRideContainer}>
          <Text style={styles.activeRideTitle}>Your Current Ride</Text>
          <View style={styles.activeCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.activeModel}>{myActiveBike.model_name}</Text>
              <Text style={styles.activeReg}>{myActiveBike.registration_number}</Text>
              
              {myActiveBike.status === 'pending' ? (
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingText}>⏳ Waiting for Admin Approval...</Text>
                </View>
              ) : (
                <View>
                  <View style={styles.controlsRow}>
                    <TouchableOpacity style={styles.unlockBtn} onPress={handleUnlock} disabled={actionLoading}>
                      <Text style={styles.btnText}>{actionLoading ? "..." : "🔓 Unlock"}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.lockBtn} onPress={handleLock} disabled={actionLoading}>
                      <Text style={styles.btnText}>{actionLoading ? "..." : "🔒 Lock"}</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity style={styles.endRideBtn} onPress={handleEndRide} disabled={actionLoading}>
                    <Text style={styles.endRideText}>🏁 End Ride</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* Bike List */}
      {!myActiveBike && availableBikes.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={{ fontSize: 50 }}>🪹</Text>
          <Text style={styles.emptyText}>No bikes in {selectedLoc}</Text>
          <Text style={styles.emptySub}>Try selecting a different city</Text>
        </View>
      ) : !myActiveBike ? (
        <FlatList
          data={availableBikes}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <BikeCard item={item} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefresh(true); fetchBikes() }} />
          }
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        />
      ) : null}
    </View>
    </BackgroundWrapper>
  )
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: 'transparent' },
  center:           { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: 'transparent', marginBottom: 10 },
  greeting:         { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  subtitle:         { fontSize: 14, color: '#888', marginTop: 4 },
  profileBtn:       { backgroundColor: '#fde8e8', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  logoutText:       { fontSize: 14, color: '#e74c3c', fontWeight: '700' },
  
  chip:             { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e0e0e0', marginRight: 10 },
  chipActive:       { backgroundColor: '#6C63FF' },
  chipText:         { fontSize: 14, fontWeight: '600', color: '#555' },
  chipTextActive:   { color: '#fff' },

  card:             { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, elevation: 3, flexDirection: 'row', gap: 16 },
  imagePlaceholder: { width: 100, height: 100, backgroundColor: '#f0efff', borderRadius: 12, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  bikeEmoji:        { fontSize: 40 },
  cardInfo:         { flex: 1, justifyContent: 'center' },
  modelName:        { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 6 },
  dailyRate:        { fontSize: 16, fontWeight: '700', color: '#6C63FF', marginBottom: 12 },
  bookBtn:          { backgroundColor: '#6C63FF', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, alignSelf: 'flex-start' },
  bookBtnText:      { color: '#fff', fontSize: 13, fontWeight: '700' },

  emptyState:       { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 },
  emptyText:        { fontSize: 18, fontWeight: '700', color: '#333', marginTop: 12 },
  emptySub:         { fontSize: 14, color: '#888', marginTop: 4 },

  activeRideContainer: { padding: 16, paddingBottom: 40 },
  activeRideTitle:  { fontSize: 18, fontWeight: '800', color: '#1a1a2e', marginBottom: 12 },
  activeCard:       { backgroundColor: '#fff', borderRadius: 16, padding: 20, elevation: 5, borderLeftWidth: 6, borderLeftColor: '#6C63FF' },
  activeModel:      { fontSize: 22, fontWeight: '800', color: '#1a1a2e', marginBottom: 4 },
  activeReg:        { fontSize: 16, color: '#666', letterSpacing: 1, marginBottom: 20 },
  pendingBadge:     { backgroundColor: '#fef5e7', padding: 12, borderRadius: 8, alignItems: 'center' },
  pendingText:      { color: '#f39c12', fontWeight: '700', fontSize: 14 },
  controlsRow:      { flexDirection: 'row', gap: 12, marginBottom: 12 },
  unlockBtn:        { flex: 1, backgroundColor: '#2ecc71', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 2 },
  lockBtn:          { flex: 1, backgroundColor: '#e74c3c', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 2 },
  btnText:          { color: '#fff', fontWeight: '800', fontSize: 16 },
  endRideBtn:       { backgroundColor: '#1a1a2e', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 2 },
  endRideText:      { color: '#fff', fontWeight: '800', fontSize: 16 }
})
