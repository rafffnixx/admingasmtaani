import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Typography, Paper, Grid, Button, TextField, MenuItem,
  FormControl, InputLabel, Select, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, CircularProgress, Chip,
  IconButton, Tooltip, Divider, Stack,
} from '@mui/material';
import {
  Download, Print, Refresh, DateRange, PictureAsPdf, TrendingUp,
  AttachMoney, People, Store, ShoppingCart, FilterList, CalendarToday, 
} from '@mui/icons-material';
import { Colors } from '../utils/colors';
import { adminAPI } from '../services/api';

// --- Helpers ---
const money = (v) => `KES ${Math.round(Number(v) || 0).toLocaleString()}`;
const fmtDate = (v) => {
  if (!v) return '–';
  const d = new Date(v);
  return isNaN(d) ? '–' : d.toLocaleDateString([], { dateStyle: 'medium' });
};

// --- Summary Tile ---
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

export default function Reports() {
  const [loading, setLoading] = useState(false);
  const [tabValue, setTabValue] = useState(0);
  const [reportData, setReportData] = useState([]);
  
  // Default to last 30 days
  const defaultStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const defaultEnd = new Date().toISOString().split('T')[0];
  
  const [dateRange, setDateRange] = useState({ start: defaultStart, end: defaultEnd });

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (tabValue === 0) {
        // Sales
        res = await adminAPI.getSalesReport?.(dateRange.start, dateRange.end) 
           || await adminAPI.getAnalytics?.(); // Fallback if specific route not built
        const data = res?.data?.revenue || res?.data || [];
        setReportData(Array.isArray(data) ? data : [data]); 
      } else if (tabValue === 1) {
        // Agents
        res = await adminAPI.getAgentPerformance?.() || await adminAPI.getAgents?.();
        setReportData(res?.data || res || []);
      } else if (tabValue === 2) {
        // Customers
        res = await adminAPI.getCustomerInsights?.() || await adminAPI.getCustomers?.();
        setReportData(res?.data || res || []);
      }
    } catch (error) {
      console.error('Error fetching report:', error);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  }, [tabValue, dateRange]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Dynamic Table Columns based on Tab
  const columns = useMemo(() => {
    if (tabValue === 0) return ['date', 'orders', 'revenue', 'avg_order'];
    if (tabValue === 1) return ['business_name', 'delivery_count', 'total_revenue', 'rating', 'commission'];
    if (tabValue === 2) return ['full_name', 'phone_number', 'orders_count', 'total_spent', 'last_order'];
    return [];
  }, [tabValue]);

  const summary = useMemo(() => {
    const totalRevenue = reportData.reduce((s, r) => s + Number(r.revenue || r.total_revenue || r.total_spent || 0), 0);
    const totalOrders = reportData.reduce((s, r) => s + Number(r.orders || r.delivery_count || r.orders_count || 0), 0);
    return {
      revenue: totalRevenue,
      records: reportData.length,
      avg: reportData.length ? totalRevenue / reportData.length : 0,
      orders: totalOrders,
    };
  }, [reportData]);

  const handleExportCSV = () => {
    if (!reportData.length) return;
    const headers = columns;
    const csv = [
      headers.join(','),
      ...reportData.map(row => headers.map(h => {
        let val = row[h] ?? '';
        if (typeof val === 'string') val = `"${val.replace(/"/g, '""')}"`; // Escape strings
        return val;
      }).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `report_${['sales','agents','customers'][tabValue]}_${dateRange.start}_to_${dateRange.end}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Reports & Analytics</Typography>
          <Typography variant="body2" color="text.secondary">Generate, export, and analyze platform data</Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" startIcon={<Print />} onClick={() => window.print()} sx={{ color: 'text.secondary', borderColor: 'divider' }}>Print</Button>
          <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={() => alert('PDF export coming soon')} sx={{ color: Colors.error, borderColor: Colors.error }}>PDF</Button>
          <Button variant="contained" startIcon={<Download />} onClick={handleExportCSV} disabled={!reportData.length} sx={{ bgcolor: Colors.primary }}>Export CSV</Button>
        </Stack>
      </Box>

      {/* Filter Bar */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', bgcolor: '#fff' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', mr: 1 }}>
          <FilterList fontSize="small" />
          <Typography variant="subtitle2" fontWeight={600}>Filters</Typography>
        </Box>
        
        <TextField
          size="small" label="Start Date" type="date"
          value={dateRange.start} onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
          InputLabelProps={{ shrink: true }} sx={{ width: 170 }}
        />
        <TextField
          size="small" label="End Date" type="date"
          value={dateRange.end} onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
          InputLabelProps={{ shrink: true }} sx={{ width: 170 }}
        />
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Report Type</InputLabel>
          <Select value={tabValue} label="Report Type" onChange={(e) => setTabValue(e.target.value)}>
            <MenuItem value={0}>Sales Performance</MenuItem>
            <MenuItem value={1}>Agent Performance</MenuItem>
            <MenuItem value={2}>Customer Insights</MenuItem>
          </Select>
        </FormControl>

        <Button variant="contained" startIcon={<Refresh />} onClick={fetchReport} sx={{ bgcolor: Colors.primary, ml: 'auto' }}>
          Generate
        </Button>
      </Paper>

      {/* Summary Tiles */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Tile label="Total Revenue" value={money(summary.revenue)} hint="Gross value" accent={Colors.primary} icon={<AttachMoney />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Tile label="Total Orders" value={summary.orders} hint="Completed transactions" accent="#16A34A" icon={<ShoppingCart />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Tile label="Data Records" value={summary.records} hint="Rows in this report" accent="#2563EB" icon={<TrendingUp />} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Tile label="Average Value" value={money(summary.avg)} hint="Per record" accent="#D97706" icon={<CalendarToday />} />
        </Grid>
      </Grid>

      {/* Data Table */}
      <TableContainer component={Paper} variant="outlined">
        <Box sx={{ p: 2, borderBottom: `1px solid ${Colors.gray[200]}` }}>
          <Typography variant="h6" fontWeight={700}>
            {['Sales Breakdown', 'Agent Breakdown', 'Customer Breakdown'][tabValue]}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Showing {reportData.length} records from {dateRange.start} to {dateRange.end}
          </Typography>
        </Box>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
        ) : (
          <Table sx={{ minWidth: 800 }}>
            <TableHead sx={{ bgcolor: Colors.gray[50] }}>
              <TableRow>
                {columns.map((col) => (
                  <TableCell key={col} align={col === 'date' || col === 'full_name' || col === 'business_name' ? 'left' : 'right'} sx={{ fontWeight: 700, textTransform: 'capitalize' }}>
                    {col.replace(/_/g, ' ')}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {reportData.length > 0 ? reportData.map((row, i) => (
                <TableRow key={i} hover>
                  {columns.map((col) => {
                    const val = row[col];
                    let displayVal = val;
                    
                    if (typeof val === 'number') {
                      displayVal = col.includes('revenue') || col.includes('spent') || col.includes('avg_order') 
                        ? money(val) : val.toLocaleString();
                    }
                    if (col.includes('date') || col === 'last_order') displayVal = fmtDate(val);
                    if (col === 'rating') displayVal = Number(val || 0).toFixed(1);

                    return (
                      <TableCell key={col} align={col === 'date' || col === 'full_name' || col === 'business_name' ? 'left' : 'right'}>
                        {col === 'rating' ? (
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, justifyContent: 'flex-end' }}>
                            <span style={{ color: '#D97706', fontWeight: 'bold' }}>★</span> {displayVal}
                          </Box>
                        ) : displayVal || '–'}
                      </TableCell>
                    );
                  })}
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={columns.length} align="center" sx={{ py: 6 }}>
                    <Typography variant="subtitle1" color="text.secondary">No data available for this period</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </Box>
  );
}