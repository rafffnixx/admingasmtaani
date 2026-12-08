// 📁 admin-web/src/pages/Inventory.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Chip, IconButton, TextField, InputAdornment,
  CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText,
  DialogActions, Snackbar, Alert, Tooltip, FormControl, InputLabel, Select,
  MenuItem, Divider, Avatar, Drawer, Checkbox, Grid, Skeleton, Card, CardMedia,
  CardContent, LinearProgress, Badge, Stack,
} from '@mui/material';
import {
  Search, Refresh, Download, Add, Close, Edit, DeleteOutline, Inbox, Warning,
  CheckCircle, Inventory as InventoryIcon, TrendingUp, LowPriority, Person,
  Warehouse, Storefront, Phone, FilterList, Clear, RemoveCircle, AddCircle,
  LocalShipping, AttachMoney, Category, Numbers,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

/* ---------- helpers ---------- */
const num = (v) => Number(v) || 0;
const money = (v) => `KES ${Math.round(num(v)).toLocaleString()}`;
const unwrap = (res) =>
  Array.isArray(res) ? res
  : Array.isArray(res?.data) ? res.data
  : Array.isArray(res?.data?.data) ? res.data.data
  : [];

const timeAgo = (value) => {
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (!isFinite(s)) return '–';
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : `${Math.floor(d / 30)}mo ago`;
};

const itemPrice = (item) => parseFloat(item.base_price ?? item.product_price ?? 0);
const itemValue = (item) => num(item.stock_quantity) * itemPrice(item);

/* ---------- status helpers ---------- */
function stockStatus(item) {
  const qty = num(item.stock_quantity);
  const min = num(item.min_stock_level);
  if (qty === 0) return { key: 'out', label: 'Out of stock', color: '#B91C1C', bg: '#FEE2E2', icon: <Warning fontSize="small" /> };
  if (qty <= min) return { key: 'low', label: 'Low stock', color: '#B45309', bg: '#FEF3C7', icon: <LowPriority fontSize="small" /> };
  return { key: 'in', label: 'In stock', color: '#15803D', bg: '#DCFCE7', icon: <CheckCircle fontSize="small" /> };
}

function StatusPill({ item }) {
  const s = stockStatus(item);
  return (
    <Chip
      size="small"
      icon={s.icon}
      label={s.label}
      sx={{ bgcolor: s.bg, color: s.color, fontWeight: 600, borderRadius: 1.5,
        '& .MuiChip-icon': { color: s.color } }}
    />
  );
}

/* ---------- filters & sorts ---------- */
const FILTERS = [
  { key: 'all',  label: 'All',          dot: null,      match: () => true },
  { key: 'in',   label: 'In stock',     dot: '#16A34A', match: (i) => stockStatus(i).key === 'in' },
  { key: 'low',  label: 'Low stock',    dot: '#D97706', match: (i) => stockStatus(i).key === 'low' },
  { key: 'out',  label: 'Out of stock', dot: '#DC2626', match: (i) => stockStatus(i).key === 'out' },
];

const SORTS = {
  stockLow:  { label: 'Stock: low → high',  fn: (a, b) => num(a.stock_quantity) - num(b.stock_quantity) },
  stockHigh: { label: 'Stock: high → low',  fn: (a, b) => num(b.stock_quantity) - num(a.stock_quantity) },
  value:     { label: 'Value: high → low',  fn: (a, b) => itemValue(b) - itemValue(a) },
  brand:     { label: 'Brand A–Z',          fn: (a, b) => String(a.brand_name || '').localeCompare(String(b.brand_name || '')) },
  agent:     { label: 'Agent A–Z',          fn: (a, b) => String(a.agent_business_name || '').localeCompare(String(b.agent_business_name || '')) },
  recent:    { label: 'Recently updated',   fn: (a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0) },
};

/* ---------- summary tile (upgraded) ---------- */
function Tile({ label, value, hint, accent, icon, onClick, trend }) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{
        p: 2.5, height: '100%', borderLeft: `4px solid ${accent}`,
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative', overflow: 'hidden',
        transition: 'all .2s',
        '&:hover': onClick ? {
          boxShadow: 4,
          transform: 'translateY(-2px)',
          borderLeftWidth: 6,
        } : undefined,
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11 }}>
            {label}
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 700, my: 0.5, color: accent, lineHeight: 1.1 }}>
            {value}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 12 }}>
            {hint}
          </Typography>
        </Box>
        <Avatar sx={{ bgcolor: `${accent}15`, color: accent, width: 42, height: 42, ml: 1 }}>
          {icon}
        </Avatar>
      </Box>
      {trend && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
          {trend}
        </Box>
      )}
    </Paper>
  );
}

