// 📁 gas-mtaani-admin/src/pages/AdminCallCenter.jsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Button, Chip, CircularProgress, Avatar, Alert, Grid,
  TextField, InputAdornment, IconButton, Tooltip, Skeleton, Snackbar,
} from '@mui/material';
import {
  Phone, Person, Storefront, CallEnd, Mic, MicOff, Search, Refresh, Close,
  CallMade, CallReceived, Inbox, FiberManualRecord, SupportAgent,
} from '@mui/icons-material';
import AgoraRTC from 'agora-rtc-sdk-ng';
import { Colors } from '../utils/colors';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */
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
    try { data = await res.json(); } catch { /* empty body */ }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'Network error' } };
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;

// Accepts [..], {data:[..]}, {history:[..]}, {calls:[..]}, {users:[..]}
const unwrap = (res) => {
  const d = res?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.history)) return d.history;
  if (Array.isArray(d?.calls)) return d.calls;
  if (Array.isArray(d?.rows)) return d.rows;
  return [];
};

const fmtDuration = (sec) => {
  const s = Math.round(num(sec));
  if (!s) return '–';
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
};

const fmtClock = (sec) => {
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const fmtDateTime = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

const timeAgo = (value) => {
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (!isFinite(s)) return '';
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

const isToday = (v) => {
  const d = new Date(v);
  return !isNaN(d) && d.toDateString() === new Date().toDateString();
};

// Normalise a history row so the UI works with whatever shape the API returns
const normalizeLog = (l) => {
  let duration = num(l.duration_seconds);
  if (!duration && l.answered_at && l.ended_at) {
    duration = Math.max(0, Math.round((new Date(l.ended_at) - new Date(l.answered_at)) / 1000));
  }
  return {
    id: l.id,
    created_at: l.created_at,
    status: String(l.status || '').toLowerCase(),
    contact: l.contact_name || l.callee_name || l.caller_name || 'Unknown',
    phone: l.contact_phone || l.callee_phone || l.caller_phone || '',
    role: String(l.contact_type || '').toLowerCase(),
    direction: l.direction || '',
    isOrder: !!l.order_id,
    duration,
  };
};

/* ------------------------------------------------------------------ */
/* Status model (same look as the Orders page)                         */
/* ------------------------------------------------------------------ */
const CALL_STATUS = {
  ringing:  { label: 'Ringing',   color: '#1D4ED8', bg: '#DBEAFE' },
  answered: { label: 'Answered',  color: '#15803D', bg: '#DCFCE7' },
  ended:    { label: 'Completed', color: '#374151', bg: '#F3F4F6' },
  missed:   { label: 'Missed',    color: '#B45309', bg: '#FEF3C7' },
  declined: { label: 'Declined',  color: '#B91C1C', bg: '#FEE2E2' },
  failed:   { label: 'Failed',    color: '#B91C1C', bg: '#FEE2E2' },
};

function StatusChip({ status }) {
  const c = CALL_STATUS[status] || { label: status || '–', color: '#374151', bg: '#F3F4F6' };
  return (
    <Chip size="small" label={c.label}
      sx={{ bgcolor: c.bg, color: c.color, fontWeight: 600, borderRadius: 1.5 }} />
  );
}

const ROLE_FILTERS = [
  { key: 'all', label: 'Everyone' },
  { key: 'agent', label: 'Agents' },
  { key: 'customer', label: 'Customers' },
];

const HISTORY_FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'answered', label: 'Answered', match: (l) => ['answered', 'ended'].includes(l.status) && l.duration > 0 },
  { key: 'missed', label: 'Missed', match: (l) => l.status === 'missed' },
  { key: 'other', label: 'Other', match: (l) => !['answered', 'ended', 'missed'].includes(l.status) },
];

