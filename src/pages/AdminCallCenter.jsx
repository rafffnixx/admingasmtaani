// 📁 gas-mtaani-admin/src/pages/AdminCallCenter.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, Chip, CircularProgress, Avatar,
  Alert,
} from '@mui/material';
import { Phone, Person, Storefront, CallEnd, Mic, MicOff } from '@mui/icons-material';
import AgoraRTC from 'agora-rtc-sdk-ng';
import { Colors } from '../utils/colors';

const API = 'https://gas-mtaani-backend.onrender.com/api';
const RING_TIMEOUT_MS = 45000;
const POLL_INTERVAL_MS = 2000;

const getToken = () => localStorage.getItem('admin_token') || localStorage.getItem('token');

async function authFetch(path, options = {}) {
  try {
    const res = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
        ...(options.headers || {}),
      },
    });
    let data = null;
    try {
      data = await res.json();
    } catch {}
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: { error: 'Network error' } };
  }
}

export default function AdminCallCenter() {
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);

  const [callingId, setCallingId] = useState(null);
  const [notice, setNotice] = useState(null); // { severity, message }
  const [activeCall, setActiveCall] = useState(null); // { callId, userId, name }
  const [phase, setPhase] = useState('idle'); // idle | ringing | answered | connected
  const [pushStatus, setPushStatus] = useState(null);
  const [isMuted, setIsMuted] = useState(false);

  const clientRef = useRef(null);
  const localTrackRef = useRef(null);
  const ringtoneRef = useRef(null);
  const callRef = useRef({ callId: null, pollTimer: null, ringTimer: null });
  const finishedRef = useRef(true);

  // ---------- Ringtone ----------
  const startRingtone = useCallback(() => {
    if (!ringtoneRef.current) return;
    ringtoneRef.current.currentTime = 0;
    ringtoneRef.current.play().catch(() => {
      // Autoplay may be blocked until the admin interacts. The call still works.
    });
  }, []);

  const stopRingtone = useCallback(() => {
    if (ringtoneRef.current) ringtoneRef.current.pause();
  }, []);

  // ---------- Finish / clean up a call ----------
  const finishCall = useCallback(async ({ message = null, severity = 'info', notifyServer = true } = {}) => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    const { callId, pollTimer, ringTimer } = callRef.current;
    if (pollTimer) clearInterval(pollTimer);
    if (ringTimer) clearTimeout(ringTimer);
    callRef.current = { callId: null, pollTimer: null, ringTimer: null };

    stopRingtone();

    if (localTrackRef.current) {
      try {
        localTrackRef.current.stop();
        localTrackRef.current.close();
      } catch {}
      localTrackRef.current = null;
    }

    try {
      await clientRef.current?.leave();
    } catch {}

    if (notifyServer && callId) {
      await authFetch(`/admin/support-calls/${callId}/end`, { method: 'POST' });
    }

    setActiveCall(null);
    setCallingId(null);
    setPhase('idle');
    setPushStatus(null);
    setIsMuted(false);

    if (message) setNotice({ severity, message });
  }, [stopRingtone]);

  // ---------- Agora client: created once, events bound once ----------
  const handleRemotePublished = useCallback(async (user, mediaType) => {
    try {
      await clientRef.current.subscribe(user, mediaType);
      if (mediaType === 'audio') {
        user.audioTrack.play(); // This is what makes the user's voice audible to the admin.
        stopRingtone();
        setPhase('connected');
      }
    } catch (err) {
      console.error('Subscribe failed:', err);
    }
  }, [stopRingtone]);

  const handleRemoteLeft = useCallback(() => {
    finishCall({ message: 'The user left the call.', severity: 'info', notifyServer: true });
  }, [finishCall]);

  useEffect(() => {
    const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
    clientRef.current = client;
    client.on('user-published', handleRemotePublished);
    client.on('user-left', handleRemoteLeft);

    ringtoneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    ringtoneRef.current.loop = true;

    fetchData();

    return () => {
      if (callRef.current.callId) {
        finishCall({ notifyServer: true });
      }
      client.removeAllListeners?.();
      if (ringtoneRef.current) ringtoneRef.current.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Directory and history ----------
  const fetchData = async () => {
    setLoading(true);
    try {
      const [agentsRes, customersRes, historyRes] = await Promise.all([
        authFetch('/admin/agents'),
        authFetch('/admin/customers'),
        authFetch('/agora/history'),
      ]);

      const agentList = Array.isArray(agentsRes.data) ? agentsRes.data : agentsRes.data?.data || [];
      const customerList = Array.isArray(customersRes.data) ? customersRes.data : customersRes.data?.data || [];

      setUsers([
        ...agentList.map((a) => ({ ...a, role: 'agent', name: a.business_name || a.full_name })),
        ...customerList.map((c) => ({ ...c, role: 'customer', name: c.full_name })),
      ]);
      setHistory(Array.isArray(historyRes.data) ? historyRes.data : []);
    } catch (err) {
      console.error('Failed to fetch data', err);
    } finally {
      setLoading(false);
    }
  };

  // ---------- Place a call ----------
  const handleCall = async (user) => {
    if (activeCall || callingId) return;

    setNotice(null);
    setCallingId(user.id);
    setPhase('ringing');
    setPushStatus('pending');
    finishedRef.current = false;
    startRingtone();

    const ring = await authFetch('/agora/admin-call/ring', {
      method: 'POST',
      body: JSON.stringify({ target_user_id: user.id }),
    });

    if (!ring.ok || !ring.data?.success) {
      finishedRef.current = true;
      stopRingtone();
      setCallingId(null);
      setPhase('idle');
      setPushStatus(null);

      const msg =
        ring.status === 409
          ? `${user.name} is already on another call.`
          : ring.data?.error || 'Could not start the call. Check your network.';
      setNotice({ severity: 'error', message: msg });
      return;
    }

    const { call_id, app_id, channel_name, token: agoraToken, uid } = ring.data;
    callRef.current.callId = call_id;
    setActiveCall({ callId: call_id, userId: user.id, name: user.name });

    try {
      await clientRef.current.join(app_id, channel_name, agoraToken, uid);
      localTrackRef.current = await AgoraRTC.createMicrophoneAudioTrack();
      await clientRef.current.publish([localTrackRef.current]);
    } catch (err) {
      console.error('Join or publish failed:', err);
      finishCall({
        message: 'Could not connect audio. Please try again.',
        severity: 'error',
        notifyServer: true,
      });
      return;
    }

    // Poll the server for push delivery and whether the user answered or hung up.
    callRef.current.pollTimer = setInterval(async () => {
      const st = await authFetch(`/admin/support-calls/${call_id}/status`);
      if (!st.ok || !st.data) return;

      setPushStatus(st.data.push_status);

      if (st.data.status === 'answered') {
        stopRingtone();
        setPhase((p) => (p === 'ringing' ? 'answered' : p));
      } else if (st.data.status === 'ended') {
        finishCall({ message: 'Call ended.', notifyServer: false });
      } else if (st.data.status === 'missed') {
        finishCall({ message: `${user.name} did not answer.`, notifyServer: true });
      }
    }, POLL_INTERVAL_MS);

    // No answer within the timeout: end the ring so the user is not busy forever.
    callRef.current.ringTimer = setTimeout(() => {
      setPhase((p) => {
        if (p === 'ringing') {
          finishCall({ message: `${user.name} did not answer.`, notifyServer: true });
        }
        return p;
      });
    }, RING_TIMEOUT_MS);
  };

  // ---------- Manual end ----------
  const handleEndCall = () => {
    finishCall({ notifyServer: true });
  };

  // ---------- Mute ----------
  const toggleMute = async () => {
    const track = localTrackRef.current;
    if (!track) return;
    const next = !isMuted;
    await track.setEnabled(!next);
    setIsMuted(next);
  };

  // ---------- Status text ----------
  const statusText = () => {
    if (phase === 'connected') return `Connected to ${activeCall?.name}. Speak into your mic.`;
    if (phase === 'answered') return `${activeCall?.name} answered. Connecting audio...`;
    if (pushStatus === 'failed') return 'Push failed. They may need to reopen the app.';
    if (pushStatus === 'delivered') return 'Push delivered. Waiting for them to answer...';
    return 'Sending push...';
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" fontWeight="bold" mb={3}>Call Center</Typography>

      {notice && (
        <Alert severity={notice.severity} sx={{ mb: 3 }} onClose={() => setNotice(null)}>
          {notice.message}
        </Alert>
      )}

      {activeCall && (
        <Paper
          sx={{
            p: 2, mb: 3,
            bgcolor: phase === 'connected' ? '#E8F5E9' : '#FFF8E1',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}
        >
          <Box>
            <Typography
              variant="h6"
              color={phase === 'connected' ? 'success.main' : 'warning.main'}
            >
              {phase === 'connected'
                ? `Connected to ${activeCall.name}`
                : `Ringing ${activeCall.name}...`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {statusText()}
            </Typography>
          </Box>
          <Box display="flex" gap={1}>
            <Button
              variant="outlined"
              onClick={toggleMute}
              disabled={phase !== 'connected'}
              startIcon={isMuted ? <MicOff /> : <Mic />}
            >
              {isMuted ? 'Unmute' : 'Mute'}
            </Button>
            <Button variant="contained" color="error" startIcon={<CallEnd />} onClick={handleEndCall}>
              End Call
            </Button>
          </Box>
        </Paper>
      )}

      <Tabs
        value={tabValue}
        onChange={(e, v) => setTabValue(v)}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label="Directory" />
        <Tab label="Call History" />
      </Tabs>

      {tabValue === 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead sx={{ bgcolor: Colors.gray[50] }}>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell align="center">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((user) => (
                <TableRow key={`${user.role}-${user.id}`} hover>
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={1.5}>
                      <Avatar
                        sx={{
                          bgcolor: user.role === 'agent' ? Colors.primary : '#3B82F6',
                          width: 32, height: 32,
                        }}
                      >
                        {user.role === 'agent' ? <Storefront fontSize="small" /> : <Person fontSize="small" />}
                      </Avatar>
                      <Typography fontWeight={500}>{user.name}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={user.role.toUpperCase()}
                      color={user.role === 'agent' ? 'warning' : 'info'}
                    />
                  </TableCell>
                  <TableCell>{user.phone_number}</TableCell>
                  <TableCell align="center">
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={
                        callingId === user.id
                          ? <CircularProgress size={16} color="inherit" />
                          : <Phone />
                      }
                      disabled={callingId === user.id || activeCall !== null}
                      onClick={() => handleCall(user)}
                      sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}
                    >
                      {callingId === user.id ? 'Ringing...' : 'Call'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tabValue === 1 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead sx={{ bgcolor: Colors.gray[50] }}>
              <TableRow>
                <TableCell>Date / Time</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Duration</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">No call history found.</TableCell>
                </TableRow>
              ) : (
                history.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell>{new Date(log.created_at).toLocaleString()}</TableCell>
                    <TableCell>{log.callee_name || log.caller_name}</TableCell>
                    <TableCell>{log.order_id ? 'Order Call' : 'Support Call'}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={(log.status || '').toUpperCase()}
                        color={
                          log.status === 'ended' ? 'default'
                          : log.status === 'answered' ? 'success'
                          : 'warning'
                        }
                      />
                    </TableCell>
                    <TableCell>{log.duration_seconds ? `${log.duration_seconds}s` : '-'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}