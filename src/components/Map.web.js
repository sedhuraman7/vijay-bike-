import React from 'react';
import { View, Text } from 'react-native';

export const MapView = (props) => (
  <View style={[{ backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center' }, props.style]}>
    <Text style={{ color: '#888' }}>Map View is not supported on Web</Text>
  </View>
);

export const Marker = () => null;
