// 📁 admin-web/src/pages/Orders.jsx
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Chip, IconButton, TextField, InputAdornment,
  CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText,
  DialogActions, Snackbar, Alert, Tooltip, FormControl, InputLabel, Select, MenuItem,
  Divider, Avatar, Autocomplete, Drawer, Checkbox, Grid, Stepper, Step, StepLabel,
  Switch, FormControlLabel, Skeleton, Link,
} from '@mui/material';
import {
  Search, Refresh, Download, Add, Close, Phone, PlaceOutlined, PersonAddAlt1,
  ChevronRight, Inbox, FiberManualRecord,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;
const money = (v) => `KES ${Math.round(num(v)).toLocaleString()}`;
const unwrap = (res) =>
  Array.isArray(res) ? res
  : Array.isArray(res?.data) ? res.data
  : Array.isArray(res?.data?.data) ? res.data.data
  : [];
const ok = (res) => (res?.data?.success ?? true) !== false;

const timeAgo = (value) => {
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (!isFinite(s)) return '–';
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};
const fmtDateTime = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};
const isToday = (v) => {
  const d = new Date(v);
  return !isNaN(d) && d.toDateString() === new Date().toDateString();
};

/* ------------------------------------------------------------------ */
/* Status model                                                        */
/* ------------------------------------------------------------------ */
const STATUS = {
  pending:          { label: 'Pending',          color: '#B45309', bg: '#FEF3C7' },
  assigned:         { label: 'Assigned',         color: '#1D4ED8', bg: '#DBEAFE' },
  accepted:         { label: 'Accepted',         color: '#4338CA', bg: '#E0E7FF' },
  picked_up:        { label: 'Picked up',        color: '#0E7490', bg: '#CFFAFE' },
  out_for_delivery: { label: 'Out for delivery', color: '#0F766E', bg: '#CCFBF1' },
  delivered:        { label: 'Delivered',        color: '#15803D', bg: '#DCFCE7' },
  confirmed:        { label: 'Confirmed',        color: '#166534', bg: '#BBF7D0' },
  cancelled:        { label: 'Cancelled',        color: '#B91C1C', bg: '#FEE2E2' },
  declined:         { label: 'Declined',         color: '#B91C1C', bg: '#FEE2E2' },
};

// The order's happy path, used for the pipeline filter and the progress stepper
const FLOW = ['pending', 'assigned', 'accepted', 'picked_up', 'out_for_delivery', 'delivered', 'confirmed'];
const CLOSED = ['cancelled', 'declined'];
const IN_PROGRESS = ['assigned', 'accepted', 'picked_up', 'out_for_delivery'];

// What an admin most likely wants to do next for each status
const NEXT_STEP = {
  accepted:         { to: 'picked_up',        label: 'Mark picked up' },
  picked_up:        { to: 'out_for_delivery', label: 'Mark out for delivery' },
  out_for_delivery: { to: 'delivered',        label: 'Mark delivered' },
  delivered:        { to: 'confirmed',        label: 'Confirm order' },
};

const PIPELINE = [
  { key: 'all', label: 'All', match: () => true },
  ...FLOW.map((s) => ({ key: s, label: STATUS[s].label, match: (o) => o.status === s })),
  { key: 'closed', label: 'Cancelled', match: (o) => CLOSED.includes(o.status) },
];