/* ------------------------------------------------------------------ */
/* Summary tile                                                        */
/* ------------------------------------------------------------------ */
function Tile({ label, value, hint, accent }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, height: '100%', borderLeft: `4px solid ${accent}` }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{hint}</Typography>
    </Paper>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <TextField
      size="small" placeholder={placeholder} value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ flex: '1 1 320px', maxWidth: 520, bgcolor: '#fff' }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start"><Search sx={{ color: Colors.gray[400] }} /></InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <IconButton size="small" onClick={() => onChange('')}><Close fontSize="small" /></IconButton>
          </InputAdornment>
        ) : null,
      }}
    />
  );
}

function FilterPills({ items, value, onChange, counts }) {
  return (
    <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'flex', gap: 0.5, overflowX: 'auto' }}>
      {items.map((p) => {
        const active = value === p.key;
        return (
          <Button
            key={p.key}
            onClick={() => onChange(p.key)}
            sx={{
              flex: '0 0 auto', textTransform: 'none', borderRadius: 1.5, px: 2, py: 1,
              color: active ? '#fff' : 'text.primary',
              bgcolor: active ? Colors.primary : 'transparent',
              '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray[100] },
            }}
          >
            <Box sx={{ textAlign: 'left' }}>
              <Typography sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.1 }}>{counts[p.key] ?? 0}</Typography>
              <Typography variant="caption" sx={{ opacity: active ? 0.9 : 0.75 }}>{p.label}</Typography>
            </Box>
          </Button>
        );
      })}
    </Paper>
  );
}

