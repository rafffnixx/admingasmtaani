// 📁 admin-web/src/pages/Agents.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Chip, IconButton, TextField, InputAdornment,
  CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText,
  DialogActions, Snackbar, Alert, Tooltip, FormControl, InputLabel, Select,
  MenuItem, Divider, Avatar, Drawer, Checkbox, Grid, Switch, FormControlLabel,
  Skeleton, Link, Tabs, Tab, Card, CardMedia, CardContent,
} from '@mui/material';
import {
  Search, Refresh, Download, Add, Close, Phone, Email, Edit, Block, CheckCircle,
  DeleteOutline, Inbox, Verified, Star, Person, Lock, Visibility, VisibilityOff,
  Pending, Store, Info, History, Payment, Chat, SupportAgent, StarBorder, Check,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

const API_BASE = process.env.REACT_APP_API_URL?.replace('/api', '') || 'https://gas-mtaani-backend.onrender.com';

/* ---------- helpers (same style as Customers.jsx) ---------- */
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

/* ---------- statuses ---------- */
function Pill({ text, color, bg }) {
  return (
    <Chip size="small" label={text}
      sx={{ bgcolor: bg, color, fontWeight: 600, borderRadius: 1.5 }} />
  );
}

function StatusChip({ agent }) {
  if (!agent) return <Pill text="Unknown" color="#374151" bg="#F3F4F6" />;
  if (agent.is_active === false)
    return <Pill text="Banned" color="#B91C1C" bg="#FEE2E2" />;
  if (agent.is_approved === false)
    return <Pill text="Pending" color="#B45309" bg="#FEF3C7" />;
  if (agent.is_online === true)
    return <Pill text="Online" color="#15803D" bg="#DCFCE7" />;
  return <Pill text="Approved" color="#1D4ED8" bg="#DBEAFE" />;
}

/* ---------- filters & sorts ---------- */
const FILTERS = [
  { key: 'all',      label: 'All',      match: () => true },
  { key: 'pending',  label: 'Pending',  match: (a) => !a.is_approved && a.is_active !== false },
  { key: 'approved', label: 'Approved', match: (a) => a.is_approved && a.is_active !== false },
  { key: 'online',   label: 'Online',   match: (a) => a.is_online && a.is_active !== false },
  { key: 'banned',   label: 'Banned',   match: (a) => a.is_active === false },
];

const SORTS = {
  newest:   { label: 'Newest first',     fn: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0) },
  name:     { label: 'Name A–Z',         fn: (a, b) => String(a.business_name || '').localeCompare(String(b.business_name || '')) },
  deliveries: { label: 'Most deliveries', fn: (a, b) => num(b.delivery_count) - num(a.delivery_count) },
  revenue:  { label: 'Highest revenue',  fn: (a, b) => num(b.total_revenue) - num(a.total_revenue) },
  rating:   { label: 'Highest rating',   fn: (a, b) => num(b.rating) - num(a.rating) },
};

