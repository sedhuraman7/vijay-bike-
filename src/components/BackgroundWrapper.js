import React from 'react';
import { View, ImageBackground, StyleSheet, Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export default function BackgroundWrapper({ children }) {
  return (
    <View style={styles.container}>
      <ImageBackground 
        source={require('../../assets/images/logo.png')} 
        style={styles.background}
        imageStyle={styles.imageStyle}
        resizeMode="contain"
      >
        <View style={styles.overlay}>
          {children}
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageStyle: {
    opacity: 0.1, // Faint watermark effect
    transform: [{ scale: 0.8 }], // Slightly scale down if needed
  },
  overlay: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  }
});
