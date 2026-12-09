import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip, IconButton, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, CircularProgress, Tooltip,
  Alert, Grid, Select, MenuItem, FormControl, InputLabel, Snackbar,
  Divider, Avatar, Stack,
} from '@mui/material';
import {
  Send, Delete, Refresh, CheckCircle, Schedule, Cancel as CancelIcon,
  Visibility, Notifications as NotifIcon, People, Error,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

// --- Helpers ---
const fmtDate = (v) => {
  if (!v) return '–';
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

function Tile({ label, value, hint, accent, icon }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, height: '100%', borderLeft: `4px solid ${accent}` }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>{label}</Typography>
          <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5, color: accent }}>{value}</Typography>
          <Typography variant="caption" color="text.secondary">{hint}</Typography>
        </Box>
        <Box sx={{ bgcolor: `${accent}15`, color: accent, borderRadius: '50%', p: 1.25, display: 'flex' }}>
          {icon}
        </Box>
      </Box>
    </Paper>
  );
}

export default function Notifications() {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(null);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [sending, setSending] = useState(false);
  
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    type: 'order',
    send_to: 'all',
    user_id: '',
  });

  const toast = useCallback((message, severity = 'success') => 
    setSnackbar({ open: true, message, severity }), []);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminAPI.getNotifications();
      setNotifications(response.data || []);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast('Failed to fetch notifications', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchUsers = async () => {
    try {
      const response = await adminAPI.getCustomers();
      setUsers(response.data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    fetchUsers();
  }, [fetchNotifications]);

  const handleSendNotification = async () => {
    if (!formData.title || !formData.message) {
      toast('Please fill in all required fields', 'error');
      return;
    }

    setSending(true);
    try {
      const payload = {
        title: formData.title,
        message: formData.message,
        type: formData.type,
        send_to: formData.send_to,
        user_id: formData.send_to === 'specific' ? formData.user_id : null,
      };

      await adminAPI.sendNotification(payload);
      toast('Notification sent successfully!');
      setOpenDialog(false);
      setFormData({ title: '', message: '', type: 'order', send_to: 'all', user_id: '' });
      fetchNotifications();
    } catch (error) {
      console.error('Error sending notification:', error);
      toast('Failed to send notification', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteNotification = async () => {
    if (!openConfirm) return;
    try {
      await adminAPI.deleteNotification(openConfirm.id);
      toast('Notification deleted successfully!');
      setOpenConfirm(null);
      fetchNotifications();
    } catch (error) {
      console.error('Error deleting notification:', error);
      toast('Failed to delete notification', 'error');
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await adminAPI.markNotificationAsRead(id);
      fetchNotifications();
      toast('Marked as read');
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const getStatusChip = (status) => {
    if (status === 'sent') return <Chip icon={<CheckCircle />} label="Sent" color="success" size="small" sx={{ fontWeight: 600 }} />;
    if (status === 'pending') return <Chip icon={<Schedule />} label="Pending" color="warning" size="small" sx={{ fontWeight: 600 }} />;
    if (status === 'failed') return <Chip icon={<CancelIcon />} label="Failed" color="error" size="small" sx={{ fontWeight: 600 }} />;
    return <Chip label={status || 'Unknown'} size="small" />;
  };

  const getTypeChip = (type) => {
    const colors = { order: 'info', promotion: 'success', system: 'default', payment: 'warning' };
    return <Chip label={type.toUpperCase()} size="small" color={colors[type] || 'default'} sx={{ fontWeight: 700, borderRadius: 1.5 }} />;
  };

  const getSendToLabel = (sendTo) => {
    const labels = { all: 'All Users', customers: 'Customers', agents: 'Agents', specific: 'Specific User' };
    return labels[sendTo] || sendTo;
  };

  // Derived stats
  const summary = {
    total: notifications.length,
    sent: notifications.filter(n => n.status === 'sent').length,
    pending: notifications.filter(n => n.status === 'pending').length,
    failed: notifications.filter(n => n.status === 'failed').length,
  };

  if (loading && notifications.length === 0) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Push Notifications</Typography>
          <Typography variant="body2" color="text.secondary">Send alerts, promos, and system messages to your users</Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" startIcon={<Refresh />} onClick={fetchNotifications} sx={{ borderColor: Colors.primary, color: Colors.primary }}>
            Refresh
          </Button>
          <Button variant="contained" startIcon={<Send />} onClick={() => setOpenDialog(true)} sx={{ bgcolor: Colors.primary }}>
            New Message
          </Button>
        </Stack>
      </Box>

      {/* Summary Tiles */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Tile label="Total Sent" value={summary.total} hint="All time" accent={Colors.primary} icon={<NotifIcon />} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Delivered" value={summary.sent} hint="Reached devices" accent="#16A34A" icon={<CheckCircle />} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Pending" value={summary.pending} hint="Waiting to send" accent="#D97706" icon={<Schedule />} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Failed" value={summary.failed} hint="Errors" accent="#DC2626" icon={<Error />} />
        </Grid>
      </Grid>

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table sx={{ minWidth: 800 }}>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Message Title</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Audience</TableCell>
              <TableCell align="center" sx={{ fontWeight: 700 }}>Reached</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Sent At</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {notifications.length > 0 ? (
              notifications.map((notif) => (
                <TableRow key={notif.id} hover sx={{ '& td': { borderBottomColor: Colors.gray[100] } }}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>{notif.title}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', maxWidth: 250 }}>
                      {notif.message}
                    </Typography>
                  </TableCell>
                  <TableCell>{getTypeChip(notif.type)}</TableCell>
                  <TableCell>
                    <Chip label={getSendToLabel(notif.send_to)} size="small" variant="outlined" sx={{ fontWeight: 600 }} />
                  </TableCell>
                  <TableCell align="center">
                    <Chip label={notif.recipients || 0} size="small" sx={{ bgcolor: Colors.primaryBg, color: Colors.primary, fontWeight: 700 }} />
                  </TableCell>
                  <TableCell>{getStatusChip(notif.status)}</TableCell>
                  <TableCell>
                    <Typography variant="body2">{fmtDate(notif.sent_at || notif.created_at)}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View">
                      <IconButton size="small" onClick={() => { setSelectedNotification(notif); setOpenViewDialog(true); }}>
                        <Visibility fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {notif.status === 'pending' && (
                      <Tooltip title="Mark Read"><IconButton size="small" color="success" onClick={() => handleMarkAsRead(notif.id)}><CheckCircle fontSize="small" /></IconButton></Tooltip>
                    )}
                    <Tooltip title="Delete">
                      <IconButton size="small" sx={{ color: '#B91C1C' }} onClick={() => setOpenConfirm(notif)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <NotifIcon sx={{ fontSize: 48, color: Colors.gray[300], mb: 1 }} />
                    <Typography variant="subtitle1" fontWeight={600}>No notifications yet</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Send your first message to get started.</Typography>
                    <Button variant="contained" onClick={() => setOpenDialog(true)} sx={{ bgcolor: Colors.primary }}>Send Notification</Button>
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ========================================================= */}
      {/* DIALOG: SEND NOTIFICATION                                 */}
      {/* ========================================================= */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${Colors.gray[200]}` }}>
          <Typography variant="h6" fontWeight={700}>Send Notification</Typography>
          <IconButton onClick={() => setOpenDialog(false)} size="small"><CancelIcon /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Title" placeholder="e.g. 50% Off Gas Today!" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Message Body" multiline rows={3} placeholder="Write your notification text here..." value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })} />
            </Grid>
            
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Message Type</InputLabel>
                <Select value={formData.type} label="Message Type" onChange={(e) => setFormData({ ...formData, type: e.target.value })}>
                  <MenuItem value="order">Order Updates</MenuItem>
                  <MenuItem value="promotion">Promotion / Offer</MenuItem>
                  <MenuItem value="system">System Alert</MenuItem>
                  <MenuItem value="payment">Payment</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Send To</InputLabel>
                <Select value={formData.send_to} label="Send To" onChange={(e) => setFormData({ ...formData, send_to: e.target.value })}>
                  <MenuItem value="all">All Users</MenuItem>
                  <MenuItem value="customers">Customers Only</MenuItem>
                  <MenuItem value="agents">Agents Only</MenuItem>
                  <MenuItem value="specific">Specific User</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            
            {formData.send_to === 'specific' && (
              <Grid item xs={12}>
                <FormControl fullWidth size="small">
                  <InputLabel>Search User</InputLabel>
                  <Select value={formData.user_id} label="Search User" onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}>
                    {users.map((user) => (
                      <MenuItem key={user.id} value={user.id}>{user.full_name} ({user.phone_number})</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            )}
          </Grid>

          {/* Live Preview */}
          <Box sx={{ mt: 3, p: 2, bgcolor: Colors.gray[50], borderRadius: 2, border: `1px dashed ${Colors.gray[300]}` }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', mb: 1, display: 'block' }}>Live Preview</Typography>
            <Paper elevation={2} sx={{ p: 2, borderRadius: 3, maxWidth: 360, mx: 'auto' }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Avatar sx={{ bgcolor: Colors.primary, width: 24, height: 24, fontSize: 12 }}>G</Avatar>
                <Typography variant="caption" fontWeight={700}>Gas Mtaani</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto !important' }}>now</Typography>
              </Stack>
              <Typography variant="subtitle2" fontWeight={700}>{formData.title || 'Notification Title'}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{formData.message || 'Your message body will appear here...'}</Typography>
            </Paper>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: `1px solid ${Colors.gray[200]}` }}>
          <Button onClick={() => setOpenDialog(false)} color="inherit">Cancel</Button>
          <Button variant="contained" startIcon={<Send />} onClick={handleSendNotification} disabled={sending} sx={{ bgcolor: Colors.primary, px: 3 }}>
            {sending ? 'Sending...' : 'Send Now'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ========================================================= */}
      {/* DIALOG: VIEW NOTIFICATION                                 */}
      {/* ========================================================= */}
      <Dialog open={openViewDialog} onClose={() => setOpenViewDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${Colors.gray[200]}` }}>
          <Typography variant="h6" fontWeight={700}>Details</Typography>
          <IconButton onClick={() => setOpenViewDialog(false)} size="small"><CancelIcon /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          {selectedNotification && (
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Box>{getTypeChip(selectedNotification.type)}</Box>
                <Box>{getStatusChip(selectedNotification.status)}</Box>
              </Box>

              <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>{selectedNotification.title}</Typography>
              
              <Paper sx={{ p: 2, bgcolor: Colors.gray[50], borderRadius: 2, mb: 3 }}>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{selectedNotification.message}</Typography>
              </Paper>

              <Divider sx={{ mb: 2 }} />
              
              <Stack spacing={1.5}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Audience</Typography>
                  <Typography variant="body2" fontWeight={600}>{getSendToLabel(selectedNotification.send_to)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Recipients Reached</Typography>
                  <Typography variant="body2" fontWeight={600}><Chip label={selectedNotification.recipients || 0} size="small" color="primary" /></Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Sent At</Typography>
                  <Typography variant="body2" fontWeight={600}>{fmtDate(selectedNotification.sent_at || selectedNotification.created_at)}</Typography>
                </Box>
              </Stack>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: `1px solid ${Colors.gray[200]}` }}>
          <Button onClick={() => setOpenViewDialog(false)} variant="contained" fullWidth sx={{ bgcolor: Colors.primary }}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* ========================================================= */}
      {/* DIALOG: CONFIRM DELETE                                    */}
      {/* ========================================================= */}
      <Dialog open={!!openConfirm} onClose={() => setOpenConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete Notification?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Are you sure you want to delete <strong>"{openConfirm?.title}"</strong>? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenConfirm(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDeleteNotification}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar({ ...snackbar, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}