/* ---------- tiles ---------- */
function Tile({ label, value, hint, accent, onClick }) {
  return (
    <Paper variant="outlined" onClick={onClick}
      sx={{ p: 2.5, height: '100%', borderLeft: `4px solid ${accent}`,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow .15s', '&:hover': onClick ? { boxShadow: 3 } : undefined }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{hint}</Typography>
    </Paper>
  );
}

function EmptyNote({ text, cta, onCta }) {
  return (
    <Box sx={{ textAlign: 'center', py: 5 }}>
      <Inbox sx={{ fontSize: 36, color: Colors.gray[300] }} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>{text}</Typography>
      {cta && <Button variant="contained" onClick={onCta} sx={{ bgcolor: Colors.primary }}>{cta}</Button>}
    </Box>
  );
}

/* ---------- main page ---------- */
export default function Agents() {
  const [agents, setAgents] = useState([]);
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
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const toast = useCallback((message, severity = 'success') =>
    setSnack({ open: true, message, severity }), []);

  const fetchAgents = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const res = await adminAPI.getAgents();
      setAgents(unwrap(res));
    } catch (err) {
      console.error('Error fetching agents:', err);
      toast('Could not load agents. Check your connection and try again.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);

  /* derived */
  const counts = useMemo(() => {
    const c = {};
    FILTERS.forEach((f) => { c[f.key] = agents.filter(f.match).length; });
    return c;
  }, [agents]);

  const summary = useMemo(() => ({
    total: agents.length,
    approved: counts.approved || 0,
    pending: counts.pending || 0,
    online: counts.online || 0,
    banned: counts.banned || 0,
  }), [agents, counts]);

  const filtered = useMemo(() => {
    const def = FILTERS.find((f) => f.key === filter) || FILTERS[0];
    const term = search.trim().toLowerCase();
    return agents
      .filter((a) => {
        if (!def.match(a)) return false;
        if (!term) return true;
        return (
          a.business_name?.toLowerCase().includes(term) ||
          a.full_name?.toLowerCase().includes(term) ||
          String(a.phone_number || '').includes(term) ||
          a.email?.toLowerCase().includes(term)
        );
      })
      .sort(SORTS[sort].fn);
  }, [agents, filter, search, sort]);

  useEffect(() => { setPage(0); }, [filter, search, sort, rowsPerPage]);
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => agents.some((a) => a.id === id)));
  }, [agents]);

  const pageRows = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const openAgent = agents.find((a) => a.id === openId) || null;
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((a) => selected.includes(a.id));

  /* actions */
  const runAction = async (fn, successMsg, errMsg) => {
    setBusy(true);
    try {
      await fn();
      toast(successMsg);
      await fetchAgents(true);
    } catch (err) {
      console.error(errMsg, err);
      toast(err?.response?.data?.error || errMsg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const askApprove = (agent) => {
    setConfirm({
      title: `Approve ${agent.business_name}?`,
      text: 'The agent will be able to accept orders and appear to customers.',
      label: 'Approve',
      danger: false,
      run: () => runAction(
        () => adminAPI.approveAgent(agent.id),
        `${agent.business_name} approved`,
        'Could not approve the agent'
      ),
    });
  };

  const askReject = (agent) => {
    setConfirm({
      title: `Reject ${agent.business_name}?`,
      text: 'The account will be deactivated. You can restore it from Trash.',
      label: 'Reject',
      danger: true,
      run: () => runAction(
        () => adminAPI.rejectAgent(agent.id),
        `${agent.business_name} rejected`,
        'Could not reject the agent'
      ),
    });
  };

  const askBan = (agent) => {
    setConfirm({
      title: `Ban ${agent.business_name}?`,
      text: 'The agent will not be able to sign in or receive orders until unbanned.',
      label: 'Ban',
      danger: true,
      run: () => runAction(
        () => adminAPI.banAgent(agent.id),
        `${agent.business_name} banned`,
        'Could not ban the agent'
      ),
    });
  };

  const askUnban = (agent) => runAction(
    () => adminAPI.unbanAgent(agent.id),
    `${agent.business_name} unbanned`,
    'Could not unban the agent'
  );

  const askDelete = (agent) => {
    setConfirm({
      title: `Delete ${agent.business_name}?`,
      text: 'The account is moved to Trash. You can restore it from the Trash page.',
      label: 'Delete',
      danger: true,
      run: () => runAction(
        () => adminAPI.deleteAgent(agent.id),
        `${agent.business_name} moved to trash`,
        'Could not delete the agent'
      ),
    });
  };

  const bulkRun = (kind) => {
    const ids = [...selected];
    const n = ids.length;
    const meta = {
      approve: { title: `Approve ${n} agent${n > 1 ? 's' : ''}?`, label: 'Approve', danger: false,
        fn: () => adminAPI.bulkApproveAgents(ids) },
      ban:     { title: `Ban ${n} agent${n > 1 ? 's' : ''}?`,     label: 'Ban',     danger: true,
        fn: () => adminAPI.bulkBanAgents(ids) },
      unban:   { title: `Unban ${n} agent${n > 1 ? 's' : ''}?`,   label: 'Unban',   danger: false,
        fn: () => adminAPI.bulkUnbanAgents(ids) },
      delete:  { title: `Delete ${n} agent${n > 1 ? 's' : ''}?`,  label: 'Delete',  danger: true,
        fn: () => adminAPI.bulkDeleteAgents(ids) },
    }[kind];

    setConfirm({
      title: meta.title,
      text: 'This changes every selected agent at once.',
      label: meta.label,
      danger: meta.danger,
      run: async () => {
        setBusy(true);
        try {
          await meta.fn();
          toast(`${n} agent${n > 1 ? 's' : ''} updated`);
          setSelected([]);
          await fetchAgents(true);
        } catch (err) {
          toast(err?.response?.data?.error || 'Bulk action failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const exportCSV = async () => {
    try {
      const res = await adminAPI.exportAgents();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `agents_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('Agents exported');
    } catch (err) {
      console.error('Export failed:', err);
      toast('Could not export agents', 'error');
    }
  };

  const toggleAll = (checked) => {
    const ids = pageRows.map((a) => a.id);
    setSelected((sel) => (checked ? [...new Set([...sel, ...ids])] : sel.filter((id) => !ids.includes(id))));
  };

  /* render */
  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={260} height={48} />
        <Grid container spacing={2} sx={{ my: 2 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Grid item xs={6} md={2.4} key={i}><Skeleton variant="rounded" height={104} /></Grid>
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
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Agents</Typography>
          <Typography variant="body2" color="text.secondary">
            {summary.pending > 0
              ? `${summary.pending} agent${summary.pending > 1 ? 's' : ''} awaiting approval`
              : 'All agents reviewed'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Tooltip title="Refresh now">
            <span>
              <IconButton onClick={() => fetchAgents(true)} disabled={refreshing}>
                {refreshing ? <CircularProgress size={20} /> : <Refresh />}
              </IconButton>
            </span>
          </Tooltip>
          <Button variant="outlined" startIcon={<Download />} onClick={exportCSV}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}>Export</Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}
            sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}>New agent</Button>
        </Box>
      </Box>

      {/* Summary tiles */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={2.4}><Tile label="Total" value={summary.total} hint="All agents" accent={Colors.primary} onClick={() => setFilter('all')} /></Grid>
        <Grid item xs={6} md={2.4}><Tile label="Approved" value={summary.approved} hint="Active & approved" accent="#16A34A" onClick={() => setFilter('approved')} /></Grid>
        <Grid item xs={6} md={2.4}><Tile label="Pending" value={summary.pending} hint="Awaiting review" accent="#D97706" onClick={() => setFilter('pending')} /></Grid>
        <Grid item xs={6} md={2.4}><Tile label="Online now" value={summary.online} hint="Ready for orders" accent="#2563EB" onClick={() => setFilter('online')} /></Grid>
        <Grid item xs={6} md={2.4}><Tile label="Banned" value={summary.banned} hint="Deactivated" accent="#DC2626" onClick={() => setFilter('banned')} /></Grid>
      </Grid>

      {/* Filter pills */}
      <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'flex', gap: 0.5, overflowX: 'auto' }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const empty = counts[f.key] === 0 && f.key !== 'all';
          return (
            <Button key={f.key} onClick={() => setFilter(f.key)}
              sx={{
                flex: '0 0 auto', textTransform: 'none', borderRadius: 1.5, px: 2, py: 1,
                color: active ? '#fff' : empty ? Colors.gray[400] : 'text.primary',
                bgcolor: active ? Colors.primary : 'transparent',
                '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray[100] },
              }}>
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
          size="small" placeholder="Search business, name, phone or email"
          value={search} onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: '1 1 320px', maxWidth: 520, bgcolor: '#fff' }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ color: Colors.gray[400] }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton>
              </InputAdornment>
            ) : null,
          }} />
        <FormControl size="small" sx={{ minWidth: 180, bgcolor: '#fff' }}>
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
        <Table sx={{ minWidth: 1000 }}>
          <TableHead sx={{ bgcolor: Colors.gray[50] }}>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox checked={allOnPageSelected}
                  indeterminate={!allOnPageSelected && pageRows.some((a) => selected.includes(a.id))}
                  onChange={(e) => toggleAll(e.target.checked)} />
              </TableCell>
              <TableCell>Agent</TableCell>
              <TableCell>Business</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Deliveries</TableCell>
              <TableCell align="right">Revenue</TableCell>
              <TableCell align="right">Rating</TableCell>
              <TableCell align="right" sx={{ width: 170 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((a) => {
              const active = a.is_active !== false;
              return (
                <TableRow key={a.id} hover onClick={() => setOpenId(a.id)}
                  selected={selected.includes(a.id)}
                  sx={{ cursor: 'pointer', '& td': { borderBottomColor: Colors.gray[100] } }}>
                  <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={selected.includes(a.id)}
                      onChange={(e) => setSelected((sel) =>
                        e.target.checked ? [...sel, a.id] : sel.filter((id) => id !== a.id))} />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 34, height: 34, fontSize: 14, bgcolor: active ? Colors.primary : Colors.gray[400] }}>
                        {a.business_name?.charAt(0)?.toUpperCase() || 'A'}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>{a.full_name || '—'}</Typography>
                        {a.is_verified && <Verified sx={{ fontSize: 14, color: '#16A34A', verticalAlign: 'middle' }} />}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{a.business_name}</Typography>
                    <Typography variant="caption" color="text.secondary">{a.business_address || 'No address'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{a.phone_number || 'N/A'}</Typography>
                    <Typography variant="caption" color="text.secondary">{a.email || 'No email'}</Typography>
                  </TableCell>
                  <TableCell><StatusChip agent={a} /></TableCell>
                  <TableCell align="right"><Typography variant="body2" fontWeight={600}>{num(a.delivery_count)}</Typography></TableCell>
                  <TableCell align="right"><Typography variant="body2" fontWeight={600}>{money(a.total_revenue)}</Typography></TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5 }}>
                      <Star sx={{ fontSize: 15, color: '#D97706' }} />
                      <Typography variant="body2">{num(a.rating).toFixed(1)}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditFor(a)}><Edit fontSize="small" /></IconButton></Tooltip>
                    {a.is_active !== false && a.is_approved === false && (
                      <>
                        <Tooltip title="Approve"><IconButton size="small" sx={{ color: '#15803D' }} onClick={() => askApprove(a)}><Check fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Reject"><IconButton size="small" sx={{ color: '#B91C1C' }} onClick={() => askReject(a)}><Close fontSize="small" /></IconButton></Tooltip>
                      </>
                    )}
                    {a.is_active !== false && a.is_approved === true && (
                      <Tooltip title="Ban"><IconButton size="small" sx={{ color: '#B45309' }} onClick={() => askBan(a)}><Block fontSize="small" /></IconButton></Tooltip>
                    )}
                    {a.is_active === false && (
                      <Tooltip title="Unban"><IconButton size="small" sx={{ color: '#15803D' }} onClick={() => askUnban(a)}><Verified fontSize="small" /></IconButton></Tooltip>
                    )}
                    <Tooltip title="Delete"><IconButton size="small" sx={{ color: '#B91C1C' }} onClick={() => askDelete(a)}><DeleteOutline fontSize="small" /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                  <EmptyNote
                    text={agents.length === 0 ? 'No agents yet' : 'No agents match these filters'}
                    cta={agents.length === 0 ? 'Create first agent' : null}
                    onCta={() => setCreateOpen(true)}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination component="div" count={filtered.length} page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage} rowsPerPageOptions={[10, 25, 50, 100]}
          onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))} />
      </TableContainer>

      {/* Bulk bar */}
      {selected.length > 0 && (
        <Paper elevation={8} sx={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 1200,
          px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 2, borderRadius: 3,
          bgcolor: Colors.gray[900] || '#111827', color: '#fff', maxWidth: 'calc(100vw - 32px)', flexWrap: 'wrap',
        }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{selected.length} selected</Typography>
          <Button size="small" variant="contained" color="success" onClick={() => bulkRun('approve')}>Approve</Button>
          <Button size="small" variant="contained" color="warning" onClick={() => bulkRun('ban')}>Ban</Button>
          <Button size="small" variant="contained" color="info" onClick={() => bulkRun('unban')}>Unban</Button>
          <Button size="small" variant="contained" color="error" onClick={() => bulkRun('delete')}>Delete</Button>
          <Button size="small" sx={{ color: '#fff' }} onClick={() => setSelected([])}>Clear</Button>
        </Paper>
      )}

      <AgentDrawer agent={openAgent} busy={busy} onClose={() => setOpenId(null)}
        onEdit={(a) => setEditFor(a)} onRefresh={() => fetchAgents(true)} toast={toast} />

      <EditAgentDialog agent={editFor} onClose={() => setEditFor(null)}
        onSaved={async (name) => { toast(`${name} updated`); await fetchAgents(true); }}
        onError={(m) => toast(m, 'error')} />

      <CreateAgentDialog open={createOpen} onClose={() => setCreateOpen(false)}
        onCreated={async (name) => { toast(`${name} created`); await fetchAgents(true); }}
        onError={(m) => toast(m, 'error')} />

      <Dialog open={!!confirm} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth>
        {confirm && (
          <>
            <DialogTitle>{confirm.title}</DialogTitle>
            <DialogContent><DialogContentText>{confirm.text}</DialogContentText></DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)} disabled={busy}>Go back</Button>
              <Button variant="contained" color={confirm.danger ? 'error' : 'primary'} disabled={busy}
                onClick={async () => { await confirm.run(); setConfirm(null); }}
                sx={confirm.danger ? undefined : { bgcolor: Colors.primary }}>
                {busy ? 'Working…' : confirm.label || 'Confirm'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar open={snack.open} autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={snack.severity} variant="filled"
          onClose={() => setSnack((s) => ({ ...s, open: false }))}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Agent drawer (profile + tabs)                                       */
/* ------------------------------------------------------------------ */
function AgentDrawer({ agent, busy, onClose, onEdit, onRefresh, toast }) {
  const [tab, setTab] = useState(0);
  const [data, setData] = useState({ orders: [], payments: [], chats: [], tickets: [], documents: [], location: null });
  const [loadingData, setLoadingData] = useState(false);
  const reqId = useRef(0);
  const id = agent?.id;

  useEffect(() => {
    if (!id) return undefined;
    setTab(0);
    setData({ orders: [], payments: [], chats: [], tickets: [], documents: [], location: null });
    setLoadingData(true);
    const mine = ++reqId.current;
    const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
    const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    (async () => {
      const results = await Promise.allSettled([
        adminAPI.getAgentOrders?.(id),
        adminAPI.getAgentPayments?.(id),
        adminAPI.getAgentChats?.(id),
        adminAPI.getAgentTickets?.(id),
        fetch(`${API_BASE}/api/agents/${id}/documents`, { headers: h }).then((r) => r.json()),
        fetch(`${API_BASE}/api/agents/${id}/location`, { headers: h }).then((r) => r.json()),
      ]);
      if (mine !== reqId.current) return;
      const keys = ['orders', 'payments', 'chats', 'tickets', 'documents', 'location'];
      const next = { orders: [], payments: [], chats: [], tickets: [], documents: [], location: null };
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          next[keys[i]] = keys[i] === 'location' ? r.value : unwrap(r.value);
        }
      });
      setData(next);
      setLoadingData(false);
    })();

    return () => { reqId.current += 1; };
  }, [id]);

  const active = agent ? agent.is_active !== false : false;
  const tabs = [
    { label: 'Overview' },
    { label: `Orders${data.orders.length ? ` (${data.orders.length})` : ''}` },
    { label: 'Payments' },
    { label: 'Chats' },
    { label: 'Tickets' },
    { label: 'Documents' },
  ];

  const handleDoc = async (docId, approve) => {
    try {
      const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/agents/${agent.id}/documents/${docId}/approve`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_approved: approve }),
      });
      if (!res.ok) throw new Error('Failed');
      toast(approve ? 'Document approved' : 'Document rejected');
      onRefresh?.();
    } catch {
      toast('Could not update document', 'error');
    }
  };

  const handleLocation = async (verify) => {
    try {
      const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/agents/${agent.id}/verify-location`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_verified: verify }),
      });
      if (!res.ok) throw new Error('Failed');
      toast(verify ? 'Location verified' : 'Location rejected');
      onRefresh?.();
    } catch {
      toast('Could not update location', 'error');
    }
  };

  return (
    <Drawer anchor="right" open={!!agent} onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 560 } } }}>
      {agent && (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ p: 2.5, borderBottom: `1px solid ${Colors.gray[200]}`, display: 'flex', justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <Avatar sx={{ width: 48, height: 48, bgcolor: active ? Colors.primary : Colors.gray[400] }}>
                {agent.business_name?.charAt(0)?.toUpperCase() || 'A'}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>{agent.business_name}</Typography>
                  <StatusChip agent={agent} />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {agent.full_name} · Joined {fmtDate(agent.created_at)} ({timeAgo(agent.created_at)})
                </Typography>
              </Box>
            </Box>
            <IconButton onClick={onClose}><Close /></IconButton>
          </Box>

          <Box sx={{ px: 2.5, pt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {agent.phone_number && (
              <Button size="small" variant="outlined" startIcon={<Phone />}
                component="a" href={`tel:${agent.phone_number}`}>Call</Button>
            )}
            <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => onEdit(agent)}>Edit</Button>
          </Box>

          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{ px: 1.5, mt: 1, borderBottom: 1, borderColor: 'divider',
              '& .Mui-selected': { color: Colors.primary } }}
            TabIndicatorProps={{ sx: { bgcolor: Colors.primary } }}>
            {tabs.map((t) => <Tab key={t.label} label={t.label} sx={{ textTransform: 'none' }} />)}
          </Tabs>

          <Box sx={{ p: 2.5, flex: 1, overflowY: 'auto' }}>
            {loadingData && tab > 0 ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}><CircularProgress size={28} /></Box>
            ) : tab === 0 ? (
              <>
                <Grid container spacing={1.5} sx={{ mb: 3 }}>
                  {[
                    { l: 'Deliveries', v: num(agent.delivery_count) },
                    { l: 'Revenue', v: money(agent.total_revenue) },
                    { l: 'Rating', v: num(agent.rating).toFixed(1) },
                  ].map((s) => (
                    <Grid item xs={4} key={s.l}>
                      <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{s.l}</Typography>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{s.v}</Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Business</Typography>
                <Row label="Name">{agent.business_name}</Row>
                <Row label="Owner">{agent.full_name}</Row>
                <Row label="Phone">{agent.phone_number || '—'}</Row>
                <Row label="Email">{agent.email || '—'}</Row>
                <Row label="Commission">{agent.commission_rate || 10}%</Row>
                <Divider sx={{ my: 1 }} />
                <Row label="Online">{agent.is_online ? 'Yes' : 'No'}</Row>
                <Row label="Approved">{agent.is_approved ? 'Yes' : 'No'}</Row>
              </>
            ) : tab === 1 ? (
              data.orders.length === 0 ? <EmptyNote text="No orders yet" /> : data.orders.map((o) => (
                <Box key={o.id} sx={{ py: 1.25, borderBottom: `1px solid ${Colors.gray[100]}` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" fontWeight={600}>{o.order_number}</Typography>
                    <Typography variant="body2" fontWeight={600}>{money(o.total_amount)}</Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {o.customer_name} · {fmtDate(o.created_at)} · {o.status}
                  </Typography>
                </Box>
              ))
            ) : tab === 2 ? (
              data.payments.length === 0 ? <EmptyNote text="No payments" /> : data.payments.map((p) => (
                <Box key={p.id} sx={{ py: 1.25, borderBottom: `1px solid ${Colors.gray[100]}` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">{p.transaction_id || p.id}</Typography>
                    <Typography variant="body2" fontWeight={600}>{money(p.amount)}</Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {p.payment_method || '—'} · {p.status} · {fmtDate(p.created_at)}
                  </Typography>
                </Box>
              ))
            ) : tab === 3 ? (
              data.chats.length === 0 ? <EmptyNote text="No chats" /> : data.chats.map((c) => (
                <Box key={c.id} sx={{ py: 1.25, borderBottom: `1px solid ${Colors.gray[100]}` }}>
                  <Typography variant="body2" fontWeight={600}>{c.customer_name || 'Customer'}</Typography>
                  <Typography variant="caption" color="text.secondary">{c.message} · {timeAgo(c.created_at)}</Typography>
                </Box>
              ))
            ) : tab === 4 ? (
              data.tickets.length === 0 ? <EmptyNote text="No tickets" /> : data.tickets.map((t) => (
                <Box key={t.id} sx={{ py: 1.25, borderBottom: `1px solid ${Colors.gray[100]}` }}>
                  <Typography variant="body2" fontWeight={600}>{t.subject || 'Ticket'}</Typography>
                  <Typography variant="caption" color="text.secondary">{t.priority} · {t.status} · {fmtDate(t.created_at)}</Typography>
                </Box>
              ))
            ) : (
              data.documents.length === 0 ? <EmptyNote text="No documents uploaded" /> : (
                <Grid container spacing={2}>
                  {data.documents.map((doc) => (
                    <Grid item xs={12} sm={6} key={doc.id}>
                      <Card variant="outlined">
                        <CardMedia component="img" height="120" image={doc.url} alt={doc.document_type}
                          sx={{ objectFit: 'cover', bgcolor: '#fff', cursor: 'pointer' }}
                          onClick={() => window.open(doc.url, '_blank')}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="100%" height="100%" fill="%23FEE2E2"/><text x="50%25" y="50%25" font-family="Arial" font-size="14" fill="%23991B1B" text-anchor="middle" dominant-baseline="middle">File missing</text></svg>';
                          }} />
                        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                          <Chip size="small" label={(doc.document_type || '').replace(/_/g, ' ').toUpperCase()}
                            color="primary" variant="outlined" sx={{ mb: 1 }} />
                          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                            {!doc.is_approved ? (
                              <Button size="small" variant="contained" color="success" onClick={() => handleDoc(doc.id, true)}>Approve</Button>
                            ) : (
                              <Button size="small" variant="outlined" color="error" onClick={() => handleDoc(doc.id, false)}>Revoke</Button>
                            )}
                          </Box>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              )
            )}

            {tab === 0 && data.location && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Location verification</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {data.location.ward ? `${data.location.ward}, ` : ''}
                  {data.location.sub_county ? `${data.location.sub_county}, ` : ''}
                  {data.location.county || 'No location set'}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  {!data.location.is_location_verified ? (
                    <Button size="small" variant="contained" color="success" onClick={() => handleLocation(true)}>Approve</Button>
                  ) : (
                    <Button size="small" variant="outlined" color="error" onClick={() => handleLocation(false)}>Revoke</Button>
                  )}
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      )}
    </Drawer>
  );
}

function Row({ label, children }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>{children}</Typography>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Edit + Create dialogs                                               */
/* ------------------------------------------------------------------ */
function EditAgentDialog({ agent, onClose, onSaved, onError }) {
  const [form, setForm] = useState({ full_name: '', phone_number: '', email: '', business_name: '', business_address: '', commission_rate: 10, is_active: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!agent) return;
    setForm({
      full_name: agent.full_name || '',
      phone_number: agent.phone_number || '',
      email: agent.email || '',
      business_name: agent.business_name || '',
      business_address: agent.business_address || '',
      commission_rate: agent.commission_rate || 10,
      is_active: agent.is_active !== false,
    });
  }, [agent]);

  const submit = async () => {
    setSaving(true);
    try {
      await adminAPI.updateAgent(agent.id, form);
      onClose();
      await onSaved(form.business_name || form.full_name);
    } catch (err) {
      onError(err?.response?.data?.error || 'Could not save the changes');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={!!agent} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Edit agent
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2.5} sx={{ pt: 0.5 }}>
          <Grid item xs={12}><TextField label="Business name" fullWidth value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} /></Grid>
          <Grid item xs={12}><TextField label="Owner name" fullWidth value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Phone" fullWidth value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Email" fullWidth value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Grid>
          <Grid item xs={12}><TextField label="Business address" fullWidth multiline rows={2} value={form.business_address} onChange={(e) => setForm({ ...form, business_address: e.target.value })} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Commission rate (%)" type="number" fullWidth value={form.commission_rate} onChange={(e) => setForm({ ...form, commission_rate: parseFloat(e.target.value) || 10 })} /></Grid>
          <Grid item xs={12} sm={6}>
            <FormControlLabel control={<Switch checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />}
              label={form.is_active ? 'Active' : 'Inactive'} />
          </Grid>
        </Grid>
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

function CreateAgentDialog({ open, onClose, onCreated, onError }) {
  const BLANK = { full_name: '', business_name: '', phone_number: '', email: '', password: '', business_address: '', commission_rate: 10, is_active: true };
  const [form, setForm] = useState(BLANK);
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) { setForm(BLANK); setShowPw(false); } }, [open]);

  const set = (p) => setForm((f) => ({ ...f, ...p }));

  const submit = async () => {
    if (!form.phone_number || form.phone_number.length < 10) return onError('Enter a valid phone number');
    if (form.password.length < 6) return onError('Password needs at least 6 characters');
    if (!form.full_name) return onError('Enter the owner name');
    if (!form.business_name) return onError('Enter the business name');

    setSaving(true);
    try {
      await adminAPI.createAgent(form);
      onClose();
      await onCreated(form.business_name);
    } catch (err) {
      onError(err?.response?.data?.error || 'Could not create the agent');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        New agent
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity="info" sx={{ mb: 2 }}>
          The agent is created unapproved. Approve them once their documents and location are verified.
        </Alert>
        <Grid container spacing={2.5} sx={{ pt: 0.5 }}>
          <Grid item xs={12}><TextField label="Business name" required fullWidth value={form.business_name} onChange={(e) => set({ business_name: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Store fontSize="small" /></InputAdornment> }} /></Grid>
          <Grid item xs={12}><TextField label="Owner name" required fullWidth value={form.full_name} onChange={(e) => set({ full_name: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Person fontSize="small" /></InputAdornment> }} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Phone" required fullWidth value={form.phone_number} onChange={(e) => set({ phone_number: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Phone fontSize="small" /></InputAdornment> }} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Email (optional)" type="email" fullWidth value={form.email} onChange={(e) => set({ email: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Email fontSize="small" /></InputAdornment> }} /></Grid>
          <Grid item xs={12}><TextField label="Password" required fullWidth type={showPw ? 'text' : 'password'} value={form.password} onChange={(e) => set({ password: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Lock fontSize="small" /></InputAdornment>, endAdornment: (<InputAdornment position="end"><IconButton size="small" onClick={() => setShowPw((s) => !s)}>{showPw ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}</IconButton></InputAdornment>) }} /></Grid>
          <Grid item xs={12}><TextField label="Business address" fullWidth multiline rows={2} value={form.business_address} onChange={(e) => set({ business_address: e.target.value })} /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Commission rate (%)" type="number" fullWidth value={form.commission_rate} onChange={(e) => set({ commission_rate: parseFloat(e.target.value) || 10 })} /></Grid>
          <Grid item xs={12} sm={6}>
            <FormControlLabel control={<Switch checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />} label={form.is_active ? 'Active' : 'Inactive'} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Creating…' : 'Create agent'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}