import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CircularProgress,
  Button,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
  Avatar,
  Alert,
} from '@mui/material';
import {
  AttachMoney,
  ShoppingCart,
  People,
  Store,
  Download,
  Refresh,
  Star,
  StarBorder,
} from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

// Postgres returns COUNT/SUM/AVG as strings, so always convert
const n = (v) => Number(v) || 0;
const fmt = (v) => Math.round(n(v)).toLocaleString();

const emptyData = {
  revenue: { total: 0, daily: 0, monthly: 0, yearly: 0 },
  orders: { total: 0, average: 0, today: 0, monthly: 0 },
  topAgents: [],
  customers: { total: 0, newThisMonth: 0, activeThisMonth: 0 },
};

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [data, setData] = useState(emptyData);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminAPI.getAnalytics();

      // Works whether the api helper returns the axios response or the body itself
      const a =
        response?.data && (response.data.revenue || response.data.orders)
          ? response.data
          : response || {};

      setData({
        revenue: {
          total: n(a.revenue?.total_revenue),
          daily: n(a.revenue?.daily_revenue),
          monthly: n(a.revenue?.monthly_revenue),
          yearly: n(a.revenue?.yearly_revenue),
        },
        orders: {
          total: n(a.orders?.total_orders),
          average: n(a.orders?.avg_order_value),
          today: n(a.orders?.today_orders),
          monthly: n(a.orders?.monthly_orders),
        },
        topAgents: (a.topAgents || []).map((ag) => ({
          business_name: ag.business_name || 'Unnamed agent',
          deliveries: n(ag.delivery_count),
          revenue: n(ag.revenue),
          rating: n(ag.rating),
        })),
        customers: {
          total: n(a.customers?.total_customers),
          newThisMonth: n(a.customers?.new_customers),
          activeThisMonth: n(a.customers?.repeat_customers),
        },
      });
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError('Could not load analytics. Check your connection or login and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      await adminAPI.exportAnalytics?.();
      alert('Report exported successfully!');
    } catch (err) {
      console.error('Error exporting report:', err);
      alert('Export feature coming soon');
    }
  };

  const agents = data.topAgents;
  const ratedAgents = agents.filter((a) => a.rating > 0);
  const avgRating = ratedAgents.length
    ? (ratedAgents.reduce((sum, a) => sum + a.rating, 0) / ratedAgents.length).toFixed(1)
    : null;

  const revenuePeriods = [
    { period: 'Today', revenue: data.revenue.daily },
    { period: 'This Month', revenue: data.revenue.monthly },
    { period: 'This Year', revenue: data.revenue.yearly },
    { period: 'All Time', revenue: data.revenue.total },
  ];

  const monthShare = data.orders.total > 0
    ? Math.round((data.orders.monthly / data.orders.total) * 100)
    : 0;

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress sx={{ color: Colors.primary }} />
      </Box>
    );
  }

  const StatCard = ({ label, value, caption, color, bg, icon }) => (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            <Typography variant="h4" sx={{ fontWeight: 'bold', color }}>{value}</Typography>
            <Typography variant="caption" color="text.secondary">{caption}</Typography>
          </Box>
          <Avatar sx={{ bgcolor: bg }}>{icon}</Avatar>
        </Box>
      </CardContent>
    </Card>
  );

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
          Analytics & Reports
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={fetchAnalytics}
            sx={{ borderColor: Colors.primary, color: Colors.primary }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<Download />}
            onClick={handleExport}
            sx={{ bgcolor: Colors.primary, '&:hover': { bgcolor: Colors.primaryDark } }}
          >
            Export Report
          </Button>
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Revenue and order figures count confirmed and delivered orders only.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {/* Quick Stats */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Revenue"
            value={`KES ${fmt(data.revenue.monthly)}`}
            caption="This month"
            color={Colors.primary}
            bg={Colors.primaryBg}
            icon={<AttachMoney sx={{ color: Colors.primary }} />}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Orders"
            value={fmt(data.orders.monthly)}
            caption={`${fmt(data.orders.today)} today · avg KES ${fmt(data.orders.average)}`}
            color={Colors.info}
            bg="#EFF6FF"
            icon={<ShoppingCart sx={{ color: Colors.info }} />}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Top Agents"
            value={agents.length}
            caption={avgRating ? `${avgRating} avg rating` : 'No ratings yet'}
            color={Colors.success}
            bg="#ECFDF5"
            icon={<Store sx={{ color: Colors.success }} />}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Active Customers"
            value={fmt(data.customers.activeThisMonth)}
            caption="Ordered this month"
            color={Colors.warning}
            bg="#FFFBEB"
            icon={<People sx={{ color: Colors.warning }} />}
          />
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={(e, v) => setTabValue(v)}
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Revenue" />
          <Tab label="Orders" />
          <Tab label="Agents" />
          <Tab label="Customers" />
        </Tabs>
      </Paper>

      {/* Revenue Tab */}
      {tabValue === 0 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
            Revenue by Period
          </Typography>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenuePeriods}>
              <CartesianGrid strokeDasharray="3 3" stroke={Colors.gray[200]} />
              <XAxis dataKey="period" tick={{ fill: Colors.gray[500] }} />
              <YAxis
                tick={{ fill: Colors.gray[500] }}
                tickFormatter={(v) => (v >= 1000 ? `KES ${Math.round(v / 1000)}k` : `KES ${v}`)}
              />
              <RechartsTooltip formatter={(v) => `KES ${fmt(v)}`} />
              <Bar dataKey="revenue" name="Revenue" fill={Colors.primary} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {[
              { label: 'Today', value: data.revenue.daily, color: Colors.primary },
              { label: 'This Month', value: data.revenue.monthly, color: Colors.info },
              { label: 'This Year', value: data.revenue.yearly, color: Colors.success },
              { label: 'All Time', value: data.revenue.total, color: Colors.warning },
            ].map((item) => (
              <Grid item xs={6} md={3} key={item.label} sx={{ textAlign: 'center' }}>
                <Typography variant="caption" color="text.secondary">{item.label}</Typography>
                <Typography variant="h6" sx={{ color: item.color }}>
                  KES {fmt(item.value)}
                </Typography>
              </Grid>
            ))}
          </Grid>
        </Paper>
      )}

      {/* Orders Tab */}
      {tabValue === 1 && (
        <Grid container spacing={3}>
          {[
            { label: 'Orders Today', value: fmt(data.orders.today), color: Colors.primary },
            { label: 'Orders This Month', value: fmt(data.orders.monthly), color: Colors.info },
            { label: 'Total Orders', value: fmt(data.orders.total), color: Colors.success },
            { label: 'Average Order Value', value: `KES ${fmt(data.orders.average)}`, color: Colors.warning },
          ].map((item) => (
            <Grid item xs={12} sm={6} md={3} key={item.label}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h4" sx={{ fontWeight: 'bold', color: item.color }}>
                  {item.value}
                </Typography>
              </Paper>
            </Grid>
          ))}
          <Grid item xs={12}>
            <Paper sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2">This month's share of all orders</Typography>
                <Typography variant="body2" color="text.secondary">{monthShare}%</Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={monthShare}
                sx={{ height: 8, borderRadius: 4, bgcolor: Colors.gray[200] }}
              />
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Agents Tab */}
      {tabValue === 2 && (
        <Grid container spacing={3}>
          {agents.length > 0 && (
            <Grid item xs={12}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                  Revenue by Agent
                </Typography>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={agents}>
                    <CartesianGrid strokeDasharray="3 3" stroke={Colors.gray[200]} />
                    <XAxis
                      dataKey="business_name"
                      tick={{ fill: Colors.gray[500] }}
                      tickFormatter={(v) => (v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                    />
                    <YAxis
                      tick={{ fill: Colors.gray[500] }}
                      tickFormatter={(v) => (v >= 1000 ? `KES ${Math.round(v / 1000)}k` : `KES ${v}`)}
                    />
                    <RechartsTooltip formatter={(v) => `KES ${fmt(v)}`} />
                    <Bar dataKey="revenue" name="Revenue" fill={Colors.primary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Paper>
            </Grid>
          )}
          <Grid item xs={12}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                Top Agents
              </Typography>
              {agents.length > 0 ? (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>Agent</TableCell>
                        <TableCell align="right">Deliveries</TableCell>
                        <TableCell align="right">Revenue</TableCell>
                        <TableCell align="right">Rating</TableCell>
                        <TableCell align="center">Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {agents.map((agent, index) => (
                        <TableRow key={index}>
                          <TableCell>{index + 1}</TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Avatar
                                sx={{
                                  bgcolor: index === 0 ? Colors.primary : Colors.gray[300],
                                  width: 28,
                                  height: 28,
                                }}
                              >
                                {agent.business_name.charAt(0)}
                              </Avatar>
                              {agent.business_name}
                            </Box>
                          </TableCell>
                          <TableCell align="right">{agent.deliveries}</TableCell>
                          <TableCell align="right">KES {fmt(agent.revenue)}</TableCell>
                          <TableCell align="right">
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5 }}>
                              {[...Array(5)].map((_, i) =>
                                i < Math.round(agent.rating) ? (
                                  <Star key={i} sx={{ fontSize: 14, color: Colors.warning }} />
                                ) : (
                                  <StarBorder key={i} sx={{ fontSize: 14, color: Colors.gray[300] }} />
                                )
                              )}
                              {agent.rating ? agent.rating.toFixed(1) : '–'}
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              label={
                                agent.deliveries === 0
                                  ? 'No deliveries'
                                  : index === 0
                                  ? 'Top Performer'
                                  : 'Active'
                              }
                              color={
                                agent.deliveries === 0 ? 'default' : index === 0 ? 'success' : 'info'
                              }
                              size="small"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                  No agent performance data available
                </Typography>
              )}
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Customers Tab */}
      {tabValue === 3 && (
        <Grid container spacing={3}>
          {[
            {
              label: 'New Customers',
              value: fmt(data.customers.newThisMonth),
              caption: 'Signed up this month',
              color: Colors.primary,
            },
            {
              label: 'Active Customers',
              value: fmt(data.customers.activeThisMonth),
              caption: 'Placed an order this month',
              color: Colors.success,
            },
            {
              label: 'Total Customers',
              value: fmt(data.customers.total),
              caption: 'Registered customers',
              color: Colors.info,
            },
          ].map((item) => (
            <Grid item xs={12} md={4} key={item.label}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h3" sx={{ color: item.color }}>{item.value}</Typography>
                <Typography variant="caption" color="text.secondary">{item.caption}</Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}