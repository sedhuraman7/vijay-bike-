import React from 'react';
import { View, Image, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export default function WelcomeScreen({ navigation }) {
  return (
    <View style={styles.container}>
      {/* Background elements if needed */}
      <View style={styles.content}>
        <Image 
          source={require('../../../assets/images/logo.png')} 
          style={styles.logo} 
          resizeMode="contain" 
        />
        <Text style={styles.title}>VIJAY BIKE RENTALS</Text>
        <Text style={styles.subtitle}>Ride Freedom. Explore Limitless.</Text>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.btnCustomer} 
          onPress={() => navigation.replace('Login', { role: 'customer' })}
        >
          <Text style={styles.btnCustomerText}>CUSTOMER LOGIN</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.btnAdmin} 
          onPress={() => navigation.replace('Login', { role: 'admin' })}
        >
          <Text style={styles.btnAdminText}>ADMIN PORTAL</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'space-between',
    padding: 24,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 250,
    height: 250,
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0A2540',
    textAlign: 'center',
    letterSpacing: 1,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#D99F2A', // Golden yellow from the logo
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  buttonContainer: {
    width: '100%',
    paddingBottom: 20,
  },
  btnCustomer: {
    backgroundColor: '#0A2540', // Dark blue from the logo
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  btnCustomerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  btnAdmin: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#0A2540',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnAdminText: {
    color: '#0A2540',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
