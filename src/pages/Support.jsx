// 📁 admin-web/src/pages/Support.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Chip, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Tabs, Tab, CircularProgress, Snackbar, Alert, Divider, IconButton, Tooltip,
  MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import { Refresh, Visibility, CheckCircle, Cancel, Send, Replay } from '@mui/icons-material';
import { Colors } from '../utils/colors';

const API = 'https://gas-mtaani-backend.onrender.com/api';
const POLL_MS = 5000;

const getToken = () => localStorage.getItem('admin_token') || localStorage.getItem('token');

async function req(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

const STATUS_COLOR = { open: 'warning', pending: 'info', resolved: 'success', closed: 'default' };
const STATUS_LABEL = { open: 'Open', pending: 'Pending', resolved: 'Resolved', closed: 'Closed' };

export default function Support() {
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState([]);
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const listEndRef = useRef(null);

  const notify = (message, severity = 'success') => setSnackbar({ open: true, message, severity });

  // ---------- Threads (support only) with customer names ----------
  const fetchThreads = useCallback(async () => {
    try {
      const [list, usersRes] = await Promise.all([
        req('/chat/threads'),
        req('/admin/users?limit=500').catch(() => ({ users: [] })),
      ]);
      const userMap = {};
      (usersRes?.users || []).forEach((u) => { userMap[u.id] = u; });

      const enriched = (Array.isArray(list) ? list : [])
        .filter((t) => t.type === 'support')
        .map((t) => ({
          ...t,
          customer_name: userMap[t.customer_id]?.full_name || 'Unknown',
          customer_phone: userMap[t.customer_id]?.phone_number || '',
        }));
      setThreads(enriched);
      return enriched;
    } catch (err) {
      notify(err.message || 'Failed to load support tickets', 'error');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchThreads();
    const id = setInterval(fetchThreads, 15000);
    return () => clearInterval(id);
  }, [fetchThreads]);

  // ---------- Messages for the open ticket ----------
  const loadMessages = useCallback(async (threadId) => {
    if (!threadId) return;
    try {
      const data = await req(`/chat/threads/${threadId}/messages?limit=100`);
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, []);

  useEffect(() => {
    if (!dialogOpen || !selected) return;
    loadMessages(selected.id);
    req(`/chat/threads/${selected.id}/read`, { method: 'POST' }).catch(() => {});
    const id = setInterval(() => loadMessages(selected.id), POLL_MS);
    return () => clearInterval(id);
  }, [dialogOpen, selected, loadMessages]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openTicket = (t) => {
    setSelected(t);
    setMessages([]);
    setReply('');
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setSelected(null);
    fetchThreads();
  };

  // ---------- Actions ----------
  const sendReply = async () => {
    const body = reply.trim();
    if (!body || !selected) return;
    setSending(true);
    try {
      await req(`/chat/threads/${selected.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setReply('');
      await loadMessages(selected.id);
    } catch (err) {
      notify(err.message || 'Failed to send reply', 'error');
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (status, message) => {
    if (!selected) return;
    try {
      const updated = await req(`/chat/threads/${selected.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setSelected((s) => ({ ...s, ...updated }));
      setThreads((list) =>
        list.map((t) => (t.id === selected.id ? { ...t, status: updated.status, resolved_at: updated.resolved_at } : t))
      );
      notify(message);
    } catch (err) {
      notify(err.message || 'Failed to update ticket', 'error');
    }
  };

  // ---------- Filtering and stats ----------
  const counts = {
    total: threads.length,
    open: threads.filter((t) => t.status === 'open').length,
    pending: threads.filter((t) => t.status === 'pending').length,
    done: threads.filter((t) => t.status === 'resolved' || t.status === 'closed').length,
  };

  const visible = threads.filter((t) => {
    if (tab === 1 && t.status !== 'open') return false;
    if (tab === 2 && t.status !== 'pending') return false;
    if (tab === 3 && !(t.status === 'resolved' || t.status === 'closed')) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${t.support_id || ''} ${t.subject || ''} ${t.customer_name || ''} ${t.customer_phone || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress sx={{ color: Colors.primary }} />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>Support Tickets</Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search ticket, name, phone..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ width: 240 }} />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
              <MenuItem value="closed">Closed</MenuItem>
            </Select>
          </FormControl>
          <Button variant="outlined" startIcon={<Refresh />} onClick={fetchThreads} sx={{ borderColor: Colors.primary, color: Colors.primary }}>
            Refresh
          </Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Chip label={`Total: ${counts.total}`} />
        <Chip label={`Open: ${counts.open}`} color="warning" />
        <Chip label={`Pending: ${counts.pending}`} color="info" />
        <Chip label={`Resolved/Closed: ${counts.done}`} color="success" />
      </Box>

      <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="All" />
        <Tab label={`Open (${counts.open})`} />
        <Tab label={`Pending (${counts.pending})`} />
        <Tab label={`Resolved/Closed (${counts.done})`} />
      </Tabs>

      <TableContainer component={Paper}>
        <Table>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell>Ticket</TableCell>
              <TableCell>Subject</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last activity</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">No tickets found</Typography>
                </TableCell>
              </TableRow>
            ) : (
              visible.map((t) => (
                <TableRow key={t.id} hover>
                  <TableCell><Typography variant="body2" fontWeight={600}>{t.support_id || '—'}</Typography></TableCell>
                  <TableCell>{t.subject || 'Support request'}</TableCell>
                  <TableCell>
                    <Typography variant="body2">{t.customer_name}</Typography>
                    <Typography variant="caption" color="text.secondary">{t.customer_phone}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" label={STATUS_LABEL[t.status] || t.status} color={STATUS_COLOR[t.status] || 'default'} /></TableCell>
                  <TableCell>
                    {t.last_message_at ? new Date(t.last_message_at).toLocaleString() : new Date(t.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="Open conversation">
                      <IconButton size="small" onClick={() => openTicket(t)}><Visibility fontSize="small" /></IconButton>
                    </Tooltip>
                    {t.status !== 'resolved' && t.status !== 'closed' && (
                      <Tooltip title="Mark resolved">
                        <IconButton size="small" color="success" onClick={async () => {
                          setSelected(t);
                          try {
                            await req(`/chat/threads/${t.id}/status`, { method: 'PUT', body: JSON.stringify({ status: 'resolved' }) });
                            notify('Ticket resolved');
                            fetchThreads();
                          } catch (err) { notify(err.message, 'error'); }
                        }}>
                          <CheckCircle fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="md" fullWidth>
        <DialogTitle sx={{ bgcolor: Colors.primaryBg }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Box>
              <Typography variant="h6">{selected?.subject || 'Support request'}</Typography>
              <Typography variant="body2" color="text.secondary">
                {selected?.support_id} · {selected?.customer_name} {selected?.customer_phone && `· ${selected.customer_phone}`}
              </Typography>
            </Box>
            {selected && <Chip label={STATUS_LABEL[selected.status] || selected.status} color={STATUS_COLOR[selected.status] || 'default'} />}
          </Box>
        </DialogTitle>

        <DialogContent dividers sx={{ height: '55vh', display: 'flex', flexDirection: 'column', p: 0 }}>
          <Box sx={{ flex: 1, overflowY: 'auto', p: 2, bgcolor: Colors.gray[50] }}>
            {messages.length === 0 && (
              <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 4 }}>No messages yet</Typography>
            )}
            {messages.map((m) => {
              const isSystem = m.sender_role === 'system' || m.sender_role === 'system_customer';
              const isAdmin = m.sender_role === 'admin';

              if (isSystem) {
                return (
                  <Typography key={m.id} variant="caption" color="text.secondary" align="center" display="block" sx={{ my: 1 }}>
                    {m.body} · {new Date(m.created_at).toLocaleTimeString()}
                  </Typography>
                );
              }

              return (
                <Box key={m.id} sx={{ display: 'flex', justifyContent: isAdmin ? 'flex-end' : 'flex-start', mb: 1.5 }}>
                  <Paper elevation={0} sx={{
                    p: 1.5, maxWidth: '70%',
                    bgcolor: isAdmin ? Colors.primary : '#FFFFFF',
                    color: isAdmin ? '#FFFFFF' : 'text.primary',
                    border: isAdmin ? 'none' : '1px solid #E5E7EB',
                  }}>
                    <Typography variant="caption" sx={{ opacity: 0.8, display: 'block' }}>
                      {isAdmin ? 'Support' : (m.sender_name || 'Customer')}
                    </Typography>
                    <Typography variant="body2">{m.body}</Typography>
                    <Typography variant="caption" sx={{ opacity: 0.7, display: 'block', textAlign: 'right' }}>
                      {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Typography>
                  </Paper>
                </Box>
              );
            })}
            <div ref={listEndRef} />
          </Box>

          <Divider />

          <Box sx={{ p: 2, display: 'flex', gap: 1 }}>
            <TextField
              fullWidth size="small" multiline maxRows={4}
              placeholder={selected?.status === 'closed' ? 'Ticket is closed. Reopen to reply.' : 'Type a reply…'}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              disabled={selected?.status === 'closed'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
            />
            <Button variant="contained" onClick={sendReply} disabled={sending || !reply.trim() || selected?.status === 'closed'} sx={{ bgcolor: Colors.primary }}>
              <Send fontSize="small" />
            </Button>
          </Box>
        </DialogContent>

        <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 2, py: 1.5 }}>
          {selected?.status !== 'pending' && selected?.status !== 'closed' && selected?.status !== 'resolved' && (
            <Button size="small" variant="outlined" color="info" onClick={() => setStatus('pending', 'Marked pending')}>
              Mark pending
            </Button>
          )}
          {selected?.status !== 'resolved' && selected?.status !== 'closed' && (
            <Button size="small" variant="contained" color="success" startIcon={<CheckCircle />} onClick={() => setStatus('resolved', 'Ticket resolved')}>
              Mark resolved
            </Button>
          )}
          {selected?.status !== 'closed' && (
            <Button size="small" variant="outlined" color="error" startIcon={<Cancel />} onClick={() => setStatus('closed', 'Ticket closed')}>
              Close ticket
            </Button>
          )}
          {(selected?.status === 'resolved' || selected?.status === 'closed') && (
            <Button size="small" variant="outlined" startIcon={<Replay />} onClick={() => setStatus('open', 'Ticket reopened')}>
              Reopen
            </Button>
          )}
          <Box sx={{ flex: 1 }} />
          <Button onClick={closeDialog}>Done</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar({ ...snackbar, open: false })}>
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}