/* ---------- stock bar ---------- */
function StockBar({ current, min, max }) {
  const pct = Math.min(100, Math.max(0, (current / Math.max(1, max)) * 100));
  const status = current === 0 ? '#DC2626' : current <= min ? '#D97706' : '#16A34A';
  return (
    <Box>
      <Box sx={{ height: 4, borderRadius: 2, bgcolor: Colors.gray?.[100] || '#eee', overflow: 'hidden' }}>
        <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: status, transition: 'width .3s' }} />
      </Box>
    </Box>
  );
}

/* ---------- empty state ---------- */
function EmptyNote({ icon, text, sub, cta, onCta }) {
  return (
    <Box sx={{ textAlign: 'center', py: 6 }}>
      <Avatar sx={{ bgcolor: Colors.gray?.[100] || '#f5f5f5', width: 64, height: 64, mx: 'auto', mb: 2 }}>
        {React.cloneElement(icon, { sx: { fontSize: 32, color: Colors.gray?.[400] || '#ccc' } })}
      </Avatar>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{text}</Typography>
      {sub && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>{sub}</Typography>}
      {cta && (
        <Button variant="contained" onClick={onCta} sx={{ bgcolor: Colors.primary }}>
          {cta}
        </Button>
      )}
    </Box>
  );
}