function EmptyRow({ colSpan, title, text }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} align="center" sx={{ py: 8 }}>
        <Inbox sx={{ fontSize: 40, color: Colors.gray[300] }} />
        <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 600 }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{text}</Typography>
      </TableCell>
    </TableRow>
  );
}

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */
export default function AdminCallCenter() {
  const [tab, setTab] = useState('directory');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState(false);

  // directory filters
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [dirPage, setDirPage] = useState(0);
  const [dirRows, setDirRows] = useState(10);

  // history filters
  const [histFilter, setHistFilter] = useState('all');
  const [histSearch, setHistSearch] = useState('');
  const [histPage, setHistPage] = useState(0);
  const [histRows, setHistRows] = useState(10);

  // call state
  const [callingId, setCallingId] = useState(null);
  const [activeCall, setActiveCall] = useState(null); // { callId, userId, name, role }
  const [phase, setPhase] = useState('idle'); // idle | ringing | answered | connected
  const [pushStatus, setPushStatus] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState(null); // { severity, message }

  const clientRef = useRef(null);
  const localTrackRef = useRef(null);
  const ringtoneRef = useRef(null);
  const callRef = useRef({ callId: null, pollTimer: null, ringTimer: null });
  const finishedRef = useRef(true);
  const phaseRef = useRef('idle');

  useEffect(() => { phaseRef.current = phase; }, [phase]);

  /* ---------- data ---------- */
  const fetchHistory = useCallback(async () => {
    // Admin endpoint first, then the old mobile-style endpoint as a fallback
    let res = await authFetch('/admin/support-calls/history');
    if (!res.ok) res = await authFetch('/agora/history');
    if (!res.ok) {
      setHistoryError(true);
      return;
    }
    setHistoryError(false);
    setHistory(unwrap(res).map(normalizeLog));
  }, []);

  const fetchUsers = useCallback(async () => {
    const [agentsRes, customersRes] = await Promise.all([
      authFetch('/admin/agents'),
      authFetch('/admin/customers'),
    ]);
    const agents = unwrap(agentsRes)
      .filter((a) => a.is_approved !== false && a.is_active !== false)
      .map((a) => ({ ...a, role: 'agent', name: a.business_name || a.full_name || 'Agent' }));
    const customers = unwrap(customersRes)
      .filter((c) => c.is_active !== false)
      .map((c) => ({ ...c, role: 'customer', name: c.full_name || 'Customer' }));
    setUsers([...agents, ...customers]);
  }, []);

  const loadAll = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      await Promise.all([fetchUsers(), fetchHistory()]);
    } catch (err) {
      console.error('Failed to load call center data', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchUsers, fetchHistory]);

  /* ---------- ringtone ---------- */
  const startRingtone = useCallback(() => {
    if (!ringtoneRef.current) return;
    ringtoneRef.current.currentTime = 0;
    ringtoneRef.current.play().catch(() => { /* autoplay may be blocked */ });
  }, []);

  const stopRingtone = useCallback(() => {
    if (ringtoneRef.current) ringtoneRef.current.pause();
  }, []);

  /* ---------- finish / clean up ---------- */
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
      } catch { /* already closed */ }
      localTrackRef.current = null;
    }

    try { await clientRef.current?.leave(); } catch { /* not joined */ }

    if (notifyServer && callId) {
      await authFetch(`/admin/support-calls/${callId}/end`, { method: 'POST' });
    }

    setActiveCall(null);
    setCallingId(null);
    setPhase('idle');
    setPushStatus(null);
    setIsMuted(false);
    setSeconds(0);

    if (message) setNotice({ severity, message });

    // Give the server a moment to write the final status, then refresh history
    setTimeout(() => { fetchHistory(); }, 800);
  }, [stopRingtone, fetchHistory]);

  /* ---------- Agora client: created once ---------- */
  const handleRemotePublished = useCallback(async (user, mediaType) => {
    try {
      await clientRef.current.subscribe(user, mediaType);
      if (mediaType === 'audio') {
        user.audioTrack.play();
        stopRingtone();
        setPhase('connected');
      }
    } catch (err) {
      console.error('Subscribe failed:', err);
    }
  }, [stopRingtone]);

  const handleRemoteLeft = useCallback(() => {
    finishCall({ message: 'The other person left the call.', severity: 'info', notifyServer: true });
  }, [finishCall]);

  useEffect(() => {
    const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
    clientRef.current = client;
    client.on('user-published', handleRemotePublished);
    client.on('user-left', handleRemoteLeft);

    ringtoneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    ringtoneRef.current.loop = true;

    loadAll();

    return () => {
      if (callRef.current.callId) finishCall({ notifyServer: true });
      client.removeAllListeners?.();
      if (ringtoneRef.current) ringtoneRef.current.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Call timer, runs only while connected
  useEffect(() => {
    if (phase !== 'connected') return undefined;
    setSeconds(0);
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Reset paging when filters change
  useEffect(() => { setDirPage(0); }, [roleFilter, search, dirRows]);
  useEffect(() => { setHistPage(0); }, [histFilter, histSearch, histRows]);

  /* ---------- place a call ---------- */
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
      setNotice({
        severity: 'error',
        message:
          ring.status === 409
            ? `${user.name} is already on another call.`
            : ring.data?.error || 'Could not start the call. Check your network.',
      });
      return;
    }

    const { call_id, app_id, channel_name, token: agoraToken, uid } = ring.data;
    callRef.current.callId = call_id;
    setActiveCall({ callId: call_id, userId: user.id, name: user.name, role: user.role });

    try {
      await clientRef.current.join(app_id, channel_name, agoraToken, uid);
      localTrackRef.current = await AgoraRTC.createMicrophoneAudioTrack();
      await clientRef.current.publish([localTrackRef.current]);
    } catch (err) {
      console.error('Join or publish failed:', err);
      finishCall({
        message: 'Could not connect audio. Allow microphone access and try again.',
        severity: 'error',
        notifyServer: true,
      });
      return;
    }

    // Poll push delivery and whether the other side answered or hung up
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

    // No answer in time: end the ring so the user is not left busy
    callRef.current.ringTimer = setTimeout(() => {
      if (phaseRef.current === 'ringing') {
        finishCall({ message: `${user.name} did not answer.`, severity: 'warning', notifyServer: true });
      }
    }, RING_TIMEOUT_MS);
  };

  const handleEndCall = () => finishCall({ notifyServer: true });

  const toggleMute = async () => {
    const track = localTrackRef.current;
    if (!track) return;
    const next = !isMuted;
    await track.setEnabled(!next);
    setIsMuted(next);
  };

  const statusText = () => {
    if (phase === 'connected') return 'Speak into your microphone.';
    if (phase === 'answered') return 'Answered. Connecting audio…';
    if (pushStatus === 'failed') return 'Push failed. They may need to reopen the app.';
    if (pushStatus === 'delivered') return 'Push delivered. Waiting for them to answer…';
    return 'Sending push notification…';
  };

  /* ---------- derived ---------- */
  const dirCounts = useMemo(() => ({
    all: users.length,
    agent: users.filter((u) => u.role === 'agent').length,
    customer: users.filter((u) => u.role === 'customer').length,
  }), [users]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!term) return true;
      return (
        u.name?.toLowerCase().includes(term) ||
        u.full_name?.toLowerCase().includes(term) ||
        String(u.phone_number || '').includes(term)
      );
    });
  }, [users, roleFilter, search]);

  const histCounts = useMemo(() => {
    const c = {};
    HISTORY_FILTERS.forEach((f) => { c[f.key] = history.filter(f.match).length; });
    return c;
  }, [history]);

  const filteredHistory = useMemo(() => {
    const def = HISTORY_FILTERS.find((f) => f.key === histFilter) || HISTORY_FILTERS[0];
    const term = histSearch.trim().toLowerCase();
    return history.filter((l) => {
      if (!def.match(l)) return false;
      if (!term) return true;
      return l.contact.toLowerCase().includes(term) || l.phone.includes(term);
    });
  }, [history, histFilter, histSearch]);

  const summary = useMemo(() => {
    const today = history.filter((l) => isToday(l.created_at));
    const talked = history.filter((l) => l.duration > 0);
    const avg = talked.length ? talked.reduce((s, l) => s + l.duration, 0) / talked.length : 0;
    return {
      todayCount: today.length,
      answeredToday: today.filter((l) => l.duration > 0).length,
      missedToday: today.filter((l) => l.status === 'missed').length,
      avg,
    };
  }, [history]);

  const dirPageRows = filteredUsers.slice(dirPage * dirRows, dirPage * dirRows + dirRows);
  const histPageRows = filteredHistory.slice(histPage * histRows, histPage * histRows + histRows);
  const inCall = activeCall !== null;
  const connected = phase === 'connected';

  /* ---------- render ---------- */
  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={260} height={48} />
        <Grid container spacing={2} sx={{ my: 2 }}>
          {[0, 1, 2, 3].map((i) => (
            <Grid item xs={6} md={3} key={i}><Skeleton variant="rounded" height={104} /></Grid>
          ))}
        </Grid>
        <Skeleton variant="rounded" height={420} />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Call center</Typography>
          <Typography variant="body2" color="text.secondary">
            {inCall
              ? connected ? `On a call with ${activeCall.name}` : `Calling ${activeCall.name}…`
              : 'Call any agent or customer straight from your browser'}
          </Typography>
        </Box>
        <Tooltip title="Refresh directory and history">
          <span>
            <IconButton onClick={() => loadAll(true)} disabled={refreshing || inCall}>
              {refreshing ? <CircularProgress size={20} /> : <Refresh />}
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      {/* Active call panel */}
      {inCall && (
        <Paper
          variant="outlined"
          sx={{
            p: 2.5, mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexWrap: 'wrap', gap: 2,
            borderLeft: `4px solid ${connected ? '#16A34A' : '#D97706'}`,
            bgcolor: connected ? '#F0FDF4' : '#FFFBEB',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <Avatar sx={{ width: 52, height: 52, bgcolor: activeCall.role === 'agent' ? Colors.primary : '#3B82F6' }}>
                {activeCall.role === 'agent' ? <Storefront /> : <Person />}
              </Avatar>
              {!connected && (
                <Box sx={{
                  position: 'absolute', inset: -6, borderRadius: '50%', border: '2px solid #D97706',
                  animation: 'ringPulse 1.4s ease-out infinite',
                  '@keyframes ringPulse': {
                    '0%': { transform: 'scale(.9)', opacity: 0.8 },
                    '100%': { transform: 'scale(1.3)', opacity: 0 },
                  },
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                }} />
              )}
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{activeCall.name}</Typography>
              <Typography variant="body2" color="text.secondary">{statusText()}</Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {connected && (
              <Typography sx={{ fontWeight: 700, fontSize: 24, fontVariantNumeric: 'tabular-nums', mr: 1 }}>
                {fmtClock(seconds)}
              </Typography>
            )}
            <Button
              variant="outlined" onClick={toggleMute} disabled={!connected}
              startIcon={isMuted ? <MicOff /> : <Mic />}
            >
              {isMuted ? 'Unmute' : 'Mute'}
            </Button>
            <Button variant="contained" color="error" startIcon={<CallEnd />} onClick={handleEndCall}>
              End call
            </Button>
          </Box>
        </Paper>
      )}

      {/* Summary */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Tile label="Calls today" value={summary.todayCount} hint="Incoming and outgoing" accent={Colors.primary} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Answered today" value={summary.answeredToday} hint="Calls with talk time" accent="#16A34A" />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Missed today" value={summary.missedToday}
            hint={summary.missedToday ? 'Worth a call back' : 'Nothing missed'}
            accent={summary.missedToday ? '#D97706' : Colors.gray[300]} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Average talk time" value={fmtDuration(summary.avg)} hint="Across all answered calls" accent="#2563EB" />
        </Grid>
      </Grid>

      {/* Tabs as pills */}
      <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'inline-flex', gap: 0.5 }}>
        {[
          { key: 'directory', label: 'Directory', count: users.length },
          { key: 'history', label: 'Call history', count: history.length },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <Button key={t.key} onClick={() => setTab(t.key)}
              sx={{
                textTransform: 'none', borderRadius: 1.5, px: 2.5, py: 1,
                color: active ? '#fff' : 'text.primary',
                bgcolor: active ? Colors.primary : 'transparent',
                '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray[100] },
              }}>
              {t.label}
              <Box component="span" sx={{ ml: 1, opacity: 0.75, fontWeight: 400 }}>{t.count}</Box>
            </Button>
          );
        })}
      </Paper>

      {notice && (
        <Snackbar
          open autoHideDuration={5000}
          onClose={() => setNotice(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert severity={notice.severity} variant="filled" onClose={() => setNotice(null)}>
            {notice.message}
          </Alert>
        </Snackbar>
      )}

      {/* ---------------- Directory ---------------- */}
      {tab === 'directory' && (
        <>
          <FilterPills items={ROLE_FILTERS} value={roleFilter} onChange={setRoleFilter} counts={dirCounts} />
          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
            <SearchBox value={search} onChange={setSearch} placeholder="Search name or phone number" />
            {(roleFilter !== 'all' || search) && (
              <Button onClick={() => { setRoleFilter('all'); setSearch(''); }}>Clear filters</Button>
            )}
          </Box>

          <TableContainer component={Paper} variant="outlined">
            <Table sx={{ minWidth: 640 }}>
              <TableHead sx={{ bgcolor: Colors.gray[50] }}>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {dirPageRows.map((u) => {
                  const calling = callingId === u.id;
                  return (
                    <TableRow key={`${u.role}-${u.id}`} hover sx={{ '& td': { borderBottomColor: Colors.gray[100] } }}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ width: 34, height: 34, bgcolor: u.role === 'agent' ? Colors.primary : '#3B82F6' }}>
                            {u.role === 'agent' ? <Storefront fontSize="small" /> : <Person fontSize="small" />}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>{u.name}</Typography>
                            {u.role === 'agent' && u.full_name && u.full_name !== u.name && (
                              <Typography variant="caption" color="text.secondary">{u.full_name}</Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip size="small" label={u.role === 'agent' ? 'Agent' : 'Customer'}
                            sx={{
                              fontWeight: 600, borderRadius: 1.5,
                              bgcolor: u.role === 'agent' ? '#FEF3C7' : '#DBEAFE',
                              color: u.role === 'agent' ? '#B45309' : '#1D4ED8',
                            }} />
                          {u.role === 'agent' && (
                            <Tooltip title={u.is_online ? 'Online' : 'Offline'}>
                              <FiberManualRecord sx={{ fontSize: 10, color: u.is_online ? '#16A34A' : Colors.gray[300] }} />
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>{u.phone_number || '–'}</TableCell>
                      <TableCell align="right">
                        <Button
                          variant="contained" size="small"
                          startIcon={calling ? <CircularProgress size={16} color="inherit" /> : <Phone />}
                          disabled={inCall || !!callingId}
                          onClick={() => handleCall(u)}
                          sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}
                        >
                          {calling ? 'Calling…' : 'Call'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {dirPageRows.length === 0 && (
                  <EmptyRow colSpan={4}
                    title={users.length === 0 ? 'No one to call yet' : 'No one matches these filters'}
                    text={users.length === 0 ? 'Approved agents and active customers appear here.' : 'Try a different role or clear the search.'} />
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div" count={filteredUsers.length} page={dirPage}
              onPageChange={(_, p) => setDirPage(p)}
              rowsPerPage={dirRows} rowsPerPageOptions={[10, 25, 50]}
              onRowsPerPageChange={(e) => setDirRows(parseInt(e.target.value, 10))}
            />
          </TableContainer>
        </>
      )}

      {/* ---------------- History ---------------- */}
      {tab === 'history' && (
        <>
          {historyError && (
            <Alert severity="error" sx={{ mb: 2 }}
              action={<Button size="small" onClick={() => fetchHistory()}>Retry</Button>}>
              Could not load call history. Check your connection and try again.
            </Alert>
          )}

          <FilterPills items={HISTORY_FILTERS} value={histFilter} onChange={setHistFilter} counts={histCounts} />
          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
            <SearchBox value={histSearch} onChange={setHistSearch} placeholder="Search contact or phone number" />
            {(histFilter !== 'all' || histSearch) && (
              <Button onClick={() => { setHistFilter('all'); setHistSearch(''); }}>Clear filters</Button>
            )}
          </Box>

          <TableContainer component={Paper} variant="outlined">
            <Table sx={{ minWidth: 760 }}>
              <TableHead sx={{ bgcolor: Colors.gray[50] }}>
                <TableRow>
                  <TableCell>Contact</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Talk time</TableCell>
                  <TableCell align="right">When</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {histPageRows.map((l) => {
                  const outgoing = l.direction === 'outgoing';
                  const incoming = l.direction === 'incoming';
                  return (
                    <TableRow key={l.id} hover sx={{ '& td': { borderBottomColor: Colors.gray[100] } }}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ width: 34, height: 34, bgcolor: l.role === 'agent' ? Colors.primary : '#3B82F6' }}>
                            {l.role === 'agent' ? <Storefront fontSize="small" /> : <Person fontSize="small" />}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>{l.contact}</Typography>
                            <Typography variant="caption" color="text.secondary">{l.phone}</Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          {outgoing && <CallMade sx={{ fontSize: 16, color: Colors.gray[500] }} />}
                          {incoming && <CallReceived sx={{ fontSize: 16, color: Colors.gray[500] }} />}
                          {!outgoing && !incoming && <SupportAgent sx={{ fontSize: 16, color: Colors.gray[500] }} />}
                          <Typography variant="body2">
                            {l.isOrder ? 'Order call' : 'Support call'}
                            {outgoing ? ' · outgoing' : incoming ? ' · incoming' : ''}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell><StatusChip status={l.status} /></TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight={600}>{fmtDuration(l.duration)}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2">{timeAgo(l.created_at)}</Typography>
                        <Typography variant="caption" color="text.secondary">{fmtDateTime(l.created_at)}</Typography>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {histPageRows.length === 0 && (
                  <EmptyRow colSpan={5}
                    title={history.length === 0 ? 'No calls yet' : 'No calls match these filters'}
                    text={history.length === 0 ? 'Calls you make or receive will be listed here.' : 'Try a different status or clear the search.'} />
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div" count={filteredHistory.length} page={histPage}
              onPageChange={(_, p) => setHistPage(p)}
              rowsPerPage={histRows} rowsPerPageOptions={[10, 25, 50, 100]}
              onRowsPerPageChange={(e) => setHistRows(parseInt(e.target.value, 10))}
            />
          </TableContainer>
        </>
      )}
    </Box>
  );
}