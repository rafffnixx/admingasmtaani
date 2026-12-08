// 📁 admin-web/src/pages/LiveDashboard.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box, Typography, Paper, Grid, Card, CardContent, Avatar, LinearProgress,
  Chip, IconButton, Badge, List, ListItem, ListItemText, ListItemAvatar,
  Divider, CircularProgress, Tooltip, Skeleton, Alert, Button,
} from '@mui/material';
import {
  FiberManualRecord, Refresh, LocationOn, TrendingUp, People, Store,
  ShoppingCart, AttachMoney, NotificationsActive, CheckCircle, Schedule,
  PersonAdd, Inbox,
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

const REFRESH_MS = 30000;
const DAILY_TARGET = 50000; // adjust here or read from /admin/settings

const money = (v) => `KES ${Math.round(Number(v) || 0).toLocaleString()}`;
const timeAgo = (value) => {
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (!isFinite(s)) return '–';
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

const ORDER_STATUS = {
  pending:          { label: 'Pending',          color: '#B45309', bg: '#FEF3C7', icon: <Schedule /> },
  assigned:         { label: 'Assigned',         color: '#1D4ED8', bg: '#DBEAFE', icon: <TrendingUp /> },
  accepted:         { label: 'Accepted',         color: '#4338CA', bg: '#E0E7FF', icon: <TrendingUp /> },
  out_for_delivery: { label: 'Out for delivery', color: '#0F766E', bg: '#CCFBF1', icon: <TrendingUp /> },
  delivered:        { label: 'Delivered',        color: '#15803D', bg: '#DCFCE7', icon: <CheckCircle /> },
  confirmed:        { label: 'Confirmed',        color: '#166534', bg: '#BBF7D0', icon: <CheckCircle /> },
  cancelled:        { label: 'Cancelled',        color: '#B91C1C', bg: '#FEE2E2', icon: <Schedule /> },
};

function StatCard({ label, value, icon, color, bg }) {
  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            <Typography variant="h4" sx={{ fontWeight: 'bold', color }}>{value}</Typography>
          </Box>
          <Avatar sx={{ bgcolor: bg }}>
            <Box sx={{ color }}>{icon}</Box>
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );
}

function EmptyList({ text }) {
  return (
    <Box sx={{ py: 4, textAlign: 'center' }}>
      <Inbox sx={{ fontSize: 32, color: Colors.gray?.[300] }} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{text}</Typography>
    </Box>
  );
}

export default function LiveDashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [data, setData] = useState({
    stats: { onlineAgents: 0, activeUsers: 0, pendingOrders: 0, todayOrders: 0, todayRevenue: 0 },
    liveOrders: [],
    activeAgents: [],
    recentSignups: [],
  });
  const alive = useRef(true);

  const fetchLiveData = useCallback(async (silent = false) => {
    silent ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const res = await adminAPI.getLiveStats();
      if (!alive.current) return;
      const payload = res?.data || {};
      setData({
        stats: payload.stats || { onlineAgents: 0, activeUsers: 0, pendingOrders: 0, todayOrders: 0, todayRevenue: 0 },
        liveOrders: payload.liveOrders || [],
        activeAgents: payload.activeAgents || [],
        recentSignups: payload.recentSignups || [],
      });
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Live dashboard fetch error:', err);
      if (alive.current) setError('Could not fetch live data. Retrying in 30s.');
    } finally {
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    fetchLiveData();
    const interval = setInterval(() => fetchLiveData(true), REFRESH_MS);
    return () => {
      alive.current = false;
      clearInterval(interval);
    };
  }, [fetchLiveData]);

  const progress = Math.min(100, Math.round((Number(data.stats.todayRevenue) || 0) / DAILY_TARGET * 100));

  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={260} height={48} />
        <Grid container spacing={3} sx={{ my: 2 }}>
          {[0, 1, 2, 3].map((i) => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Skeleton variant="rounded" height={104} />
            </Grid>
          ))}
        </Grid>
        <Grid container spacing={3}>
          {[0, 1, 2, 3].map((i) => (
            <Grid item xs={12} md={6} key={i}>
              <Skeleton variant="rounded" height={260} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>Live Dashboard</Typography>
            <Chip
              icon={<FiberManualRecord sx={{ fontSize: 12, color: '#fff' }} />}
              label={error ? 'Offline' : 'Live'}
              color={error ? 'default' : 'success'}
              size="small"
              sx={{ fontWeight: 600 }}
            />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {lastUpdated
              ? `Updated ${timeAgo(lastUpdated)} · refreshes every 30s`
              : 'Fetching live data…'}
          </Typography>
        </Box>
        <Tooltip title="Refresh now">
          <span>
            <IconButton onClick={() => fetchLiveData(true)} disabled={refreshing}>
              {refreshing ? <CircularProgress size={20} /> : <Refresh />}
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} action={
          <Button color="inherit" size="small" onClick={() => fetchLiveData()}>Retry</Button>
        }>
          {error}
        </Alert>
      )}

      {/* Quick stats */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Online Agents" value={data.stats.onlineAgents}
            icon={<Store />} color="#16A34A" bg="#DCFCE7" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Active Users Today" value={data.stats.activeUsers}
            icon={<People />} color="#2563EB" bg="#DBEAFE" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Pending Orders" value={data.stats.pendingOrders}
            icon={<ShoppingCart />} color="#D97706" bg="#FEF3C7" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard label="Today's Orders" value={data.stats.todayOrders}
            icon={<TrendingUp />} color={Colors.primary} bg={Colors.primaryBg || '#EFF6FF'} />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Live orders */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
              <NotificationsActive sx={{ color: Colors.primary }} />
              Latest Orders
            </Typography>
            {data.liveOrders.length === 0 ? (
              <EmptyList text="No orders yet" />
            ) : (
              <List disablePadding>
                {data.liveOrders.map((order, index) => {
                  const s = ORDER_STATUS[order.status] || { label: order.status, color: '#374151', bg: '#F3F4F6', icon: <Schedule /> };
                  return (
                    <React.Fragment key={order.id}>
                      <ListItem alignItems="flex-start" sx={{ px: 0 }}>
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: s.bg, color: s.color }}>{s.icon}</Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                              <Typography variant="body2" fontWeight={600} noWrap>
                                {order.customer_name || 'Customer'}
                              </Typography>
                              <Typography variant="body2" fontWeight={600} sx={{ color: Colors.primary }}>
                                {money(order.total_amount)}
                              </Typography>
                            </Box>
                          }
                          secondary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                              <Chip label={s.label} size="small"
                                sx={{ bgcolor: s.bg, color: s.color, fontWeight: 600, borderRadius: 1.5 }} />
                              <Typography variant="caption" color="text.secondary">
                                {order.order_number || `#${order.id}`} · {timeAgo(order.created_at)}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItem>
                      {index < data.liveOrders.length - 1 && <Divider component="li" />}
                    </React.Fragment>
                  );
                })}
              </List>
            )}
          </Paper>
        </Grid>

        {/* Active agents */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Store sx={{ color: Colors.primary }} />
              Online Agents
            </Typography>
            {data.activeAgents.length === 0 ? (
              <EmptyList text="No agents online right now" />
            ) : (
              data.activeAgents.map((agent, index) => (
                <Box key={agent.id || index} sx={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  py: 1, borderBottom: index < data.activeAgents.length - 1 ? `1px solid ${Colors.gray?.[200] || '#EEE'}` : 'none',
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Badge overlap="circular" variant="dot"
                      color="success" anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
                      <Avatar sx={{ bgcolor: Colors.primary, width: 34, height: 34 }}>
                        <Store sx={{ fontSize: 16 }} />
                      </Avatar>
                    </Badge>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {agent.business_name || agent.full_name || 'Agent'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {agent.phone_number || '—'}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip label="Online" size="small" color="success" />
                </Box>
              ))
            )}
          </Paper>
        </Grid>

        {/* Recent signups */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonAdd sx={{ color: Colors.primary }} />
              Recent Signups
            </Typography>
            {data.recentSignups.length === 0 ? (
              <EmptyList text="No signups yet" />
            ) : (
              data.recentSignups.map((s, index) => (
                <Box key={s.id || index} sx={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  py: 1, borderBottom: index < data.recentSignups.length - 1 ? `1px solid ${Colors.gray?.[200] || '#EEE'}` : 'none',
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{ bgcolor: s.user_type === 'agent' ? Colors.primary : '#2563EB', width: 32, height: 32 }}>
                      {s.user_type === 'agent'
                        ? <Store sx={{ fontSize: 16 }} />
                        : <People sx={{ fontSize: 16 }} />}
                    </Avatar>
                    <Box>
                      <Typography variant="body2" fontWeight={600}>{s.full_name || 'New user'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {s.user_type === 'agent' ? 'New Agent' : 'New Customer'}
                        {s.phone_number ? ` · ${s.phone_number}` : ''}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {timeAgo(s.created_at)}
                  </Typography>
                </Box>
              ))
            )}
          </Paper>
        </Grid>

        {/* Daily revenue */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
              <AttachMoney sx={{ color: Colors.primary }} />
              Today's Revenue
            </Typography>
            <Box sx={{ textAlign: 'center', mb: 2 }}>
              <Typography variant="h3" sx={{ color: Colors.primary, fontWeight: 'bold' }}>
                {money(data.stats.todayRevenue)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Target: {money(DAILY_TARGET)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <LinearProgress variant="determinate" value={progress}
                sx={{ flex: 1, height: 10, borderRadius: 5 }} />
              <Typography variant="body2" fontWeight="bold"
                sx={{ color: progress >= 100 ? '#16A34A' : Colors.primary }}>
                {progress}%
              </Typography>
            </Box>
            {progress < 100 && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                {money(Math.max(0, DAILY_TARGET - (Number(data.stats.todayRevenue) || 0)))} to reach target
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}