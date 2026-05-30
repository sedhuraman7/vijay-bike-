import React, { useState, useCallback } from 'react'
import {
  View, Text, TouchableOpacity, Image,
  StyleSheet, FlatList, ActivityIndicator, Alert, Modal, ScrollView
} from 'react-native'
import { supabase } from '../../services/supabase'
import { useFocusEffect } from '@react-navigation/native'

export default function AdminKYCScreen({ navigation }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedUser, setSelectedUser] = useState(null)

  useFocusEffect(
    useCallback(() => {
      fetchPendingKYC()
    }, [])
  )

  async function fetchPendingKYC() {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('is_verified', false)

      if (error) throw error
      
      // Filter in javascript to avoid query syntax issues
      const pending = (data || []).filter(c => c.aadhaar_url && c.aadhaar_url.length > 10)
      setCustomers(pending)
    } catch (err) {
      console.log(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove(userId) {
    try {
      const { error } = await supabase
        .from('customers')
        .update({ is_verified: true, verified_at: new Date() })
        .eq('auth_user_id', userId)

      if (error) throw error

      Alert.alert('Approved ✅', 'Customer can now book bikes!')
      setSelectedUser(null)
      fetchPendingKYC()
    } catch (err) {
      Alert.alert('Error', err.message)
    }
  }

  async function handleReject(userId) {
    Alert.alert(
      'Reject KYC', 
      'Are you sure you want to reject? Customer will have to upload photos again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Reject', 
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('customers')
                .update({ aadhaar_url: null, license_url: null }) // Reset so they can re-upload
                .eq('auth_user_id', userId)

              if (error) throw error
              setSelectedUser(null)
              fetchPendingKYC()
            } catch (err) {
              Alert.alert('Error', err.message)
            }
          }
        }
      ]
    )
  }

  function KYCCard({ item }) {
    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.phone}>Phone: {item.phone}</Text>
          <Text style={styles.status}>Pending Approval ⏳</Text>
        </View>
        <TouchableOpacity style={styles.reviewBtn} onPress={() => setSelectedUser(item)}>
          <Text style={styles.reviewBtnText}>Review Docs</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#6C63FF" />
    </View>
  )

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>KYC Approvals</Text>
      </View>

      {customers.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 40, marginBottom: 10 }}>🎉</Text>
          <Text style={styles.emptyText}>No pending KYC requests!</Text>
        </View>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={item => item.auth_user_id ? item.auth_user_id.toString() : Math.random().toString()}
          renderItem={KYCCard}
          contentContainerStyle={{ padding: 16 }}
        />
      )}

      {/* Review Modal */}
      {selectedUser && (
        <Modal visible={!!selectedUser} animationType="slide">
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setSelectedUser(null)}>
              <Text style={styles.backText}>Close ✖</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Review KYC</Text>
          </View>
          <ScrollView contentContainerStyle={styles.modalContent}>
            <Text style={styles.userName}>{selectedUser.name}</Text>
            <Text style={styles.userPhone}>{selectedUser.phone}</Text>

            <Text style={styles.docLabel}>Aadhaar Card</Text>
            {selectedUser.aadhaar_url ? (
              <Image source={{ uri: selectedUser.aadhaar_url }} style={styles.docImage} />
            ) : <Text>No Image</Text>}

            <Text style={styles.docLabel}>Driving License</Text>
            {selectedUser.license_url ? (
              <Image source={{ uri: selectedUser.license_url }} style={styles.docImage} />
            ) : <Text>No Image</Text>}

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.rejectBtn} onPress={() => handleReject(selectedUser.auth_user_id)}>
                <Text style={styles.rejectBtnText}>Reject ❌</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.approveBtn} onPress={() => handleApprove(selectedUser.auth_user_id)}>
                <Text style={styles.approveBtnText}>Approve ✅</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Modal>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:    { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  backBtn:   { marginRight: 16, padding: 4 },
  backText:  { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  title:     { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  emptyText: { fontSize: 16, color: '#666' },

  card:      { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', elevation: 2 },
  name:      { fontSize: 18, fontWeight: '700', color: '#333' },
  phone:     { fontSize: 14, color: '#666', marginTop: 4 },
  status:    { fontSize: 12, color: '#f39c12', fontWeight: '600', marginTop: 4 },
  reviewBtn: { backgroundColor: '#6C63FF', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  reviewBtnText: { color: '#fff', fontWeight: '700' },

  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff', elevation: 2 },
  modalContent:{ padding: 20 },
  userName:  { fontSize: 24, fontWeight: '800', color: '#333', textAlign: 'center' },
  userPhone: { fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 20 },
  docLabel:  { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginTop: 10, marginBottom: 10 },
  docImage:  { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#eee', resizeMode: 'contain' },
  
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 30, marginBottom: 40 },
  rejectBtn: { flex: 1, backgroundColor: '#ffeaa7', padding: 16, borderRadius: 12, marginRight: 8, alignItems: 'center' },
  rejectBtnText:{ color: '#d63031', fontSize: 18, fontWeight: '700' },
  approveBtn:{ flex: 1, backgroundColor: '#00b894', padding: 16, borderRadius: 12, marginLeft: 8, alignItems: 'center' },
  approveBtnText:{ color: '#fff', fontSize: 18, fontWeight: '700' }
})
