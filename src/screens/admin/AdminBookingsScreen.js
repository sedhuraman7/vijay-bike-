import React, { useState, useEffect } from 'react'
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native'
import { supabase } from '../../services/supabase'

export default function AdminBookingsScreen({ navigation }) {
  const [activeRides, setActiveRides] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchActiveRides()
    
    // Subscribe to realtime changes
    const sub = supabase.channel('active-rides-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => fetchActiveRides())
      .subscribe()
      
    return () => supabase.removeChannel(sub)
  }, [])

  async function fetchActiveRides() {
    try {
      // Fetch only bikes that are currently rented
      const { data, error } = await supabase
        .from('bikes')
        .select('*')
        .eq('status', 'rented')
        .order('id', { ascending: false })
        
      if (error) throw error
      setActiveRides(data || [])
    } catch (err) {
      console.log('Error fetching active rides:', err)
    } finally {
      setLoading(false)
    }
  }

  function handleIssueFine(bike) {
    alert(`Fine issued for ${bike.model_name} (₹500 added to account).`)
  }

  function RideCard({ item }) {
    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.bikeModel}>{item.model_name}</Text>
          <Text style={styles.bikeReg}>{item.registration_number}</Text>
          <Text style={styles.hubLoc}>📍 From: {item.hub_location}</Text>
          
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>ACTIVE RIDE 🟢</Text>
          </View>
          
          <View style={styles.actionRow}>
            <TouchableOpacity 
              style={styles.fineBtn}
              onPress={() => handleIssueFine(item)}
            >
              <Text style={styles.fineText}>Issue Fine (₹500)</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.trackBtn}
              onPress={() => navigation.navigate('AdminMap', { focusLat: item.location_lat, focusLng: item.location_lng })}
            >
              <Text style={styles.trackText}>Track Location</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Bookings & Fines</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#e67e22" style={{ marginTop: 50 }} />
      ) : activeRides.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🎫</Text>
          <Text style={styles.emptyText}>No Active Rides</Text>
          <Text style={styles.emptySub}>All bikes are currently available or pending.</Text>
        </View>
      ) : (
        <FlatList
          data={activeRides}
          keyExtractor={item => item.id.toString()}
          renderItem={({ item }) => <RideCard item={item} />}
          contentContainerStyle={{ padding: 16 }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f9fa' },
  header:       { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn:      { marginRight: 16, padding: 4 },
  backText:     { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title:        { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, elevation: 3 },
  cardInfo:     { flex: 1 },
  bikeModel:    { fontSize: 20, fontWeight: '800', color: '#1a1a2e', marginBottom: 4 },
  bikeReg:      { fontSize: 14, color: '#666', marginBottom: 8, letterSpacing: 1, fontWeight: '600' },
  hubLoc:       { fontSize: 13, color: '#555', marginBottom: 12 },
  
  statusBadge:  { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#e8f8f1', marginBottom: 16 },
  statusText:   { fontSize: 12, fontWeight: '800', color: '#2ecc71' },
  
  actionRow:    { flexDirection: 'row', gap: 10 },
  fineBtn:      { flex: 1, backgroundColor: '#ffeaa7', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  fineText:     { color: '#d35400', fontWeight: '700', fontSize: 14 },
  trackBtn:     { flex: 1, backgroundColor: '#1abc9c', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  trackText:    { color: '#fff', fontWeight: '700', fontSize: 14 },

  emptyState:   { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyEmoji:   { fontSize: 64, marginBottom: 16 },
  emptyText:    { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  emptySub:     { fontSize: 14, color: '#666' }
})
