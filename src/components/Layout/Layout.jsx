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

const DRAWER_WIDTH = 240;

// Grouped navigation keeps the menu readable as the app grows.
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
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ gap: 1.5 }}>
        <Avatar sx={{ bgcolor: Colors.primary, width: 36, height: 36, boxShadow: Colors.shadow?.sm }}>
          G
        </Avatar>
        <Typography variant="subtitle1" fontWeight={700}>Gas Mtaani</Typography>
      </Toolbar>
      <Divider />
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1 }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.title} sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              sx={{ px: 2.5, py: 0.5, display: 'block', color: Colors.gray?.[500] || 'text.secondary',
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
                  sx={{ py: 0.75, borderRadius: 1, mx: 1 }}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14 }} />
                </ListItemButton>
              ))}
            </List>
          </Box>
        ))}
      </Box>
      <Divider />
      <List>
        <ListItemButton onClick={handleLogout}>
          <ListItemIcon sx={{ minWidth: 36 }}><LogoutIcon /></ListItemIcon>
          <ListItemText primary="Logout" />
        </ListItemButton>
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: Colors.background }}>
      <AppBar
        position="fixed"
        sx={{ width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, ml: { md: `${DRAWER_WIDTH}px` } }}
      >
        <Toolbar>
          <IconButton
            color="inherit" edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700 }}>
            Admin Console
          </Typography>
          <Tooltip title={user.full_name || 'Admin'}>
            <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
              <Avatar sx={{ bgcolor: Colors.primary, width: 34, height: 34, fontSize: 14 }}>
                {user.full_name?.charAt(0) || 'A'}
              </Avatar>
            </IconButton>
          </Tooltip>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem disabled>
              {user.full_name || 'Admin'} ({user.phone_number || ''})
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout}>Logout</MenuItem>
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
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1, p: { xs: 2, md: 3 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, mt: 8,
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}