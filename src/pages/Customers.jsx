// 📁 admin-web/src/pages/Customers.jsx
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Chip, IconButton, TextField, InputAdornment,
  CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText,
  DialogActions, Snackbar, Alert, Tooltip, FormControl, InputLabel, Select, MenuItem,
  Divider, Avatar, Drawer, Checkbox, Grid, Switch, FormControlLabel, Skeleton, Link,
  Tabs, Tab,
} from '@mui/material';
import {
  Search, Refresh, Download, Add, Close, Phone, Email, Edit, Block, CheckCircle,
  DeleteOutline, Inbox, ChevronRight, Verified, Star, Person, Lock, Visibility,
  VisibilityOff,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI, authAPI } from '../services/api';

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

const fmtDate = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleDateString([], { dateStyle: 'medium' });
};
const fmtDateTime = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};
const timeAgo = (value) => {
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (!isFinite(s)) return '–';
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
};

const joinedOf = (c) => c.joined_at || c.created_at;
const isActive = (c) => c.is_active !== false;
const isNewThisMonth = (c) => {
  const d = new Date(joinedOf(c));
  const now = new Date();
  return !isNaN(d) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
};

/* ------------------------------------------------------------------ */
/* Status models                                                       */
/* ------------------------------------------------------------------ */
const ORDER_STATUS = {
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

const GENERIC_STATUS = {
  paid:        { color: '#15803D', bg: '#DCFCE7' },
  completed:   { color: '#15803D', bg: '#DCFCE7' },
  resolved:    { color: '#15803D', bg: '#DCFCE7' },
  closed:      { color: '#374151', bg: '#F3F4F6' },
  pending:     { color: '#B45309', bg: '#FEF3C7' },
  open:        { color: '#B45309', bg: '#FEF3C7' },
  in_progress: { color: '#1D4ED8', bg: '#DBEAFE' },
  failed:      { color: '#B91C1C', bg: '#FEE2E2' },
  high:        { color: '#B91C1C', bg: '#FEE2E2' },
  medium:      { color: '#B45309', bg: '#FEF3C7' },
  low:         { color: '#1D4ED8', bg: '#DBEAFE' },
};

function Pill({ text, color, bg }) {
  return (
    <Chip size="small" label={text}
      sx={{ bgcolor: bg, color, fontWeight: 600, borderRadius: 1.5, textTransform: 'capitalize' }} />
  );
}

function OrderStatusChip({ status }) {
  const c = ORDER_STATUS[status] || { label: status || '–', color: '#374151', bg: '#F3F4F6' };
  return <Pill text={c.label} color={c.color} bg={c.bg} />;
}

function GenericChip({ status }) {
  const key = String(status || '').toLowerCase();
  const c = GENERIC_STATUS[key] || { color: '#374151', bg: '#F3F4F6' };
  return <Pill text={String(status || '–').replace(/_/g, ' ')} color={c.color} bg={c.bg} />;
}

function ActiveChip({ active }) {
  return active
    ? <Pill text="Active" color="#15803D" bg="#DCFCE7" />
    : <Pill text="Inactive" color="#B91C1C" bg="#FEE2E2" />;
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */
const FILTERS = [
  { key: 'all',      label: 'All',            match: () => true },
  { key: 'active',   label: 'Active',         match: (c) => isActive(c) },
  { key: 'inactive', label: 'Inactive',       match: (c) => !isActive(c) },
  { key: 'new',      label: 'New this month', match: (c) => isNewThisMonth(c) },
  { key: 'never',    label: 'Never ordered',  match: (c) => num(c.orders_count) === 0 },
];

const SORTS = {
  newest: { label: 'Newest first',  fn: (a, b) => new Date(joinedOf(b)) - new Date(joinedOf(a)) },
  oldest: { label: 'Oldest first',  fn: (a, b) => new Date(joinedOf(a)) - new Date(joinedOf(b)) },
  spent:  { label: 'Most spent',    fn: (a, b) => num(b.total_spent) - num(a.total_spent) },
  orders: { label: 'Most orders',   fn: (a, b) => num(b.orders_count) - num(a.orders_count) },
  name:   { label: 'Name A to Z',   fn: (a, b) => String(a.full_name || '').localeCompare(String(b.full_name || '')) },
};

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */
function Tile({ label, value, hint, accent, onClick }) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{
        p: 2.5, height: '100%', borderLeft: `4px solid ${accent}`,
        cursor: onClick ? 'pointer' : 'default', transition: 'box-shadow .15s',
        '&:hover': onClick ? { boxShadow: 3 } : undefined,
      }}
    >
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{hint}</Typography>
    </Paper>
  );
}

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

