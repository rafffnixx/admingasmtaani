// 📁 admin-web/src/pages/Login.jsx

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, TextField, Button, Alert, Avatar,
  CircularProgress, InputAdornment, IconButton, Divider, Stack,
} from '@mui/material';
import {
  LockOutlined as LockOutlinedIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  TruckOutlined as TruckIcon,
  Verified as VerifiedIcon,
  Bolt as BoltIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';
import { Colors } from '../utils/colors';

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ phone_number: '', password: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await adminAuthAPI.login(form);
      const token = response.data?.token ?? response.data?.data?.token;
      const user  = response.data?.user  ?? response.data?.data?.user;

      if (!token || !user) {
        setError('Invalid response from server. Missing token or user.');
        return;
      }
      if (user.user_type !== 'admin') {
        setError('This account does not have admin access.');
        return;
      }

      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_user', JSON.stringify(user));
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Login failed. Please check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        bgcolor: Colors.gray?.[50] || '#fafafa',
      }}
    >
      {/* ============================================================ */}
      {/* LEFT PANEL — BRANDING + SCREENSHOT                           */}
      {/* ============================================================ */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '1 1 55%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          background: `linear-gradient(135deg, ${Colors.primary} 0%, #0A3450 100%)`,
          color: '#fff',
          p: { md: 5, lg: 7 },
        }}
      >
        {/* Subtle background image — feature-graphic at low opacity */}
        <Box
          component="img"
          src="/marketing/feature-graphic.png"
          alt=""
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            position: 'absolute', inset: 0,
            width: '100%', height: '100%',
            objectFit: 'cover',
            opacity: 0.10,
            zIndex: 0,
          }}
        />

        {/* Decorative circles */}
        <Box sx={{
          position: 'absolute', top: -140, right: -140,
          width: 400, height: 400, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)', zIndex: 0,
        }} />
        <Box sx={{
          position: 'absolute', bottom: -100, left: -100,
          width: 300, height: 300, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)', zIndex: 0,
        }} />

        {/* Top: wordmark (white) */}
        <Box sx={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            component="img"
            src="/branding/logo-mark.png"
            alt="Gas Mtaani"
            onError={(e) => { e.target.style.display = 'none'; }}
            sx={{
              width: 52, height: 52,
              objectFit: 'contain',
              bgcolor: '#fff',
              borderRadius: 2,
              p: 0.5,
              boxShadow: '0 6px 24px rgba(0,0,0,0.25)',
            }}
          />
          <Box
            component="img"
            src="/branding/logo-monochrome-white.png"
            alt="Gas Mtaani"
            onError={(e) => { e.target.style.display = 'none'; }}
            sx={{
              height: 32,
              objectFit: 'contain',
              filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.2))',
            }}
          />
        </Box>

        {/* Middle: headline + screenshot mockup */}
        <Box sx={{ position: 'relative', zIndex: 1, my: 'auto', py: 3 }}>
          <Typography
            variant="h3"
            sx={{ fontWeight: 800, mb: 2, lineHeight: 1.1, letterSpacing: -0.5, maxWidth: 520 }}
          >
            Run your gas delivery
            <br />
            business like clockwork.
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.9, maxWidth: 460, mb: 4 }}>
            Manage customers, agents, orders, inventory and support — all from one dashboard built for Kenya's gas market.
          </Typography>

          {/* Feature bullets */}
          <Stack spacing={1.5} sx={{ mb: 4 }}>
            {[
              { icon: <TruckIcon />,     title: 'Live order tracking' },
              { icon: <BoltIcon />,      title: 'Instant inventory sync' },
              { icon: <VerifiedIcon />,  title: 'Verified agent network' },
            ].map((f) => (
              <Box key={f.title} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.15)', width: 32, height: 32 }}>
                  {React.cloneElement(f.icon, { sx: { fontSize: 16 } })}
                </Avatar>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {f.title}
                </Typography>
              </Box>
            ))}
          </Stack>

          {/* App screenshot preview — floating phone style */}
          <Box
            sx={{
              mt: 3,
              display: 'flex',
              gap: 2,
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
            {[
              { src: '/screenshots/01-home.png',     rotate: -4, delay: 0 },
              { src: '/screenshots/03-tracking.png', rotate: 0,  delay: 0.1 },
              { src: '/screenshots/04-orders.png',   rotate: 4,  delay: 0.2 },
            ].map((s, i) => (
              <Box
                key={i}
                component="img"
                src={s.src}
                alt=""
                onError={(e) => { e.target.style.display = 'none'; }}
                sx={{
                  width: { md: 110, lg: 130 },
                  borderRadius: 3,
                  border: '3px solid rgba(255,255,255,0.9)',
                  boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
                  transform: `rotate(${s.rotate}deg)`,
                  transition: 'transform 0.3s ease',
                  '&:hover': {
                    transform: `rotate(0deg) scale(1.05)`,
                  },
                }}
              />
            ))}
          </Box>
        </Box>

        {/* Footer */}
        <Box sx={{ position: 'relative', zIndex: 1 }}>
          <Divider sx={{ borderColor: 'rgba(255,255,255,0.15)', mb: 2 }} />
          <Typography variant="caption" sx={{ opacity: 0.6 }}>
            © {new Date().getFullYear()} Gas Mtaani. All rights reserved.
          </Typography>
        </Box>
      </Box>

      {/* ============================================================ */}
      {/* RIGHT PANEL — FORM                                           */}
      {/* ============================================================ */}
      <Box
        sx={{
          flex: '1 1 45%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4, md: 5 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 440,
            px: { xs: 3, sm: 4, md: 5 },
            py: { xs: 4, sm: 5 },
            bgcolor: Colors.surface || '#fff',
            border: `1px solid ${Colors.border || '#eee'}`,
            borderRadius: 3,
            boxShadow: Colors.shadow?.lg || '0 8px 32px rgba(0,0,0,0.08)',
          }}
        >
          {/* Logo — mobile only (desktop shows on left panel) */}
          <Box
            sx={{
              display: { xs: 'flex', md: 'none' },
              justifyContent: 'center',
              mb: 3,
              gap: 1,
              alignItems: 'center',
            }}
          >
            <Box
              component="img"
              src="/branding/logo-mark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ width: 44, height: 44, objectFit: 'contain' }}
            />
            <Box
              component="img"
              src="/branding/logo-wordmark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ height: 26, objectFit: 'contain' }}
            />
          </Box>

          {/* Lock avatar */}
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Avatar
              sx={{
                bgcolor: `${Colors.primary}15`,
                color: Colors.primary,
                width: 56,
                height: 56,
              }}
            >
              <LockOutlinedIcon sx={{ fontSize: 26 }} />
            </Avatar>
          </Box>

          <Typography
            variant="h5"
            sx={{ fontWeight: 800, textAlign: 'center', color: Colors.textPrimary || '#111' }}
          >
            Welcome back
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: Colors.textSecondary || '#666', textAlign: 'center', mt: 0.5, mb: 3 }}
          >
            Sign in to your admin account
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              fullWidth
              required
              autoFocus
              size="medium"
              label="Phone Number"
              name="phone_number"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              autoComplete="off"
              sx={{ mb: 2 }}
              placeholder="254712345678"
            />

            <TextField
              fullWidth
              required
              size="medium"
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="off"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword(!showPassword)}
                      edge="end"
                      tabIndex={-1}
                    >
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Button
              type="submit"
              fullWidth
              size="large"
              variant="contained"
              disabled={loading}
              sx={{
                mt: 3,
                height: 48,
                borderRadius: 2,
                bgcolor: Colors.primary,
                color: '#fff',
                fontWeight: 700,
                textTransform: 'none',
                boxShadow: `0 4px 12px ${Colors.primary}40`,
                '&:hover': {
                  bgcolor: Colors.primaryDark,
                  boxShadow: `0 6px 16px ${Colors.primary}55`,
                },
              }}
            >
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign in'}
            </Button>
          </Box>

          <Divider sx={{ my: 3 }} />

          <Typography
            variant="caption"
            sx={{ color: Colors.textLight || '#999', textAlign: 'center', display: 'block' }}
          >
            Authorized personnel only · Gas Mtaani © {new Date().getFullYear()}
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}