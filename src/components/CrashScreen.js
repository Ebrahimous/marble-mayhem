/** CrashScreen.js: shown instead of an empty page when the game breaks. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PAPER } from '../look';
import { Button, words } from './ui';

export default class CrashScreen extends React.Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={styles.page}>
        <Text style={[words.big, { textAlign: 'center' }]} accessibilityRole="header">Something went wrong</Text>
        <Text style={[words.body, styles.text]}>Load the game again to go on. Your best scores are safe.</Text>
        <Button label="Load again" wide onPress={() => window.location.reload()} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: PAPER },
  text: { maxWidth: 300, textAlign: 'center', marginTop: 6, marginBottom: 28 },
});
