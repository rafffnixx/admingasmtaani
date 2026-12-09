// 📁 admin-web/src/components/Layout/Layout.jsx
import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Box, Drawer, AppBar, Toolbar, Typography, List, ListItemButton,
  ListItemIcon, ListItemText, IconButton, Avatar, Divider, Menu, MenuItem,
  Tooltip,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Storefront as StoreIcon,
  Inventory2 as ProductIcon,
  ReceiptLong as OrderIcon,
  Paid as WithdrawIcon,
  BarChart as AnalyticsIcon,
  Settings as SettingsIcon,
  SupportAgent as SupportIcon,
  Logout as LogoutIcon,
  Menu as MenuIcon,
  Map as MapIcon,
  PhoneInTalk as PhoneIcon,
  Storefront as MarketersIcon,
  LiveTv as LiveIcon,
  Inventory as InventoryIcon,
  LocalOffer as PromotionIcon,
  Assessment as ReportsIcon,
  Notifications as NotificationsIcon,
  Delete as TrashIcon,
} from '@mui/icons-material';
import { Colors } from '../../utils/colors';

const DRAWER_WIDTH = 260;

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard',       path: '/',              icon: <DashboardIcon /> },
      { label: 'Live Dashboard',  path: '/live',          icon: <LiveIcon /> },
      { label: 'Live Tracking',   path: '/live-tracking', icon: <MapIcon /> },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Customers',  path: '/customers',  icon: <PeopleIcon /> },
      { label: 'Agents',     path: '/agents',     icon: <StoreIcon /> },
      { label: 'Marketers',  path: '/marketers',  icon: <MarketersIcon /> },
    ],
  },
  {
    title: 'Commerce',
    items: [
      { label: 'Products',    path: '/products',    icon: <ProductIcon /> },
      { label: 'Inventory',   path: '/inventory',   icon: <InventoryIcon /> },
      { label: 'Orders',      path: '/orders',      icon: <OrderIcon /> },
      { label: 'Promotions',  path: '/promotions',  icon: <PromotionIcon /> },
      { label: 'Withdrawals', path: '/withdrawals', icon: <WithdrawIcon /> },
    ],
  },
  {
    title: 'Support',
    items: [
      { label: 'Call Center',   path: '/call-center',   icon: <PhoneIcon /> },
      { label: 'Support',       path: '/support',       icon: <SupportIcon /> },
      { label: 'Notifications', path: '/notifications', icon: <NotificationsIcon /> },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Analytics', path: '/analytics', icon: <AnalyticsIcon /> },
      { label: 'Reports',   path: '/reports',   icon: <ReportsIcon /> },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Trash',    path: '/trash',    icon: <TrashIcon /> },
      { label: 'Settings', path: '/settings', icon: <SettingsIcon /> },
    ],
  },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const user = (() => {
    try { return JSON.parse(localStorage.getItem('admin_user') || '{}'); }
    catch { return {}; }
  })();

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    navigate('/login', { replace: true });
  };

  const isSelected = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff' }}>
      
      {/* BRAND LOGO HEADER */}
      <Toolbar sx={{ gap: 1.5, px: { xs: 2, md: 3 }, minHeight: '72px !important' }}>
        <Box
          component="img"
          src="/branding/logo-mark.png"
          alt="Gas Mtaani"
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            width: 36, height: 36,
            objectFit: 'contain',
            bgcolor: Colors.primary,
            borderRadius: 2,
            p: 0.5,
          }}
        />
        <Box
          component="img"
          src="/branding/logo-wordmark.png"
          alt="Gas Mtaani"
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{ height: 24, objectFit: 'contain' }}
        />
      </Toolbar>
      
      <Divider />
      
      <Box sx={{ flex: 1, overflowY: 'auto', py: 2 }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.title} sx={{ mb: 2 }}>
            <Typography
              variant="caption"
              sx={{ px: 3, py: 0.5, display: 'block', color: 'text.secondary',
                    fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', fontSize: 11 }}
            >
              {group.title}
            </Typography>
            <List disablePadding>
              {group.items.map((item) => (
                <ListItemButton
                  key={item.path}
                  component={Link}
                  to={item.path}
                  selected={isSelected(item.path)}
                  onClick={() => setMobileOpen(false)}
                  sx={{
                    py: 1, px: 3, borderRadius: 2, mx: 1.5, mb: 0.5,
                    '&.Mui-selected': {
                      bgcolor: Colors.primaryBg,
                      color: Colors.primary,
                      '& .MuiListItemIcon-root': { color: Colors.primary },
                      '&:hover': { bgcolor: Colors.primaryBg },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: isSelected(item.path) ? 600 : 500 }} />
                </ListItemButton>
              ))}
            </List>
          </Box>
        ))}
      </Box>
      
      <Divider />
      <List disablePadding sx={{ py: 1.5 }}>
        <ListItemButton onClick={handleLogout} sx={{ py: 1, px: 3, mx: 1.5, borderRadius: 2 }}>
          <ListItemIcon sx={{ minWidth: 40 }}><LogoutIcon /></ListItemIcon>
          <ListItemText primary="Logout" primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
        </ListItemButton>
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: Colors.background }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: '#fff',
          borderBottom: `1px solid ${Colors.gray[200]}`,
          color: Colors.gray[900],
        }}
      >
        <Toolbar sx={{ minHeight: '72px !important', px: { xs: 2, md: 3 } }}>
          <IconButton
            color="inherit" edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 800 }}>
            Admin Console
          </Typography>
          
          <Tooltip title={user.full_name || 'Admin'}>
            <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} sx={{ p: 0.5 }}>
              <Avatar sx={{ bgcolor: Colors.primary, width: 38, height: 38, fontSize: 16, fontWeight: 700 }}>
                {user.full_name?.charAt(0) || 'A'}
              </Avatar>
            </IconButton>
          </Tooltip>
          
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}
            PaperProps={{ sx: { mt: 1.5, minWidth: 180, borderRadius: 2, boxShadow: Colors.shadow?.lg } }}>
            <MenuItem disabled sx={{ opacity: '1 !important', fontWeight: 600, color: 'text.primary' }}>
              {user.full_name || 'Admin'} 
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: Colors.error }}>Logout</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, borderRight: 'none' },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box', borderRight: `1px solid ${Colors.gray[200]}` },
          }}
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1, p: { xs: 2, md: 3, lg: 4 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, mt: '72px',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}