/* ================================================================== */
/* MAIN PAGE                                                          */
/* ================================================================== */
export default function Inventory() {
  const [inventory, setInventory] = useState([]);
  const [agents, setAgents] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('stockLow');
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

  /* ---------- fetch ---------- */
  const fetchAll = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const [invRes, agRes, prRes] = await Promise.all([
        adminAPI.getInventory(),
        adminAPI.getAgents(),
        adminAPI.getProductsList(),
      ]);
      setInventory(unwrap(invRes));
      setAgents(unwrap(agRes));
      setProducts(unwrap(prRes));
    } catch (err) {
      console.error('Inventory fetch error:', err);
      toast('Could not load inventory. Check your connection.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /* ---------- derived ---------- */
  const counts = useMemo(() => {
    const c = {};
    FILTERS.forEach((f) => { c[f.key] = inventory.filter(f.match).length; });
    return c;
  }, [inventory]);

  const summary = useMemo(() => ({
    total: inventory.length,
    totalStock: inventory.reduce((s, i) => s + num(i.stock_quantity), 0),
    totalValue: inventory.reduce((s, i) => s + itemValue(i), 0),
    agents: new Set(inventory.map((i) => i.agent_id)).size,
    brands: new Set(inventory.map((i) => i.brand_name).filter(Boolean)).size,
  }), [inventory]);

  const filtered = useMemo(() => {
    const def = FILTERS.find((f) => f.key === filter) || FILTERS[0];
    const term = search.trim().toLowerCase();
    return inventory
      .filter((item) => {
        if (!def.match(item)) return false;
        if (!term) return true;
        return (
          String(item.product_name || '').toLowerCase().includes(term) ||
          String(item.brand_name || '').toLowerCase().includes(term) ||
          String(item.agent_business_name || '').toLowerCase().includes(term) ||
          String(item.agent_full_name || '').toLowerCase().includes(term) ||
          String(item.agent_phone || '').includes(term)
        );
      })
      .sort(SORTS[sort].fn);
  }, [inventory, filter, search, sort]);

  useEffect(() => { setPage(0); }, [filter, search, sort, rowsPerPage]);
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => inventory.some((i) => i.id === id)));
  }, [inventory]);

  const pageRows = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const openItem = inventory.find((i) => i.id === openId) || null;
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((i) => selected.includes(i.id));
  const hasActiveFilters = filter !== 'all' || search !== '';

  /* ---------- actions ---------- */
  const runAction = async (fn, successMsg, errMsg) => {
    setBusy(true);
    try {
      await fn();
      toast(successMsg);
      await fetchAll(true);
    } catch (err) {
      console.error(errMsg, err);
      toast(err?.response?.data?.error || errMsg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const askDelete = (item) => {
    setConfirm({
      title: `Delete "${item.product_name}"?`,
      text: `This removes the stock record for ${item.agent_business_name || 'this agent'}. This cannot be undone.`,
      label: 'Delete',
      danger: true,
      run: () => runAction(
        () => adminAPI.deleteInventory(item.id),
        'Inventory item deleted',
        'Could not delete inventory item'
      ),
    });
  };

  const bulkAdjust = (delta) => {
    const ids = [...selected];
    const n = ids.length;
    setConfirm({
      title: `Adjust stock for ${n} item${n > 1 ? 's' : ''}?`,
      text: `This will ${delta > 0 ? 'add' : 'subtract'} ${Math.abs(delta)} unit${Math.abs(delta) === 1 ? '' : 's'} from every selected stock.`,
      label: delta > 0 ? `+${delta} each` : `${delta} each`,
      danger: delta < 0,
      run: async () => {
        setBusy(true);
        try {
          await adminAPI.bulkAdjustInventory(ids, delta);
          toast(`${n} item${n > 1 ? 's' : ''} adjusted`);
          setSelected([]);
          await fetchAll(true);
        } catch (err) {
          toast(err?.response?.data?.error || 'Bulk adjust failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const bulkDelete = () => {
    const ids = [...selected];
    const n = ids.length;
    setConfirm({
      title: `Delete ${n} inventory item${n > 1 ? 's' : ''}?`,
      text: 'These stock records will be permanently removed.',
      label: 'Delete',
      danger: true,
      run: async () => {
        setBusy(true);
        try {
          await adminAPI.bulkDeleteInventory(ids);
          toast(`${n} item${n > 1 ? 's' : ''} deleted`);
          setSelected([]);
          await fetchAll(true);
        } catch (err) {
          toast(err?.response?.data?.error || 'Bulk delete failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const exportCSV = async () => {
    try {
      const res = await adminAPI.exportInventory();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventory_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('Inventory exported');
    } catch (err) {
      console.error('Export failed:', err);
      toast('Could not export inventory', 'error');
    }
  };

  const toggleAll = (checked) => {
    const ids = pageRows.map((i) => i.id);
    setSelected((sel) => (checked ? [...new Set([...sel, ...ids])] : sel.filter((id) => !ids.includes(id))));
  };

  const clearFilters = () => {
    setFilter('all');
    setSearch('');
  };

  /* ---------- render ---------- */
  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={260} height={48} />
        <Grid container spacing={2} sx={{ my: 2 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Grid item xs={6} md={2.4} key={i}><Skeleton variant="rounded" height={120} /></Grid>
          ))}
        </Grid>
        <Skeleton variant="rounded" height={56} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" height={420} />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: selected.length ? 12 : 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>Inventory</Typography>
          <Typography variant="body2" color="text.secondary">
            {counts.low + counts.out > 0
              ? `${counts.low + counts.out} item${counts.low + counts.out > 1 ? 's' : ''} need attention`
              : 'All stock levels healthy'}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          <Tooltip title="Refresh">
            <span>
              <IconButton onClick={() => fetchAll(true)} disabled={refreshing}>
                {refreshing ? <CircularProgress size={20} /> : <Refresh />}
              </IconButton>
            </span>
          </Tooltip>
          <Button variant="outlined" startIcon={<Download />} onClick={exportCSV}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}>Export</Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}
            sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}>Add stock</Button>
        </Stack>
      </Box>

      {/* Summary tiles */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={2.4}>
          <Tile
            label="Total items" value={summary.total}
            hint={`${summary.agents} agents · ${summary.brands} brands`}
            accent={Colors.primary} icon={<InventoryIcon />}
            onClick={() => setFilter('all')}
          />
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Tile
            label="In stock" value={counts.in}
            hint="Healthy levels" accent="#16A34A"
            icon={<CheckCircle />}
            onClick={() => setFilter('in')}
          />
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Tile
            label="Low stock" value={counts.low}
            hint="Below min level" accent="#D97706"
            icon={<LowPriority />}
            onClick={() => setFilter('low')}
          />
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Tile
            label="Out of stock" value={counts.out}
            hint="Needs restock" accent="#DC2626"
            icon={<Warning />}
            onClick={() => setFilter('out')}
          />
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Tile
            label="Total value" value={money(summary.totalValue)}
            hint={`${summary.totalStock.toLocaleString()} units`} accent="#7C3AED"
            icon={<AttachMoney />}
          />
        </Grid>
      </Grid>

      {/* Filter pills + search (sticky combined bar) */}
      <Paper
        variant="outlined"
        sx={{
          mb: 2, p: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center',
          position: 'sticky', top: 72, zIndex: 100,
          bgcolor: '#fff', backdropFilter: 'blur(8px)',
        }}
      >
        {/* Filters */}
        <Box sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', flex: '1 1 auto' }}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            const empty = counts[f.key] === 0 && f.key !== 'all';
            return (
              <Button
                key={f.key}
                onClick={() => setFilter(f.key)}
                startIcon={f.dot ? (
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: active ? '#fff' : f.dot }} />
                ) : null}
                sx={{
                  flex: '0 0 auto', textTransform: 'none', borderRadius: 2, px: 1.75, py: 0.75,
                  color: active ? '#fff' : empty ? Colors.gray?.[400] : 'text.primary',
                  bgcolor: active ? Colors.primary : 'transparent',
                  fontWeight: 600,
                  '& .MuiButton-startIcon': { ml: 0, mr: 0.5 },
                  '&:hover': { bgcolor: active ? Colors.primaryDark : Colors.gray?.[100] },
                }}
              >
                {f.label}
                <Chip
                  size="small"
                  label={counts[f.key]}
                  sx={{
                    ml: 0.75, height: 20, fontSize: 11, fontWeight: 700,
                    bgcolor: active ? 'rgba(255,255,255,0.25)' : Colors.gray?.[100],
                    color: active ? '#fff' : 'text.secondary',
                  }}
                />
              </Button>
            );
          })}
        </Box>

        {/* Search + sort */}
        <TextField
          size="small"
          placeholder="Search product, brand, agent or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: '1 1 280px', maxWidth: 360, bgcolor: '#fff' }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ color: Colors.gray?.[400] }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton>
              </InputAdornment>
            ) : null,
          }}
        />
        <FormControl size="small" sx={{ minWidth: 190, bgcolor: '#fff' }}>
          <InputLabel>Sort by</InputLabel>
          <Select value={sort} label="Sort by" onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
          </Select>
        </FormControl>
        {hasActiveFilters && (
          <Tooltip title="Clear filters">
            <IconButton onClick={clearFilters} size="small">
              <Clear />
            </IconButton>
          </Tooltip>
        )}
      </Paper>

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table sx={{ minWidth: 1000 }}>
          <TableHead sx={{ bgcolor: Colors.gray?.[50] }}>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  checked={allOnPageSelected}
                  indeterminate={!allOnPageSelected && pageRows.some((i) => selected.includes(i.id))}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Product</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Agent</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Stock</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Value</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Updated</TableCell>
              <TableCell align="right" sx={{ width: 100 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((item) => {
              const active = selected.includes(item.id);
              return (
                <TableRow
                  key={item.id}
                  hover
                  onClick={() => setOpenId(item.id)}
                  selected={active}
                  sx={{
                    cursor: 'pointer',
                    '& td': { borderBottomColor: Colors.gray?.[100] },
                    '&:nth-of-type(even)': { bgcolor: active ? undefined : Colors.gray?.[50] },
                  }}
                >
                  <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={active}
                      onChange={(e) => setSelected((sel) =>
                        e.target.checked ? [...sel, item.id] : sel.filter((id) => id !== item.id))}
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      {item.image_url ? (
                        <Avatar src={item.image_url} variant="rounded" sx={{ width: 40, height: 40 }} />
                      ) : (
                        <Avatar variant="rounded" sx={{ width: 40, height: 40, bgcolor: `${Colors.primary}15`, color: Colors.primary }}>
                          <InventoryIcon fontSize="small" />
                        </Avatar>
                      )}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={700} noWrap>
                          {item.product_name || 'Deleted product'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.brand_name || '—'}
                          {item.product_type ? ` · ${item.product_type.replace(/_/g, ' ')}` : ''}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>
                      {item.agent_business_name || item.agent_full_name || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.agent_phone || ''}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ minWidth: 110 }}>
                    <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                      {num(item.stock_quantity)} <Typography component="span" variant="caption" color="text.secondary">/ {num(item.max_stock_level)}</Typography>
                    </Typography>
                    <StockBar current={num(item.stock_quantity)} min={num(item.min_stock_level)} max={num(item.max_stock_level)} />
                  </TableCell>
                  <TableCell><StatusPill item={item} /></TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={600}>{money(itemValue(item))}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="caption" color="text.secondary">{timeAgo(item.updated_at)}</Typography>
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => setEditFor(item)}>
                        <Edit fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" sx={{ color: '#B91C1C' }} onClick={() => askDelete(item)}>
                        <DeleteOutline fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                  <EmptyNote
                    icon={<Inbox />}
                    text={inventory.length === 0 ? 'No inventory yet' : 'No items match these filters'}
                    sub={inventory.length === 0
                      ? 'Add your first stock record to get started.'
                      : 'Try a different filter or clear the search.'}
                    cta={inventory.length === 0 ? 'Add stock' : hasActiveFilters ? 'Clear filters' : null}
                    onCta={inventory.length === 0 ? () => setCreateOpen(true) : clearFilters}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50, 100]}
          onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
        />
      </TableContainer>

      {/* Bulk bar */}
      {selected.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
            zIndex: 1200, px: 2.5, py: 1.5, display: 'flex', alignItems: 'center',
            gap: 1.5, borderRadius: 3,
            bgcolor: Colors.gray?.[900] || '#111827', color: '#fff',
            maxWidth: 'calc(100vw - 32px)', flexWrap: 'wrap',
            boxShadow: '0 12px 40px rgba(0,0,0,0.3)',
          }}
        >
          <Chip
            label={`${selected.length} selected`}
            sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: '#fff', fontWeight: 700 }}
          />
          <Divider orientation="vertical" flexItem sx={{ bgcolor: 'rgba(255,255,255,0.2)' }} />
          <Button size="small" startIcon={<AddCircle />} onClick={() => bulkAdjust(+10)} sx={{ color: '#fff' }}>
            +10
          </Button>
          <Button size="small" startIcon={<AddCircle />} onClick={() => bulkAdjust(+50)} sx={{ color: '#fff' }}>
            +50
          </Button>
          <Button size="small" startIcon={<RemoveCircle />} onClick={() => bulkAdjust(-10)} sx={{ color: '#FCA5A5' }}>
            −10
          </Button>
          <Divider orientation="vertical" flexItem sx={{ bgcolor: 'rgba(255,255,255,0.2)' }} />
          <Button size="small" startIcon={<DeleteOutline />} onClick={bulkDelete} sx={{ color: '#FCA5A5' }}>
            Delete
          </Button>
          <Button size="small" startIcon={<Clear />} onClick={() => setSelected([])} sx={{ color: '#fff' }}>
            Clear
          </Button>
        </Paper>
      )}

      {/* Drawer, dialogs, snackbar */}
      <ItemDrawer
        item={openItem}
        busy={busy}
        onClose={() => setOpenId(null)}
        onEdit={(i) => setEditFor(i)}
        onRefresh={() => fetchAll(true)}
        toast={toast}
      />

      <EditDialog
        item={editFor}
        onClose={() => setEditFor(null)}
        onSaved={async () => { toast('Stock updated'); await fetchAll(true); }}
        onError={(m) => toast(m, 'error')}
      />

      <CreateDialog
        open={createOpen}
        agents={agents}
        products={products}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => { toast('Stock added'); await fetchAll(true); }}
        onError={(m) => toast(m, 'error')}
      />

      <Dialog open={!!confirm} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth>
        {confirm && (
          <>
            <DialogTitle>{confirm.title}</DialogTitle>
            <DialogContent><DialogContentText>{confirm.text}</DialogContentText></DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)} disabled={busy}>Go back</Button>
              <Button
                variant="contained"
                color={confirm.danger ? 'error' : 'primary'}
                disabled={busy}
                onClick={async () => { await confirm.run(); setConfirm(null); }}
                sx={confirm.danger ? undefined : { bgcolor: Colors.primary }}
              >
                {busy ? 'Working…' : confirm.label}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={snack.severity}
          variant="filled"
          onClose={() => setSnack((s) => ({ ...s, open: false }))}
        >
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

