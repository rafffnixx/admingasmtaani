import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  TextField,
  InputAdornment,
  CircularProgress,
  Card,
  CardContent,
  Grid,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Snackbar,
  Alert,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tabs,
  Tab,
  Divider,
  Avatar,
} from '@mui/material';
import {
  Search,
  Refresh,
  CheckCircle,
  Cancel,
  Visibility,
  AttachMoney,
  Person,
  Settings,
  Payments,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

const num = (v) => Number(v) || 0;
const money = (v) => `KES ${Math.round(num(v)).toLocaleString()}`;
const fmtDate = (v, withTime = false) => {
  if (!v) return '–';
  const d = new Date(v);
  if (isNaN(d)) return '–';
  return withTime ? d.toLocaleString() : d.toLocaleDateString();
};

// 'completed' / 'processing' / 'failed' kept so older rows still display
const PAID_STATUSES = ['paid', 'completed'];
const AWAITING_PAYMENT = ['approved', 'processing'];
const REJECTED_STATUSES = ['rejected', 'failed'];

const STATUS_COLORS = {
  pending: 'warning',
  approved: 'info',
  processing: 'info',
  paid: 'success',
  completed: 'success',
  rejected: 'error',
  failed: 'error',
};

const STATUS_LABELS = {
  approved: 'Approved – awaiting payment',
  processing: 'Processing',
};

const ACTIONS = {
  approved: {
    title: 'Approve withdrawal?',
    text: 'This marks the request as approved. It does not send any money yet.',
    success: 'Withdrawal approved',
  },
  paid: {
    title: 'Mark as paid?',
    text: 'Only do this after the money has actually been sent to the agent.',
    success: 'Withdrawal marked as paid',
  },
  rejected: {
    title: 'Reject withdrawal?',
    text: 'The agent will see this request as rejected.',
    success: 'Withdrawal rejected',
  },
};

export default function Withdrawals() {
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [tabValue, setTabValue] = useState(0);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [openSettingsDialog, setOpenSettingsDialog] = useState(false);
  const [confirm, setConfirm] = useState(null); // { withdrawal, status }
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [settings, setSettings] = useState({
    min_withdrawal: 100,
    processing_fee: 0,
    auto_pay_schedule: 'daily',
  });

  useEffect(() => {
    fetchWithdrawals();
    fetchSettings();
  }, []);

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchWithdrawals = async () => {
    setLoading(true);
    try {
      const response = await adminAPI.getWithdrawals();
      const rows = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response)
        ? response
        : [];
      setWithdrawals(rows);
    } catch (error) {
      console.error('Error fetching withdrawals:', error);
      setWithdrawals([]);
      showSnackbar('Failed to fetch withdrawals', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await adminAPI.getSettings?.();
      const s = response?.data;
      if (s) {
        setSettings({
          min_withdrawal: s.min_withdrawal ?? 100,
          processing_fee: s.processing_fee ?? 0,
          auto_pay_schedule: s.auto_pay_schedule || 'daily',
        });
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const agentPhone = (w) => w.agent_phone || w.phone_number || 'N/A';

  // Filters are derived from state so they survive refreshes and actions
  const visibleWithdrawals = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return withdrawals.filter((w) => {
      if (term) {
        const hit =
          w.agent_name?.toLowerCase().includes(term) ||
          String(w.agent_phone || w.phone_number || '').includes(term);
        if (!hit) return false;
      }
      if (filterStatus !== 'all' && w.status !== filterStatus) return false;
      if (tabValue === 1 && w.status !== 'pending') return false;
      if (tabValue === 2 && !AWAITING_PAYMENT.includes(w.status)) return false;
      if (tabValue === 3 && !PAID_STATUSES.includes(w.status)) return false;
      if (tabValue === 4 && !REJECTED_STATUSES.includes(w.status)) return false;
      return true;
    });
  }, [withdrawals, searchTerm, filterStatus, tabValue]);

  const stats = useMemo(() => {
    const sum = (list) => list.reduce((acc, w) => acc + num(w.amount), 0);
    const pending = withdrawals.filter((w) => w.status === 'pending');
    const awaiting = withdrawals.filter((w) => AWAITING_PAYMENT.includes(w.status));
    const paid = withdrawals.filter((w) => PAID_STATUSES.includes(w.status));
    return {
      total: withdrawals.length,
      pendingCount: pending.length,
      pendingAmount: sum(pending),
      awaitingCount: awaiting.length,
      awaitingAmount: sum(awaiting),
      paidAmount: sum(paid),
    };
  }, [withdrawals]);

  const askConfirm = (withdrawal, status) => setConfirm({ withdrawal, status });

  const runAction = async () => {
    if (!confirm) return;
    const { withdrawal, status } = confirm;
    setProcessing(true);
    try {
      await adminAPI.processWithdrawal(withdrawal.id, status);
      showSnackbar(ACTIONS[status].success);
      setConfirm(null);
      setOpenViewDialog(false);
      await fetchWithdrawals();
    } catch (error) {
      console.error('Error processing withdrawal:', error);
      showSnackbar('Failed to update withdrawal', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await adminAPI.updateSettings?.(settings);
      showSnackbar('Settings saved successfully!');
      setOpenSettingsDialog(false);
    } catch (error) {
      console.error('Error saving settings:', error);
      showSnackbar('Failed to save settings', 'error');
    }
  };

  const getStatusChip = (status) => (
    <Chip
      label={STATUS_LABELS[status] || status}
      size="small"
      color={STATUS_COLORS[status] || 'default'}
      sx={{ textTransform: 'capitalize' }}
    />
  );

  const renderActions = (w, { large = false } = {}) => {
    const size = large ? 'medium' : 'small';
    if (w.status === 'pending') {
      return large ? (
        <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
          <Button variant="contained" color="success" startIcon={<CheckCircle />} onClick={() => askConfirm(w, 'approved')}>
            Approve
          </Button>
          <Button variant="contained" color="error" startIcon={<Cancel />} onClick={() => askConfirm(w, 'rejected')}>
            Reject
          </Button>
        </Box>
      ) : (
        <>
          <Tooltip title="Approve">
            <IconButton size={size} color="success" onClick={() => askConfirm(w, 'approved')}>
              <CheckCircle fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Reject">
            <IconButton size={size} color="error" onClick={() => askConfirm(w, 'rejected')}>
              <Cancel fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      );
    }
    if (AWAITING_PAYMENT.includes(w.status)) {
      return large ? (
        <Button
          variant="contained"
          color="success"
          startIcon={<Payments />}
          sx={{ mt: 3 }}
          onClick={() => askConfirm(w, 'paid')}
        >
          Mark as Paid
        </Button>
      ) : (
        <Tooltip title="Mark as Paid">
          <IconButton size={size} color="success" onClick={() => askConfirm(w, 'paid')}>
            <Payments fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress sx={{ color: Colors.primary }} />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
          Withdrawals Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <Button
            variant="outlined"
            startIcon={<Settings />}
            onClick={() => setOpenSettingsDialog(true)}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}
          >
            Payout Settings
          </Button>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={fetchWithdrawals}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}
          >
            Refresh
          </Button>
        </Box>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Total Requests</Typography>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: Colors.primary }}>
                {stats.total}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ borderLeft: `4px solid ${Colors.warning}` }}>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Pending Review</Typography>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: Colors.warning }}>
                {stats.pendingCount}
              </Typography>
              <Typography variant="caption" color="text.secondary">{money(stats.pendingAmount)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ borderLeft: `4px solid ${Colors.info}` }}>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Awaiting Payment</Typography>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: Colors.info }}>
                {stats.awaitingCount}
              </Typography>
              <Typography variant="caption" color="text.secondary">{money(stats.awaitingAmount)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ borderLeft: `4px solid ${Colors.success}` }}>
            <CardContent>
              <Typography variant="body2" color="text.secondary">Total Paid Out</Typography>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: Colors.success }}>
                {money(stats.paidAmount)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search by agent or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ width: 250 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: Colors.gray[400] }} />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Status</InputLabel>
            <Select value={filterStatus} label="Status" onChange={(e) => setFilterStatus(e.target.value)}>
              <MenuItem value="all">All Status</MenuItem>
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="approved">Approved</MenuItem>
              <MenuItem value="paid">Paid</MenuItem>
              <MenuItem value="rejected">Rejected</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
            {visibleWithdrawals.length} withdrawals found
          </Typography>
        </Box>
      </Paper>

      {/* Tabs */}
      <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)} sx={{ mb: 3 }} variant="scrollable">
        <Tab label="All" />
        <Tab label={`Pending (${stats.pendingCount})`} />
        <Tab label={`Awaiting Payment (${stats.awaitingCount})`} />
        <Tab label="Paid" />
        <Tab label="Rejected" />
      </Tabs>

      {/* Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell>Agent</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Requested</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleWithdrawals.length > 0 ? (
              visibleWithdrawals.map((w) => (
                <TableRow key={w.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Avatar sx={{ bgcolor: Colors.primary, width: 32, height: 32 }}>
                        {w.agent_name?.charAt(0) || 'A'}
                      </Avatar>
                      <Typography variant="body2">{w.agent_name || 'N/A'}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={500} sx={{ color: Colors.primary }}>
                      {money(w.amount)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{agentPhone(w)}</Typography>
                  </TableCell>
                  <TableCell>{getStatusChip(w.status)}</TableCell>
                  <TableCell>{fmtDate(w.requested_at)}</TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                      <Tooltip title="View Details">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setSelectedWithdrawal(w);
                            setOpenViewDialog(true);
                          }}
                        >
                          <Visibility fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {renderActions(w)}
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    No withdrawals found
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* View Dialog */}
      <Dialog open={openViewDialog} onClose={() => setOpenViewDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ bgcolor: Colors.primaryBg }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">Withdrawal Details</Typography>
            <IconButton onClick={() => setOpenViewDialog(false)}>
              <Cancel />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedWithdrawal && (
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Paper sx={{ p: 2, bgcolor: Colors.gray[50] }}>
                    <Typography variant="subtitle2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Person sx={{ fontSize: 16 }} /> Agent Info
                    </Typography>
                    <Divider sx={{ my: 1 }} />
                    <Typography variant="body2"><strong>Name:</strong> {selectedWithdrawal.agent_name || 'N/A'}</Typography>
                    <Typography variant="body2"><strong>Phone:</strong> {agentPhone(selectedWithdrawal)}</Typography>
                    {selectedWithdrawal.agent_email && (
                      <Typography variant="body2"><strong>Email:</strong> {selectedWithdrawal.agent_email}</Typography>
                    )}
                  </Paper>
                </Grid>
                <Grid item xs={12}>
                  <Paper sx={{ p: 2, bgcolor: Colors.gray[50] }}>
                    <Typography variant="subtitle2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <AttachMoney sx={{ fontSize: 16 }} /> Withdrawal Details
                    </Typography>
                    <Divider sx={{ my: 1 }} />
                    <Typography variant="body2"><strong>Amount:</strong> {money(selectedWithdrawal.amount)}</Typography>
                    <Typography variant="body2" component="div"><strong>Status:</strong> {getStatusChip(selectedWithdrawal.status)}</Typography>
                    <Typography variant="body2"><strong>Requested:</strong> {fmtDate(selectedWithdrawal.requested_at, true)}</Typography>
                    {selectedWithdrawal.processed_at && (
                      <Typography variant="body2"><strong>Reviewed:</strong> {fmtDate(selectedWithdrawal.processed_at, true)}</Typography>
                    )}
                    {selectedWithdrawal.paid_at && (
                      <Typography variant="body2"><strong>Paid:</strong> {fmtDate(selectedWithdrawal.paid_at, true)}</Typography>
                    )}
                    {selectedWithdrawal.payment_reference && (
                      <Typography variant="body2"><strong>Reference:</strong> {selectedWithdrawal.payment_reference}</Typography>
                    )}
                    {selectedWithdrawal.admin_notes && (
                      <Typography variant="body2"><strong>Notes:</strong> {selectedWithdrawal.admin_notes}</Typography>
                    )}
                  </Paper>
                </Grid>
              </Grid>
              {renderActions(selectedWithdrawal, { large: true })}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenViewDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={!!confirm} onClose={() => !processing && setConfirm(null)} maxWidth="xs" fullWidth>
        {confirm && (
          <>
            <DialogTitle>{ACTIONS[confirm.status].title}</DialogTitle>
            <DialogContent>
              <DialogContentText sx={{ mb: 1 }}>
                {confirm.withdrawal.agent_name || 'Agent'} · {money(confirm.withdrawal.amount)}
              </DialogContentText>
              <DialogContentText>{ACTIONS[confirm.status].text}</DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)} disabled={processing}>Cancel</Button>
              <Button
                variant="contained"
                color={confirm.status === 'rejected' ? 'error' : 'success'}
                onClick={runAction}
                disabled={processing}
              >
                {processing ? 'Working…' : 'Confirm'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Payout Settings Dialog */}
      <Dialog open={openSettingsDialog} onClose={() => setOpenSettingsDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ bgcolor: Colors.primaryBg }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Settings sx={{ color: Colors.primary }} />
            <Typography variant="h6">Payout Settings</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <TextField
              fullWidth
              label="Minimum Withdrawal (KES)"
              type="number"
              value={settings.min_withdrawal}
              onChange={(e) => setSettings({ ...settings, min_withdrawal: parseFloat(e.target.value) || 0 })}
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              label="Processing Fee (KES)"
              type="number"
              value={settings.processing_fee}
              onChange={(e) => setSettings({ ...settings, processing_fee: parseFloat(e.target.value) || 0 })}
              sx={{ mb: 2 }}
            />
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Auto-Pay Schedule</InputLabel>
              <Select
                value={settings.auto_pay_schedule}
                label="Auto-Pay Schedule"
                onChange={(e) => setSettings({ ...settings, auto_pay_schedule: e.target.value })}
              >
                <MenuItem value="daily">Daily</MenuItem>
                <MenuItem value="weekly">Weekly</MenuItem>
                <MenuItem value="biweekly">Bi-Weekly</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenSettingsDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveSettings} sx={{ bgcolor: Colors.primary }}>
            Save Settings
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}