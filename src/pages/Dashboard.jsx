// 📁 admin-web/src/pages/Dashboard.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Grid, Chip, IconButton, Button, Alert, Avatar, Skeleton,
  Tooltip, ToggleButton, ToggleButtonGroup, LinearProgress, Divider,
} from '@mui/material';
import {
  Refresh, ArrowUpward, ArrowDownward, ChevronRight, ShoppingBagOutlined,
  PaymentsOutlined, PeopleAltOutlined, StorefrontOutlined, CheckCircleOutline,
  HourglassEmpty, PersonAddAlt1, Inbox,
} from '@mui/icons-material';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer,
} from 'recharts';
import { adminAPI } from '../services/api';
import { Colors } from '../utils/colors';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;
const money = (v) => `KES ${Math.round(num(v)).toLocaleString()}`;
const compact = (v) => {
  const n = num(v);
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
};
const unwrap = (res) => (Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
};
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
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const CLOSED = ['cancelled', 'declined'];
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
const OPEN_STAGES = ['pending', 'assigned', 'accepted', 'picked_up', 'out_for_delivery'];

function StatusChip({ status }) {
  const c = STATUS[status] || { label: status || 'pending', color: Colors.gray[600], bg: Colors.gray[100] };
  return <Chip size="small" label={c.label} sx={{ bgcolor: c.bg, color: c.color, fontWeight: 600, borderRadius: 1.5 }} />;
}

const cardSx = { borderRadius: 3, borderColor: Colors.gray[200] };

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */
function Delta({ now, before }) {
  if (before <= 0) {
    return <Typography variant="caption" color="text.secondary">{now > 0 ? 'First sales in 2 days' : 'Nothing yesterday'}</Typography>;
  }
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: up ? '#15803D' : '#B91C1C' }}>
      {up ? <ArrowUpward sx={{ fontSize: 14 }} /> : <ArrowDownward sx={{ fontSize: 14 }} />}
      <Typography variant="caption" sx={{ fontWeight: 700 }}>{Math.abs(pct)}%</Typography>
      <Typography variant="caption" color="text.secondary">vs yesterday</Typography>
    </Box>
  );
}

