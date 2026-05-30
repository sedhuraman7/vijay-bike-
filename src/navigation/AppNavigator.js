// ═══════════════════════════════════
// Navigation — Admin + Customer
// ═══════════════════════════════════
import React, { useEffect, useState } from 'react'
import { NavigationContainer }         from '@react-navigation/native'
import { createNativeStackNavigator }  from '@react-navigation/native-stack'
import { ActivityIndicator, View }     from 'react-native'
import { supabase }                    from '../services/supabase'

// Customer Screens
import WelcomeScreen        from '../screens/customer/WelcomeScreen'
import CustomerLoginScreen  from '../screens/customer/LoginScreen'
import CustomerVerifyScreen from '../screens/customer/VerifyScreen'
import CustomerHomeScreen       from '../screens/customer/HomeScreen'
import CustomerBikeDetailScreen from '../screens/customer/CustomerBikeDetailScreen'
import CustomerEndRideScreen    from '../screens/customer/CustomerEndRideScreen'

// Admin Screens
import AdminDashboardScreen  from '../screens/admin/DashboardScreen'
import AdminBikesScreen      from '../screens/admin/BikesScreen'
import AdminAddBikeScreen    from '../screens/admin/AddBikeScreen'
import AdminBookingsScreen   from '../screens/admin/AdminBookingsScreen'
import AdminMapScreen        from '../screens/admin/AdminMapScreen'
import AdminKYCScreen        from '../screens/admin/AdminKYCScreen'

const Stack = createNativeStackNavigator()

// Admin emails - Add authorized admin emails here
const ADMIN_EMAILS = ['admin@example.com', 'sedhu123sedhu@gmail.com']

export default function AppNavigator() {
  const [session,    setSession]    = useState(null)
  const [loading,    setLoading]    = useState(true)
  const [isAdmin,    setIsAdmin]    = useState(false)
  const [isVerified, setIsVerified] = useState(false)

  useEffect(() => {
    async function checkUser(session) {
      if (!session) {
        setSession(null)
        setLoading(false)
        return
      }

      setSession(session)
      
      // Check admin
      if (session?.user?.email) {
        setIsAdmin(ADMIN_EMAILS.includes(session.user.email))
      }

      // If not admin, check customer profile
      if (!ADMIN_EMAILS.includes(session?.user?.email)) {
        try {
          const { data, error } = await supabase
            .from('customers')
            .select('is_verified')
            .eq('auth_user_id', session.user.id)
            .single()

          if (error) {
            // If user doesn't exist in customers table (trigger failed), insert them
            if (error.code === 'PGRST116') {
              await supabase.from('customers').insert({
                auth_user_id: session.user.id,
                name: 'Rider',
                phone: session.user.phone || '0000000000'
              })
              setIsVerified(false)
            }
          } else {
            setIsVerified(data?.is_verified || false)
          }
        } catch (err) {
          console.error(err)
        }
      }
      setLoading(false)
    }

    // Initial check
    supabase.auth.getSession().then(({ data: { session } }) => {
      checkUser(session)
    })

    // Auth state change listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(true)
      checkUser(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color="#6C63FF" />
    </View>
  )

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!session ? (
          // Not logged in
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={CustomerLoginScreen} />
          </>
        ) : isAdmin ? (
          // Admin flow
          <>
            <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
            <Stack.Screen name="AdminBikes"     component={AdminBikesScreen}     />
            <Stack.Screen name="AdminAddBike"   component={AdminAddBikeScreen}   />
            <Stack.Screen name="AdminBookings"  component={AdminBookingsScreen}  />
            <Stack.Screen name="AdminMap"       component={AdminMapScreen}       />
            <Stack.Screen name="AdminKYC"       component={AdminKYCScreen}       />
          </>
        ) : isVerified ? (
          // Verified Customer flow
          <>
            <Stack.Screen name="CustomerHome"   component={CustomerHomeScreen}   />
            <Stack.Screen name="CustomerBikeDetail" component={CustomerBikeDetailScreen} />
            <Stack.Screen name="CustomerEndRide"    component={CustomerEndRideScreen}    />
            <Stack.Screen name="CustomerVerify" component={CustomerVerifyScreen} />
          </>
        ) : (
          // Unverified Customer flow
          <>
            <Stack.Screen name="CustomerVerify" component={CustomerVerifyScreen} />
            <Stack.Screen name="CustomerHome"       component={CustomerHomeScreen}       />
            <Stack.Screen name="CustomerBikeDetail" component={CustomerBikeDetailScreen} />
            <Stack.Screen name="CustomerEndRide"    component={CustomerEndRideScreen}    />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}
