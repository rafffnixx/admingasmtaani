// 📁 admin-web/src/pages/Products.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Typography, Paper, Grid, Chip, IconButton, TextField, InputAdornment, Button,
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Snackbar, Alert,
  Tooltip, FormControl, InputLabel, Select, MenuItem, Switch, FormControlLabel, Divider,
  Drawer, Skeleton, ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow,
} from '@mui/material';
import {
  Search, Add, Edit, DeleteOutline, Refresh, Close, Whatshot, Category,
  ViewModule, ViewList, Inbox, History,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;
const money = (v) => `KES ${Math.round(num(v)).toLocaleString()}`;
const unwrap = (res) =>
  Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
const isActive = (p) => p.is_active !== false;
const fmtDate = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleDateString([], { dateStyle: 'medium' });
};

const TYPES = [
  { key: 'all', label: 'All' },
  { key: 'gas', label: 'Gas' },
  { key: 'accessory', label: 'Accessories' },
];

const SORTS = {
  name: { label: 'Name (A–Z)', fn: (a, b) => `${a.brand_name} ${a.name}`.localeCompare(`${b.brand_name} ${b.name}`) },
  price_asc: { label: 'Price: low to high', fn: (a, b) => num(a.base_price) - num(b.base_price) },
  price_desc: { label: 'Price: high to low', fn: (a, b) => num(b.base_price) - num(a.base_price) },
  newest: { label: 'Newest first', fn: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0) },
};

const BLANK = {
  brand_name: '', name: '', product_type: 'gas', weight_kg: '', description: '',
  base_price: '', delivery_price_per_km: '10', image_url: '', is_active: true,
};

