import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { createAgoraRtcEngine, ChannelProfileType, ClientRoleType } from 'react-native-agora';
import { Colors } from '../../utils/colors';
import api from '../../services/api';

export default function IncomingSupportCallScreen({ navigation, route }) {
  const { call_id, channel_name, caller_name } = route.params || {};
  const [callState, setCallState] = useState('ringing'); // ringing | connecting | connected
  const [muted, setMuted] = useState(false);
  const engineRef = useRef(null);

  useEffect(() => {
    return () => { cleanup(); };
  }, []);

  const cleanup = () => {
    try {
      engineRef.current?.leaveChannel();
      engineRef.current?.release();
      engineRef.current = null;
    } catch (e) {}
  };

  const handleAnswer = async () => {
    setCallState('connecting');
    try {
      // 1. Ask backend for our token (same channel as admin)
      const res = await api.post(`/support-calls/${call_id}/answer`);
      const { app_id, token, uid } = res.data;

      // 2. Init Agora
      const engine = createAgoraRtcEngine();
      engine.initialize({ appId: app_id });
      engineRef.current = engine;

      engine.addListener('onJoinChannelSuccess', () => setCallState('connected'));
      engine.addListener('onUserOffline', () => {
        Alert.alert('Call ended', 'The support agent has hung up.');
        cleanup();
        navigation.goBack();
      });

      await engine.enableAudio();
      await engine.setChannelProfile(ChannelProfileType.ChannelProfileCommunication);
      await engine.setClientRole(ClientRoleType.ClientRoleBroadcaster);
      await engine.joinChannel(token, channel_name, uid, {
        channelProfile: ChannelProfileType.ChannelProfileCommunication,
        clientRoleType: ClientRoleType.ClientRoleBroadcaster,
      });
    } catch (err) {
      console.error('Answer error:', err);
      Alert.alert('Error', 'Could not join the call.');
      setCallState('ringing');
    }
  };

  const handleDecline = async () => {
    try { await api.post(`/support-calls/${call_id}/decline`).catch(() => {}); } catch (e) {}
    navigation.goBack();
  };

  const handleEnd = async () => {
    try { await api.post(`/support-calls/${call_id}/end`).catch(() => {}); } catch (e) {}
    cleanup();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Icon name="headset" size={48} color={Colors.white} />
        <Text style={styles.callerName}>{caller_name || 'Gas Mtaani Support'}</Text>
        <Text style={styles.callType}>
          {callState === 'ringing' && 'Incoming call…'}
          {callState === 'connecting' && 'Connecting…'}
          {callState === 'connected' && 'In call'}
        </Text>
      </View>

      <View style={styles.actions}>
        {callState === 'ringing' && (
          <>
            <TouchableOpacity style={[styles.btn, styles.btnDecline]} onPress={handleDecline}>
              <Icon name="phone-hangup" size={32} color={Colors.white} />
              <Text style={styles.btnLabel}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnAnswer]} onPress={handleAnswer}>
              <Icon name="phone" size={32} color={Colors.white} />
              <Text style={styles.btnLabel}>Answer</Text>
            </TouchableOpacity>
          </>
        )}

        {callState === 'connected' && (
          <>
            <TouchableOpacity
              style={[styles.btn, muted ? styles.btnDecline : styles.btnNeutral]}
              onPress={() => setMuted(!muted)}>
              <Icon name={muted ? 'microphone-off' : 'microphone'} size={32} color={Colors.white} />
              <Text style={styles.btnLabel}>{muted ? 'Unmute' : 'Mute'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnDecline]} onPress={handleEnd}>
              <Icon name="phone-hangup" size={32} color={Colors.white} />
              <Text style={styles.btnLabel}>End</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.primary },
  header: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  callerName: { fontSize: 26, fontWeight: 'bold', color: Colors.white, marginTop: 20 },
  callType: { fontSize: 15, color: Colors.white, opacity: 0.8, marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: 60, paddingHorizontal: 20 },
  btn: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center' },
  btnAnswer: { backgroundColor: '#2E7D32' },
  btnDecline: { backgroundColor: '#C62828' },
  btnNeutral: { backgroundColor: '#455A64' },
  btnLabel: { color: Colors.white, marginTop: 8, fontSize: 13, fontWeight: '600' },
});