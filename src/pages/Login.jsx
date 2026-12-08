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
  LocalShipping as TruckIcon,
  Verified as VerifiedIcon,
  Bolt as BoltIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';

const ORANGE = '#F97316';
const ORANGE_LIGHT = '#FB923C';
const ORANGE_DARK = '#EA580C';
const ORANGE_DEEP = '#C2410C';

// Shared animation curve
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

// Respect users who asked their device to reduce motion
const REDUCED = { '@media (prefers-reduced-motion: reduce)': { animation: 'none !important', transition: 'none !important' } };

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

  const features = [
    { icon: <TruckIcon />, title: 'Live order tracking' },
    { icon: <BoltIcon />, title: 'Instant inventory sync' },
    { icon: <VerifiedIcon />, title: 'Verified agent network' },
  ];

  const screenshots = [
    { src: '/screenshots/01-home.png', rotate: -6 },
    { src: '/screenshots/03-tracking.png', rotate: 0 },
    { src: '/screenshots/04-orders.png', rotate: 6 },
  ];

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 2.5,
      transition: `box-shadow 0.25s ${EASE}`,
      '& fieldset': { borderColor: '#FED7AA' },
      '&:hover fieldset': { borderColor: ORANGE_LIGHT },
      '&.Mui-focused': { boxShadow: `0 0 0 4px ${ORANGE}25` },
      '&.Mui-focused fieldset': { borderColor: ORANGE, borderWidth: 2 },
    },
    '& .MuiInputLabel-root.Mui-focused': { color: ORANGE_DARK },
  };

  return (
    <Box
      sx={{
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        '@keyframes floatOrb': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(30px, -20px) scale(1.08)' },
        },
        '@keyframes slideInLeft': {
          from: { opacity: 0, transform: 'translateX(-60px)' },
          to: { opacity: 1, transform: 'translateX(0)' },
        },
        '@keyframes slideInRight': {
          from: { opacity: 0, transform: 'translateX(70px) scale(0.98)' },
          to: { opacity: 1, transform: 'translateX(0) scale(1)' },
        },
        '@keyframes fadeUp': {
          from: { opacity: 0, transform: 'translateY(18px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        '@keyframes pop': {
          '0%': { opacity: 0, transform: 'scale(0.4) rotate(-12deg)' },
          '70%': { transform: 'scale(1.08) rotate(3deg)' },
          '100%': { opacity: 1, transform: 'scale(1) rotate(0)' },
        },
        '@keyframes bob': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        '@keyframes shine': {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '100%': { transform: 'translateX(220%) skewX(-20deg)' },
        },
        ...REDUCED,
      }}
    >
      {/* FULL SCREEN ORANGE BACKGROUND */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(135deg, ${ORANGE_LIGHT} 0%, ${ORANGE} 40%, ${ORANGE_DARK} 75%, ${ORANGE_DEEP} 100%)`,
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
            objectFit: 'cover', opacity: 0.12, mixBlendMode: 'luminosity',
          }}
        />
        <Box sx={{
          position: 'absolute', top: -160, right: -140, width: 520, height: 520,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.35) 0%, transparent 70%)',
          animation: 'floatOrb 14s ease-in-out infinite',
          ...REDUCED,
        }} />
        <Box sx={{
          position: 'absolute', bottom: -120, left: -120, width: 420, height: 420,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,237,213,0.5) 0%, transparent 70%)',
          animation: 'floatOrb 18s ease-in-out infinite reverse',
          ...REDUCED,
        }} />
        <Box sx={{
          position: 'absolute', top: '40%', left: '45%', width: 260, height: 260,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%)',
          animation: 'floatOrb 22s ease-in-out infinite',
          ...REDUCED,
        }} />
      </Box>

      {/* LEFT SIDE: BRANDING, slides in from the left */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '1 1 55%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          zIndex: 1,
          p: { md: 6, lg: 8 },
          color: '#fff',
          height: '100%',
          maxWidth: 800,
          mx: 'auto',
          animation: `slideInLeft 0.9s ${EASE} both`,
          ...REDUCED,
        }}
      >
        {/* Top logo */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            component="img"
            src="/branding/logo-mark.png"
            alt="Gas Mtaani"
            onError={(e) => { e.target.style.display = 'none'; }}
            sx={{
              width: 58, height: 58, objectFit: 'contain', bgcolor: '#fff',
              borderRadius: 3, p: 0.5, boxShadow: '0 10px 30px rgba(124,45,18,0.35)',
            }}
          />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: 0.5, lineHeight: 1 }}>
              Gas Mtaani
            </Typography>
            <Typography variant="caption" sx={{ color: '#FFEDD5', fontWeight: 800, letterSpacing: 1.5, fontSize: 11 }}>
              TRUSTED. DELIVERED. MTAANI.
            </Typography>
          </Box>
        </Box>

        {/* Middle content */}
        <Box sx={{ py: 2 }}>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 900, mb: 2, lineHeight: 1.15, letterSpacing: -0.5, maxWidth: 560,
              animation: `fadeUp 0.8s ${EASE} 0.15s both`,
              ...REDUCED,
            }}
          >
            Run your gas delivery
            <br />
            business like{' '}
            <Box component="span" sx={{ color: '#FFEDD5', textShadow: '0 4px 20px rgba(124,45,18,0.35)' }}>
              clockwork.
            </Box>
          </Typography>

          <Typography
            variant="body1"
            sx={{
              opacity: 0.92, maxWidth: 480, mb: 4, fontSize: 16, lineHeight: 1.6,
              animation: `fadeUp 0.8s ${EASE} 0.25s both`,
              ...REDUCED,
            }}
          >
            Manage customers, agents, orders, inventory and support, all from one dashboard built for Kenya's gas market.
          </Typography>

          <Stack spacing={2} sx={{ mb: 5 }}>
            {features.map((f, i) => (
              <Box
                key={f.title}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 2,
                  animation: `fadeUp 0.7s ${EASE} ${0.4 + i * 0.12}s both`,
                  ...REDUCED,
                }}
              >
                <Avatar
                  sx={{
                    bgcolor: '#fff', color: ORANGE_DARK, width: 40, height: 40,
                    boxShadow: '0 6px 18px rgba(124,45,18,0.3)',
                  }}
                >
                  {React.cloneElement(f.icon, { sx: { fontSize: 20 } })}
                </Avatar>
                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: 15 }}>
                  {f.title}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>

        {/* Bottom screenshots */}
        <Box>
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-end', flexWrap: 'wrap', mb: 4 }}>
            {screenshots.map((s, i) => (
              <Box
                key={s.src}
                component="img"
                src={s.src}
                alt=""
                onError={(e) => { e.target.style.display = 'none'; }}
                sx={{
                  width: { md: 105, lg: 125 },
                  borderRadius: 3,
                  border: '3px solid rgba(255,255,255,0.95)',
                  boxShadow: '0 14px 34px rgba(124,45,18,0.4)',
                  transform: `rotate(${s.rotate}deg)`,
                  animation: `fadeUp 0.8s ${EASE} ${0.7 + i * 0.12}s both`,
                  transition: `transform 0.35s ${EASE}`,
                  '&:hover': { transform: 'rotate(0deg) scale(1.08) translateY(-4px)', zIndex: 10 },
                  ...REDUCED,
                }}
              />
            ))}
          </Box>

          <Typography variant="caption" sx={{ opacity: 0.7, fontWeight: 500 }}>
            © {new Date().getFullYear()} Gas Mtaani. All rights reserved.
          </Typography>
        </Box>
      </Box>

      {/* RIGHT SIDE: FORM, slides in from the right */}
      <Box
        sx={{
          flex: '1 1 45%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4, md: 6 },
          position: 'relative',
          zIndex: 1,
          height: '100%',
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 420,
            px: { xs: 4, sm: 5 },
            py: { xs: 5, sm: 6 },
            borderRadius: 5,
            bgcolor: 'rgba(255,255,255,0.97)',
            backdropFilter: 'blur(20px)',
            boxShadow: '0 30px 80px rgba(124,45,18,0.45)',
            borderTop: `6px solid ${ORANGE}`,
            animation: `slideInRight 1s ${EASE} 0.2s both`,
            ...REDUCED,
          }}
        >
          {/* Mobile logo */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'center', mb: 3, alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/branding/logo-mark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ width: 46, height: 46, objectFit: 'contain' }}
            />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1 }}>Gas Mtaani</Typography>
              <Typography variant="caption" sx={{ color: ORANGE_DARK, fontWeight: 800, fontSize: 9, letterSpacing: 1 }}>
                TRUSTED. DELIVERED. MTAANI.
              </Typography>
            </Box>
          </Box>

          {/* Lock icon: pops in, then floats */}
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
            <Box
              sx={{
                position: 'relative',
                animation: `pop 0.7s ${EASE} 0.6s both`,
                ...REDUCED,
              }}
            >
              <Avatar
                sx={{
                  width: 64, height: 64,
                  background: `linear-gradient(135deg, ${ORANGE_LIGHT}, ${ORANGE_DARK})`,
                  color: '#fff',
                  boxShadow: `0 12px 30px ${ORANGE}60`,
                  animation: 'bob 3.2s ease-in-out infinite',
                  overflow: 'hidden',
                  position: 'relative',
                  ...REDUCED,
                  '&::after': {
                    content: '""',
                    position: 'absolute',
                    top: 0, bottom: 0, width: '40%',
                    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
                    animation: 'shine 3.5s ease-in-out infinite',
                  },
                }}
              >
                <LockOutlinedIcon sx={{ fontSize: 30 }} />
              </Avatar>
            </Box>
          </Box>

          <Box sx={{ animation: `fadeUp 0.7s ${EASE} 0.8s both`, ...REDUCED }}>
            <Typography variant="h5" sx={{ fontWeight: 900, textAlign: 'center', color: '#111' }}>
              Welcome back
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280', textAlign: 'center', mt: 0.5, mb: 4 }}>
              Sign in to your admin account
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2.5 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ animation: `fadeUp 0.7s ${EASE} 0.95s both`, ...REDUCED }}>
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
              placeholder="254712345678"
              sx={{ mb: 2.5, ...inputSx }}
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
              sx={inputSx}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" tabIndex={-1} sx={{ color: ORANGE_DARK }}>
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
                mt: 4,
                height: 54,
                borderRadius: 2.5,
                background: `linear-gradient(135deg, ${ORANGE_LIGHT} 0%, ${ORANGE} 50%, ${ORANGE_DARK} 100%)`,
                color: '#fff',
                fontWeight: 800,
                fontSize: 16,
                letterSpacing: 0.3,
                textTransform: 'none',
                boxShadow: `0 10px 28px ${ORANGE}55`,
                transition: `transform 0.25s ${EASE}, box-shadow 0.25s ${EASE}`,
                '&:hover': {
                  background: `linear-gradient(135deg, ${ORANGE} 0%, ${ORANGE_DARK} 60%, ${ORANGE_DEEP} 100%)`,
                  boxShadow: `0 16px 36px ${ORANGE}75`,
                  transform: 'translateY(-2px)',
                },
                '&:active': { transform: 'translateY(0)' },
                '&.Mui-disabled': { background: `${ORANGE}80`, color: '#fff' },
                ...REDUCED,
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign in'}
            </Button>
          </Box>

          <Divider sx={{ my: 4, borderColor: '#FFEDD5' }} />

          <Typography variant="caption" sx={{ color: '#9CA3AF', textAlign: 'center', display: 'block', fontWeight: 600, letterSpacing: 0.3 }}>
            Authorized personnel only
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}