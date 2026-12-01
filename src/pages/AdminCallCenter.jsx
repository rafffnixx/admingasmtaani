// 📁 gas-mtaani-admin/src/pages/AdminCallCenter.jsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, Chip, CircularProgress, Avatar,
  Alert
} from '@mui/material';
import { Phone, Person, Storefront, CallEnd, Mic, MicOff } from '@mui/icons-material';
import { Colors } from '../utils/colors';
import AgoraRTC from 'agora-rtc-sdk-ng';

const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });

export default function AdminCallCenter() {
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [callingId, setCallingId] = useState(null);
  const [callError, setCallError] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [userJoined, setUserJoined] = useState(false);
  const [pushStatus, setPushStatus] = useState(null);

  const ringtoneRef = useRef(null);
  const localAudioTrackRef = useRef(null);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    fetchData();
    ringtoneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    ringtoneRef.current.loop = true;

    return () => {
      if (ringtoneRef.current) ringtoneRef.current.pause();
      if (localAudioTrackRef.current) localAudioTrackRef.current.close();
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      client.leave();
    };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
      
      const [agentsRes, customersRes, historyRes] = await Promise.all([
        fetch('https://gas-mtaani-backend.onrender.com/api/admin/agents', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).catch(() => []),
        fetch('https://gas-mtaani-backend.onrender.com/api/admin/customers', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).catch(() => []),
        fetch('https://gas-mtaani-backend.onrender.com/api/agora/history', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).catch(() => [])
      ]);

      const combinedUsers = [
        ...(Array.isArray(agentsRes) ? agentsRes : agentsRes.data || []).map(a => ({ ...a, role: 'agent', name: a.business_name || a.full_name })),
        ...(Array.isArray(customersRes) ? customersRes : customersRes.data || []).map(c => ({ ...c, role: 'customer', name: c.full_name }))
      ];

      setUsers(combinedUsers);
      setHistory(Array.isArray(historyRes) ? historyRes : []);

    } catch (err) {
      console.error('Failed to fetch data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCall = async (userId, userName) => {
    setCallingId(userId);
    setCallError(null);
    setUserJoined(false);
    setPushStatus('sending');
    
    if (ringtoneRef.current) {
      ringtoneRef.current.play().catch(e => console.log('Audio blocked:', e));
    }

    try {
      const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
      const res = await fetch('https://gas-mtaani-backend.onrender.com/api/agora/admin-call/ring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ target_user_id: userId })
      });
      const data = await res.json();
      
      if (data.success) {
        await client.join(data.app_id, data.channel_name, data.token, data.uid);
        localAudioTrackRef.current = await AgoraRTC.createMicrophoneAudioTrack();
        await client.publish([localAudioTrackRef.current]);

        setActiveCall({ userId, callId: data.call_id, name: userName });
        setIsMuted(false);

        // Poll for push delivery and user answer
        pollIntervalRef.current = setInterval(async () => {
          try {
            // Check push delivery
            const pushRes = await fetch(
              `https://gas-mtaani-backend.onrender.com/api/agora/support-calls/${data.call_id}/push-status`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const pushData = await pushRes.json();
            setPushStatus(pushData.push_status);

            // Check if user answered
            const statusRes = await fetch(
              `https://gas-mtaani-backend.onrender.com/api/agora/support-calls/${data.call_id}/channel-status`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const statusData = await statusRes.json();
            
            if (statusData.user_joined) {
              setUserJoined(true);
              if (ringtoneRef.current) ringtoneRef.current.pause();
              clearInterval(pollIntervalRef.current);
            }
          } catch (e) {}
        }, 3000);
      } else {
        if (ringtoneRef.current) ringtoneRef.current.pause();
        setCallError(data.error);
        setCallingId(null);
        setPushStatus(null);
      }
    } catch (err) {
      if (ringtoneRef.current) ringtoneRef.current.pause();
      setCallError('Error making call. Check your network.');
      setCallingId(null);
      setPushStatus(null);
    }
  };

  const handleEndCall = async () => {
    if (ringtoneRef.current) ringtoneRef.current.pause();
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (localAudioTrackRef.current) {
      localAudioTrackRef.current.stop();
      localAudioTrackRef.current.close();
    }
    await client.leave();

    if (activeCall) {
      try {
        const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
        await fetch(`https://gas-mtaani-backend.onrender.com/api/agora/support-calls/${activeCall.callId}/end`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (e) {}
    }
    setActiveCall(null);
    setCallingId(null);
    setUserJoined(false);
    setPushStatus(null);
  };

  const toggleMute = () => {
    if (localAudioTrackRef.current) {
      localAudioTrackRef.current.setEnabled(isMuted);
      setIsMuted(!isMuted);
    }
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  }

  return (
    <Box>
      <Typography variant="h4" fontWeight="bold" mb={3}>Call Center</Typography>
      
      {callError && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setCallError(null)}>
          {callError}
        </Alert>
      )}

      {activeCall && (
        <Paper sx={{ p: 2, mb: 3, bgcolor: userJoined ? '#E8F5E9' : '#FFF8E1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6" color={userJoined ? 'success.main' : 'warning.main'}>
              {userJoined ? `Connected to ${activeCall.name}` : `Ringing ${activeCall.name}...`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {userJoined 
                ? 'Speak into your mic.' 
                : pushStatus === 'delivered' 
                  ? '✅ Push delivered. Waiting for them to answer...'
                  : pushStatus === 'failed'
                    ? '❌ Push failed. They may need to reopen the app.'
                    : pushStatus === 'pending'
                      ? '⏳ Push is being delivered...'
                      : '📤 Sending push...'
              }
            </Typography>
          </Box>
          <Box display="flex" gap={1}>
            <Button 
              variant="outlined" 
              onClick={toggleMute} 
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

      <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)} sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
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
                <TableRow key={user.id} hover>
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={1.5}>
                      <Avatar sx={{ bgcolor: user.role === 'agent' ? Colors.primary : '#3B82F6', width: 32, height: 32 }}>
                        {user.role === 'agent' ? <Storefront fontSize="small" /> : <Person fontSize="small" />}
                      </Avatar>
                      <Typography fontWeight={500}>{user.name}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={user.role.toUpperCase()} color={user.role === 'agent' ? 'warning' : 'info'} />
                  </TableCell>
                  <TableCell>{user.phone_number}</TableCell>
                  <TableCell align="center">
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={callingId === user.id ? <CircularProgress size={16} color="inherit" /> : <Phone />}
                      disabled={callingId === user.id || activeCall !== null}
                      onClick={() => handleCall(user.id, user.name)}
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
                <TableRow><TableCell colSpan={5} align="center">No call history found.</TableCell></TableRow>
              ) : (
                history.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell>{new Date(log.created_at).toLocaleString()}</TableCell>
                    <TableCell>{log.callee_name || log.caller_name}</TableCell>
                    <TableCell>{log.order_id ? 'Order Call' : 'Support Call'}</TableCell>
                    <TableCell>
                      <Chip 
                        size="small" 
                        label={log.status.toUpperCase()} 
                        color={log.status === 'ended' ? 'default' : log.status === 'answered' ? 'success' : 'warning'} 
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