/* ================================================================== */
/* DRAWER                                                             */
/* ================================================================== */
function ItemDrawer({ item, busy, onClose, onEdit, onRefresh, toast }) {
  const [adjustDelta, setAdjustDelta] = useState(0);
  const [working, setWorking] = useState(false);

  useEffect(() => { setAdjustDelta(0); }, [item?.id]);

  if (!item) return <Drawer anchor="right" open={false} onClose={onClose} />;

  const price = itemPrice(item);
  const value = itemValue(item);
  const status = stockStatus(item);
  const pct = Math.min(100, Math.round((num(item.stock_quantity) / Math.max(1, num(item.max_stock_level))) * 100));

  const applyAdjust = async () => {
    if (!adjustDelta) return;
    setWorking(true);
    try {
      await adminAPI.bulkAdjustInventory([item.id], adjustDelta);
      toast(`Stock adjusted by ${adjustDelta > 0 ? '+' : ''}${adjustDelta}`);
      setAdjustDelta(0);
      await onRefresh();
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not adjust stock', 'error');
    } finally {
      setWorking(false);
    }
  };

  return (
    <Drawer
      anchor="right"
      open={!!item}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 500 } } }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Hero header */}
        <Box
          sx={{
            position: 'relative',
            p: 3,
            background: `linear-gradient(135deg, ${Colors.primary}15, ${Colors.primary}05)`,
            borderBottom: `1px solid ${Colors.gray?.[200] || '#eee'}`,
          }}
        >
          <IconButton
            onClick={onClose}
            sx={{ position: 'absolute', top: 12, right: 12 }}
          >
            <Close />
          </IconButton>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pr: 5 }}>
            {item.image_url ? (
              <Avatar src={item.image_url} variant="rounded" sx={{ width: 64, height: 64 }} />
            ) : (
              <Avatar variant="rounded" sx={{ width: 64, height: 64, bgcolor: Colors.primary }}>
                <InventoryIcon sx={{ fontSize: 32 }} />
              </Avatar>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>
                {item.product_name || 'Deleted product'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {item.brand_name || '—'}
                {item.product_type ? ` · ${item.product_type.replace(/_/g, ' ')}` : ''}
              </Typography>
              <Box sx={{ display: 'flex', gap: 0.75, mt: 0.75 }}>
                <Chip size="small" label={status.label}
                  sx={{ bgcolor: status.bg, color: status.color, fontWeight: 600, height: 22 }} />
                <Chip size="small" variant="outlined" label={money(price)} sx={{ height: 22 }} />
              </Box>
            </Box>
          </Box>
        </Box>

        {/* Scrollable body */}
        <Box sx={{ p: 3, flex: 1, overflowY: 'auto' }}>
          {/* Stock section */}
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11, color: 'text.secondary' }}>
            Current stock
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
              <Typography variant="h3" sx={{ fontWeight: 700, color: status.color }}>
                {num(item.stock_quantity)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                of {num(item.max_stock_level)} max
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={pct}
              sx={{
                height: 10, borderRadius: 5, mb: 1,
                bgcolor: Colors.gray?.[100],
                '& .MuiLinearProgress-bar': { bgcolor: status.color },
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary">
                Min: {num(item.min_stock_level)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Max: {num(item.max_stock_level)}
              </Typography>
            </Box>

            <Divider sx={{ my: 2 }} />

            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 600 }}>
              Adjust stock
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
              <Button size="small" variant="outlined" onClick={() => setAdjustDelta((d) => d - 10)}>−10</Button>
              <Button size="small" variant="outlined" onClick={() => setAdjustDelta((d) => d - 1)}>−1</Button>
              <TextField
                size="small"
                type="number"
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(parseInt(e.target.value) || 0)}
                sx={{ width: 90 }}
                inputProps={{ style: { textAlign: 'center', fontWeight: 600 } }}
              />
              <Button size="small" variant="outlined" onClick={() => setAdjustDelta((d) => d + 1)}>+1</Button>
              <Button size="small" variant="outlined" onClick={() => setAdjustDelta((d) => d + 10)}>+10</Button>
              <Button
                size="small"
                variant="contained"
                onClick={applyAdjust}
                disabled={!adjustDelta || working}
                sx={{ bgcolor: Colors.primary, ml: 'auto' }}
              >
                Apply
              </Button>
            </Box>
          </Paper>

          {/* Agent section */}
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11, color: 'text.secondary' }}>
            Agent
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
              <Avatar sx={{ bgcolor: Colors.primary, width: 40, height: 40 }}>
                <Storefront fontSize="small" />
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" fontWeight={600} noWrap>
                  {item.agent_business_name || item.agent_full_name || '—'}
                </Typography>
                {item.agent_phone && (
                  <Typography variant="caption" color="text.secondary">
                    {item.agent_phone}
                  </Typography>
                )}
              </Box>
            </Box>
            {item.agent_phone && (
              <Button
                size="small"
                startIcon={<Phone />}
                href={`tel:${item.agent_phone}`}
                sx={{ mt: 0.5 }}
              >
                Call agent
              </Button>
            )}
          </Paper>

          {/* Product details */}
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11, color: 'text.secondary' }}>
            Product details
          </Typography>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Row label="Brand">{item.brand_name || '—'}</Row>
            <Row label="Type">{item.product_type ? item.product_type.replace(/_/g, ' ') : '—'}</Row>
            <Row label="Weight">{item.weight_kg ? `${item.weight_kg} kg` : '—'}</Row>
            <Row label="Base price">{money(price)}</Row>
            <Row label="Total value">{money(value)}</Row>
            <Row label="Last updated">{timeAgo(item.updated_at)}</Row>
          </Paper>
        </Box>

        {/* Footer actions */}
        <Box sx={{ p: 2, borderTop: `1px solid ${Colors.gray?.[200] || '#eee'}`, display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<Edit />}
            onClick={() => onEdit(item)}
            fullWidth
          >
            Edit details
          </Button>
        </Box>
      </Box>
    </Drawer>
  );
}

