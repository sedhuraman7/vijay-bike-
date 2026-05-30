import React, { useState, useEffect } from 'react'
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, Image
} from 'react-native'
import { supabase } from '../../services/supabase'

export default function AdminBikesScreen({ navigation }) {
  const [bikes, setBikes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchBikes()
    
    // Subscribe to changes
    const sub = supabase.channel('bikes-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => fetchBikes())
      .subscribe()
      
    return () => supabase.removeChannel(sub)
  }, [])

  async function fetchBikes() {
    try {
      const { data, error } = await supabase.from('bikes').select('*').order('id', { ascending: false })
      if (error) throw error
      setBikes(data || [])
    } catch (err) {
      console.log('Error fetching bikes:', err)
    } finally {
      setLoading(false)
    }
  }

  async function approveBike(bikeId) {
    try {
      const { error } = await supabase
        .from('bikes')
        .update({ status: 'rented' })
        .eq('id', bikeId)
      if (error) throw error
      fetchBikes() // refresh list
    } catch (err) {
      console.log('Error approving bike:', err)
      alert('Failed to approve: ' + err.message)
    }
  }

  function BikeCard({ item }) {
    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.bikeModel}>{item.model_name}</Text>
          <Text style={styles.bikeReg}>{item.registration_number}</Text>
          <Text style={styles.bikeRate}>₹{item.daily_rate} / day</Text>
          
          <View style={[styles.statusBadge, 
            item.status === 'available' ? styles.bgGreen : 
            item.status === 'rented' ? styles.bgRed : 
            item.status === 'pending' ? styles.bgPending : styles.bgOrange
          ]}>
            <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
          </View>
          
          {item.status === 'pending' && (
            <TouchableOpacity 
              style={styles.approveBtn}
              onPress={() => approveBike(item.id)}
            >
              <Text style={styles.approveText}>Approve Ride</Text>
            </TouchableOpacity>
          )}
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
        <Text style={styles.title}>Manage Bikes</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#6C63FF" style={{ marginTop: 50 }} />
      ) : bikes.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🏍️</Text>
          <Text style={styles.emptyText}>No bikes found.</Text>
          <Text style={styles.emptySub}>Add your first bike to the fleet!</Text>
        </View>
      ) : (
        <FlatList
          data={bikes}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <BikeCard item={item} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        />
      )}

      <TouchableOpacity 
        style={styles.addBtn}
        onPress={() => navigation.navigate('AdminAddBike')}
      >
        <Text style={styles.addBtnText}>+ Add New Bike</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f9fa' },
  header:       { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn:      { marginRight: 16, padding: 4 },
  backText:     { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title:        { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, elevation: 2, flexDirection: 'row' },
  cardInfo:     { flex: 1 },
  bikeModel:    { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  bikeReg:      { fontSize: 14, color: '#666', marginBottom: 8, letterSpacing: 1 },
  bikeRate:     { fontSize: 16, fontWeight: '700', color: '#6C63FF', marginBottom: 12 },
  statusBadge:  { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  bgGreen:      { backgroundColor: '#e8f8f1' },
  bgRed:        { backgroundColor: '#fde8e8' },
  bgOrange:     { backgroundColor: '#fef5e7' },
  statusText:   { fontSize: 11, fontWeight: '700', color: '#333' },
  emptyState:   { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyEmoji:   { fontSize: 64, marginBottom: 16 },
  emptyText:    { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  emptySub:     { fontSize: 14, color: '#666' },
  addBtn:       { position: 'absolute', bottom: 24, left: 24, right: 24, backgroundColor: '#6C63FF', borderRadius: 16, height: 60, justifyContent: 'center', alignItems: 'center', elevation: 4 },
  addBtnText:   { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 },
  bgPending:    { backgroundColor: '#e2d4ff' },
  approveBtn:   { marginTop: 12, backgroundColor: '#6C63FF', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' },
  approveText:  { color: '#fff', fontWeight: '700', fontSize: 12 }
})