function EmptyNote({ text }) {
  return (
    <Box sx={{ textAlign: 'center', py: 5 }}>
      <Inbox sx={{ fontSize: 36, color: Colors.gray[300] }} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{text}</Typography>
    </Box>
  );
}

function ListRow({ title, sub, right, chip }) {
  return (
    <Box sx={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2,
      py: 1.25, borderBottom: `1px solid ${Colors.gray[100]}`,
    }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{sub}</Typography>
      </Box>
      <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
        {right && <Typography variant="body2" fontWeight={600}>{right}</Typography>}
        {chip}
      </Box>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */
export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [selected, setSelected] = useState([]);

  const [openId, setOpenId] = useState(null);
  const [editFor, setEditFor] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, text, run, danger, label }
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const toast = useCallback((message, severity = 'success') => setSnack({ open: true, message, severity }), []);

  /* ---------- data ---------- */
  const fetchCustomers = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const res = await adminAPI.getCustomers();
      setCustomers(unwrap(res));
    } catch (err) {
      console.error('Error fetching customers:', err);
      toast('Could not load customers. Check your connection and try again.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  /* ---------- derived ---------- */
  const counts = useMemo(() => {
    const c = {};
    FILTERS.forEach((f) => { c[f.key] = customers.filter(f.match).length; });
    return c;
  }, [customers]);

  const summary = useMemo(() => {
    const spent = customers.reduce((s, c) => s + num(c.total_spent), 0);
    const orders = customers.reduce((s, c) => s + num(c.orders_count), 0);
    return {
      total: customers.length,
      active: counts.active || 0,
      fresh: counts.new || 0,
      spent,
      avgOrders: customers.length ? (orders / customers.length).toFixed(1) : '0',
    };
  }, [customers, counts]);

  const filtered = useMemo(() => {
    const def = FILTERS.find((f) => f.key === filter) || FILTERS[0];
    const term = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!def.match(c)) return false;
        if (!term) return true;
        return (
          c.full_name?.toLowerCase().includes(term) ||
          c.email?.toLowerCase().includes(term) ||
          String(c.phone_number || '').includes(term)
        );
      })
      .sort(SORTS[sort].fn);
  }, [customers, filter, search, sort]);

  useEffect(() => { setPage(0); }, [filter, search, sort, rowsPerPage]);
  useEffect(() => { setSelected((sel) => sel.filter((id) => customers.some((c) => c.id === id))); }, [customers]);

  const pageRows = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const openCustomer = customers.find((c) => c.id === openId) || null;
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((c) => selected.includes(c.id));

  /* ---------- actions ---------- */
  const setActive = async (customer, active) => {
    setBusy(true);
    try {
      await adminAPI.toggleCustomerStatus(customer.id, active);
      toast(`${customer.full_name} ${active ? 'activated' : 'deactivated'}`);
      await fetchCustomers(true);
    } catch (err) {
      console.error('Toggle status failed:', err);
      toast(err?.response?.data?.error || 'Could not change the account status', 'error');
    } finally {
      setBusy(false);
    }
  };

  const askToggle = (customer) => {
    const active = isActive(customer);
    if (!active) {
      setActive(customer, true);
      return;
    }
    setConfirm({
      title: `Deactivate ${customer.full_name}?`,
      text: 'They will not be able to sign in or place orders until you activate the account again.',
      label: 'Deactivate',
      danger: true,
      run: () => setActive(customer, false),
    });
  };

  const askDelete = (customer) => {
    setConfirm({
      title: `Delete ${customer.full_name}?`,
      text: 'The account is moved to Trash. You can restore it from the Trash page.',
      label: 'Delete',
      danger: true,
      run: async () => {
        setBusy(true);
        try {
          await adminAPI.deleteCustomer(customer.id);
          toast(`${customer.full_name} moved to trash`);
          if (openId === customer.id) setOpenId(null);
          await fetchCustomers(true);
        } catch (err) {
          console.error('Delete failed:', err);
          toast(err?.response?.data?.error || 'Could not delete the customer', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const bulkRun = (kind) => {
    const ids = [...selected];
    const n = ids.length;
    const plural = n > 1 ? 's' : '';
    const meta = {
      activate:   { title: `Activate ${n} customer${plural}?`,   label: 'Activate',   danger: false, fn: (id) => adminAPI.toggleCustomerStatus(id, true) },
      deactivate: { title: `Deactivate ${n} customer${plural}?`, label: 'Deactivate', danger: true,  fn: (id) => adminAPI.toggleCustomerStatus(id, false) },
      delete:     { title: `Delete ${n} customer${plural}?`,     label: 'Delete',     danger: true,  fn: (id) => adminAPI.deleteCustomer(id) },
    }[kind];

    setConfirm({
      title: meta.title,
      text: kind === 'delete'
        ? 'Selected accounts are moved to Trash and can be restored from there.'
        : 'This changes every selected account at once.',
      label: meta.label,
      danger: meta.danger,
      run: async () => {
        setBusy(true);
        const results = await Promise.allSettled(ids.map(meta.fn));
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed === 0) toast(`${n} customer${plural} updated`);
        else toast(`${n - failed} updated, ${failed} failed`, 'warning');
        setSelected([]);
        await fetchCustomers(true);
        setBusy(false);
      },
    });
  };

  const exportCSV = async () => {
    try {
      const res = await adminAPI.exportCustomers();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `customers_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('Customers exported');
    } catch (err) {
      console.error('Export failed:', err);
      toast('Could not export customers', 'error');
    }
  };

  const toggleAll = (checked) => {
    const ids = pageRows.map((c) => c.id);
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
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Customers</Typography>
          <Typography variant="body2" color="text.secondary">
            {summary.fresh > 0
              ? `${summary.fresh} new customer${summary.fresh > 1 ? 's' : ''} joined this month`
              : 'No new customers this month yet'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Tooltip title="Refresh now">
            <span>
              <IconButton onClick={() => fetchCustomers(true)} disabled={refreshing}>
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
            New customer
          </Button>
        </Box>
      </Box>

      {/* Summary */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Tile label="Total customers" value={summary.total} hint="Click to see everyone"
            accent={Colors.primary} onClick={() => setFilter('all')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Active" value={summary.active}
            hint={`${summary.total - summary.active} inactive`}
            accent="#16A34A" onClick={() => setFilter('active')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="New this month" value={summary.fresh} hint="Joined since the 1st"
            accent="#2563EB" onClick={() => setFilter('new')} />
        </Grid>
        <Grid item xs={6} md={3}>
          <Tile label="Total spent" value={money(summary.spent)}
            hint={`${summary.avgOrders} orders per customer`} accent="#D97706" />
        </Grid>
      </Grid>

      {/* Filter pills */}
      <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'flex', gap: 0.5, overflowX: 'auto' }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const empty = counts[f.key] === 0 && f.key !== 'all';
          return (
            <Button
              key={f.key}
              onClick={() => setFilter(f.key)}
              sx={{
                flex: '0 0 auto', textTransform: 'none', borderRadius: 1.5, px: 2, py: 1,
                color: active ? '#fff' : empty ? Colors.gray[400] : 'text.primary',
                bgcolor: active ? Colors.primary : 'transparent',
                '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray[100] },
              }}
            >
              <Box sx={{ textAlign: 'left' }}>
                <Typography sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.1 }}>{counts[f.key]}</Typography>
                <Typography variant="caption" sx={{ opacity: active ? 0.9 : 0.75 }}>{f.label}</Typography>
              </Box>
            </Button>
          );
        })}
      </Paper>

      {/* Search + sort */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small" placeholder="Search name, phone or email"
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
        <FormControl size="small" sx={{ minWidth: 170, bgcolor: '#fff' }}>
          <InputLabel>Sort by</InputLabel>
          <Select value={sort} label="Sort by" onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
          </Select>
        </FormControl>
        {(filter !== 'all' || search) && (
          <Button onClick={() => { setFilter('all'); setSearch(''); }}>Clear filters</Button>
        )}
      </Box>

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table sx={{ minWidth: 900 }}>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  checked={allOnPageSelected}
                  indeterminate={!allOnPageSelected && pageRows.some((c) => selected.includes(c.id))}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell align="right">Orders</TableCell>
              <TableCell align="right">Spent</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Joined</TableCell>
              <TableCell align="right" sx={{ width: 150 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((c) => {
              const active = isActive(c);
              return (
                <TableRow
                  key={c.id} hover onClick={() => setOpenId(c.id)}
                  selected={selected.includes(c.id)}
                  sx={{ cursor: 'pointer', '& td': { borderBottomColor: Colors.gray[100] } }}
                >
                  <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.includes(c.id)}
                      onChange={(e) => setSelected((sel) => (e.target.checked ? [...sel, c.id] : sel.filter((id) => id !== c.id)))}
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 34, height: 34, fontSize: 15, bgcolor: active ? Colors.primary : Colors.gray[400] }}>
                        {c.full_name?.charAt(0)?.toUpperCase() || 'C'}
                      </Avatar>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="body2" fontWeight={700}>{c.full_name || 'Unknown'}</Typography>
                          {c.is_verified && (
                            <Tooltip title="Verified"><Verified sx={{ fontSize: 15, color: '#16A34A' }} /></Tooltip>
                          )}
                        </Box>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{c.phone_number || 'N/A'}</Typography>
                    <Typography variant="caption" color="text.secondary">{c.email || 'No email'}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={600}>{num(c.orders_count)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {c.last_order ? `Last ${timeAgo(c.last_order)}` : 'No orders'}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={600}>{money(c.total_spent)}</Typography>
                  </TableCell>
                  <TableCell><ActiveChip active={active} /></TableCell>
                  <TableCell align="right">
                    <Typography variant="body2">{fmtDate(joinedOf(c))}</Typography>
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => setEditFor(c)}><Edit fontSize="small" /></IconButton>
                    </Tooltip>
                    <Tooltip title={active ? 'Deactivate' : 'Activate'}>
                      <IconButton size="small" disabled={busy}
                        sx={{ color: active ? '#B45309' : '#15803D' }}
                        onClick={() => askToggle(c)}>
                        {active ? <Block fontSize="small" /> : <CheckCircle fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" sx={{ color: '#B91C1C' }} onClick={() => askDelete(c)}>
                        <DeleteOutline fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <ChevronRight sx={{ color: Colors.gray[400], verticalAlign: 'middle', ml: 0.5 }} />
                  </TableCell>
                </TableRow>
              );
            })}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                  <Inbox sx={{ fontSize: 40, color: Colors.gray[300] }} />
                  <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 600 }}>
                    {customers.length === 0 ? 'No customers yet' : 'No customers match these filters'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {customers.length === 0
                      ? 'Create the first customer account.'
                      : 'Try a different filter or clear the search.'}
                  </Typography>
                  {customers.length === 0 && (
                    <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}
                      sx={{ bgcolor: Colors.primary }}>New customer</Button>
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
          <Button size="small" variant="contained" color="success" onClick={() => bulkRun('activate')}>Activate</Button>
          <Button size="small" variant="contained" color="warning" onClick={() => bulkRun('deactivate')}>Deactivate</Button>
          <Button size="small" variant="contained" color="error" onClick={() => bulkRun('delete')}>Delete</Button>
          <Button size="small" sx={{ color: '#fff' }} onClick={() => setSelected([])}>Clear</Button>
        </Paper>
      )}

      {/* Customer drawer */}
      <CustomerDrawer
        customer={openCustomer}
        busy={busy}
        onClose={() => setOpenId(null)}
        onEdit={(c) => setEditFor(c)}
        onToggle={askToggle}
      />

      {/* Edit dialog */}
      <EditDialog
        customer={editFor}
        onClose={() => setEditFor(null)}
        onSaved={async (name) => { toast(`${name} updated`); await fetchCustomers(true); }}
        onError={(m) => toast(m, 'error')}
      />

      {/* Create dialog */}
      <CreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={async (name) => { toast(`${name} created`); await fetchCustomers(true); }}
        onError={(m) => toast(m, 'error')}
      />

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
                {busy ? 'Working…' : confirm.label || 'Confirm'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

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
/* Customer drawer                                                     */
/* ------------------------------------------------------------------ */
function CustomerDrawer({ customer, busy, onClose, onEdit, onToggle }) {
  const [tab, setTab] = useState(0);
  const [data, setData] = useState({ orders: [], payments: [], chats: [], tickets: [] });
  const [loadingData, setLoadingData] = useState(false);
  const [failed, setFailed] = useState([]);
  const reqId = useRef(0);
  const id = customer?.id;

  // Load the customer's history each time a different customer is opened
  useEffect(() => {
    if (!id) return undefined;
    setTab(0);
    setData({ orders: [], payments: [], chats: [], tickets: [] });
    setFailed([]);
    setLoadingData(true);
    const mine = ++reqId.current;

    (async () => {
      const keys = ['orders', 'payments', 'chats', 'tickets'];
      const results = await Promise.allSettled([
        adminAPI.getCustomerOrders?.(id),
        adminAPI.getCustomerPayments?.(id),
        adminAPI.getCustomerChats?.(id),
        adminAPI.getCustomerTickets?.(id),
      ]);
      if (mine !== reqId.current) return; // a newer customer was opened
      const next = {};
      const bad = [];
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') next[keys[i]] = unwrap(r.value);
        else { next[keys[i]] = []; bad.push(keys[i]); }
      });
      setData(next);
      setFailed(bad);
      setLoadingData(false);
    })();

    return () => { reqId.current += 1; };
  }, [id]);

  const active = customer ? isActive(customer) : false;
  const rating = num(customer?.rating);
  const paidTotal = data.payments.reduce((s, p) => s + num(p.amount), 0);

  const tabs = [
    { label: 'Overview' },
    { label: `Orders${data.orders.length ? ` (${data.orders.length})` : ''}` },
    { label: 'Payments' },
    { label: 'Chats' },
    { label: 'Tickets' },
  ];

  const loader = (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}><CircularProgress size={28} /></Box>
  );

  return (
    <Drawer anchor="right" open={!!customer} onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 520 } } }}>
      {customer && (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {/* Header */}
          <Box sx={{ p: 2.5, borderBottom: `1px solid ${Colors.gray[200]}`, display: 'flex', justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <Avatar sx={{ width: 48, height: 48, bgcolor: active ? Colors.primary : Colors.gray[400] }}>
                {customer.full_name?.charAt(0)?.toUpperCase() || 'C'}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>{customer.full_name}</Typography>
                  <ActiveChip active={active} />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  Joined {fmtDate(joinedOf(customer))} ({timeAgo(joinedOf(customer))})
                </Typography>
              </Box>
            </Box>
            <IconButton onClick={onClose}><Close /></IconButton>
          </Box>

          {/* Quick actions */}
          <Box sx={{ px: 2.5, pt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {customer.phone_number && (
              <Button size="small" variant="outlined" startIcon={<Phone />}
                component="a" href={`tel:${customer.phone_number}`}>Call</Button>
            )}
            <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => onEdit(customer)}>Edit</Button>
            <Button size="small" variant="outlined" disabled={busy}
              color={active ? 'warning' : 'success'}
              startIcon={active ? <Block /> : <CheckCircle />}
              onClick={() => onToggle(customer)}>
              {active ? 'Deactivate' : 'Activate'}
            </Button>
          </Box>

          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{ px: 1.5, mt: 1, borderBottom: 1, borderColor: 'divider', '& .Mui-selected': { color: Colors.primary } }}
            TabIndicatorProps={{ sx: { bgcolor: Colors.primary } }}>
            {tabs.map((t) => <Tab key={t.label} label={t.label} sx={{ textTransform: 'none' }} />)}
          </Tabs>

          <Box sx={{ p: 2.5, flex: 1, overflowY: 'auto' }}>
            {failed.length > 0 && tab > 0 && failed.includes(['', 'orders', 'payments', 'chats', 'tickets'][tab]) && (
              <Alert severity="warning" sx={{ mb: 2 }}>Could not load this section. Reopen the customer to retry.</Alert>
            )}

            {/* Overview */}
            {tab === 0 && (
              <>
                <Grid container spacing={1.5} sx={{ mb: 3 }}>
                  {[
                    { l: 'Orders', v: num(customer.orders_count) },
                    { l: 'Spent', v: money(customer.total_spent) },
                    { l: 'Rating', v: rating > 0 ? rating.toFixed(1) : '–', icon: rating > 0 },
                  ].map((s) => (
                    <Grid item xs={4} key={s.l}>
                      <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{s.l}</Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{s.v}</Typography>
                          {s.icon && <Star sx={{ fontSize: 16, color: '#D97706' }} />}
                        </Box>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>

                <Section title="Contact">
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    {customer.phone_number ? (
                      <Link href={`tel:${customer.phone_number}`} underline="hover"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        <Phone sx={{ fontSize: 16 }} /> {customer.phone_number}
                      </Link>
                    ) : <Typography variant="body2" color="text.secondary">No phone number</Typography>}
                    {customer.email ? (
                      <Link href={`mailto:${customer.email}`} underline="hover"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        <Email sx={{ fontSize: 16 }} /> {customer.email}
                      </Link>
                    ) : <Typography variant="body2" color="text.secondary">No email</Typography>}
                  </Box>
                </Section>

                <Section title="Account">
                  <Row label="Status"><ActiveChip active={active} /></Row>
                  <Row label="Verified">{customer.is_verified ? 'Yes' : 'No'}</Row>
                  <Row label="Joined">{fmtDateTime(joinedOf(customer))}</Row>
                  <Divider sx={{ my: 1 }} />
                  <Row label="Last order">{customer.last_order ? `${fmtDate(customer.last_order)} (${timeAgo(customer.last_order)})` : 'No orders yet'}</Row>
                </Section>
              </>
            )}

            {/* Orders */}
            {tab === 1 && (loadingData ? loader : data.orders.length === 0 ? <EmptyNote text="No orders yet" /> : (
              data.orders.map((o) => (
                <ListRow
                  key={o.id}
                  title={o.order_number || o.id}
                  sub={`${o.quantity || 1} × ${o.product_name || 'Product'} · ${fmtDate(o.created_at)}`}
                  right={money(o.total_amount)}
                  chip={<OrderStatusChip status={o.status} />}
                />
              ))
            ))}

            {/* Payments */}
            {tab === 2 && (loadingData ? loader : data.payments.length === 0 ? <EmptyNote text="No payments found" /> : (
              <>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {data.payments.length} payment{data.payments.length > 1 ? 's' : ''} · {money(paidTotal)} in total
                </Typography>
                {data.payments.map((p) => (
                  <ListRow
                    key={p.id}
                    title={p.mpesa_receipt_number || p.transaction_id || p.id}
                    sub={`${p.payment_method || '–'} · ${fmtDate(p.created_at)}`}
                    right={money(p.amount)}
                    chip={<GenericChip status={p.status} />}
                  />
                ))}
              </>
            ))}

            {/* Chats */}
            {tab === 3 && (loadingData ? loader : data.chats.length === 0 ? <EmptyNote text="No chat history" /> : (
              data.chats.map((c) => (
                <ListRow
                  key={c.id}
                  title={c.agent_name || 'Support'}
                  sub={`${c.message || 'No message'} · ${timeAgo(c.created_at)}`}
                  chip={c.status ? <GenericChip status={c.status} /> : null}
                />
              ))
            ))}

            {/* Tickets */}
            {tab === 4 && (loadingData ? loader : data.tickets.length === 0 ? <EmptyNote text="No support tickets" /> : (
              data.tickets.map((t) => (
                <ListRow
                  key={t.id}
                  title={t.subject || t.title || 'Ticket'}
                  sub={`${t.priority ? `${t.priority} priority · ` : ''}${fmtDate(t.created_at)}`}
                  chip={<GenericChip status={t.status} />}
                />
              ))
            ))}
          </Box>
        </Box>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ */
/* Edit dialog                                                         */
/* ------------------------------------------------------------------ */
function EditDialog({ customer, onClose, onSaved, onError }) {
  const [form, setForm] = useState({ full_name: '', phone_number: '', email: '', is_active: true });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setForm({
      full_name: customer.full_name || '',
      phone_number: customer.phone_number || '',
      email: customer.email || '',
      is_active: isActive(customer),
    });
    setErrors({});
  }, [customer]);

  const submit = async () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Enter the customer’s name';
    if (form.phone_number.trim().length < 10) e.phone_number = 'Enter at least 10 digits';
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email address';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      await adminAPI.updateCustomer(customer.id, {
        full_name: form.full_name.trim(),
        phone_number: form.phone_number.trim(),
        email: form.email.trim() || null,
        is_active: form.is_active,
      });
      onClose();
      await onSaved(form.full_name.trim());
    } catch (err) {
      console.error('Update failed:', err);
      onError(err?.response?.data?.error || 'Could not save the changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!customer} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Edit customer
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 0.5 }}>
          <TextField label="Full name" required fullWidth value={form.full_name}
            error={!!errors.full_name} helperText={errors.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <TextField label="Phone number" required fullWidth value={form.phone_number}
            error={!!errors.phone_number} helperText={errors.phone_number}
            onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
          <TextField label="Email" fullWidth value={form.email}
            error={!!errors.email} helperText={errors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <FormControlLabel
            control={<Switch checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />}
            label={form.is_active ? 'Account is active' : 'Account is inactive'}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Create dialog                                                       */
/* ------------------------------------------------------------------ */
const BLANK = {
  full_name: '', phone_number: '', email: '', password: '', confirm_password: '',
  is_active: true, is_verified: true,
};

function CreateDialog({ open, onClose, onCreated, onError }) {
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setForm(BLANK); setErrors({}); setShowPw(false); }
  }, [open]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Enter the customer’s name';
    if (form.phone_number.trim().length < 10) e.phone_number = 'Enter at least 10 digits';
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email address';
    if (form.password.length < 6) e.password = 'Use at least 6 characters';
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const res = await authAPI.register({
        phone_number: form.phone_number.trim(),
        password: form.password,
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
        user_type: 'customer',
        is_verified: form.is_verified,
        is_active: form.is_active,
      });
      if (res?.data?.success === false) throw new Error(res.data.message || 'Rejected');
      onClose();
      await onCreated(form.full_name.trim());
    } catch (err) {
      console.error('Create customer failed:', err);
      onError(err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Could not create the customer');
    } finally {
      setSaving(false);
    }
  };

  const pwAdornment = (
    <InputAdornment position="end">
      <IconButton size="small" onClick={() => setShowPw((s) => !s)}>
        {showPw ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
      </IconButton>
    </InputAdornment>
  );

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        New customer
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2.5} sx={{ pt: 0.5 }}>
          <Grid item xs={12}>
            <TextField label="Full name" required fullWidth autoFocus value={form.full_name}
              error={!!errors.full_name} helperText={errors.full_name}
              onChange={(e) => set({ full_name: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><Person fontSize="small" /></InputAdornment> }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField label="Phone number" required fullWidth value={form.phone_number}
              error={!!errors.phone_number} helperText={errors.phone_number || 'For example 0712345678'}
              onChange={(e) => set({ phone_number: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><Phone fontSize="small" /></InputAdornment> }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField label="Email (optional)" type="email" fullWidth value={form.email}
              error={!!errors.email} helperText={errors.email}
              onChange={(e) => set({ email: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><Email fontSize="small" /></InputAdornment> }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField label="Password" required fullWidth type={showPw ? 'text' : 'password'} value={form.password}
              error={!!errors.password} helperText={errors.password || 'At least 6 characters'}
              onChange={(e) => set({ password: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><Lock fontSize="small" /></InputAdornment>, endAdornment: pwAdornment }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField label="Confirm password" required fullWidth type={showPw ? 'text' : 'password'} value={form.confirm_password}
              error={!!errors.confirm_password} helperText={errors.confirm_password}
              onChange={(e) => set({ confirm_password: e.target.value })}
              InputProps={{ startAdornment: <InputAdornment position="start"><Lock fontSize="small" /></InputAdornment> }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <FormControlLabel
              control={<Switch checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />}
              label={form.is_active ? 'Active' : 'Inactive'}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <FormControlLabel
              control={<Switch checked={form.is_verified} onChange={(e) => set({ is_verified: e.target.checked })} />}
              label={form.is_verified ? 'Verified' : 'Not verified'}
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Creating…' : 'Create customer'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}