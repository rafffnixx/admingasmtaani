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
  LocalShipping as TruckIcon,
  Verified as VerifiedIcon,
  Bolt as BoltIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';

const ORANGE = '#F97316';
const ORANGE_DARK = '#EA580C';
const TEAL = '#0F766E';
const TEAL_DARK = '#115E59';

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
      const user = response.data?.user ?? response.data?.data?.user;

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
    // Replaced minHeight: '100vh' with height: '100vh' and overflow: 'hidden' to stop page scrolling
    <Box sx={{ height: '100vh', overflow: 'hidden', position: 'relative', display: 'flex' }}>
      
      {/* FULL SCREEN BACKGROUND */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(135deg, ${TEAL} 0%, ${TEAL_DARK} 100%)`,
          zIndex: 0,
        }}
      >
        <Box
          component="img"
          src="/marketing/feature-graphic.png"
          alt=""
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', opacity: 0.15, mixBlendMode: 'luminosity',
          }}
        />
        <Box sx={{
          position: 'absolute', top: -150, right: -150, width: 500, height: 500,
          borderRadius: '50%', background: `radial-gradient(circle, ${ORANGE}30 0%, transparent 70%)`,
        }} />
        <Box sx={{
          position: 'absolute', bottom: -100, left: -100, width: 400, height: 400,
          borderRadius: '50%', background: `radial-gradient(circle, ${ORANGE}20 0%, transparent 70%)`,
        }} />
      </Box>

      {/* LEFT SIDE (Branding) */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '1 1 55%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          zIndex: 1,
          p: { md: 4, lg: 6 },
          color: '#fff',
          height: '100%',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            component="img"
            src="/branding/logo-mark.png"
            alt="Gas Mtaani"
            onError={(e) => { e.target.style.display = 'none'; }}
            sx={{
              width: 48, height: 48, objectFit: 'contain', bgcolor: '#fff',
              borderRadius: 2, p: 0.5, boxShadow: '0 6px 24px rgba(0,0,0,0.3)',
            }}
          />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: 0.5, lineHeight: 1 }}>
              Gas Mtaani
            </Typography>
            <Typography variant="caption" sx={{ color: ORANGE, fontWeight: 800, letterSpacing: 1, fontSize: 10 }}>
              TRUSTED. DELIVERED. MTAANI.
            </Typography>
          </Box>
        </Box>

        <Box sx={{ my: 'auto', py: 2 }}>
          <Typography
            variant="h3"
            sx={{ fontWeight: 900, mb: 1, lineHeight: 1.1, letterSpacing: -0.5, maxWidth: 500 }}
          >
            Run your gas delivery
            <br />
            business like <Box component="span" sx={{ color: ORANGE }}>clockwork.</Box>
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.9, maxWidth: 450, mb: 3, fontSize: 15 }}>
            Manage customers, agents, orders, inventory and support — all from one dashboard built for Kenya's gas market.
          </Typography>

          <Stack spacing={1.5} sx={{ mb: 3 }}>
            {[
              { icon: <TruckIcon />, title: 'Live order tracking' },
              { icon: <BoltIcon />, title: 'Instant inventory sync' },
              { icon: <VerifiedIcon />, title: 'Verified agent network' },
            ].map((f) => (
              <Box key={f.title} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar sx={{ bgcolor: ORANGE, color: '#fff', width: 32, height: 32, boxShadow: '0 4px 12px rgba(249,115,22,0.4)' }}>
                  {React.cloneElement(f.icon, { sx: { fontSize: 16 } })}
                </Avatar>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {f.title}
                </Typography>
              </Box>
            ))}
          </Stack>

          {/* Shrunk screenshots to fit vertically */}
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-end', flexWrap: 'wrap', mt: 2 }}>
            {[
              { src: '/screenshots/01-home.png', rotate: -6 },
              { src: '/screenshots/03-tracking.png', rotate: 0 },
              { src: '/screenshots/04-orders.png', rotate: 6 },
            ].map((s, i) => (
              <Box
                key={i}
                component="img"
                src={s.src}
                alt=""
                onError={(e) => { e.target.style.display = 'none'; }}
                sx={{
                  width: { md: 95, lg: 115 },
                  borderRadius: 3,
                  border: '3px solid rgba(255,255,255,0.95)',
                  boxShadow: '0 12px 32px rgba(0,0,0,0.4)',
                  transform: `rotate(${s.rotate}deg)`,
                  transition: 'all 0.3s ease',
                  '&:hover': { transform: 'rotate(0deg) scale(1.05)', zIndex: 10 },
                }}
              />
            ))}
          </Box>
        </Box>

        <Typography variant="caption" sx={{ opacity: 0.6, fontWeight: 500 }}>
          © {new Date().getFullYear()} Gas Mtaani. All rights reserved.
        </Typography>
      </Box>

      {/* RIGHT SIDE (Form Card) */}
      <Box
        sx={{
          flex: '1 1 45%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 3, md: 4 },
          position: 'relative',
          zIndex: 1,
          height: '100%',
        }}
      >
        <Paper
          elevation={24}
          sx={{
            width: '100%',
            maxWidth: 400,
            px: { xs: 4, sm: 4.5 },
            py: { xs: 4, sm: 5 },
            borderRadius: 4,
            bgcolor: 'rgba(255,255,255,0.98)',
            backdropFilter: 'blur(20px)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.3)',
          }}
        >
          {/* Mobile Logo */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'center', mb: 2.5, alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/branding/logo-mark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ width: 44, height: 44, objectFit: 'contain' }}
            />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1 }}>Gas Mtaani</Typography>
              <Typography variant="caption" sx={{ color: ORANGE, fontWeight: 800, fontSize: 9, letterSpacing: 1 }}>
                TRUSTED. DELIVERED. MTAANI.
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: `${ORANGE}15`, color: ORANGE, width: 48, height: 48 }}>
              <LockOutlinedIcon sx={{ fontSize: 24 }} />
            </Avatar>
          </Box>

          <Typography variant="h5" sx={{ fontWeight: 900, textAlign: 'center', color: '#111' }}>
            Welcome back
          </Typography>
          <Typography variant="body2" sx={{ color: '#666', textAlign: 'center', mt: 0.5, mb: 3 }}>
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
              size="small"
              label="Phone Number"
              name="phone_number"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              autoComplete="off"
              sx={{ 
                mb: 2,
                '& .MuiOutlinedInput-root': { '&.Mui-focused fieldset': { borderColor: ORANGE } },
                '& .MuiInputLabel-root.Mui-focused': { color: ORANGE }
              }}
              placeholder="254712345678"
            />

            <TextField
              fullWidth
              required
              size="small"
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="off"
              sx={{ 
                '& .MuiOutlinedInput-root': { '&.Mui-focused fieldset': { borderColor: ORANGE } },
                '& .MuiInputLabel-root.Mui-focused': { color: ORANGE }
              }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" tabIndex={-1} size="small">
                      {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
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
                height: 46,
                borderRadius: 2,
                bgcolor: ORANGE,
                color: '#fff',
                fontWeight: 800,
                fontSize: 15,
                textTransform: 'none',
                boxShadow: `0 8px 24px ${ORANGE}50`,
                '&:hover': {
                  bgcolor: ORANGE_DARK,
                  boxShadow: `0 12px 32px ${ORANGE}70`,
                },
              }}
            >
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign in'}
            </Button>
          </Box>

          <Divider sx={{ my: 3 }} />

          <Typography variant="caption" sx={{ color: '#999', textAlign: 'center', display: 'block', fontWeight: 500 }}>
            Authorized personnel only · Gas Mtaani © {new Date().getFullYear()}
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}