function Kpi({ icon, label, value, footer, tint }) {
  return (
    <Paper variant="outlined" sx={{ ...cardSx, p: 2.5, height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Avatar variant="rounded" sx={{ bgcolor: tint.bg, color: tint.fg, width: 36, height: 36, borderRadius: 2 }}>{icon}</Avatar>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
      </Box>
      <Typography variant="h4" sx={{ fontWeight: 700, letterSpacing: -0.5, mb: 0.5 }}>{value}</Typography>
      <Box sx={{ minHeight: 20 }}>{footer}</Box>
    </Paper>
  );
}

function Panel({ title, action, children, sx }) {
  return (
    <Paper variant="outlined" sx={{ ...cardSx, p: 2.5, ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Paper>
  );
}

function AttentionRow({ icon, tone, title, detail, cta, onClick }) {
  const tones = {
    warn: { bg: '#FEF3C7', fg: '#B45309' },
    bad: { bg: '#FEE2E2', fg: '#B91C1C' },
    info: { bg: '#DBEAFE', fg: '#1D4ED8' },
  }[tone];
  return (
    <Box onClick={onClick} sx={{
      display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2, cursor: 'pointer',
      '&:hover': { bgcolor: Colors.gray[50] },
    }}>
      <Avatar variant="rounded" sx={{ bgcolor: tones.bg, color: tones.fg, borderRadius: 2 }}>{icon}</Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{detail}</Typography>
      </Box>
      <Typography variant="body2" sx={{ color: Colors.primary, fontWeight: 600, whiteSpace: 'nowrap' }}>{cta}</Typography>
      <ChevronRight sx={{ color: Colors.gray[400] }} />
    </Box>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState([]);
  const [stats, setStats] = useState({});
  const [orders, setOrders] = useState([]);
  const [agents, setAgents] = useState([]);
  const [range, setRange] = useState(7);
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    // allSettled so one failing endpoint does not blank the whole page
    const [s, o, a] = await Promise.allSettled([
      adminAPI.getDashboard(), adminAPI.getOrders(), adminAPI.getAgents(),
    ]);
    const failed = [];
    if (s.status === 'fulfilled') setStats(s.value?.data || {}); else failed.push('summary');
    if (o.status === 'fulfilled') setOrders(unwrap(o.value)); else failed.push('orders');
    if (a.status === 'fulfilled') setAgents(unwrap(a.value)); else failed.push('agents');
    failed.forEach((f) => console.error(`Dashboard: ${f} failed to load`));
    setErrors(failed);
    setUpdatedAt(new Date());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = setInterval(() => load(true), 60000);
    return () => clearInterval(id);
  }, [load]);

  /* ---------- derived from real orders ---------- */
  const m = useMemo(() => {
    const valid = orders.filter((o) => !CLOSED.includes(o.status));
    const todayKey = dayKey(new Date());
    const yKey = dayKey(new Date(Date.now() - 864e5));
    const today = valid.filter((o) => dayKey(o.created_at) === todayKey);
    const yesterday = valid.filter((o) => dayKey(o.created_at) === yKey);
    const sum = (l) => l.reduce((t, o) => t + num(o.total_amount), 0);

    const stageCounts = OPEN_STAGES.map((k) => ({ key: k, count: orders.filter((o) => o.status === k).length }));
    const pending = orders.filter((o) => o.status === 'pending');
    const stale = pending.filter((o) => Date.now() - new Date(o.created_at).getTime() > 15 * 60000);

    return {
      todayOrders: today.length, yesterdayOrders: yesterday.length,
      todaySales: sum(today), yesterdaySales: sum(yesterday),
      openOrders: stageCounts.reduce((t, s) => t + s.count, 0),
      stageCounts, pending: pending.length, stale: stale.length,
      recent: orders.slice(0, 6),
    };
  }, [orders]);

  const series = useMemo(() => {
    const valid = orders.filter((o) => !CLOSED.includes(o.status));
    const byDay = {};
    valid.forEach((o) => {
      const k = dayKey(o.created_at);
      byDay[k] = byDay[k] || { revenue: 0, orders: 0 };
      byDay[k].revenue += num(o.total_amount);
      byDay[k].orders += 1;
    });
    return [...Array(range)].map((_, i) => {
      const d = new Date(Date.now() - (range - 1 - i) * 864e5);
      const v = byDay[dayKey(d)] || { revenue: 0, orders: 0 };
      return {
        label: d.toLocaleDateString([], range === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }),
        ...v,
      };
    });
  }, [orders, range]);

  const rangeTotal = series.reduce((t, d) => t + d.revenue, 0);
  const pendingAgents = agents.filter((a) => a.is_approved === false && a.is_active !== false);
  const onlineAgents = agents.filter((a) => a.is_online && a.is_approved && a.is_active !== false).length;
  const maxStage = Math.max(1, ...m.stageCounts.map((s) => s.count));
  const allClear = m.pending === 0 && pendingAgents.length === 0;

  /* ---------- loading ---------- */
  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={320} height={48} />
        <Grid container spacing={2.5} sx={{ my: 1 }}>
          {[0, 1, 2, 3].map((i) => <Grid item xs={12} sm={6} md={3} key={i}><Skeleton variant="rounded" height={130} /></Grid>)}
        </Grid>
        <Skeleton variant="rounded" height={340} />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, letterSpacing: -0.5 }}>{greeting()}</Typography>
          <Typography variant="body2" color="text.secondary">
            {new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
            {updatedAt ? ` · updated ${updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
          </Typography>
        </Box>
        <Tooltip title="Refresh">
          <span>
            <IconButton onClick={() => load(true)} disabled={refreshing}
              sx={{ border: `1px solid ${Colors.gray[200]}`, bgcolor: '#fff' }}>
              <Refresh sx={{ fontSize: 20, animation: refreshing ? 'spin 1s linear infinite' : 'none',
                '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }} />
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      {errors.length > 0 && (
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}
          action={<Button color="inherit" size="small" onClick={() => load()}>Retry</Button>}>
          Could not load {errors.join(' and ')}. Figures that depend on it may be missing.
        </Alert>
      )}

      {/* KPIs */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} lg={3}>
          <Kpi label="Sales today" value={money(m.todaySales)} tint={{ bg: Colors.primaryBg, fg: Colors.primary }}
            icon={<PaymentsOutlined fontSize="small" />}
            footer={<Delta now={m.todaySales} before={m.yesterdaySales} />} />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Kpi label="Orders today" value={m.todayOrders} tint={{ bg: '#DBEAFE', fg: '#1D4ED8' }}
            icon={<ShoppingBagOutlined fontSize="small" />}
            footer={<Delta now={m.todayOrders} before={m.yesterdayOrders} />} />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Kpi label="Open orders" value={m.openOrders} tint={{ bg: '#FEF3C7', fg: '#B45309' }}
            icon={<HourglassEmpty fontSize="small" />}
            footer={<Typography variant="caption" color="text.secondary">
              {m.pending > 0 ? `${m.pending} waiting for an agent` : 'All have an agent'}
            </Typography>} />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Kpi label="Agents online" value={`${onlineAgents}`} tint={{ bg: '#DCFCE7', fg: '#15803D' }}
            icon={<StorefrontOutlined fontSize="small" />}
            footer={<Typography variant="caption" color="text.secondary">
              {num(stats.total_agents)} approved · {num(stats.total_customers).toLocaleString()} customers
            </Typography>} />
        </Grid>
      </Grid>

      {/* Chart + attention */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} lg={8}>
          <Panel
            title="Sales"
            action={
              <ToggleButtonGroup size="small" exclusive value={range} onChange={(_, v) => v && setRange(v)}>
                <ToggleButton value={7} sx={{ px: 1.5, textTransform: 'none' }}>7 days</ToggleButton>
                <ToggleButton value={30} sx={{ px: 1.5, textTransform: 'none' }}>30 days</ToggleButton>
              </ToggleButtonGroup>
            }
            sx={{ height: '100%' }}
          >
            <Typography variant="h5" sx={{ fontWeight: 700, mt: -1 }}>{money(rangeTotal)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {series.reduce((t, d) => t + d.orders, 0)} orders in the last {range} days, excluding cancelled
            </Typography>
            <Box sx={{ height: 260, mt: 2 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={Colors.primary} stopOpacity={0.25} />
                      <stop offset="100%" stopColor={Colors.primary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={Colors.gray[100]} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} interval={range === 30 ? 4 : 0}
                    tick={{ fill: Colors.gray[500], fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={compact}
                    tick={{ fill: Colors.gray[500], fontSize: 12 }} />
                  <RTooltip
                    formatter={(v, name) => (name === 'revenue' ? [money(v), 'Sales'] : [v, 'Orders'])}
                    contentStyle={{ borderRadius: 12, border: `1px solid ${Colors.gray[200]}`, boxShadow: 'none' }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke={Colors.primary} strokeWidth={2.5}
                    fill="url(#salesFill)" dot={false} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          </Panel>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Panel title="Needs your attention" sx={{ height: '100%' }}>
            {allClear ? (
              <Box sx={{ textAlign: 'center', py: 5 }}>
                <CheckCircleOutline sx={{ fontSize: 40, color: '#16A34A' }} />
                <Typography variant="subtitle2" sx={{ mt: 1, fontWeight: 700 }}>You're all caught up</Typography>
                <Typography variant="body2" color="text.secondary">
                  No orders waiting and no agents to approve.
                </Typography>
              </Box>
            ) : (
              <Box sx={{ mx: -1 }}>
                {m.pending > 0 && (
                  <AttentionRow
                    tone={m.stale > 0 ? 'bad' : 'warn'} icon={<HourglassEmpty />}
                    title={`${m.pending} order${m.pending > 1 ? 's' : ''} need an agent`}
                    detail={m.stale > 0 ? `${m.stale} waiting over 15 minutes` : 'Placed in the last 15 minutes'}
                    cta="Assign" onClick={() => navigate('/orders')}
                  />
                )}
                {pendingAgents.length > 0 && (
                  <AttentionRow
                    tone="info" icon={<PersonAddAlt1 />}
                    title={`${pendingAgents.length} agent${pendingAgents.length > 1 ? 's' : ''} waiting for approval`}
                    detail={pendingAgents.slice(0, 2).map((a) => a.business_name).filter(Boolean).join(', ') || 'New applications'}
                    cta="Review" onClick={() => navigate('/agents')}
                  />
                )}
              </Box>
            )}
          </Panel>
        </Grid>
      </Grid>

      {/* Pipeline + recent orders */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={4}>
          <Panel title="Open orders by stage" sx={{ height: '100%' }}
            action={<Button size="small" onClick={() => navigate('/orders')} sx={{ textTransform: 'none' }}>View all</Button>}>
            {m.openOrders === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                No open orders right now.
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {m.stageCounts.map((s) => (
                  <Box key={s.key}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2">{STATUS[s.key].label}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.count}</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={(s.count / maxStage) * 100}
                      sx={{ height: 8, borderRadius: 4, bgcolor: Colors.gray[100],
                        '& .MuiLinearProgress-bar': { bgcolor: STATUS[s.key].color, borderRadius: 4 } }} />
                  </Box>
                ))}
              </Box>
            )}
          </Panel>
        </Grid>

        <Grid item xs={12} lg={8}>
          <Panel title="Latest orders" sx={{ height: '100%' }}
            action={<Button size="small" onClick={() => navigate('/orders')} sx={{ textTransform: 'none' }}>View all</Button>}>
            {m.recent.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 5 }}>
                <Inbox sx={{ fontSize: 36, color: Colors.gray[300] }} />
                <Typography variant="body2" color="text.secondary">No orders yet.</Typography>
              </Box>
            ) : (
              <Box sx={{ mx: -1 }}>
                {m.recent.map((o, i) => (
                  <React.Fragment key={o.id}>
                    {i > 0 && <Divider sx={{ mx: 1, borderColor: Colors.gray[100] }} />}
                    <Box onClick={() => navigate('/orders')} sx={{
                      display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2, cursor: 'pointer',
                      '&:hover': { bgcolor: Colors.gray[50] },
                    }}>
                      <Avatar sx={{ width: 36, height: 36, bgcolor: Colors.primaryBg, color: Colors.primary, fontSize: 14, fontWeight: 700 }}>
                        {(o.customer_name || '?').charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                          {o.customer_name || 'Customer'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap component="div">
                          {o.order_number} · {timeAgo(o.created_at)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: { xs: 'none', sm: 'block' } }}><StatusChip status={o.status} /></Box>
                      <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 90, textAlign: 'right' }}>
                        {money(o.total_amount)}
                      </Typography>
                    </Box>
                  </React.Fragment>
                ))}
              </Box>
            )}
          </Panel>
        </Grid>
      </Grid>
    </Box>
  );
}