function Row({ label, children }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${Colors.gray?.[100] || '#f5f5f5'}`, '&:last-child': { borderBottom: 0 } }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>{children}</Typography>
    </Box>
  );
}

/* ================================================================== */
/* EDIT DIALOG                                                        */
/* ================================================================== */
function EditDialog({ item, onClose, onSaved, onError }) {
  const [form, setForm] = useState({
    stock_quantity: 0, min_stock_level: 5, max_stock_level: 100,
    reorder_quantity: 20, price_modifier: 0,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setForm({
      stock_quantity: num(item.stock_quantity),
      min_stock_level: num(item.min_stock_level),
      max_stock_level: num(item.max_stock_level),
      reorder_quantity: num(item.reorder_quantity),
      price_modifier: num(item.price_modifier),
    });
  }, [item]);

  const submit = async () => {
    setSaving(true);
    try {
      await adminAPI.updateInventory(item.id, form);
      onClose();
      await onSaved();
    } catch (err) {
      onError(err?.response?.data?.error || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Edit stock
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2} sx={{ pt: 0.5 }}>
          <Grid item xs={12}>
            <TextField fullWidth label="Stock quantity" type="number" value={form.stock_quantity}
              onChange={(e) => setForm({ ...form, stock_quantity: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={6}>
            <TextField fullWidth label="Min level" type="number" value={form.min_stock_level}
              onChange={(e) => setForm({ ...form, min_stock_level: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={6}>
            <TextField fullWidth label="Max level" type="number" value={form.max_stock_level}
              onChange={(e) => setForm({ ...form, max_stock_level: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth label="Reorder quantity" type="number" value={form.reorder_quantity}
              onChange={(e) => setForm({ ...form, reorder_quantity: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth label="Price modifier (%)" type="number" value={form.price_modifier}
              onChange={(e) => setForm({ ...form, price_modifier: parseFloat(e.target.value) || 0 })} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ================================================================== */
/* CREATE DIALOG                                                      */
/* ================================================================== */
function CreateDialog({ open, agents, products, onClose, onCreated, onError }) {
  const BLANK = {
    agent_id: '', product_id: '',
    stock_quantity: 0, min_stock_level: 5, max_stock_level: 100,
    reorder_quantity: 20, price_modifier: 0,
  };
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) setForm(BLANK); }, [open]);
  const set = (p) => setForm((f) => ({ ...f, ...p }));

  const submit = async () => {
    if (!form.agent_id) return onError('Select an agent');
    if (!form.product_id) return onError('Select a product');
    setSaving(true);
    try {
      await adminAPI.createInventory(form);
      onClose();
      await onCreated();
    } catch (err) {
      onError(err?.response?.data?.error || 'Could not add stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Add stock
        <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity="info" sx={{ mb: 2 }}>
          If this agent already stocks this product, the quantity will be updated.
        </Alert>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Agent</InputLabel>
              <Select value={form.agent_id} label="Agent" onChange={(e) => set({ agent_id: e.target.value })}>
                {agents.map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.business_name || a.full_name || `Agent ${a.id}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Product</InputLabel>
              <Select value={form.product_id} label="Product" onChange={(e) => set({ product_id: e.target.value })}>
                {products.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.brand_name} — {p.name} ({money(p.base_price)})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth label="Stock quantity" type="number" value={form.stock_quantity}
              onChange={(e) => set({ stock_quantity: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={6}>
            <TextField fullWidth label="Min level" type="number" value={form.min_stock_level}
              onChange={(e) => set({ min_stock_level: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={6}>
            <TextField fullWidth label="Max level" type="number" value={form.max_stock_level}
              onChange={(e) => set({ max_stock_level: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth label="Reorder quantity" type="number" value={form.reorder_quantity}
              onChange={(e) => set({ reorder_quantity: parseInt(e.target.value) || 0 })} />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth label="Price modifier (%)" type="number" value={form.price_modifier}
              onChange={(e) => set({ price_modifier: parseFloat(e.target.value) || 0 })}
              helperText="Optional — adjust price for this agent" />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ bgcolor: Colors.primary }}>
          {saving ? 'Adding…' : 'Add stock'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}