function ProductImage({ product, size = 120, radius = 2 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [product.image_url]);
  const gas = product.product_type === 'gas';
  return (
    <Box sx={{
      width: size, height: size, borderRadius: radius, overflow: 'hidden', flexShrink: 0,
      bgcolor: gas ? Colors.primaryBg : Colors.gray[100],
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      filter: isActive(product) ? 'none' : 'grayscale(1)', opacity: isActive(product) ? 1 : 0.7,
    }}>
      {product.image_url && !failed ? (
        <img src={product.image_url} alt={product.name} onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : gas ? (
        <Whatshot sx={{ fontSize: size * 0.4, color: Colors.primary }} />
      ) : (
        <Category sx={{ fontSize: size * 0.4, color: Colors.gray[400] }} />
      )}
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [brand, setBrand] = useState('all');
  const [sort, setSort] = useState('name');
  const [view, setView] = useState('grid');

  const [detailId, setDetailId] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const toast = (message, severity = 'success') => setSnack({ open: true, message, severity });

  /* ---------- data ---------- */
  const fetchProducts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError('');
    try {
      const res = await adminAPI.getProducts();
      setProducts(unwrap(res).filter((p) => !p.deleted_at));
    } catch (err) {
      console.error('Error fetching products:', err);
      setLoadError('Could not load products. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  /* ---------- derived ---------- */
  const brands = useMemo(
    () => [...new Set(products.map((p) => p.brand_name).filter(Boolean))].sort(),
    [products]
  );

  const counts = useMemo(() => ({
    total: products.length,
    active: products.filter(isActive).length,
    inactive: products.filter((p) => !isActive(p)).length,
    gas: products.filter((p) => p.product_type === 'gas').length,
    accessory: products.filter((p) => p.product_type === 'accessory').length,
  }), [products]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (type !== 'all' && p.product_type !== type) return false;
        if (status === 'active' && !isActive(p)) return false;
        if (status === 'inactive' && isActive(p)) return false;
        if (brand !== 'all' && p.brand_name !== brand) return false;
        if (term && !`${p.brand_name} ${p.name}`.toLowerCase().includes(term)) return false;
        return true;
      })
      .sort(SORTS[sort].fn);
  }, [products, search, type, status, brand, sort]);

  const detail = products.find((p) => p.id === detailId) || null;
  const filtersOn = search || type !== 'all' || status !== 'all' || brand !== 'all';
  const clearFilters = () => { setSearch(''); setType('all'); setStatus('all'); setBrand('all'); };

  /* ---------- actions ---------- */
  const save = async (form, existing) => {
    const payload = {
      brand_name: form.brand_name.trim(),
      name: form.name.trim(),
      product_type: form.product_type,
      weight_kg: form.product_type === 'gas' && form.weight_kg !== '' ? parseFloat(form.weight_kg) : null,
      description: form.description.trim(),
      base_price: parseFloat(form.base_price),
      delivery_price_per_km: form.delivery_price_per_km === '' ? 0 : parseFloat(form.delivery_price_per_km),
      image_url: form.image_url.trim() || null,
      is_active: form.is_active,
    };
    setBusy(true);
    try {
      if (existing) await adminAPI.updateProduct(existing.id, payload);
      else await adminAPI.createProduct(payload);
      toast(existing ? `${payload.name} updated` : `${payload.name} added`);
      setEditing(undefined);
      await fetchProducts(true);
    } catch (err) {
      console.error('Error saving product:', err);
      toast(err?.response?.data?.error || 'Could not save the product', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (p) => {
    const next = !isActive(p);
    // Optimistic update, rolled back if the request fails
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: next } : x)));
    try {
      if (typeof adminAPI.toggleProductStatus === 'function') {
        await adminAPI.toggleProductStatus(p.id, next);
      } else {
        // PUT /products/:id overwrites every column, so send the whole product
        await adminAPI.updateProduct(p.id, {
          brand_name: p.brand_name, name: p.name, product_type: p.product_type,
          weight_kg: p.weight_kg, description: p.description, base_price: p.base_price,
          delivery_price_per_km: p.delivery_price_per_km, image_url: p.image_url, is_active: next,
        });
      }
      toast(`${p.name} is now ${next ? 'visible to customers' : 'hidden from customers'}`);
    } catch (err) {
      console.error('Error toggling product:', err);
      setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: !next } : x)));
      toast('Could not change the product status', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminAPI.deleteProduct(deleting.id);
      toast(`${deleting.name} moved to Trash`);
      if (detailId === deleting.id) setDetailId(null);
      setDeleting(null);
      await fetchProducts(true);
    } catch (err) {
      console.error('Error deleting product:', err);
      toast('Could not delete the product', 'error');
    } finally {
      setBusy(false);
    }
  };

  /* ---------- render ---------- */
  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Products</Typography>
          <Typography variant="body2" color="text.secondary">
            {loading ? 'Loading catalog…' : `${counts.active} of ${counts.total} products are visible to customers`}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => fetchProducts()}><Refresh /></IconButton>
          </Tooltip>
          <Button variant="contained" startIcon={<Add />} onClick={() => setEditing(null)}
            sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}>
            Add product
          </Button>
        </Box>
      </Box>

      {loadError && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={() => fetchProducts()}>Retry</Button>}>
          {loadError}
        </Alert>
      )}

      {/* Quick filters */}
      <Paper variant="outlined" sx={{ mb: 2, p: 0.75, display: 'flex', gap: 0.5, overflowX: 'auto' }}>
        {[
          { label: 'All products', value: counts.total, on: type === 'all' && status === 'all', click: () => { setType('all'); setStatus('all'); } },
          { label: 'Gas', value: counts.gas, on: type === 'gas' && status === 'all', click: () => { setType('gas'); setStatus('all'); } },
          { label: 'Accessories', value: counts.accessory, on: type === 'accessory' && status === 'all', click: () => { setType('accessory'); setStatus('all'); } },
          { label: 'Hidden', value: counts.inactive, on: status === 'inactive', click: () => { setType('all'); setStatus('inactive'); } },
        ].map((t) => (
          <Button key={t.label} onClick={t.click} sx={{
            flex: '0 0 auto', textTransform: 'none', borderRadius: 1.5, px: 2, py: 1, textAlign: 'left',
            color: t.on ? '#fff' : t.value === 0 ? Colors.gray[400] : 'text.primary',
            bgcolor: t.on ? Colors.primary : 'transparent',
            '&:hover': { bgcolor: t.on ? Colors.primaryDark : Colors.gray[100] },
          }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.1 }}>{loading ? '–' : t.value}</Typography>
              <Typography variant="caption" sx={{ opacity: t.on ? 0.9 : 0.75 }}>{t.label}</Typography>
            </Box>
          </Button>
        ))}
      </Paper>

      {/* Search / brand / sort / view */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          size="small" placeholder="Search by name or brand" value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: '1 1 260px', maxWidth: 400, bgcolor: '#fff' }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ color: Colors.gray[400] }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton>
              </InputAdornment>
            ) : null,
          }}
        />
        <FormControl size="small" sx={{ minWidth: 140, bgcolor: '#fff' }}>
          <InputLabel>Brand</InputLabel>
          <Select value={brand} label="Brand" onChange={(e) => setBrand(e.target.value)}>
            <MenuItem value="all">All brands</MenuItem>
            {brands.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 180, bgcolor: '#fff' }}>
          <InputLabel>Sort by</InputLabel>
          <Select value={sort} label="Sort by" onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, s]) => <MenuItem key={k} value={k}>{s.label}</MenuItem>)}
          </Select>
        </FormControl>
        {filtersOn && <Button onClick={clearFilters}>Clear filters</Button>}
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} sx={{ ml: 'auto' }}>
          <ToggleButton value="grid" aria-label="Grid view"><ViewModule fontSize="small" /></ToggleButton>
          <ToggleButton value="list" aria-label="List view"><ViewList fontSize="small" /></ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Content */}
      {loading ? (
        <Grid container spacing={2.5}>
          {[...Array(8)].map((_, i) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={i}><Skeleton variant="rounded" height={300} /></Grid>
          ))}
        </Grid>
      ) : visible.length === 0 ? (
        <Paper variant="outlined" sx={{ py: 8, textAlign: 'center' }}>
          <Inbox sx={{ fontSize: 40, color: Colors.gray[300] }} />
          <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 600 }}>
            {products.length === 0 ? 'No products yet' : 'No products match these filters'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {products.length === 0 ? 'Add your first cylinder or accessory.' : 'Try another brand or clear the search.'}
          </Typography>
          {products.length === 0 ? (
            <Button variant="contained" startIcon={<Add />} onClick={() => setEditing(null)} sx={{ bgcolor: Colors.primary }}>
              Add product
            </Button>
          ) : (
            <Button onClick={clearFilters}>Clear filters</Button>
          )}
        </Paper>
      ) : view === 'grid' ? (
        <Grid container spacing={2.5}>
          {visible.map((p) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={p.id}>
              <Paper variant="outlined" onClick={() => setDetailId(p.id)} sx={{
                p: 2, height: '100%', cursor: 'pointer', display: 'flex', flexDirection: 'column',
                transition: 'box-shadow .15s', '&:hover': { boxShadow: 3 },
                opacity: isActive(p) ? 1 : 0.85,
              }}>
                <Box sx={{ position: 'relative', mb: 2 }}>
                  <Box sx={{ aspectRatio: '4 / 3', width: '100%' }}>
                    <ProductImage product={p} size="100%" radius={1.5} />
                  </Box>
                  {!isActive(p) && (
                    <Chip label="Hidden" size="small" sx={{ position: 'absolute', top: 8, left: 8, bgcolor: '#fff', fontWeight: 600 }} />
                  )}
                  {p.product_type === 'gas' && p.weight_kg ? (
                    <Chip label={`${p.weight_kg} kg`} size="small"
                      sx={{ position: 'absolute', top: 8, right: 8, bgcolor: Colors.primary, color: '#fff', fontWeight: 700 }} />
                  ) : null}
                </Box>
                <Typography variant="caption" color="text.secondary">{p.brand_name}</Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25, mb: 0.5 }}>{p.name}</Typography>
                <Typography variant="h6" sx={{ color: Colors.primary, fontWeight: 700 }}>{money(p.base_price)}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Delivery {money(p.delivery_price_per_km)} per km
                </Typography>
                <Divider sx={{ my: 1.5, mt: 'auto' }} />
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                  onClick={(e) => e.stopPropagation()}>
                  <FormControlLabel
                    control={<Switch size="small" checked={isActive(p)} onChange={() => toggleActive(p)} />}
                    label={<Typography variant="body2">{isActive(p) ? 'Visible' : 'Hidden'}</Typography>}
                  />
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => setEditing(p)}><Edit fontSize="small" /></IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead sx={{ bgcolor: Colors.gray[50] }}>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="right">Delivery / km</TableCell>
                <TableCell align="center">Visible</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((p) => (
                <TableRow key={p.id} hover onClick={() => setDetailId(p.id)} sx={{ cursor: 'pointer' }}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <ProductImage product={p} size={44} radius={1.5} />
                      <Box>
                        <Typography variant="body2" fontWeight={600}>{p.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{p.brand_name}</Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>
                    {p.product_type}{p.weight_kg ? ` · ${p.weight_kg} kg` : ''}
                  </TableCell>
                  <TableCell align="right"><Typography variant="body2" fontWeight={600}>{money(p.base_price)}</Typography></TableCell>
                  <TableCell align="right">{money(p.delivery_price_per_km)}</TableCell>
                  <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                    <Switch size="small" checked={isActive(p)} onChange={() => toggleActive(p)} />
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(p)}><Edit fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" onClick={() => setDeleting(p)}><DeleteOutline fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <DetailDrawer
        product={detail}
        onClose={() => setDetailId(null)}
        onEdit={(p) => setEditing(p)}
        onDelete={(p) => setDeleting(p)}
        onToggle={toggleActive}
      />

      <ProductDialog
        open={editing !== undefined}
        product={editing || null}
        busy={busy}
        onClose={() => !busy && setEditing(undefined)}
        onSave={save}
      />

      {/* Delete confirmation */}
      <Dialog open={!!deleting} onClose={() => !busy && setDeleting(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The product disappears from the catalog and moves to Trash, where you can restore it.
            Existing orders keep their product details. If you only want to stop selling it for now,
            hide it instead.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={busy}>Keep product</Button>
          <Button variant="contained" color="error" onClick={confirmDelete} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snack.open} autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={snack.severity} variant="filled" onClose={() => setSnack((s) => ({ ...s, open: false }))}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Detail drawer (real price history from the backend)                 */
/* ------------------------------------------------------------------ */
function DetailRow({ label, children }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" component="div" sx={{ textAlign: 'right', fontWeight: 500 }}>{children}</Typography>
    </Box>
  );
}

function DetailDrawer({ product, onClose, onEdit, onDelete, onToggle }) {
  const [history, setHistory] = useState(null); // null = loading
  const productId = product?.id;

  useEffect(() => {
    if (!productId) return undefined;
    let cancelled = false;
    setHistory(null);
    (async () => {
      try {
        const res = await adminAPI.getProductPriceHistory?.(productId);
        if (!cancelled) setHistory(unwrap(res));
      } catch (err) {
        console.error('Error loading price history:', err);
        if (!cancelled) setHistory([]);
      }
    })();
    return () => { cancelled = true; };
  }, [productId]);

  const rows = (history || []).map((r) => ({
    id: r.id,
    price: r.new_price ?? r.price ?? r.base_price,
    date: r.created_at || r.changed_at,
  }));

  return (
    <Drawer anchor="right" open={!!product} onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 440 } } }}>
      {product && (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `1px solid ${Colors.gray[200]}` }}>
            <Box>
              <Typography variant="caption" color="text.secondary">{product.brand_name}</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>{product.name}</Typography>
            </Box>
            <IconButton onClick={onClose}><Close /></IconButton>
          </Box>

          <Box sx={{ p: 2.5, flex: 1, overflowY: 'auto' }}>
            <Box sx={{ aspectRatio: '16 / 10', width: '100%', mb: 2.5 }}>
              <ProductImage product={product} size="100%" radius={2} />
            </Box>

            <Typography variant="h5" sx={{ fontWeight: 700, color: Colors.primary, mb: 2 }}>
              {money(product.base_price)}
            </Typography>

            <DetailRow label="Type"><Box component="span" sx={{ textTransform: 'capitalize' }}>{product.product_type}</Box></DetailRow>
            {product.weight_kg ? <DetailRow label="Weight">{product.weight_kg} kg</DetailRow> : null}
            <DetailRow label="Delivery charge">{money(product.delivery_price_per_km)} per km</DetailRow>
            <DetailRow label="Added">{fmtDate(product.created_at)}</DetailRow>
            <DetailRow label="Customers can see it">
              <Switch size="small" checked={isActive(product)} onChange={() => onToggle(product)} />
            </DetailRow>

            {product.description && (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Description</Typography>
                <Typography variant="body2" color="text.secondary">{product.description}</Typography>
              </>
            )}

            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <History sx={{ fontSize: 18, color: Colors.gray[500] }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Price history</Typography>
            </Box>
            {history === null ? (
              <Skeleton variant="rounded" height={80} />
            ) : rows.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No price changes recorded for this product yet.
              </Typography>
            ) : (
              <Table size="small">
                <TableBody>
                  {rows.map((r, i) => {
                    const older = rows[i + 1];
                    const diff = older ? num(r.price) - num(older.price) : 0;
                    return (
                      <TableRow key={r.id ?? i}>
                        <TableCell sx={{ pl: 0 }}>{fmtDate(r.date)}</TableCell>
                        <TableCell align="right">{money(r.price)}</TableCell>
                        <TableCell align="right" sx={{ pr: 0, color: diff > 0 ? '#15803D' : diff < 0 ? '#B91C1C' : 'text.secondary' }}>
                          {older ? `${diff > 0 ? '+' : ''}${Math.round(diff).toLocaleString()}` : ''}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Box>

          <Box sx={{ p: 2, display: 'flex', gap: 1.5, borderTop: `1px solid ${Colors.gray[200]}` }}>
            <Button fullWidth variant="contained" startIcon={<Edit />} onClick={() => onEdit(product)} sx={{ bgcolor: Colors.primary }}>
              Edit product
            </Button>
            <Button color="error" startIcon={<DeleteOutline />} onClick={() => onDelete(product)}>Delete</Button>
          </Box>
        </Box>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ */
/* Add / edit dialog (one dialog for both)                             */
/* ------------------------------------------------------------------ */
function ProductDialog({ open, product, busy, onClose, onSave }) {
  const [form, setForm] = useState(BLANK);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTouched(false);
    setForm(product ? {
      brand_name: product.brand_name || '',
      name: product.name || '',
      product_type: product.product_type || 'gas',
      weight_kg: product.weight_kg ?? '',
      description: product.description || '',
      base_price: product.base_price ?? '',
      delivery_price_per_km: product.delivery_price_per_km ?? '10',
      image_url: product.image_url || '',
      is_active: product.is_active !== false,
    } : BLANK);
  }, [open, product]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const errors = {
    brand_name: !form.brand_name.trim(),
    name: !form.name.trim(),
    base_price: !(parseFloat(form.base_price) > 0),
  };
  const valid = !Object.values(errors).some(Boolean);
  const preview = { ...form, base_price: form.base_price };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {product ? `Edit ${product.name}` : 'Add product'}
        <IconButton onClick={onClose} disabled={busy}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={3}>
          <Grid item xs={12} md={7}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth required label="Brand" placeholder="Progas, Total…" value={form.brand_name}
                  onChange={(e) => set({ brand_name: e.target.value })}
                  error={touched && errors.brand_name} helperText={touched && errors.brand_name ? 'Enter a brand' : ' '} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth required label="Product name" placeholder="6kg Gas Cylinder" value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  error={touched && errors.name} helperText={touched && errors.name ? 'Enter a name' : ' '} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Type</InputLabel>
                  <Select value={form.product_type} label="Type"
                    onChange={(e) => set({ product_type: e.target.value, weight_kg: e.target.value === 'gas' ? form.weight_kg : '' })}>
                    <MenuItem value="gas">Gas</MenuItem>
                    <MenuItem value="accessory">Accessory</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Weight (kg)" type="number" value={form.weight_kg}
                  onChange={(e) => set({ weight_kg: e.target.value })}
                  disabled={form.product_type !== 'gas'} inputProps={{ min: 0, step: 0.5 }} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth required label="Price (KES)" type="number" value={form.base_price}
                  onChange={(e) => set({ base_price: e.target.value })} inputProps={{ min: 0 }}
                  error={touched && errors.base_price} helperText={touched && errors.base_price ? 'Enter a price above 0' : ' '} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Delivery charge per km (KES)" type="number" value={form.delivery_price_per_km}
                  onChange={(e) => set({ delivery_price_per_km: e.target.value })} inputProps={{ min: 0 }} helperText=" " />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Image link" placeholder="https://…" value={form.image_url}
                  onChange={(e) => set({ image_url: e.target.value })} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth multiline rows={3} label="Description" value={form.description}
                  onChange={(e) => set({ description: e.target.value })} />
              </Grid>
            </Grid>
          </Grid>

          <Grid item xs={12} md={5}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>How it will look</Typography>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Box sx={{ aspectRatio: '4 / 3', width: '100%', mb: 2 }}>
                <ProductImage product={preview} size="100%" radius={1.5} />
              </Box>
              <Typography variant="caption" color="text.secondary">{form.brand_name || 'Brand'}</Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {form.name || 'Product name'}{form.weight_kg ? ` · ${form.weight_kg} kg` : ''}
              </Typography>
              <Typography variant="h6" sx={{ color: Colors.primary, fontWeight: 700 }}>
                {money(form.base_price)}
              </Typography>
            </Paper>
            <FormControlLabel sx={{ mt: 2 }}
              control={<Switch checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />}
              label={form.is_active ? 'Visible to customers' : 'Hidden from customers'} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" disabled={busy} sx={{ bgcolor: Colors.primary }}
          onClick={() => { setTouched(true); if (valid) onSave(form, product); }}>
          {busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}