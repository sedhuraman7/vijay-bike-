// ═══════════════════════════════════
// Admin — Main Dashboard Screen
// ═══════════════════════════════════
import React, { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator
} from 'react-native'
import { supabase } from '../../services/supabase'

export default function AdminDashboardScreen({ navigation }) {
  const [stats, setStats] = useState({
    totalBikes: 0,
    rented: 0,
    available: 0,
    maintenance: 0,
    todayRevenue: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  async function fetchStats() {
    try {
      // Fetch Bikes
      const { data: bikes } = await supabase.from('bikes').select('*')
      
      const total = bikes?.length || 0
      const rented = bikes?.filter(b => b.status === 'rented').length || 0
      const maintenance = bikes?.filter(b => b.status === 'maintenance').length || 0
      const available = total - rented - maintenance

      // Fetch Today's Revenue (Simple sum of payments for today)
      const today = new Date().toISOString().split('T')[0]
      const { data: payments } = await supabase
        .from('payments')
        .select('amount')
        .gte('created_at', today)

      const revenue = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0

      setStats({ totalBikes: total, rented, available, maintenance, todayRevenue: revenue })
    } catch (err) {
      console.log('Error fetching stats:', err)
    } finally {
      setLoading(false)
    }
  }

  function StatCard({ label, value, color }) {
    return (
      <View style={[styles.stat, { borderTopColor: color }]}>
        <Text style={[styles.statVal, { color }]}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    )
  }

  function ActionButton({ title, icon, onPress, color }) {
    return (
      <TouchableOpacity style={[styles.actionBtn, { borderLeftColor: color }]} onPress={onPress}>
        <Text style={styles.actionIcon}>{icon}</Text>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.arrow}>→</Text>
      </TouchableOpacity>
    )
  }

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#6C63FF" />
    </View>
  )

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Admin Panel</Text>
        <TouchableOpacity onPress={async () => { await supabase.auth.signOut() }}>
          <Text style={{ color: '#e74c3c', fontWeight: '600' }}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Today's Revenue */}
        <View style={styles.revenueCard}>
          <Text style={styles.revenueTitle}>Today's Revenue</Text>
          <Text style={styles.revenueAmount}>₹ {stats.todayRevenue}</Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsRow}>
          <StatCard label="Rented Out" value={stats.rented} color="#e74c3c" />
          <StatCard label="Available" value={stats.available} color="#2ecc71" />
          <StatCard label="Service" value={stats.maintenance} color="#f39c12" />
        </View>

        <Text style={styles.sectionTitle}>Manage Platform</Text>

        {/* 5 Main Features Grid */}
        <View style={styles.actionGrid}>
          <ActionButton 
            title="Bike Management" 
            icon="🏍️" 
            color="#3498db"
            onPress={() => navigation.navigate('AdminBikes')} 
          />
          <ActionButton 
            title="KYC Approvals" 
            icon="🆔" 
            color="#9b59b6"
            onPress={() => navigation.navigate('AdminKYC')} 
          />
          <ActionButton 
            title="Bookings & Fines" 
            icon="📅" 
            color="#e67e22"
            onPress={() => navigation.navigate('AdminBookings')} 
          />
          <ActionButton 
            title="Live GPS Tracking" 
            icon="📍" 
            color="#1abc9c"
            onPress={() => navigation.navigate('AdminMap')} 
          />
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f9fa' },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  title:        { fontSize: 24, fontWeight: '800', color: '#1a1a2e' },
  revenueCard:  { margin: 16, backgroundColor: '#6C63FF', borderRadius: 16, padding: 24, alignItems: 'center', elevation: 4 },
  revenueTitle: { color: 'rgba(255,255,255,0.8)', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 },
  revenueAmount:{ color: '#fff', fontSize: 36, fontWeight: '800', marginTop: 8 },
  statsRow:     { flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginBottom: 20 },
  stat:         { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, alignItems: 'center', borderTopWidth: 4, elevation: 1 },
  statVal:      { fontSize: 24, fontWeight: '800' },
  statLabel:    { fontSize: 11, color: '#888', marginTop: 4, textTransform: 'uppercase', fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginLeft: 16, marginBottom: 12 },
  actionGrid:   { paddingHorizontal: 16, gap: 12 },
  actionBtn:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 20, borderRadius: 16, borderLeftWidth: 6, elevation: 2 },
  actionIcon:   { fontSize: 28, marginRight: 16 },
  actionTitle:  { flex: 1, fontSize: 16, fontWeight: '700', color: '#333' },
  arrow:        { fontSize: 20, color: '#ccc' }
})