function StatusChip({ status, size = 'small' }) {
  const c = STATUS[status] || { label: status, color: Colors.gray[600], bg: Colors.gray[100] };
  return (
    <Chip
      size={size}
      label={c.label}
      sx={{ bgcolor: c.bg, color: c.color, fontWeight: 600, borderRadius: 1.5 }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Summary tile                                                        */
/* ------------------------------------------------------------------ */
function Tile({ label, value, hint, accent, onClick }) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{
        p: 2.5, height: '100%', borderLeft: `4px solid ${accent}`,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow .15s',
        '&:hover': onClick ? { boxShadow: 3 } : undefined,
      }}
    >
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{hint}</Typography>
    </Paper>
  );
}

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */
export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [agents, setAgents] = useState([]);

  const [stage, setStage] = useState('all');
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [selected, setSelected] = useState([]);

  const [openId, setOpenId] = useState(null);
  const [assignFor, setAssignFor] = useState(null);       // order being assigned
  const [assignAgentId, setAssignAgentId] = useState(null);
  const [confirm, setConfirm] = useState(null);           // { title, text, run, danger }
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const toast = (message, severity = 'success') => setSnack({ open: true, message, severity });

  /* ---------- data ---------- */
  const fetchOrders = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const res = await adminAPI.getOrders();
      setOrders(unwrap(res));
    } catch (err) {
      console.error('Error fetching orders:', err);
      if (!silent) toast('Could not load orders. Check your connection and try again.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchAgents = useCallback(async () => {
    try {
      const res = await adminAPI.getAgents();
      setAgents(unwrap(res).filter((a) => a.is_approved !== false && a.is_active !== false));
    } catch (err) {
      console.error('Error fetching agents:', err);
      toast('Could not load agents', 'error');
    }
  }, []);

  useEffect(() => { fetchOrders(); fetchAgents(); }, [fetchOrders, fetchAgents]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => fetchOrders(true), 30000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchOrders]);

  /* ---------- derived ---------- */
  const counts = useMemo(() => {
    const c = {};
    PIPELINE.forEach((p) => { c[p.key] = orders.filter(p.match).length; });
    return c;
  }, [orders]);

  const summary = useMemo(() => {
    const open = orders.filter((o) => !CLOSED.includes(o.status));
    const todays = open.filter((o) => isToday(o.created_at));
    return {
      needsAgent: orders.filter((o) => o.status === 'pending').length,
      inProgress: orders.filter((o) => IN_PROGRESS.includes(o.status)).length,
      doneToday: orders.filter((o) => ['delivered', 'confirmed'].includes(o.status) && isToday(o.updated_at)).length,
      todayCount: todays.length,
      todayRevenue: todays.reduce((s, o) => s + num(o.total_amount), 0),
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const stageDef = PIPELINE.find((p) => p.key === stage) || PIPELINE[0];
    const term = search.trim().toLowerCase();
    let cutoff = null;
    const now = new Date();
    if (dateRange === 'today') cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dateRange === 'week') cutoff = new Date(now.getTime() - 7 * 864e5);
    if (dateRange === 'month') cutoff = new Date(now.getTime() - 30 * 864e5);

    return orders.filter((o) => {
      if (!stageDef.match(o)) return false;
      if (cutoff && new Date(o.created_at) < cutoff) return false;
      if (term) {
        const hit =
          o.order_number?.toLowerCase().includes(term) ||
          o.customer_name?.toLowerCase().includes(term) ||
          o.agent_business?.toLowerCase().includes(term) ||
          String(o.customer_phone || '').includes(term);
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, stage, search, dateRange]);

  // Reset paging/selection whenever the visible set changes shape
  useEffect(() => { setPage(0); }, [stage, search, dateRange, rowsPerPage]);
  useEffect(() => { setSelected((sel) => sel.filter((id) => orders.some((o) => o.id === id))); }, [orders]);

  const pageRows = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const openOrder = orders.find((o) => o.id === openId) || null;
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((o) => selected.includes(o.id));

  /* ---------- actions ---------- */
  const changeStatus = async (order, status) => {
    setBusy(true);
    try {
      const res = await adminAPI.updateOrderStatus(order.id, status);
      if (!ok(res)) throw new Error('Rejected');
      toast(`${order.order_number} is now ${STATUS[status]?.label.toLowerCase() || status}`);
      await fetchOrders(true);
    } catch (err) {
      console.error('Status update failed:', err);
      toast(err?.response?.data?.message || 'Could not update the order status', 'error');
    } finally {
      setBusy(false);
    }
  };

  const askStatus = (order, status) => {
    const closing = CLOSED.includes(status);
    setConfirm({
      title: `${NEXT_STEP[order.status]?.to === status ? NEXT_STEP[order.status].label : `Set to ${STATUS[status]?.label}`}?`,
      text: closing
        ? `${order.order_number} will be marked ${STATUS[status].label.toLowerCase()}.`
        : `${order.order_number} will move from ${STATUS[order.status]?.label.toLowerCase()} to ${STATUS[status]?.label.toLowerCase()}.`,
      danger: closing,
      run: () => changeStatus(order, status),
    });
  };

  const submitAssign = async () => {
    if (!assignFor || !assignAgentId) return;
    setBusy(true);
    try {
      const res = await adminAPI.assignAgent(assignFor.id, assignAgentId);
      if (!ok(res)) throw new Error('Rejected');
      toast(`Agent assigned to ${assignFor.order_number}`);
      setAssignFor(null);
      await fetchOrders(true);
    } catch (err) {
      console.error('Assign failed:', err);
      toast(err?.response?.data?.message || 'Could not assign the agent', 'error');
    } finally {
      setBusy(false);
    }
  };

  const bulkSet = (status) => {
    const ids = [...selected];
    setConfirm({
      title: `${STATUS[status].label} ${ids.length} order${ids.length > 1 ? 's' : ''}?`,
      text: 'This changes every selected order at once.',
      danger: CLOSED.includes(status),
      run: async () => {
        setBusy(true);
        try {
          if (typeof adminAPI.bulkUpdateOrders !== 'function') {
            throw new Error('bulkUpdateOrders is missing from services/api.js');
          }
          await adminAPI.bulkUpdateOrders(ids, status);
          toast(`${ids.length} order${ids.length > 1 ? 's' : ''} updated`);
          setSelected([]);
          await fetchOrders(true);
        } catch (err) {
          console.error('Bulk update failed:', err);
          toast('Could not update the selected orders', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const exportCSV = async () => {
    try {
      const res = await adminAPI.exportOrders?.();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `orders_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('Orders exported');
    } catch (err) {
      console.error('Export failed:', err);
      toast('Could not export orders', 'error');
    }
  };

  const toggleAll = (checked) => {
    const ids = pageRows.map((o) => o.id);
    setSelected((sel) => (checked ? [...new Set([...sel, ...ids])] : sel.filter((id) => !ids.includes(id))));
  };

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
    <Box sx={{ pb: selected.length ? 10 : 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Orders</Typography>
          <Typography variant="body2" color="text.secondary">
            {summary.needsAgent > 0
              ? `${summary.needsAgent} order${summary.needsAgent > 1 ? 's are' : ' is'} waiting for an agent`
              : 'Every order has an agent'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <FormControlLabel
            control={<Switch size="small" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />}
            label={<Typography variant="body2">Auto-refresh</Typography>}
          />
          <Tooltip title="Refresh now">
            <span>
              <IconButton onClick={() => fetchOrders(true)} disabled={refreshing}>
                {refreshing ? <CircularProgress size={20} /> : <Refresh />}
              </IconButton>
            </span>
          </Tooltip>
          <Button variant="outlined" startIcon={<Download />} onClick={exportCSV}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}>
            Export
          </Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}
            sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}>
            New order
          </Button>
        </Box>
      </Box>

      {/* Summary */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Tile label="Needs an agent" value={summary.needsAgent} hint="Click to review"
            accent={summary.needsAgent ? '#D97706' : Colors.gray[300]} onClick={() => setStage('pending')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="On the road" value={summary.inProgress} hint="Assigned to delivered"
            accent="#2563EB" onClick={() => setStage('out_for_delivery')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Completed today" value={summary.doneToday} hint="Delivered or confirmed"
            accent="#16A34A" onClick={() => setStage('delivered')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Today's sales" value={money(summary.todayRevenue)}
            hint={`${summary.todayCount} order${summary.todayCount === 1 ? '' : 's'} placed today`} accent={Colors.primary} />
        </Grid>
      </Grid>

      {/* Pipeline filter */}
      <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'flex', gap: 0.5, overflowX: 'auto' }}>
        {PIPELINE.map((p) => {
          const active = stage === p.key;
          const empty = counts[p.key] === 0 && p.key !== 'all';
          return (
            <Button
              key={p.key}
              onClick={() => setStage(p.key)}
              sx={{
                flex: '0 0 auto', textTransform: 'none', borderRadius: 1.5, px: 2, py: 1,
                color: active ? '#fff' : empty ? Colors.gray[400] : 'text.primary',
                bgcolor: active ? Colors.primary : 'transparent',
                '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray[100] },
              }}
            >
              <Box sx={{ textAlign: 'left' }}>
                <Typography sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.1 }}>{counts[p.key]}</Typography>
                <Typography variant="caption" sx={{ opacity: active ? 0.9 : 0.75 }}>{p.label}</Typography>
              </Box>
            </Button>
          );
        })}
      </Paper>

      {/* Search + date */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small" placeholder="Search order number, customer, phone or agent"
          value={search} onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: '1 1 320px', maxWidth: 520, bgcolor: '#fff' }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ color: Colors.gray[400] }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton>
              </InputAdornment>
            ) : null,
          }}
        />
        <FormControl size="small" sx={{ minWidth: 150, bgcolor: '#fff' }}>
          <InputLabel>Placed</InputLabel>
          <Select value={dateRange} label="Placed" onChange={(e) => setDateRange(e.target.value)}>
            <MenuItem value="all">Any time</MenuItem>
            <MenuItem value="today">Today</MenuItem>
            <MenuItem value="week">Last 7 days</MenuItem>
            <MenuItem value="month">Last 30 days</MenuItem>
          </Select>
        </FormControl>
        {(stage !== 'all' || search || dateRange !== 'all') && (
          <Button onClick={() => { setStage('all'); setSearch(''); setDateRange('all'); }}>Clear filters</Button>
        )}
      </Box>

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table sx={{ minWidth: 860 }}>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  checked={allOnPageSelected}
                  indeterminate={!allOnPageSelected && pageRows.some((o) => selected.includes(o.id))}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </TableCell>
              <TableCell>Order</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Agent</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Placed</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((o) => {
              const unassigned = !o.agent_id;
              const stale = o.status === 'pending' && Date.now() - new Date(o.created_at).getTime() > 15 * 60000;
              return (
                <TableRow
                  key={o.id} hover onClick={() => setOpenId(o.id)}
                  selected={selected.includes(o.id)}
                  sx={{ cursor: 'pointer', '& td': { borderBottomColor: Colors.gray[100] } }}
                >
                  <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.includes(o.id)}
                      onChange={(e) => setSelected((sel) => (e.target.checked ? [...sel, o.id] : sel.filter((id) => id !== o.id)))}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>{o.order_number}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {o.quantity || 1} × {o.product_name || 'Product'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{o.customer_name || 'N/A'}</Typography>
                    <Typography variant="caption" color="text.secondary">{o.customer_phone}</Typography>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {unassigned ? (
                      <Button size="small" variant="outlined" startIcon={<PersonAddAlt1 />}
                        onClick={() => { setAssignFor(o); setAssignAgentId(null); }}
                        sx={{ borderColor: '#D97706', color: '#B45309' }}>
                        Assign
                      </Button>
                    ) : (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 26, height: 26, fontSize: 13, bgcolor: Colors.primary }}>
                          {o.agent_business?.charAt(0) || 'A'}
                        </Avatar>
                        <Typography variant="body2">{o.agent_business}</Typography>
                      </Box>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={600}>{money(o.total_amount)}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                      {o.payment_method || '–'} · {o.payment_status || '–'}
                    </Typography>
                  </TableCell>
                  <TableCell><StatusChip status={o.status} /></TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ color: stale ? '#B91C1C' : 'inherit', fontWeight: stale ? 700 : 400 }}>
                      {timeAgo(o.created_at)}
                    </Typography>
                    {stale && <Typography variant="caption" sx={{ color: '#B91C1C' }}>Waiting</Typography>}
                  </TableCell>
                  <TableCell align="right" sx={{ width: 48 }}>
                    <ChevronRight sx={{ color: Colors.gray[400] }} />
                  </TableCell>
                </TableRow>
              );
            })}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                  <Inbox sx={{ fontSize: 40, color: Colors.gray[300] }} />
                  <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 600 }}>
                    {orders.length === 0 ? 'No orders yet' : 'No orders match these filters'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {orders.length === 0
                      ? 'Create the first order for a customer.'
                      : 'Try a different status or clear the search.'}
                  </Typography>
                  {orders.length === 0 && (
                    <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}
                      sx={{ bgcolor: Colors.primary }}>New order</Button>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div" count={filtered.length} page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage} rowsPerPageOptions={[10, 25, 50, 100]}
          onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
        />
      </TableContainer>

      {/* Bulk bar */}
      {selected.length > 0 && (
        <Paper elevation={8} sx={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 1200,
          px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 2, borderRadius: 3,
          bgcolor: Colors.gray[900] || '#111827', color: '#fff', maxWidth: 'calc(100vw - 32px)', flexWrap: 'wrap',
        }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{selected.length} selected</Typography>
          <Button size="small" variant="contained" color="success" onClick={() => bulkSet('confirmed')}>Confirm</Button>
          <Button size="small" variant="contained" color="info" onClick={() => bulkSet('delivered')}>Mark delivered</Button>
          <Button size="small" variant="contained" color="error" onClick={() => bulkSet('cancelled')}>Cancel</Button>
          <Button size="small" sx={{ color: '#fff' }} onClick={() => setSelected([])}>Clear</Button>
        </Paper>
      )}

      {/* Order drawer */}
      <OrderDrawer
        order={openOrder}
        onClose={() => setOpenId(null)}
        busy={busy}
        onAssign={(o) => { setAssignFor(o); setAssignAgentId(o.agent_id || null); }}
        onStatus={askStatus}
      />

      {/* Assign dialog */}
      <Dialog open={!!assignFor} onClose={() => !busy && setAssignFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{assignFor?.agent_id ? 'Change agent' : 'Assign an agent'}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {assignFor?.order_number} · {assignFor?.customer_name} · {assignFor?.delivery_address}
          </DialogContentText>
          <Autocomplete
            options={agents}
            value={agents.find((a) => a.id === assignAgentId) || null}
            onChange={(_, v) => setAssignAgentId(v?.id || null)}
            getOptionLabel={(a) => a.business_name || ''}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText="No approved agents available"
            renderOption={(props, a) => (
              <li {...props} key={a.id}>
                <Box>
                  <Typography variant="body2" fontWeight={600}>{a.business_name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {a.full_name} · {a.phone_number}
                    {a.is_online ? ' · online' : ' · offline'}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(params) => <TextField {...params} label="Agent" autoFocus />}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignFor(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" disabled={!assignAgentId || busy} onClick={submitAssign}
            sx={{ bgcolor: Colors.primary }}>
            {busy ? 'Assigning…' : 'Assign agent'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm dialog */}
      <Dialog open={!!confirm} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth>
        {confirm && (
          <>
            <DialogTitle>{confirm.title}</DialogTitle>
            <DialogContent><DialogContentText>{confirm.text}</DialogContentText></DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)} disabled={busy}>Go back</Button>
              <Button
                variant="contained" color={confirm.danger ? 'error' : 'primary'} disabled={busy}
                onClick={async () => { await confirm.run(); setConfirm(null); }}
                sx={confirm.danger ? undefined : { bgcolor: Colors.primary }}
              >
                {busy ? 'Working…' : 'Confirm'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <CreateOrderDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => { toast('Order created'); await fetchOrders(true); }}
        onError={(m) => toast(m, 'error')}
      />

      <Snackbar
        open={snack.open} autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={snack.severity} variant="filled" onClose={() => setSnack((s) => ({ ...s, open: false }))}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Order drawer                                                        */
/* ------------------------------------------------------------------ */
function Section({ title, children }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>{title}</Typography>
      {children}
    </Box>
  );
}

function Row({ label, children }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" component="div" sx={{ textAlign: 'right', fontWeight: 500 }}>{children}</Typography>
    </Box>
  );
}

function OrderDrawer({ order, onClose, busy, onAssign, onStatus }) {
  const [override, setOverride] = useState('');
  useEffect(() => { setOverride(''); }, [order?.id, order?.status]);

  const closed = order && CLOSED.includes(order.status);
  const step = order ? FLOW.indexOf(order.status) : -1;
  const next = order && NEXT_STEP[order.status];

  return (
    <Drawer anchor="right" open={!!order} onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 460 } } }}>
      {order && (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ p: 2.5, borderBottom: `1px solid ${Colors.gray[200]}`, display: 'flex', justifyContent: 'space-between' }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{order.order_number}</Typography>
                <StatusChip status={order.status} />
              </Box>
              <Typography variant="body2" color="text.secondary">
                Placed {fmtDateTime(order.created_at)} ({timeAgo(order.created_at)})
              </Typography>
            </Box>
            <IconButton onClick={onClose}><Close /></IconButton>
          </Box>

          <Box sx={{ p: 2.5, flex: 1, overflowY: 'auto' }}>
            {/* Primary action */}
            {!closed && (
              <Box sx={{ mb: 3 }}>
                {order.status === 'pending' && (
                  <Button fullWidth size="large" variant="contained" startIcon={<PersonAddAlt1 />}
                    onClick={() => onAssign(order)} sx={{ bgcolor: Colors.primary }}>
                    Assign an agent
                  </Button>
                )}
                {order.status === 'assigned' && (
                  <Alert severity="info" action={<Button size="small" onClick={() => onAssign(order)}>Change</Button>}>
                    Waiting for {order.agent_business} to accept.
                  </Alert>
                )}
                {next && (
                  <Button fullWidth size="large" variant="contained" disabled={busy}
                    onClick={() => onStatus(order, next.to)} sx={{ bgcolor: Colors.primary }}>
                    {next.label}
                  </Button>
                )}
              </Box>
            )}
            {closed && <Alert severity="error" sx={{ mb: 3 }}>This order was {STATUS[order.status].label.toLowerCase()}.</Alert>}

            {/* Customer */}
            <Section title="Customer">
              <Typography variant="body1" fontWeight={600}>{order.customer_name || 'N/A'}</Typography>
              {order.customer_phone && (
                <Link href={`tel:${order.customer_phone}`} underline="hover"
                  sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                  <Phone sx={{ fontSize: 16 }} /> {order.customer_phone}
                </Link>
              )}
              <Box sx={{ display: 'flex', gap: 0.5, mt: 1, color: 'text.secondary' }}>
                <PlaceOutlined sx={{ fontSize: 18, mt: '2px' }} />
                <Typography variant="body2">{order.delivery_address || 'No address given'}</Typography>
              </Box>
              {order.delivery_instructions && (
                <Alert severity="warning" icon={false} sx={{ mt: 1.5, py: 0 }}>{order.delivery_instructions}</Alert>
              )}
            </Section>

            {/* Items */}
            <Section title="Order">
              <Row label="Product">{order.product_name || 'N/A'}</Row>
              <Row label="Quantity">{order.quantity || 1}</Row>
              <Row label="Unit price">{money(order.unit_price)}</Row>
              <Divider sx={{ my: 1 }} />
              <Row label="Total"><Box component="span" sx={{ fontSize: 16, fontWeight: 700 }}>{money(order.total_amount)}</Box></Row>
              <Row label="Payment"><Box component="span" sx={{ textTransform: 'capitalize' }}>{order.payment_method || '–'} · {order.payment_status || '–'}</Box></Row>
            </Section>

            {/* Agent */}
            <Section title="Agent">
              {order.agent_id ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{ bgcolor: Colors.primary }}>{order.agent_business?.charAt(0)}</Avatar>
                    <Typography variant="body2" fontWeight={600}>{order.agent_business}</Typography>
                  </Box>
                  {!closed && <Button size="small" onClick={() => onAssign(order)}>Change</Button>}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">No agent assigned yet.</Typography>
              )}
            </Section>

            {/* Progress */}
            {!closed && step >= 0 && (
              <Section title="Progress">
                <Stepper activeStep={step} orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 10 } }}>
                  {FLOW.map((s) => (
                    <Step key={s}>
                      <StepLabel
                        StepIconProps={{ sx: { '&.Mui-active, &.Mui-completed': { color: Colors.primary } } }}
                      >
                        {STATUS[s].label}
                      </StepLabel>
                    </Step>
                  ))}
                </Stepper>
              </Section>
            )}

            {/* Manual override */}
            <Section title="Set status manually">
              <Box sx={{ display: 'flex', gap: 1 }}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select value={override} label="Status" onChange={(e) => setOverride(e.target.value)}>
                    {Object.entries(STATUS).filter(([k]) => k !== order.status).map(([k, v]) => (
                      <MenuItem key={k} value={k}>
                        <FiberManualRecord sx={{ fontSize: 10, mr: 1, color: v.color }} />{v.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Button variant="outlined" disabled={!override || busy}
                  color={CLOSED.includes(override) ? 'error' : 'primary'}
                  onClick={() => onStatus(order, override)}>
                  Apply
                </Button>
              </Box>
            </Section>
          </Box>
        </Box>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ */
/* Create order dialog                                                 */
/* ------------------------------------------------------------------ */
const BLANK = {
  quantity: 1, delivery_fee: 100, delivery_address: '',
  special_instructions: '', payment_method: 'cash',
};

function CreateOrderDialog({ open, onClose, onCreated, onError }) {
  const [form, setForm] = useState(BLANK);
  const [customer, setCustomer] = useState(null);
  const [product, setProduct] = useState(null);
  const [agent, setAgent] = useState(null);
  const [products, setProducts] = useState([]);
  const [agentOptions, setAgentOptions] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [customerInput, setCustomerInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const reqId = useRef(0);

  // Reset and load lookups every time the dialog opens
  useEffect(() => {
    if (!open) return;
    setForm(BLANK); setCustomer(null); setProduct(null); setAgent(null);
    setCustomerOptions([]); setCustomerInput('');
    (async () => {
      try { setProducts(unwrap(await adminAPI.getProductsList())); }
      catch (e) { console.error(e); onError('Could not load products'); }
      try { setAgentOptions(unwrap(await adminAPI.getAgentsList())); }
      catch (e) { console.error(e); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Debounced, race-safe customer search
  useEffect(() => {
    if (!open) return undefined;
    const term = customerInput.trim();
    if (term.length < 2 || (customer && customerInput === `${customer.full_name} (${customer.phone_number})`)) {
      setCustomerOptions(customer ? [customer] : []);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      try {
        const rows = unwrap(await adminAPI.getCustomersList(term));
        if (id === reqId.current) setCustomerOptions(rows);
      } catch (e) {
        console.error(e);
        if (id === reqId.current) setCustomerOptions([]);
      } finally {
        if (id === reqId.current) setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerInput, open]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const subtotal = product ? num(product.base_price) * form.quantity : 0;
  const total = subtotal + num(form.delivery_fee);
  const canSubmit = customer && product && form.delivery_address.trim() && form.quantity >= 1;

  const submit = async () => {
    setSaving(true);
    try {
      const res = await adminAPI.createOrderForCustomer({
        customer_id: customer.id,
        product_id: product.id,
        agent_id: agent?.id || '',
        quantity: form.quantity,
        delivery_fee: form.delivery_fee,
        delivery_address: form.delivery_address.trim(),
        special_instructions: form.special_instructions.trim(),
        payment_method: form.payment_method,
        payment_status: 'pending',
      });
      if (!ok(res)) throw new Error('Rejected');
      onClose();
      await onCreated();
    } catch (err) {
      console.error('Create order failed:', err);
      onError(err?.response?.data?.message || 'Could not create the order');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        New order
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={3}>
          <Grid item xs={12} md={7}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Autocomplete
                options={customerOptions}
                loading={searching}
                filterOptions={(x) => x}
                value={customer}
                onChange={(_, v) => setCustomer(v)}
                inputValue={customerInput}
                onInputChange={(_, v) => setCustomerInput(v)}
                getOptionLabel={(o) => (o ? `${o.full_name} (${o.phone_number})` : '')}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                noOptionsText={customerInput.trim().length < 2 ? 'Type at least 2 characters' : 'No customers found'}
                renderInput={(p) => <TextField {...p} required label="Customer" placeholder="Name or phone number" />}
              />
              <Autocomplete
                options={products}
                value={product}
                onChange={(_, v) => setProduct(v)}
                getOptionLabel={(o) => (o ? `${o.brand_name} ${o.name}` : '')}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                renderOption={(props, o) => (
                  <li {...props} key={o.id}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                      <span>{o.brand_name} {o.name}</span>
                      <Typography variant="body2" color="text.secondary">{money(o.base_price)}</Typography>
                    </Box>
                  </li>
                )}
                renderInput={(p) => <TextField {...p} required label="Product" />}
              />
              <Box sx={{ display: 'flex', gap: 2 }}>
                <TextField label="Quantity" type="number" required fullWidth value={form.quantity}
                  onChange={(e) => set({ quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                  inputProps={{ min: 1 }} />
                <TextField label="Delivery fee (KES)" type="number" fullWidth value={form.delivery_fee}
                  onChange={(e) => set({ delivery_fee: Math.max(0, parseFloat(e.target.value) || 0) })}
                  inputProps={{ min: 0 }} />
              </Box>
              <TextField label="Delivery address" required multiline rows={2} value={form.delivery_address}
                onChange={(e) => set({ delivery_address: e.target.value })}
                placeholder="Estate, street, house number, landmark" />
              <TextField label="Notes for the agent" multiline rows={2} value={form.special_instructions}
                onChange={(e) => set({ special_instructions: e.target.value })} />
            </Box>
          </Grid>

          <Grid item xs={12} md={5}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Autocomplete
                options={agentOptions}
                value={agent}
                onChange={(_, v) => setAgent(v)}
                getOptionLabel={(o) => (o ? o.business_name : '')}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                renderInput={(p) => <TextField {...p} label="Agent (optional)" helperText="Leave empty to assign later" />}
              />
              <FormControl fullWidth>
                <InputLabel>Payment</InputLabel>
                <Select value={form.payment_method} label="Payment" onChange={(e) => set({ payment_method: e.target.value })}>
                  <MenuItem value="cash">Cash on delivery</MenuItem>
                  <MenuItem value="mpesa">M-PESA</MenuItem>
                </Select>
              </FormControl>

              <Paper variant="outlined" sx={{ p: 2, bgcolor: Colors.gray[50] }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Summary</Typography>
                <Row label={product ? `${form.quantity} × ${product.name}` : 'Product'}>{money(subtotal)}</Row>
                <Row label="Delivery">{money(form.delivery_fee)}</Row>
                <Divider sx={{ my: 1 }} />
                <Row label="Total">
                  <Box component="span" sx={{ fontSize: 18, fontWeight: 700, color: Colors.primary }}>{money(total)}</Box>
                </Row>
              </Paper>
            </Box>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!canSubmit || saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Creating…' : 'Create order'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}