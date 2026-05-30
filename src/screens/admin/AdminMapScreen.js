import React, { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator
} from 'react-native'
import { supabase } from '../../services/supabase'

export default function AdminMapScreen({ navigation, route }) {
  const [bikes, setBikes] = useState([])
  const [loading, setLoading] = useState(true)
  
  // Optional focus params from AdminBookings
  const focusLat = route.params?.focusLat || 13.0827
  const focusLng = route.params?.focusLng || 80.2707

  useEffect(() => {
    fetchBikeLocations()
    
    // Subscribe to realtime location updates if needed
    const sub = supabase.channel('map-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => fetchBikeLocations())
      .subscribe()
      
    return () => supabase.removeChannel(sub)
  }, [])

  async function fetchBikeLocations() {
    try {
      const { data, error } = await supabase
        .from('bikes')
        .select('id, model_name, registration_number, location_lat, location_lng, status')
      if (error) throw error
      setBikes(data || [])
    } catch (err) {
      console.log('Error fetching map locations:', err)
    } finally {
      setLoading(false)
    }
  }

  // We construct markers for OSM/Leaflet iframe. 
  // In a real mobile app, we'd use react-native-maps. For web prototype, an iframe works nicely.
  // We'll generate a static HTML string with Leaflet JS to render the map!
  
  const generateMapHTML = () => {
    const validBikes = bikes.filter(b => b.location_lat && b.location_lng)
    
    let markersJS = validBikes.map(b => {
      const color = b.status === 'rented' ? 'red' : b.status === 'pending' ? 'orange' : 'green'
      return `
        L.circleMarker([${b.location_lat}, ${b.location_lng}], {
          color: '${color}',
          radius: 8,
          fillOpacity: 0.8
        }).addTo(map)
        .bindPopup("<b>${b.model_name}</b><br/>${b.registration_number}<br/>Status: ${b.status}");
      `
    }).join('\n')

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Live GPS</title>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
          <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
          <style>
            body { padding: 0; margin: 0; }
            #map { height: 100vh; width: 100vw; }
          </style>
        </head>
        <body>
          <div id="map"></div>
          <script>
            var map = L.map('map').setView([${focusLat}, ${focusLng}], 12);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              attribution: '© OpenStreetMap'
            }).addTo(map);
            
            ${markersJS}
          </script>
        </body>
      </html>
    `
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Live GPS Tracking</Text>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}><View style={[styles.dot, {backgroundColor: 'green'}]}/><Text>Available</Text></View>
        <View style={styles.legendItem}><View style={[styles.dot, {backgroundColor: 'orange'}]}/><Text>Pending</Text></View>
        <View style={styles.legendItem}><View style={[styles.dot, {backgroundColor: 'red'}]}/><Text>Rented</Text></View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1abc9c" style={{ marginTop: 50 }} />
      ) : (
        <View style={styles.mapContainer}>
          {/* We use iframe directly because we are on Web. */}
          <iframe 
            srcDoc={generateMapHTML()} 
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </View>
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
  
  legendRow:    { flexDirection: 'row', justifyContent: 'center', padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee' },
  legendItem:   { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12 },
  dot:          { width: 12, height: 12, borderRadius: 6, marginRight: 6 },
  
  mapContainer: { flex: 1, backgroundColor: '#e5e3df' }
})
